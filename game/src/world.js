// Senja Cup — Kampung Football: the world step. One step() call advances
// the whole match by dt seconds: the clock, the celebration timer, the
// human's controlled player, the AI, the ball, tackles, loose-ball pickups
// and goals. Pure logic — no DOM, no canvas — so the play-test harness can
// run a full match headlessly in Node.

import { PITCH, TUNING } from './config.js';
import { stepClock, placeForKickoff, trimLog, isOver, endMatch } from './match.js';
import { stepStamina, staminaSpeedFactor } from './stamina.js';
import { playerPass, passToPoint, stepPassReceive, receiveBall, bounceBallOffWalls } from './passing.js';
import { playerShoot, stepBallFlight, ballTrailPoints } from './shooting.js';
import { checkGoal, scoreGoal, goalCelebrationLength } from './scoring.js';
import { stepAI } from './ai.js';
import { stepConfetti } from './crowd.js';

function dist(ax, ay, bx, by) {
  return Math.hypot(bx - ax, by - ay);
}

// Who should the human control? The ball carrier when our team has it,
// otherwise the nearest home outfield player to the ball.
export function pickControlled(match) {
  const ball = match.ball;
  if (ball.carrier && ball.carrier.team === 'home') return ball.carrier;
  let best = null;
  let bestD = Infinity;
  for (const p of match.players) {
    if (p.team !== 'home' || p.role === 'GK') continue;
    const d = dist(p.x, p.y, ball.x, ball.y);
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  return best || match.players.find((p) => p.team === 'home' && p.role === 'FW');
}

export function setControlled(match, player) {
  for (const p of match.players) p.controlled = false;
  if (player) {
    player.controlled = true;
    match.controlled = player;
  }
}

// Drive the controlled player with the human's input: move, sprint, pass,
// shoot. Sprinting drains stamina; a tired player is slower.
export function stepControlled(match, dt) {
  const player = match.controlled;
  if (!player) return;
  const input = match.input;
  const moving = input.moveX !== 0 || input.moveY !== 0;
  const sprinting = input.sprint && moving && player.stamina > 0;
  stepStamina(player, sprinting, moving, dt);
  const top =
    TUNING.playerSpeed *
    (sprinting ? TUNING.sprintSpeed / TUNING.playerSpeed : 1) *
    staminaSpeedFactor(player);
  if (moving) {
    const wantX = input.moveX * top;
    const wantY = input.moveY * top;
    player.vx += (wantX - player.vx) * Math.min(1, (TUNING.accel * dt) / top);
    player.vy += (wantY - player.vy) * Math.min(1, (TUNING.accel * dt) / top);
  } else {
    player.vx *= Math.max(0, 1 - 8 * dt);
    player.vy *= Math.max(0, 1 - 8 * dt);
  }
  player.x += player.vx * dt;
  player.y += player.vy * dt;
  clampToPitch(player);
}

// Keep a player inside the pitch (keepers may step a little behind their
// line into the net when they dive).
export function clampToPitch(player) {
  const m = TUNING.playerRadius;
  player.x = Math.max(PITCH.x - 8 + m, Math.min(PITCH.x + PITCH.w + 8 - m, player.x));
  player.y = Math.max(PITCH.y + m, Math.min(PITCH.y + PITCH.h - m, player.y));
}

// A defender close enough to the carrier steals the ball: the carrier
// loses it, the tackler takes it, and the tackler cannot tackle again for
// a short cooldown.
export function stepTackles(match, dt) {
  const ball = match.ball;
  if (!ball.carrier || match.phase !== 'play') return;
  const carrier = ball.carrier;
  for (const p of match.players) {
    if (p.team === carrier.team || p === carrier) continue;
    p.tackleCd = Math.max(0, p.tackleCd - dt);
    if (p.tackleCd > 0) continue;
    if (dist(p.x, p.y, carrier.x, carrier.y) < TUNING.tackleRange) {
      ball.carrier = p;
      p.tackleCd = TUNING.tackleCooldown;
      match.log.push(`${p.team === 'home' ? 'Elang' : 'Banteng'} ${p.role} merebut bola!`);
      return;
    }
  }
}

// A loose ball is won by whoever reaches it first: the nearest player
// inside the pickup radius takes possession.
export function stepLooseBall(match) {
  const ball = match.ball;
  if (ball.carrier || match.phase !== 'play') return;
  if (ball.z > 30) return; // too high to trap
  if (ball.noPickup > 0) return; // just struck: let it travel first
  let best = null;
  let bestD = Infinity;
  for (const p of match.players) {
    if (p.dive) continue;
    const d = dist(p.x, p.y, ball.x, ball.y);
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  if (best && bestD < TUNING.pickupRange) {
    receiveBall(match, best);
    match.log.push(`${best.team === 'home' ? 'Elang' : 'Banteng'} ${best.role} menguasai bola.`);
  }
}

// The carrier dribbles: the ball sits a step ahead of them, in the
// direction they are moving (or facing, when still).
export function stepDribble(match) {
  const ball = match.ball;
  const carrier = ball.carrier;
  if (!carrier) return;
  let dx = carrier.vx;
  let dy = carrier.vy;
  const len = Math.hypot(dx, dy);
  if (len < 10) {
    dx = carrier.team === 'home' ? 1 : -1;
    dy = 0;
  } else {
    dx /= len;
    dy /= len;
  }
  ball.x = carrier.x + dx * TUNING.dribbleOffset;
  ball.y = carrier.y + dy * TUNING.dribbleOffset;
  ball.z = 0;
  ball.vx = 0;
  ball.vy = 0;
  ball.vz = 0;
}

// Click a team-mate to pass straight to them.
function handleClickPass(match) {
  const input = match.input;
  if (!input.click) return;
  const { x, y } = input.click;
  input.click = null;
  const ball = match.ball;
  if (!ball.carrier || ball.carrier.team !== 'home') return;
  let mate = null;
  let bestD = Infinity;
  for (const p of match.players) {
    if (p.team !== 'home' || p === ball.carrier) continue;
    const d = dist(p.x, p.y, x, y);
    if (d < bestD) {
      bestD = d;
      mate = p;
    }
  }
  if (mate && bestD < 46) {
    passToPoint(match, ball.carrier, mate.x, mate.y, mate);
  }
}

// Control follows our ball carrier at once, but for a loose ball or an
// opponent's ball it only switches when the new player is clearly closer:
// without that hysteresis the ring flickers between two chasers.
export function shouldSwitchControl(match, want) {
  const cur = match.controlled;
  if (!cur || want === cur) return want !== cur;
  const ball = match.ball;
  if (ball.carrier && ball.carrier.team === 'home') return true;
  const dWant = dist(want.x, want.y, ball.x, ball.y);
  const dCur = dist(cur.x, cur.y, ball.x, ball.y);
  return dWant + 25 < dCur || dCur > 150;
}

// Advance the whole match by dt seconds. Input edges (pass/shoot clicks)
// are consumed here so a held key never fires twice.
export function step(match, dt) {
  dt = Math.min(dt, 0.05); // clamp huge frames so physics stays stable
  stepConfetti(match.confetti, dt);
  match.excitement = Math.max(0, match.excitement - TUNING.crowdExciteDecay * dt);

  if (stepClock(match, dt)) return; // full time ends the step

  if (match.phase === 'kickoff') return; // everyone holds still
  if (match.phase === 'goal') {
    if (match.phaseT >= goalCelebrationLength()) {
      // The conceding team kicks off.
      const conceding = match.goalScorer === 'home' ? 'away' : 'home';
      match.log.push('Pertandingan dilanjutkan — kick-off untuk tim yang kebobolan.');
      placeForKickoff(match, conceding);
    }
    return;
  }
  if (match.phase !== 'play') return;

  const input = match.input;
  handleClickPass(match);

  // Switch control to the right player, then drive them.
  const want = pickControlled(match);
  if (shouldSwitchControl(match, want)) setControlled(match, want);
  stepControlled(match, dt);

  // Everyone else recovers stamina too: fitness is not only the
  // controlled player's problem.
  for (const p of match.players) {
    if (p !== match.controlled) stepStamina(p, false, true, dt);
  }

  // Pass / shoot edges from the human.
  const carrier = match.ball.carrier;
  if (carrier && carrier.team === 'home' && carrier === match.controlled) {
    if (input.pass) playerPass(match, carrier);
    if (input.shoot) playerShoot(match, carrier);
  }
  input.pass = false;
  input.shoot = false;

  stepAI(match, dt);

  // Ball: dribble with its carrier, or fly / roll loose.
  if (match.ball.noPickup > 0) match.ball.noPickup = Math.max(0, match.ball.noPickup - dt);
  if (match.ball.carrier) {
    stepDribble(match);
  } else {
    stepBallFlight(match.ball, dt);
    bounceBallOffWalls(match.ball);
    stepPassReceive(match);
    stepLooseBall(match);
  }
  ballTrailPoints(match.ball, match.trail);

  stepTackles(match, dt);

  // A goal ends the play phase at once.
  const scorer = checkGoal(match.ball);
  if (scorer) scoreGoal(match, scorer);

  trimLog(match);
}

export { isOver, endMatch };

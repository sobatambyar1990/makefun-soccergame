// Senja Cup — the match engine: one step() per frame, wiring the modules
// together. Phases: kickoff (0.9s freeze) → play (clock counts down) →
// celebrate (2.6s after a goal, then the other team's kickoff) → ended.
// Pure logic: no DOM, no canvas, no sound here, so Node can import it and
// play-test a whole match headlessly. main.js wires it to the screen.
import { PITCH, GOAL, BALL_R, MATCH_SECONDS, CELEBRATE_SECONDS, KICKOFF_FREEZE, TUNING } from './config.js';
import { CX, CY, createMatch, giveKickoff, endMatch, formationSpot, formatClock } from './match.js';
import { passBall, playerPass, passToPoint } from './passing.js';
import { playerShoot } from './shooting.js';
import { applySprint, speedMultiplier, recoverStamina } from './stamina.js';
import { checkGoalLine, scoreGoal } from './scoring.js';
import { stepAI, moveToward } from './ai.js';

export { createMatch, formatClock, playerPass, playerShoot, passToPoint };

export function carrierOf(state) {
  return state.ball.carrier;
}

function clampToPitch(p) {
  p.x = Math.max(PITCH.x + 14, Math.min(PITCH.x + PITCH.w - 14, p.x));
  p.y = Math.max(PITCH.y + 14, Math.min(PITCH.y + PITCH.h - 14, p.y));
}

function nearestOutfield(state, teamKey, x, y) {
  let best = null;
  let bestD = Infinity;
  for (const p of state.players) {
    if (p.team !== teamKey || p.role === 'GK') continue;
    const d = (p.x - x) ** 2 + (p.y - y) ** 2;
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  return best;
}

// A defender within reach steals the ball (with a short cooldown so one
// touch cannot ping-pong the ball between two players).
function trySteal(state, dt) {
  const carrier = state.ball.carrier;
  if (!carrier) return;
  state.stealCd -= dt;
  if (state.stealCd > 0) return;
  for (const p of state.players) {
    if (p.team === carrier.team) continue;
    const d = Math.hypot(p.x - carrier.x, p.y - carrier.y);
    if (d < TUNING.stealRadius) {
      state.ball.carrier = p;
      state.ball.receiver = null;
      state.ball.lastTouch = p.team;
      state.stealCd = TUNING.stealCooldown;
      state.events.push('steal');
      return;
    }
  }
}

// The ball: dribbled ahead of its carrier, or flying free with gravity,
// friction, walls, goal-line checks, and pickups by the first player to it.
function stepBall(state, dt) {
  const b = state.ball;
  if (b.carrier) {
    b.x = b.carrier.x + b.carrier.faceX * TUNING.dribbleAhead;
    b.y = b.carrier.y + b.carrier.faceY * TUNING.dribbleAhead;
    b.z = 0;
    b.vx = 0;
    b.vy = 0;
    b.vz = 0;
    return;
  }
  b.x += b.vx * dt;
  b.y += b.vy * dt;
  b.z += b.vz * dt;
  if (b.z > 0) {
    b.vz -= TUNING.gravity * dt;
  } else {
    if (b.vz < -90) state.events.push('bounce');
    b.z = 0;
    b.vz = 0;
  }
  const keep = Math.pow(TUNING.ballFriction, dt);
  b.vx *= keep;
  b.vy *= keep;
  if (Math.hypot(b.vx, b.vy) < TUNING.ballStop) {
    b.vx = 0;
    b.vy = 0;
  }

  // Goal? The line check lives in scoring.js.
  const scorer = checkGoalLine(state);
  if (scorer) {
    scoreGoal(state, scorer);
    return;
  }

  // Walls: touchlines bounce; the goal lines bounce outside the mouth
  // (or above the bar — the net takes a ball that is already inside).
  const inMouth = Math.abs(b.y - CY) < GOAL.mouth / 2;
  const underBar = b.z < GOAL.barZ;
  const leftLine = PITCH.x;
  const rightLine = PITCH.x + PITCH.w;
  if (b.y - BALL_R < PITCH.y) { b.y = PITCH.y + BALL_R; b.vy = Math.abs(b.vy) * 0.7; }
  if (b.y + BALL_R > PITCH.y + PITCH.h) { b.y = PITCH.y + PITCH.h - BALL_R; b.vy = -Math.abs(b.vy) * 0.7; }
  if (b.x - BALL_R < leftLine - GOAL.depth) { b.x = leftLine - GOAL.depth + BALL_R; b.vx = Math.abs(b.vx) * 0.6; }
  if (b.x + BALL_R > rightLine + GOAL.depth) { b.x = rightLine + GOAL.depth - BALL_R; b.vx = -Math.abs(b.vx) * 0.6; }
  if (b.x - BALL_R < leftLine && !(inMouth && underBar)) { b.x = leftLine + BALL_R; b.vx = Math.abs(b.vx) * 0.6; }
  if (b.x + BALL_R > rightLine && !(inMouth && underBar)) { b.x = rightLine - BALL_R; b.vx = -Math.abs(b.vx) * 0.6; }

  // A loose ball is won by whoever reaches it first. Goalkeepers can catch
  // a ball at chest height; outfield players trap it on the ground. A keeper
  // who catches it punts it straight upfield — he never dribbles.
  for (const p of state.players) {
    const maxZ = p.role === 'GK' ? 70 : 26;
    if (b.z > maxZ) continue; // a rising shot cannot be trapped
    const d = Math.hypot(p.x - b.x, p.y - b.y);
    const grab = TUNING.playerRadius + BALL_R + (p.role === 'GK' ? 6 : 2);
    if (d < grab) {
      if (p.role === 'GK') {
        const mates = state.players.filter((q) => q.team === p.team && q.role !== 'GK');
        const target = mates[Math.floor(Math.random() * mates.length)];
        b.carrier = null;
        b.receiver = target || null;
        b.lastTouch = p.team;
        if (target) {
          const dx = target.x - b.x;
          const dy = target.y - b.y;
          const dist = Math.hypot(dx, dy) || 1;
          b.vx = (dx / dist) * TUNING.passSpeed;
          b.vy = (dy / dist) * TUNING.passSpeed;
          b.vz = 90; // a lofted clearance
          state.events.push('kick');
        }
        return;
      }
      b.carrier = p;
      b.receiver = null;
      b.lastTouch = p.team;
      b.vx = 0;
      b.vy = 0;
      b.vz = 0;
      return;
    }
  }
}

// The human's player: the ball carrier when home has the ball, otherwise
// the nearest home outfield player to the ball.
function stepControlled(state, dt, input) {
  const carrier = state.ball.carrier;
  let controlled;
  if (carrier && carrier.team === 'home') controlled = carrier;
  else controlled = nearestOutfield(state, 'home', state.ball.x, state.ball.y);
  for (const p of state.players) p.controlled = p === controlled;
  if (!controlled) return;

  const sprinting = applySprint(state, controlled, input, dt);
  const mult = speedMultiplier(controlled, sprinting);

  const mx = input.mx || 0;
  const my = input.my || 0;
  const mag = Math.hypot(mx, my);
  if (mag > 0.01) {
    const nx = mx / Math.max(1, mag);
    const ny = my / Math.max(1, mag);
    controlled.vx += nx * TUNING.accel * dt;
    controlled.vy += ny * TUNING.accel * dt;
    const sp = Math.hypot(controlled.vx, controlled.vy);
    const cap = TUNING.maxSpeed * mult;
    if (sp > cap) {
      controlled.vx = (controlled.vx / sp) * cap;
      controlled.vy = (controlled.vy / sp) * cap;
    }
    controlled.faceX = nx;
    controlled.faceY = ny;
  } else {
    controlled.vx *= Math.pow(0.02, dt);
    controlled.vy *= Math.pow(0.02, dt);
  }
}

export function step(state, input, dt) {
  dt = Math.min(dt, 1 / 30);
  state.crowd = Math.max(0.15, state.crowd - 0.22 * dt);

  if (state.phase === 'kickoff') {
    state.phaseT += dt;
    // The kicker is already the controlled player during the freeze.
    for (const p of state.players) p.controlled = p === state.ball.carrier;
    if (state.phaseT >= KICKOFF_FREEZE) {
      state.phase = 'play';
      state.phaseT = 0;
    }
    return;
  }

  if (state.phase === 'celebrate') {
    state.phaseT += dt;
    // Players drift back toward their spots during the celebration.
    for (const p of state.players) {
      const spot = formationSpot(p, state.ball.x, state.ball.y);
      moveToward(p, spot.x, spot.y, dt, TUNING.maxSpeed * 0.5);
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      clampToPitch(p);
    }
    if (state.phaseT >= CELEBRATE_SECONDS) {
      const nextKicker = state.scorer === 'home' ? 'away' : 'home';
      giveKickoff(state, nextKicker);
      state.log.unshift(
        state.scorer === 'home'
          ? 'Banteng Biru memulai lagi dari tengah.'
          : 'Elang Jingga memulai lagi dari tengah.',
      );
      state.log = state.log.slice(0, 5);
      state.scorer = null;
    }
    return;
  }

  if (state.phase === 'ended') return;

  // Play.
  state.clock -= dt;
  if (state.clock <= 0) {
    endMatch(state);
    return;
  }

  if (input.pass) {
    playerPass(state, input);
    input.pass = false;
  }
  if (input.shoot) {
    playerShoot(state);
    input.shoot = false;
  }

  stepControlled(state, dt, input);
  stepAI(state, dt);
  trySteal(state, dt);
  recoverStamina(state, dt);

  for (const p of state.players) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    clampToPitch(p);
    // Outfield players never enter the goal mouths.
    if (p.role !== 'GK') {
      if (p.x < PITCH.x + 16) p.x = PITCH.x + 16;
      if (p.x > PITCH.x + PITCH.w - 16) p.x = PITCH.x + PITCH.w - 16;
    }
  }

  stepBall(state, dt);
}

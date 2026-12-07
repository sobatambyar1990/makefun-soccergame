// Senja Cup — Kampung Football: the AI. Three jobs, one per situation:
// press the ball carrier, hold a shifted formation when the ball is
// elsewhere, and — for the away carrier — dribble at goal, shoot in range
// or pass when a defender closes in. Keepers hold their line, track the
// ball, and dive at the ball's predicted crossing point.

import { PITCH, PITCH_CX, PITCH_CY, GOAL, GOAL_TOP, GOAL_BOTTOM, TUNING } from './config.js';
import { passToPoint } from './passing.js';
import { shootAt, aimAtFarCorner } from './shooting.js';
import { staminaSpeedFactor } from './stamina.js';

function dist(ax, ay, bx, by) {
  return Math.hypot(bx - ax, by - ay);
}

function nearest(players, x, y) {
  let best = null;
  let bestD = Infinity;
  for (const p of players) {
    const d = dist(p.x, p.y, x, y);
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  return { player: best, dist: bestD };
}

// Steer a player toward a point at their top speed (AI players never
// sprint: they save their legs, the human does not).
export function moveToward(match, player, tx, ty, dt, speedScale = 1) {
  const dx = tx - player.x;
  const dy = ty - player.y;
  const d = Math.hypot(dx, dy);
  if (d < 2) {
    player.vx = 0;
    player.vy = 0;
    return;
  }
  const top = TUNING.playerSpeed * staminaSpeedFactor(player) * speedScale;
  const wantX = (dx / d) * top;
  const wantY = (dy / d) * top;
  player.vx += (wantX - player.vx) * Math.min(1, TUNING.accel * dt / top);
  player.vy += (wantY - player.vy) * Math.min(1, TUNING.accel * dt / top);
  player.x += player.vx * dt;
  player.y += player.vy * dt;
}

// Where the keeper should stand: on their line, tracking the ball's height
// on the pitch, never straying far from the mouth.
export function keeperHomeSpot(keeper, ball) {
  const ownGoalX = keeper.team === 'home' ? PITCH.x + 16 : PITCH.x + PITCH.w - 16;
  const t = Math.max(0, Math.min(1, (ball.y - PITCH.y) / PITCH.h));
  const y = GOAL_TOP + 30 + t * (GOAL_BOTTOM - GOAL_TOP - 60);
  return { x: ownGoalX, y };
}

// A shot is coming at the keeper's goal: predict where it crosses the line
// and dive there, with a little error so a well-placed shot beats them.
export function keeperDive(match, keeper) {
  const ball = match.ball;
  if (!ball.shot || ball.carrier) return;
  const ownGoalX = keeper.team === 'home' ? PITCH.x : PITCH.x + PITCH.w;
  const dir = keeper.team === 'home' ? -1 : 1; // ball must travel this way
  if (Math.sign(ball.vx) !== dir || Math.abs(ball.vx) < 50) return;
  const timeToLine = (ownGoalX - ball.x) / ball.vx;
  if (timeToLine < 0 || timeToLine > 0.9) return;
  const crossY = ball.y + ball.vy * timeToLine;
  if (crossY < GOAL_TOP - 40 || crossY > GOAL_BOTTOM + 40) return;
  const err = (Math.random() * 2 - 1) * TUNING.keeperDiveError;
  keeper.dive = { x: ownGoalX, y: Math.max(GOAL_TOP, Math.min(GOAL_BOTTOM, crossY + err)), t: 0 };
}

// While diving, the keeper flies toward the dive point; on arrival they
// can catch a low ball and punt it straight upfield.
export function stepKeeperDive(match, keeper, dt) {
  if (!keeper.dive) return;
  const d = keeper.dive;
  d.t += dt;
  const dx = d.x - keeper.x;
  const dy = d.y - keeper.y;
  const distTo = Math.hypot(dx, dy);
  const speed = 460;
  if (distTo < 10 || d.t > 0.7) {
    keeper.dive = null;
    keeper.vx = 0;
    keeper.vy = 0;
    return;
  }
  keeper.vx = (dx / distTo) * speed;
  keeper.vy = (dy / distTo) * speed;
  keeper.x += keeper.vx * dt;
  keeper.y += keeper.vy * dt;
  // Catch a low ball that reaches the diving keeper and punt it upfield.
  const ball = match.ball;
  if (!ball.carrier && ball.z < TUNING.keeperCatchZ && dist(ball.x, ball.y, keeper.x, keeper.y) < 24) {
    ball.carrier = null;
    ball.vx = (keeper.team === 'home' ? 1 : -1) * TUNING.keeperPuntSpeed;
    ball.vy = (Math.random() - 0.5) * 160;
    ball.vz = 120;
    ball.shot = false;
    ball.passTarget = null;
    match.log.push(`Kiper ${keeper.team === 'home' ? 'Elang' : 'Banteng'} menangkap bola dan menendangnya jauh!`);
  }
}

// The away side's brain, run once per frame while the match is in play.
// The home side is the human's team: its outfield players hold formation
// and only chase loose balls, so the human always has a team to command.
export function stepAI(match, dt) {
  const ball = match.ball;
  const away = match.players.filter((p) => p.team === 'away');
  const home = match.players.filter((p) => p.team === 'home');

  for (const p of away) {
    if (p.role === 'GK') {
      if (p.dive) {
        stepKeeperDive(match, p, dt);
      } else {
        keeperDive(match, p);
        const spot = keeperHomeSpot(p, ball);
        moveToward(match, p, spot.x, spot.y, dt, 0.9);
      }
      continue;
    }
    if (ball.carrier === p) {
      stepAwayCarrier(match, p, dt);
      continue;
    }
    if (ball.carrier && ball.carrier.team === 'away') {
      // A team-mate has it: spread out to offer a passing lane.
      const spot = { x: p.homeX + (ball.x - PITCH_CX) * 0.25, y: p.homeY + (ball.y - PITCH_CY) * 0.25 };
      moveToward(match, p, spot.x, spot.y, dt, 0.85);
      continue;
    }
    if (ball.carrier && ball.carrier.team === 'home') {
      // Press: the nearest away outfield player hunts the carrier, the
      // rest hold a formation shifted toward the ball.
      const presser = nearest(away.filter((q) => q.role !== 'GK'), ball.x, ball.y).player;
      if (p === presser && dist(p.x, p.y, ball.x, ball.y) < TUNING.aiPressRange + 120) {
        moveToward(match, p, ball.x, ball.y, dt, 1.05);
      } else {
        const spot = { x: p.homeX + (ball.x - PITCH_CX) * 0.3, y: p.homeY + (ball.y - PITCH_CY) * 0.3 };
        moveToward(match, p, spot.x, spot.y, dt, 0.9);
      }
      continue;
    }
    // Loose ball: the nearest away player goes and gets it.
    const chaser = nearest(away.filter((q) => q.role !== 'GK'), ball.x, ball.y).player;
    if (p === chaser) {
      moveToward(match, p, ball.x, ball.y, dt, 1.05);
    } else {
      moveToward(match, p, p.homeX, p.homeY, dt, 0.85);
    }
  }

  // Home outfield players (not controlled by the human) hold their shape,
  // shifting gently toward the ball, and chase a loose ball if nearest.
  for (const p of home) {
    if (p.role === 'GK') {
      if (p.dive) {
        stepKeeperDive(match, p, dt);
      } else {
        keeperDive(match, p);
        const spot = keeperHomeSpot(p, ball);
        moveToward(match, p, spot.x, spot.y, dt, 0.9);
      }
      continue;
    }
    if (p.controlled) continue; // the human drives this one
    if (ball.carrier === p) continue; // the carrier is driven by the human
    if (!ball.carrier) {
      const chaser = nearest(home.filter((q) => q.role !== 'GK' && !q.controlled), ball.x, ball.y).player;
      if (p === chaser) {
        moveToward(match, p, ball.x, ball.y, dt, 1.0);
        continue;
      }
    }
    const spot = { x: p.homeX + (ball.x - PITCH_CX) * 0.22, y: p.homeY + (ball.y - PITCH_CY) * 0.22 };
    moveToward(match, p, spot.x, spot.y, dt, 0.85);
  }
}

// The away carrier's decisions: dribble toward the goal, shoot when in
// range, pass when a defender closes in or on a whim.
export function stepAwayCarrier(match, carrier, dt) {
  carrier.shootCd = Math.max(0, carrier.shootCd - dt);
  const ball = match.ball;
  const targetX = PITCH.x; // away attacks the left goal
  const goalDist = dist(carrier.x, carrier.y, targetX, PITCH_CY);
  const nearestDef = nearest(
    match.players.filter((p) => p.team === 'home' && p.role !== 'GK'),
    carrier.x,
    carrier.y,
  );
  const pressured = nearestDef.dist < TUNING.aiPassWhenClose;

  if (pressured || Math.random() < dt * 0.12) {
    // Pass to a team-mate further up the pitch.
    const mates = match.players.filter((p) => p.team === 'away' && p !== carrier && p.role !== 'GK');
    mates.sort((a, b) => a.x - b.x); // most advanced first (away attacks left)
    const mate = mates[0];
    if (mate && passToPoint(match, carrier, mate.x, mate.y, mate)) return;
  }
  if (goalDist < TUNING.shotRange && carrier.shootCd <= 0) {
    const aim = aimAtFarCorner(carrier);
    if (shootAt(match, carrier, aim.x, aim.y, TUNING.shootSpeed * 0.92)) {
      carrier.shootCd = TUNING.shotCooldown;
      return;
    }
  }
  // Dribble at goal, veering away from the nearest defender.
  let tx = targetX;
  let ty = PITCH_CY + (carrier.y > PITCH_CY ? -60 : 60) * 0.4;
  if (nearestDef.player) {
    const dx = carrier.x - nearestDef.player.x;
    const dy = carrier.y - nearestDef.player.y;
    const d = Math.hypot(dx, dy) || 1;
    tx += (dx / d) * 40;
    ty += (dy / d) * 40;
  }
  moveToward(match, carrier, tx, ty, dt, 0.95);
}

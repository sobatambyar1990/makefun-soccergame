// Senja Cup — the AI: how the nine players the human does not control play.
// Defenders press the carrier, the rest hold a shifted formation; the away
// carrier dribbles at goal, shoots in range, and passes when a defender
// closes in; goalkeepers hold the line, track the ball, and dive to where a
// shot will cross — with a small error, so well-placed shots beat them.
// Keepers never dribble: a keeper who ends up with the ball punts it at once.
import { PITCH, GOAL, TEAMS, TUNING } from './config.js';
import { CX, CY, formationSpot } from './match.js';
import { passBall } from './passing.js';
import { shootBall, goalX, ownGoalX } from './shooting.js';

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

export function moveToward(p, tx, ty, dt, speed) {
  const dx = tx - p.x;
  const dy = ty - p.y;
  const d = Math.hypot(dx, dy);
  if (d < 4) {
    p.vx *= 0.8;
    p.vy *= 0.8;
    return;
  }
  p.vx += (dx / d) * TUNING.accel * dt;
  p.vy += (dy / d) * TUNING.accel * dt;
  const sp = Math.hypot(p.vx, p.vy);
  if (sp > speed) {
    p.vx = (p.vx / sp) * speed;
    p.vy = (p.vy / sp) * speed;
  }
  if (sp > 12) {
    p.faceX = p.vx / sp;
    p.faceY = p.vy / sp;
  }
}

function stepKeeper(state, p, dt) {
  const b = state.ball;
  const carrier = b.carrier;
  // A keeper who somehow ends up with the ball at his feet punts it
  // upfield at once instead of dribbling.
  if (carrier === p) {
    const mates = state.players.filter((q) => q.team === p.team && q.role !== 'GK');
    const target = mates[Math.floor(Math.random() * mates.length)];
    if (target) passBall(state, p, target);
    state.ball.vz = 90;
    return;
  }
  const speed = TUNING.gkSpeed;
  const gx = ownGoalX(p.team) + (p.team === 'home' ? 26 : -26);
  const incoming =
    !carrier &&
    b.vx !== 0 &&
    Math.sign(b.vx) === (p.team === 'home' ? -1 : 1) &&
    Math.abs(b.x - gx) < 320;
  if (incoming) {
    // Dive to where the shot will cross the line, not where it is now.
    // The keeper reads it imperfectly (±35px), so good shots beat him.
    const tHit = Math.max(0, (gx - b.x) / b.vx);
    const yHit = b.y + b.vy * tHit + (Math.random() - 0.5) * 70;
    const ty = Math.max(CY - GOAL.mouth / 2 + 8, Math.min(CY + GOAL.mouth / 2 - 8, yHit));
    moveToward(p, gx, ty, dt, TUNING.gkDiveSpeed);
  } else {
    const ty = Math.max(CY - GOAL.mouth / 2 + 10, Math.min(CY + GOAL.mouth / 2 - 10, b.y));
    moveToward(p, gx, ty, dt, speed);
  }
}

function stepAwayCarrier(state, p, dt) {
  const gx = goalX('away');
  const dGoal = Math.hypot(gx - p.x, CY - p.y);
  const nearestDef = nearestOutfield(state, 'home', p.x, p.y);
  const defClose = nearestDef && Math.hypot(nearestDef.x - p.x, nearestDef.y - p.y) < 80;
  if (dGoal < TUNING.aiShootRange && state.aiShootCd <= 0) {
    shootBall(state, p);
    state.aiShootCd = TUNING.aiShootCooldown;
  } else if (state.aiPassCd <= 0 && (defClose || Math.random() < TUNING.aiPassChance)) {
    const mates = state.players.filter((q) => q.team === 'away' && q !== p && q.role !== 'GK');
    const target = mates[Math.floor(Math.random() * mates.length)];
    if (target) passBall(state, p, target);
    state.aiPassCd = 2.2;
  } else {
    moveToward(p, gx, CY + (p.y - CY) * 0.4, dt, TUNING.maxSpeed * 0.92);
  }
}

export function stepAI(state, dt) {
  const b = state.ball;
  const carrier = b.carrier;
  state.aiShootCd -= dt;
  state.aiPassCd -= dt;

  for (const p of state.players) {
    if (p.controlled) continue;
    const speed = p.role === 'GK' ? TUNING.gkSpeed : TUNING.maxSpeed * 0.92;

    if (p.role === 'GK') {
      stepKeeper(state, p, dt);
      continue;
    }

    if (carrier && carrier.team === p.team) {
      if (carrier === p) {
        // Away carrier drives at goal; the home carrier is the human's.
        if (p.team === 'away') stepAwayCarrier(state, p, dt);
      } else {
        // Support: spread out ahead of the ball.
        const spot = formationSpot(p, b.x, b.y);
        const ahead = p.team === 'home' ? 90 : -90;
        moveToward(p, spot.x + ahead * 0.4, spot.y, dt, speed * 0.85);
      }
    } else if (carrier) {
      // Defending: the nearest presses the carrier, the rest cover.
      const presser = nearestOutfield(state, p.team, carrier.x, carrier.y);
      if (p === presser) moveToward(p, carrier.x, carrier.y, dt, speed);
      else {
        const spot = formationSpot(p, b.x, b.y);
        moveToward(p, spot.x, spot.y, dt, speed * 0.8);
      }
    } else {
      // Loose ball: the nearest chases, the rest hold shape.
      const chaser = nearestOutfield(state, p.team, b.x, b.y);
      if (p === chaser) moveToward(p, b.x, b.y, dt, speed);
      else {
        const spot = formationSpot(p, b.x, b.y);
        moveToward(p, spot.x, spot.y, dt, speed * 0.8);
      }
    }
  }
}

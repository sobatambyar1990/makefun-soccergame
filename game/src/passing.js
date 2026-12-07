// Senja Cup — Kampung Football: passing. A pass is a choice as much as a
// kick: the best team-mate is the one in the direction the passer is moving
// or facing, weighted toward the open team-mate ahead. Once struck, the ball
// travels on its own and is received by the team-mate it was meant for —
// or intercepted by anyone who gets to it first.

import { PITCH, GOAL, GOAL_TOP, GOAL_BOTTOM, TUNING } from './config.js';

function dist(ax, ay, bx, by) {
  return Math.hypot(bx - ax, by - ay);
}

// Pick the team-mate a pass should go to: prefer the one most aligned with
// the passer's movement (or facing) direction, but never pass backwards to
// the keeper when a forward option is open. Returns null with no team-mate.
export function choosePassTarget(passer, teammates, moveX, moveY) {
  let dirX = moveX;
  let dirY = moveY;
  if (dirX === 0 && dirY === 0) {
    // Standing still: face the goal we are attacking.
    dirX = passer.team === 'home' ? 1 : -1;
    dirY = 0;
  }
  const len = Math.hypot(dirX, dirY) || 1;
  dirX /= len;
  dirY /= len;

  let best = null;
  let bestScore = -Infinity;
  for (const mate of teammates) {
    if (mate === passer) continue;
    const dx = mate.x - passer.x;
    const dy = mate.y - passer.y;
    const d = Math.hypot(dx, dy);
    if (d < 1) continue;
    const align = (dx * dirX + dy * dirY) / d; // 1 = straight ahead
    // Alignment matters most; a little bonus for distance (a pass that
    // actually moves the attack) and a penalty for passing to the keeper.
    const score = align * 2 + Math.min(d / 400, 1) * 0.5 - (mate.role === 'GK' ? 0.9 : 0);
    if (score > bestScore) {
      bestScore = score;
      best = mate;
    }
  }
  return best;
}

// Strike a pass: the ball leaves the carrier toward the target's predicted
// position (it leads the receiver's run) and becomes loose until someone
// receives it. Returns true when a pass was struck.
export function playerPass(match, passer) {
  const teammates = match.players.filter((p) => p.team === passer.team);
  const target = choosePassTarget(passer, teammates, match.input.moveX, match.input.moveY);
  if (!target) return false;
  return passToPoint(match, passer, target.x + target.vx * TUNING.passLead,
    target.y + target.vy * TUNING.passLead, target);
}

// The low-level pass: aim at a point, optionally naming the intended
// receiver. Used by playerPass, by clicking a team-mate, and by the AI.
export function passToPoint(match, passer, tx, ty, target = null) {
  const ball = match.ball;
  if (ball.carrier !== passer) return false;
  const dx = tx - passer.x;
  const dy = ty - passer.y;
  const d = Math.hypot(dx, dy);
  if (d < 4) return false;
  ball.carrier = null;
  ball.x = passer.x;
  ball.y = passer.y;
  ball.z = 0;
  ball.vx = (dx / d) * TUNING.passSpeed;
  ball.vy = (dy / d) * TUNING.passSpeed;
  ball.vz = 0;
  ball.passTarget = target;
  ball.lastTouch = passer;
  ball.noPickup = 0.25; // grace: nobody re-traps a pass the instant it leaves
  match.log.push(`${passerLabel(passer)} mengumpan.`);
  return true;
}

// While a pass is travelling, check whether the intended receiver (or any
// team-mate close to the ball's line) takes it cleanly.
export function stepPassReceive(match) {
  const ball = match.ball;
  if (ball.carrier || !ball.passTarget || ball.z > 26) return;
  const target = ball.passTarget;
  if (dist(ball.x, ball.y, target.x, target.y) < TUNING.pickupRange + 6) {
    receiveBall(match, target);
  }
}

export function receiveBall(match, player) {
  const ball = match.ball;
  ball.carrier = player;
  ball.passTarget = null;
  ball.vx = 0;
  ball.vy = 0;
  ball.vz = 0;
  ball.z = 0;
  ball.shot = false; // the shot is over once someone traps the ball
  ball.noPickup = 0;
}

export function passerLabel(player) {
  return `${player.team === 'home' ? 'Elang' : 'Banteng'} ${player.role}`;
}

// Keep the ball inside the pitch walls while it rolls loose: it bounces
// off the touchlines, but it may cross a goal line through the mouth (that
// is how goals happen — scoring.js decides those). Outside the mouth, or
// above the crossbar, the goal line is a wall like any other.
export function bounceBallOffWalls(ball) {
  const minX = PITCH.x + 4;
  const maxX = PITCH.x + PITCH.w - 4;
  const minY = PITCH.y + 4;
  const maxY = PITCH.y + PITCH.h - 4;
  if (ball.y < minY) {
    ball.y = minY;
    ball.vy = Math.abs(ball.vy) * 0.6;
  } else if (ball.y > maxY) {
    ball.y = maxY;
    ball.vy = -Math.abs(ball.vy) * 0.6;
  }
  const inMouth = ball.y > GOAL_TOP && ball.y < GOAL_BOTTOM && ball.z < GOAL.crossbarZ;
  if (!inMouth) {
    if (ball.x < minX) {
      ball.x = minX;
      ball.vx = Math.abs(ball.vx) * 0.6;
    } else if (ball.x > maxX) {
      ball.x = maxX;
      ball.vx = -Math.abs(ball.vx) * 0.6;
    }
  }
}

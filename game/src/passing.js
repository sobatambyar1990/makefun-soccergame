// Senja Cup — passing: the ball leaves its carrier on a lead toward a
// team-mate, who receives it when it arrives. X passes to the best team-mate
// in the direction the player moves (or faces); clicking a team-mate passes
// straight to them.
import { TUNING } from './config.js';

export function passBall(state, from, target) {
  if (!target || target === from) return false;
  // Lead the target slightly, so the ball meets a running team-mate.
  const lead = 0.22;
  const tx = target.x + target.vx * lead;
  const ty = target.y + target.vy * lead;
  const dx = tx - state.ball.x;
  const dy = ty - state.ball.y;
  const d = Math.hypot(dx, dy) || 1;
  state.ball.vx = (dx / d) * TUNING.passSpeed;
  state.ball.vy = (dy / d) * TUNING.passSpeed;
  state.ball.vz = 0;
  state.ball.carrier = null;
  state.ball.receiver = target;
  state.ball.lastTouch = from.team;
  state.events.push('pass');
  return true;
}

export function bestPassTarget(state, carrier, dirX, dirY) {
  let best = null;
  let bestScore = -Infinity;
  for (const p of state.players) {
    if (p.team !== carrier.team || p === carrier) continue;
    const dx = p.x - carrier.x;
    const dy = p.y - carrier.y;
    const d = Math.hypot(dx, dy) || 1;
    // Alignment with the chosen direction matters most; distance a little.
    const align = (dx * dirX + dy * dirY) / d;
    const score = align * 2 - d / 500;
    if (score > bestScore) {
      bestScore = score;
      best = p;
    }
  }
  return best;
}

export function playerPass(state, input) {
  const carrier = state.ball.carrier;
  if (!carrier || carrier.team !== 'home') return;
  const dirX = input.mx || carrier.faceX;
  const dirY = input.my || carrier.faceY;
  const target = bestPassTarget(state, carrier, dirX, dirY);
  if (target) passBall(state, carrier, target);
}

export function passToPoint(state, x, y) {
  const carrier = state.ball.carrier;
  if (!carrier || carrier.team !== 'home') return;
  // Click a team-mate to pass straight to them (within a generous radius).
  let best = null;
  let bestD = Infinity;
  for (const p of state.players) {
    if (p.team !== 'home' || p === carrier) continue;
    const d = (p.x - x) ** 2 + (p.y - y) ** 2;
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  if (best && bestD < 90 * 90) passBall(state, carrier, best);
}

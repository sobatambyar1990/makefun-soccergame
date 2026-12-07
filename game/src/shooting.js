// Senja Cup — shooting: a shot flies fast toward the goal the shooter
// attacks, rising off the ground (vz lift + gravity) so it can clear a
// keeper's reach, with a little spread so not every shot is on target.
import { PITCH, TUNING } from './config.js';

const CY = PITCH.y + PITCH.h / 2;

export function goalX(teamKey) {
  // The goal a team attacks: home attacks right, away attacks left.
  return teamKey === 'home' ? PITCH.x + PITCH.w : PITCH.x;
}

export function ownGoalX(teamKey) {
  return teamKey === 'home' ? PITCH.x : PITCH.x + PITCH.w;
}

export function shootBall(state, from) {
  const gx = goalX(from.team);
  // Aim at the mouth with a spread: some shots fly wide.
  const gy = CY + (from.y - CY) * 0.15 + (Math.random() - 0.5) * 110;
  const dx = gx - state.ball.x;
  const dy = gy - state.ball.y;
  const d = Math.hypot(dx, dy) || 1;
  state.ball.vx = (dx / d) * TUNING.shootSpeed;
  state.ball.vy = (dy / d) * TUNING.shootSpeed;
  state.ball.vz = TUNING.shootLift;
  state.ball.carrier = null;
  state.ball.receiver = null;
  state.ball.lastTouch = from.team;
  state.events.push('kick');
}

export function playerShoot(state) {
  const carrier = state.ball.carrier;
  if (!carrier || carrier.team !== 'home') return;
  shootBall(state, carrier);
}

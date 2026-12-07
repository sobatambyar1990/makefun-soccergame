// Senja Cup — Kampung Football: shooting. A shot is a rising ball: it
// leaves the boot with upward velocity, climbs, and gravity pulls it back
// down, so the shadow shrinks as it rises and the trail stretches at speed.
// The shooter aims at the far corner of the goal they are attacking, with
// a little spread so not every shot is on target.

import { PITCH, GOAL, GOAL_TOP, GOAL_BOTTOM, TUNING } from './config.js';

export function goalTargetX(team) {
  return team === 'home' ? PITCH.x + PITCH.w : PITCH.x;
}

// Pick where in the mouth to aim: the far corner from the shooter, so a
// shot from the left side of the pitch bends toward the right post.
export function aimAtFarCorner(shooter) {
  const targetX = goalTargetX(shooter.team);
  const nearTop = shooter.y < PITCH.y + PITCH.h / 2;
  const aimY = nearTop
    ? GOAL_BOTTOM - 18 - Math.random() * 22
    : GOAL_TOP + 18 + Math.random() * 22;
  return { x: targetX, y: aimY };
}

// Strike a shot: the ball leaves the carrier fast and rising. The shot is
// only struck while the carrier has the ball; returns true when struck.
export function playerShoot(match, shooter) {
  const ball = match.ball;
  if (ball.carrier !== shooter) return false;
  const aim = aimAtFarCorner(shooter);
  return shootAt(match, shooter, aim.x, aim.y, TUNING.shootSpeed);
}

// The low-level shot: aim at a point with a given speed. Used by
// playerShoot and by the away AI. A small random spread keeps shots human.
export function shootAt(match, shooter, tx, ty, speed) {
  const ball = match.ball;
  if (ball.carrier !== shooter) return false;
  const dx = tx - shooter.x;
  const dy = ty - shooter.y;
  const d = Math.hypot(dx, dy);
  if (d < 4) return false;
  const spread = (Math.random() - 0.5) * 26; // px of aim error at the goal
  const perpX = -dy / d;
  const perpY = dx / d;
  ball.carrier = null;
  ball.x = shooter.x;
  ball.y = shooter.y;
  ball.z = 2;
  ball.vx = (dx / d) * speed + perpX * spread;
  ball.vy = (dy / d) * speed + perpY * spread;
  ball.vz = TUNING.shootLift;
  ball.passTarget = null;
  ball.lastTouch = shooter;
  ball.shot = true;
  ball.noPickup = 0.3; // grace: the shooter cannot trap their own shot
  match.log.push(`${shooter.team === 'home' ? 'Elang' : 'Banteng'} ${shooter.role} menembak!`);
  return true;
}

// Step the ball's flight for one frame: horizontal roll with friction,
// vertical rise and fall under gravity, and a bounce when it lands.
export function stepBallFlight(ball, dt) {
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  if (ball.z > 0 || ball.vz !== 0) {
    ball.z += ball.vz * dt;
    ball.vz -= TUNING.gravity * dt;
    if (ball.z <= 0) {
      ball.z = 0;
      if (Math.abs(ball.vz) > 60) {
        ball.vz = -ball.vz * TUNING.bounce;
      } else {
        ball.vz = 0;
      }
    }
  }
  const decay = Math.max(0, 1 - TUNING.ballFriction * dt);
  ball.vx *= decay;
  ball.vy *= decay;
  if (Math.hypot(ball.vx, ball.vy) < 6) {
    ball.vx = 0;
    ball.vy = 0;
    ball.shot = false; // a ball that has rolled to a stop is no longer a shot
  }
}

// The ball's shadow shrinks as the ball rises: a small read of height.
export function ballShadowScale(ball) {
  return Math.max(0.45, 1 - ball.z / 320);
}

// The ball leaves a trail while it flies fast: positions for the renderer.
export function ballTrailPoints(ball, trail) {
  trail.push({ x: ball.x, y: ball.y, z: ball.z });
  if (trail.length > 14) trail.shift();
  return trail;
}

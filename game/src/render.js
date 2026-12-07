// Senja Cup — everything painted on the canvas: pitch, goals, players, ball.
// The stadium bowl and crowd live in crowd.js; DOM overlays (scoreboard, log,
// banners) live in index.html and are synced by main.js.
import { VIEW, PITCH, GOAL, BALL_R, TEAMS, TUNING } from './config.js';
import { CX, CY } from './match.js';
import { drawStands, drawCrowdEffects } from './crowd.js';

const GK_SHIRT = { home: '#eab308', away: '#ec4899' };
let ballTrail = [];

function drawPitch(ctx) {
  // Mowing stripes.
  for (let i = 0; i < 10; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#16a34a' : '#15803d';
    ctx.fillRect(PITCH.x + (PITCH.w / 10) * i, PITCH.y, PITCH.w / 10, PITCH.h);
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.9)';
  ctx.lineWidth = 3;
  ctx.fillStyle = 'rgba(255,255,255,0.9)';

  // Boundary + halfway line + centre circle.
  ctx.strokeRect(PITCH.x, PITCH.y, PITCH.w, PITCH.h);
  ctx.beginPath();
  ctx.moveTo(CX, PITCH.y);
  ctx.lineTo(CX, PITCH.y + PITCH.h);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(CX, CY, 80, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(CX, CY, 4, 0, Math.PI * 2);
  ctx.fill();

  // Penalty boxes, goal boxes, penalty spots + arcs, corner arcs.
  for (const side of [0, 1]) {
    const x0 = side === 0 ? PITCH.x : PITCH.x + PITCH.w;
    const dir = side === 0 ? 1 : -1;
    ctx.strokeRect(Math.min(x0, x0 + dir * 150), CY - 170, 150, 340);
    ctx.strokeRect(Math.min(x0, x0 + dir * 60), CY - 95, 60, 190);
    ctx.beginPath();
    ctx.arc(x0 + dir * 105, CY, 4, 0, Math.PI * 2);
    ctx.fill();
    // Penalty arc.
    ctx.beginPath();
    ctx.arc(x0 + dir * 105, CY, 62, side === 0 ? -0.9 : Math.PI - 0.9, side === 0 ? 0.9 : Math.PI + 0.9);
    ctx.stroke();
    // Corner arcs.
    for (const cy of [PITCH.y, PITCH.y + PITCH.h]) {
      ctx.beginPath();
      ctx.arc(x0, cy, 14, side === 0 ? 0 : Math.PI / 2, side === 0 ? Math.PI / 2 : Math.PI);
      ctx.stroke();
    }
  }
}

function drawGoals(ctx) {
  for (const side of [0, 1]) {
    const x0 = side === 0 ? PITCH.x - GOAL.depth : PITCH.x + PITCH.w;
    // Net: light mesh.
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.fillRect(x0, CY - GOAL.mouth / 2, GOAL.depth, GOAL.mouth);
    ctx.strokeStyle = 'rgba(255,255,255,0.45)';
    ctx.lineWidth = 1;
    for (let i = 0; i <= 6; i++) {
      ctx.beginPath();
      ctx.moveTo(x0 + (GOAL.depth / 6) * i, CY - GOAL.mouth / 2);
      ctx.lineTo(x0 + (GOAL.depth / 6) * i, CY + GOAL.mouth / 2);
      ctx.stroke();
    }
    for (let i = 0; i <= 5; i++) {
      ctx.beginPath();
      ctx.moveTo(x0, CY - GOAL.mouth / 2 + (GOAL.mouth / 5) * i);
      ctx.lineTo(x0 + GOAL.depth, CY - GOAL.mouth / 2 + (GOAL.mouth / 5) * i);
      ctx.stroke();
    }
    // Posts + crossbar.
    ctx.fillStyle = '#f8fafc';
    const px = side === 0 ? PITCH.x - GOAL.post / 2 : PITCH.x + PITCH.w - GOAL.post / 2;
    ctx.fillRect(px, CY - GOAL.mouth / 2 - GOAL.post / 2, GOAL.post, GOAL.mouth + GOAL.post);
  }
}

function drawPlayer(ctx, p, t) {
  const team = TEAMS[p.team];
  const shirt = p.role === 'GK' ? GK_SHIRT[p.team] : team.shirt;
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath();
  ctx.ellipse(p.x, p.y + TUNING.playerRadius * 0.75, 12, 5, 0, 0, Math.PI * 2);
  ctx.fill();

  // Controlled player: pulsing gold ring + arrow above their head.
  if (p.controlled) {
    const pulse = 3 + Math.sin(t / 180) * 1.5;
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(p.x, p.y, TUNING.playerRadius + pulse, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.moveTo(p.x, p.y - TUNING.playerRadius - 16);
    ctx.lineTo(p.x - 6, p.y - TUNING.playerRadius - 26);
    ctx.lineTo(p.x + 6, p.y - TUNING.playerRadius - 26);
    ctx.closePath();
    ctx.fill();
  }

  // Body: shirt circle, number, facing tick.
  ctx.fillStyle = shirt;
  ctx.beginPath();
  ctx.arc(p.x, p.y, TUNING.playerRadius, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.35)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(p.num), p.x, p.y + 0.5);
  // Facing tick.
  ctx.strokeStyle = 'rgba(255,255,255,0.9)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(p.x, p.y);
  ctx.lineTo(p.x + p.faceX * (TUNING.playerRadius + 5), p.y + p.faceY * (TUNING.playerRadius + 5));
  ctx.stroke();

  // Tired players get a small sweat drop when stamina is low.
  if (p.controlled && p.stamina < TUNING.tiredBelow) {
    ctx.fillStyle = '#7dd3fc';
    ctx.beginPath();
    ctx.arc(p.x + 10, p.y - 12, 3, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawBall(ctx, state) {
  const b = state.ball;
  // Trail: the last few positions, fading — only when the ball is fast.
  ballTrail.push({ x: b.x, y: b.y - b.z });
  if (ballTrail.length > 10) ballTrail.shift();
  const speed = Math.hypot(b.vx, b.vy);
  if (speed > 120) {
    for (let i = 0; i < ballTrail.length; i++) {
      const pt = ballTrail[i];
      ctx.fillStyle = `rgba(255,255,255,${(i / ballTrail.length) * 0.35})`;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, BALL_R * (0.4 + (i / ballTrail.length) * 0.5), 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    ballTrail.length = 0;
  }

  // Ground shadow shrinks as the ball rises.
  const hFactor = Math.max(0.35, 1 - b.z / 160);
  ctx.fillStyle = 'rgba(0,0,0,0.32)';
  ctx.beginPath();
  ctx.ellipse(b.x, b.y + 4, BALL_R * hFactor, (BALL_R * 0.55) * hFactor, 0, 0, Math.PI * 2);
  ctx.fill();

  // The ball itself, lifted by its height.
  const by = b.y - b.z;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(b.x, by, BALL_R, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.arc(b.x - 2.5, by - 2, 2.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(b.x + 3.5, by + 2.5, 2, 0, Math.PI * 2);
  ctx.fill();
}

export function draw(ctx, state, t, dt) {
  ctx.clearRect(0, 0, VIEW.w, VIEW.h);
  drawStands(ctx, state, t);
  drawPitch(ctx);
  drawGoals(ctx);

  // Kick-off spot marker while the match waits.
  if (state.phase === 'kickoff') {
    ctx.fillStyle = 'rgba(250,204,21,0.9)';
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('KICK-OFF', CX, CY - 108);
  }

  const sorted = [...state.players].sort((a, b) => a.y - b.y);
  for (const p of sorted) drawPlayer(ctx, p, t);
  drawBall(ctx, state);
  drawCrowdEffects(ctx, state, dt);
}

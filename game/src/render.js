// Senja Cup — Kampung Football: the renderer. One draw() call paints the
// whole scene on the canvas: the dusk sky and stands with their seeded
// crowd, the striped pitch with every marking, the two goals with net mesh,
// the players in readable kits, the ball with its trail and shrinking
// shadow, and the confetti raining down after a goal.

import { VIEW, PITCH, PITCH_CX, PITCH_CY, GOAL, TEAMS } from './config.js';
import { crowdBounce } from './crowd.js';
import { ballShadowScale } from './shooting.js';

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawSky(ctx) {
  const g = ctx.createLinearGradient(0, 0, 0, 150);
  g.addColorStop(0, '#2b1a4d');
  g.addColorStop(0.6, '#7a3b6e');
  g.addColorStop(1, '#e8703a');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW.width, 150);
  // The setting sun, low over the stands.
  const sun = ctx.createRadialGradient(1020, 96, 4, 1020, 96, 70);
  sun.addColorStop(0, '#ffd98a');
  sun.addColorStop(0.5, '#ff9d45');
  sun.addColorStop(1, 'rgba(255,157,69,0)');
  ctx.fillStyle = sun;
  ctx.fillRect(940, 16, 160, 160);
  // Floodlight glow in the corners.
  for (const [x, y] of [[60, 30], [1220, 30]]) {
    const glow = ctx.createRadialGradient(x, y, 4, x, y, 90);
    glow.addColorStop(0, 'rgba(255,255,220,0.85)');
    glow.addColorStop(1, 'rgba(255,255,220,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(x - 90, y - 90, 180, 180);
    ctx.fillStyle = '#f5f5dc';
    ctx.fillRect(x - 14, y - 4, 28, 8);
  }
}

function drawStands(ctx, crowd, time, excitement) {
  // Stand concrete behind the crowd.
  ctx.fillStyle = '#3a3f5c';
  ctx.fillRect(0, 150 - 26, VIEW.width, 26);
  ctx.fillStyle = '#2e3350';
  ctx.fillRect(0, 650, VIEW.width, 28);
  ctx.fillStyle = '#343a58';
  ctx.fillRect(0, 150, 96, 500);
  ctx.fillRect(1184, 150, 96, 500);
  // The crowd itself: dots that bounce with the excitement.
  for (const dot of crowd) {
    const bounce = crowdBounce(dot, time, excitement);
    ctx.fillStyle = dot.colour;
    ctx.beginPath();
    ctx.arc(dot.x, dot.y - bounce, dot.size, 0, Math.PI * 2);
    ctx.fill();
  }
  // Advertising boards between the stands and the pitch.
  const ads = [
    ['#ff7a1a', 'SENJA CUP'],
    ['#2b6cff', 'KAMPUNG FOOTBALL'],
    ['#ffd23e', 'ELANG JINGGA'],
    ['#7ee081', 'BANTENG BIRU'],
  ];
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ads.forEach(([colour, text], i) => {
    const x = PITCH.x + 90 + i * 250;
    ctx.fillStyle = colour;
    roundRect(ctx, x, PITCH.y + PITCH.h + 6, 210, 22, 4);
    ctx.fill();
    ctx.fillStyle = i === 2 ? '#3a2a00' : '#ffffff';
    ctx.fillText(text, x + 105, PITCH.y + PITCH.h + 17);
  });
}

function drawPitch(ctx) {
  // Mowing stripes, alternating light and dark green.
  const stripes = 10;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#3f9e4d' : '#378a43';
    ctx.fillRect(PITCH.x + (i * PITCH.w) / stripes, PITCH.y, PITCH.w / stripes + 1, PITCH.h);
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 3;
  // Boundary.
  ctx.strokeRect(PITCH.x, PITCH.y, PITCH.w, PITCH.h);
  // Halfway line, centre circle and spot.
  ctx.beginPath();
  ctx.moveTo(PITCH_CX, PITCH.y);
  ctx.lineTo(PITCH_CX, PITCH.y + PITCH.h);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(PITCH_CX, PITCH_CY, 78, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(PITCH_CX, PITCH_CY, 4, 0, Math.PI * 2);
  ctx.fill();
  // Penalty boxes, goal boxes, penalty spots and arcs, corner arcs.
  for (const side of [0, 1]) {
    const x0 = side === 0 ? PITCH.x : PITCH.x + PITCH.w;
    const dir = side === 0 ? 1 : -1;
    ctx.strokeRect(Math.min(x0, x0 + dir * 150), PITCH_CY - 130, 150, 260);
    ctx.strokeRect(Math.min(x0, x0 + dir * 60), PITCH_CY - 78, 60, 156);
    ctx.beginPath();
    ctx.arc(x0 + dir * 104, PITCH_CY, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(x0 + dir * 104, PITCH_CY, 62, side === 0 ? -Math.PI / 3 : Math.PI * 2 / 3, side === 0 ? Math.PI / 3 : Math.PI * 4 / 3);
    ctx.stroke();
  }
  // Corner arcs: a quarter circle at each corner of the pitch.
  const corners = [
    { x: PITCH.x, y: PITCH.y, a0: 0, a1: Math.PI / 2 },
    { x: PITCH.x + PITCH.w, y: PITCH.y, a0: Math.PI / 2, a1: Math.PI },
    { x: PITCH.x, y: PITCH.y + PITCH.h, a0: -Math.PI / 2, a1: 0 },
    { x: PITCH.x + PITCH.w, y: PITCH.y + PITCH.h, a0: Math.PI, a1: Math.PI * 3 / 2 },
  ];
  for (const c of corners) {
    ctx.beginPath();
    ctx.arc(c.x, c.y, 18, c.a0, c.a1);
    ctx.stroke();
  }
}

function drawGoal(ctx, side) {
  // side 0 = left goal, 1 = right goal. Net mesh behind the line, posts
  // in front, so a ball in the net reads as a goal at a glance.
  const x0 = side === 0 ? PITCH.x - GOAL.depth : PITCH.x + PITCH.w;
  const y0 = PITCH_CY - GOAL.mouth / 2;
  ctx.fillStyle = 'rgba(255,255,255,0.10)';
  ctx.fillRect(x0, y0, GOAL.depth, GOAL.mouth);
  ctx.strokeStyle = 'rgba(255,255,255,0.45)';
  ctx.lineWidth = 1;
  for (let i = 0; i <= 4; i++) {
    const y = y0 + (i * GOAL.mouth) / 4;
    ctx.beginPath();
    ctx.moveTo(x0, y);
    ctx.lineTo(x0 + GOAL.depth, y);
    ctx.stroke();
  }
  for (let i = 0; i <= 2; i++) {
    const x = x0 + (i * GOAL.depth) / 2;
    ctx.beginPath();
    ctx.moveTo(x, y0);
    ctx.lineTo(x, y0 + GOAL.mouth);
    ctx.stroke();
  }
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(PITCH.x + (side === 0 ? -5 : -1), y0 - 4, 6, GOAL.mouth + 8);
}

function drawPlayer(ctx, player, time) {
  const team = TEAMS[player.team];
  const diving = !!player.dive;
  ctx.save();
  ctx.translate(player.x, player.y);
  if (diving) ctx.rotate(player.team === 'home' ? 0.7 : -0.7);
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath();
  ctx.ellipse(0, 10, 13, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  // Kit: a circle body with the team's colour and a white number ring.
  ctx.fillStyle = team.colour;
  ctx.beginPath();
  ctx.arc(0, 0, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = team.trim;
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(player.role === 'GK' ? '1' : String(player.index + 1), 0, 0.5);
  // The controlled player: a pulsing gold ring and an arrow above.
  if (player.controlled) {
    const pulse = 3 + Math.sin(time * 6) * 1.5;
    ctx.strokeStyle = '#ffd23e';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, 13 + pulse, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#ffd23e';
    ctx.beginPath();
    ctx.moveTo(0, -26 - Math.sin(time * 6) * 3);
    ctx.lineTo(-7, -36 - Math.sin(time * 6) * 3);
    ctx.lineTo(7, -36 - Math.sin(time * 6) * 3);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

function drawBall(ctx, ball, trail) {
  // Trail: fading white ghosts of where the ball has been.
  for (let i = 0; i < trail.length; i++) {
    const p = trail[i];
    const a = (i / trail.length) * 0.35;
    ctx.fillStyle = `rgba(255,255,255,${a.toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(p.x, p.y - p.z, 5, 0, Math.PI * 2);
    ctx.fill();
  }
  // Shadow on the grass, shrinking as the ball rises.
  const scale = ballShadowScale(ball);
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(ball.x, ball.y + 6, 9 * scale, 4 * scale, 0, 0, Math.PI * 2);
  ctx.fill();
  // The ball itself: white with black patches, drawn above the grass.
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(ball.x, ball.y - ball.z, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#222222';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = '#222222';
  ctx.beginPath();
  ctx.arc(ball.x - 2, ball.y - ball.z - 2, 2.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(ball.x + 3, ball.y - ball.z + 3, 2, 0, Math.PI * 2);
  ctx.fill();
}

function drawConfetti(ctx, pieces) {
  for (const p of pieces) {
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.rot);
    ctx.globalAlpha = Math.max(0, 1 - p.age / p.life);
    ctx.fillStyle = p.colour;
    ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
    ctx.restore();
  }
  ctx.globalAlpha = 1;
}

export function draw(ctx, match, crowd) {
  // Dusk backdrop, then the stands and the pitch.
  ctx.fillStyle = '#1d1433';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  drawSky(ctx);
  drawStands(ctx, crowd, match.time, match.excitement);
  drawPitch(ctx);
  drawGoal(ctx, 0);
  drawGoal(ctx, 1);
  // Players, sorted so the lower ones draw on top.
  const sorted = [...match.players].sort((a, b) => a.y - b.y);
  for (const p of sorted) drawPlayer(ctx, p, match.time);
  drawBall(ctx, match.ball, match.trail);
  drawConfetti(ctx, match.confetti);
}

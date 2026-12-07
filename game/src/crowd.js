// Senja Cup — the crowd: four stands of seeded dots that bounce with the
// match's excitement, plus the confetti that rains down on a goal.
// The dots are seeded, so the stands look the same every frame and never
// shimmer; confetti is spawned once when a celebration starts.
import { VIEW, PITCH } from './config.js';

function mulberry32(seed) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const CROWD_COLORS = ['#f97316', '#2563eb', '#f8fafc', '#facc15', '#f472b6', '#34d399', '#fca5a5', '#93c5fd'];

const crowdDots = [];
{
  const rnd = mulberry32(20261207);
  const addStand = (x0, y0, x1, y1, n) => {
    for (let i = 0; i < n; i++) {
      crowdDots.push({
        x: x0 + rnd() * (x1 - x0),
        y: y0 + rnd() * (y1 - y0),
        c: CROWD_COLORS[Math.floor(rnd() * CROWD_COLORS.length)],
        ph: rnd() * Math.PI * 2,
        s: 2.4 + rnd() * 2.2,
      });
    }
  };
  addStand(60, 18, 1220, 92, 260); // top stand
  addStand(60, 716, 1220, 782, 260); // bottom stand
  addStand(10, 110, 72, 700, 90); // left stand
  addStand(1208, 110, 1270, 700, 90); // right stand
}

const confetti = [];
let lastPhase = 'kickoff';

const CONFETTI_COLORS = ['#facc15', '#f97316', '#2563eb', '#f472b6', '#34d399', '#f8fafc'];

export function spawnConfetti() {
  for (let i = 0; i < 130; i++) {
    confetti.push({
      x: 240 + Math.random() * 800,
      y: 120 + Math.random() * 120,
      vx: (Math.random() - 0.5) * 120,
      vy: 40 + Math.random() * 140,
      c: CONFETTI_COLORS[Math.floor(Math.random() * CONFETTI_COLORS.length)],
      s: 4 + Math.random() * 5,
      rot: Math.random() * Math.PI,
      vr: (Math.random() - 0.5) * 8,
      life: 2.2 + Math.random() * 0.8,
    });
  }
}

function drawConfetti(ctx, dt) {
  for (let i = confetti.length - 1; i >= 0; i--) {
    const c = confetti[i];
    c.life -= dt;
    if (c.life <= 0) {
      confetti.splice(i, 1);
      continue;
    }
    c.x += c.vx * dt;
    c.y += c.vy * dt;
    c.vy += 60 * dt;
    c.rot += c.vr * dt;
    ctx.save();
    ctx.translate(c.x, c.y);
    ctx.rotate(c.rot);
    ctx.globalAlpha = Math.min(1, c.life);
    ctx.fillStyle = c.c;
    ctx.fillRect(-c.s / 2, -c.s / 4, c.s, c.s / 2);
    ctx.restore();
  }
  ctx.globalAlpha = 1;
}

export function drawStands(ctx, state, t) {
  // Night sky above the bowl.
  const sky = ctx.createLinearGradient(0, 0, 0, VIEW.h);
  sky.addColorStop(0, '#0f172a');
  sky.addColorStop(0.45, '#1e293b');
  sky.addColorStop(1, '#0b1220');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);

  // Floodlight glow in the four corners.
  ctx.save();
  ctx.globalAlpha = 0.12;
  for (const [x, y] of [[70, 60], [1210, 60], [70, 740], [1210, 740]]) {
    const g = ctx.createRadialGradient(x, y, 4, x, y, 260);
    g.addColorStop(0, '#fef9c3');
    g.addColorStop(1, 'rgba(254,249,195,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - 260, y - 260, 520, 520);
  }
  ctx.restore();

  // Stand bowls.
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(40, 8, 1200, 92);
  ctx.fillRect(40, 708, 1200, 84);
  ctx.fillRect(4, 100, 76, 608);
  ctx.fillRect(1200, 100, 76, 608);

  // The crowd bounces higher the more excited it is (1.0 right after a goal).
  const excitement = state.crowd;
  for (const d of crowdDots) {
    const bounce = excitement * 7 * Math.abs(Math.sin(t / 130 + d.ph));
    ctx.fillStyle = d.c;
    ctx.beginPath();
    ctx.arc(d.x, d.y - bounce, d.s, 0, Math.PI * 2);
    ctx.fill();
  }

  // Advertising boards between stands and pitch.
  const CX = PITCH.x + PITCH.w / 2;
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(PITCH.x - 8, PITCH.y - 10, PITCH.w + 16, 10);
  ctx.fillRect(PITCH.x - 8, PITCH.y + PITCH.h, PITCH.w + 16, 10);
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 9px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('SENJA CUP  •  STADION KAMPUNG  •  MAKE.FUN', CX, PITCH.y - 5);
  ctx.fillText('ELANG JINGGA  vs  BANTENG BIRU', CX, PITCH.y + PITCH.h + 5);
}

export function drawCrowdEffects(ctx, state, dt) {
  if (state.phase === 'celebrate' && lastPhase !== 'celebrate') spawnConfetti();
  lastPhase = state.phase;
  drawConfetti(ctx, dt);
}

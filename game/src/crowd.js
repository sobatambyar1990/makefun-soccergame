// Senja Cup — Kampung Football: the crowd. Four stands of seeded dots
// (the same seed always draws the same crowd, so screenshots are stable)
// that bounce with the match's excitement, plus the confetti that bursts
// over the pitch when a goal goes in.

import { VIEW, PITCH } from './config.js';

// A tiny deterministic generator: the crowd layout never changes between
// runs, which keeps the screenshots reproducible.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const CROWD_COLOURS = ['#ffd23e', '#ff7a1a', '#2b6cff', '#f2f2f2', '#ff5d8f', '#7ee081', '#c9a227'];

// The four stands: top, bottom, left and right of the pitch.
export function crowdStands() {
  return [
    { x: PITCH.x, y: 26, w: PITCH.w, h: 96, rows: 5, cols: 46 },
    { x: PITCH.x, y: 678, w: PITCH.w, h: 96, rows: 5, cols: 46 },
    { x: 18, y: PITCH.y, w: 78, h: PITCH.h, rows: 22, cols: 3 },
    { x: VIEW.width - 96, y: PITCH.y, w: 78, h: PITCH.h, rows: 22, cols: 3 },
  ];
}

// Build the crowd once: a flat list of dots with a fixed seat, colour and
// a personal bounce phase. Seeded, so every load draws the same crowd.
export function buildCrowd(seed = 20261207) {
  const rand = mulberry32(seed);
  const dots = [];
  for (const stand of crowdStands()) {
    const dx = stand.w / stand.cols;
    const dy = stand.h / stand.rows;
    for (let r = 0; r < stand.rows; r++) {
      for (let c = 0; c < stand.cols; c++) {
        dots.push({
          x: stand.x + (c + 0.25 + rand() * 0.5) * dx,
          y: stand.y + (r + 0.25 + rand() * 0.5) * dy,
          colour: CROWD_COLOURS[Math.floor(rand() * CROWD_COLOURS.length)],
          phase: rand() * Math.PI * 2,
          size: 3 + rand() * 2.5,
        });
      }
    }
  }
  return dots;
}

// How high a dot bounces: calm at rest, wild when excitement is high.
export function crowdBounce(dot, time, excitement) {
  const amp = 1 + excitement * 7;
  const speed = 2 + excitement * 6;
  return Math.abs(Math.sin(time * speed + dot.phase)) * amp;
}

// Confetti: short-lived coloured rectangles that burst from the goal that
// was just scored in and rain down over the pitch.
export function spawnConfetti(pieces, x, y, seed = 7) {
  const rand = mulberry32(seed + Math.floor(x) + Math.floor(y));
  for (let i = 0; i < 160; i++) {
    const angle = rand() * Math.PI * 2;
    const speed = 120 + rand() * 320;
    pieces.push({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 140,
      rot: rand() * Math.PI * 2,
      vr: (rand() - 0.5) * 12,
      life: 1.6 + rand() * 0.9,
      age: 0,
      colour: CROWD_COLOURS[Math.floor(rand() * CROWD_COLOURS.length)],
      w: 5 + rand() * 5,
      h: 3 + rand() * 4,
    });
  }
}

export function stepConfetti(pieces, dt) {
  for (let i = pieces.length - 1; i >= 0; i--) {
    const p = pieces[i];
    p.age += dt;
    if (p.age >= p.life) {
      pieces.splice(i, 1);
      continue;
    }
    p.vy += 420 * dt; // confetti flutters down
    p.vx *= 1 - 0.6 * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.rot += p.vr * dt;
  }
}

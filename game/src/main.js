// Senja Cup — Kampung Football: the boot. Wires the canvas, the DOM
// overlays (scoreboard, clock, stamina, commentary, help pill, banner,
// mute) and the match loop together, and provides the ?shot= presets the
// screenshots are taken from: start, play, goal and end are real frozen
// game states, not mock-ups.

import { VIEW, MATCH_SECONDS, GOAL_CELEBRATE } from './config.js';
import { createMatch, placeForKickoff, formatClock, endMatch, winnerText } from './match.js';
import { step } from './world.js';
import { draw } from './render.js';
import { buildCrowd, stepConfetti } from './crowd.js';
import { SoundBank } from './audio.js';
import { Input } from './input.js';
import { scoreGoal } from './scoring.js';
import { staminaBar } from './stamina.js';

const $ = (id) => document.getElementById(id);

function buildStage() {
  const canvas = $('game');
  canvas.width = VIEW.width;
  canvas.height = VIEW.height;
  return canvas.getContext('2d');
}

// Fit the 1280x800 stage into the browser window, keeping its aspect.
function fitStage() {
  const stage = $('stage');
  const scale = Math.min(window.innerWidth / VIEW.width, window.innerHeight / VIEW.height);
  stage.style.transform = `scale(${scale})`;
}

export function boot() {
  const ctx = buildStage();
  const crowd = buildCrowd();
  const sound = new SoundBank();
  const input = new Input();
  input.attach($('game'));
  let match = createMatch();

  const game = {
    restart() {
      match = createMatch();
      syncDom(match, sound);
    },
    get match() {
      return match;
    },
  };
  window.game = game;

  input.onKey = (code) => {
    sound.ensure();
    if (code === 'KeyM') {
      const muted = sound.toggleMute();
      $('mute').textContent = muted ? '🔇 Suara: Mati' : '🔊 Suara: Hidup';
    }
    if (code === 'KeyR') game.restart();
  };
  $('mute').addEventListener('click', () => {
    sound.ensure();
    const muted = sound.toggleMute();
    $('mute').textContent = muted ? '🔇 Suara: Mati' : '🔊 Suara: Hidup';
  });

  applyShotPreset(match, new URLSearchParams(window.location.search).get('shot'));
  syncDom(match, sound);
  fitStage();
  window.addEventListener('resize', fitStage);

  let last = performance.now();
  let lastGoalScore = match.score[0] + match.score[1];
  let lastPhase = match.phase;
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    // Feed the live input into the match each frame.
    match.input.moveX = input.moveX;
    match.input.moveY = input.moveY;
    match.input.sprint = input.sprint;
    if (input.click) {
      match.input.click = input.click;
      input.click = null;
    }
    const actions = input.consumeActions();
    match.input.pass = actions.pass;
    match.input.shoot = actions.shoot;
    const frozen = new URLSearchParams(window.location.search).has('shot');
    if (!frozen) step(match, dt);
    // Sounds on the moments that matter.
    const goals = match.score[0] + match.score[1];
    if (goals > lastGoalScore) sound.cheer();
    lastGoalScore = goals;
    if (match.phase === 'end' && lastPhase !== 'end') sound.whistle(2);
    if (match.phase === 'play' && lastPhase === 'kickoff') sound.whistle(1);
    lastPhase = match.phase;
    draw(ctx, match, crowd);
    syncDom(match, sound);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

// Keep every DOM overlay in step with the match. The banner keeps its
// .panel class: dropping it would lose its absolute positioning.
function syncDom(match, sound) {
  $('homeScore').textContent = match.score[0];
  $('awayScore').textContent = match.score[1];
  $('clock').textContent = formatClock(match.clock);
  const bar = staminaBar(match.controlled || match.players[0]);
  $('staminaFill').style.width = `${Math.round(bar.frac * 100)}%`;
  $('staminaFill').style.background = bar.colour;
  $('staminaLabel').textContent = bar.tired ? 'STAMINA — LELAH!' : 'STAMINA — PEMAINMU';
  const log = $('log');
  const text = match.log.slice(-4).join('\n');
  if (log.textContent !== text) log.textContent = text;
  const banner = $('banner');
  if (match.phase === 'goal') {
    banner.className = 'banner panel show goal';
    banner.textContent = match.goalScorer === 'home' ? 'GOOOL! ELANG!' : 'GOOOL! BANTENG!';
  } else if (match.phase === 'end') {
    banner.className = 'banner panel show fulltime';
    banner.textContent = `FULL TIME — ${winnerText(match)}`;
  } else {
    banner.className = 'banner panel';
    banner.textContent = '';
  }
  void sound;
}

// The four screenshot presets: real states of a real match, frozen in
// place so the screenshot is stable. start: kickoff, 0-0, 02:00. play:
// 1-0, 01:12, the ball mid-pass to the forward. goal: celebrating 2-0 at
// 00:34 with the banner and confetti up. end: full time, 3-1, 00:00.
function applyShotPreset(match, shot) {
  if (!shot) return;
  if (shot === 'start') {
    placeForKickoff(match, 'home');
    return;
  }
  if (shot === 'play') {
    match.phase = 'play';
    match.phaseT = 0;
    match.clock = 72;
    match.score = [1, 0];
    const fw = match.players.find((p) => p.team === 'home' && p.role === 'FW');
    const mf = match.players.find((p) => p.team === 'home' && p.role === 'MF');
    fw.x = 880;
    fw.y = 400;
    fw.stamina = 78;
    mf.x = 700;
    mf.y = 430;
    match.ball.carrier = null;
    match.ball.x = 790;
    match.ball.y = 415;
    match.ball.z = 0;
    match.ball.vx = 390;
    match.ball.vy = -15;
    match.ball.passTarget = fw;
    match.ball.lastTouch = mf;
    match.controlled = fw;
    for (const p of match.players) p.controlled = false;
    fw.controlled = true;
    match.log.push('Elang memimpin 1-0 — umpan terobosan ke penyerang!');
    return;
  }
  if (shot === 'goal') {
    match.phase = 'play';
    match.phaseT = 0;
    match.clock = 34;
    match.score = [1, 0];
    const fw = match.players.find((p) => p.team === 'home' && p.role === 'FW');
    fw.x = 1080;
    fw.y = 400;
    fw.stamina = 62;
    match.ball.carrier = fw;
    match.ball.x = 1096;
    match.ball.y = 400;
    match.controlled = fw;
    for (const p of match.players) p.controlled = false;
    fw.controlled = true;
    scoreGoal(match, 'home');
    // Let the confetti burst spread for ~0.4s: the goal shot is a frozen
    // frame, so pieces spawned at one point would otherwise stack into a
    // single dot instead of a visible burst over the net.
    for (let i = 0; i < 24; i++) stepConfetti(match.confetti, 1 / 60);
    return;
  }
  if (shot === 'end') {
    match.phase = 'play';
    match.phaseT = 0;
    match.clock = 1;
    match.score = [3, 1];
    endMatch(match);
  }
}

document.addEventListener('DOMContentLoaded', boot);

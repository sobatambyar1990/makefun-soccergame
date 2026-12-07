// Senja Cup — boot, game loop, DOM scoreboard/log/banners and ?shot= presets.
// The match logic lives in world.js and its modules; this file only wires it
// to the screen. ?shot=start|play|goal|end freezes a real game state for
// screenshots (the cover must show pitch, two goals, two teams, ball,
// scoreboard + clock, and a match that can end).
import { VIEW, TEAMS, COMMENTARY } from './config.js';
import { createMatch, formatClock } from './match.js';
import { step, passToPoint } from './world.js';
import { draw } from './render.js';
import { SoundBank } from './audio.js';
import { createInput } from './input.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const stage = document.getElementById('stage');
const scoreHome = document.getElementById('score-home');
const scoreAway = document.getElementById('score-away');
const clockEl = document.getElementById('clock');
const staminaFill = document.getElementById('stamina-fill');
const staminaWrap = document.getElementById('stamina');
const logEl = document.getElementById('log');
const bannerEl = document.getElementById('banner');
const bannerTitle = document.getElementById('banner-title');
const bannerSub = document.getElementById('banner-sub');
const muteBtn = document.getElementById('mute');

const sound = new SoundBank();
let state = createMatch();
let frozen = false;
let frozenT = 600; // fixed crowd phase for screenshots

const params = new URLSearchParams(location.search);
const shot = params.get('shot');

function applyShot(name) {
  frozen = true;
  if (name === 'start') {
    state = createMatch();
    state.ball.carrier.controlled = true;
    return;
  }
  if (name === 'play') {
    state = createMatch();
    state.phase = 'play';
    state.phaseT = 0;
    state.clock = 72;
    state.score.home = 1;
    state.score.away = 0;
    state.log.unshift('Umpan terobosan! Elang Jingga menyerang dari sayap kanan.');
    state.log = state.log.slice(0, 5);
    // Ball mid-pass, travelling to the home forward; players spread upfield.
    const fw = state.players.find((p) => p.team === 'home' && p.role === 'FW');
    fw.x = 880;
    fw.y = 330;
    fw.controlled = true;
    fw.stamina = 78;
    const mf = state.players.find((p) => p.team === 'home' && p.role === 'MF' && p.y < 400);
    mf.x = 640;
    mf.y = 380;
    const opp = state.players.find((p) => p.team === 'away' && p.role === 'DF');
    opp.x = 960;
    opp.y = 360;
    const gk = state.players.find((p) => p.team === 'away' && p.role === 'GK');
    gk.x = 1140;
    gk.y = 390;
    state.ball.carrier = null;
    state.ball.receiver = fw;
    state.ball.x = 740;
    state.ball.y = 356;
    state.ball.z = 0;
    state.ball.vx = 320;
    state.ball.vy = -70;
    state.ball.lastTouch = 'home';
    state.crowd = 0.55;
    return;
  }
  if (name === 'goal') {
    state = createMatch();
    state.phase = 'celebrate';
    state.phaseT = 1.1;
    state.clock = 34;
    state.score.home = 2;
    state.score.away = 0;
    state.scorer = 'home';
    state.crowd = 1;
    state.ball.x = 1160;
    state.ball.y = 400;
    state.ball.z = 0;
    state.ball.carrier = null;
    state.log.unshift(COMMENTARY.goalHome);
    state.log = state.log.slice(0, 5);
    const fw = state.players.find((p) => p.team === 'home' && p.role === 'FW');
    fw.x = 1020;
    fw.y = 380;
    fw.controlled = true;
    fw.stamina = 62;
    const mf = state.players.find((p) => p.team === 'home' && p.role === 'MF' && p.y < 400);
    mf.x = 900;
    mf.y = 300;
    return;
  }
  if (name === 'end') {
    state = createMatch();
    state.phase = 'ended';
    state.phaseT = 0;
    state.clock = 0;
    state.score.home = 3;
    state.score.away = 1;
    state.winner = 'home';
    state.crowd = 0.85;
    state.log.unshift(COMMENTARY.fullTimeHome);
    state.log = state.log.slice(0, 5);
    const fw = state.players.find((p) => p.team === 'home' && p.role === 'FW');
    fw.x = 760;
    fw.y = 360;
    return;
  }
}

function restart() {
  state = createMatch();
  syncDom();
}

function toggleMute() {
  sound.ensure();
  sound.setMuted(!sound.muted);
  muteBtn.textContent = sound.muted ? '🔇 Suara: Mati' : '🔊 Suara: Hidup';
  muteBtn.setAttribute('aria-pressed', String(sound.muted));
}

function syncDom() {
  scoreHome.textContent = String(state.score.home);
  scoreAway.textContent = String(state.score.away);
  clockEl.textContent = formatClock(state.clock);
  const controlled = state.players.find((p) => p.controlled);
  if (controlled) {
    staminaWrap.style.visibility = 'visible';
    staminaFill.style.width = `${Math.round(controlled.stamina)}%`;
    staminaFill.style.background =
      controlled.stamina < 15 ? '#ef4444' : controlled.stamina < 40 ? '#facc15' : '#4ade80';
  } else {
    staminaWrap.style.visibility = 'hidden';
  }
  const lines = state.log.slice(0, 4);
  logEl.innerHTML = lines.map((l) => `<div>${escapeHtml(l)}</div>`).join('');

  if (state.phase === 'celebrate' && state.scorer) {
    const team = TEAMS[state.scorer];
    bannerEl.className = 'banner panel show goal';
    bannerTitle.textContent = 'GOOOL!';
    bannerSub.textContent = `${team.name} mencetak gol! Skor ${state.score.home} – ${state.score.away}`;
  } else if (state.phase === 'ended') {
    bannerEl.className = 'banner panel show fulltime';
    bannerTitle.textContent = 'FULL TIME';
    if (state.winner === 'draw') {
      bannerSub.textContent = `Imbang ${state.score.home} – ${state.score.away}. Tekan R untuk main lagi.`;
    } else {
      const team = TEAMS[state.winner];
      bannerSub.textContent = `${team.name} menang ${state.score.home} – ${state.score.away}! Tekan R untuk main lagi.`;
    }
  } else {
    bannerEl.className = 'banner panel';
  }
}

function escapeHtml(s) {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function drainEvents() {
  for (const e of state.events) {
    if (e === 'pass') sound.pass();
    else if (e === 'kick') sound.kick(1);
    else if (e === 'bounce') sound.bounce();
    else if (e === 'steal') sound.steal();
    else if (e === 'goal') sound.goalCheer();
    else if (e === 'fulltime') sound.whistle(true);
  }
  state.events.length = 0;
}

function resize() {
  const scale = Math.min(window.innerWidth / VIEW.w, window.innerHeight / VIEW.h);
  stage.style.transform = `translate(-50%, -50%) scale(${scale})`;
}

window.addEventListener('resize', resize);
resize();

const { input } = createInput(stage, {
  onMute: toggleMute,
  onRestart: restart,
  onAdvance: () => {},
  onPitchClick: (x, y) => {
    sound.ensure();
    passToPoint(state, x, y);
  },
});
muteBtn.addEventListener('click', toggleMute);
canvas.addEventListener('pointerdown', () => sound.ensure());

if (shot) applyShot(shot);

let last = performance.now();
function frame(now) {
  const dt = Math.min((now - last) / 1000, 1 / 20);
  last = now;
  if (!frozen) {
    step(state, input, dt);
    drainEvents();
    draw(ctx, state, now, dt);
  } else {
    draw(ctx, state, frozenT, 0);
  }
  syncDom();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// Exposed for play-testing and screenshots.
window.game = {
  get state() {
    return state;
  },
  input,
  restart,
  step: (dt) => step(state, input, dt),
};

syncDom();

// Senja Cup — Kampung Football: the match itself. createMatch builds a
// fresh match (players on their formation spots, ball at the centre spot,
// clock at 02:00), kickoff freezes the players for a beat, the clock runs
// down through play, and at 0:00 the whistle blows for full time.

import {
  PITCH,
  PITCH_CX,
  PITCH_CY,
  FORMATION,
  MATCH_SECONDS,
  KICKOFF_FREEZE,
  TUNING,
} from './config.js';
import { fullStamina } from './stamina.js';

export function formatClock(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
}

function makePlayer(team, slot, index) {
  return {
    team,
    role: slot.role,
    index,
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    stamina: fullStamina(),
    tackleCd: 0,
    shootCd: 0,
    dive: null, // {x, y, t} while the keeper is diving
    controlled: false,
    homeX: 0, // formation anchor, for holding shape
    homeY: 0,
  };
}

// Where a formation slot stands on the pitch: fractions measured from the
// team's own goal line, mirrored for the away side.
export function formationSpot(team, slot) {
  const fx = team === 'home' ? slot.fx : 1 - slot.fx;
  return {
    x: PITCH.x + fx * PITCH.w,
    y: PITCH.y + slot.fy * PITCH.h,
  };
}

export function createMatch() {
  const players = [];
  for (const team of ['home', 'away']) {
    FORMATION.forEach((slot, i) => {
      const p = makePlayer(team, slot, i);
      const spot = formationSpot(team, slot);
      p.x = spot.x;
      p.y = spot.y;
      p.homeX = spot.x;
      p.homeY = spot.y;
      players.push(p);
    });
  }
  const match = {
    players,
    ball: {
      x: PITCH_CX,
      y: PITCH_CY,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      carrier: null,
      passTarget: null,
      lastTouch: null,
      shot: false,
    },
    phase: 'kickoff',
    phaseT: 0,
    clock: MATCH_SECONDS,
    score: [0, 0],
    kickoffTeam: 'home',
    goalScorer: null,
    winner: null,
    events: [],
    log: ['Selamat datang di Senja Cup! Elang vs Banteng, 2 menit.'],
    excitement: 0,
    confetti: [],
    trail: [],
    controlled: null,
    input: { moveX: 0, moveY: 0, sprint: false, pass: false, shoot: false, click: null },
    time: 0,
  };
  placeForKickoff(match, 'home');
  return match;
}

// Set the teams for a kickoff: the kicking team's forward stands on the
// ball at the centre spot, everyone else on their own half. The kicker is
// marked controlled so the ring shows even during the freeze.
export function placeForKickoff(match, kickingTeam) {
  match.kickoffTeam = kickingTeam;
  for (const p of match.players) {
    const spot = formationSpot(p.team, FORMATION[p.index]);
    // The kicking forward starts on the ball; the rest hold their spots,
    // pulled a step back onto their own half.
    if (p.team === kickingTeam && p.role === 'FW') {
      p.x = PITCH_CX - (kickingTeam === 'home' ? 14 : -14);
      p.y = PITCH_CY;
    } else {
      p.x = spot.x;
      p.y = spot.y;
      // Nobody but the kicker may crowd the centre spot: everyone else
      // starts on their own half, clear of the ball, or the kickoff is
      // stolen before it begins.
      if (Math.abs(p.x - PITCH_CX) < 130) {
        p.x = PITCH_CX + (p.team === 'home' ? -130 : 130);
      }
    }
    p.vx = 0;
    p.vy = 0;
    p.dive = null;
    p.controlled = false;
  }
  match.ball.x = PITCH_CX;
  match.ball.y = PITCH_CY;
  match.ball.z = 0;
  match.ball.vx = 0;
  match.ball.vy = 0;
  match.ball.vz = 0;
  match.ball.carrier = null;
  match.ball.passTarget = null;
  match.ball.shot = false;
  match.ball.noPickup = 0;
  const kicker = match.players.find((p) => p.team === kickingTeam && p.role === 'FW');
  if (kicker) {
    match.ball.carrier = kicker;
    kicker.controlled = true;
    match.controlled = kicker;
  }
  match.phase = 'kickoff';
  match.phaseT = 0;
}

export function kickoffFreezeLength() {
  return KICKOFF_FREEZE;
}

// Tick the clock and the phase timer. Returns true the moment the match
// ends. The clock only runs while the ball is in play.
export function stepClock(match, dt) {
  match.time += dt;
  if (match.phase === 'kickoff') {
    match.phaseT += dt;
    if (match.phaseT >= KICKOFF_FREEZE) {
      match.phase = 'play';
      match.phaseT = 0;
      match.log.push('Wasit meniup peluit — pertandingan dimulai!');
    }
    return false;
  }
  if (match.phase === 'goal') {
    match.phaseT += dt;
    return false;
  }
  if (match.phase === 'play') {
    match.clock -= dt;
    if (match.clock <= 0) {
      match.clock = 0;
      return endMatch(match);
    }
  }
  return false;
}

// Blow the whistle: decide the winner, log it, freeze the match.
export function endMatch(match) {
  match.phase = 'end';
  match.phaseT = 0;
  match.clock = 0;
  const [h, a] = match.score;
  match.winner = h > a ? 'home' : a > h ? 'away' : 'draw';
  match.events.push({ type: 'fulltime', score: [h, a], winner: match.winner });
  const text =
    match.winner === 'draw'
      ? `FULL TIME! Imbang ${h}-${a} — pertandingan berakhir seri!`
      : `FULL TIME! ${match.winner === 'home' ? 'Elang Jingga' : 'Banteng Biru'} menang ${h}-${a}!`;
  match.log.push(text);
  return true;
}

export function isOver(match) {
  return match.phase === 'end';
}

export function winnerText(match) {
  if (match.winner === 'home') return 'ELANG JINGGA MENANG!';
  if (match.winner === 'away') return 'BANTENG BIRU MENANG!';
  return 'HASIL IMBANG!';
}

// Keep the log short: the commentary panel shows the last few lines.
export function trimLog(match, max = 5) {
  if (match.log.length > max) match.log.splice(0, match.log.length - max);
}

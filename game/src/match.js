// Senja Cup — the match itself: its state, kickoff setup, the clock, and
// full time. The per-frame rules live in world.js; this file owns the shape
// of a match and the transitions between its phases.
import { PITCH, MATCH_SECONDS, TEAMS, FORMATION, COMMENTARY } from './config.js';

export const CX = PITCH.x + PITCH.w / 2;
export const CY = PITCH.y + PITCH.h / 2;

// A player's home position, shifted a little toward the ball so the team
// shapes itself around the play instead of standing on painted spots.
export function formationSpot(p, ballX, ballY) {
  const base = FORMATION[p.num - 1];
  const homeX = p.team === 'home' ? base.x : PITCH.x + PITCH.w - (base.x - PITCH.x);
  const shift = p.role === 'GK' ? 0.06 : 0.22;
  return {
    x: homeX + (ballX - homeX) * shift,
    y: base.y + (ballY - base.y) * shift,
  };
}

export function createMatch() {
  const players = [];
  for (const [teamKey, team] of Object.entries(TEAMS)) {
    FORMATION.forEach((spot, i) => {
      const x = team.attacks === 1 ? spot.x : PITCH.x + PITCH.w - (spot.x - PITCH.x);
      players.push({
        team: teamKey,
        role: spot.role,
        num: i + 1,
        x,
        y: spot.y,
        vx: 0,
        vy: 0,
        faceX: team.attacks,
        faceY: 0,
        stamina: 100,
        controlled: false,
      });
    });
  }
  const state = {
    phase: 'kickoff', // kickoff | play | celebrate | ended
    phaseT: 0,
    clock: MATCH_SECONDS,
    score: { home: 0, away: 0 },
    players,
    ball: { x: CX, y: CY, z: 0, vx: 0, vy: 0, vz: 0, carrier: null, receiver: null, lastTouch: 'home' },
    scorer: null,
    crowd: 0.3,
    stealCd: 0,
    aiShootCd: 0,
    aiPassCd: 1.5,
    events: [],
    log: [COMMENTARY.kickoff],
    winner: null,
  };
  giveKickoff(state, 'home');
  return state;
}

export function giveKickoff(state, teamKey) {
  for (const p of state.players) {
    const spot = formationSpot(p, CX, CY);
    p.x = spot.x;
    p.y = p.role === 'GK' ? CY : spot.y;
    p.vx = 0;
    p.vy = 0;
    p.faceX = TEAMS[p.team].attacks;
    p.faceY = 0;
  }
  // The kicking team's forward takes the ball on the centre spot.
  const fw = state.players.find((p) => p.team === teamKey && p.role === 'FW');
  fw.x = CX - TEAMS[teamKey].attacks * 26;
  fw.y = CY;
  state.ball.x = CX;
  state.ball.y = CY;
  state.ball.z = 0;
  state.ball.vx = 0;
  state.ball.vy = 0;
  state.ball.vz = 0;
  state.ball.carrier = fw;
  state.ball.receiver = null;
  state.ball.lastTouch = teamKey;
  state.phase = 'kickoff';
  state.phaseT = 0;
}

// The clock hits zero: long whistle, winner decided, match over for good.
export function endMatch(state) {
  state.clock = 0;
  state.phase = 'ended';
  state.phaseT = 0;
  state.winner =
    state.score.home > state.score.away ? 'home' : state.score.away > state.score.home ? 'away' : 'draw';
  const line =
    state.winner === 'home'
      ? COMMENTARY.fullTimeHome
      : state.winner === 'away'
        ? COMMENTARY.fullTimeAway
        : COMMENTARY.fullTimeDraw;
  state.log.unshift(line);
  state.log = state.log.slice(0, 5);
  state.events.push('fulltime');
}

export function formatClock(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
}

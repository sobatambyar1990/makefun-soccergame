// Senja Cup — Kampung Football: scoring. A goal is a ball crossing a goal
// line inside the mouth and under the crossbar. When it happens the score
// moves, the crowd erupts, confetti bursts from the net, and the match
// pauses for the celebration before the other team kicks off again.

import { PITCH, GOAL, GOAL_TOP, GOAL_BOTTOM, GOAL_CELEBRATE } from './config.js';
import { spawnConfetti } from './crowd.js';

// Did the ball just cross a goal line for a goal? Returns 'home' or 'away'
// for the team that scored, or null. The ball must be inside the mouth and
// under the crossbar; a ball over the bar sails past the goal.
export function checkGoal(ball) {
  if (ball.carrier) return null;
  if (ball.y <= GOAL_TOP || ball.y >= GOAL_BOTTOM) return null;
  if (ball.z >= GOAL.crossbarZ) return null;
  if (ball.x <= PITCH.x - 2) return 'away'; // into the left goal: away scores
  if (ball.x >= PITCH.x + PITCH.w + 2) return 'home'; // into the right goal
  return null;
}

// Record a goal: bump the score, log it, fire the celebration. The scorer
// is the team whose attack put the ball in; the conceding team kicks off.
export function scoreGoal(match, scoringTeam) {
  const idx = scoringTeam === 'home' ? 0 : 1;
  match.score[idx] += 1;
  match.phase = 'goal';
  match.phaseT = 0;
  match.goalScorer = scoringTeam;
  match.excitement = 1;
  match.events.push({
    type: 'goal',
    team: scoringTeam,
    score: [match.score[0], match.score[1]],
    clock: match.clock,
  });
  const name = scoringTeam === 'home' ? 'ELANG' : 'BANTENG';
  match.log.push(`GOOOL! ${name} mencetak gol! Skor ${match.score[0]}-${match.score[1]}.`);
  const gx = scoringTeam === 'home' ? PITCH.x + PITCH.w : PITCH.x;
  spawnConfetti(match.confetti, gx, PITCH.y + PITCH.h / 2);
  // Freeze the ball in the net for the celebration.
  match.ball.x = gx + (scoringTeam === 'home' ? 12 : -12);
  match.ball.y = PITCH.y + PITCH.h / 2;
  match.ball.z = 0;
  match.ball.vx = 0;
  match.ball.vy = 0;
  match.ball.vz = 0;
  match.ball.carrier = null;
  match.ball.passTarget = null;
}

// How long the celebration lasts before the next kickoff.
export function goalCelebrationLength() {
  return GOAL_CELEBRATE;
}

// The goal banner's text: the scorer's name, big and loud.
export function goalBannerText(match) {
  return match.goalScorer === 'home' ? 'GOOOL! ELANG!' : 'GOOOL! BANTENG!';
}

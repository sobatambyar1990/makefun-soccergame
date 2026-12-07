// Senja Cup — scoring: a shot on target (inside the mouth, under the bar)
// crosses the goal line and becomes a goal; the crowd erupts, the banner
// goes up, and the match pauses to celebrate before the other team kicks off.
import { PITCH, GOAL, BALL_R, COMMENTARY } from './config.js';

const CY = PITCH.y + PITCH.h / 2;

// Returns the team that just scored, or null if the ball did not cross a
// goal line this step. The ball must be moving into the goal, inside the
// mouth, and under the bar — a ball over the bar or outside the mouth is not
// a goal, even if it crosses the line.
export function checkGoalLine(state) {
  const b = state.ball;
  const inMouth = Math.abs(b.y - CY) < GOAL.mouth / 2;
  const underBar = b.z < GOAL.barZ;
  if (!inMouth || !underBar) return null;
  if (b.x - BALL_R <= PITCH.x && b.vx < 0) return 'away'; // away attacks left
  if (b.x + BALL_R >= PITCH.x + PITCH.w && b.vx > 0) return 'home';
  return null;
}

export function scoreGoal(state, teamKey) {
  state.score[teamKey]++;
  state.scorer = teamKey;
  state.crowd = 1;
  state.phase = 'celebrate';
  state.phaseT = 0;
  state.ball.vx = 0;
  state.ball.vy = 0;
  state.ball.vz = 0;
  const line = teamKey === 'home' ? COMMENTARY.goalHome : COMMENTARY.goalAway;
  state.log.unshift(line);
  state.log = state.log.slice(0, 5);
  state.events.push('goal');
}

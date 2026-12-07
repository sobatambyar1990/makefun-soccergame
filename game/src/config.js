// Senja Cup — Kampung Football: all the numbers that tune the game.
// One place for the stage, the pitch, the teams, the formation and the
// physics, so a balance tweak never means hunting through the logic files.

export const VIEW = { width: 1280, height: 800 };

// The pitch sits inside the stands: a green rectangle with room around it
// for the crowd, the floodlights and the advertising boards.
export const PITCH = { x: 120, y: 150, w: 1040, h: 500 };
export const PITCH_CX = PITCH.x + PITCH.w / 2;
export const PITCH_CY = PITCH.y + PITCH.h / 2;

// Goals: the mouth is 140px tall, centred on the pitch; the net is 26px
// deep behind the line. A shot counts only while the ball is under the
// crossbar (z below CROSSBAR_Z).
export const GOAL = { mouth: 140, depth: 26, crossbarZ: 75 };
export const GOAL_TOP = PITCH_CY - GOAL.mouth / 2;
export const GOAL_BOTTOM = PITCH_CY + GOAL.mouth / 2;

// A full match lasts two minutes of game clock.
export const MATCH_SECONDS = 120;
export const KICKOFF_FREEZE = 0.9; // seconds the players hold still at kickoff
export const GOAL_CELEBRATE = 2.6; // seconds of GOOOL! before the next kickoff

export const TEAMS = {
  home: {
    key: 'home',
    name: 'ELANG',
    fullName: 'Elang Jingga',
    colour: '#ff7a1a',
    dark: '#c85a00',
    trim: '#ffd23e',
    attackDir: 1, // home attacks the right-hand goal
  },
  away: {
    key: 'away',
    name: 'BANTENG',
    fullName: 'Banteng Biru',
    colour: '#2b6cff',
    dark: '#1748b5',
    trim: '#bfe0ff',
    attackDir: -1, // away attacks the left-hand goal
  },
};

// 5-a-side shape: one keeper, two defenders, one midfielder, one forward.
// Fractions are measured from the team's own goal line (0) to the far goal
// line (1), so the same shape mirrors for the away side.
export const FORMATION = [
  { role: 'GK', fx: 0.045, fy: 0.5 },
  { role: 'DF', fx: 0.27, fy: 0.26 },
  { role: 'DF', fx: 0.27, fy: 0.74 },
  { role: 'MF', fx: 0.5, fy: 0.5 },
  { role: 'FW', fx: 0.68, fy: 0.5 },
];

export const TUNING = {
  playerSpeed: 150, // px/s, a fresh outfield player jogging
  sprintSpeed: 208, // px/s while Shift is held
  keeperSpeed: 132, // px/s, keepers shuffle along their line
  accel: 900, // px/s^2, how fast a player reaches top speed
  playerRadius: 13,
  ballRadius: 7,
  dribbleOffset: 16, // px ahead of the carrier where the ball sits
  passSpeed: 390, // px/s, a firm ground pass
  passLead: 0.45, // seconds of the receiver's motion the pass leads by
  shootSpeed: 540, // px/s, a full-power shot
  shootLift: 260, // px/s of upward velocity: the shot rises, then drops
  shotRange: 300, // px from goal at which the away AI will try a shot
  shotCooldown: 2.4, // seconds between the away AI's shots
  gravity: 950, // px/s^2 pulling the ball back down
  ballFriction: 0.35, // per second, ground roll decay
  bounce: 0.45, // how much vertical speed survives a bounce
  tackleRange: 17, // px: a defender this close steals the ball
  tackleCooldown: 0.9, // seconds before the same player can tackle again
  pickupRange: 18, // px: a loose ball is won inside this radius
  keeperCatchZ: 70, // a keeper can catch a ball below this height
  keeperDiveError: 35, // px of error in a keeper's dive target
  keeperPuntSpeed: 420, // px/s, the keeper's clearance upfield
  staminaMax: 100,
  sprintDrain: 26, // stamina per second while sprinting
  staminaRegen: 15, // stamina per second while resting
  tiredBelow: 15, // under this stamina a player is tired
  tiredFactor: 0.82, // tired players move at 82% speed
  aiPressRange: 260, // px: the nearest opponent presses inside this
  aiPassWhenClose: 55, // px: away carrier passes when a defender is this near
  crowdExciteDecay: 0.25, // excitement per second back toward calm
};

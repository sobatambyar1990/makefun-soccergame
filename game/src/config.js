// Senja Cup — every number the match runs on.
// One stage, 1280x800 logical pixels; the page scales it to the window.
export const VIEW = { w: 1280, h: 800 };

// The pitch floats inside the stadium bowl, ringed by crowd on all sides.
export const PITCH = { x: 90, y: 110, w: 1100, h: 580 };
export const GOAL = { mouth: 150, depth: 30, post: 6, barZ: 34 };
export const BALL_R = 9;

// A full match is two minutes of play.
export const MATCH_SECONDS = 120;
export const CELEBRATE_SECONDS = 2.6; // banner + confetti after a goal
export const KICKOFF_FREEZE = 0.9; // pause before play resumes

export const TEAMS = {
  home: {
    key: 'home',
    name: 'Elang Jingga',
    short: 'ELANG',
    shirt: '#f97316',
    shorts: '#fff7ed',
    socks: '#ea580c',
    attacks: 1, // home attacks the right-hand goal
  },
  away: {
    key: 'away',
    name: 'Banteng Biru',
    short: 'BANTENG',
    shirt: '#2563eb',
    shorts: '#eff6ff',
    socks: '#1d4ed8',
    attacks: -1, // away attacks the left-hand goal
  },
};

// Kickoff spots, in pitch coordinates: GK, DF, MF, MF, FW.
// The away team mirrors home across the centre spot.
export const FORMATION = [
  { role: 'GK', x: 150, y: 400 },
  { role: 'DF', x: 380, y: 400 },
  { role: 'MF', x: 600, y: 300 },
  { role: 'MF', x: 600, y: 500 },
  { role: 'FW', x: 800, y: 400 },
];

export const TUNING = {
  playerRadius: 13,
  accel: 620, // px/s^2
  maxSpeed: 205, // px/s, outfield
  gkSpeed: 175,
  sprintMult: 1.45,
  tiredMult: 0.82,
  tiredBelow: 15, // stamina under this: the player is tired
  sprintDrain: 26, // stamina lost per second of sprinting
  staminaRegen: 13, // stamina regained per second while not sprinting
  ballFriction: 0.62, // ball speed kept per second while rolling
  ballStop: 6, // below this speed the ball counts as still
  passSpeed: 430,
  shootSpeed: 640,
  shootLift: 150, // a shot's first upward velocity
  gravity: 520, // how fast ball height falls back
  dribbleAhead: 20, // the ball rides this far ahead of its carrier
  stealRadius: 17,
  stealCooldown: 0.9,
  aiShootRange: 300,
  aiShootCooldown: 2.4,
  aiPassChance: 0.35,
  gkDiveRange: 260,
  gkDiveSpeed: 360,
};

export const CROWD_LINES = [
  'GOOOL! Elang Jingga menjebol gawang!',
  'Tendangan keras dari luar kotak penalti!',
  'Umpan terobosan yang indah!',
  'Penonton berdiri! Suasana stadion membara!',
];

export const COMMENTARY = {
  kickoff: 'Kick-off! Elang Jingga memulai serangan.',
  goalHome: 'GOOOL! Elang Jingga mencetak gol!',
  goalAway: 'Gol! Banteng Biru menyamakan kedudukan!',
  fullTimeHome: 'Peluit panjang! Elang Jingga memenangkan Senja Cup!',
  fullTimeAway: 'Peluit panjang! Banteng Biru memenangkan Senja Cup!',
  fullTimeDraw: 'Peluit panjang! Pertandingan berakhir imbang!',
  tired: 'Stamina menipis — jangan terlalu sering sprint!',
};

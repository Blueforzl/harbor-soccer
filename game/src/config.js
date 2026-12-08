// Harbor Soccer — tuning, palette and team identity.
// Every number the game plays by lives here, so a balance tweak is one edit.

export const VIEW = { width: 1280, height: 800 };

// The pitch sits inside the stands; goals sit on its left and right ends.
export const PITCH = {
  x: 96,
  y: 128,
  width: 1088,
  height: 544,
  lineWidth: 3,
  goalDepth: 34,
  goalHalf: 62,
  crossbarHeight: 30,
};

export const MATCH_SECONDS = 120;
export const GOAL_CELEBRATION_SECONDS = 2.8;

export const BALL = {
  radius: 9,
  friction: 0.92, // per second, exponential damping on loose ball
  trapRadius: 20,
  maxShotSpeed: 980,
  minShotSpeed: 380,
  passSpeed: 520,
  gravity: 1500, // pulls the ball's height back to the grass
};

export const PLAYER = {
  radius: 15,
  accel: 1500,
  maxSpeed: 235,
  sprintMultiplier: 1.38,
  dribbleSpeed: 0.92, // ball carrier runs a touch slower
  staminaMax: 100,
  sprintDrainPerSecond: 26,
  staminaRegenPerSecond: 15,
  sprintFloor: 12, // below this a player cannot sprint
  tackleRadius: 20,
  tackleSeconds: 0.32, // pressed against a carrier this long wins the ball
  trapCooldownSeconds: 0.25,
};

export const AI = {
  pressRadius: 240, // an opponent this close to the carrier starts pressing
  shootRange: 330, // carrier inside this range of the goal may shoot
  passWhenPressedRadius: 90,
  keeperRushLine: 150, // keeper leaves the line when the ball is this close
  supportShift: 0.35, // how far teammates drift toward the ball
};

export const TEAMS = {
  home: {
    key: 'home',
    name: 'Harbor Gulls',
    short: 'GULLS',
    attackX: 1, // attacks the right-hand goal
    kit: '#0e7c7b',
    kitTrim: '#f4f1e6',
    shorts: '#123f3e',
    skin: '#f2c89b',
    players: [
      { number: 1, role: 'keeper', name: 'Marlow' },
      { number: 4, role: 'defender', name: 'Kett' },
      { number: 5, role: 'defender', name: 'Brine' },
      { number: 8, role: 'midfield', name: 'Sorrel' },
      { number: 9, role: 'forward', name: 'Pike' },
    ],
  },
  away: {
    key: 'away',
    name: 'Cinder Foxes',
    short: 'FOXES',
    attackX: -1, // attacks the left-hand goal
    kit: '#e8590c',
    kitTrim: '#2b2118',
    shorts: '#2b2118',
    skin: '#e8b48c',
    players: [
      { number: 1, role: 'keeper', name: 'Ash' },
      { number: 2, role: 'defender', name: 'Rust' },
      { number: 3, role: 'defender', name: 'Flint' },
      { number: 7, role: 'midfield', name: 'Ember' },
      { number: 10, role: 'forward', name: 'Soot' },
    ],
  },
};

// Crowd colours for the stands, picked from a seeded shuffle at boot.
export const CROWD_COLORS = [
  '#f4f1e6', '#ffd166', '#ef476f', '#118ab2', '#06d6a0',
  '#f78c6b', '#c77dff', '#90be6d', '#f9c74f', '#577590',
];

export const PALETTE = {
  grassLight: '#3f9e4d',
  grassDark: '#378a44',
  line: 'rgba(255,255,255,0.92)',
  stand: '#22303c',
  standRoof: '#18242e',
  board: '#101820',
  boardEdge: '#2c3e50',
  ink: '#f4f1e6',
  muted: '#b9c4c9',
  gold: '#ffd166',
  danger: '#ef476f',
};

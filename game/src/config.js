// All the numbers that define the match: pitch size, teams, physics and rules.
// Nothing here reads the network or the clock; the match is fully deterministic
// from the seed in the URL (?seed=) plus the player's inputs.
export const PITCH = {
  width: 960,
  height: 600,
  /** Pixels of HUD strip above the pitch. */
  hudHeight: 64,
  /** Pixels of crowd strip around the pitch. */
  crowd: 26,
  /** Pixels of footer strip under the pitch, for stamina and the hint line. */
  footer: 38,
  goalMouth: 150,
  goalDepth: 26,
};

export const CANVAS = {
  width: PITCH.width + PITCH.crowd * 2,
  height: PITCH.hudHeight + PITCH.height + PITCH.crowd + PITCH.footer,
};

/** A full match lasts three minutes of play. */
export const MATCH_SECONDS = 180;
/** How long the GOAL banner freezes play before the next kickoff. */
export const GOAL_CELEBRATION_SECONDS = 2.6;
/** Fixed physics step, so replays and screenshots are deterministic. */
export const STEP = 1 / 60;

export const PLAYER = {
  radius: 13,
  walkSpeed: 175,
  sprintSpeed: 262,
  /** Stamina drained per second of sprinting, regained per second of walking. */
  sprintDrain: 34,
  walkRegen: 14,
  idleRegen: 24,
  /** A sprint below this stamina is refused until it recovers a little. */
  sprintFloor: 12,
  /** How close the ball must be to be trapped and dribbled. */
  trapRadius: 18,
};

export const BALL = {
  radius: 8,
  /** Fraction of velocity kept per second while rolling (friction). */
  rollKeep: 0.42,
  /** Fraction kept when the ball hits a post or the crossbar of the goal frame. */
  postKeep: 0.55,
  passSpeed: 430,
  shootSpeed: 640,
  /** Ball speed below which a nearby player can trap it. */
  trapSpeed: 260,
};

export const TEAM_HOME = {
  key: 'home',
  name: 'Harimau Merah',
  short: 'HARIMAU',
  kit: '#d8402f',
  kitTrim: '#ffffff',
  shorts: '#8f1f14',
  /** Attacks the right-hand goal. */
  attacks: 1,
};

export const TEAM_AWAY = {
  key: 'away',
  name: 'Elang Biru',
  short: 'ELANG',
  kit: '#2b6fd3',
  kitTrim: '#ffffff',
  shorts: '#123a75',
  /** Attacks the left-hand goal. */
  attacks: -1,
};

/**
 * Where each shirt lines up at kickoff, as fractions of the pitch, measured from
 * the goal that team defends. Index 0 is always the goalkeeper.
 */
export const FORMATION = [
  { x: 0.045, y: 0.5, role: 'keeper' },
  { x: 0.26, y: 0.26, role: 'defender' },
  { x: 0.26, y: 0.74, role: 'defender' },
  { x: 0.46, y: 0.5, role: 'midfield' },
  { x: 0.62, y: 0.5, role: 'forward' },
];

/** Key bindings shown on the title screen and the HUD hint line. */
export const KEYS = {
  up: ['ArrowUp', 'KeyW'],
  down: ['ArrowDown', 'KeyS'],
  left: ['ArrowLeft', 'KeyA'],
  right: ['ArrowRight', 'KeyD'],
  passOrShoot: ['Space', 'KeyJ'],
  shoot: ['KeyK'],
  sprint: ['ShiftLeft', 'ShiftRight'],
  start: ['Enter'],
};

/** Colours used only for the crowd dots around the pitch. */
export const CROWD_COLOURS = ['#f2c14e', '#e26d5a', '#7fb069', '#5a8fd6', '#e8e8e8', '#c77dff'];

// Liga Nusantara — Garuda vs Komodo. Every number that tunes the game lives here,
// so a balance change is one edit, never a hunt through the logic.
export const STEP = 1 / 60;

/** The canvas the game draws on, in pixels. Screenshots are taken at this size. */
export const VIEW = { width: 1280, height: 720 };

/** The pitch, in the same pixels. A margin around it holds the crowd stands. */
export const PITCH = {
  x: 90,
  y: 96,
  width: 1100,
  height: 500,
  goalDepth: 26,
  goalWidth: 150,
};

/** A match lasts two minutes of play. */
export const MATCH_SECONDS = 120;
/** A goal celebration freezes play for this long before the next kick-off. */
export const CELEBRATION_SECONDS = 2.6;
/** Leading by this many goals ends the match early. */
export const MERCY_GOALS = 4;

/** How fast a player runs, in pixels per second, and how sprinting changes it. */
export const PLAYER = {
  radius: 13,
  walkSpeed: 205,
  sprintSpeed: 285,
  acceleration: 2400,
  /** Sprinting drains stamina this fast (points per second, out of 100). */
  staminaDrain: 34,
  /** Stamina comes back this fast when the player is not sprinting. */
  staminaRegen: 22,
  /** Below this stamina a sprint does nothing. */
  sprintFloor: 12,
  /** A pass is received cleanly inside this many pixels of the receiver. */
  trapRadius: 26,
};

/** The ball: how it rolls, bounces and rises on a shot. */
export const BALL = {
  radius: 9,
  /** Rolling friction per second; a pass keeps most of its speed. */
  friction: 0.55,
  /** How much speed a wall bounce keeps. */
  wallBounce: 0.55,
  /** A pass leaves the foot at this speed. */
  passSpeed: 520,
  /** A shot at full charge leaves at this speed. */
  shotSpeed: 820,
  /** A shot rises this high (pixels of shadow offset) at full charge. */
  maxRise: 46,
  /** How long a shot stays up, in seconds. */
  riseTime: 0.55,
};

/** Shooting: holding Space charges the shot; the bar fills over this long. */
export const SHOOT = {
  chargeSeconds: 0.9,
  /** Inside this distance of the goal a shot is aimed at a corner. With
   * eleven a side the press arrives early, so carriers shoot from further
   * out rather than being tackled on the edge of the box. */
  closeRange: 380,
  /** The keeper covers this much of the goal mouth on a dive. */
  keeperReach: 74,
};

/** The two teams: names, kits and home spots. Garuda attacks right first. */
export const TEAMS = [
  {
    name: 'Garuda',
    short: 'GAR',
    shirt: '#d6262e',
    shirtDark: '#9c171d',
    shorts: '#ffffff',
    socks: '#d6262e',
    skin: ['#f2c89b', '#e8b07e', '#c98d5f', '#8a5a33', '#f2c89b', '#e8b07e', '#c98d5f', '#8a5a33', '#f2c89b', '#e8b07e', '#c98d5f'],
  },
  {
    name: 'Komodo',
    short: 'KOM',
    shirt: '#1d4e9e',
    shirtDark: '#123a7d',
    shorts: '#f5c518',
    socks: '#1d4e9e',
    skin: ['#e8b07e', '#f2c89b', '#8a5a33', '#c98d5f', '#e8b07e', '#f2c89b', '#8a5a33', '#c98d5f', '#e8b07e', '#f2c89b', '#8a5a33'],
  },
];

/**
 * Where each player stands at kick-off, as a fraction of the pitch from their
 * own goal (x) and across it (y). Index 0 is the keeper, then the back four,
 * the midfield four, then the two strikers: a 4-4-2. The away team mirrors
 * these spots. The kick-off taker stands by the centre spot, and the strikers
 * start behind it: a kick-off is a build-up, not a two-second sprint at the goal.
 */
export const FORMATION = [
  { x: 0.045, y: 0.5, role: 'keeper' },
  { x: 0.2, y: 0.14, role: 'defender' },
  { x: 0.17, y: 0.36, role: 'defender' },
  { x: 0.17, y: 0.64, role: 'defender' },
  { x: 0.2, y: 0.86, role: 'defender' },
  { x: 0.38, y: 0.14, role: 'midfielder' },
  { x: 0.36, y: 0.38, role: 'midfielder' },
  { x: 0.36, y: 0.62, role: 'midfielder' },
  { x: 0.38, y: 0.86, role: 'midfielder' },
  { x: 0.47, y: 0.44, role: 'forward' },
  { x: 0.47, y: 0.58, role: 'forward' },
];

/** Colours of the ground, lines and stands. */
export const COLOURS = {
  grassA: '#3f9e4d',
  grassB: '#379144',
  line: '#f4f7f2',
  stand: '#2c2f38',
  standRoof: '#23262e',
  crowdA: '#e8e6df',
  crowdB: '#f5c518',
  crowdC: '#d6262e',
  crowdD: '#1d4e9e',
  hud: '#101319',
  hudText: '#f4f7f2',
  accent: '#f5c518',
};

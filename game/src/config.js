// Every tuning number and colour in one place. The sea is a fixed world the
// camera pans over; the canvas is 1280x720 logical pixels and the renderer
// scales it to the window, so no rule below depends on the screen size.
export const VIEW = { width: 1280, height: 720 };

export const WORLD = { width: 3600, height: 2600 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

export const SHIP = {
  length: 64,
  beam: 26,
  /** Top speed in px/s with a full sail, a following wind and an empty hold. */
  baseSpeed: 165,
  /** How fast the bow swings, radians per second at full speed. */
  turnRate: 1.15,
  /** Cannon range in px; the arc drawn on the water reaches this far. */
  cannonRange: 520,
  /** Seconds between broadsides at full crew; fewer crew reload slower. */
  reloadSeconds: 1.4,
  /** Cannonballs in one broadside. */
  ballsPerVolley: 3,
  /** Hull damage one of our balls does to an enemy. */
  ballDamage: 22,
  /** Hull points of the player's ship. */
  hull: 100,
  /** Crew at the start; crew rows the ship and reloads the guns. */
  crew: 12,
  /** Cargo the hold takes, in units. */
  holdCapacity: 20,
  /** Cannonballs carried at the start. */
  balls: 10,
};

export const ENEMY = {
  length: 58,
  beam: 24,
  baseSpeed: 132,
  turnRate: 0.95,
  hull: 60,
  /** How close an enemy likes to sit before it opens fire. */
  preferredRange: 380,
  /** Seconds between enemy volleys. */
  reloadSeconds: 3.2,
  /** Hull damage one enemy ball does. */
  ballDamage: 8,
  /** Gold the player loots from a sunk enemy. */
  lootGold: 25,
  /** Score for sinking one. */
  sinkScore: 150,
  /** At most this many enemies hunt at once. */
  maxActive: 3,
  /** Seconds between spawn attempts; shrinks as the game goes on. */
  spawnInterval: 26,
  spawnIntervalMin: 14,
};

/** Gold the player must carry before the treasure island pays out. */
export const WIN_GOLD = 150;

export const PICKUP = {
  radius: 26,
  /** How many float at once. */
  maxActive: 9,
  spawnInterval: 3.5,
};

export const WIND = {
  /** Knots at the start; the wind freshens and drops between 3 and 13. */
  strength: 7,
  min: 3,
  max: 13,
  /** Radians the wind can veer per second. */
  veerRate: 0.02,
};

export const PALETTE = {
  seaDeep: '#0d3b5c',
  seaShallow: '#16608a',
  seaFoam: '#bfe6ef',
  chartLine: 'rgba(255, 244, 214, 0.16)',
  sand: '#e8d29a',
  palm: '#2f7d4f',
  island: '#7fae62',
  rock: '#8d8578',
  hull: '#6b4423',
  hullDark: '#4a2d16',
  deck: '#a9804f',
  sail: '#f6efdd',
  sailShade: '#d9cba6',
  enemySail: '#b03a2e',
  flag: '#141414',
  panel: '#f3e2b3',
  panelEdge: '#7a5a28',
  ink: '#2b1d0e',
  gold: '#f2c94c',
  red: '#d64541',
  green: '#3d8b4f',
  arc: '#ffd94d',
  text: '#f6efdd',
  muted: '#9db8c6',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'black-flag-seas.best';

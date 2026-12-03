// SUNSET GRAND PRIX — every tuning number and colour in one place.
// The whole circuit fits one fixed 1280x720 logical playfield, so the track,
// every car and the HUD are all visible at once: the race reads in a glance.

export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** Laps in a race. */
export const LAPS = 3;

/** Cars on the grid: the player plus five rivals. */
export const CAR_COUNT = 6;

/** Half the track's width, in pixels. Cars wider than this are off the asphalt. */
export const HALF_WIDTH = 48;

/** px/s shown as km/h: 420 px/s reads as 239 km/h. */
export const KMH = 0.57;

export const PLAYER = {
  accel: 430,
  brake: 760,
  reverseMax: 150,
  topSpeed: 425,
  offTrackTop: 175,
  turnRate: 2.9,
  grip: 8.0,
  driftTurn: 1.55,
};

/** Rival skill spread: base top speed, cornering caution and racing-line offset. */
export const RIVALS = [
  { name: 'VEX', color: '#e5484d', number: 7, topSpeed: 418, caution: 0.92, line: -14 },
  { name: 'NOVA', color: '#4f8ef7', number: 12, topSpeed: 410, caution: 0.98, line: 12 },
  { name: 'JUNO', color: '#f2c94c', number: 23, topSpeed: 402, caution: 1.04, line: -6 },
  { name: 'ORIN', color: '#7ee081', number: 31, topSpeed: 396, caution: 1.08, line: 16 },
  { name: 'MIRA', color: '#c678dd', number: 55, topSpeed: 388, caution: 1.12, line: 4 },
];

export const CAR = { length: 34, width: 18, radius: 15 };

/** The circuit's control points, in order. Catmull-Rom smooths them into the
 *  centerline; the first straight (top, heading east) holds the start line.
 *  The corners are drawn wide on purpose: a Catmull-Rom spline kinks where
 *  the heading reverses between neighbours, and a car cannot follow a kink. */
export const TRACK_POINTS = [
  [218, 148],
  [470, 108],
  [760, 112],
  [1000, 168],
  [1108, 318],
  [1012, 470],
  [980, 600],
  [820, 632],
  [620, 600],
  [520, 500],
  [380, 500],
  [214, 462],
  [156, 306],
];

export const PALETTE = {
  grassA: '#3f8f3a',
  grassB: '#388233',
  runoff: '#c9a86a',
  asphalt: '#3d414c',
  asphaltEdge: '#2b2e38',
  asphaltLight: '#464b58',
  edgeLine: '#e8e8e8',
  centreDash: '#f5d76e',
  curbRed: '#d43d3d',
  curbWhite: '#f2f2f2',
  startWhite: '#f8f8f8',
  startBlack: '#181818',
  tree: '#2c6e2a',
  treeDark: '#245e23',
  tire: '#1c1e24',
  tireRing: '#3a3d47',
  stand: '#8a5a2b',
  standRoof: '#b3543f',
  crowd: '#e8e8e8',
  player: '#ffcf3f',
  panel: 'rgba(12, 16, 24, 0.78)',
  panelEdge: 'rgba(255, 255, 255, 0.14)',
  text: '#f4f6f8',
  muted: '#aab2bd',
  gold: '#ffd34d',
  red: '#ff5a5a',
  green: '#7ee081',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best race time is kept between visits (this browser only). */
export const BEST_KEY = 'sunset-grand-prix.best-ms';

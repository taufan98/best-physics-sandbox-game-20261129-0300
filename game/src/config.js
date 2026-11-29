// Crashyard configuration: canvas, physics constants and the part catalog.
// One file, one job: every tunable number for the game lives here.
export const VIEW = { width: 1280, height: 720 };
export const STEP = 1 / 60;
export const GRAVITY_DEFAULT = 1500;
export const WIND_DEFAULT = 0;
// Motor push on a driving wheel (px/s^2). 380 wheelied the vehicle: the
// wheels drove out from under the chassis and it folded onto its side.
// 150 drives it smoothly without tipping.
export const MOTOR_ACCEL = 150;
export const MAX_PARTS = 140;
export const TOOLBAR_HEIGHT = 92;
export const GROUND_Y = 640;
export const GAP_LEFT = 520;
export const GAP_RIGHT = 760;
export const PIT_Y = 712;

// Colours for each material, used by the renderer and the toolbar swatches.
export const MATERIAL = {
  wood: { fill: '#b07a3f', dark: '#7d5222', light: '#d9a35f', line: '#5d3a16' },
  steel: { fill: '#8d99a8', dark: '#5d6875', light: '#c3cedb', line: '#3d454f' },
  crate: { fill: '#c98f3d', dark: '#96691f', light: '#e8b25e', line: '#6d4a12' },
  iron: { fill: '#4a4f57', dark: '#2c2f35', light: '#7d838d', line: '#1c1e22' },
  rubber: { fill: '#2b2b30', dark: '#17171a', light: '#55555e', line: '#0e0e10' },
  rope: { fill: '#d8c08a', dark: '#a68d55', light: '#efe0b0', line: '#7d6534' },
  spring: { fill: '#d94f3d', dark: '#a02c1e', light: '#ff8a70', line: '#6e1d12' },
  bomb: { fill: '#23232a', dark: '#101014', light: '#4a4a55', line: '#000000' },
  star: { fill: '#ffd94a', dark: '#d9a400', light: '#fff0a0', line: '#8a6400' },
};

// The toolbar catalogue. key: keyboard shortcut, kind: factory name in parts.js,
// label: toolbar caption, hint: one-line help shown while the tool is active.
export const PARTS = [
  { key: '1', kind: 'beamWood', label: 'Wood Beam', hint: 'Drag to set length + angle. Snaps to 15 deg. Breaks under heavy load.' },
  { key: '2', kind: 'beamSteel', label: 'Steel Beam', hint: 'Drag to set length + angle. Strong, heavy, hard to break.' },
  { key: '3', kind: 'crate', label: 'Crate', hint: 'Click to drop a sturdy crate. Stack them for towers.' },
  { key: '4', kind: 'ballIron', label: 'Iron Ball', hint: 'Click to drop a heavy ball. Great wrecking ball.' },
  { key: '5', kind: 'ballBouncy', label: 'Bouncy Ball', hint: 'Click to drop a light, very bouncy ball.' },
  { key: '6', kind: 'wheel', label: 'Wheel', hint: 'Click to drop a wheel. Join two to a crate with beams for a vehicle.' },
  { key: '7', kind: 'rope', label: 'Rope', hint: 'Drag between two points. Sags, swings, snaps when overloaded.' },
  { key: '8', kind: 'spring', label: 'Spring', hint: 'Drag between two points. Stretches and bounces back.' },
  { key: '9', kind: 'bomb', label: 'Bomb', hint: 'Click to plant a bomb. It blows after a short fuse — or hit Detonate.' },
  { key: '0', kind: 'star', label: 'Star Crate', hint: 'Click to place a golden star crate. Knock stars off their perch!' },
];

// Tools that are not parts.
export const TOOLS = [
  { key: 'g', kind: 'grab', label: 'Grab', hint: 'Drag any part around. Hold it up, swing it, drop it.' },
  { key: 'e', kind: 'erase', label: 'Erase', hint: 'Click a part to remove it.' },
  { key: 'p', kind: 'pin', label: 'Pin', hint: 'Click a part to nail it to the sky — click again to free it.' },
];

// The three challenges. Each one is a goal beyond free play.
export const CHALLENGES = [
  {
    id: 'bridge', name: 'Bridge the Gap', short: 'BRIDGE',
    goal: 'Span the canyon (520–760) and roll the iron ball to the green flag.',
    tip: 'Wood sags — brace it with triangles or use steel.',
  },
  {
    id: 'tower', name: 'Tower High', short: 'TOWER',
    goal: 'Build a tower that reaches the red banner line and holds for 5 seconds.',
    tip: 'Wide base, light top. Crates stack best.',
  },
  {
    id: 'stars', name: 'Knock the Stars', short: 'STARS',
    goal: 'Knock all 3 golden star crates off their scaffold.',
    tip: 'Balls, bombs and a rolling vehicle all work.',
  },
];

export const TOWER_LINE_Y = 300;
export const FLAG_X = 900;
export const STAR_PERCH = [
  { x: 985, y: 400 }, { x: 1045, y: 400 }, { x: 1105, y: 400 },
];

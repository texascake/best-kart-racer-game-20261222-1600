// Lantern Lagoon Kart — tuning, roster, tracks, items.
// Every number printed on screen (stat bars, track stats, boost tiers) is read
// from this file, so the HUD can never disagree with the simulation.

export const VIEW = { width: 1280, height: 480 };

export const PALETTE = {
  ink: '#0b2233',
  deepTeal: '#0e3a4a',
  lagoon: '#14586b',
  water: '#0d4258',
  waterLight: '#1b6a84',
  amber: '#ffb84d',
  amberSoft: '#ffd28a',
  coral: '#ff6b5e',
  mint: '#7fe3c0',
  paper: '#fff6e5',
  paperDim: '#d8e6e2',
  bamboo: '#3f9e6e',
  bambooDark: '#2c7a52',
  roadA: '#4a4f5e',
  roadB: '#454a59',
  rumbleA: '#e8e3d5',
  rumbleB: '#d84f45',
  lane: '#f5ecd7',
  shoreA: '#175263',
  shoreB: '#14495a',
  sandA: '#c9a86a',
  sandB: '#bd9c5e',
};

export const RACE = {
  laps: 3,
  racers: 8,
  segmentLength: 200,      // world units per road segment
  rumbleLength: 3,         // segments per rumble-strip alternation
  roadWidth: 2100,         // half-width of the road in world units
  cameraHeight: 1050,
  cameraDepth: 0.84,       // 1 / tan(fov/2), ~100 degree field of view
  drawDistance: 110,       // segments drawn ahead
  fogDensity: 5,
  maxSpeed: 12000,         // world units / second at top speed
  accel: 5200,
  brake: -9000,
  decel: -2600,
  offRoadDecel: -7000,
  offRoadLimit: 3600,      // off-road speed cap (labelled on screen)
  centrifugal: 0.31,       // curve pull on the player kart
  driftBoostTier1: 0.45,  // drift meter fraction for tier 1
  driftBoostTier2: 0.85,  // drift meter fraction for tier 2
  driftBoostKmh1: 12,
  driftBoostKmh2: 22,
  itemBoxEvery: 110,        // segments between item-box rows
  countdownSeconds: 3.6,
};

// 8 original racers. Stats are 1..10 and printed as bars on the select screen;
// top speed / accel / grip / bump resistance derive from them in racers.js.
export const RACERS = [
  { name: 'Mira',   title: 'Lantern Keeper', color: '#ffb84d', suit: '#8a4b12', speed: 7, accel: 8, grip: 8, weight: 5 },
  { name: 'Tomo',   title: 'Ferry Pilot',    color: '#ff6b5e', suit: '#7c241c', speed: 8, accel: 6, grip: 6, weight: 7 },
  { name: 'Suki',   title: 'Firefly Scout',  color: '#7fe3c0', suit: '#14532d', speed: 6, accel: 9, grip: 9, weight: 4 },
  { name: 'Bram',   title: 'Bamboo Cutter',  color: '#8ecbff', suit: '#1e3a5f', speed: 9, accel: 5, grip: 5, weight: 9 },
  { name: 'Nila',   title: 'Tide Singer',    color: '#c39bff', suit: '#3b2160', speed: 7, accel: 7, grip: 7, weight: 6 },
  { name: 'Kito',   title: 'Market Runner',  color: '#ffe066', suit: '#6b5510', speed: 8, accel: 8, grip: 5, weight: 5 },
  { name: 'Ayu',    title: 'Paper Maker',    color: '#ff9ecb', suit: '#6d2447', speed: 6, accel: 8, grip: 10, weight: 4 },
  { name: 'Reno',   title: 'Night Fisher',   color: '#9be15d', suit: '#2f4d14', speed: 9, accel: 6, grip: 6, weight: 8 },
];

// 3 tracks. `sections` are [enter, hold, leave, curve, hill] segment counts
// consumed by track.js; lengthKm / curves / difficulty are printed on the
// select screen and computed from the same section data at build time.
export const TRACKS = [
  {
    id: 'lagoon',
    name: 'Lantern Lagoon',
    tagline: 'Festival loop past the stilt houses',
    difficulty: 'EASY',
    scenery: 'houses',
    sky: ['#081c2e', '#0e3a4a', '#7a4a2b'],
    sections: [
      [25, 25, 25, 0, 0], [30, 30, 30, 2, 12], [25, 25, 25, 0, -8],
      [35, 35, 35, -3, 18], [25, 25, 25, 1, 0], [30, 30, 30, 4, -14],
      [25, 25, 25, 0, 10], [35, 35, 35, -2, -6], [25, 25, 25, 3, 16],
      [30, 30, 30, 0, -12], [25, 25, 25, -4, 8], [30, 30, 30, 2, 0],
    ],
  },
  {
    id: 'bamboo',
    name: 'Bamboo Switchbacks',
    tagline: 'Tight S-bends through the grove',
    difficulty: 'MEDIUM',
    scenery: 'bamboo',
    sky: ['#071f24', '#0c3a34', '#5e4a24'],
    sections: [
      [20, 20, 20, 0, 6], [25, 25, 25, 5, 14], [20, 20, 20, -5, -10],
      [25, 25, 25, 4, 20], [20, 20, 20, -6, 0], [25, 25, 25, 3, -16],
      [20, 20, 20, -4, 12], [25, 25, 25, 6, -8], [20, 20, 20, -3, 18],
      [25, 25, 25, 5, -14], [20, 20, 20, -5, 6], [25, 25, 25, 2, -6],
      [20, 20, 20, 0, 0],
    ],
  },
  {
    id: 'causeway',
    name: 'Firefly Causeway',
    tagline: 'Long straights over open water',
    difficulty: 'HARD',
    scenery: 'water',
    sky: ['#0a1830', '#123a5e', '#6e3f33'],
    sections: [
      [40, 40, 40, 0, 0], [30, 30, 30, 3, 24], [40, 40, 40, -2, -20],
      [25, 25, 25, 6, 10], [40, 40, 40, 0, 28], [30, 30, 30, -5, -24],
      [40, 40, 40, 2, 0], [25, 25, 25, -6, 16], [35, 35, 35, 4, -12],
      [40, 40, 40, 0, -8], [30, 30, 30, -3, 20], [35, 35, 35, 1, -16],
    ],
  },
];

// 3 original items. Mechanics are exactly what the HUD label says:
// chili = instant speed burst, bubble = shield that eats one bump/slow,
// firefly magnet = steals speed from the kart directly ahead.
export const ITEMS = {
  chili: {
    id: 'chili', name: 'CHILI BOOST', icon: '🌶', color: '#ff5347',
    blurb: '+30 km/h for 2.5 s', boostKmh: 30, seconds: 2.5,
  },
  bubble: {
    id: 'bubble', name: 'BUBBLE SHIELD', icon: '🫧', color: '#8ecbff',
    blurb: 'Blocks one bump or slow', seconds: 12,
  },
  magnet: {
    id: 'magnet', name: 'FIREFLY MAGNET', icon: '✨', color: '#ffe066',
    blurb: 'Steals speed from kart ahead', stealKmh: 18, seconds: 2,
  },
};
export const ITEM_IDS = Object.keys(ITEMS);

export const CONTROLS_LINE =
  'WASD / ARROWS drive · SHIFT drift · SPACE item · P pause · M mute';

export function kmh(worldSpeed) {
  return Math.round((worldSpeed / RACE.maxSpeed) * 118);
}

export function formatTime(seconds) {
  if (!isFinite(seconds) || seconds == null) return '--:--.-';
  const m = Math.floor(seconds / 60);
  const s = seconds - m * 60;
  return m + ':' + (s < 10 ? '0' : '') + s.toFixed(1);
}

export function formatGap(seconds) {
  if (seconds == null) return '—';
  return '+' + seconds.toFixed(1) + 's';
}

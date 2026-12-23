// Track building: turns the section tables in config.js into road segments
// with curves, hills, scenery sprites, item-box rows and the finish arch.

import { RACE, TRACKS } from './config.js';

const SEG = RACE.segmentLength;

function easeIn(a, b, t) { return a + (b - a) * t * t; }
function easeInOut(a, b, t) { return a + (b - a) * (-Math.cos(t * Math.PI) / 2 + 0.5); }
function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }

// Deterministic PRNG so scenery and shot states are reproducible.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function buildTrack(trackIndex, seed = 7) {
  const def = TRACKS[trackIndex];
  const rand = mulberry32(seed * 1000 + trackIndex * 131);
  const segments = [];
  let lastY = 0;

  function lastSegment() { return segments[segments.length - 1]; }

  function addSegment(curve, y) {
    const n = segments.length;
    segments.push({
      index: n,
      curve,
      p1: { world: { x: 0, y: lastY, z: n * SEG }, camera: {}, screen: {} },
      p2: { world: { x: 0, y, z: (n + 1) * SEG }, camera: {}, screen: {} },
      sprites: [],
      karts: [],
      fog: 0,
      clip: 0,
      looped: false,
      color: Math.floor(n / RACE.rumbleLength) % 2,
      startLine: false,
      itemRow: false,
    });
    lastY = y;
  }

  function addRoad(enter, hold, leave, curve, hill) {
    const startY = lastY;
    const endY = startY + hill * SEG * 0.55;
    const total = enter + hold + leave;
    for (let n = 0; n < enter; n++) {
      addSegment(easeIn(0, curve, n / enter), easeInOut(startY, endY, n / total));
    }
    for (let n = 0; n < hold; n++) {
      addSegment(curve, easeInOut(startY, endY, (enter + n) / total));
    }
    for (let n = 0; n < leave; n++) {
      addSegment(easeInOut(curve, 0, n / leave), easeInOut(startY, endY, (enter + hold + n) / total));
    }
  }

  // Section counts are scaled so a lap takes ~45-55 s at racing speed,
  // matching the lap times the HUD and results table print.
  const LENGTH_SCALE = 2.6;
  for (const [enter, hold, leave, curve, hill] of def.sections) {
    addRoad(Math.round(enter * LENGTH_SCALE), Math.round(hold * LENGTH_SCALE),
      Math.round(leave * LENGTH_SCALE), curve, hill);
  }

  // Close the loop vertically: ease the final segments back to y=0.
  const tail = Math.min(40, segments.length);
  for (let i = 0; i < tail; i++) {
    const seg = segments[segments.length - tail + i];
    const t = (i + 1) / tail;
    seg.p2.world.y = seg.p2.world.y * (1 - t);
    if (i + 1 < tail) segments[segments.length - tail + i + 1].p1.world.y = seg.p2.world.y;
  }
  segments[segments.length - 1].p2.world.y = 0;

  const trackLength = segments.length * SEG;

  // --- scenery -------------------------------------------------------------
  for (let n = 0; n < segments.length; n++) {
    const seg = segments[n];
    // Lantern posts hug both edges of the road, alternating warm colours.
    if (n % 6 === 0) {
      seg.sprites.push({ type: 'lantern', offset: -1.55, hue: n % 12 === 0 ? 0 : 1 });
      seg.sprites.push({ type: 'lantern', offset: 1.55, hue: n % 12 === 0 ? 1 : 0 });
    }
    // Theme scenery further out, seeded so every build looks the same.
    const roll = rand();
    if (def.scenery === 'houses') {
      if (n % 14 === 4) seg.sprites.push({ type: 'house', offset: -3.4 - rand() * 1.6, seed: rand() });
      if (n % 17 === 9) seg.sprites.push({ type: 'house', offset: 3.6 + rand() * 1.8, seed: rand() });
      if (roll < 0.10) seg.sprites.push({ type: 'palm', offset: (rand() < 0.5 ? -1 : 1) * (2.3 + rand()), seed: rand() });
    } else if (def.scenery === 'bamboo') {
      // Dense grove walls on both sides + grass tufts at the dirt edge.
      if (n % 2 === 0) seg.sprites.push({ type: 'bamboo', offset: -(2.0 + rand() * 2.4), seed: rand() });
      if (n % 2 === 1) seg.sprites.push({ type: 'bamboo', offset: 2.0 + rand() * 2.4, seed: rand() });
      if (n % 4 === 2) seg.sprites.push({ type: 'grass', offset: (rand() < 0.5 ? -1 : 1) * (1.7 + rand() * 0.7), seed: rand() });
      if (n % 23 === 7) seg.sprites.push({ type: 'house', offset: (rand() < 0.5 ? -1 : 1) * 4.4, seed: rand() });
    } else {
      // Causeway over open water: stone pylons at the edges, buoys beyond.
      if (n % 8 === 0) {
        seg.sprites.push({ type: 'pylon', offset: -1.78, seed: rand() });
        seg.sprites.push({ type: 'pylon', offset: 1.78, seed: rand() });
      }
      if (n % 7 === 3) seg.sprites.push({ type: 'buoy', offset: -(2.7 + rand() * 2.2), seed: rand() });
      if (n % 7 === 6) seg.sprites.push({ type: 'buoy', offset: 2.7 + rand() * 2.2, seed: rand() });
      if (n % 5 === 2) seg.sprites.push({ type: 'grass', offset: (rand() < 0.5 ? -1 : 1) * (2.2 + rand()), seed: rand() });
      if (n % 29 === 12) seg.sprites.push({ type: 'house', offset: (rand() < 0.5 ? -1 : 1) * 4.8, seed: rand() });
    }
    // Chevron warning signs only where the road really bends ahead, pointing
    // the way the curve actually goes (never decoration on a straight).
    if (roll > 0.90) {
      let curveAhead = 0;
      for (let k = 6; k < 30; k++) curveAhead += segments[(n + k) % segments.length].curve;
      curveAhead /= 24;
      if (Math.abs(curveAhead) > 1.1) {
        seg.sprites.push({
          type: 'sign', offset: (curveAhead > 0 ? -1 : 1) * 1.9,
          seed: rand(), dir: Math.sign(curveAhead),
        });
      }
    }
  }

  // --- item-box rows ---------------------------------------------------------
  // A row of 3 boxes spans the road; driving through one grants a random item.
  const itemRows = [];
  for (let n = 60; n < segments.length - 30; n += RACE.itemBoxEvery) {
    segments[n].itemRow = true;
    itemRows.push(n);
    for (const offset of [-0.55, 0, 0.55]) {
      segments[n].sprites.push({ type: 'itembox', offset, taken: false, respawnAt: 0 });
    }
  }

  // --- start / finish --------------------------------------------------------
  for (let n = 0; n < 3; n++) segments[n].startLine = true;
  segments[2].sprites.push({ type: 'arch', offset: 0 });
  // Grid slots painted behind the line (segments just before wrap).
  const gridSlots = [];
  const gridOffsets = [-0.85, 0.18, -0.18, 0.52, -0.38, 0.85, -0.62, 0];
  for (let i = 0; i < RACE.racers; i++) {
    // Wide diagonal stagger: alternating lanes spread across the tarmac and
    // every kart a little further back than the one ahead, so all 8 bodies
    // read on the grid from the chase camera (none hidden behind another).
    gridSlots.push({
      distance: trackLength - (7 + i * 2.0) * SEG,
      offset: gridOffsets[i],
    });
  }

  // Minimap outline integrated from the real curve data: heading turns with
  // each segment's curve, with a constant bias so the loop closes after one
  // lap, then the residual drift is detrended. Bends on the map are the
  // bends in the road, and each track's outline is visibly its own shape.
  const mapOutline = buildMapOutline(segments);

  // Printed stats, derived from the same data the sim uses.
  const curveCount = def.sections.filter((s) => Math.abs(s[3]) >= 2).length;
  const stats = {
    lengthKm: (trackLength / 380000).toFixed(1),
    curves: curveCount,
    segments: segments.length,
    itemRows: itemRows.length,
  };

  return {
    def, segments, trackLength, itemRows, gridSlots, stats, mapOutline,
    segmentAt(z) {
      const n = segments.length;
      return segments[Math.floor(z / SEG) % n < 0
        ? (Math.floor(z / SEG) % n) + n
        : Math.floor(z / SEG) % n];
    },
    clampOffset(v) { return clamp(v, -2.6, 2.6); },
  };
}

// Integrate segment curves into a closed 2D outline, normalised to [-1, 1]
// with aspect preserved. Sampled every 4 segments (~450 points per track).
function buildMapOutline(segments) {
  const TURN = 0.0016; // radians of heading per curve-unit per segment
  let totalTurn = 0;
  for (const seg of segments) totalTurn += seg.curve * TURN;
  const bias = (Math.PI * 2 - totalTurn) / segments.length;
  let heading = -Math.PI / 2, x = 0, y = 0;
  const raw = [{ x, y }];
  segments.forEach((seg, i) => {
    heading += seg.curve * TURN + bias;
    x += Math.cos(heading);
    y += Math.sin(heading);
    if (i % 4 === 3) raw.push({ x, y });
  });
  // Detrend so the last point lands back on the first (closed loop).
  const end = raw[raw.length - 1];
  const points = raw.map((p, i) => {
    const t = i / (raw.length - 1);
    return { x: p.x - end.x * t, y: p.y - end.y * t };
  });
  let minX = 1e9, maxX = -1e9, minY = 1e9, maxY = -1e9;
  for (const p of points) {
    minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x);
    minY = Math.min(minY, p.y); maxY = Math.max(maxY, p.y);
  }
  const scale = 2 / Math.max(maxX - minX, maxY - minY);
  const cx = (minX + maxX) / 2, cy = (minY + maxY) / 2;
  return points.map((p) => ({ x: (p.x - cx) * scale, y: (p.y - cy) * scale }));
}

// Point on the minimap outline at a lap-progress fraction (0..1).
export function mapPointAt(track, progress) {
  const pts = track.mapOutline;
  const f = ((progress % 1) + 1) % 1;
  const idx = f * (pts.length - 1);
  const i = Math.floor(idx);
  const a = pts[i], b = pts[Math.min(pts.length - 1, i + 1)];
  const t = idx - i;
  return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
}

export function trackStatsLine(track) {
  return `${track.stats.lengthKm} km · ${track.stats.curves} curves · ${track.stats.itemRows} item rows · ${RACE.laps} laps`;
}

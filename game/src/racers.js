// Racers: player physics helpers, rival AI, items, standings.
// A kart's `distance` is total world units travelled (lap = distance /
// trackLength); `offset` is lateral position in road half-widths (-1..1 on
// the tarmac). Position and gaps are always derived from distance, so the
// standings tower, minimap and results table can never disagree.

import { CUP_POINTS, ITEMS, ITEM_IDS, RACE, RACERS } from './config.js';
import { mulberry32 } from './track.js';

export function makeKart(racerIndex, isPlayer, gridSlot) {
  const def = RACERS[racerIndex];
  return {
    racerIndex,
    def,
    name: def.name,
    isPlayer,
    distance: gridSlot.distance,
    offset: gridSlot.offset,
    speed: 0,
    // Derived from the printed 1..10 stats.
    topSpeed: RACE.maxSpeed * (0.86 + def.speed * 0.016),
    accelRate: RACE.accel * (0.75 + def.accel * 0.05),
    grip: 0.7 + def.grip * 0.06,
    weight: def.weight,
    steerVisual: 0,
    driftCharge: 0,
    drifting: false,
    boostTimer: 0,
    boostKmh: 0,
    item: null,
    shieldTimer: 0,
    slowTimer: 0,
    itemsUsed: 0,
    topKmhSeen: 0,
    lapTimes: [],
    lapStartTime: 0,
    currentLap: 1,
    finished: false,
    finishTime: null,
    aiSeed: mulberry32(9000 + racerIndex * 77),
    aiWanderPhase: racerIndex * 1.7,
    bumpCooldown: 0,
    slipstream: false,
  };
}

export function lapOf(kart, trackLength) {
  return Math.max(1, Math.min(RACE.laps, Math.floor(kart.distance / trackLength) + 1));
}

export function raceProgress(kart, trackLength) {
  return kart.distance / (trackLength * RACE.laps);
}

// Sorted standings with gaps in seconds (distance delta / reference speed).
export function standings(karts) {
  const sorted = [...karts].sort((a, b) => b.distance - a.distance);
  const leader = sorted[0];
  return sorted.map((kart, i) => ({
    kart,
    position: i + 1,
    gapSeconds: i === 0 ? 0
      : (leader.distance - kart.distance) / Math.max(4000, kart.speed || 8000),
  }));
}

// Award cup points for one finished race. `orderedRacerIndices` is P1..P8;
// returns the points each racer earned this race and adds them into the
// running cup totals map (racerIndex -> total) in place.
export function awardCupPoints(cupTotals, orderedRacerIndices) {
  const earned = {};
  orderedRacerIndices.forEach((racerIndex, i) => {
    const pts = CUP_POINTS[i] || 0;
    earned[racerIndex] = pts;
    cupTotals[racerIndex] = (cupTotals[racerIndex] || 0) + pts;
  });
  return earned;
}

export function playerPosition(karts) {
  const player = karts.find((k) => k.isPlayer);
  return 1 + karts.filter((k) => k !== player && k.distance > player.distance).length;
}

// Mild rubber-banding: rivals far behind gain up to +4% top speed, rivals far
// ahead lose up to -4%. Keeps the pack honest but the race close.
export function rubberBandFactor(kart, player) {
  const delta = player.distance - kart.distance;
  const clamped = Math.max(-9000, Math.min(9000, delta));
  return 1 + (clamped / 9000) * 0.04;
}

export function updateRival(kart, dt, track, player, raceTime) {
  if (kart.finished) {
    kart.speed = Math.max(0, kart.speed - RACE.decel * -1 * dt * 0.4);
    kart.distance += kart.speed * dt;
    return;
  }
  const seg = track.segmentAt(kart.distance);
  const ahead = track.segmentAt(kart.distance + RACE.segmentLength * 14);
  const curveAhead = Math.max(Math.abs(seg.curve), Math.abs(ahead.curve));

  let target = kart.topSpeed * rubberBandFactor(kart, player);
  // Brake for sharp bends, scaled by grip stat.
  if (curveAhead > 3) target *= 0.72 + kart.grip * 0.16;
  else if (curveAhead > 1.5) target *= 0.88;
  if (kart.slowTimer > 0) { target *= 0.55; kart.slowTimer -= dt; }
  if (kart.boostTimer > 0) { target += kart.boostKmh * 90; kart.boostTimer -= dt; }
  if (kart.shieldTimer > 0) kart.shieldTimer -= dt;

  if (kart.speed < target) kart.speed = Math.min(target, kart.speed + kart.accelRate * dt);
  else kart.speed = Math.max(target, kart.speed - 6000 * dt);

  // Racing line: drift toward the inside of the bend plus a slow wander so
  // rivals are not glued to one line; avoid karts directly ahead.
  const inside = -Math.sign(ahead.curve || seg.curve) * 0.45;
  let desired = inside + Math.sin(raceTime * 0.35 + kart.aiWanderPhase) * 0.28;
  desired = Math.max(-0.78, Math.min(0.78, desired));
  const steerRate = 0.55 * kart.grip;
  kart.offset += Math.max(-steerRate * dt, Math.min(steerRate * dt, desired - kart.offset));
  kart.steerVisual = Math.max(-1, Math.min(1, (desired - kart.offset) * 2.2));
  kart.drifting = curveAhead > 3.2 && kart.speed > kart.topSpeed * 0.62;

  kart.distance += kart.speed * dt;
  kart.topKmhSeen = Math.max(kart.topKmhSeen, Math.round((kart.speed / RACE.maxSpeed) * 118));

  // Rivals occasionally fire items so the player sees them used.
  if (kart.item && kart.aiSeed() < dt * 0.22) useItem(kart, null, []);
}

export function grantRandomItem(kart, rand) {
  kart.item = ITEM_IDS[Math.floor(rand() * ITEM_IDS.length)];
  return kart.item;
}

// Fire the held item. Returns a label describing exactly what happened,
// which the HUD prints (mechanics are never silent).
export function useItem(kart, allKarts, events) {
  if (!kart.item) return null;
  const item = ITEMS[kart.item];
  kart.item = null;
  kart.itemsUsed += 1;
  let label = `${kart.name}: ${item.name}`;
  if (item.id === 'chili') {
    kart.boostTimer = item.seconds;
    kart.boostKmh = item.boostKmh;
    label += ` +${item.boostKmh} km/h`;
  } else if (item.id === 'bubble') {
    kart.shieldTimer = item.seconds;
    label += ' — shield up';
  } else if (item.id === 'magnet' && allKarts) {
    const ahead = allKarts
      .filter((k) => k !== kart && k.distance > kart.distance)
      .sort((a, b) => a.distance - b.distance)[0];
    if (ahead && ahead.distance - kart.distance < 14000) {
      if (ahead.shieldTimer > 0) {
        ahead.shieldTimer = 0;
        label += ` — SHIELD BLOCKED by ${ahead.name}`;
      } else {
        ahead.slowTimer = item.seconds;
        kart.boostTimer = item.seconds;
        kart.boostKmh = item.stealKmh;
        label += ` — MAGNET PULL +${item.stealKmh} km/h from ${ahead.name}`;
      }
    } else {
      kart.boostTimer = 1.2;
      kart.boostKmh = 10;
      label += ' — no kart ahead, +10 km/h';
    }
  }
  if (events) events.push({ text: label, at: performance.now() / 1000, color: item.color });
  return label;
}

// Kart-to-kart bumps: overlapping karts exchange speed by weight; a bubble
// shield eats the slowdown. Reports whether the player was bumped and
// whether their bubble shield blocked it (both labelled on the HUD).
export function resolveBumps(karts) {
  let playerBumped = false;
  let playerShieldBlocked = false;
  for (let i = 0; i < karts.length; i++) {
    for (let j = i + 1; j < karts.length; j++) {
      const a = karts[i], b = karts[j];
      const dz = Math.abs(a.distance - b.distance);
      const dx = Math.abs(a.offset - b.offset);
      if (dz < 520 && dx < 0.34 && a.bumpCooldown <= 0 && b.bumpCooldown <= 0) {
        const push = (a.offset < b.offset ? -1 : 1) * 0.16;
        a.offset += push * (b.weight / (a.weight + b.weight)) * 2;
        b.offset -= push * (a.weight / (a.weight + b.weight)) * 2;
        for (const kart of [a, b]) {
          if (kart.shieldTimer > 0) {
            kart.shieldTimer = 0;
            if (kart.isPlayer) playerShieldBlocked = true;
          } else kart.speed *= 0.82;
          kart.bumpCooldown = 0.7;
          if (kart.isPlayer) playerBumped = true;
        }
      }
    }
  }
  return { bumped: playerBumped, shieldBlocked: playerShieldBlocked };
}

export function tickCooldowns(karts, dt) {
  for (const kart of karts) {
    if (kart.bumpCooldown > 0) kart.bumpCooldown -= dt;
  }
}

// Lantern Lagoon Kart — game state machine and main loop.
// Phases: select -> countdown -> race -> results (pause overlays race).
// ?shot=grid|race|final|results seeds a deterministic real game state for
// screenshots; the same update/render code draws it, frozen for the camera.

import { ITEMS, RACE, RACERS, TRACKS, kmh } from './config.js';
import { buildTrack, mulberry32 } from './track.js';
import {
  awardCupPoints, grantRandomItem, lapOf, makeKart, playerPosition,
  resolveBumps, standings, tickCooldowns, updateRival, useItem,
} from './racers.js';
import { drawBackground, drawFireflies, drawKart, renderRoad } from './render.js';
import { drawBanner, drawCountdown, drawHud, drawPause, drawResults, drawSelect } from './hud.js';
import { drawGuide } from './guide.js';
import { GameAudio } from './audio.js';
import { Input, hitBox } from './input.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = 1280;
canvas.height = 480;
const statusEl = document.getElementById('status');

const params = new URLSearchParams(location.search);
const shotMode = params.get('shot');
const seed = Number(params.get('seed') || 7);

const audio = new GameAudio();
const input = new Input(canvas);

const state = {
  phase: 'select',
  time: 0,
  raceTime: 0,
  countdown: 0,
  lastCountBeep: 99,
  selectedTrack: 0,
  selectedRacer: 0,
  trackPreviews: TRACKS.map((_, i) => buildTrack(i, seed)),
  track: null,
  karts: [],
  events: [],
  banner: null,
  skyOffset: 0,
  attractPosition: 0,
  paused: false,
  showGuide: false,
  finishDelay: 0,
  rand: mulberry32(seed * 7919 + 13),
  trackCards: [], racerCards: [], startButton: null,
  againButton: null, selectButton: null,
  // 3-track cup: points accumulate across races (config CUP_POINTS).
  cupRound: 1, cupPoints: {}, cupRacePoints: {}, cupAwarded: false,
  currentTrackIndex: 0,
};

function player() { return state.karts.find((k) => k.isPlayer); }

function announce(text) { if (statusEl) statusEl.textContent = text; }

function pushEvent(text, color) {
  state.events.push({ text, at: state.time, color });
  if (state.events.length > 6) state.events.shift();
}

function showBanner(main, sub, seconds = 2.6, color, y) {
  state.banner = { main, sub, until: state.time + seconds, color, y };
}

// --- race setup ------------------------------------------------------------------
function setupRace(trackIndex, racerIndex) {
  state.currentTrackIndex = trackIndex;
  state.cupAwarded = false;
  state.cupRacePoints = {};
  state.track = buildTrack(trackIndex, seed);
  const slots = state.track.gridSlots;
  // Player starts at the back of the grid (P8) and earns every place.
  const rivalRacers = RACERS.map((_, i) => i).filter((i) => i !== racerIndex);
  // Deterministic shuffle of rival grid order.
  const rand = mulberry32(seed * 31 + trackIndex * 7 + racerIndex);
  for (let i = rivalRacers.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [rivalRacers[i], rivalRacers[j]] = [rivalRacers[j], rivalRacers[i]];
  }
  state.karts = [];
  rivalRacers.forEach((racerIdx, slotIdx) => {
    const slot = slots[slotIdx];
    const kart = makeKart(racerIdx, false, slot);
    kart.distance = slot.distance - state.track.trackLength; // negative: before the line
    state.karts.push(kart);
  });
  const playerSlot = slots[RACE.racers - 1];
  const hero = makeKart(racerIndex, true, playerSlot);
  hero.distance = playerSlot.distance - state.track.trackLength - 10; // P8, clear of P7
  state.karts.push(hero);

  state.raceTime = 0;
  state.events = [];
  state.banner = null;
  state.paused = false;
  state.finishDelay = 0;
  state.phase = 'countdown';
  state.countdown = RACE.countdownSeconds;
  state.lastCountBeep = 99;
  announce(`${state.track.def.name}: 8 racers on the grid, ${RACE.laps} laps.`);
}

function startSelectedRace() {
  audio.ensure();
  // Starting from the select screen begins a fresh 3-track cup.
  state.cupRound = 1;
  state.cupPoints = {};
  setupRace(state.selectedTrack, state.selectedRacer);
}

// Results-screen R / button: advance the cup to the next track, or start a
// fresh cup (same track) after race 3. Points carry over between cup races.
function nextCupRace() {
  audio.ensure();
  if (state.cupRound < 3) {
    state.cupRound += 1;
    state.selectedTrack = (state.currentTrackIndex + 1) % TRACKS.length;
  } else {
    state.cupRound = 1;
    state.cupPoints = {};
  }
  setupRace(state.selectedTrack, state.selectedRacer);
}

// --- player physics ----------------------------------------------------------------
function updatePlayer(dt) {
  const kart = player();
  const track = state.track;
  const seg = track.segmentAt(kart.distance);
  const speedPercent = kart.speed / RACE.maxSpeed;
  const steer = input.steer;
  const startPercent = speedPercent;

  // Steering: lateral speed grows with road speed; grip stat sharpens it.
  const dx = dt * 2.1 * Math.max(0.25, speedPercent) * kart.grip;
  const wasDrifting = kart.drifting;
  kart.drifting = input.drift && steer !== 0 && kart.speed > RACE.maxSpeed * 0.38;
  if (kart.drifting) {
    kart.offset += dx * steer * 1.55;
    kart.driftCharge = Math.min(1, kart.driftCharge + dt / 1.5);
    kart.speed -= 900 * dt;
  } else {
    kart.offset += dx * steer;
    if (wasDrifting && kart.driftCharge >= RACE.driftBoostTier1) {
      const tier2 = kart.driftCharge >= RACE.driftBoostTier2;
      kart.boostKmh = tier2 ? RACE.driftBoostKmh2 : RACE.driftBoostKmh1;
      kart.boostTimer = tier2 ? 1.9 : 1.3;
      pushEvent(`DRIFT BOOST +${kart.boostKmh} km/h${tier2 ? ' (TIER 2)' : ''}`, '#7fe3c0');
      audio.driftBoost(tier2 ? 2 : 1);
    }
    kart.driftCharge = Math.max(0, kart.driftCharge - dt * 1.8);
  }
  kart.steerVisual += ((steer || 0) - kart.steerVisual) * Math.min(1, dt * 10);

  // Curve centrifugal pull pushes the kart to the outside of bends.
  kart.offset -= dx * startPercent * seg.curve * RACE.centrifugal * (kart.drifting ? 0.55 : 1);
  kart.offset = track.clampOffset(kart.offset);

  // Slipstream: tuck in behind a rival for a labelled +8 km/h tow.
  kart.slipstream = state.karts.some((other) =>
    other !== kart &&
    other.distance > kart.distance &&
    other.distance - kart.distance < 2600 &&
    Math.abs(other.offset - kart.offset) < 0.35);
  if (kart.slipstream && kart.speed > RACE.maxSpeed * 0.5) kart.speed += 2000 * dt;

  // Longitudinal: throttle / brake / coast / off-road drag / boost ceiling.
  const boostCeiling = kart.boostTimer > 0 ? kart.boostKmh * 90 : 0;
  if (kart.boostTimer > 0) kart.boostTimer -= dt;
  if (kart.shieldTimer > 0) kart.shieldTimer -= dt;
  if (kart.slowTimer > 0) kart.slowTimer -= dt;
  // +8 km/h of tow, converted at the same rate the HUD prints speed.
  let top = kart.topSpeed + boostCeiling + (kart.slipstream ? RACE.slipstreamKmh * 102 : 0);
  if (kart.slowTimer > 0) top *= 0.55;

  if (input.throttle) kart.speed += kart.accelRate * dt;
  else if (input.brake) kart.speed += RACE.brake * dt;
  else kart.speed += RACE.decel * dt;
  if (Math.abs(kart.offset) > 1 && kart.speed > RACE.offRoadLimit) {
    kart.speed += RACE.offRoadDecel * dt;
  }
  kart.speed = Math.max(0, Math.min(top, kart.speed));
  kart.distance += kart.speed * dt;
  kart.topKmhSeen = Math.max(kart.topKmhSeen, kmh(kart.speed));

  // Lantern-post collisions at the road edge.
  if (Math.abs(kart.offset) > 1.38 && seg.index % 6 === 0 && kart.bumpCooldown <= 0) {
    const shieldAteIt = kart.shieldTimer > 0;
    if (shieldAteIt) kart.shieldTimer = 0;
    else kart.speed *= 0.55;
    kart.offset = Math.sign(kart.offset) * 1.3;
    kart.bumpCooldown = 0.8;
    pushEvent(shieldAteIt ? 'SHIELD BLOCKED! Bubble ate the post' : 'CLIPPED A LANTERN POST!',
      shieldAteIt ? '#8ecbff' : '#ff6b5e');
    audio.bump();
  }

  if (input.wasPressed(' ')) {
    const label = useItem(kart, state.karts, null);
    if (label) { pushEvent(label, '#ffd28a'); audio.useItem(); }
  }
}

// --- items, laps, finish -------------------------------------------------------------
function checkItemPickups() {
  for (const kart of state.karts) {
    if (kart.item || kart.finished) continue;
    const seg = state.track.segmentAt(kart.distance);
    if (!seg.itemRow) continue;
    for (const sprite of seg.sprites) {
      if (sprite.type !== 'itembox' || sprite.taken) continue;
      if (Math.abs(kart.offset - sprite.offset) < 0.30) {
        sprite.taken = true;
        sprite.respawnAt = state.raceTime + 9;
        const itemId = grantRandomItem(kart, state.rand);
        if (kart.isPlayer) {
          pushEvent(`PICKED UP: ${ITEMS[itemId].name} — SPACE to use`, ITEMS[itemId].color);
          audio.pickup();
        }
        break;
      }
    }
  }
  // Respawn taken boxes.
  for (const rowIndex of state.track.itemRows) {
    for (const sprite of state.track.segments[rowIndex].sprites) {
      if (sprite.type === 'itembox' && sprite.taken && state.raceTime >= sprite.respawnAt) {
        sprite.taken = false;
      }
    }
  }
}

function checkLapsAndFinish(dt) {
  const trackLength = state.track.trackLength;
  for (const kart of state.karts) {
    const lap = Math.floor(kart.distance / trackLength) + 1;
    if (lap > kart.currentLap && kart.distance > 0) {
      const lapTime = state.raceTime - kart.lapStartTime;
      if (kart.lapStartTime > 0 || kart.currentLap > 1) kart.lapTimes.push(lapTime);
      else if (lap > 1) kart.lapTimes.push(lapTime);
      kart.lapStartTime = state.raceTime;
      kart.currentLap = lap;
      if (kart.isPlayer && !kart.finished) {
        if (lap === RACE.laps) {
          showBanner(`🏁 FINAL LAP!  P${playerPosition(state.karts)} — hold it to the arch`, null, 2.8, '#ffd28a', 188);
          audio.lap(true);
        } else if (lap < RACE.laps) {
          showBanner(`LAP ${lap}/${RACE.laps}`, `Last lap ${lapTime.toFixed(1)}s`, 2.0, '#7fe3c0');
          audio.lap(false);
        }
      }
    }
    if (!kart.finished && kart.distance >= RACE.laps * trackLength) {
      kart.finished = true;
      kart.finishTime = state.raceTime;
      if (kart.isPlayer) {
        if (!state.cupAwarded) {
          state.cupAwarded = true;
          const order = standings(state.karts).map((r) => r.kart.racerIndex);
          state.cupRacePoints = awardCupPoints(state.cupPoints, order);
        }
        const pos = playerPosition(state.karts);
        showBanner(pos === 1 ? '🏆 FINISH — P1!' : `FINISH — P${pos}`,
          pos === 1 ? 'First across the arch!' : 'The arch decides it', 2.4, pos === 1 ? '#ffd28a' : '#fff6e5');
        audio.finish(pos === 1);
        state.finishDelay = 2.2;
        announce(`Finished P${pos} in ${state.raceTime.toFixed(1)} seconds.`);
      }
    }
  }
  if (state.finishDelay > 0) {
    state.finishDelay -= dt;
    if (state.finishDelay <= 0) state.phase = 'results';
  }
}

// --- per-phase updates ------------------------------------------------------------------
function updateSelect() {
  state.attractPosition += 2600 / 60;
  if (input.wasPressed('arrowleft', 'a')) {
    state.selectedTrack = (state.selectedTrack + TRACKS.length - 1) % TRACKS.length;
  }
  if (input.wasPressed('arrowright', 'd')) {
    state.selectedTrack = (state.selectedTrack + 1) % TRACKS.length;
  }
  if (input.wasPressed('arrowup', 'w')) {
    state.selectedRacer = (state.selectedRacer + RACERS.length - 1) % RACERS.length;
  }
  if (input.wasPressed('arrowdown', 's')) {
    state.selectedRacer = (state.selectedRacer + 1) % RACERS.length;
  }
  for (const click of input.takeClicks()) {
    audio.ensure();
    for (const card of state.trackCards) if (hitBox(click, card)) state.selectedTrack = card.index;
    for (const card of state.racerCards) if (hitBox(click, card)) state.selectedRacer = card.index;
    if (hitBox(click, state.startButton)) startSelectedRace();
  }
  if (input.wasPressed('enter', ' ')) startSelectedRace();
}

function updateCountdown(dt) {
  state.countdown -= dt;
  const beep = Math.ceil(state.countdown - 0.6);
  if (beep !== state.lastCountBeep && beep >= 0 && beep <= 3) {
    state.lastCountBeep = beep;
    audio.countdown(beep === 0);
  }
  // Revving on the grid: tiny bounce, no movement until GO.
  for (const kart of state.karts) kart.steerVisual = Math.sin(state.time * 9 + kart.racerIndex) * 0.05;
  if (state.countdown <= 0) {
    state.phase = 'race';
    for (const kart of state.karts) kart.lapStartTime = 0;
    showBanner('GO!', 'Drift the bends (SHIFT) · grab ? boxes · 3 laps', 1.6, '#7fe3c0');
    announce('Go!');
  }
}

function updateRace(dt) {
  if (input.wasPressed('p', 'escape')) state.paused = !state.paused;
  if (state.paused) {
    if (input.wasPressed('r')) setupRace(state.currentTrackIndex, state.selectedRacer);
    if (input.wasPressed('q')) { state.phase = 'select'; state.paused = false; }
    return;
  }
  state.raceTime += dt;
  const hero = player();
  updatePlayer(dt);
  for (const kart of state.karts) {
    if (!kart.isPlayer) updateRival(kart, dt, state.track, hero, state.raceTime);
  }
  tickCooldowns(state.karts, dt);
  const bumpResult = resolveBumps(state.karts);
  if (bumpResult.shieldBlocked) {
    pushEvent('SHIELD BLOCKED! Bubble ate the bump', '#8ecbff');
    audio.bump();
  } else if (bumpResult.bumped) {
    pushEvent('BUMP! Watch the pack', '#ff6b5e');
    audio.bump();
  }
  checkItemPickups();
  checkLapsAndFinish(dt);
  if (input.wasPressed('r') && hero.finished) nextCupRace();
}

function updateResults() {
  for (const click of input.takeClicks()) {
    if (hitBox(click, state.againButton)) nextCupRace();
    if (hitBox(click, state.selectButton)) state.phase = 'select';
  }
  if (input.wasPressed('r', 'enter')) nextCupRace();
  if (input.wasPressed('q', 'escape')) state.phase = 'select';
}

// --- rendering -----------------------------------------------------------------------------
function assignKartsToSegments() {
  for (const seg of state.track.segments) seg.karts.length = 0;
  for (const kart of state.karts) {
    state.track.segmentAt(kart.distance).karts.push(kart);
  }
}

function render() {
  const track = state.phase === 'select' ? state.trackPreviews[state.selectedTrack] : state.track;
  drawBackground(ctx, track, state.skyOffset, state.time);

  if (state.phase === 'select') {
    // Attract-mode road rolling behind the menus.
    const pos = state.attractPosition % track.trackLength;
    renderRoad(ctx, {
      track, position: pos, playerOffset: Math.sin(state.time * 0.3) * 0.3,
      playerSegment: track.segmentAt(pos + RACE.cameraHeight * RACE.cameraDepth),
      time: state.time,
    });
    drawFireflies(ctx, state.time, track.def.theme.fireflies);
    drawSelect(ctx, state);
    if (state.showGuide) drawGuide(ctx, state);
    return;
  }

  assignKartsToSegments();
  const hero = player();
  const playerZ = RACE.cameraHeight * RACE.cameraDepth;
  const pullBack = state.phase === 'countdown' ? 1100 : 0;
  const cameraPos = ((hero.distance - playerZ - pullBack) % state.track.trackLength +
    state.track.trackLength) % state.track.trackLength;
  renderRoad(ctx, {
    track: state.track, position: cameraPos, playerOffset: hero.offset,
    playerSegment: state.track.segmentAt(hero.distance), time: state.time,
  });
  drawFireflies(ctx, state.time, state.track.def.theme.fireflies);

  // Player kart, chase view, with speed bounce.
  const bounce = state.phase === 'race'
    ? Math.sin(state.time * 26) * Math.min(3, hero.speed / RACE.maxSpeed * 3) : 0;
  drawKart(ctx, 640 + hero.steerVisual * 26, 474 + bounce, state.phase === 'countdown' ? 180 : 218, hero, {
    flicker: Math.sin(state.time * 31),
  });

  drawHud(ctx, state);
  if (state.phase === 'countdown') drawCountdown(ctx, state);
  if (state.banner && state.time < state.banner.until && state.phase !== 'results') {
    drawBanner(ctx, state.banner.main, state.banner.sub, state.banner.color, state.banner.y);
  }
  if (state.paused) drawPause(ctx);
  if (state.showGuide) drawGuide(ctx, state);
  if (state.phase === 'results') drawResults(ctx, state);
}

// --- deterministic screenshot states ---------------------------------------------------------
function seedShot(name) {
  // Each screenshot is a different cup race on a different track, so the
  // 3-track depth is shown, not just printed: grid = Bamboo dawn (cup 1/3),
  // race = Firefly Causeway dusk bend (cup 2/3), final + results = Lantern
  // Lagoon night (cup 3/3). ?track=<id> overrides for inspection.
  const defaults = { grid: 1, race: 2, final: 0, results: 0 };
  const trackParam = params.get('track');
  const byId = TRACKS.findIndex((t) => t.id === trackParam);
  const trackIndex = byId >= 0 ? byId : (defaults[name] ?? 0);
  state.selectedTrack = trackIndex;
  state.cupRound = { grid: 1, race: 2, final: 3, results: 3 }[name] ?? 1;
  state.cupPoints = {};
  setupRace(trackIndex, 0); // Mira
  const track = state.track;
  const hero = player();
  const rivals = state.karts.filter((k) => !k.isPlayer);
  state.time = 12;

  if (name === 'grid') {
    state.phase = 'countdown';
    state.countdown = 2.1; // shows "2"
    state.raceTime = 0;
    return;
  }

  if (name === 'race') {
    // Cup race 2/3, Firefly Causeway HARD at dusk, lap 2, P3 on a real bend
    // (item row 20 sits in a curve-4 section), drift tier 2 firing,
    // slipstream tow behind P2, chili in the slot, item row ahead.
    const row = track.itemRows[20] ?? track.itemRows[3];
    hero.distance = track.trackLength + (row - 15) * RACE.segmentLength;
    hero.offset = 0.22;
    hero.speed = RACE.maxSpeed * 1.09; // drift tier-2 boost already firing
    hero.steerVisual = 0.85;
    hero.drifting = true;
    hero.driftCharge = 0.92;
    hero.boostTimer = 1.4;
    hero.boostKmh = RACE.driftBoostKmh2;
    hero.slipstream = true;
    hero.item = 'chili';
    hero.currentLap = 2;
    hero.lapTimes = [58.4]; // causeway pace: ~58 s laps (AI sim ~57 s)
    hero.lapStartTime = 58.4;
    hero.topKmhSeen = 132;
    hero.itemsUsed = 2;
    state.raceTime = 96.6;
    // Varied, distance-derived gaps: P1-P3 covered by 0.3 s, then the pack
    // strings out. P2 sits inside slipstream range on the hero's line.
    const placements = [
      [3600, -0.52], [1500, 0.38], [-900, -0.72], [-3200, 0.82],
      [-8200, -0.3], [-13900, 0.35], [-19800, -0.55],
    ];
    rivals.forEach((kart, i) => {
      kart.distance = hero.distance + placements[i][0];
      kart.offset = placements[i][1];
      kart.speed = RACE.maxSpeed * (0.88 + (i % 3) * 0.02);
      kart.currentLap = 2;
      kart.steerVisual = i % 2 ? -0.4 : 0.4;
      kart.drifting = i === 2;
    });
    rivals[1].shieldTimer = 6; // P2's bubble dome visible ahead
    pushEvent(`SLIPSTREAM +${RACE.slipstreamKmh} km/h — tucked behind ${rivals[1].name}`, '#7fe3c0');
    pushEvent('DRIFT TIER 2 +22 km/h', '#7fe3c0');
    pushEvent('PICKED UP: CHILI BOOST +30 km/h — SPACE', '#ff5347');
    state.events.forEach((e, i) => { e.at = state.time - 0.4 - i * 0.01; });
    state.phase = 'race';
    return;
  }

  if (name === 'final') {
    // Cup race 3/3, Lantern Lagoon night, final lap P2 chasing the leader
    // under the FINISH arch (+0.3 s, rival visible), bubble shield up after
    // it blocked a magnet, firefly magnet held for the run to the line.
    hero.distance = 2 * track.trackLength + (track.segments.length - 18) * RACE.segmentLength;
    hero.offset = 0.18;
    hero.speed = RACE.maxSpeed * 0.92;
    hero.steerVisual = -0.25;
    hero.driftCharge = 0.52;
    hero.shieldTimer = 8;
    hero.item = 'magnet';
    hero.currentLap = 3;
    hero.lapTimes = [49.1, 47.8];
    hero.lapStartTime = 96.9;
    hero.topKmhSeen = 138;
    hero.itemsUsed = 3;
    state.raceTime = 141.6;
    const gaps = [3400, -3600, -7800, -12600, -17800, -23800, -30200];
    rivals.forEach((kart, i) => {
      kart.distance = hero.distance + gaps[i];
      kart.offset = [-0.46, 0.55, -0.25, 0.6, -0.65, 0.2, -0.4][i];
      kart.speed = RACE.maxSpeed * 0.89;
      kart.currentLap = 3;
      kart.lapTimes = [49.8 + i * 0.6, 48.9 + i * 0.5];
    });
    // Slim banner below the arch beam: FINISH lettering stays clear.
    showBanner('🏁 FINAL LAP!  P2 — 0.3s to P1', null, 99, '#ffd28a', 188);
    pushEvent(`SHIELD BLOCKED! Bubble ate ${rivals[2].name}'s magnet`, '#8ecbff');
    pushEvent('DRIFT TIER 1 READY +12 km/h — release!', '#7fe3c0');
    state.events.forEach((e) => { e.at = state.time - 0.5; });
    state.phase = 'race';
    return;
  }

  if (name === 'results') {
    hero.distance = 3 * track.trackLength + 6000;
    hero.offset = 0;
    hero.speed = RACE.maxSpeed * 0.55;
    hero.finished = true;
    hero.finishTime = 146.2;
    hero.lapTimes = [49.1, 47.8, 49.3]; // sums to the 2:26.2 total
    hero.itemsUsed = 4;
    hero.topKmhSeen = 141;
    hero.currentLap = 3;
    state.raceTime = 146.2;
    const finishGaps = [1.8, 3.4, 5.1, 7.9, 10.6, 13.8, 17.5];
    rivals.forEach((kart, i) => {
      kart.distance = hero.distance - (i + 1) * 1800;
      kart.offset = [-0.5, 0.45, -0.25, 0.6, -0.65, 0.2, -0.4][i];
      kart.speed = RACE.maxSpeed * 0.6;
      kart.finished = true;
      kart.finishTime = 146.2 + finishGaps[i];
      kart.lapTimes = [49.6 + i * 0.7, 48.7 + i * 0.6, 49.9 + i * 0.8];
      kart.itemsUsed = [3, 5, 2, 4, 3, 6, 2][i];
      kart.topKmhSeen = [138, 136, 140, 133, 131, 129, 127][i];
      kart.currentLap = 3;
    });
    // Cup arithmetic: prior points from cup races 1-2 (each a valid two-race
    // combination of 15-12-10-8-6-4-2-1, summing to 2 x 58 = 116), then this
    // race's points awarded by the real awardCupPoints() in finishing order.
    const order = standings(state.karts).map((r) => r.kart.racerIndex);
    const priorByPlace = [25, 24, 18, 16, 12, 10, 6, 5];
    order.forEach((racerIndex, i) => { state.cupPoints[racerIndex] = priorByPlace[i]; });
    state.cupRacePoints = awardCupPoints(state.cupPoints, order);
    state.cupAwarded = true;
    state.phase = 'results';
  }
}

// --- main loop ---------------------------------------------------------------------------------
let lastTimestamp = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - lastTimestamp) / 1000);
  lastTimestamp = now;

  if (shotMode) {
    // Frozen deterministic state; render the same frame every tick.
    render();
    requestAnimationFrame(frame);
    return;
  }

  state.time += dt;
  if (input.wasPressed('h')) state.showGuide = !state.showGuide;
  if (input.wasPressed('m')) {
    audio.ensure();
    pushEvent(audio.toggleMute() ? 'SOUND OFF (M)' : 'SOUND ON (M)', '#fff6e5');
  }
  if (input.anyGesture) audio.ensure();

  if (state.phase === 'select') updateSelect();
  else if (state.phase === 'countdown') updateCountdown(dt);
  else if (state.phase === 'race') updateRace(dt);
  else if (state.phase === 'results') updateResults();

  const hero = state.karts.length ? player() : null;
  if (hero && state.track) {
    const seg = state.track.segmentAt(hero.distance);
    state.skyOffset += seg.curve * (hero.speed / RACE.maxSpeed) * dt * 14;
  }
  audio.setEngine(hero ? hero.speed / RACE.maxSpeed : 0,
    state.phase === 'race' && !state.paused);

  render();
  input.endFrame();
  requestAnimationFrame(frame);
}

if (shotMode) seedShot(shotMode);
announce('Lantern Lagoon Kart: choose a track and racer, then start the race.');
requestAnimationFrame(frame);

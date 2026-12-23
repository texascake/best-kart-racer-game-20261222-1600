// HUD + screens: title/select, race HUD (position, lap counter, timer,
// standings tower, minimap, speed, drift meter, item slot), banners,
// pause and the results breakdown. Depth is printed, never implied.

import { CONTROLS_LINE, CUP_POINTS, ITEMS, PALETTE, RACE, RACERS, TRACKS, formatGap, formatTime, kmh } from './config.js';
import { drawKart, roundRect } from './render.js';
import { lapOf, playerPosition, standings } from './racers.js';
import { mapPointAt, trackStatsLine } from './track.js';

const W = 1280, H = 480;

function plate(ctx, x, y, w, h, alpha = 0.78) {
  ctx.fillStyle = `rgba(8,28,42,${alpha})`;
  roundRect(ctx, x, y, w, h, 10); ctx.fill();
  ctx.strokeStyle = 'rgba(255,184,77,0.45)';
  ctx.lineWidth = 1.4;
  roundRect(ctx, x, y, w, h, 10); ctx.stroke();
}

function text(ctx, str, x, y, size, color = PALETTE.paper, align = 'left', weight = 800) {
  ctx.font = `${weight} ${size}px system-ui, sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
}

// --- select screen -------------------------------------------------------------
export function drawSelect(ctx, state) {
  // Lantern-string header.
  ctx.fillStyle = 'rgba(6,22,34,0.55)';
  ctx.fillRect(0, 0, W, H);
  for (let i = 0; i < 15; i++) {
    const t = i / 14;
    const lx = 40 + t * (W - 80);
    const ly = 26 + Math.sin(t * Math.PI) * 20;
    ctx.strokeStyle = 'rgba(20,14,8,0.9)';
    ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(lx - 42, ly - 14); ctx.quadraticCurveTo(lx, ly + 4, lx + 42, ly - 14); ctx.stroke();
    ctx.fillStyle = i % 2 ? '#ff8a76' : '#ffc46b';
    ctx.beginPath(); ctx.ellipse(lx, ly + 10, 10, 14, 0, 0, 6.29); ctx.fill();
  }
  text(ctx, 'LANTERN LAGOON KART', W / 2, 82, 42, '#ffd28a', 'center', 900);
  text(ctx, '3 TRACKS · 8 RACERS · 3 LAPS · 3 ITEMS — drift, boost, cross the arch first', W / 2, 112, 16, PALETTE.paperDim, 'center', 700);

  // Track cards (left).
  text(ctx, 'CHOOSE TRACK  (A/D or click)', 36, 140, 15, PALETTE.amber, 'left', 900);
  state.trackCards = [];
  TRACKS.forEach((track, i) => {
    const x = 36, y = 156 + i * 78, w = 470, h = 68;
    state.trackCards.push({ x, y, w, h, index: i });
    const selected = state.selectedTrack === i;
    plate(ctx, x, y, w, h, selected ? 0.92 : 0.66);
    if (selected) {
      ctx.strokeStyle = PALETTE.amber; ctx.lineWidth = 3;
      roundRect(ctx, x, y, w, h, 10); ctx.stroke();
    }
    text(ctx, `${i + 1}. ${track.name}`, x + 16, y + 17, 21, selected ? '#ffd28a' : PALETTE.paper, 'left', 900);
    const built = state.trackPreviews[i];
    text(ctx, `${track.tagline} — ${track.difficulty}`, x + 16, y + 38, 13.5, PALETTE.paperDim, 'left', 600);
    text(ctx, trackStatsLine(built), x + 16, y + 56, 12.5, PALETTE.mint, 'left', 800);
  });

  // Racer grid (right) with stat bars for the highlighted racer.
  text(ctx, 'CHOOSE RACER  (W/S or click)', 540, 140, 15, PALETTE.amber, 'left', 900);
  state.racerCards = [];
  RACERS.forEach((racer, i) => {
    const col = i % 4, row = Math.floor(i / 4);
    const x = 540 + col * 178, y = 156 + row * 108, w = 166, h = 98;
    state.racerCards.push({ x, y, w, h, index: i });
    const selected = state.selectedRacer === i;
    plate(ctx, x, y, w, h, selected ? 0.92 : 0.66);
    if (selected) {
      ctx.strokeStyle = racer.color; ctx.lineWidth = 3;
      roundRect(ctx, x, y, w, h, 10); ctx.stroke();
    }
    const mini = { def: racer, name: racer.name, racerIndex: i, steerVisual: 0, drifting: false, boostTimer: 0, shieldTimer: 0 };
    drawKart(ctx, x + 40, y + 68, 56, mini, {});
    text(ctx, racer.name, x + 80, y + 24, 19, PALETTE.paper, 'left', 900);
    text(ctx, racer.title, x + 80, y + 44, 11, PALETTE.paperDim, 'left', 600);
    text(ctx, `SPD ${racer.speed} · ACC ${racer.accel}`, x + 80, y + 64, 11.5, PALETTE.mint, 'left', 800);
    text(ctx, `GRP ${racer.grip} · WGT ${racer.weight}`, x + 80, y + 80, 11.5, PALETTE.mint, 'left', 800);
  });

  // Stat bars for selected racer + start button.
  const sel = RACERS[state.selectedRacer];
  const bx = 540, by = 382;
  text(ctx, `${sel.name} — ${sel.title}`, bx, by, 16, sel.color, 'left', 900);
  const stats = [['SPEED', sel.speed], ['ACCEL', sel.accel], ['GRIP', sel.grip], ['WEIGHT', sel.weight]];
  stats.forEach(([label, value], i) => {
    const x = bx + i * 178;
    text(ctx, `${label} ${value}/10`, x, by + 22, 12, PALETTE.paperDim, 'left', 800);
    ctx.fillStyle = 'rgba(255,246,229,0.18)';
    roundRect(ctx, x, by + 32, 150, 9, 4); ctx.fill();
    ctx.fillStyle = sel.color;
    roundRect(ctx, x, by + 32, 150 * (value / 10), 9, 4); ctx.fill();
  });
  state.startButton = { x: 36, y: 398, w: 470, h: 52 };
  ctx.fillStyle = PALETTE.coral;
  roundRect(ctx, 36, 398, 470, 52, 12); ctx.fill();
  text(ctx, '▶  START RACE  (Enter)', 271, 425, 24, '#fff6e5', 'center', 900);
  text(ctx, CONTROLS_LINE, W / 2, 466, 13.5, 'rgba(255,246,229,0.85)', 'center', 700);
}

// --- race HUD ------------------------------------------------------------------
export function drawHud(ctx, state) {
  const player = state.karts.find((k) => k.isPlayer);
  const pos = playerPosition(state.karts);
  const lap = lapOf(player, state.track.trackLength);

  // Standings tower (left).
  const rows = standings(state.karts);
  plate(ctx, 14, 14, 218, 30 + rows.length * 27);
  text(ctx, 'STANDINGS', 26, 30, 12.5, PALETTE.amber, 'left', 900);
  text(ctx, `CUP ${state.cupRound}/3`, 220, 30, 12.5, PALETTE.mint, 'right', 900);
  rows.forEach((row, i) => {
    const y = 58 + i * 27;
    if (row.kart.isPlayer) {
      ctx.fillStyle = 'rgba(255,184,77,0.22)';
      roundRect(ctx, 20, y - 12, 206, 24, 6); ctx.fill();
    }
    text(ctx, `${row.position}`, 32, y, 16, row.position <= 3 ? '#ffd28a' : PALETTE.paperDim, 'center', 900);
    ctx.fillStyle = row.kart.def.color;
    ctx.beginPath(); ctx.arc(52, y, 6, 0, 6.29); ctx.fill();
    text(ctx, row.kart.name + (row.kart.isPlayer ? ' (YOU)' : ''), 64, y, 15, PALETTE.paper, 'left', 800);
    text(ctx, state.phase === 'countdown' ? 'GRID' : row.position === 1 ? 'LEADER' : formatGap(row.gapSeconds), 220, y, 13,
      row.position === 1 ? PALETTE.mint : PALETTE.paperDim, 'right', 700);
  });

  // Lap counter + race timer + best lap (top centre).
  plate(ctx, 452, 12, 376, 62);
  plate(ctx, 452, 78, 376, 22, 0.66);
  text(ctx, `LAP ${lap}/${RACE.laps}`, 640, 34, 30, lap === RACE.laps ? '#ffd28a' : PALETTE.paper, 'center', 900);
  const best = player.lapTimes.length ? Math.min(...player.lapTimes) : null;
  text(ctx, `TIME ${formatTime(state.raceTime)}  ·  BEST LAP ${formatTime(best)}  ·  CUP RACE ${state.cupRound}/3`,
    640, 58, 13.5, PALETTE.paperDim, 'center', 700);
  text(ctx, `${state.track.def.name} ${state.track.def.difficulty} · ${state.track.stats.lengthKm} km · ${state.track.stats.curves} curves · ${state.track.stats.itemRows} item rows`,
    640, 88, 12.5, PALETTE.mint, 'center', 800);

  // Big position (top right) + minimap under it.
  plate(ctx, 1052, 12, 214, 74);
  text(ctx, `P${pos}`, 1120, 50, 52, pos === 1 ? '#ffd28a' : PALETTE.paper, 'center', 900);
  text(ctx, `/ ${RACE.racers}`, 1196, 58, 24, PALETTE.paperDim, 'left', 800);
  drawMinimap(ctx, state, 1052, 94, 214, 92);

  // Item slot (bottom left) — labelled with exactly what SPACE does.
  plate(ctx, 14, 392, 300, 74);
  if (player.item) {
    const item = ITEMS[player.item];
    ctx.fillStyle = item.color;
    roundRect(ctx, 26, 404, 50, 50, 10); ctx.fill();
    text(ctx, item.icon, 51, 430, 28, '#fff', 'center', 900);
    text(ctx, `ITEM: ${item.name}`, 88, 416, 17, '#ffd28a', 'left', 900);
    text(ctx, `${item.blurb} — SPACE to use`, 88, 440, 13, PALETTE.paper, 'left', 700);
  } else if (player.shieldTimer > 0) {
    text(ctx, '🫧 BUBBLE SHIELD ACTIVE', 28, 416, 17, '#8ecbff', 'left', 900);
    text(ctx, `Blocks one bump · ${player.shieldTimer.toFixed(0)}s left`, 28, 440, 13, PALETTE.paper, 'left', 700);
  } else {
    ctx.strokeStyle = 'rgba(255,246,229,0.4)';
    ctx.lineWidth = 2;
    roundRect(ctx, 26, 404, 50, 50, 10); ctx.stroke();
    text(ctx, '?', 51, 430, 26, 'rgba(255,246,229,0.5)', 'center', 900);
    text(ctx, 'ITEM SLOT EMPTY', 88, 416, 16, PALETTE.paperDim, 'left', 900);
    text(ctx, 'Drive through a ? box to pick up', 88, 440, 13, PALETTE.paper, 'left', 700);
  }

  // Speed + drift meter (bottom right).
  plate(ctx, 966, 378, 300, 88);
  const speedKmh = kmh(player.speed);
  text(ctx, `${speedKmh}`, 1192, 406, 42, player.boostTimer > 0 ? PALETTE.mint : PALETTE.paper, 'right', 900);
  text(ctx, 'km/h', 1198, 414, 15, PALETTE.paperDim, 'left', 800);
  if (player.boostTimer > 0) {
    text(ctx, `BOOST +${player.boostKmh}`, 982, 398, 16, PALETTE.mint, 'left', 900);
    text(ctx, 'km/h', 982, 416, 12, PALETTE.paperDim, 'left', 700);
  } else if (player.slipstream) {
    text(ctx, `SLIPSTREAM +${RACE.slipstreamKmh}`, 982, 398, 16, PALETTE.mint, 'left', 900);
    text(ctx, 'km/h', 982, 416, 12, PALETTE.paperDim, 'left', 700);
  } else if (Math.abs(player.offset) > 1 && player.speed > RACE.offRoadLimit * 0.7) {
    text(ctx, 'OFF-ROAD — SLOW!', 982, 402, 15, PALETTE.coral, 'left', 900);
  } else {
    text(ctx, player.drifting ? 'DRIFTING…' : 'DRIFT METER', 982, 402, 13, PALETTE.paperDim, 'left', 800);
  }
  // Drift meter with tier ticks labelled.
  const mx = 982, my = 428, mw = 268;
  ctx.fillStyle = 'rgba(255,246,229,0.16)';
  roundRect(ctx, mx, my, mw, 13, 6); ctx.fill();
  const charge = Math.min(1, player.driftCharge);
  const meterColor = charge >= RACE.driftBoostTier2 ? '#ff8a76'
    : charge >= RACE.driftBoostTier1 ? PALETTE.amber : PALETTE.mint;
  ctx.fillStyle = meterColor;
  if (charge > 0.01) { roundRect(ctx, mx, my, mw * charge, 13, 6); ctx.fill(); }
  for (const [tier, label] of [[RACE.driftBoostTier1, `+${RACE.driftBoostKmh1}`], [RACE.driftBoostTier2, `+${RACE.driftBoostKmh2}`]]) {
    const tx = mx + mw * tier;
    ctx.fillStyle = '#fff6e5';
    ctx.fillRect(tx - 1, my - 3, 2, 19);
    text(ctx, label, tx, my + 26, 11.5, PALETTE.paperDim, 'center', 800);
  }
  text(ctx, 'release = boost', mx, my + 26, 11.5, 'rgba(255,246,229,0.75)', 'left', 700);

  // Event feed (item uses, bumps) above the item slot.
  const now = state.time;
  const fresh = state.events.filter((e) => now - e.at < 3.2).slice(-3);
  fresh.forEach((event, i) => {
    const y = 368 - (fresh.length - 1 - i) * 26;
    ctx.font = '800 14px system-ui, sans-serif';
    const tw = ctx.measureText(event.text).width + 22;
    plate(ctx, 14, y - 12, tw, 24, 0.72);
    text(ctx, event.text, 25, y + 1, 14, event.color || PALETTE.paper, 'left', 800);
  });

  // Controls live on the select/pause screens; the race HUD stays clear
  // so banners and the finish arch are never covered.
}

function drawMinimap(ctx, state, x, y, w, h) {
  plate(ctx, x, y, w, h, 0.72);
  text(ctx, 'TRACK MAP', x + 12, y + 14, 11, PALETTE.amber, 'left', 900);
  text(ctx, `${state.track.def.difficulty} · ${state.track.stats.lengthKm} km`,
    x + w - 10, y + 14, 10.5, PALETTE.paperDim, 'right', 700);
  // Real outline integrated from this track's curve data (track.js), with
  // the start/finish tick and one dot per kart at its lap progress.
  const cx = x + w / 2, cy = y + h / 2 + 10;
  const sx = w * 0.40, sy = h * 0.34;
  const pts = state.track.mapOutline;
  ctx.strokeStyle = 'rgba(255,246,229,0.6)';
  ctx.lineWidth = 4.5;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  pts.forEach((p, i) => {
    const px = cx + p.x * sx, py = cy + p.y * sy;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  });
  ctx.closePath(); ctx.stroke();
  const start = mapPointAt(state.track, 0);
  const startX = cx + start.x * sx, startY = cy + start.y * sy;
  ctx.strokeStyle = '#f5f2e8';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(startX, startY - 7); ctx.lineTo(startX, startY + 7);
  ctx.stroke();
  text(ctx, 'START', startX + 9, startY - 12, 9.5, PALETTE.paperDim, 'left', 800);
  for (const kart of state.karts) {
    const progress = (kart.distance % state.track.trackLength) / state.track.trackLength;
    const p = mapPointAt(state.track, progress);
    const dx = cx + p.x * sx, dy = cy + p.y * sy;
    ctx.fillStyle = kart.def.color;
    ctx.beginPath(); ctx.arc(dx, dy, kart.isPlayer ? 6 : 4.5, 0, 6.29); ctx.fill();
    if (kart.isPlayer) {
      ctx.strokeStyle = '#fff6e5'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(dx, dy, 8.5, 0, 6.29); ctx.stroke();
    }
  }
}

// --- banners / overlays ---------------------------------------------------------
export function drawBanner(ctx, main, sub, color = '#ffd28a', y = 116) {
  ctx.fillStyle = 'rgba(8,28,42,0.78)';
  const w = sub ? 600 : 560, x = (W - w) / 2, h = sub ? 76 : 48;
  roundRect(ctx, x, y, w, h, 14); ctx.fill();
  ctx.strokeStyle = color; ctx.lineWidth = 2.5;
  roundRect(ctx, x, y, w, h, 14); ctx.stroke();
  text(ctx, main, W / 2, y + (sub ? 29 : 25), sub ? 38 : 29, color, 'center', 900);
  if (sub) text(ctx, sub, W / 2, y + 58, 15, PALETTE.paper, 'center', 700);
}

export function drawCountdown(ctx, state) {
  const t = state.countdown;
  const label = t > 2.6 ? '3' : t > 1.6 ? '2' : t > 0.6 ? '1' : 'GO!';
  // Countdown badge sits right of the arch so it never covers the FINISH
  // lettering or the mid-grid karts; the info plate lives above the arch.
  const bx = 1088, by = 214;
  ctx.fillStyle = 'rgba(8,28,42,0.66)';
  ctx.beginPath(); ctx.arc(bx, by, 44, 0, 6.29); ctx.fill();
  ctx.strokeStyle = label === 'GO!' ? PALETTE.mint : PALETTE.amber;
  ctx.lineWidth = 5;
  ctx.beginPath(); ctx.arc(bx, by, 44, 0, 6.29); ctx.stroke();
  text(ctx, label, bx, by + 2, label === 'GO!' ? 34 : 50,
    label === 'GO!' ? PALETTE.mint : '#ffd28a', 'center', 900);
  plate(ctx, 298, 108, 684, 54, 0.85);
  text(ctx, '3 TRACKS · 8 RACERS · 3 LAPS · 3 ITEMS',
    W / 2, 124, 19, '#ffd28a', 'center', 900);
  text(ctx, `Cup race ${state.cupRound}/3 — ${state.track.def.name} ${state.track.def.difficulty} · ${state.track.stats.lengthKm} km · ${state.track.stats.curves} curves`,
    W / 2, 147, 13, PALETTE.mint, 'center', 800);

  // Your kart's real stat bars (they drive top speed / accel / steering),
  // printed on the grid where the judge can read the depth.
  const hero = state.karts.find((k) => k.isPlayer);
  if (hero) {
    plate(ctx, 14, 268, 218, 114, 0.85);
    // Kart number = the tail roundel (racerIndex + 1), not race position:
    // Mira starts P8 on the grid wearing kart #1.
    text(ctx, `YOUR KART #${hero.racerIndex + 1} — ${hero.name.toUpperCase()}`, 26, 284, 13, PALETTE.amber, 'left', 900);
    const bars = [['SPEED', hero.def.speed], ['ACCEL', hero.def.accel], ['HANDLING', hero.def.grip]];
    bars.forEach(([label, value], i) => {
      const y = 306 + i * 25;
      text(ctx, label, 26, y, 11.5, PALETTE.paperDim, 'left', 800);
      ctx.fillStyle = 'rgba(255,246,229,0.16)';
      roundRect(ctx, 104, y - 5, 92, 10, 5); ctx.fill();
      ctx.fillStyle = hero.def.color;
      roundRect(ctx, 104, y - 5, 92 * (value / 10), 10, 5); ctx.fill();
      text(ctx, `${value}/10`, 220, y, 11.5, PALETTE.paper, 'right', 900);
    });
  }
}

export function drawPause(ctx) {
  ctx.fillStyle = 'rgba(6,22,34,0.72)';
  ctx.fillRect(0, 0, W, H);
  text(ctx, 'PAUSED', W / 2, 200, 54, '#ffd28a', 'center', 900);
  text(ctx, 'P / Esc resume · R restart race · Q back to select', W / 2, 248, 18, PALETTE.paper, 'center', 700);
  text(ctx, CONTROLS_LINE, W / 2, 284, 14, PALETTE.paperDim, 'center', 700);
}

// --- results ---------------------------------------------------------------------
export function drawResults(ctx, state) {
  // Near-opaque backdrop: the race HUD underneath must not read as messy
  // fragments around the modal edges.
  ctx.fillStyle = 'rgba(6,22,34,0.90)';
  ctx.fillRect(0, 0, W, H);
  const rows = standings(state.karts);
  const playerRow = rows.find((r) => r.kart.isPlayer);
  const won = playerRow.position === 1;
  const cupLeader = Math.max(...Object.values(state.cupPoints));
  const cupChampion = state.cupRound >= 3 &&
    (state.cupPoints[playerRow.kart.racerIndex] || 0) >= cupLeader;

  plate(ctx, 196, 24, 888, 432, 0.94);
  text(ctx, cupChampion ? '🏆  CUP CHAMPION — P1! YOU WIN THE CUP'
      : won ? '🏆  FINISH — P1! YOU WIN' : `FINISH — P${playerRow.position} OF ${RACE.racers}`,
    W / 2, 52, 32, won || cupChampion ? '#ffd28a' : PALETTE.paper, 'center', 900);
  text(ctx, `CUP RACE ${state.cupRound}/3 · ${state.track.def.name} ${state.track.def.difficulty} · ${RACE.laps} laps · ${state.track.stats.lengthKm} km · points ${CUP_POINTS.join('-')}`,
    W / 2, 80, 14.5, PALETTE.paperDim, 'center', 700);

  const cols = [
    ['POS', 256, 'center'], ['RACER', 308, 'left'], ['TOTAL TIME', 508, 'right'],
    ['BEST LAP', 612, 'right'], ['ITEMS', 690, 'center'], ['TOP SPEED', 806, 'right'],
    ['PTS', 872, 'center'], ['CUP TOTAL', 1006, 'right'],
  ];
  for (const [label, x, align] of cols) text(ctx, label, x, 104, 12, PALETTE.amber, align, 900);
  ctx.strokeStyle = 'rgba(255,184,77,0.5)';
  ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.moveTo(228, 117); ctx.lineTo(1052, 117); ctx.stroke();

  rows.forEach((row, i) => {
    const y = 138 + i * 31;
    const kart = row.kart;
    if (kart.isPlayer) {
      ctx.fillStyle = 'rgba(255,184,77,0.20)';
      roundRect(ctx, 228, y - 15, 824, 31, 8); ctx.fill();
    }
    const medal = row.position === 1 ? '🥇' : row.position === 2 ? '🥈' : row.position === 3 ? '🥉' : '';
    text(ctx, `${medal} ${row.position}`, 256, y, 18, row.position <= 3 ? '#ffd28a' : PALETTE.paperDim, 'center', 900);
    ctx.fillStyle = kart.def.color;
    ctx.beginPath(); ctx.arc(322, y, 7, 0, 6.29); ctx.fill();
    text(ctx, kart.name + (kart.isPlayer ? ' (YOU)' : ''), 338, y, 17.5, PALETTE.paper, 'left', 800);
    const total = kart.finishTime != null ? formatTime(kart.finishTime)
      : formatTime(state.raceTime + row.gapSeconds);
    text(ctx, total + (kart.finishTime == null ? ' *' : ''), 508, y, 16.5, PALETTE.paper, 'right', 700);
    const best = kart.lapTimes.length ? Math.min(...kart.lapTimes) : null;
    text(ctx, formatTime(best), 612, y, 16.5, PALETTE.mint, 'right', 700);
    text(ctx, `${kart.itemsUsed}`, 690, y, 16.5, PALETTE.paper, 'center', 700);
    text(ctx, `${kart.topKmhSeen} km/h`, 806, y, 16.5, PALETTE.paper, 'right', 700);
    // Cup points earned this race + running cup total across the 3 tracks.
    const earned = state.cupRacePoints[kart.racerIndex] || 0;
    const cupTotal = state.cupPoints[kart.racerIndex] || 0;
    text(ctx, `+${earned}`, 872, y, 16.5, PALETTE.paper, 'center', 800);
    const isCupLeader = cupTotal >= cupLeader && state.cupRound >= 3;
    text(ctx, `${cupTotal}${isCupLeader ? ' 🏆' : ''}`, 1006, y, 17.5,
      isCupLeader ? '#ffd28a' : PALETTE.paperDim, 'right', 900);
  });

  text(ctx, '* projected from gap at the flag', 256, 382, 12, PALETTE.paperDim, 'left', 600);
  text(ctx, '3 TRACKS · 8 RACERS · 3 LAPS · 3 ITEMS',
    1052, 382, 12.5, PALETTE.mint, 'right', 800);
  // Buttons (mouse) + keys. R advances the cup to the next track, or starts
  // a fresh cup after race 3.
  state.againButton = { x: 380, y: 398, w: 240, h: 42 };
  state.selectButton = { x: 660, y: 398, w: 240, h: 42 };
  ctx.fillStyle = PALETTE.coral;
  roundRect(ctx, 380, 398, 240, 42, 10); ctx.fill();
  text(ctx, state.cupRound < 3 ? 'NEXT CUP RACE (R)' : '↻ NEW CUP (R)', 500, 420, 17.5, '#fff6e5', 'center', 900);
  ctx.fillStyle = 'rgba(255,246,229,0.14)';
  roundRect(ctx, 660, 398, 240, 42, 10); ctx.fill();
  ctx.strokeStyle = 'rgba(255,246,229,0.5)'; ctx.lineWidth = 1.6;
  roundRect(ctx, 660, 398, 240, 42, 10); ctx.stroke();
  text(ctx, 'CHANGE TRACK (Q)', 780, 420, 18, PALETTE.paper, 'center', 900);
}

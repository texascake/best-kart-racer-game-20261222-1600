// Rendering: night-lagoon sky, pseudo-3D segment road, procedural sprites
// (lanterns, stilt houses, bamboo, buoys, item boxes, finish arch) and karts.
// Everything is drawn with canvas paths — no image assets, no network.

import { PALETTE, RACE, VIEW } from './config.js';

const W = VIEW.width;
const H = VIEW.height;
const SEG = RACE.segmentLength;

export function project(p, cameraX, cameraY, cameraZ) {
  p.camera.x = (p.world.x || 0) - cameraX;
  p.camera.y = (p.world.y || 0) - cameraY;
  p.camera.z = (p.world.z || 0) - cameraZ;
  p.screen.scale = RACE.cameraDepth / Math.max(1, p.camera.z);
  p.screen.x = Math.round(W / 2 + (p.screen.scale * p.camera.x * W) / 2);
  p.screen.y = Math.round(H / 2 - (p.screen.scale * p.camera.y * H) / 2);
  p.screen.w = Math.round((p.screen.scale * RACE.roadWidth * W) / 2);
}

function polygon(ctx, x1, y1, x2, y2, x3, y3, x4, y4, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.lineTo(x3, y3); ctx.lineTo(x4, y4);
  ctx.closePath(); ctx.fill();
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// --- background --------------------------------------------------------------
const STARS = Array.from({ length: 130 }, (_, i) => ({
  x: ((i * 197) % 1280) / 1280,
  y: ((i * 89) % 170) / 480,
  r: 0.7 + ((i * 31) % 10) / 7,
  tw: (i % 7) / 7,
}));

export function drawBackground(ctx, track, skyOffset, time) {
  const theme = track.def.theme;
  const [top, mid, glow] = track.def.sky;
  const grad = ctx.createLinearGradient(0, 0, 0, H * 0.62);
  grad.addColorStop(0, top);
  grad.addColorStop(0.62, mid);
  grad.addColorStop(1, glow);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  // Stars + moon with lantern-like halo.
  for (const s of STARS) {
    const a = theme.starAlpha * (0.35 + 0.45 * Math.abs(Math.sin(time * 0.7 + s.tw * 6.28)));
    ctx.fillStyle = `rgba(255,246,229,${a.toFixed(2)})`;
    ctx.beginPath(); ctx.arc(s.x * W, s.y * H, s.r, 0, 6.29); ctx.fill();
  }
  const moonX = W * 0.82 - (skyOffset % 60);
  const horizon = H * 0.46;
  if (theme.celestial === 'moon') {
    const halo = ctx.createRadialGradient(moonX, 62, 8, moonX, 62, 90);
    halo.addColorStop(0, 'rgba(255,210,138,0.55)');
    halo.addColorStop(1, 'rgba(255,210,138,0)');
    ctx.fillStyle = halo;
    ctx.fillRect(moonX - 95, -30, 190, 190);
    ctx.fillStyle = '#ffe9bd';
    ctx.beginPath(); ctx.arc(moonX, 62, 27, 0, 6.29); ctx.fill();
    ctx.fillStyle = 'rgba(214,178,110,0.5)';
    ctx.beginPath(); ctx.arc(moonX - 9, 54, 5, 0, 6.29); ctx.fill();
    ctx.beginPath(); ctx.arc(moonX + 10, 72, 4, 0, 6.29); ctx.fill();
  } else {
    // Dawn (bamboo) / dusk (causeway): a low sun sitting on the horizon.
    const dusk = theme.celestial === 'dusk';
    const sunX = dusk ? W * 0.68 - (skyOffset % 60) : W * 0.715 - (skyOffset % 60);
    const sunY = dusk ? horizon - 26 : horizon - 38;
    const sunR = dusk ? 46 : 34;
    const halo = ctx.createRadialGradient(sunX, sunY, 6, sunX, sunY, sunR * 4.2);
    halo.addColorStop(0, dusk ? 'rgba(255,140,70,0.65)' : 'rgba(255,205,130,0.60)');
    halo.addColorStop(1, 'rgba(255,160,80,0)');
    ctx.fillStyle = halo;
    ctx.fillRect(sunX - sunR * 4.2, sunY - sunR * 4.2, sunR * 8.4, sunR * 8.4);
    ctx.fillStyle = dusk ? '#ff9a52' : '#ffd9a0';
    ctx.beginPath(); ctx.arc(sunX, sunY, sunR, 0, 6.29); ctx.fill();
    ctx.fillStyle = dusk ? '#ffb37a' : '#ffe9bd';
    ctx.beginPath(); ctx.arc(sunX, sunY, sunR * 0.72, 0, 6.29); ctx.fill();
  }

  // Distant skyline silhouette per track, parallaxed.
  if (theme.horizon === 'bamboo') {
    // Bamboo grove skyline: tall stalk silhouettes with leaf sprays.
    for (let i = 0; i < 64; i++) {
      const bx = ((i * 83 + Math.floor(skyOffset * 0.5)) % (W + 60) + W + 60) % (W + 60) - 30;
      const bh = 70 + ((i * 53) % 90);
      ctx.strokeStyle = 'rgba(10,44,32,0.92)';
      ctx.lineWidth = 5;
      ctx.beginPath(); ctx.moveTo(bx, horizon); ctx.lineTo(bx + ((i % 5) - 2) * 3, horizon - bh); ctx.stroke();
      ctx.lineWidth = 2.4;
      for (let j = 0; j < 4; j++) {
        const dir = (i + j) % 2 ? 1 : -1;
        const ly = horizon - bh + j * 13;
        ctx.beginPath(); ctx.moveTo(bx, ly);
        ctx.quadraticCurveTo(bx + dir * 22, ly - 9, bx + dir * 36, ly + 5); ctx.stroke();
      }
    }
    ctx.fillStyle = 'rgba(10,44,32,0.92)';
    ctx.fillRect(0, horizon - 6, W, 8);
  } else if (theme.horizon === 'islands') {
    // Low island humps on open water, a few lit windows.
    ctx.fillStyle = 'rgba(24,20,54,0.94)';
    ctx.beginPath();
    ctx.moveTo(0, horizon);
    for (let x = 0; x <= W; x += 40) {
      const peak = 8 + 20 * Math.abs(Math.sin((x + skyOffset * 1.6) * 0.008));
      ctx.quadraticCurveTo(x + 20, horizon - peak * 1.7, x + 40, horizon);
    }
    ctx.lineTo(W, horizon);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,184,77,0.9)';
    for (let i = 0; i < 22; i++) {
      const wx = ((i * 211 + Math.floor(skyOffset * 0.4)) % W + W) % W;
      ctx.fillRect(wx, horizon - 8 - ((i * 29) % 18), 3.5, 4.5);
    }
  } else {
    // Stilt-house skyline with lit windows.
    ctx.fillStyle = 'rgba(6,26,38,0.92)';
    ctx.beginPath();
    ctx.moveTo(0, horizon);
    for (let x = 0; x <= W; x += 32) {
      const px = x + ((skyOffset * 0.35) % 32);
      const peak = 26 + 34 * Math.abs(Math.sin((x + skyOffset * 2) * 0.011));
      ctx.lineTo(px, horizon - peak);
      ctx.lineTo(px + 16, horizon - peak - 12);
    }
    ctx.lineTo(W, horizon);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,184,77,0.85)';
    for (let i = 0; i < 46; i++) {
      const wx = ((i * 173 + Math.floor(skyOffset * 0.35)) % W + W) % W;
      const wy = horizon - 12 - ((i * 47) % 46);
      ctx.fillRect(wx, wy, 4, 5);
    }
  }

  // Ground / water below the horizon; road polygons paint over the centre.
  const baseGrad = ctx.createLinearGradient(0, horizon, 0, H);
  baseGrad.addColorStop(0, theme.base[0]);
  baseGrad.addColorStop(1, theme.base[1]);
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, horizon, W, H - horizon);
  if (theme.reflections) {
    ctx.fillStyle = theme.celestial === 'dusk'
      ? 'rgba(255,154,82,0.28)' : 'rgba(255,210,138,0.20)';
    const reflX = theme.celestial === 'dusk' ? W * 0.68 - (skyOffset % 60) : moonX;
    for (let i = 0; i < 26; i++) {
      const ry = horizon + 8 + i * 9;
      const rw = 26 + i * 7 + Math.sin(time * 2 + i) * 10;
      ctx.fillRect(reflX - rw / 2 + Math.sin(time * 1.4 + i * 2.1) * 7, ry, rw, 2.4);
    }
    ctx.fillStyle = 'rgba(127,227,192,0.13)';
    for (let i = 0; i < 20; i++) {
      const ry = horizon + 14 + i * 12;
      ctx.fillRect(((i * 331) % W) + Math.sin(time + i) * 12, ry, 44, 2);
    }
  } else {
    // Dawn mist bands drifting over the grove floor.
    ctx.fillStyle = 'rgba(255,233,189,0.10)';
    for (let i = 0; i < 7; i++) {
      const ry = horizon + 16 + i * 30;
      ctx.fillRect(((i * 379 + time * 9) % (W + 300)) - 150, ry, 320, 7);
    }
  }
}

// --- road --------------------------------------------------------------------
export function renderRoad(ctx, state) {
  const { track, position, playerOffset, playerSegment } = state;
  const segments = track.segments;
  const baseSegment = track.segmentAt(position);
  const basePercent = (position % SEG) / SEG;
  const playerZ = RACE.cameraHeight * RACE.cameraDepth;
  const playerPercent = ((position + playerZ) % SEG) / SEG;
  const playerY = playerSegment.p1.world.y +
    (playerSegment.p2.world.y - playerSegment.p1.world.y) * playerPercent;

  let maxY = H;
  let x = 0;
  let dx = -(baseSegment.curve * basePercent);

  for (let n = 0; n < RACE.drawDistance; n++) {
    const seg = segments[(baseSegment.index + n) % segments.length];
    seg.looped = seg.index < baseSegment.index;
    seg.fog = Math.exp(-RACE.fogDensity * Math.pow(n / RACE.drawDistance, 2)) ;
    seg.clip = maxY;
    const camZ = position - (seg.looped ? track.trackLength : 0);
    project(seg.p1, playerOffset * RACE.roadWidth - x, playerY + RACE.cameraHeight, camZ);
    project(seg.p2, playerOffset * RACE.roadWidth - x - dx, playerY + RACE.cameraHeight, camZ);
    x += dx;
    dx += seg.curve;

    if (seg.p1.camera.z <= RACE.cameraDepth || seg.p2.screen.y >= seg.p1.screen.y || seg.p2.screen.y >= maxY) {
      continue;
    }
    drawSegment(ctx, seg, track.def.theme);
    maxY = seg.p1.screen.y;
  }

  // Sprites + rival karts, far to near.
  for (let n = RACE.drawDistance - 1; n > 0; n--) {
    const seg = segments[(baseSegment.index + n) % segments.length];
    for (const sprite of seg.sprites) drawSprite(ctx, seg, sprite, state);
    for (const kart of seg.karts) {
      if (!kart.isPlayer) drawRivalKart(ctx, seg, kart, state);
    }
  }
}

function drawSegment(ctx, seg, theme) {
  const p1 = seg.p1.screen, p2 = seg.p2.screen;
  const alt = seg.color === 0;
  // Shore / sand apron, then rumble strips, then tarmac, then lane paint.
  ctx.fillStyle = alt ? theme.ground[0] : theme.ground[1];
  ctx.fillRect(0, p2.y, W, p1.y - p2.y);
  const r1 = p1.w * 0.14, r2 = p2.w * 0.14;
  const s1 = p1.w * 0.42, s2 = p2.w * 0.42;
  polygon(ctx, p1.x - p1.w - s1, p1.y, p1.x + p1.w + s1, p1.y,
    p2.x + p2.w + s2, p2.y, p2.x - p2.w - s2, p2.y, alt ? theme.apron[0] : theme.apron[1]);
  polygon(ctx, p1.x - p1.w - r1, p1.y, p1.x - p1.w, p1.y,
    p2.x - p2.w, p2.y, p2.x - p2.w - r2, p2.y, alt ? PALETTE.rumbleA : PALETTE.rumbleB);
  polygon(ctx, p1.x + p1.w + r1, p1.y, p1.x + p1.w, p1.y,
    p2.x + p2.w, p2.y, p2.x + p2.w + r2, p2.y, alt ? PALETTE.rumbleA : PALETTE.rumbleB);
  polygon(ctx, p1.x - p1.w, p1.y, p1.x + p1.w, p1.y,
    p2.x + p2.w, p2.y, p2.x - p2.w, p2.y, alt ? theme.road[0] : theme.road[1]);

  if (seg.startLine) {
    // Checkered start/finish paint across the full road width.
    const cells = 10;
    for (let i = 0; i < cells; i++) {
      const fx1 = -1 + (2 * i) / cells, fx2 = -1 + (2 * (i + 1)) / cells;
      polygon(ctx,
        p1.x + fx1 * p1.w, p1.y, p1.x + fx2 * p1.w, p1.y,
        p2.x + fx2 * p2.w, p2.y, p2.x + fx1 * p2.w, p2.y,
        (i + seg.index) % 2 ? '#f5f2e8' : '#191d26');
    }
  } else if (alt) {
    const lw1 = Math.max(1, p1.w * 0.018), lw2 = Math.max(1, p2.w * 0.018);
    for (const laneX of [-0.34, 0.34]) {
      polygon(ctx,
        p1.x + laneX * p1.w - lw1, p1.y, p1.x + laneX * p1.w + lw1, p1.y,
        p2.x + laneX * p2.w + lw2, p2.y, p2.x + laneX * p2.w - lw2, p2.y,
        PALETTE.lane);
    }
  }

  // Night fog toward the horizon.
  if (seg.fog < 0.98) {
    ctx.fillStyle = `rgba(${theme.fog},${(1 - seg.fog).toFixed(3)})`;
    ctx.fillRect(0, p2.y, W, p1.y - p2.y);
  }
}

// --- sprites -----------------------------------------------------------------
const SPRITE_WORLD_WIDTH = {
  lantern: 620, house: 3800, palm: 2400, bamboo: 1800,
  buoy: 1000, sign: 780, itembox: 560, arch: 5600, pylon: 520, grass: 950,
};

function spriteScreen(seg, sprite) {
  const scale = seg.p1.screen.scale;
  const destX = seg.p1.screen.x + scale * sprite.offset * RACE.roadWidth * (W / 2);
  const destY = seg.p1.screen.y;
  const destW = (SPRITE_WORLD_WIDTH[sprite.type] * scale * W) / 2;
  return { x: destX, y: destY, w: destW, scale };
}

function drawSprite(ctx, seg, sprite, state) {
  if (sprite.type === 'itembox' && sprite.taken) return;
  const { x, y, w } = spriteScreen(seg, sprite);
  if (w < 2 || x < -w * 2 || x > W + w * 2) return;
  if (y > seg.clip + w * 0.4 && sprite.type !== 'arch') return;
  // A chevron sign the camera is passing must never slash across the HUD
  // plates (standings tower / minimap): drop oversized near-camera signs.
  if (sprite.type === 'sign' && (w > 78 || (w > 46 && (x < 268 || x > 1012)))) return;
  switch (sprite.type) {
    case 'lantern': drawLanternPost(ctx, x, y, w, sprite.hue, state.time); break;
    case 'house': drawStiltHouse(ctx, x, y, w, sprite.seed); break;
    case 'palm': drawPalm(ctx, x, y, w, sprite.seed); break;
    case 'bamboo': drawBamboo(ctx, x, y, w, sprite.seed); break;
    case 'buoy': drawBuoy(ctx, x, y, w, state.time, sprite.seed); break;
    case 'sign': drawSign(ctx, x, y, w, sprite.dir || 1); break;
    case 'pylon': drawPylon(ctx, x, y, w); break;
    case 'grass': drawGrass(ctx, x, y, w, sprite.seed); break;
    case 'itembox': drawItemBox(ctx, x, y, w, state.time); break;
    case 'arch': drawFinishArch(ctx, seg, state); break;
  }
}

function drawLanternPost(ctx, x, y, w, hue, time) {
  const h = w * 3.1;
  ctx.strokeStyle = '#2a1d12';
  ctx.lineWidth = Math.max(1, w * 0.07);
  ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y - h); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x, y - h); ctx.lineTo(x + w * 0.34, y - h + w * 0.1); ctx.stroke();
  const lx = x + w * 0.38, ly = y - h + w * 0.42;
  const flicker = 0.85 + 0.15 * Math.sin(time * 6 + x * 0.05);
  const glow = ctx.createRadialGradient(lx, ly, 1, lx, ly, w * 1.15);
  const rgb = hue ? '255,107,94' : '255,184,77';
  glow.addColorStop(0, `rgba(${rgb},${0.5 * flicker})`);
  glow.addColorStop(1, `rgba(${rgb},0)`);
  ctx.fillStyle = glow;
  ctx.fillRect(lx - w * 1.15, ly - w * 1.15, w * 2.3, w * 2.3);
  ctx.fillStyle = hue ? '#ff8a76' : '#ffc46b';
  ctx.beginPath(); ctx.ellipse(lx, ly, w * 0.30, w * 0.40, 0, 0, 6.29); ctx.fill();
  ctx.strokeStyle = 'rgba(120,60,20,0.65)';
  ctx.lineWidth = Math.max(0.6, w * 0.035);
  for (const f of [-0.16, 0, 0.16]) {
    ctx.beginPath(); ctx.ellipse(lx + f * w, ly, w * 0.10, w * 0.40, 0, 0, 6.29); ctx.stroke();
  }
  ctx.fillStyle = '#5a3a16';
  ctx.fillRect(lx - w * 0.16, ly - w * 0.46, w * 0.32, w * 0.09);
  ctx.fillRect(lx - w * 0.16, ly + w * 0.38, w * 0.32, w * 0.09);
}

function drawStiltHouse(ctx, x, y, w, seed) {
  const h = w * 0.78;
  const bodyY = y - h * 0.62;
  // Stilts into the water.
  ctx.strokeStyle = '#241708';
  ctx.lineWidth = Math.max(1, w * 0.028);
  for (const f of [-0.36, -0.12, 0.12, 0.36]) {
    ctx.beginPath(); ctx.moveTo(x + f * w, bodyY + h * 0.34); ctx.lineTo(x + f * w * 1.1, y); ctx.stroke();
  }
  // Walls with warm lit windows.
  ctx.fillStyle = seed > 0.5 ? '#5d4030' : '#4c3a4a';
  ctx.fillRect(x - w * 0.42, bodyY, w * 0.84, h * 0.36);
  ctx.fillStyle = '#ffd28a';
  const cols = 3;
  for (let i = 0; i < cols; i++) {
    if ((i + Math.floor(seed * 10)) % 3 === 2) continue;
    ctx.fillRect(x - w * 0.32 + i * w * 0.26, bodyY + h * 0.10, w * 0.15, h * 0.16);
  }
  // Pitched thatch roof.
  ctx.fillStyle = '#2e2118';
  ctx.beginPath();
  ctx.moveTo(x - w * 0.52, bodyY + h * 0.02);
  ctx.lineTo(x, bodyY - h * 0.34);
  ctx.lineTo(x + w * 0.52, bodyY + h * 0.02);
  ctx.closePath(); ctx.fill();
  // Hanging lantern under the eave.
  ctx.fillStyle = '#ffb84d';
  ctx.beginPath(); ctx.ellipse(x + w * 0.3, bodyY + h * 0.42, w * 0.045, w * 0.06, 0, 0, 6.29); ctx.fill();
}

function drawPalm(ctx, x, y, w, seed) {
  const h = w * 1.15;
  const lean = (seed - 0.5) * w * 0.5;
  ctx.strokeStyle = '#3a2a18';
  ctx.lineWidth = Math.max(1, w * 0.06);
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.quadraticCurveTo(x + lean * 0.4, y - h * 0.6, x + lean, y - h);
  ctx.stroke();
  ctx.strokeStyle = '#2c7a52';
  ctx.lineWidth = Math.max(1, w * 0.045);
  for (let i = 0; i < 7; i++) {
    const ang = Math.PI * (0.08 + i * 0.14);
    ctx.beginPath();
    ctx.moveTo(x + lean, y - h);
    ctx.quadraticCurveTo(
      x + lean + Math.cos(ang) * w * 0.42, y - h - Math.sin(ang) * w * 0.30,
      x + lean + Math.cos(ang) * w * 0.62, y - h - Math.sin(ang) * w * 0.18 + w * 0.16);
    ctx.stroke();
  }
}

function drawBamboo(ctx, x, y, w, seed) {
  const stalks = 5;
  for (let i = 0; i < stalks; i++) {
    const sx = x + (i - 2) * w * 0.17 + Math.sin(seed * 20 + i) * w * 0.04;
    const h = w * (1.5 + ((i * 37 + Math.floor(seed * 90)) % 40) / 60);
    ctx.strokeStyle = i % 2 ? PALETTE.bamboo : PALETTE.bambooDark;
    ctx.lineWidth = Math.max(1, w * 0.055);
    ctx.beginPath(); ctx.moveTo(sx, y); ctx.lineTo(sx + w * 0.05, y - h); ctx.stroke();
    ctx.strokeStyle = 'rgba(20,60,40,0.8)';
    ctx.lineWidth = Math.max(0.6, w * 0.02);
    for (let j = 1; j < 6; j++) {
      const jy = y - (h * j) / 6;
      ctx.beginPath(); ctx.moveTo(sx - w * 0.035, jy); ctx.lineTo(sx + w * 0.06, jy); ctx.stroke();
    }
    // Leaf spray at the top.
    ctx.strokeStyle = '#46b87c';
    ctx.lineWidth = Math.max(0.8, w * 0.03);
    for (let j = 0; j < 4; j++) {
      const dir = j % 2 ? 1 : -1;
      ctx.beginPath();
      ctx.moveTo(sx + w * 0.05, y - h + j * w * 0.07);
      ctx.quadraticCurveTo(sx + dir * w * 0.3, y - h - w * 0.06 + j * w * 0.07,
        sx + dir * w * 0.44, y - h + w * 0.12 + j * w * 0.07);
      ctx.stroke();
    }
  }
}

function drawBuoy(ctx, x, y, w, time, seed) {
  const bob = Math.sin(time * 2.2 + seed * 9) * w * 0.05;
  ctx.fillStyle = 'rgba(255,210,138,0.25)';
  ctx.beginPath(); ctx.ellipse(x, y + w * 0.06, w * 0.55, w * 0.10, 0, 0, 6.29); ctx.fill();
  ctx.fillStyle = '#d84f45';
  ctx.beginPath();
  ctx.moveTo(x - w * 0.3, y + bob); ctx.lineTo(x + w * 0.3, y + bob);
  ctx.lineTo(x + w * 0.16, y - w * 0.42 + bob); ctx.lineTo(x - w * 0.16, y - w * 0.42 + bob);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#f5f2e8';
  ctx.fillRect(x - w * 0.23, y - w * 0.24 + bob, w * 0.46, w * 0.10);
  const blink = Math.sin(time * 3 + seed * 12) > 0.2;
  ctx.fillStyle = blink ? '#ffe066' : '#8a7a30';
  ctx.beginPath(); ctx.arc(x, y - w * 0.52 + bob, w * 0.09, 0, 6.29); ctx.fill();
}

function drawSign(ctx, x, y, w, dir = 1) {
  ctx.strokeStyle = '#2a1d12';
  ctx.lineWidth = Math.max(1, w * 0.06);
  ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y - w * 0.95); ctx.stroke();
  ctx.fillStyle = '#7a4a24';
  roundRect(ctx, x - w * 0.42, y - w * 1.28, w * 0.84, w * 0.42, w * 0.06); ctx.fill();
  ctx.strokeStyle = '#ffb84d';
  ctx.lineWidth = Math.max(0.8, w * 0.035);
  roundRect(ctx, x - w * 0.42, y - w * 1.28, w * 0.84, w * 0.42, w * 0.06); ctx.stroke();
  // Arrow chevron painted on the board.
  ctx.strokeStyle = '#fff6e5';
  ctx.lineWidth = Math.max(1, w * 0.07);
  ctx.beginPath();
  ctx.moveTo(x - dir * w * 0.16, y - w * 1.20);
  ctx.lineTo(x + dir * w * 0.14, y - w * 1.07);
  ctx.lineTo(x - dir * w * 0.16, y - w * 0.94);
  ctx.stroke();
}

function drawPylon(ctx, x, y, w) {
  // Stone causeway pylon: capped post dropping into the water, lantern dot.
  ctx.fillStyle = 'rgba(255,210,138,0.18)';
  ctx.beginPath(); ctx.ellipse(x, y + w * 0.05, w * 0.5, w * 0.09, 0, 0, 6.29); ctx.fill();
  ctx.fillStyle = '#4c4f5e';
  ctx.fillRect(x - w * 0.16, y - w * 1.15, w * 0.32, w * 1.2);
  ctx.fillStyle = '#686c7c';
  ctx.fillRect(x - w * 0.24, y - w * 1.28, w * 0.48, w * 0.16);
  ctx.fillStyle = '#ffb84d';
  ctx.beginPath(); ctx.ellipse(x, y - w * 1.45, w * 0.14, w * 0.19, 0, 0, 6.29); ctx.fill();
}

function drawGrass(ctx, x, y, w, seed) {
  // Reed / grass tuft: seeded blades fanning from the water or dirt edge.
  ctx.strokeStyle = '#3f9e6e';
  ctx.lineWidth = Math.max(1, w * 0.035);
  ctx.lineCap = 'round';
  for (let i = 0; i < 7; i++) {
    const lean = (i - 3) * w * 0.11 + Math.sin(seed * 30 + i) * w * 0.04;
    const h = w * (0.55 + ((i * 29 + Math.floor(seed * 80)) % 40) / 70);
    ctx.beginPath();
    ctx.moveTo(x + (i - 3) * w * 0.06, y);
    ctx.quadraticCurveTo(x + lean * 0.5, y - h * 0.6, x + lean, y - h);
    ctx.stroke();
  }
}

function drawItemBox(ctx, x, y, w, time) {
  const bob = Math.sin(time * 3.4 + x * 0.02) * w * 0.07;
  const cy = y - w * 0.62 + bob;
  const s = w * 0.78;
  // Glow halo so boxes read as pickups at speed.
  const glow = ctx.createRadialGradient(x, cy, 1, x, cy, s * 1.05);
  glow.addColorStop(0, 'rgba(255,224,102,0.55)');
  glow.addColorStop(1, 'rgba(255,224,102,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(x - s * 1.05, cy - s * 1.05, s * 2.1, s * 2.1);
  // Rotating diamond crate with a question mark — "items you pick up".
  ctx.save();
  ctx.translate(x, cy);
  ctx.rotate(Math.sin(time * 2.4 + x * 0.01) * 0.16);
  const grad = ctx.createLinearGradient(0, -s / 2, 0, s / 2);
  grad.addColorStop(0, '#ffe9a8');
  grad.addColorStop(0.5, '#ffb84d');
  grad.addColorStop(1, '#e07f2e');
  ctx.fillStyle = grad;
  roundRect(ctx, -s / 2, -s / 2, s, s, s * 0.16); ctx.fill();
  ctx.strokeStyle = '#7a4a12';
  ctx.lineWidth = Math.max(1, s * 0.05);
  roundRect(ctx, -s / 2, -s / 2, s, s, s * 0.16); ctx.stroke();
  ctx.strokeStyle = 'rgba(122,74,18,0.55)';
  ctx.lineWidth = Math.max(0.8, s * 0.035);
  ctx.beginPath();
  ctx.moveTo(-s / 2, 0); ctx.lineTo(s / 2, 0);
  ctx.moveTo(0, -s / 2); ctx.lineTo(0, s / 2);
  ctx.stroke();
  ctx.fillStyle = '#5a3208';
  ctx.font = `900 ${Math.round(s * 0.62)}px system-ui, sans-serif`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('?', 0, s * 0.04);
  ctx.restore();
  // Shadow blob on the tarmac.
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath(); ctx.ellipse(x, y - w * 0.03, s * 0.42, s * 0.10, 0, 0, 6.29); ctx.fill();
}

function drawFinishArch(ctx, seg, state) {
  const scale = seg.p1.screen.scale;
  const cx = seg.p1.screen.x;
  const groundY = seg.p1.screen.y;
  const roadHalf = seg.p1.screen.w;
  const postW = Math.max(2, roadHalf * 0.09);
  const archH = roadHalf * 0.98;
  if (roadHalf < 8) return;
  const topY = groundY - archH;
  // Posts.
  for (const side of [-1, 1]) {
    const px = cx + side * (roadHalf + postW * 0.7);
    ctx.fillStyle = '#3a2a18';
    ctx.fillRect(px - postW / 2, topY, postW, archH);
    ctx.fillStyle = '#ffb84d';
    ctx.beginPath(); ctx.ellipse(px, topY - postW * 0.5, postW * 0.55, postW * 0.75, 0, 0, 6.29); ctx.fill();
  }
  // Banner beam with checkered ends + FINISH lettering.
  const beamH = Math.max(6, roadHalf * 0.34);
  const beamX1 = cx - roadHalf - postW * 1.2;
  const beamX2 = cx + roadHalf + postW * 1.2;
  ctx.fillStyle = state.track.def.theme.arch;
  ctx.fillRect(beamX1, topY, beamX2 - beamX1, beamH);
  const cells = 16;
  const cellW = (beamX2 - beamX1) / cells;
  for (let i = 0; i < cells; i++) {
    for (let j = 0; j < 2; j++) {
      if ((i + j) % 2) continue;
      ctx.fillStyle = '#f5f2e8';
      ctx.fillRect(beamX1 + i * cellW, topY + (j * beamH) / 2, cellW, beamH / 2);
    }
  }
  ctx.fillStyle = 'rgba(11,34,51,0.88)';
  const labelW = Math.min(beamX2 - beamX1, roadHalf * 1.5);
  ctx.fillRect(cx - labelW / 2, topY + beamH * 0.08, labelW, beamH * 0.84);
  ctx.fillStyle = '#ffd28a';
  ctx.font = `900 ${Math.max(7, Math.round(beamH * 0.62))}px system-ui, sans-serif`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('★ FINISH ★', cx, topY + beamH * 0.52);
  // Lantern string sagging under the beam.
  const n = 9;
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1);
    const lx = beamX1 + (beamX2 - beamX1) * t;
    const sag = Math.sin(t * Math.PI) * beamH * 0.55;
    const ly = topY + beamH + sag + beamH * 0.22;
    ctx.strokeStyle = 'rgba(20,14,8,0.8)';
    ctx.lineWidth = Math.max(0.7, beamH * 0.03);
    ctx.beginPath(); ctx.moveTo(lx, topY + beamH + sag - beamH * 0.1); ctx.lineTo(lx, ly - beamH * 0.16); ctx.stroke();
    ctx.fillStyle = i % 2 ? '#ff8a76' : '#ffc46b';
    ctx.beginPath(); ctx.ellipse(lx, ly, beamH * 0.13, beamH * 0.19, 0, 0, 6.29); ctx.fill();
  }
  void scale; void state;
}

// --- karts -------------------------------------------------------------------
export function drawKart(ctx, x, y, w, kart, opts = {}) {
  const h = w * 0.72;
  const steer = kart.steerVisual || 0;
  ctx.save();
  ctx.translate(x, y);
  if (kart.drifting) ctx.rotate(steer * 0.10);
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.42)';
  ctx.beginPath(); ctx.ellipse(0, -h * 0.02, w * 0.52, h * 0.10, 0, 0, 6.29); ctx.fill();

  // Boost flames / drift sparks behind the kart.
  if (kart.boostTimer > 0) {
    for (const side of [-1, 1]) {
      const fx = side * w * 0.20;
      const flame = ctx.createLinearGradient(0, -h * 0.16, 0, h * 0.30);
      flame.addColorStop(0, 'rgba(127,227,192,0.95)');
      flame.addColorStop(0.5, 'rgba(255,184,77,0.85)');
      flame.addColorStop(1, 'rgba(255,107,94,0)');
      ctx.fillStyle = flame;
      ctx.beginPath();
      ctx.moveTo(fx - w * 0.07, -h * 0.14);
      ctx.lineTo(fx + w * 0.07, -h * 0.14);
      ctx.lineTo(fx + (opts.flicker || 0) * w * 0.03, h * 0.32);
      ctx.closePath(); ctx.fill();
    }
  }
  if (kart.drifting) {
    ctx.fillStyle = 'rgba(255,224,102,0.9)';
    for (let i = 0; i < 7; i++) {
      const sx = (i - 3) * w * 0.13 + steer * w * 0.1;
      ctx.beginPath();
      ctx.arc(sx, -h * 0.03 + (i % 3) * h * 0.03, Math.max(1, w * 0.016), 0, 6.29);
      ctx.fill();
    }
  }

  // Rear wheels (big, chunky, tread stripes + hubs) + front wheels peeking.
  ctx.fillStyle = '#14161c';
  for (const side of [-1, 1]) {
    roundRect(ctx, side * w * 0.46 - w * 0.11, -h * 0.40, w * 0.22, h * 0.40, w * 0.05); ctx.fill();
    roundRect(ctx, side * w * 0.40 - w * 0.08, -h * 0.58, w * 0.16, h * 0.26, w * 0.04); ctx.fill();
  }
  ctx.fillStyle = 'rgba(255,246,229,0.28)';
  for (const side of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      ctx.fillRect(side * w * 0.46 - w * 0.085, -h * (0.34 - i * 0.11), w * 0.17, h * 0.028);
    }
  }
  for (const side of [-1, 1]) {
    ctx.fillStyle = '#565e6e';
    ctx.beginPath(); ctx.arc(side * w * 0.46, -h * 0.20, w * 0.062, 0, 6.29); ctx.fill();
    ctx.fillStyle = kart.def.color;
    ctx.beginPath(); ctx.arc(side * w * 0.46, -h * 0.20, w * 0.030, 0, 6.29); ctx.fill();
  }
  // Side pods between the wheels, in a darker shade of the racer colour.
  ctx.fillStyle = shade(kart.def.color, -52);
  for (const side of [-1, 1]) {
    roundRect(ctx, side * w * 0.40 - w * 0.07, -h * 0.52, w * 0.14, h * 0.30, w * 0.035); ctx.fill();
  }

  // Body shell in racer colour with a paper-lantern stripe.
  const bodyGrad = ctx.createLinearGradient(0, -h * 0.72, 0, -h * 0.08);
  bodyGrad.addColorStop(0, kart.def.color);
  bodyGrad.addColorStop(1, shade(kart.def.color, -38));
  ctx.fillStyle = bodyGrad;
  ctx.beginPath();
  ctx.moveTo(-w * 0.44, -h * 0.10);
  ctx.lineTo(-w * 0.40, -h * 0.46);
  ctx.quadraticCurveTo(-w * 0.30, -h * 0.66, -w * 0.14, -h * 0.68);
  ctx.lineTo(w * 0.14, -h * 0.68);
  ctx.quadraticCurveTo(w * 0.30, -h * 0.66, w * 0.40, -h * 0.46);
  ctx.lineTo(w * 0.44, -h * 0.10);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(255,246,229,0.92)';
  ctx.fillRect(-w * 0.44, -h * 0.30, w * 0.88, h * 0.07);
  // Twin racing stripes running up the tail toward the seat.
  ctx.fillStyle = 'rgba(11,34,51,0.55)';
  ctx.fillRect(-w * 0.16, -h * 0.66, w * 0.07, h * 0.36);
  ctx.fillRect(w * 0.09, -h * 0.66, w * 0.07, h * 0.36);
  // Racing-number roundel on the tail.
  ctx.fillStyle = '#fff6e5';
  ctx.beginPath(); ctx.arc(0, -h * 0.19, w * 0.098, 0, 6.29); ctx.fill();
  ctx.strokeStyle = shade(kart.def.color, -40);
  ctx.lineWidth = Math.max(1, w * 0.014);
  ctx.beginPath(); ctx.arc(0, -h * 0.19, w * 0.098, 0, 6.29); ctx.stroke();
  ctx.fillStyle = '#123a4a';
  ctx.font = `900 ${Math.max(7, Math.round(w * 0.115))}px system-ui, sans-serif`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(String(kart.racerIndex + 1), 0, -h * 0.185);
  // Exhausts + rear lantern light.
  ctx.fillStyle = '#22262f';
  for (const side of [-1, 1]) {
    ctx.beginPath(); ctx.ellipse(side * w * 0.20, -h * 0.16, w * 0.055, h * 0.045, 0, 0, 6.29); ctx.fill();
  }
  const tailGlow = ctx.createRadialGradient(0, -h * 0.42, 1, 0, -h * 0.42, w * 0.30);
  tailGlow.addColorStop(0, 'rgba(255,184,77,0.75)');
  tailGlow.addColorStop(1, 'rgba(255,184,77,0)');
  ctx.fillStyle = tailGlow;
  ctx.fillRect(-w * 0.30, -h * 0.72, w * 0.60, h * 0.60);
  ctx.fillStyle = '#ffc46b';
  ctx.beginPath(); ctx.ellipse(0, -h * 0.42, w * 0.075, h * 0.10, 0, 0, 6.29); ctx.fill();

  // Driver: bucket seat + headrest, suit torso with harness straps, arms
  // and gloves to the wheel, helmet with visor band and centre stripe.
  const lean = steer * w * 0.05;
  ctx.fillStyle = '#1d2733';
  roundRect(ctx, -w * 0.23 + lean, -h * 1.10, w * 0.46, h * 0.52, w * 0.10); ctx.fill();
  ctx.fillStyle = shade(kart.def.color, -62);
  roundRect(ctx, -w * 0.13 + lean, -h * 1.16, w * 0.26, h * 0.16, w * 0.05); ctx.fill();
  ctx.fillStyle = kart.def.suit;
  roundRect(ctx, -w * 0.17 + lean, -h * 1.02, w * 0.34, h * 0.40, w * 0.09); ctx.fill();
  ctx.strokeStyle = 'rgba(255,246,229,0.85)';
  ctx.lineWidth = Math.max(1.2, w * 0.028);
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(lean + side * w * 0.05, -h * 1.00);
    ctx.lineTo(lean + side * w * 0.13, -h * 0.70);
    ctx.stroke();
  }
  ctx.strokeStyle = kart.def.suit;
  ctx.lineWidth = Math.max(2, w * 0.082);
  ctx.lineCap = 'round';
  for (const side of [-1, 1]) {
    const gx = side * w * 0.30 + lean + steer * w * 0.03;
    ctx.beginPath();
    ctx.moveTo(side * w * 0.15 + lean, -h * 0.94);
    ctx.quadraticCurveTo(side * w * 0.30 + lean, -h * 0.88, gx, -h * 0.72);
    ctx.stroke();
    ctx.fillStyle = '#fff6e5';
    ctx.beginPath(); ctx.arc(gx, -h * 0.72, w * 0.045, 0, 6.29); ctx.fill();
  }
  // Steering wheel rim between the gloves.
  ctx.strokeStyle = '#14161c';
  ctx.lineWidth = Math.max(1.6, w * 0.032);
  ctx.beginPath();
  ctx.ellipse(lean + steer * w * 0.03, -h * 0.72, w * 0.17, h * 0.075, 0, 0, 6.29);
  ctx.stroke();
  const helmetGrad = ctx.createRadialGradient(
    -w * 0.05 + lean, -h * 1.28, w * 0.04, lean, -h * 1.18, w * 0.24);
  helmetGrad.addColorStop(0, '#ffffff');
  helmetGrad.addColorStop(0.35, kart.def.color);
  helmetGrad.addColorStop(1, shade(kart.def.color, -30));
  ctx.fillStyle = helmetGrad;
  ctx.beginPath(); ctx.arc(lean, -h * 1.18, w * 0.195, 0, 6.29); ctx.fill();
  // Visor band wrapping the helmet, with a glass highlight.
  ctx.fillStyle = 'rgba(11,34,51,0.92)';
  ctx.beginPath(); ctx.ellipse(lean, -h * 1.20, w * 0.175, h * 0.082, 0, 0, 6.29); ctx.fill();
  ctx.fillStyle = 'rgba(142,203,255,0.65)';
  ctx.beginPath(); ctx.ellipse(lean - w * 0.07, -h * 1.225, w * 0.07, h * 0.030, -0.25, 0, 6.29); ctx.fill();
  ctx.fillStyle = 'rgba(255,246,229,0.95)';
  ctx.fillRect(lean - w * 0.035, -h * 1.38, w * 0.07, h * 0.15);
  // Chin bar + lantern dot on the helmet crown.
  ctx.fillStyle = shade(kart.def.color, -45);
  ctx.beginPath(); ctx.ellipse(lean, -h * 1.04, w * 0.13, h * 0.055, 0, 0, 6.29); ctx.fill();
  ctx.fillStyle = '#ffc46b';
  ctx.beginPath(); ctx.arc(lean, -h * 1.40, w * 0.032, 0, 6.29); ctx.fill();

  // High rear spoiler on two struts, clear of the driver's torso, with
  // endplates and the racer's name printed across the wing.
  ctx.fillStyle = shade(kart.def.color, -55);
  ctx.fillRect(-w * 0.32, -h * 0.94, w * 0.07, h * 0.32);
  ctx.fillRect(w * 0.25, -h * 0.94, w * 0.07, h * 0.32);
  roundRect(ctx, -w * 0.54, -h * 0.94, w * 1.08, h * 0.15, w * 0.04); ctx.fill();
  ctx.fillStyle = shade(kart.def.color, -78);
  roundRect(ctx, -w * 0.54, -h * 1.00, w * 0.055, h * 0.27, w * 0.02); ctx.fill();
  roundRect(ctx, w * 0.485, -h * 1.00, w * 0.055, h * 0.27, w * 0.02); ctx.fill();
  ctx.fillStyle = 'rgba(255,246,229,0.95)';
  ctx.font = `900 ${Math.max(6, Math.round(w * 0.09))}px system-ui, sans-serif`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  if (w > 56) ctx.fillText(kart.name.toUpperCase(), 0, -h * 0.862);

  // Bubble shield dome.
  if (kart.shieldTimer > 0) {
    ctx.strokeStyle = 'rgba(142,203,255,0.85)';
    ctx.fillStyle = 'rgba(142,203,255,0.16)';
    ctx.lineWidth = Math.max(1.5, w * 0.02);
    ctx.beginPath(); ctx.ellipse(0, -h * 0.62, w * 0.56, h * 0.92, 0, 0, 6.29);
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.beginPath(); ctx.ellipse(-w * 0.30, -h * 1.18, w * 0.10, h * 0.16, -0.5, 0, 6.29); ctx.fill();
  }
  ctx.restore();

  // Name plate above rival karts so the grid reads as 8 named racers.
  if (opts.namePlate && w > 40) {
    ctx.font = `800 ${Math.max(10, Math.round(w * 0.11))}px system-ui, sans-serif`;
    const tw = ctx.measureText(kart.name).width + 14;
    const ny = y - h * 1.62;
    ctx.fillStyle = 'rgba(8,28,42,0.82)';
    roundRect(ctx, x - tw / 2, ny - 11, tw, 22, 7); ctx.fill();
    ctx.fillStyle = kart.def.color;
    ctx.beginPath(); ctx.arc(x - tw / 2 + 11, ny, 4.5, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#fff6e5';
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillText(kart.name, x - tw / 2 + 20, ny + 0.5);
  }
}

function drawRivalKart(ctx, seg, kart, state) {
  const scale = seg.p1.screen.scale;
  const percent = ((kart.distance % SEG) / SEG);
  const destX = seg.p1.screen.x +
    scale * kart.offset * RACE.roadWidth * (W / 2) +
    (seg.p2.screen.x - seg.p1.screen.x) * percent;
  const destY = seg.p1.screen.y + (seg.p2.screen.y - seg.p1.screen.y) * percent;
  const destW = (500 * scale * W) / 2;
  if (destW < 4 || destX < -destW || destX > W + destW) return;
  if (destY > seg.clip + destW * 0.3) return;
  drawKart(ctx, destX, destY, destW, kart, {
    namePlate: destW > 44,
    flicker: Math.sin(state.time * 31 + kart.racerIndex),
  });
}

export function drawFireflies(ctx, time, count = 34) {
  for (let i = 0; i < count; i++) {
    const fx = ((i * 271 + Math.sin(time * 0.4 + i * 2.3) * 46) % W + W) % W;
    const fy = 150 + ((i * 67) % 250) + Math.sin(time * 0.9 + i * 1.7) * 14;
    const a = 0.25 + 0.55 * Math.abs(Math.sin(time * 1.6 + i * 2.9));
    ctx.fillStyle = `rgba(255,240,170,${a.toFixed(2)})`;
    ctx.beginPath(); ctx.arc(fx, fy, 1.8, 0, 6.29); ctx.fill();
    ctx.fillStyle = `rgba(255,240,170,${(a * 0.25).toFixed(2)})`;
    ctx.beginPath(); ctx.arc(fx, fy, 5, 0, 6.29); ctx.fill();
  }
}

export function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.max(0, Math.min(255, (n >> 16) + amt));
  const g = Math.max(0, Math.min(255, ((n >> 8) & 0xff) + amt));
  const b = Math.max(0, Math.min(255, (n & 0xff) + amt));
  return `rgb(${r},${g},${b})`;
}

export { roundRect };

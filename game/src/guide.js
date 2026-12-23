// Help overlay (H): how to drive, what each item does, drift tiers.
// Printed from the same config values the simulation uses.

import { CONTROLS_LINE, ITEMS, PALETTE, RACE, TRACKS } from './config.js';
import { roundRect } from './render.js';

function text(ctx, str, x, y, size, color, align = 'left', weight = 800) {
  ctx.font = `${weight} ${size}px system-ui, sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
}

export function drawGuide(ctx, state) {
  ctx.fillStyle = 'rgba(6,22,34,0.88)';
  ctx.fillRect(0, 0, 1280, 480);
  ctx.fillStyle = 'rgba(8,28,42,0.96)';
  roundRect(ctx, 190, 34, 900, 412, 16); ctx.fill();
  ctx.strokeStyle = 'rgba(255,184,77,0.6)';
  ctx.lineWidth = 2;
  roundRect(ctx, 190, 34, 900, 412, 16); ctx.stroke();

  text(ctx, 'HOW TO RACE — LANTERN LAGOON KART', 640, 66, 28, '#ffd28a', 'center', 900);
  text(ctx, CONTROLS_LINE, 640, 96, 15, PALETTE.paper, 'center', 700);
  text(ctx, 'Mouse: click track cards, racer cards and buttons.  H closes this guide.',
    640, 118, 14, PALETTE.paperDim, 'center', 600);

  // Left column: driving mechanics with their exact numbers.
  const lx = 230;
  text(ctx, 'DRIVING', lx, 152, 16, PALETTE.amber, 'left', 900);
  const driving = [
    `Start P8 of 8. Finish ${RACE.laps} laps first to win.`,
    `Hold SHIFT + steer in a bend to drift.`,
    `Release at tier 1 for +${RACE.driftBoostKmh1} km/h, tier 2 for +${RACE.driftBoostKmh2} km/h.`,
    'Sit behind a rival for SLIPSTREAM +8 km/h.',
    'Off the tarmac you slow hard — stay on the road.',
    'Bumps cost speed; heavier racers push harder.',
    '3-track cup: points 15-12-10-8-6-4-2-1 per race, totals carry over.',
  ];
  driving.forEach((line, i) => {
    text(ctx, '•  ' + line, lx, 178 + i * 24, 14.5, PALETTE.paper, 'left', 600);
  });

  text(ctx, 'TRACKS', lx, 362, 16, PALETTE.amber, 'left', 900);
  TRACKS.forEach((track, i) => {
    const built = state.trackPreviews[i];
    text(ctx, `${track.name} — ${track.difficulty} · ${built.stats.lengthKm} km · ${built.stats.curves} curves`,
      lx, 388 + i * 22, 14, PALETTE.paperDim, 'left', 600);
  });

  // Right column: the three items, exactly as the HUD labels them.
  const rx = 700;
  text(ctx, 'ITEMS — drive through a ? box, SPACE to use', rx, 152, 16, PALETTE.amber, 'left', 900);
  Object.values(ITEMS).forEach((item, i) => {
    const y = 186 + i * 62;
    ctx.fillStyle = item.color;
    roundRect(ctx, rx, y - 22, 46, 46, 10); ctx.fill();
    text(ctx, item.icon, rx + 23, y + 2, 25, '#fff', 'center', 900);
    text(ctx, item.name, rx + 60, y - 10, 17, '#ffd28a', 'left', 900);
    text(ctx, item.blurb, rx + 60, y + 12, 14, PALETTE.paper, 'left', 600);
  });
  text(ctx, 'One item at a time. Boxes respawn after 9 s.',
    rx, 386, 14, PALETTE.paperDim, 'left', 600);
  text(ctx, 'P pause · R restart · Q select · M mute',
    rx, 410, 14, PALETTE.paperDim, 'left', 600);
}

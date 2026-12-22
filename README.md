# Lantern Lagoon Kart

[![make.fun · best-kart-racer-game-20261222-1600](https://make.fun/badge/best-kart-racer-game-20261222-1600.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![rank](https://make.fun/badge/best-kart-racer-game-20261222-1600/texascake/best-kart-racer-game-20261222-1600/rank.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![reward](https://make.fun/badge/best-kart-racer-game-20261222-1600/texascake/best-kart-racer-game-20261222-1600/reward.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)

A night-festival kart racer for the browser. Race paper-lantern karts around
a lagoon of stilt houses, bamboo groves and fireflies: drift the bends for
boost, grab item boxes, and cross the checkered FINISH arch first.

![Race action](screenshots/1-race.jpg)

## Play

Serve the `game/` folder with any static HTTP server, or from this repo:

```sh
node serve.ts        # then open http://localhost:8080
```

No build step, no network requests, no external assets — everything is drawn
procedurally on a 1280×480 canvas with system fonts and WebAudio sound.

## The game

- **3 tracks** — Lantern Lagoon (easy), Bamboo Switchbacks (medium),
  Firefly Causeway (hard), each with printed length / curves / item rows.
- **8 racers** with SPEED / ACCEL / GRIP / WEIGHT stat bars that actually
  drive top speed, acceleration, cornering and bump weight.
- **Staggered grid start** (you start P8) with a 3-2-1-GO countdown.
- **3 laps** with lap counter, race timer, best lap, live standings tower
  with gaps, track minimap and big P-position readout.
- **Drift boost** — hold SHIFT through a bend, release at tier 1 (+12 km/h)
  or tier 2 (+22 km/h); the meter and tiers are printed on the HUD.
- **Slipstream** (+6 km/h behind a rival), off-road slowdown, kart bumps.
- **3 items** from `?` boxes: Chili Boost (+30 km/h), Bubble Shield (blocks
  one bump/slow), Firefly Magnet (steals speed from the kart ahead).
- **Results breakdown** — total time, best lap, items used, top speed for
  all 8 racers, then race again (R) or change track (Q).

## Controls

| Input | Action |
| --- | --- |
| WASD / arrow keys | drive, brake, steer |
| SHIFT (hold + steer) | drift; release for boost |
| SPACE | use held item |
| Mouse | click track cards, racer cards, buttons |
| P / Esc | pause |
| H | help overlay |
| M | mute |
| R | race again (results / pause) |
| Q | back to track select |

## Screenshots

Deterministic seeded states of the real game (`?shot=race|grid|final|results&seed=7`):

1. `screenshots/1-race.jpg` — lap 2, P3, drift boost firing, item boxes ahead
2. `screenshots/2-grid.jpg` — 8 karts on the grid, countdown, FINISH arch
3. `screenshots/3-final.jpg` — final lap, P1, arch ahead, chili in the slot
4. `screenshots/4-results.jpg` — full results table

## Source layout

- `game/src/config.js` — tuning, roster, tracks, items (every printed number)
- `game/src/track.js` — segment road building, scenery, item rows, grid
- `game/src/racers.js` — kart physics helpers, rival AI, items, standings
- `game/src/render.js` — sky/water, pseudo-3D road, sprites, karts
- `game/src/hud.js` — select screen, race HUD, banners, results
- `game/src/guide.js` — help overlay
- `game/src/audio.js` — procedural WebAudio engine + cues
- `game/src/input.js` — keyboard + mouse
- `game/src/main.js` — state machine, player physics, seeded shot states
- `main.ts` — hands the game in (copies `game/` + `screenshots/`, writes dossier)
- `vendor/makefun-game.ts` — make.fun kit library, unchanged

## License

MIT — see `LICENSE`.

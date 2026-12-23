# Lantern Lagoon Kart

[![make.fun · best-kart-racer-game-20261222-1600](https://make.fun/badge/best-kart-racer-game-20261222-1600.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![rank](https://make.fun/badge/best-kart-racer-game-20261222-1600/texascake/best-kart-racer-game-20261222-1600/rank.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![reward](https://make.fun/badge/best-kart-racer-game-20261222-1600/texascake/best-kart-racer-game-20261222-1600/reward.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)

A lantern-festival kart racer for the browser. Race paper-lantern karts
through a 3-track cup — Bamboo Switchbacks at dawn, Firefly Causeway at
dusk, Lantern Lagoon at night: drift the bends for boost, grab item boxes,
and cross the checkered FINISH arch first.

![Race action](screenshots/1-race.jpg)

## Play

Serve the `game/` folder with any static HTTP server, or from this repo:

```sh
node serve.ts        # then open http://localhost:8080
```

No build step, no network requests, no external assets — everything is drawn
procedurally on a 1280×480 canvas with system fonts and WebAudio sound.

## The game

- **3-track cup** — Bamboo Switchbacks at dawn (medium), Firefly Causeway
  at dusk (hard), Lantern Lagoon at night (easy), each with its own palette,
  scenery and printed length / curves / item rows. Cup points
  15-12-10-8-6-4-2-1 are awarded per race and accumulate across the cup.
- **8 racers** with SPEED / ACCEL / GRIP / WEIGHT stat bars that actually
  drive top speed, acceleration, cornering and bump weight.
- **Staggered grid start** (you start P8) with a 3-2-1-GO countdown.
- **3 laps** with lap counter, race timer, best lap, live standings tower
  with gaps, track minimap and big P-position readout.
- **Drift boost** — hold SHIFT through a bend, release at tier 1 (+12 km/h)
  or tier 2 (+22 km/h); the meter and tiers are printed on the HUD.
- **Slipstream** (+8 km/h tucked behind a rival), off-road slowdown, kart
  bumps; a bubble shield that eats a bump/magnet is labelled SHIELD BLOCKED.
- **3 items** from `?` boxes: Chili Boost (+30 km/h), Bubble Shield (blocks
  one bump/slow), Firefly Magnet (MAGNET PULL +18 km/h from the kart ahead).
- **Results breakdown** — total time, best lap, items used, top speed, cup
  points earned and running cup total for all 8 racers, then next cup race
  (R) or change track (Q).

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
| R | next cup race / new cup (results), restart (pause) |
| Q | back to track select |

## Screenshots

Deterministic seeded states of the real game (see `shots.json`):

1. `screenshots/1-race.jpg` — cup race 2/3, Firefly Causeway dusk bend,
   lap 2 P3, drift tier 2 + slipstream labels, item boxes ahead
2. `screenshots/2-grid.jpg` — cup race 1/3, Bamboo Switchbacks dawn grid,
   8 named karts, countdown, stat bars, FINISH arch
3. `screenshots/3-final.jpg` — cup race 3/3, Lantern Lagoon night, final
   lap P2 chasing the leader under the arch, shield up, firefly magnet held
4. `screenshots/4-results.jpg` — cup results: times, best laps, items,
   top speeds, points earned and cup totals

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

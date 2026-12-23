# Neon Dumpling Grand Prix

[![make.fun kart racer bounty](https://make.fun/badge/best-kart-racer-game-20261222-1600.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600)
[![rank](https://make.fun/badge/best-kart-racer-game-20261222-1600/MJzuo-cpu/neon-dumpling-grand-prix/rank.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600)
[![reward](https://make.fun/badge/best-kart-racer-game-20261222-1600/MJzuo-cpu/neon-dumpling-grand-prix/reward.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600)

Entered in the [make.fun best kart racer game bounty](https://make.fun/bounty/best-kart-racer-game-20261222-1600).

**Drift to fill the spice meter — then breathe fire.** A complete kart racer
in the browser: 20 neon night-market circuits ×2 directions = 40 layouts,
16 named racers, 128 named corners, 3 laps, item boxes, a 20-round cup,
120 layout medals to collect, and one very rude hairpin.

![cover](screenshots/1-cover-race.jpg)

## Play

Open `game/index.html` in a desktop browser — it plays fully offline, no
build step, no network requests, no assets to load. Every sprite (karts,
lanterns, food stalls, the great dumpling arch) is painted procedurally on
canvas, and every sound is synthesised with WebAudio.

## Controls

- **Arrow keys / WASD** — drive (up = throttle, down = brake)
- **Shift** — hold while steering to drift; the spice meter fills through
  three tiers, release to fire the boost (full meter = INFERNO)
- **Space** — use your item
- **P** pause · **R** restart · **M** mute · **X** reverse track (select screen)

## The race

- **16 racers with personalities** — MOMO the pleat perfectionist, CHILI of
  Scoville royalty, VINEGAR who drops slicks out of spite, STEAMER the final
  boss of brunch, and friends. They
  take racing lines, dodge slicks, use items, and rubber-band just enough to
  keep the pack honest.
- **6 items** from glowing ? boxes, weighted by position so comebacks are
  real: Chili Boost, Bubble Shield, Vinegar Slick, Scallion Magnet, Lantern
  Rocket, Triple Steamer.
- **Golden dumplings** on the racing line charge your spice meter.
- **20 circuits** — Dumpling Night Market, Bubble Tea Harbor, Lantern
  Festival GP, Sichuan Pepper Ridge, Grand Steamer Finale and fifteen more,
  each with named corners, hills, esses and a hairpin, plus a reverse layout
  (40 in all), a **20-round Dumpling Cup** points championship across every
  circuit, and gold/silver/bronze medals on all 40 layouts (120 to collect).
- Live position, lap counter and best lap, minimap with the whole field,
  speedometer, item slot, countdown grid start, podium and full
  classification at the finish.

## Layout

- `game/` — the static game (`index.html`, `style.css`, `src/*.js`)
  - `src/tracks.js` — circuit definitions and segment building
  - `src/karts.js` — the racer roster and procedural kart sprites
  - `src/items.js` — item definitions, roulette weights, icons
  - `src/race.js` — physics, drift/spice, AI, items, laps, positions
  - `src/render.js` — pseudo-3D road, skyline, roadside art, HUD, minimap
  - `src/audio.js` — synthesised engine and effects
  - `src/main.js` — screens, cup mode, input
- `main.ts` — hands the game in: copies `game/` and `screenshots/` to the
  output directory and writes `dossier.json` with `vendor/makefun-game.ts`
- `screenshots/` — real captures of the game running

## Run the hand-in locally

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

MIT licensed. An original game: every name, kart, track and tune was made
for this Grand Prix.

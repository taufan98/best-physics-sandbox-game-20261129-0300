# Crashyard — Build it. Break it. Blast it.

[![make.fun](https://img.shields.io/badge/make.fun-bounty-blue)](https://make.fun/c/best-physics-sandbox-game-20261129-0300)
[![make.fun](https://img.shields.io/badge/make.fun-physics%20sandbox-green)](https://make.fun/c/best-physics-sandbox-game-20261129-0300)
[![make.fun](https://img.shields.io/badge/make.fun-free%20entry-orange)](https://make.fun/c/best-physics-sandbox-game-20261129-0300)

An original 2D physics sandbox game, built for the [make.fun "Make the best physics sandbox game" bounty](https://make.fun/c/best-physics-sandbox-game-20261129-0300). No library, no network requests — a hand-written Verlet physics engine in plain ES modules, played offline in a desktop browser.

## Play

```sh
node serve.ts
# open http://localhost:8080
```

Or open `game/index.html` from any static server.

## The game

You get a yard with a canyon, a launch ramp and a scaffold — and a toolbar of parts:

- **Wood Beam / Steel Beam** — drag to set length and angle (snaps to 15°). Wood sags and snaps under load; steel barely breaks.
- **Crate** — stack them into towers.
- **Iron Ball / Bouncy Ball** — wrecking balls, one heavy, one springy.
- **Wheel** — rolls, spins, and drives a vehicle when the motor is on.
- **Rope / Spring** — sag, swing, stretch and snap.
- **Bomb** — short fuse, big radial blast that snaps nearby beams.
- **Star Crate** — golden crates to knock off their perch.
- **Grab / Erase / Pin** — drag parts around, remove them, or nail them to the sky.

Precise placement: positions snap to a 10 px grid (hold **Shift** for free placement), beam angles snap to 15° (hold **Alt** for free angles).

## Three challenges

1. **Bridge the Gap** — span the canyon and roll the iron ball to the green flag.
2. **Tower High** — build a tower that reaches the red banner line and holds for 5 seconds.
3. **Knock the Stars** — knock all 3 golden star crates off their scaffold.

Earn all three stars. Then keep breaking things — that is the point.

## Controls

| Key | Action |
| --- | --- |
| `1`–`0` | Select a part |
| `G` / `E` / `P` | Grab / Erase / Pin tool |
| `Space` | Pause / resume |
| `M` | Motor on/off |
| `T` | Roll the bridge-test ball |
| `D` | Detonate all bombs |
| `R` | Reset the yard |
| `C` | Clear all parts |
| `[` / `]` | Cycle challenge |

Sounds are synthesised with WebAudio — no audio files.

## Layout

- `game/` — the playable game, plain static files (`index.html` + `src/*.js`)
- `game/src/physics.js` — Verlet engine: particles, constraints, springs, collisions, bombs
- `game/src/parts.js` — part factories (beams, crates, balls, wheels, ropes, springs, bombs)
- `game/src/world.js` — the yard, demo scene, challenge judging
- `game/src/render.js` — canvas drawing, HUD, toolbar
- `game/src/input.js` — mouse + keyboard, drag placement, tools
- `game/src/sound.js` — WebAudio synth effects
- `game/src/shots.js` — staged screenshot scenes
- `game/src/config.js` — tuning constants and the part catalogue
- `main.ts` — hands `game/` + `screenshots/` to `/output` with a dossier
- `screenshots/` — 4 real renders of the game's own code

## License

MIT — see [LICENSE](LICENSE).

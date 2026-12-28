# Button & Broom — Curling

[![make.fun · best-curling-game-20261228-2125](https://make.fun/badge/best-curling-game-20261228-2125.svg)](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)
[![rank](https://make.fun/badge/best-curling-game-20261228-2125/15315980484c-lgtm/curling-makefun/rank.svg)](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)
[![reward](https://make.fun/badge/best-curling-game-20261228-2125/15315980484c-lgtm/curling-makefun/reward.svg)](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)

A complete top-down curling match in the browser: you skip **Red**, the AI skip calls
**Yellow**. Four ends, six stones per team per end, hammer to the team that didn't
score, blank ends keep the hammer, extra end if tied. No libraries, no network
requests — plain static files under `game/`.

## How to play

- **Aim** — mouse position, or `←`/`→` (also `A`/`D`). The dotted preview is a real
  simulation of the throw, curl included; the orange ring is the skip's broom target.
- **Power** — `W`/`S`, `↑`/`↓`, mouse wheel, or hold `SPACE` to charge and release to
  throw. The shot label reads the weight: GUARD / DRAW / HIT & ROLL / TAKEOUT.
- **Curl** — `Q`/`E` set handle rotation. Curl breaks late as the stone slows, so aim
  wide of where you want to finish.
- **Throw** — click, or release `SPACE`.
- **Sweep!** — while your stone slides, hold the mouse button (or `SPACE`) and scrub
  side to side. Hard sweeping carries the stone farther and holds it straighter;
  leaving it alone lets the curl bend the line. The orange trail shows the bend.
- Takeouts, guards, draws behind cover and hit-and-rolls all emerge from the physics:
  elastic stone collisions, hog-line and back-line rules, real curling scoring
  (only stones beating the opponent's best count, ringed in gold).

The scoreboard always shows the end, who holds hammer, both scores, stones remaining
and the per-end line score.

## Run it

```sh
node serve.ts            # play at http://localhost:8080
node --test main.test.ts # physics / scoring / hammer / AI tests
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts   # build the make.fun dossier
```

## Layout

- `game/index.html`, `game/styles.css` — page shell
- `game/src/config.js` — sheet geometry and tuning
- `game/src/physics.js` — pure stone physics (friction, curl, collisions, scoring)
- `game/src/state.js` — ends, hammer, throw order, Yellow AI skip
- `game/src/render.js` — canvas rendering (sheet, house, broom, scoreboard)
- `game/src/audio.js` — synthesized clacks and sweep hiss (WebAudio, no files)
- `game/src/main.js` — input and game loop
- `main.ts` — copies `game/` + `screenshots/` to the output dir, writes `dossier.json`
- `tools/` — screenshot scene simulation + renderer used for `screenshots/`

## License

MIT — see [LICENSE](LICENSE).

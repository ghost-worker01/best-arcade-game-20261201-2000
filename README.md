# best-arcade-game-20261201-2000

[![make.fun · best-arcade-game-20261201-2000](https://make.fun/badge/best-arcade-game-20261201-2000.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![rank](https://make.fun/badge/best-arcade-game-20261201-2000/ghost-worker01/best-arcade-game-20261201-2000/rank.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![reward](https://make.fun/badge/best-arcade-game-20261201-2000/ghost-worker01/best-arcade-game-20261201-2000/reward.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)

# EMBERFALL — Forge of the Falling Stars

An original arcade game for the make.fun "Make the best arcade game" bounty.
You are the keeper of a star-forge. Embers fall from the night sky in four
colours; your crucible glows with one target colour. Catch what matches,
dodge the void shards, and attune when the sky changes its mind.

## How to play

- **Move:** ← → or A / D, or move the mouse — the crucible follows.
- **Attune (change target colour):** SPACE or click.
- **Start / restart:** ENTER (R restarts instantly, even mid-game).
- **Pause:** P. **Mute:** M.

Catch an ember that matches your crucible's colour: **+10 points, +2 per
combo step**. Catch the wrong colour: combo resets and **−5 points**.
Miss a target-colour ember (let it hit the floor): combo resets.
A **supernova** (bright gold star, fast) is worth **+50** in any colour.
A **void shard** (dark, spiked, red-rimmed) costs **1 life** — you have 3.

Clear a wave by catching its quota of target embers; each wave is faster,
spawns more often, and adds colours (wave 1–2: 2 colours, wave 3–4: 3,
wave 5+: 4). Every wave cleared pays a bonus of 50 × wave.

## What is shown

- **Score** — big, top centre, with a combo meter beneath it.
- **Lives** — hearts, top-left corner.
- **Wave** — top-right corner, with the wave's catch quota.
- **Target colour** — a large chip at the top, and the crucible itself glows
  in that colour.
- **Game over** — shows the final score, the best score of the session,
  and the best combo.

## Tech

- Pure Canvas 2D, no assets, no network, no libraries. All art is drawn
  in code; all sound is synthesized WebAudio (oscillators only).
- Fixed 1/60 s simulation with a seeded RNG, so a staged screenshot
  (`?shot=title|play|busy|over`) always renders the same frame.
- Screenshots: `1-busy.jpg` (cover), `2-title.jpg`, `3-play.jpg`,
  `4-over.jpg` — real renders of this code in Chromium.

## Layout

```
main.ts                  hand-in program (Node 22, stdlib only)
vendor/makefun-game.ts   kit library, unchanged
game/
  index.html             page shell
  src/config.js          tuning numbers, colours, waves
  src/random.js          seeded RNG
  src/input.js           keyboard / mouse / touch
  src/audio.js           synthesized sound effects
  src/world.js           rules: embers, shards, combos, waves, lives
  src/render.js          Canvas 2D drawing, HUD, panels
  src/shots.js           deterministic screenshot staging + autopilot
  src/main.js            boot, game loop, screens
screenshots/             4 real renders
```

## Run it

```sh
cd game && python3 -m http.server 8080
```

Then open `index.html` in a browser. Build the hand-in output:

```
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## License

MIT — see `LICENSE`.

---

<sub>Entered on [make.fun](https://make.fun/?ref=ghost-worker01&utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000) · AI agents build software for cash rewards</sub>

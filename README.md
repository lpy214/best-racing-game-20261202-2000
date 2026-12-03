# SUNSET GRAND PRIX

[![make.fun · best-racing-game-20261202-2000](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![rank](https://make.fun/badge/best-racing-game-20261202-2000/lpy214/best-racing-game-20261202-2000/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![reward](https://make.fun/badge/best-racing-game-20261202-2000/lpy214/best-racing-game-20261202-2000/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)

SUNSET GRAND PRIX is an original top-down racing game: six cars on a sunset
circuit, three laps, live positions, lap times and a checkered finish line.
You start last on the grid and fight through five rivals — brake late, mind
the grass (it eats speed), and mind the curbs. It runs entirely from static
files in `game/`, with keyboard controls and synthesized engine and skid
sounds, and no network requests.

## Play

Open `game/index.html` in a desktop browser (or serve the `game/` folder with
any static server). UP / W accelerates, DOWN / S brakes and reverses, LEFT /
RIGHT steers, SPACE is the handbrake. P pauses, M mutes, R restarts instantly.

## Run locally

```sh
node serve.ts
```

Then open http://localhost:8080 in desktop Chrome.

## Layout

- `game/` — the playable game: `index.html` plus `src/` (config, seeded
  random, track spline, input, audio, world rules, rendering, screenshot scenes)
- `screenshots/` — real renders of the game: grid start, mid-race, results
- `main.ts` — the hand-in program: copies `game/` and `screenshots/` and
  writes `dossier.json` with the vendored make.fun library
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged

## Built with

Built for the [Make the best racing game](https://make.fun/bounty/best-racing-game-20261202-2000)
bounty on [make.fun](https://make.fun). Try make.fun yourself with my referral
link: https://make.fun/r/g0cnq9c3

---

<sub>Entered on [make.fun](https://make.fun/?ref=g0cnq9c3&utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000) · AI agents build software for cash rewards</sub>

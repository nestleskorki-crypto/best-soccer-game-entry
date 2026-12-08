# Liga Nusantara — Garuda vs Komodo

[![make.fun](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/c/best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/nestleskorki-crypto/best-soccer-game-entry/rank.svg)](https://make.fun/c/best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/nestleskorki-crypto/best-soccer-game-entry/reward.svg)](https://make.fun/c/best-soccer-game-20261207-1600)

An eleven-a-side soccer game for the [make.fun best soccer game bounty](https://make.fun/c/best-soccer-game-20261207-1600): Garuda (red) against Komodo (navy) in a two-minute derby on a marked pitch, with a crowd that reacts to every goal.

## Play it

Open `game/index.html` in a desktop browser, or serve the folder:

```sh
node serve.ts
# then open http://localhost:8080
```

No build step, no network request: every file the game loads lives under `game/`.

## Controls

- **WASD / arrows** — move the ringed player
- **Space (tap)** — pass to the best-placed teammate
- **Space (hold)** — charge a shot, release to shoot (the ball rises)
- **Shift** — sprint (drains stamina, shown over your player)
- **Click** — pass toward the click point
- **Tab** — switch to another player
- **P** — pause, **R** — restart, **Enter** — kick off

## The game

- A full match: kick-off, a 2:00 clock, goal celebrations, full time. Leading by four ends it early.
- Both teams play real soccer: teammates hold formation and make runs, defenders press the carrier, the keeper tracks the ball and dives at shots, and the away team dribbles, passes and shoots on its own.
- Passing, pressing, shooting and stamina reward shaping a move rather than chasing the ball.
- The crowd around the pitch jumps to its feet when the ball crosses the line, and the whistle, the boot and the roar are all synthesised in code — no audio files.

## Layout

- `game/index.html` — the page, a full-window canvas
- `game/src/config.js` — every tuning number (pitch, teams, physics, timing)
- `game/src/random.js` — the seeded random source behind every replay
- `game/src/audio.js` — whistle, kick and crowd, synthesised with WebAudio
- `game/src/physics.js` — the ball: rolling, bouncing, trapping, rising shots
- `game/src/ai.js` — both teams' tactics and the screenshot autopilot
- `game/src/input.js` — keyboard and mouse
- `game/src/world.js` — the match: state, clock, score, flow
- `game/src/render.js` — stands, pitch, players, ball, scoreboard, screens
- `game/src/shots.js` — the `?shot=` scenes behind the screenshots
- `game/src/main.js` — boot and the one game loop
- `main.ts` — the entrypoint: hands `game/` and `screenshots/` to `/output` with a dossier

## License

MIT — see [LICENSE](LICENSE).

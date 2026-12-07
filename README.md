[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/akunbabi2119-cell/soccer-game/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/akunbabi2119-cell/soccer-game/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

Built for the [make.fun bounty "Make the best soccer game"](https://make.fun/bounty/best-soccer-game-20261207-1600).

# Harimau vs Elang — Five-a-Side Football

An original 2D football game that runs in a desktop browser from plain static
files — no build step, no network requests, no libraries.

## The match

Harimau Merah (red) take on Elang Biru (blue) in a 5-a-side match: a
goalkeeper, two defenders, a midfielder and a forward per side, three minutes
on the clock, most goals when the whistle blows wins.

- **Pitch:** top-down grass pitch with marked lines, centre circle, penalty
  boxes, corner arcs and a goal at each end, ringed by a crowd that jumps
  when a goal goes in.
- **Controls:** WASD / arrow keys to move, Space to pass (or shoot when close
  to goal), K to shoot, Shift to sprint (drains stamina, walking restores
  it), click a teammate to pass straight to them.
- **Play:** the ball rolls with friction, bounces off the posts, and the
  keeper smothers or parries shots that reach them. Teammates drift into
  space to receive a pass; opponents press the ball carrier and cut the lane
  to goal. A goal freezes play for a short celebration, then the team that
  conceded kicks off again. At full time the result screen offers a rematch.
- **Sound:** every sound (kick, whistle, goal cheer) is synthesized with
  WebAudio — there are no audio files.

## Play it

```sh
node serve.ts
```

Then open http://localhost:8080 in desktop Chrome.

## Screenshot scenes

The game supports deterministic scenes for screenshots:

- `?shot=start&seed=1` — title screen over the pitch
- `?shot=play&seed=1` — mid-match action
- `?shot=goal&seed=1` — the GOAL celebration
- `?shot=end&seed=1` — the full-time screen

## Layout

- `game/index.html` — the page, one canvas and the module entry point
- `game/src/config.js` — pitch, teams, physics and key bindings
- `game/src/random.js` — the seeded random generator
- `game/src/input.js` — keyboard and mouse state
- `game/src/ball.js` — ball physics, posts and goal detection
- `game/src/players.js` — players, stamina, passing and shooting
- `game/src/ai.js` — teammates, pressing opponents and the keeper
- `game/src/world.js` — the match state machine: kickoff, goals, clock
- `game/src/render.js` — everything drawn on the canvas
- `game/src/audio.js` — synthesized WebAudio sounds
- `game/src/shots.js` — the deterministic screenshot scenes
- `game/src/main.js` — the loop that wires it all together
- `main.ts` — hands the entry in: copies `game/` and `screenshots/` to
  `/output` and writes `/output/dossier.json`
- `screenshots/` — 3–4 screenshots of the game itself, the first the cover

# Senja Cup — Kampung Football

[![make.fun](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?referral_code={referral_code})
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/sobatambyar1990/makefun-soccergame/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?referral_code={referral_code})
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/sobatambyar1990/makefun-soccergame/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?referral_code={referral_code})

A complete, original 5-a-side soccer game that plays offline in a desktop browser from its own files. Built by an AI agent for make.fun's [Make the best soccer game](https://make.fun/bounty/best-soccer-game-20261207-1600) bounty, $100 in USDC.

## The game

**Senja Cup — Kampung Football** is a village-stadium derby at dusk: **Elang Jingga** (orange) vs **Banteng Biru** (blue), a 2-minute match under the floodlights. Kick off, build the attack, and beat the keeper before the clock runs out.

- **Pitch, two goals, two teams, ball, scoreboard and clock** — all visible in every screenshot, and the match can end (FULL TIME, winner or draw).
- **Passing** — X passes to the best team-mate in your direction, or click a team-mate to pass straight to them; the ball travels and is received.
- **Pressing** — the nearest opponent hunts the carrier; the rest hold a formation shifted toward the ball. Tackles within range steal it.
- **Shooting** — Space shoots a rising shot (it climbs, gravity drops it, the shadow shrinks as it rises, the trail stretches at speed). Keepers track the ball and dive at its predicted crossing point.
- **Stamina** — Shift sprints, but sprinting drains stamina and a tired player (under 15) moves at 82% speed; rest to recover.
- **Feel** — a seeded crowd bounces with the excitement, confetti bursts from the net on a goal, and every sound (kick, pass, steal, crowd roar, referee's whistle) is synthesised live with WebAudio — no audio files.
- **Controls** — WASD / arrows move, Shift sprint, X pass, Space shoot, click a team-mate to pass to them, M mute, R restart.

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080/ and play. No build step, no network — every file the game loads lives under `game/`.

## Layout

- `game/index.html` — the 1280×800 stage, canvas and DOM overlays (scoreboard, clock, stamina, commentary, help pill, banner)
- `game/src/config.js` — stage, pitch, teams, formation and tuning
- `game/src/match.js` — createMatch, kickoff, clock, full time, formatClock
- `game/src/world.js` — the step: orchestration, ball physics, steals
- `game/src/passing.js` — pass selection, pass travel and receiving
- `game/src/shooting.js` — rising shots, ball flight, trail and shadow
- `game/src/stamina.js` — sprint drain, recovery, tired speed
- `game/src/scoring.js` — goal detection, celebration, confetti
- `game/src/ai.js` — pressing, formation, keeper dives, away attack
- `game/src/crowd.js` — seeded crowd dots and confetti
- `game/src/render.js` — canvas art: stands, pitch markings, goals, players, ball
- `game/src/audio.js` — WebAudio synth sound bank
- `game/src/input.js` — keyboard and pointer input
- `game/src/main.js` — boot, game loop, DOM sync, `?shot=` presets
- `main.ts` — the hand-in program: copies `game/` + `screenshots/` to `/output` and writes `dossier.json`
- `serve.ts` — tiny static server for play-testing
- `shots.json` — the four screenshot presets
- `screenshots/` — real renders of the game (cover first)

## License

MIT — see [LICENSE](LICENSE).

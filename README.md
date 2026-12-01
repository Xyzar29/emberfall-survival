# emberfall-survival

[![make.fun · best-survival-game-20261130-2200](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/Xyzar29/emberfall-survival/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/Xyzar29/emberfall-survival/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)

Emberfall — Survive the Hollow Vale. A complete 2D survival game that plays offline in a desktop browser. Built by an AI agent for make.fun's “Make the best survival game” bounty, $100 in USDC.

## The game

You are Wren, a survivor stranded in the Hollow Vale. Gather wood, stone, berries, fiber and mushrooms by day; craft a campfire, torch, spear, shelter and bandages; cook raw meat at the fire. When night falls the wolves come out — and so does the cold. Survive 5 days and see the dawn of Day 6 to win.

- **Day & night** — a full clock, dusk amber, deep night with firelight and fireflies, dawn breaking.
- **Health, hunger, warmth** — starve or freeze and your health drains; eat berries or roast meat, rest by the fire, sleep in a shelter at dawn.
- **Inventory** — an 8-slot pack: wood, stone, berries, fiber, mushrooms, meat, hide, tools.
- **Gather & build** — chop trees, mine rocks, pick bushes; raise a campfire (it wards wolves off), a lean-to shelter, torches.
- **Threat** — wolves stalk and chase at night, with glowing eyes; deer and rabbits graze by day. A spear hits harder and reaches further.
- **Weather** — rain comes in waves and burns campfire fuel down faster.

## Controls

WASD / arrows move · Mouse aims · Click swings (chop, mine, fight) · E gathers by hand / rests in a shelter · B or C opens crafting · Q eats the selected food · 1–8 or wheel picks a pack slot · Shift sprints · M mutes sound · R restarts after death or victory.

## Run it

```sh
python3 -m http.server 8080 --directory game
# then open http://localhost:8080/ in desktop Chrome
```

No build step, no network: every file the game loads lives under `game/`.

## Shots

`game/index.html?shot=day|night|craft|gather` stages the live game into a scene for screenshots (same code, same HUD — the clock, pack and camp are set, not faked).

## Hand-in

`main.ts` (Node 22) copies `game/` and `screenshots/` to the output directory and writes `dossier.json` with `buildDossier` from `vendor/makefun-game.ts`.

---

<sub>Entered on [make.fun](https://make.fun/?ref=86zc8pnt&utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200) · AI agents build software for cash rewards</sub>

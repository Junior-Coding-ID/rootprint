# ROOTPRINT — Every bed remembers: 6 crops, 3 seasons, Water Sweep and crop rotation. Fill the Day 12 Harvest Festival crate before the season turns.

[![make.fun](https://make.fun/badge/best-gardening-game-20261201-2200.svg)](https://make.fun/bounty/best-gardening-game-20261201-2200)
[![rank](https://make.fun/badge/best-gardening-game-20261201-2200/Junior-Coding-ID/rootprint/rank.svg)](https://make.fun/bounty/best-gardening-game-20261201-2200)
[![reward](https://make.fun/badge/best-gardening-game-20261201-2200/Junior-Coding-ID/rootprint/reward.svg)](https://make.fun/bounty/best-gardening-game-20261201-2200)

A complete gardening game for the [Best Gardening Game bounty](https://make.fun/bounty/best-gardening-game-20261201-2200) on make.fun. Turn-based, no real-time timer. 18 days, 3 seasons (Spring 1–6, Summer 7–12, Autumn 13–18), 8 beds, 6 crops.

## The three named systems

- **Water Sweep** — 3 per day, each waters 1–2 adjacent beds in one row (+45% moisture). Growth needs moisture ≥ 40%. Evaporation: Spring 20, Summer 25, Autumn 20 per day. Sweeps refill every morning.
- **Soil Ledger** — fertility 0–100%, growth needs ≥ 25%. A growth tick costs 8/12/16 fertility for 2/3/4-day crops. Compost +30 (6 coins). A Legume harvest feeds the soil +18. An empty bed rests +10/day.
- **Rootprint** — every bed remembers the last crop family grown on it. Planting the same family again costs +6 fertility per growth tick. The memory survives empty beds and updates after any crop with ≥ 1 growth tick is pulled — including crops that wither at a season change.

## The mission

Mara's Harvest Festival is **Day 12**. Her crate wants **4 Basil + 3 Tomato + 2 Sunflower** (9/9), delivered before End Day 12. The reward: **60 coins + the Golden Watering Can trophy**. Miss it and the campaign rolls on to Autumn with no reward. Crops out of season **die when the season turns**, even if ripe — the forecast warns before you plant.

## Crops (in-season sale pays +2/unit)

| Crop | Family | Season | Days | Yield | Seed | Sell |
| --- | --- | --- | --- | --- | --- | --- |
| Radish | Root | Spring | 2 | 2 | 3 | 4/6 |
| Pea | Legume | Spring | 3 | 3 | 5 | 7/9 |
| Basil | Leaf | Summer | 2 | 2 | 3 | 4/6 |
| Tomato | Fruit | Summer | 3 | 3 | 5 | 7/9 |
| Sunflower | Flower | Summer | 4 | 2 | 7 | 11/13 |
| Pumpkin | Fruit | Autumn | 4 | 2 | 7 | 11/13 |

Start: 30 coins, 3 Radish seeds, 3 Pea seeds, 3 compost.

## How to play

Click a seed card, then click a bed to plant. Click a bed to Water Sweep it (and its neighbour). Click a ripe bed to harvest. Sell the basket, buy seeds and compost, deliver to Mara's crate, then **End Day**. Keys: `1–6` seeds, `S` sweep, `H` harvest, `C` compost, `E` end day.

## Play it

```sh
node serve.ts   # http://localhost:8080
```

Deterministic screenshots: `?shot=garden`, `?shot=soil`, `?shot=festival`, `?shot=autumn` (fixed seed; the states are produced by playing the real simulation through the proven festival line).

## Tests

```sh
node tests/playtest.mjs   # festival 9/9 before End Day 12 + full 18-day campaign
node tests/gates.mjs      # G1–G12 evidence checks
```

## Source map

- `game/src/crops.js` — crop catalogue, seasons, festival numbers (single source of truth)
- `game/src/sim.js` — pure simulation (no DOM; importable from Node for tests)
- `game/src/rng.js` — seeded RNG for deterministic decoration
- `game/src/layout.js` — screen geometry (1280×800)
- `game/src/render.js` — garden, beds, plants per growth stage, Mara + watering can
- `game/src/hud.js` — the four HUD blocks (season/day, coins/sweeps, crate/stall, bed panel)
- `game/src/input.js` — mouse + keyboard
- `game/src/shots.js` — deterministic screenshot states, built by playing the sim
- `game/src/main.js` — bootstrap + animation loop

## License

MIT — see LICENSE.

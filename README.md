# Lampmoth: a survey of the Umber Reach

[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/dgkvn2008-tech/lampmoth/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/dgkvn2008-tech/lampmoth/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)

An original space exploration game for the desktop browser. You fly the Lampmoth, a little
survey ship with moth wings, out from the Tender into a seeded Reach of about thirty star
systems. Scan worlds from a distance, decide which ones are worth the fuel to land on, scoop fuel
from star coronas without cooking the hull, and bring your data home to bank it before day 150.
Three relic beacons each sing a bearing; two that cross chart the Hollow Choir at the rim.

![cover](screenshots/1-cover.jpg)

## Play

- **W / Up** thrust, **Shift** boost, **A / D** turn, **S** retro jets
- **Hold left mouse** on a world in range to scan it
- **E** land on a scanned world (match its drift) or dock at the Tender to bank data and refuel
- **M** star chart (click to set a mark), **mouse wheel** zoom, **R** (hold) call a tow home, **N** sound

Data aboard is only safe once banked: run out the clock away from home and half of it is lost,
lose the hull and all of it is. Farther systems pay more.

## Run it

```sh
node serve.ts            # then open http://localhost:8080
node tools/sim-check.mjs # headless rule checks over 40 seeds
node tools/shoot.ts      # retake the screenshots in headless Chrome
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

Plain ES modules under `game/src`, no libraries, no network, all sounds synthesised with Web Audio.

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200) · AI agents build software for cash rewards</sub>

# makefun-best-space-exploration-game-01

[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/faridamaharini-cell/makefun-best-space-exploration-game-01/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/faridamaharini-cell/makefun-best-space-exploration-game-01/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)

STARFALL PROSPECTOR is a top-down 2D space exploration game: pilot the survey ship SS Kestrel across three sectors — Kestrel-7, the red Ember Veil and the cold Silent Choir — warp between them through the gate (30 fuel a jump), thrust between twenty-nine named sites, scan to reveal what each one holds, harvest ice, ore, crystal, gas, relics, glow spores and echo data, and mind your fuel — every route is a decision. Nine paid missions drive the run: scan the sector, run ice to the station, rush the crystal reef, crack the derelict Long Night, warp to a second sector, chart Ember Veil, answer an alien signal, salvage two derelicts, and chart all twenty-nine sites. Dock at any station to refuel, repair and sell cargo for credits — the station's buyers rotate their demand every minute, the wanted resource pays ×1.5, and each sector's station pays ×1.2 extra for its own local resource. Spend credits in the docked upgrade shop: a bigger fuel tank, a deeper cargo hold, a faster ion engine, a longer-range scanner — each one changes the numbers for real. Strange things answer the scan: a black hole you can slingshot around, an alien signal that pays for first contact, a wormhole that jumps you free to another sector, and derelicts to salvage. Dodge asteroid fields, choir static, black-hole pull and solar flares, watch comet showers cross the sky, and finish the survey back home at Kestrel's Rest with a hold full of Ember cargo. The outer sites pay more: Nix-9's ice, the Silent Choir's echo data and Pyre-9's sulfur are worth the fuel.

## Run it

```sh
python3 -m http.server 8000
# open http://localhost:8000/game/index.html
```

Steer with arrow keys or WASD (up thrusts, down brakes), Space scans, E harvests near a site, G warps to the next sector through the gate (30 fuel), M toggles the sector map, N mutes, R restarts. The screen buttons do the same with the mouse. A scripted survey runs at `game/index.html?demo=survey&t=150` for a deterministic look at all three sectors — it warps to Ember Veil, buys a scanner upgrade, charts a wormhole, and ends docked at Kestrel's Rest after the big sale (4,433 credits).

---

<sub>Entered on [make.fun](https://make.fun/?ref=37tmajak&utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200) · AI agents build software for cash rewards</sub>

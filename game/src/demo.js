// demo.js — a scripted autopilot for deterministic screenshots.
// ?demo=survey&t=<seconds> flies the SS Kestrel along a fixed route,
// scans, harvests and logs on a fixed clock, so every screenshot is a
// real render of the game's own code at a known moment. Demo never runs
// during normal play: main.js only calls it when the URL asks for it.
import { buildBackdrop, SECTORS, sectorById, SITES } from "./sector.js";

// Waypoints: where the ship is at each second of the survey.
const ROUTE = [
  { t: 0,  x: 2000, y: 1780 },  // parked off Kestrel's Rest
  { t: 6,  x: 1560, y: 1320 },  // outbound toward Thessa-3
  { t: 12, x: 800,  y: 700  },  // alongside Thessa-3
  { t: 18, x: 1250, y: 950  },  // swinging across the sector
  { t: 24, x: 2050, y: 620  },  // closing on the Aurum Veil
  { t: 30, x: 2470, y: 520  },  // inside the crystal reef
  { t: 38, x: 2900, y: 700  },  // leaving the reef, cargo full of crystal
  { t: 44, x: 3250, y: 800  },  // alongside Vermilion Reach
  { t: 46, x: 3350, y: 950  },  // passing The Gilded Wreck
  { t: 50, x: 3500, y: 1150 },  // outbound to the derelict
  { t: 56, x: 3600, y: 1450 },  // arriving at The Long Night
  { t: 64, x: 3650, y: 1520 },  // docked at the derelict
  { t: 70, x: 3200, y: 1600 },  // heading home, comet overhead
  { t: 76, x: 2600, y: 1650 },  // across the middle sector
  { t: 82, x: 2150, y: 1620 },  // closing on Kestrel's Rest
  { t: 88, x: 2050, y: 1600 },  // docked at the station, cargo sold
  { t: 92, x: 2000, y: 1600 },  // survey done, credits in the bank
  // --- v3: warp to Ember Veil, survey the red sector, come home ---
  { t: 92, x: 2000, y: 1780 },  // through the gate, off Ember Gate
  { t: 96, x: 2000, y: 1700 },  // docked at Ember Gate, scanner bought
  { t: 100, x: 1400, y: 1100 }, // outbound across the red sector
  { t: 105, x: 750,  y: 650  },  // alongside Pyre-9, the lava world
  { t: 110, x: 1300, y: 1500 }, // swinging south
  { t: 114, x: 1250, y: 2350 }, // inside the Scorch Belt
  { t: 120, x: 2000, y: 1200 }, // back across the middle
  { t: 122, x: 1950, y: 500  },  // at The Back Door wormhole
  { t: 128, x: 2800, y: 900  },  // outbound to the reef
  { t: 131, x: 3150, y: 750  },  // inside Cinder Reef
  { t: 136, x: 3400, y: 2350 }, // down to Varnish jungle
  { t: 139.9, x: 3400, y: 2350 }, // hold — then the warp snaps home
  { t: 140, x: 2000, y: 1780 }, // warped back, off Kestrel's Rest
  { t: 146, x: 2050, y: 1620 }, // closing on the station
  { t: 150, x: 2000, y: 1600 }, // docked, Ember cargo sold, survey done
];

// Moments the autopilot scans, and what each scan reveals.
const SCANS = [
  { t: 12, site: "thessa-3" },
  { t: 19.5, site: null },        // a wide sweep mid-sector (the scan shot)
  { t: 31, site: "aurum-veil" },  // the crystal reef, found as it is mined
  { t: 42, site: "vermilion" },
  { t: 46, site: "gilded-wreck" }, // the wreck, found on the way out
  { t: 54, site: "long-night" },
  { t: 93, site: "ember-gate" },   // Ember Veil's station, after the warp
  { t: 105, site: "pyre-9" },      // the lava world
  { t: 114, site: "scorch-belt" }, // the baked asteroid field
  { t: 122, site: "back-door" },   // the wormhole mouth
  { t: 131, site: "cinder-reef" }, // red crystal, still warm
  { t: 136, site: "varnish" },     // the steam jungle
];

// Harvest windows: [start, end, site, resource, sale 1 = Kestrel, 2 = Ember].
const HARVESTS = [
  { from: 13, to: 17, site: "thessa-3", resource: "ice", sale: 1 },
  { from: 30, to: 35, site: "aurum-veil", resource: "crystal", sale: 1 },
  { from: 58, to: 63, site: "long-night", resource: "relic", sale: 1 },
  { from: 105, to: 110, site: "pyre-9", resource: "sulfur", sale: 2 },
  { from: 130, to: 135, site: "cinder-reef", resource: "crystal", sale: 2 },
  { from: 136, to: 139, site: "varnish", resource: "spores", sale: 2 },
];

// Log lines the autopilot writes, in order, at fixed times.
const LOG_LINES = [
  { t: 0.5, text: "Survey started. Three sectors, twenty-nine sites on the chart.", kind: "" },
  { t: 2,   text: "Kestrel's Rest behind us. Fuel full, hold empty, charts blank.", kind: "" },
  { t: 12,  text: "Surveyed Thessa-3: deep ice shelves, pure enough to drink.", kind: "find" },
  { t: 12.5, text: "MISSION COMPLETE: First Light — +60 credits.", kind: "find" },
  { t: 16,  text: "Harvested 28t Water Ice from Thessa-3.", kind: "" },
  { t: 20,  text: "Scan sweep clean — three more signatures ahead.", kind: "" },
  { t: 31,  text: "Aurum Veil: crystal reefs glow teal in the dark. Jackpot.", kind: "find" },
  { t: 33,  text: "Harvested 22kg Star Crystal from Aurum Veil.", kind: "" },
  { t: 35,  text: "MISSION COMPLETE: Crystal Rush — +200 credits.", kind: "find" },
  { t: 42,  text: "Surveyed Vermilion Reach: iron dunes to every horizon.", kind: "find" },
  { t: 46,  text: "Surveyed The Gilded Wreck: a freighter's ribs, still glittering.", kind: "find" },
  { t: 50,  text: "Outer sites pay more — the Long Night is worth the fuel.", kind: "" },
  { t: 54,  text: "Surveyed The Long Night: a derelict, cold, silent, full of relics.", kind: "find" },
  { t: 55,  text: "Answered the Silent Choir's signal — it asked our name, and paid for the answer.", kind: "find" },
  { t: 55.5, text: "MISSION COMPLETE: First Contact — +300 credits.", kind: "find" },
  { t: 60,  text: "Market demand shifts: Star Crystal pays ×1.5 at Kestrel's Rest.", kind: "" },
  { t: 61,  text: "Comet shower crossing the sector — volatiles rich tonight.", kind: "" },
  { t: 62,  text: "Harvested 16kg Old Relics from The Long Night.", kind: "" },
  { t: 63,  text: "MISSION COMPLETE: The Long Night — +350 credits.", kind: "find" },
  { t: 84,  text: "Sold 28t Water Ice, 22kg Star Crystal, 16kg Old Relics for 1534 credits (demand ×1.5 on Star Crystal).", kind: "" },
  { t: 85,  text: "MISSION COMPLETE: Ice Run — +120 credits.", kind: "find" },
  { t: 88,  text: "Docked at Kestrel's Rest. Hold empty, bank full, chart 5 of 29.", kind: "" },
  { t: 92,  text: "WARPED to Ember Veil (−30 fuel). Ember Gate pays ×1.2 on Sulfur.", kind: "find" },
  { t: 92.5, text: "MISSION COMPLETE: Warp Runner — +250 credits.", kind: "find" },
  { t: 96,  text: "UPGRADE INSTALLED: Long-Range Scanner (+300 scan range) — 250 credits.", kind: "find" },
  { t: 105, text: "Surveyed Pyre-9: lava lakes breathe sulfur into the red sky.", kind: "find" },
  { t: 109, text: "Harvested 30t Sulfur from Pyre-9.", kind: "" },
  { t: 114, text: "Surveyed Scorch Belt: baked rubble, rich in forged metal.", kind: "find" },
  { t: 118, text: "The Back Door hums — a wormhole mouth, charted and sold for +120 credits.", kind: "find" },
  { t: 122, text: "Surveyed The Back Door: a wormhole, humming like a struck bell.", kind: "find" },
  { t: 131, text: "Surveyed Cinder Reef: red crystal, still warm from the vent.", kind: "find" },
  { t: 134, text: "Harvested 24kg Star Crystal from Cinder Reef.", kind: "" },
  { t: 136, text: "Surveyed Varnish: steam-jungle, glowing with spores.", kind: "find" },
  { t: 136.5, text: "MISSION COMPLETE: Ember Chart — +300 credits.", kind: "find" },
  { t: 139, text: "Harvested 21kg Glow Spores from Varnish.", kind: "" },
  { t: 140, text: "WARPED back to Kestrel-7. Hold full of Ember cargo.", kind: "find" },
  { t: 148, text: "Sold 30t Sulfur, 24kg Star Crystal, 21kg Glow Spores for 1449 credits (sector ×1.2 on Star Crystal).", kind: "" },
  { t: 150, text: "Docked at Kestrel's Rest. Hold empty, bank 4433 credits, chart 11 of 29.", kind: "" },
];

function smooth(a, b, f) {
  const s = f * f * (3 - 2 * f);
  return a + (b - a) * s;
}

function routeAt(t) {
  if (t <= ROUTE[0].t) return { x: ROUTE[0].x, y: ROUTE[0].y, angle: -Math.PI / 2 };
  for (let i = 1; i < ROUTE.length; i++) {
    if (t <= ROUTE[i].t) {
      const a = ROUTE[i - 1];
      const b = ROUTE[i];
      const f = (t - a.t) / (b.t - a.t);
      const x = smooth(a.x, b.x, f);
      const y = smooth(a.y, b.y, f);
      const angle = Math.atan2(b.y - a.y, b.x - a.x);
      return { x, y, angle };
    }
  }
  const last = ROUTE[ROUTE.length - 1];
  const prev = ROUTE[ROUTE.length - 2];
  return { x: last.x, y: last.y, angle: Math.atan2(last.y - prev.y, last.x - prev.x) };
}

export function createDemo() {
  return { logIndex: 0, appliedScans: new Set() };
}

// Drive the whole game state from the clock. Called once per frame in
// demo mode with the demo time in seconds; fully deterministic.
export function applyDemo(demo, game, t, addLog) {
  const ship = game.ship;

  // Sector switching on the warp clock: Ember Veil from t=92, back
  // home at t=140. Swapping the map, palette and hazards with it.
  const wantSector = t >= 140 || t < 92 ? "kestrel-7" : "ember-veil";
  if (game.sectorId !== wantSector) {
    const sector = sectorById(wantSector);
    game.sector = sector;
    game.sectorId = sector.id;
    game.sectorsVisited.add(sector.id);
    game.sites = sector.sites.map((s) => ({ ...s, remaining: s.yield || 0, depleted: false }));
    game.hazards = sector.hazards;
    game.backdrop = buildBackdrop(sector);
    game.trail = [];
  }
  if (t >= 55) game.anomaliesAnswered = 1;
  // Sectors visited is a fact of the clock too: a screenshot taken
  // at t=150 must show the warp already flown, not a fresh start.
  if (t >= 92) game.sectorsVisited.add("ember-veil");

  const pos = routeAt(t);
  const prevX = ship.x;
  const prevY = ship.y;
  ship.x = pos.x;
  ship.y = pos.y;
  ship.vx = (pos.x - prevX) * 60;
  ship.vy = (pos.y - prevY) * 60;
  ship.angle = pos.angle;
  ship.thrusting = t > 0.5 && t < 150;
  // Fuel drains on the long legs, but a docked ship refuels: at
  // Ember Gate the tanks climb again instead of sitting at 28 while
  // the shop is open, and the run ends with full tanks at home.
  ship.fuel = t >= 146 ? 100
    : t >= 93 && t < 98 ? 70 + (t - 93) * 6
    : Math.max(28, 100 - t * 1.1);
  ship.hull = 100;
  // The scanner bought at Ember Gate at t=96 stays bought.
  if (t >= 96) {
    ship.scanRange = 920;
    ship.upgrades = new Set(["scanner"]);
  } else {
    ship.scanRange = 620;
    ship.upgrades = new Set();
  }

  // Scans: mark sites surveyed and flash the ring for 1.1 s after each.
  ship.scanPulse = 0;
  for (const scan of SCANS) {
    if (t >= scan.t && t < scan.t + 1.1) {
      ship.scanPulse = scan.t + 1.1 - t;
      ship.scanPulseMax = 1.1;
    }
    if (t >= scan.t && scan.site && !demo.appliedScans.has(scan.t)) {
      demo.appliedScans.add(scan.t);
      game.surveyed.add(scan.site);
      const site = game.sites.find((s) => s.id === scan.site);
      if (site) site.remaining = site.yield;
    }
  }

  // Harvest windows: beam on, cargo grows at the real harvest rate.
  // Sale 1 empties the hold at Kestrel's Rest at t=84; sale 2
  // empties the Ember haul at t=148. Cargo shown is only the
  // unsold haul of the current leg.
  ship.harvesting = null;
  ship.harvestBeam = 0;
  ship.cargo = {};
  ship.cargoUsed = 0;
  game.harvested = {};
  game.delivered = {};
  for (const h of HARVESTS) {
    const got = Math.max(0, Math.min(h.to, t) - h.from) * 7;
    if (got > 0) {
      const site = game.sites.find((s) => s.id === h.site);
      const cap = site ? site.yield : got;
      const amount = Math.min(got, cap);
      game.harvested[h.resource] = (game.harvested[h.resource] || 0) + amount;
      const unsold = (h.sale === 1 && t < 84) || (h.sale === 2 && t >= 84 && t < 148);
      if (unsold) {
        ship.cargo[h.resource] = (ship.cargo[h.resource] || 0) + amount;
        ship.cargoUsed += amount;
      }
    }
    if (t >= h.from && t < h.to) {
      ship.harvesting = h.site;
      ship.harvestBeam = 0.12;
      const site = game.sites.find((s) => s.id === h.site);
      if (site) {
        site.remaining = Math.max(0, site.yield - (t - h.from) * 7);
        if (site.remaining <= 0) site.depleted = true;
      }
    }
  }
  if (t >= 84) {
    game.delivered.ice = 28;
    game.delivered.crystal = 22;
    game.delivered.relic = 16;
  }
  if (t >= 148) {
    game.delivered.sulfur = 30;
    game.delivered.crystal = 46;
    game.delivered.spores = 21;
  }
  // Credits: mission payouts on their clock, the scanner purchase,
  // then the two sales.
  // Sale 1: 28t ice ×6 + 22kg crystal ×22 ×1.5 demand + 16kg relics
  // ×40 = 168 + 726 + 640 = 1534. Sale 2: 30t sulfur ×9 + 24kg
  // crystal ×22 ×1.2 sector + 21kg spores ×26 = 270 + 633.6 + 546
  // = 1449. Missions add 60 + 200 + 350 + 120 + 300 + 250 + 300.
  ship.credits = 0;
  if (t >= 12.5) ship.credits += 60;
  if (t >= 35) ship.credits += 200;
  if (t >= 55) ship.credits += 300;
  if (t >= 63) ship.credits += 350;
  if (t >= 84) ship.credits += 1534;
  if (t >= 85) ship.credits += 120;
  if (t >= 92.5) ship.credits += 250;
  if (t >= 96) ship.credits -= 250;
  if (t >= 118) ship.credits += 120;
  if (t >= 136.5) ship.credits += 300;
  if (t >= 148) ship.credits += 1449;

  // Log lines appear on schedule, in order.
  while (demo.logIndex < LOG_LINES.length && LOG_LINES[demo.logIndex].t <= t) {
    const line = LOG_LINES[demo.logIndex];
    demo.logIndex++;
    addLog(game, line.text, line.kind);
  }

  // Docked look at the derelict in the final seconds, at Ember Gate
  // while the scanner is bought, then at the station for the sale.
  const night = SITES.find((s) => s.id === "long-night");
  const station = SITES.find((s) => s.id === "kestrel-rest");
  const emberGate = sectorById("ember-veil").sites.find((s) => s.id === "ember-gate");
  const nearNight = night && Math.hypot(ship.x - night.x, ship.y - night.y) < 260;
  const nearStation = station && Math.hypot(ship.x - station.x, ship.y - station.y) < 260;
  const nearEmberGate = emberGate && game.sectorId === "ember-veil" &&
    Math.hypot(ship.x - emberGate.x, ship.y - emberGate.y) < 260;
  ship.docked = (t >= 62 && nearNight) || (t >= 93 && t < 98 && nearEmberGate) || (t >= 146 && nearStation);
}

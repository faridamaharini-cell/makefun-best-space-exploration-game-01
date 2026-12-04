// demo.js — a scripted autopilot for deterministic screenshots.
// ?demo=survey&t=<seconds> flies the SS Kestrel along a fixed route,
// scans, harvests and logs on a fixed clock, so every screenshot is a
// real render of the game's own code at a known moment. Demo never runs
// during normal play: main.js only calls it when the URL asks for it.
import { SITES } from "./sector.js";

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
  { t: 50, x: 3500, y: 1150 },  // outbound to the derelict
  { t: 56, x: 3600, y: 1450 },  // arriving at The Long Night
  { t: 64, x: 3650, y: 1520 },  // docked at the derelict
];

// Moments the autopilot scans, and what each scan reveals.
const SCANS = [
  { t: 12, site: "thessa-3" },
  { t: 19.5, site: null },        // a wide sweep mid-sector (the scan shot)
  { t: 31, site: "aurum-veil" },  // the crystal reef, found as it is mined
  { t: 42, site: "vermilion" },
  { t: 54, site: "long-night" },
];

// Harvest windows: [start, end, site, resource].
const HARVESTS = [
  { from: 13, to: 17, site: "thessa-3", resource: "ice" },
  { from: 30, to: 35, site: "aurum-veil", resource: "crystal" },
  { from: 58, to: 63, site: "long-night", resource: "relic" },
];

// Log lines the autopilot writes, in order, at fixed times.
const LOG_LINES = [
  { t: 0.5, text: "Survey started. Sector Kestrel-7, nine sites on the chart.", kind: "" },
  { t: 2,   text: "Kestrel's Rest behind us. Fuel full, hold empty, charts blank.", kind: "" },
  { t: 12,  text: "Surveyed Thessa-3: deep ice shelves, pure enough to drink.", kind: "find" },
  { t: 16,  text: "Harvested 20t Water Ice from Thessa-3.", kind: "" },
  { t: 20,  text: "Scan sweep clean — three more signatures ahead.", kind: "" },
  { t: 31,  text: "Aurum Veil: crystal reefs glow teal in the dark. Jackpot.", kind: "find" },
  { t: 33,  text: "Harvested 22kg Star Crystal from Aurum Veil.", kind: "" },
  { t: 42,  text: "Surveyed Vermilion Reach: iron dunes to every horizon.", kind: "find" },
  { t: 50,  text: "Outer sites pay more — the Long Night is worth the fuel.", kind: "" },
  { t: 54,  text: "Surveyed The Long Night: a derelict, cold, silent, full of relics.", kind: "find" },
  { t: 60,  text: "Harvested 12kg Old Relics from The Long Night.", kind: "" },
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
  const pos = routeAt(t);
  const prevX = ship.x;
  const prevY = ship.y;
  ship.x = pos.x;
  ship.y = pos.y;
  ship.vx = (pos.x - prevX) * 60;
  ship.vy = (pos.y - prevY) * 60;
  ship.angle = pos.angle;
  ship.thrusting = t > 0.5 && t < 63;
  ship.fuel = Math.max(28, 100 - t * 1.1);
  ship.hull = 100;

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
  ship.harvesting = null;
  ship.harvestBeam = 0;
  ship.cargo = {};
  ship.cargoUsed = 0;
  for (const h of HARVESTS) {
    const got = Math.max(0, Math.min(h.to, t) - h.from) * 7;
    if (got > 0) {
      const site = game.sites.find((s) => s.id === h.site);
      const cap = site ? site.yield : got;
      const amount = Math.min(got, cap);
      ship.cargo[h.resource] = amount;
      ship.cargoUsed += amount;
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
  ship.credits = 0;

  // Log lines appear on schedule, in order.
  while (demo.logIndex < LOG_LINES.length && LOG_LINES[demo.logIndex].t <= t) {
    const line = LOG_LINES[demo.logIndex];
    demo.logIndex++;
    addLog(game, line.text, line.kind);
  }

  // Docked look at the derelict in the final seconds.
  const night = SITES.find((s) => s.id === "long-night");
  ship.docked = t >= 62 && night && Math.hypot(ship.x - night.x, ship.y - night.y) < 260;
}

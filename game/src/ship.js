// ship.js — the SS Kestrel: what it carries, what it burns, what it
// finds. Fuel, hull, cargo and credits, plus the scan / harvest / sell
// actions the pilot triggers.
import { RESOURCES, SITES } from "./sector.js";

export const SCAN_RANGE = 620;
export const SCAN_COOLDOWN = 2.5;
export const HARVEST_RANGE = 260;
export const CARGO_MAX = 100;
export const FUEL_MAX = 100;
export const HULL_MAX = 100;

// The upgrade shop at any station: spend credits, keep the effect for
// the whole run. Each upgrade is bought once.
export const UPGRADES = [
  { id: "tank",    title: "Big Fuel Tank",   detail: "+50 max fuel",        cost: 300, apply: (s) => { s.fuelMax += 50; s.fuel = s.fuelMax; } },
  { id: "hold",    title: "Deep Cargo Hold", detail: "+60 cargo space",     cost: 350, apply: (s) => { s.cargoMax += 60; } },
  { id: "engine",  title: "Ion Engine Mk II", detail: "+30% thrust & speed", cost: 450, apply: (s) => { s.engineMult = 1.3; } },
  { id: "scanner", title: "Long-Range Scanner", detail: "+300 scan range", cost: 250, apply: (s) => { s.scanRange += 300; } },
];

export function buyUpgrade(ship, id) {
  const up = UPGRADES.find((u) => u.id === id);
  if (!up || ship.upgrades.has(id)) return null;
  if (ship.credits < up.cost) return null;
  ship.credits -= up.cost;
  ship.upgrades.add(id);
  up.apply(ship);
  return up;
}

export function createShip() {
  return {
    x: 2000, y: 1780,          // parked just off Kestrel's Rest
    vx: 0, vy: 0,
    angle: -Math.PI / 2,       // nose up
    thrusting: false,
    fuel: FUEL_MAX,
    fuelMax: FUEL_MAX,
    cargoMax: CARGO_MAX,
    scanRange: SCAN_RANGE,
    engineMult: 1,
    upgrades: new Set(),
    hull: HULL_MAX,
    cargo: {},                 // resource id -> amount
    cargoUsed: 0,
    credits: 0,
    scanCooldown: 0,
    scanPulse: 0,              // seconds left of the visible ring
    scanPulseMax: 0,
    harvesting: null,          // site id being mined, or null
    harvestBeam: 0,            // seconds left of the visible beam
    docked: false,
  };
}

export function cargoAmount(ship, resource) {
  return ship.cargo[resource] || 0;
}

export function cargoValue(ship) {
  let total = 0;
  for (const [res, amount] of Object.entries(ship.cargo)) {
    total += amount * RESOURCES[res].value;
  }
  return total;
}

// True when the ship is close enough to a site to work on it.
// `sites` defaults to the home sector; pass the current sector's.
export function nearestSite(ship, maxDist, sites) {
  const list = sites || SITES;
  let best = null;
  let bestD = maxDist;
  for (const site of list) {
    const dx = site.x - ship.x;
    const dy = site.y - ship.y;
    const d = Math.hypot(dx, dy) - site.radius;
    if (d < bestD) { bestD = d; best = site; }
  }
  return best;
}

// Scan: reveal every unscanned site inside the ring and log what it is.
// Returns the list of sites this scan newly revealed.
export function fireScan(ship, surveyed, sites) {
  if (ship.scanCooldown > 0) return [];
  ship.scanCooldown = SCAN_COOLDOWN;
  ship.scanPulse = 1.1;
  ship.scanPulseMax = 1.1;
  const list = sites || SITES;
  const range = ship.scanRange || SCAN_RANGE;
  const found = [];
  for (const site of list) {
    const d = Math.hypot(site.x - ship.x, site.y - ship.y);
    if (d <= range + site.radius && !surveyed.has(site.id)) {
      surveyed.add(site.id);
      found.push(site);
    }
  }
  return found;
}

// Harvest: hold-to-mine. Each second near a resource site pulls ore in
// until the site is dry or the hold is full. Returns what was taken.
export function harvestTick(ship, site, dt) {
  if (!site || !site.resource) return null;
  if (site.depleted) return null;
  const rate = 7; // units per second
  const room = (ship.cargoMax || CARGO_MAX) - ship.cargoUsed;
  if (room <= 0) return { amount: 0, full: true };
  const take = Math.min(rate * dt, site.remaining, room);
  if (take <= 0) return null;
  site.remaining -= take;
  if (site.remaining <= 0) site.depleted = true;
  ship.cargo[site.resource] = (ship.cargo[site.resource] || 0) + take;
  ship.cargoUsed += take;
  ship.harvestBeam = 0.12;
  return { amount: take, full: false, depleted: site.depleted };
}

// Sell everything in the hold at Kestrel's Rest.
export function sellCargo(ship) {
  const value = cargoValue(ship);
  if (value <= 0) return 0;
  ship.credits += value;
  ship.cargo = {};
  ship.cargoUsed = 0;
  return value;
}

export function refuelTick(ship, dt, fast) {
  const rate = fast ? 26 : 8;
  const before = ship.fuel;
  ship.fuel = Math.min(ship.fuelMax || FUEL_MAX, ship.fuel + rate * dt);
  return ship.fuel - before;
}

export function repairTick(ship, dt) {
  const before = ship.hull;
  ship.hull = Math.min(HULL_MAX, ship.hull + 6 * dt);
  return ship.hull - before;
}

export function burnFuel(ship, dt) {
  ship.fuel = Math.max(0, ship.fuel - 3.2 * dt);
}

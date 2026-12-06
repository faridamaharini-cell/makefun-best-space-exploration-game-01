// events.js — the sector is alive: a rotating market demand at the
// station and comet showers that cross the sky on a fixed clock. Both
// run off elapsed time alone, so live play and the demo autopilot agree
// about what is happening and when.
import { RESOURCES } from "./sector.js";

// The station's buyers rotate their want every 60 s; the wanted
// resource sells for 1.5x. The order is fixed so a run can plan
// around it: ice first, then crystal, then relics.
const DEMAND_ORDER = ["ice", "crystal", "relic", "metal", "gas", "spores", "ore", "echo"];

export const DEMAND_MULT = 1.5;
export const DEMAND_PERIOD = 60;

export function demandFor(elapsed) {
  const idx = Math.floor(elapsed / DEMAND_PERIOD) % DEMAND_ORDER.length;
  return DEMAND_ORDER[idx];
}

export function demandName(elapsed) {
  return RESOURCES[demandFor(elapsed)].name;
}

// What the hold is worth at the station right now, with the demand
// bonus applied to the wanted resource and the sector's own buyer
// paying extra for its local resource. Returns the credit value and
// the per-resource amounts sold, for the log line.
export function saleValue(ship, demandRes, sector) {
  let total = 0;
  const sold = {};
  for (const [res, amount] of Object.entries(ship.cargo)) {
    if (amount <= 0) continue;
    let mult = res === demandRes ? DEMAND_MULT : 1;
    if (sector && res === sector.bonus) mult *= sector.bonusMult;
    total += amount * RESOURCES[res].value * mult;
    sold[res] = amount;
  }
  return { total, sold };
}

// The best price on the chart right now: which resource, where, and
// at what multiple — so the log can hint the next profitable run.
export function bestPriceHint(demandRes, sector) {
  const lines = [];
  if (sector) lines.push(`${sector.name} pays ×${sector.bonusMult} on ${RESOURCES[sector.bonus].name}`);
  lines.push(`${RESOURCES[demandRes].name} pays ×${DEMAND_MULT} everywhere`);
  return lines.join(" · ");
}

// Comet showers: one crosses the sector every 60 s and lasts 8 s.
// Returns the comet's position and progress, or null between showers.
// The path sweeps from the top-right toward the derelict's corner, so
// it crosses the busiest part of the sector.
export const COMET_PERIOD = 60;
export const COMET_LENGTH = 8;

export function cometAt(elapsed) {
  const cycle = elapsed % COMET_PERIOD;
  if (cycle > COMET_LENGTH) return null;
  const f = cycle / COMET_LENGTH;
  return { x: 4000 - f * 1600, y: 800 + f * 1600, f };
}

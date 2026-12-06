// main.js — the game loop. Wires sector, ship, physics, render, HUD,
// input, audio and the demo autopilot into one running game: thrust
// between sites, scan to reveal them, harvest what they hold, sell at
// Kestrel's Rest, and finish the survey at The Long Night.
import { buildBackdrop, FLARE_LENGTH, FLARE_PERIOD, HAZARDS, RESOURCES, SECTORS, sectorById, SITES, TOTAL_SITES, WARP_COST } from "./sector.js";
import { buyUpgrade, createShip, fireScan, harvestTick, nearestSite, refuelTick, repairTick, sellCargo, burnFuel, SCAN_RANGE, HARVEST_RANGE } from "./ship.js";
import { collideSites, hazardTick, stepShip } from "./physics.js";
import { createCamera, drawWorld, followCamera } from "./render.js";
import { addLog, allObjectivesDone, buildObjectives, hideAnomaly, hideBanner, showAnomaly, showBanner, showToast, updateHud } from "./hud.js";
import { bindInput, createInput } from "./input.js";
import { createAudio, playDamage, playDiscovery, playDock, playHarvest, playScan, playThrust, playWin, toggleMute } from "./audio.js";
import { applyDemo, createDemo } from "./demo.js";
import { missionStates } from "./missions.js";
import { bestPriceHint, cometAt, COMET_PERIOD, demandFor, demandName, DEMAND_MULT, saleValue } from "./events.js";

const view = document.getElementById("view");
const ctx = view.getContext("2d");
const params = new URLSearchParams(location.search);
const DEMO_T = params.has("demo") ? Math.max(0, Number(params.get("t") || 0)) : null;
const DEMO_MODE = params.get("demo") === "survey" && DEMO_T !== null;

function freshSites(sector) {
  return sector.sites.map((s) => ({ ...s, remaining: s.yield || 0, depleted: false }));
}

function newGame() {
  const ship = createShip();
  const sector = SECTORS[0];
  const game = {
    ship,
    sector,
    sectorId: sector.id,
    sectorsVisited: new Set(["kestrel-7"]),
    sites: freshSites(sector),
    hazards: sector.hazards,
    backdrop: buildBackdrop(sector),
    surveyed: new Set(),
    salvaged: new Set(),
    anomaliesAnswered: 0,
    anomalySeen: new Set(),
    log: [],
    elapsed: 0,
    phase: "playing",       // playing | won | lost
    flareActive: false,
    flareTimer: FLARE_PERIOD,
    won: false,
    damageFlash: 0,
    harvested: {},          // resource id -> lifetime units mined
    delivered: {},          // resource id -> lifetime units sold
    missionsDone: new Set(),
    demand: demandFor(0),
    cometCycle: -1,
    demandCycle: -1,
    onBuyUpgrade: doBuyUpgrade,
  };
  return game;
}

// Warp to another sector through the gate: costs fuel, lands the ship
// beside the far station, swaps the whole map, palette and hazards.
export function warpTo(game, sectorId, free) {
  const target = sectorById(sectorId);
  if (!target || target.id === game.sectorId) return false;
  if (!free && game.ship.fuel < WARP_COST) {
    showToast(`Warp needs ${WARP_COST} fuel — refuel at the station first.`);
    return false;
  }
  if (!free) game.ship.fuel -= WARP_COST;
  game.sector = target;
  game.sectorId = target.id;
  game.sectorsVisited.add(target.id);
  game.sites = freshSites(target);
  game.hazards = target.hazards;
  game.backdrop = buildBackdrop(target);
  const station = game.sites.find((s) => s.id === target.stationId);
  game.ship.x = station.x;
  game.ship.y = station.y + 120;
  game.ship.vx = 0;
  game.ship.vy = 0;
  game.ship.angle = -Math.PI / 2;
  game.trail = [];
  playDiscovery(audio);
  addLog(game, `WARPED to ${target.name}. ${target.bonusBlurb}.`, "find");
  showBanner(`SECTOR ${target.name.toUpperCase()}`, `${target.sites.length} new sites on the chart. ${target.bonusBlurb}.`);
  checkMissions();
  updateHud(game);
  return true;
}

function doWarp() {
  if (game.phase !== "playing") return;
  const idx = SECTORS.findIndex((s) => s.id === game.sectorId);
  const next = SECTORS[(idx + 1) % SECTORS.length];
  warpTo(game, next.id, false);
}

function doBuyUpgrade(id) {
  if (game.phase !== "playing") return;
  const up = buyUpgrade(game.ship, id);
  if (!up) {
    showToast("Not enough credits for that upgrade.");
    return;
  }
  playDiscovery(audio);
  addLog(game, `UPGRADE INSTALLED: ${up.title} (${up.detail}) — ${up.cost} credits.`, "find");
  showToast(`UPGRADE: ${up.title} installed!`);
  updateHud(game);
}

// An anomaly answered: the choice's effect is real — fuel, hull,
// credits, cargo or a free warp — and the log says what happened.
function onAnomalyChoice(site, choice) {
  const result = choice.apply(game);
  if (result === "jump") {
    const idx = SECTORS.findIndex((s) => s.id === game.sectorId);
    const next = SECTORS[(idx + 1) % SECTORS.length];
    addLog(game, "The wormhole takes the Kestrel — free warp, no fuel burned.", "find");
    warpTo(game, next.id, true);
    return;
  }
  if (result === "skimmed") {
    const room = (game.ship.cargoMax || 100) - game.ship.cargoUsed;
    const take = Math.min(14, room);
    if (take > 0) {
      game.ship.cargo.echo = (game.ship.cargo.echo || 0) + take;
      game.ship.cargoUsed += take;
      game.harvested.echo = (game.harvested.echo || 0) + take;
    }
    addLog(game, `Skimmed ${take}TB Echo Data from the Maw's rim. −10 fuel.`, "find");
    showToast(`Echo Data skimmed: +${take}TB.`);
  } else {
    addLog(game, result, "find");
    showToast(result);
  }
  checkMissions();
  updateHud(game);
}

let game = newGame();
const cam = createCamera(view);
const input = createInput();
const audio = createAudio();
const demo = createDemo();
let bigMap = false;
let lastHarvestSound = 0;
let lastThrustSound = 0;

buildObjectives();
if (!DEMO_MODE) {
  // In demo mode the autopilot writes these same two lines on its own
  // clock; adding them here would print each one twice.
  addLog(game, "Survey started. Three sectors, twenty-nine sites on the chart.", "");
  addLog(game, "Kestrel's Rest behind us. Fuel full, hold empty, charts blank.", "");
}
updateHud(game);

// Missions pay out the moment they complete: credits, a log line and
// a toast, so finishing one always feels like progress.
function checkMissions() {
  if (game.phase !== "playing") return;
  for (const m of missionStates(game)) {
    if (m.done && !game.missionsDone.has(m.id)) {
      game.missionsDone.add(m.id);
      game.ship.credits += m.reward;
      playDiscovery(audio);
      addLog(game, `MISSION COMPLETE: ${m.title} — +${m.reward} credits.`, "find");
      showToast(`MISSION COMPLETE: ${m.title} +${m.reward} credits!`);
      if (m.id === "long-night") {
        showBanner("THE LONG NIGHT", "Relics secured. The survey company pays well for the dead station's vaults.");
      }
    }
  }
}

function restart() {
  game = newGame();
  demo.logIndex = 0;
  demo.appliedScans.clear();
  hideBanner();
  hideAnomaly();
  addLog(game, "Survey restarted. Three sectors, twenty-nine sites on the chart.", "");
  updateHud(game);
}

function doScan() {
  if (game.phase !== "playing") return;
  const found = fireScan(game.ship, game.surveyed, game.sites);
  if (game.ship.scanCooldown > 0 && found.length === 0 && game.ship.scanPulse <= 0) return;
  playScan(audio);
  if (found.length === 0) {
    showToast("Scan sweep clean — nothing new in range.");
    return;
  }
  playDiscovery(audio);
  for (const site of found) {
    addLog(game, `Surveyed ${site.name}: ${site.blurb}`, "find");
    // An anomaly answers once: a popup with a real choice.
    if (site.kind === "anomaly" && !game.anomalySeen.has(site.id)) {
      game.anomalySeen.add(site.id);
      showAnomaly(site, onAnomalyChoice);
    }
  }
  if (found.some((s) => s.id === "long-night")) {
    showBanner("THE LONG NIGHT", "A derelict station, cold and silent. Its vaults hold Old Relics — the survey's prize.");
  }
  checkMissions();
  checkWin();
}

function doMap() {
  bigMap = !bigMap;
  showToast(bigMap ? "Sector map: the whole of Kestrel-7." : "Map closed.");
}

function doMute() {
  const muted = toggleMute(audio);
  document.getElementById("btnSound").textContent = muted ? "SOUND: OFF [N]" : "SOUND: ON [N]";
  showToast(muted ? "Sound muted." : "Sound on.");
}

bindInput(input, {
  onScan: doScan,
  onWarp: doWarp,
  onMap: doMap,
  onMute: doMute,
  onRestart: restart,
  onHarvestStart: () => {},
  onHarvestEnd: () => {},
});

function checkWin() {
  if (game.phase !== "playing" || game.won) return;
  if (allObjectivesDone(game)) {
    game.phase = "won";
    game.won = true;
    playWin(audio);
    showBanner(
      "SURVEY COMPLETE",
      `All twenty-nine sites logged across three sectors, every contract paid, ${Math.floor(game.ship.credits)} credits earned. The chart is full — press R to fly again.`,
      true,
    );
    addLog(game, "SURVEY COMPLETE. All three sectors charted.", "find");
  }
}

function checkLose() {
  if (game.phase !== "playing") return;
  if (game.ship.hull <= 0) {
    game.phase = "lost";
    showBanner("SHIP LOST", "The SS Kestrel broke apart. The sector keeps its secrets — press R to fly again.", true);
    addLog(game, "Hull failure. The SS Kestrel is lost.", "");
  } else if (game.ship.fuel <= 0 && Math.hypot(game.ship.vx, game.ship.vy) < 5) {
    game.phase = "lost";
    showBanner("OUT OF FUEL", "Adrift in the dark, tanks dry. Press R to fly again.", true);
    addLog(game, "Fuel exhausted. The Kestrel drifts, silent.", "");
  }
}

// One fixed step of the living game (skipped in demo mode).
function step(dt) {
  const ship = game.ship;
  game.elapsed += dt;

  // Solar flare clock.
  game.flareTimer -= dt;
  if (game.flareTimer <= 0) {
    game.flareActive = !game.flareActive;
    game.flareTimer = game.flareActive ? FLARE_LENGTH : FLARE_PERIOD;
    if (game.flareActive) {
      addLog(game, "Solar flare washing the sector — hull taking damage.", "");
      showToast("SOLAR FLARE — seek cover or ride it out.");
    }
  }

  // The station's demand rotates every minute; a comet shower
  // crosses the sector on the same clock. Both get a log line when
  // they change, so the player can plan around them.
  game.demand = demandFor(game.elapsed);
  const demandCycle = Math.floor(game.elapsed / COMET_PERIOD);
  if (game.demandCycle !== demandCycle) {
    game.demandCycle = demandCycle;
    if (game.elapsed > 1) {
      addLog(game, `Market demand shifts: ${demandName(game.elapsed)} pays ×${DEMAND_MULT} at Kestrel's Rest.`, "");
    }
  }
  const comet = cometAt(game.elapsed);
  if (comet && game.cometCycle !== demandCycle) {
    game.cometCycle = demandCycle;
    addLog(game, "Comet shower crossing the sector — volatiles rich tonight.", "");
    showToast("COMET SHOWER — look up.");
  }

  // Steering and thrust.
  const thrust = ship.fuel > 0 ? input.thrust : 0;
  stepShip(ship, { thrust, turn: input.turn }, dt);
  if (ship.thrusting) {
    burnFuel(ship, dt);
    if (game.elapsed - lastThrustSound > 0.45) {
      lastThrustSound = game.elapsed;
      playThrust(audio);
    }
  }
  collideSites(ship, game.sites);
  if (ship.scanCooldown > 0) ship.scanCooldown -= dt;
  if (ship.scanPulse > 0) ship.scanPulse -= dt;
  if (ship.harvestBeam > 0) ship.harvestBeam -= dt;

  // Docked at the sector's station: refuel, repair, sell — and the
  // upgrade shop opens. Each station's buyers pay extra for one
  // resource, so where you sell is a decision too.
  const station = game.sites.find((s) => s.id === game.sector.stationId);
  const nearStation = Math.hypot(ship.x - station.x, ship.y - station.y) < station.radius + 60;
  const wasDocked = ship.docked;
  ship.docked = nearStation;
  if (nearStation) {
    const gained = refuelTick(ship, dt, true);
    repairTick(ship, dt);
    if (!wasDocked) {
      playDock(audio);
      addLog(game, `Docked at ${station.name}. Refuelling, repairing. ${bestPriceHint(game.demand, game.sector)}.`, "");
    }
    if (ship.cargoUsed > 0.5) {
      const { total, sold } = saleValue(ship, game.demand, game.sector);
      if (total > 0) {
        for (const [res, amount] of Object.entries(sold)) {
          game.delivered[res] = (game.delivered[res] || 0) + amount;
        }
        ship.credits += total;
        ship.cargo = {};
        ship.cargoUsed = 0;
        const parts = Object.entries(sold).map(([res, amount]) =>
          `${Math.floor(amount)} ${RESOURCES[res].name}`);
        const demandNote = sold[game.demand] ? ` (demand ×${DEMAND_MULT} on ${demandName(game.elapsed)})` : "";
        const bonusNote = sold[game.sector.bonus] ? ` (sector ×${game.sector.bonusMult} on ${RESOURCES[game.sector.bonus].name})` : "";
        addLog(game, `Sold ${parts.join(", ")} for ${Math.floor(total)} credits${demandNote}${bonusNote}.`, "");
        showToast(`Sold cargo: +${Math.floor(total)} credits.`);
      }
    }
  }

  // Harvest: hold E (or the button) near a resource site.
  const site = nearestSite(ship, HARVEST_RANGE, game.sites);
  if (input.harvestHeld && site && site.resource && !site.depleted) {
    ship.harvesting = site.id;
    const took = harvestTick(ship, site, dt);
    if (took && took.amount > 0) {
      game.harvested[site.resource] = (game.harvested[site.resource] || 0) + took.amount;
      // Salvaging a derelict counts toward the Salvager contract.
      if (site.kind === "derelict station") game.salvaged.add(site.id);
    }
    if (took && took.amount > 0 && game.elapsed - lastHarvestSound > 0.5) {
      lastHarvestSound = game.elapsed;
      playHarvest(audio);
    }
    if (took && took.depleted) {
      addLog(game, `${site.name} is depleted — nothing left to take.`, "");
      showToast(`${site.name} depleted.`);
    }
    if (took && took.full) showToast("Cargo hold full — sell at Kestrel's Rest.");
  } else {
    ship.harvesting = null;
  }

  // Hazards grind the hull; a flare burns it everywhere.
  const hurt = hazardTick(ship, dt, game.flareActive, game.hazards);
  if (hurt && game.damageFlash <= 0) {
    playDamage(audio);
    game.damageFlash = 0.6;
    showToast(`Hull damage — ${hurt.label}!`);
  }
  if (game.damageFlash > 0) game.damageFlash -= dt;

  // The Long Night pays out when the pilot reaches it with relics in mind.
  // (Only in Kestrel-7 — other sectors have their own derelicts.)
  const night = game.sites.find((s) => s.id === "long-night");
  if (night && !game.surveyed.has("long-night") && Math.hypot(ship.x - night.x, ship.y - night.y) < SCAN_RANGE) {
    game.surveyed.add("long-night");
    playDiscovery(audio);
    addLog(game, `Surveyed ${night.name}: ${night.blurb}`, "find");
    showBanner("THE LONG NIGHT", "A derelict station, cold and silent. Its vaults hold Old Relics — the survey's prize.");
  }

  checkMissions();
  checkWin();
  checkLose();
  updateHud(game);
}

function frame(now) {
  const dt = Math.min(0.05, (now - frame._last) / 1000 || 0.016);
  frame._last = now;
  if (DEMO_MODE) {
    // Deterministic: the clock is the URL, not the wall.
    game.elapsed = DEMO_T;
    applyDemo(demo, game, DEMO_T, addLog);
    followCamera(cam, game.ship, 1);
    updateHud(game);
  } else if (game.phase === "playing") {
    step(dt);
    followCamera(cam, game.ship, dt);
  }
  drawWorld(ctx, cam, game, now / 1000);
  requestAnimationFrame(frame);
}
frame._last = performance.now();

// Fit the canvas to the window; screenshots use 1280x720.
function fitCanvas() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  if (view.width !== w || view.height !== h) {
    view.width = w;
    view.height = h;
  }
}
window.addEventListener("resize", fitCanvas);
fitCanvas();
requestAnimationFrame(frame);

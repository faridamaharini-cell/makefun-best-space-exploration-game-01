// hud.js — the DOM interface: gauges, cargo manifest, credits, the
// sector clock, the mission tracker, the discovery log and the
// minimap. The canvas draws the world; this file talks to the player.
import { RESOURCES, SITES, TOTAL_SITES, WORLD } from "./sector.js";
import { CARGO_MAX, UPGRADES } from "./ship.js";
import { missionStates, allMissionsDone } from "./missions.js";
import { demandName, DEMAND_MULT } from "./events.js";
import { ANOMALY_TYPES } from "./anomalies.js";

const $ = (id) => document.getElementById(id);

export function buildObjectives() {
  const list = $("objectiveList");
  list.innerHTML = "";
  for (const m of missionStates({ surveyed: new Set(), harvested: {}, delivered: {} })) {
    const li = document.createElement("li");
    li.id = `obj-${m.id}`;
    const title = document.createElement("span");
    title.textContent = m.title;
    const prog = document.createElement("span");
    prog.id = `obj-${m.id}-prog`;
    prog.className = "prog";
    prog.textContent = `0/${m.target} · +${m.reward}cr`;
    li.append(title, document.createTextNode(" "), prog);
    list.appendChild(li);
  }
}

// Refresh every frame: cheap DOM writes, only when the text changed.
export function updateHud(game) {
  const ship = game.ship;
  const fuel = Math.max(0, Math.round(ship.fuel));
  const hull = Math.max(0, Math.round(ship.hull));
  setText("fuelText", String(fuel));
  setText("hullText", String(hull));
  $("fuelBar").style.width = `${Math.min(100, (fuel / (ship.fuelMax || 100)) * 100)}%`;
  $("hullBar").style.width = `${hull}%`;
  $("fuelBar").style.background = fuel < 25
    ? "linear-gradient(90deg,#c92e2e,#ff7a4e)"
    : "linear-gradient(90deg,#e07b39,#f2c14e)";
  setText("cargoText", `${Math.floor(ship.cargoUsed)} / ${ship.cargoMax || CARGO_MAX}`);
  setText("creditText", String(Math.floor(ship.credits)));
  setText("manifestText", cargoSummary(ship));
  setText("demandText", `${demandName(game.elapsed)} ×${DEMAND_MULT}`);
  if (game.sector) {
    setText("sectorText", `${game.sector.name.toUpperCase()} · ${game.sector.bonusBlurb}`);
    setText("titleSector", `SECTOR ${game.sector.name.toUpperCase()} · SURVEY SHIP SS KESTREL`);
  }
  const mins = Math.floor(game.elapsed / 60);
  const secs = Math.floor(game.elapsed % 60);
  setText("clockText", `T+ ${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`);
  setText("surveyText", `SURVEYED ${game.surveyed.size} / ${TOTAL_SITES}`);
  updateObjectives(game);
  updateShop(game);
  drawMinimap(game);
}

function setText(id, value) {
  const el = $(id);
  if (el.textContent !== value) el.textContent = value;
}

function updateObjectives(game) {
  const states = missionStates(game);
  for (const m of states) {
    const li = $(`obj-${m.id}`);
    if (li) li.classList.toggle("done", m.done);
    const prog = $(`obj-${m.id}-prog`);
    if (prog) {
      prog.textContent = m.done
        ? `✓ DONE · +${m.reward}cr`
        : `${m.current}/${m.target} · +${m.reward}cr`;
    }
  }
}

export function objectiveState(game) {
  const out = {};
  for (const m of missionStates(game)) out[m.id] = m.done;
  return out;
}

export { allMissionsDone as allObjectivesDone };

// The discovery log: newest at the bottom, capped at 8 lines so the
// panel never overflows when the frame shrinks.
export function addLog(game, text, kind) {
  game.log.push({ t: game.elapsed, text, kind: kind || "" });
  if (game.log.length > 40) game.log.shift();
  const box = $("logEntries");
  box.innerHTML = "";
  for (const entry of game.log.slice(-8)) {
    const div = document.createElement("div");
    const mins = Math.floor(entry.t / 60);
    const secs = Math.floor(entry.t % 60);
    const stamp = document.createElement("span");
    stamp.className = "t";
    stamp.textContent = `[${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}] `;
    const body = document.createElement("span");
    if (entry.kind) body.className = entry.kind;
    body.textContent = entry.text;
    div.append(stamp, body);
    box.appendChild(div);
  }
}

export function showToast(text, ms) {
  const el = $("toast");
  el.textContent = text;
  el.style.display = "block";
  clearTimeout(showToast._timer);
  showToast._timer = setTimeout(() => { el.style.display = "none"; }, ms || 2600);
}

export function showBanner(title, text, sticky) {
  $("bannerTitle").textContent = title;
  $("bannerText").textContent = text;
  $("banner").style.display = "block";
  if (!sticky) {
    clearTimeout(showBanner._timer);
    showBanner._timer = setTimeout(hideBanner, 4000);
  }
}

export function hideBanner() {
  $("banner").style.display = "none";
}

// The upgrade shop: visible only while docked at a station. Each row
// is a real purchase — credits leave, the ship's numbers change, and
// the row flips to OWNED.
export function updateShop(game) {
  const panel = $("shop");
  if (!panel) return;
  const docked = game.ship.docked;
  panel.style.display = docked ? "block" : "none";
  if (!docked) return;
  const list = $("shopList");
  list.innerHTML = "";
  for (const up of UPGRADES) {
    const owned = game.ship.upgrades.has(up.id);
    const li = document.createElement("li");
    const name = document.createElement("span");
    name.textContent = `${up.title} — ${up.detail}`;
    const btn = document.createElement("button");
    btn.textContent = owned ? "OWNED" : `${up.cost}cr`;
    btn.disabled = owned || game.ship.credits < up.cost;
    btn.addEventListener("click", () => {
      if (game.onBuyUpgrade) game.onBuyUpgrade(up.id);
    });
    li.append(name, document.createTextNode(" "), btn);
    list.appendChild(li);
  }
}

// Anomaly choice popup: two real options, each with a consequence.
// The game pauses its autopilot while the player decides; the choice
// handler is set by main.js.
export function showAnomaly(site, onChoice) {
  const type = ANOMALY_TYPES[site.anomalyType || "alien-signal"] || ANOMALY_TYPES["alien-signal"];
  $("anomalyTitle").textContent = type.title;
  $("anomalyText").textContent = `${site.name}: ${type.text}`;
  const box = $("anomalyChoices");
  box.innerHTML = "";
  for (const choice of type.choices) {
    const btn = document.createElement("button");
    btn.textContent = `${choice.label} — ${choice.detail}`;
    btn.addEventListener("click", () => {
      hideAnomaly();
      onChoice(site, choice);
    });
    box.appendChild(btn);
  }
  $("anomaly").style.display = "block";
}

export function hideAnomaly() {
  const el = $("anomaly");
  if (el) el.style.display = "none";
}

// Minimap: the whole sector at a glance — sites as dots, the ship as a
// gold dart, the camera view as a faint frame.
export function drawMinimap(game) {
  const canvas = $("minimap");
  const ctx = canvas.getContext("2d");
  const w = canvas.width;
  const h = canvas.height;
  const sx = w / WORLD.width;
  const sy = h / WORLD.height;
  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = "rgba(4, 8, 20, 0.9)";
  ctx.fillRect(0, 0, w, h);
  for (const hz of game.hazards) {
    ctx.strokeStyle = "rgba(255,120,90,0.35)";
    ctx.beginPath();
    ctx.arc(hz.x * sx, hz.y * sy, hz.radius * sx, 0, Math.PI * 2);
    ctx.stroke();
  }
  for (const site of game.sites) {
    const surveyed = game.surveyed.has(site.id) || site.known;
    ctx.fillStyle = surveyed ? site.palette[0] : "#5a6d92";
    ctx.beginPath();
    ctx.arc(site.x * sx, site.y * sy, site.kind === "station" ? 4 : 5, 0, Math.PI * 2);
    ctx.fill();
    if (!surveyed) {
      ctx.strokeStyle = "#f2c14e";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(site.x * sx, site.y * sy, 7, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  const ship = game.ship;
  ctx.save();
  ctx.translate(ship.x * sx, ship.y * sy);
  ctx.rotate(ship.angle + Math.PI / 2);
  ctx.fillStyle = "#f2c14e";
  ctx.beginPath();
  ctx.moveTo(0, -6);
  ctx.lineTo(4, 5);
  ctx.lineTo(-4, 5);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

export function cargoSummary(ship) {
  const parts = [];
  for (const [res, amount] of Object.entries(ship.cargo)) {
    if (amount > 0.5) parts.push(`${Math.floor(amount)} ${RESOURCES[res].short || RESOURCES[res].name}`);
  }
  return parts.length ? parts.join(" · ") : "hold empty";
}

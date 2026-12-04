// hud.js — the DOM interface: gauges, cargo manifest, credits, the
// sector clock, the objectives tracker, the discovery log and the
// minimap. The canvas draws the world; this file talks to the player.
import { RESOURCES, SITES, WORLD } from "./sector.js";
import { CARGO_MAX } from "./ship.js";

const $ = (id) => document.getElementById(id);

const OBJECTIVES = [
  { id: "scan3", text: "Scan 3 sites" },
  { id: "scan9", text: "Survey the whole sector (9 sites)" },
  { id: "cargo50", text: "Hold 50 units of cargo" },
  { id: "credits300", text: "Earn 300 credits" },
  { id: "relic", text: "Reach The Long Night for its relics" },
];

export function buildObjectives() {
  const list = $("objectiveList");
  list.innerHTML = "";
  for (const o of OBJECTIVES) {
    const li = document.createElement("li");
    li.id = `obj-${o.id}`;
    li.textContent = o.text;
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
  $("fuelBar").style.width = `${fuel}%`;
  $("hullBar").style.width = `${hull}%`;
  $("fuelBar").style.background = fuel < 25
    ? "linear-gradient(90deg,#c92e2e,#ff7a4e)"
    : "linear-gradient(90deg,#e07b39,#f2c14e)";
  setText("cargoText", `${Math.floor(ship.cargoUsed)} / ${CARGO_MAX}`);
  setText("creditText", String(Math.floor(ship.credits)));
  const mins = Math.floor(game.elapsed / 60);
  const secs = Math.floor(game.elapsed % 60);
  setText("clockText", `T+ ${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`);
  setText("surveyText", `SURVEYED ${game.surveyed.size} / ${SITES.length}`);
  updateObjectives(game);
  drawMinimap(game);
}

function setText(id, value) {
  const el = $(id);
  if (el.textContent !== value) el.textContent = value;
}

function updateObjectives(game) {
  const done = objectiveState(game);
  for (const o of OBJECTIVES) {
    const li = $(`obj-${o.id}`);
    if (li) li.classList.toggle("done", !!done[o.id]);
  }
}

export function objectiveState(game) {
  const ship = game.ship;
  return {
    scan3: game.surveyed.size >= 3,
    scan9: game.surveyed.size >= SITES.length,
    cargo50: ship.cargoUsed >= 50,
    credits300: ship.credits >= 300,
    relic: (ship.cargo.relic || 0) > 0,
  };
}

export function allObjectivesDone(game) {
  return Object.values(objectiveState(game)).every(Boolean);
}

// The discovery log: newest at the bottom, capped at 7 lines so the
// panel never overflows when the frame shrinks.
export function addLog(game, text, kind) {
  game.log.push({ t: game.elapsed, text, kind: kind || "" });
  if (game.log.length > 40) game.log.shift();
  const box = $("logEntries");
  box.innerHTML = "";
  for (const entry of game.log.slice(-7)) {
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
    const surveyed = game.surveyed.has(site.id);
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
    if (amount > 0.5) parts.push(`${Math.floor(amount)} ${RESOURCES[res].name}`);
  }
  return parts.length ? parts.join(" · ") : "hold empty";
}

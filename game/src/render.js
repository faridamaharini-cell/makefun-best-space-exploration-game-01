// render.js — everything the eye sees: parallax starfield, nebulae,
// planets that read as places, the dart-shaped SS Kestrel, scan rings
// and harvest beams. Draws the world; the HUD is DOM (see hud.js).
import { RESOURCES, WORLD } from "./sector.js";

const TAU = Math.PI * 2;

export function createCamera(view) {
  return { x: 2000, y: 1600, zoom: 1, view };
}

// Ease the camera toward the ship so the frame glides, never snaps.
export function followCamera(cam, ship, dt) {
  const k = 1 - Math.exp(-3.2 * dt);
  cam.x += (ship.x - cam.x) * k;
  cam.y += (ship.y - cam.y) * k;
  const w = cam.view.width;
  const h = cam.view.height;
  cam.x = Math.max(w / 2 - 200, Math.min(WORLD.width - w / 2 + 200, cam.x));
  cam.y = Math.max(h / 2 - 200, Math.min(WORLD.height - h / 2 + 200, cam.y));
}

function toScreen(cam, x, y) {
  return { x: x - cam.x + cam.view.width / 2, y: y - cam.y + cam.view.height / 2 };
}

export function drawWorld(ctx, cam, game, time) {
  const { view } = cam;
  const w = view.width;
  const h = view.height;
  ctx.clearRect(0, 0, w, h);

  // Deep indigo space.
  const bg = ctx.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, "#050818");
  bg.addColorStop(0.55, "#070b26");
  bg.addColorStop(1, "#0a0d2b");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  drawNebulae(ctx, cam, game.backdrop);
  drawStars(ctx, cam, game.backdrop, time);
  drawHazards(ctx, cam, game);
  for (const site of game.sites) drawSite(ctx, cam, site, game, time);
  drawShip(ctx, cam, game.ship, time);
  drawScanRing(ctx, cam, game.ship);
  drawHarvestBeam(ctx, cam, game);
  if (game.flareActive) drawFlare(ctx, w, h, time);
}

function drawNebulae(ctx, cam, backdrop) {
  for (const n of backdrop.nebulae) {
    const p = toScreen(cam, n.x, n.y);
    if (p.x < -n.r || p.x > cam.view.width + n.r || p.y < -n.r || p.y > cam.view.height + n.r) continue;
    const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, n.r);
    g.addColorStop(0, `hsla(${n.hue}, 70%, 42%, 0.16)`);
    g.addColorStop(1, "hsla(0, 0%, 0%, 0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(p.x, p.y, n.r, 0, TAU);
    ctx.fill();
  }
}

function drawStars(ctx, cam, backdrop, time) {
  // Two parallax layers: far stars drift at 0.35x, near at 0.6x.
  for (const layer of [0.35, 0.6]) {
    for (const s of backdrop.stars) {
      const sx = s.x * layer + cam.view.width / 2 - cam.x * layer;
      const sy = s.y * layer + cam.view.height / 2 - cam.y * layer;
      if (sx < -4 || sx > cam.view.width + 4 || sy < -4 || sy > cam.view.height + 4) continue;
      const tw = 0.55 + 0.45 * Math.sin(time * 1.7 + s.tw);
      ctx.fillStyle = s.warm ? `rgba(255, 224, 170, ${tw})` : `rgba(214, 230, 255, ${tw})`;
      ctx.beginPath();
      ctx.arc(sx, sy, s.r * (layer + 0.4), 0, TAU);
      ctx.fill();
    }
  }
}

function drawHazards(ctx, cam, game) {
  for (const hz of game.hazards) {
    const p = toScreen(cam, hz.x, hz.y);
    ctx.strokeStyle = "rgba(255, 120, 90, 0.18)";
    ctx.lineWidth = 1.5;
    ctx.setLineDash([10, 8]);
    ctx.beginPath();
    ctx.arc(p.x, p.y, hz.radius, 0, TAU);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = "rgba(255, 120, 90, 0.5)";
    ctx.font = "11px Verdana, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(hz.label.toUpperCase(), p.x, p.y - hz.radius - 8);
  }
}

function drawSite(ctx, cam, site, game, time) {
  const p = toScreen(cam, site.x, site.y);
  const r = site.radius;
  if (p.x < -r - 80 || p.x > cam.view.width + r + 80 || p.y < -r - 80 || p.y > cam.view.height + r + 80) return;

  const surveyed = game.surveyed.has(site.id);
  const [light, mid, dark] = site.palette;

  if (site.kind === "asteroid field") {
    drawAsteroidField(ctx, p, r, site, time);
  } else if (site.kind === "crystal field") {
    drawCrystalField(ctx, p, r, site, time);
  } else if (site.kind === "station" || site.kind === "derelict station") {
    drawStation(ctx, p, r, site, time);
  } else {
    // A planet: shaded disc, bands or craters, lit rim.
    const g = ctx.createRadialGradient(p.x - r * 0.35, p.y - r * 0.4, r * 0.1, p.x, p.y, r);
    g.addColorStop(0, light);
    g.addColorStop(0.55, mid);
    g.addColorStop(1, dark);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(p.x, p.y, r, 0, TAU);
    ctx.fill();
    if (site.kind === "gas giant") {
      ctx.strokeStyle = "rgba(255,255,255,0.28)";
      ctx.lineWidth = 7;
      for (const band of [-0.45, -0.05, 0.35]) {
        ctx.beginPath();
        ctx.ellipse(p.x, p.y + r * band, r * 0.94, r * 0.13, 0, 0, TAU);
        ctx.stroke();
      }
    } else {
      ctx.fillStyle = "rgba(0,0,0,0.18)";
      for (const [cx, cy, cr] of [[-0.3, 0.2, 0.16], [0.35, -0.25, 0.11], [0.1, 0.45, 0.09]]) {
        ctx.beginPath();
        ctx.arc(p.x + r * cx, p.y + r * cy, r * cr, 0, TAU);
        ctx.fill();
      }
    }
    // Atmosphere rim.
    ctx.strokeStyle = surveyed ? "rgba(127,240,212,0.85)" : "rgba(160,190,255,0.4)";
    ctx.lineWidth = surveyed ? 3 : 1.5;
    ctx.beginPath();
    ctx.arc(p.x, p.y, r + 2, 0, TAU);
    ctx.stroke();
  }

  // Name + resource tag, always legible — but only when the site's
  // centre is on screen, so a half-clipped label never bleeds in
  // from the frame's edge.
  const labelOnScreen = p.x > 40 && p.x < cam.view.width - 40 && p.y - r - 30 > 0 && p.y - r - 30 < cam.view.height;
  if (labelOnScreen) {
    ctx.textAlign = "center";
    ctx.font = "bold 15px Verdana, sans-serif";
    ctx.fillStyle = "#ffffff";
    ctx.fillText(site.name, p.x, p.y - r - 26);
    ctx.font = "12px Verdana, sans-serif";
    if (surveyed && site.resource) {
      const res = RESOURCES[site.resource];
      const left = site.depleted ? "DEPLETED" : `${Math.ceil(site.remaining)} ${res.unit} ${res.name} left`;
      ctx.fillStyle = res.color;
      ctx.fillText(`${site.kind} · ${left}`, p.x, p.y - r - 10);
    } else if (surveyed) {
      ctx.fillStyle = "#8fa8cc";
      ctx.fillText(site.kind, p.x, p.y - r - 10);
    } else {
      ctx.fillStyle = "#8fa8cc";
      ctx.fillText("??? — scan to reveal", p.x, p.y - r - 10);
    }
  }

  // A pulsing marker on unsurveyed sites so the map always offers a goal.
  if (!surveyed) {
    const pulse = 0.5 + 0.5 * Math.sin(time * 3);
    ctx.strokeStyle = `rgba(242, 193, 78, ${0.35 + 0.4 * pulse})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(p.x, p.y, r + 12 + pulse * 6, 0, TAU);
    ctx.stroke();
  }
}

function drawAsteroidField(ctx, p, r, site, time) {
  // A slow tumble of grey rocks inside the field circle.
  const rand = mulberryFrom(site.id);
  ctx.fillStyle = "rgba(216, 201, 163, 0.9)";
  for (let i = 0; i < 26; i++) {
    const a = rand() * TAU;
    const d = Math.sqrt(rand()) * r * 0.92;
    const wob = Math.sin(time * 0.4 + i) * 4;
    const x = p.x + Math.cos(a) * d + wob;
    const y = p.y + Math.sin(a) * d;
    const rock = 3 + rand() * 9;
    ctx.beginPath();
    ctx.arc(x, y, rock, 0, TAU);
    ctx.fill();
  }
  ctx.strokeStyle = "rgba(242, 193, 78, 0.5)";
  ctx.lineWidth = 1.5;
  ctx.setLineDash([6, 6]);
  ctx.beginPath();
  ctx.arc(p.x, p.y, r, 0, TAU);
  ctx.stroke();
  ctx.setLineDash([]);
}

function drawCrystalField(ctx, p, r, site, time) {
  const rand = mulberryFrom(site.id);
  for (let i = 0; i < 18; i++) {
    const a = rand() * TAU;
    const d = Math.sqrt(rand()) * r * 0.85;
    const x = p.x + Math.cos(a) * d;
    const y = p.y + Math.sin(a) * d;
    const h = 10 + rand() * 22;
    const glow = 0.6 + 0.4 * Math.sin(time * 2 + i * 1.3);
    ctx.fillStyle = `rgba(125, 240, 212, ${0.45 + 0.4 * glow})`;
    ctx.beginPath();
    ctx.moveTo(x, y - h);
    ctx.lineTo(x + 5, y + 4);
    ctx.lineTo(x - 5, y + 4);
    ctx.closePath();
    ctx.fill();
  }
}

function drawStation(ctx, p, r, site, time) {
  const derelict = site.kind === "derelict station";
  const spin = time * (derelict ? 0.05 : 0.25);
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(spin);
  ctx.strokeStyle = derelict ? "#8a4a3a" : "#f2c14e";
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.55, 0, TAU);
  ctx.stroke();
  ctx.lineWidth = 4;
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * r * 0.55, Math.sin(a) * r * 0.55);
    ctx.lineTo(Math.cos(a) * r * 0.95, Math.sin(a) * r * 0.95);
    ctx.stroke();
  }
  ctx.fillStyle = derelict ? "#3a2620" : "#2a2f45";
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.3, 0, TAU);
  ctx.fill();
  ctx.restore();
  if (!derelict) {
    const blink = Math.sin(time * 4) > 0;
    ctx.fillStyle = blink ? "#7df0d4" : "#14594f";
    ctx.beginPath();
    ctx.arc(p.x, p.y - r * 0.55, 3.5, 0, TAU);
    ctx.fill();
  } else {
    ctx.fillStyle = "rgba(255, 157, 122, 0.8)";
    ctx.font = "bold 12px Verdana, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("NO SIGNAL", p.x, p.y + r * 0.35);
  }
}

// Stable per-site pseudo-random from the id string (no shared RNG state).
function mulberryFrom(str) {
  let seed = 2166136261;
  for (let i = 0; i < str.length; i++) {
    seed ^= str.charCodeAt(i);
    seed = Math.imul(seed, 16777619);
  }
  let a = seed >>> 0;
  return function next() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function drawShip(ctx, cam, ship, time) {
  const p = toScreen(cam, ship.x, ship.y);
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(ship.angle + Math.PI / 2);
  // Engine flame while thrusting.
  if (ship.thrusting && ship.fuel > 0) {
    const flick = 14 + Math.random() * 10;
    const g = ctx.createLinearGradient(0, 10, 0, 10 + flick + 16);
    g.addColorStop(0, "rgba(255, 200, 90, 0.95)");
    g.addColorStop(1, "rgba(255, 90, 40, 0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(-6, 10);
    ctx.lineTo(0, 10 + flick + 14);
    ctx.lineTo(6, 10);
    ctx.closePath();
    ctx.fill();
  }
  // Dart hull: a silhouette you know at a glance.
  ctx.fillStyle = "#dfe8ff";
  ctx.strokeStyle = "#0a1030";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(0, -18);
  ctx.lineTo(11, 12);
  ctx.lineTo(5, 8);
  ctx.lineTo(0, 12);
  ctx.lineTo(-5, 8);
  ctx.lineTo(-11, 12);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Gold stripe down the spine.
  ctx.fillStyle = "#f2c14e";
  ctx.beginPath();
  ctx.moveTo(0, -16);
  ctx.lineTo(2.5, 8);
  ctx.lineTo(-2.5, 8);
  ctx.closePath();
  ctx.fill();
  // Cockpit.
  ctx.fillStyle = "#3fd9c2";
  ctx.beginPath();
  ctx.arc(0, -6, 3.2, 0, TAU);
  ctx.fill();
  ctx.restore();

  // Docked / harvest hint ring under the ship.
  if (ship.docked) {
    ctx.strokeStyle = "rgba(127, 240, 212, 0.7)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 26, 0, TAU);
    ctx.stroke();
  }
  void time;
}

function drawScanRing(ctx, cam, ship) {
  if (ship.scanPulse <= 0) return;
  const p = toScreen(cam, ship.x, ship.y);
  const frac = 1 - ship.scanPulse / ship.scanPulseMax;
  const radius = 40 + frac * 620;
  const alpha = Math.max(0, 1 - frac);
  ctx.strokeStyle = `rgba(63, 217, 194, ${0.85 * alpha})`;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(p.x, p.y, radius, 0, TAU);
  ctx.stroke();
  ctx.strokeStyle = `rgba(63, 217, 194, ${0.4 * alpha})`;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(p.x, p.y, radius * 0.82, 0, TAU);
  ctx.stroke();
}

function drawHarvestBeam(ctx, cam, game) {
  const ship = game.ship;
  if (ship.harvestBeam <= 0 || !ship.harvesting) return;
  const site = game.sites.find((s) => s.id === ship.harvesting);
  if (!site) return;
  const a = toScreen(cam, ship.x, ship.y);
  // End the beam at the site's edge, not its centre, so it reads as a
  // mining beam even beside a big planet — and never span the sector.
  const dx = site.x - ship.x;
  const dy = site.y - ship.y;
  const dist = Math.hypot(dx, dy);
  if (dist > site.radius + 420) return;
  const bx = a.x + (dx / dist) * (dist - site.radius);
  const by = a.y + (dy / dist) * (dist - site.radius);
  const res = RESOURCES[site.resource];
  ctx.strokeStyle = res ? res.color : "#7df0d4";
  ctx.lineWidth = 3;
  ctx.setLineDash([8, 6]);
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  ctx.lineTo(bx, by);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = res ? res.color : "#7df0d4";
  ctx.beginPath();
  ctx.arc(bx, by, 6, 0, TAU);
  ctx.fill();
}

function drawFlare(ctx, w, h, time) {
  const pulse = 0.10 + 0.05 * Math.sin(time * 9);
  ctx.fillStyle = `rgba(255, 120, 60, ${pulse})`;
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = "rgba(255, 200, 140, 0.9)";
  ctx.font = "bold 13px Verdana, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("⚠ SOLAR FLARE — HULL TAKING DAMAGE", w / 2, 24);
}

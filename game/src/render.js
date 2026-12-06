// render.js — everything the eye sees: parallax starfield, nebulae,
// planets that read as places, the dart-shaped SS Kestrel, scan rings
// and harvest beams. Draws the world; the HUD is DOM (see hud.js).
import { RESOURCES, WORLD } from "./sector.js";
import { cometAt } from "./events.js";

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

  // Deep space — tinted by the current sector's own palette.
  const bgColors = (game.sector && game.sector.bg) || ["#050818", "#070b26", "#0a0d2b"];
  const bg = ctx.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, bgColors[0]);
  bg.addColorStop(0.55, bgColors[1]);
  bg.addColorStop(1, bgColors[2]);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  drawNebulae(ctx, cam, game.backdrop);
  drawStars(ctx, cam, game.backdrop, time);
  drawAsteroidBelt(ctx, cam, game, time);
  drawHazards(ctx, cam, game);
  for (const site of game.sites) drawSite(ctx, cam, site, game, time);
  drawComet(ctx, cam, game);
  drawTrail(ctx, cam, game);
  drawShip(ctx, cam, game.ship, time);
  drawScanRing(ctx, cam, game.ship);
  drawHarvestBeam(ctx, cam, game);
  drawEdgeArrow(ctx, cam, game);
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

  const surveyed = game.surveyed.has(site.id) || site.known;
  const [light, mid, dark] = site.palette;

  if (site.kind === "asteroid field") {
    drawAsteroidField(ctx, p, r, site, time);
  } else if (site.kind === "wreck field") {
    drawWreckField(ctx, p, r, site, time);
  } else if (site.kind === "anomaly") {
    drawAnomaly(ctx, p, r, site, time);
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
    // Each world type reads as a place of its own.
    if (site.kind === "lava world") {
      // Glowing cracks across the dark crust.
      ctx.strokeStyle = `rgba(255, 180, 60, ${0.55 + 0.35 * Math.sin(time * 2)})`;
      ctx.lineWidth = 3;
      for (const [x1, y1, x2, y2] of [[-0.5, -0.2, 0.1, 0.3], [0.2, -0.5, 0.5, 0.1], [-0.1, 0.5, 0.45, 0.55]]) {
        ctx.beginPath();
        ctx.moveTo(p.x + r * x1, p.y + r * y1);
        ctx.lineTo(p.x + r * x2, p.y + r * y2);
        ctx.stroke();
      }
    } else if (site.kind === "jungle world") {
      // Green swirls of canopy under the clouds.
      ctx.strokeStyle = "rgba(120, 255, 140, 0.4)";
      ctx.lineWidth = 6;
      for (const band of [-0.3, 0.1, 0.45]) {
        ctx.beginPath();
        ctx.ellipse(p.x, p.y + r * band, r * 0.8, r * 0.1, 0.15, 0, TAU);
        ctx.stroke();
      }
    } else if (site.kind === "dead moon") {
      // A cratered face, grey and pitted.
      ctx.fillStyle = "rgba(0,0,0,0.28)";
      for (const [cx, cy, cr] of [[-0.45, -0.35, 0.13], [0.4, 0.3, 0.17], [-0.05, -0.55, 0.09], [0.5, -0.4, 0.08]]) {
        ctx.beginPath();
        ctx.arc(p.x + r * cx, p.y + r * cy, r * cr, 0, TAU);
        ctx.fill();
      }
    } else if (site.kind === "ice world" || site.kind === "rogue ice planet") {
      // White pressure ridges across the shell.
      ctx.strokeStyle = "rgba(255,255,255,0.5)";
      ctx.lineWidth = 2;
      for (const [x1, y1, x2, y2] of [[-0.7, 0.1, 0.6, -0.3], [-0.4, 0.6, 0.5, 0.4]]) {
        ctx.beginPath();
        ctx.moveTo(p.x + r * x1, p.y + r * y1);
        ctx.lineTo(p.x + r * x2, p.y + r * y2);
        ctx.stroke();
      }
    }
    // Atmosphere rim.
    ctx.strokeStyle = surveyed ? "rgba(127,240,212,0.85)" : "rgba(160,190,255,0.4)";
    ctx.lineWidth = surveyed ? 3 : 1.5;
    ctx.beginPath();
    ctx.arc(p.x, p.y, r + 2, 0, TAU);
    ctx.stroke();
    // A ringed world wears its ring tilted, catching the light.
    if (site.ring) {
      ctx.strokeStyle = "rgba(220, 235, 255, 0.55)";
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, r * 1.5, r * 0.32, -0.35, 0, TAU);
      ctx.stroke();
      ctx.strokeStyle = "rgba(220, 235, 255, 0.22)";
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, r * 1.65, r * 0.38, -0.35, 0, TAU);
      ctx.stroke();
    }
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

function drawWreckField(ctx, p, r, site, time) {
  // A torn-open freighter: gold ribs and broken hull plates.
  const rand = mulberryFrom(site.id);
  ctx.fillStyle = "rgba(255, 217, 122, 0.9)";
  for (let i = 0; i < 16; i++) {
    const a = rand() * TAU;
    const d = Math.sqrt(rand()) * r * 0.9;
    const x = p.x + Math.cos(a) * d;
    const y = p.y + Math.sin(a) * d;
    const rock = 3 + rand() * 7;
    ctx.beginPath();
    ctx.arc(x, y, rock, 0, TAU);
    ctx.fill();
  }
  // The freighter's spine: three broken hull plates, slowly turning.
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(Math.sin(time * 0.12) * 0.08);
  ctx.strokeStyle = "#ffd97a";
  ctx.lineWidth = 5;
  for (const off of [-0.5, 0, 0.5]) {
    ctx.beginPath();
    ctx.moveTo(-r * 0.7, r * off);
    ctx.lineTo(r * 0.7, r * off);
    ctx.stroke();
  }
  ctx.restore();
  ctx.strokeStyle = "rgba(242, 193, 78, 0.5)";
  ctx.lineWidth = 1.5;
  ctx.setLineDash([6, 6]);
  ctx.beginPath();
  ctx.arc(p.x, p.y, r, 0, TAU);
  ctx.stroke();
  ctx.setLineDash([]);
}

function drawAnomaly(ctx, p, r, site, time) {
  if (site.anomalyType === "black-hole") {
    // A black core ringed in fire, slowly eating the light.
    const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, r);
    g.addColorStop(0, "rgba(0,0,0,1)");
    g.addColorStop(0.45, "rgba(20,2,0,1)");
    g.addColorStop(0.55, `rgba(255, 140, 60, ${0.7 + 0.3 * Math.sin(time * 2)})`);
    g.addColorStop(1, "rgba(201, 58, 30, 0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(p.x, p.y, r, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = "rgba(255, 200, 120, 0.8)";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, r * 1.4, r * 0.3, -0.3 + Math.sin(time * 0.3) * 0.05, 0, TAU);
    ctx.stroke();
    return;
  }
  if (site.anomalyType === "wormhole") {
    // A blue spiral mouth, turning slowly.
    for (let i = 0; i < 4; i++) {
      const frac = ((time * 0.25 + i / 4) % 1);
      const rr = r * (0.2 + 0.8 * frac);
      ctx.strokeStyle = `rgba(159, 216, 255, ${0.8 * (1 - frac)})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(p.x, p.y, rr, time + i, time + i + 4.2, false);
      ctx.stroke();
    }
    const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, r * 0.35);
    g.addColorStop(0, "rgba(220, 240, 255, 0.95)");
    g.addColorStop(1, "rgba(61, 122, 201, 0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(p.x, p.y, r * 0.35, 0, TAU);
    ctx.fill();
    return;
  }
  // A signal that sings back: concentric pink rings breathing in
  // and out, with a bright core that never sits still.
  for (let i = 0; i < 3; i++) {
    const frac = ((time * 0.35 + i / 3) % 1);
    const rr = r * (0.25 + 0.75 * frac);
    ctx.strokeStyle = `rgba(255, 122, 217, ${0.7 * (1 - frac)})`;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(p.x, p.y, rr, 0, TAU);
    ctx.stroke();
  }
  const wob = Math.sin(time * 2.2) * 4;
  const g = ctx.createRadialGradient(p.x + wob, p.y, 0, p.x + wob, p.y, r * 0.4);
  g.addColorStop(0, "rgba(255, 179, 230, 0.95)");
  g.addColorStop(1, "rgba(201, 90, 168, 0)");
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(p.x + wob, p.y, r * 0.4, 0, TAU);
  ctx.fill();
}

// The engine trail: a fading ribbon of where the Kestrel has been, so
// thrust and drift are visible even in a still frame.
function drawTrail(ctx, cam, game) {
  if (!game.trail) game.trail = [];
  const ship = game.ship;
  const last = game.trail[game.trail.length - 1];
  if (!last || Math.hypot(ship.x - last.x, ship.y - last.y) > 14) {
    game.trail.push({ x: ship.x, y: ship.y });
    if (game.trail.length > 26) game.trail.shift();
  }
  for (let i = 1; i < game.trail.length; i++) {
    const a = toScreen(cam, game.trail[i - 1].x, game.trail[i - 1].y);
    const b = toScreen(cam, game.trail[i].x, game.trail[i].y);
    ctx.strokeStyle = `rgba(127, 240, 212, ${(i / game.trail.length) * 0.5})`;
    ctx.lineWidth = 1 + (i / game.trail.length) * 2;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  }
}

// A sparse asteroid belt circling the sector's heart: drifting rocks
// the ship threads between, so the space between sites is not empty.
function drawAsteroidBelt(ctx, cam, game, time) {
  const cx = 2000;
  const cy = 1600;
  const beltR = 950;
  const rand = mulberryFrom(`belt-${game.sector ? game.sector.id : "kestrel-7"}`);
  ctx.fillStyle = "rgba(190, 175, 140, 0.55)";
  for (let i = 0; i < 60; i++) {
    const a = rand() * TAU;
    const d = beltR + (rand() - 0.5) * 260;
    const wob = Math.sin(time * 0.15 + i) * 3;
    const x = cx + Math.cos(a) * d + wob;
    const y = cy + Math.sin(a) * d * 0.82;
    const p = toScreen(cam, x, y);
    if (p.x < -8 || p.x > cam.view.width + 8 || p.y < -8 || p.y > cam.view.height + 8) continue;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 1.5 + rand() * 3, 0, TAU);
    ctx.fill();
  }
}

// A comet shower crossing the sector: a bright head with a long tail.
function drawComet(ctx, cam, game) {
  const comet = cometAt(game.elapsed);
  if (!comet) return;
  const p = toScreen(cam, comet.x, comet.y);
  const tx = p.x + 260;
  const ty = p.y - 260;
  const g = ctx.createLinearGradient(p.x, p.y, tx, ty);
  g.addColorStop(0, "rgba(255, 255, 255, 0.95)");
  g.addColorStop(1, "rgba(140, 200, 255, 0)");
  ctx.strokeStyle = g;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(p.x, p.y);
  ctx.lineTo(tx, ty);
  ctx.stroke();
  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.arc(p.x, p.y, 4, 0, TAU);
  ctx.fill();
}

// A gold arrow at the screen's edge points at the nearest unsurveyed
// site, with its distance — the map always offers a next move.
function drawEdgeArrow(ctx, cam, game) {
  let best = null;
  let bestD = Infinity;
  for (const site of game.sites) {
    if (game.surveyed.has(site.id) || site.known) continue;
    const d = Math.hypot(site.x - game.ship.x, site.y - game.ship.y);
    if (d < bestD) { bestD = d; best = site; }
  }
  if (!best) return;
  const p = toScreen(cam, best.x, best.y);
  const w = cam.view.width;
  const h = cam.view.height;
  if (p.x > 0 && p.x < w && p.y > 0 && p.y < h) return;
  const cx = w / 2;
  const cy = h / 2;
  const ang = Math.atan2(p.y - cy, p.x - cx);
  const ex = cx + Math.cos(ang) * (Math.min(w, h) / 2 - 40);
  const ey = cy + Math.sin(ang) * (Math.min(w, h) / 2 - 40);
  ctx.save();
  ctx.translate(ex, ey);
  ctx.rotate(ang);
  ctx.fillStyle = "#f2c14e";
  ctx.beginPath();
  ctx.moveTo(14, 0);
  ctx.lineTo(-8, -9);
  ctx.lineTo(-8, 9);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = "#f2c14e";
  ctx.font = "bold 11px Verdana, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText(`${best.name} · ${Math.round(bestD / 100) * 100}m`, ex, ey - 20);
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
  // Home station wears a second, wider ring with docking lights.
  if (!derelict) {
    ctx.strokeStyle = "rgba(242, 193, 78, 0.5)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.78, 0, TAU);
    ctx.stroke();
  }
  ctx.restore();
  if (!derelict) {
    const blink = Math.sin(time * 4) > 0;
    ctx.fillStyle = blink ? "#7df0d4" : "#14594f";
    ctx.beginPath();
    ctx.arc(p.x, p.y - r * 0.55, 3.5, 0, TAU);
    ctx.fill();
    // Docking lights around the ring, blinking in turn.
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU + time * 0.25;
      const on = Math.sin(time * 3 + i * 1.1) > 0;
      ctx.fillStyle = on ? "#f2c14e" : "#5a4a22";
      ctx.beginPath();
      ctx.arc(p.x + Math.cos(a) * r * 0.78, p.y + Math.sin(a) * r * 0.78, 2.5, 0, TAU);
      ctx.fill();
    }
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
  const radius = 40 + frac * (ship.scanRange || 620);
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

// physics.js — drift you can see: inertia, gentle drag, a soft bounce
// off planets, and the hazards that grind the hull. Pure motion, no
// rendering, no input.
import { HAZARDS, WORLD } from "./sector.js";

export const THRUST = 340;      // px/s^2 at full throttle
export const DRAG = 0.28;       // per second, keeps drift readable
export const MAX_SPEED = 420;
export const TURN_RATE = 3.4;   // rad/s

// input: { thrust: -1..1, turn: -1..1 } — turn steers the nose, thrust
// pushes along it. Returns nothing; mutates the ship in place.
export function stepShip(ship, input, dt) {
  ship.angle += input.turn * TURN_RATE * dt;
  const mult = ship.engineMult || 1;
  const ax = Math.cos(ship.angle) * THRUST * mult * input.thrust;
  const ay = Math.sin(ship.angle) * THRUST * mult * input.thrust;
  ship.vx += ax * dt;
  ship.vy += ay * dt;

  const drag = Math.max(0, 1 - DRAG * dt);
  ship.vx *= drag;
  ship.vy *= drag;

  const speed = Math.hypot(ship.vx, ship.vy);
  const maxSpeed = MAX_SPEED * mult;
  if (speed > maxSpeed) {
    ship.vx = (ship.vx / speed) * maxSpeed;
    ship.vy = (ship.vy / speed) * maxSpeed;
  }

  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;

  // Sector edge: a soft wall that bleeds speed instead of stopping dead.
  const margin = 60;
  if (ship.x < margin) { ship.x = margin; ship.vx = Math.abs(ship.vx) * 0.4; }
  if (ship.x > WORLD.width - margin) { ship.x = WORLD.width - margin; ship.vx = -Math.abs(ship.vx) * 0.4; }
  if (ship.y < margin) { ship.y = margin; ship.vy = Math.abs(ship.vy) * 0.4; }
  if (ship.y > WORLD.height - margin) { ship.y = WORLD.height - margin; ship.vy = -Math.abs(ship.vy) * 0.4; }

  ship.thrusting = input.thrust > 0;
}

// Bounce off a site's body so the ship cannot fly through a planet.
// Returns the site bounced off, or null.
export function collideSites(ship, sites) {
  for (const site of sites) {
    const dx = ship.x - site.x;
    const dy = ship.y - site.y;
    const d = Math.hypot(dx, dy);
    const min = site.radius + 14;
    if (d > 0 && d < min) {
      const nx = dx / d;
      const ny = dy / d;
      ship.x = site.x + nx * min;
      ship.y = site.y + ny * min;
      const into = ship.vx * nx + ship.vy * ny;
      if (into < 0) {
        ship.vx -= 1.7 * into * nx;
        ship.vy -= 1.7 * into * ny;
        return site;
      }
    }
  }
  return null;
}

// Hazard damage for this tick. Returns { hazard, dps } or null.
export function hazardTick(ship, dt, flareActive, hazards) {
  const list = hazards || HAZARDS;
  let hurt = null;
  for (const h of list) {
    const d = Math.hypot(ship.x - h.x, ship.y - h.y);
    if (d < h.radius) {
      ship.hull = Math.max(0, ship.hull - h.dps * dt);
      hurt = h;
    }
  }
  if (flareActive) {
    ship.hull = Math.max(0, ship.hull - 1.2 * dt);
    hurt = hurt || { label: "Solar flare" };
  }
  return hurt;
}

export function speedOf(ship) {
  return Math.hypot(ship.vx, ship.vy);
}

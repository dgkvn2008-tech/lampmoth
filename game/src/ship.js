// The Lampmoth's flight: turning, the main drive and its boost, retro jets, star gravity, the
// solar scoop that refuels near a star (and the heat that cooks the hull too close), and knocks
// against worlds and belt rocks. Fuel only burns while a drive fires; the ship drifts otherwise.
import { SHIP, STAR, REACH } from './config.js';
import { bodyPosition, nebulaAt } from './galaxy.js';

export function makeShip() {
  return {
    x: 60, y: 90, vx: 0, vy: 0, angle: -Math.PI / 2,
    fuel: SHIP.fuelMax, fuelMax: SHIP.fuelMax, hull: SHIP.hullMax, hullMax: SHIP.hullMax,
    thrust: 0, boosting: false, retro: false, scoop: 0, heat: 0, knock: 0,
    scanRange: 0, scanSpeed: 1, scoopBoost: 1,
  };
}

/** Beltrocks move with their system: the rock's position at `time`. */
export function rockPosition(system, rock, time) {
  const angle = rock.angle + system.belt.spin * time;
  return { x: system.x + Math.cos(angle) * rock.orbit, y: system.y + Math.sin(angle) * rock.orbit };
}

function fly(ship, controls, dt) {
  ship.angle += (controls.right - controls.left) * SHIP.turnRate * dt;
  ship.thrust = 0;
  ship.boosting = false;
  ship.retro = false;
  if (ship.fuel <= 0) return;
  let push = 0;
  let burn = 0;
  if (controls.forward) {
    ship.boosting = controls.boost;
    push = controls.boost ? SHIP.boostThrust : SHIP.thrust;
    burn = controls.boost ? SHIP.boostBurnRate : SHIP.burnRate;
    ship.thrust = controls.boost ? 1 : 0.6;
  } else if (controls.back) {
    push = -SHIP.reverseThrust;
    burn = SHIP.reverseBurnRate;
    ship.retro = true;
  }
  ship.vx += Math.cos(ship.angle) * push * dt;
  ship.vy += Math.sin(ship.angle) * push * dt;
  ship.fuel = Math.max(0, ship.fuel - burn * dt);
}

/** Pulls toward nearby stars, scoops fuel in their corona, cooks the hull too close, and bounces off. */
function feelStars(ship, reach, events, dt) {
  ship.scoop = 0;
  ship.heat = 0;
  for (const system of reach.systems) {
    const dx = system.x - ship.x;
    const dy = system.y - ship.y;
    const distance = Math.hypot(dx, dy);
    if (distance > 3200) continue;
    const star = system.star;
    const pull = Math.min(STAR.maxPull, (STAR.gravity * star.mass) / (distance * distance));
    ship.vx += (dx / distance) * pull * dt;
    ship.vy += (dy / distance) * pull * dt;
    const depth = distance / star.radius;
    if (depth < STAR.scoopBand) {
      const strength = (STAR.scoopBand - depth) / (STAR.scoopBand - 1);
      ship.scoop = Math.min(1, strength);
      ship.fuel = Math.min(ship.fuelMax, ship.fuel + STAR.scoopRate * ship.scoopBoost * (0.4 + strength * 1.6) * dt);
    }
    if (depth < STAR.heatBand) {
      ship.heat = (STAR.heatBand - depth) / (STAR.heatBand - 1);
      ship.hull -= STAR.heatDamage * (0.5 + ship.heat * 2) * dt;
    }
    if (distance < star.radius + SHIP.radius) {
      const nx = -dx / distance;
      const ny = -dy / distance;
      ship.x = system.x + nx * (star.radius + SHIP.radius + 1);
      ship.y = system.y + ny * (star.radius + SHIP.radius + 1);
      const into = ship.vx * nx + ship.vy * ny;
      ship.vx -= 1.8 * into * nx;
      ship.vy -= 1.8 * into * ny;
      ship.hull -= 22;
      ship.knock = 1;
      events.push({ kind: 'knock', strength: 1 });
    }
  }
}

function bump(ship, x, y, vx, vy, radius, events) {
  const dx = ship.x - x;
  const dy = ship.y - y;
  const distance = Math.hypot(dx, dy) || 1;
  if (distance >= radius + SHIP.radius) return;
  const nx = dx / distance;
  const ny = dy / distance;
  ship.x = x + nx * (radius + SHIP.radius + 0.5);
  ship.y = y + ny * (radius + SHIP.radius + 0.5);
  const rvx = ship.vx - vx;
  const rvy = ship.vy - vy;
  const into = rvx * nx + rvy * ny;
  if (into >= 0) return;
  ship.vx -= 1.5 * into * nx;
  ship.vy -= 1.5 * into * ny;
  const hit = -into;
  if (hit > 60) {
    ship.hull -= (hit - 60) * 0.12;
    ship.knock = Math.min(1, hit / 300);
    events.push({ kind: 'knock', strength: Math.min(1, hit / 300) });
  }
}

function feelBodies(ship, reach, time, events) {
  for (const system of reach.systems) {
    if (Math.abs(system.x - ship.x) > 1500 || Math.abs(system.y - ship.y) > 1500) continue;
    for (const planet of system.planets) {
      const at = bodyPosition(planet, time);
      bump(ship, at.x, at.y, at.vx, at.vy, planet.radius, events);
    }
    if (!system.belt) continue;
    for (const rock of system.belt.rocks) {
      const at = rockPosition(system, rock, time);
      if (Math.abs(at.x - ship.x) < 40 && Math.abs(at.y - ship.y) < 40) {
        const before = ship.hull;
        bump(ship, at.x, at.y, 0, 0, rock.size, events);
        if (ship.hull === before && Math.hypot(at.x - ship.x, at.y - ship.y) < rock.size + SHIP.radius + 1) ship.hull -= 4;
      }
    }
  }
}

/** Advances the ship one step. `events` collects knocks for sound and shake. */
export function stepShip(ship, reach, controls, time, events, dt) {
  fly(ship, controls, dt);
  feelStars(ship, reach, events, dt);
  feelBodies(ship, reach, time, events);
  if (nebulaAt(reach, ship.x, ship.y)) {
    ship.vx *= 1 - 0.12 * dt;
    ship.vy *= 1 - 0.12 * dt;
  }
  // The Reach's rim: a soft wall of solar wind turns the ship back.
  const out = Math.hypot(ship.x, ship.y) - (REACH.radius + 1200);
  if (out > 0) {
    ship.vx -= (ship.x / (out + REACH.radius)) * out * 0.4 * dt;
    ship.vy -= (ship.y / (out + REACH.radius)) * out * 0.4 * dt;
  }
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > SHIP.maxSpeed) {
    ship.vx *= SHIP.maxSpeed / speed;
    ship.vy *= SHIP.maxSpeed / speed;
  }
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;
  ship.knock = Math.max(0, ship.knock - dt * 2);
  ship.hull = Math.max(0, ship.hull);
}

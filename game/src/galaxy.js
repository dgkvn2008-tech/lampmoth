// Grows the Umber Reach from a seed: star systems with orbiting worlds and asteroid belts,
// nebulae, drifting probes, three relic beacons and, far out, the Hollow Choir they point to.
import { REACH } from './config.js';
import { makeRandom, pick, range, chance } from './random.js';
import { derelictName, planetName, starName } from './names.js';
import { chooseSite } from './sites.js';

export const STAR_KINDS = {
  ember: { label: 'ember dwarf', radius: [55, 75], mass: 0.7, color: '#ff7a4d', glow: 'rgba(255,110,60,' },
  amber: { label: 'amber star', radius: [75, 100], mass: 1, color: '#ffc46b', glow: 'rgba(255,190,90,' },
  pearl: { label: 'pearl star', radius: [70, 95], mass: 1.1, color: '#f6f1ff', glow: 'rgba(225,220,255,' },
  azure: { label: 'azure giant', radius: [110, 150], mass: 1.6, color: '#9cc9ff', glow: 'rgba(120,170,255,' },
  garnet: { label: 'garnet giant', radius: [150, 190], mass: 1.9, color: '#ff5a72', glow: 'rgba(255,80,110,' },
};

const PLANET_KINDS = ['rock', 'ice', 'ocean', 'gas', 'cinder', 'glass', 'moss'];
const NEBULA_TINTS = ['120,70,160', '60,110,170', '170,80,90', '60,140,130'];

function starKindFor(rand, depth) {
  if (depth > 0.55 && chance(rand, 0.4)) return pick(rand, ['azure', 'garnet']);
  return pick(rand, ['ember', 'amber', 'pearl', 'amber', depth > 0.3 ? 'azure' : 'ember']);
}

function placeSystems(rand) {
  const spots = [];
  for (let tries = 0; spots.length < REACH.systems && tries < 5000; tries += 1) {
    // The first two systems sit close to the Tender so the survey opens with a choice in reach.
    const near = spots.length < 2;
    const distance = near ? range(rand, 1500, 2300) : Math.sqrt(rand()) * REACH.radius;
    const angle = rand() * Math.PI * 2;
    const x = Math.cos(angle) * distance;
    const y = Math.sin(angle) * distance;
    if (distance < 1400) continue;
    if (spots.some((s) => Math.hypot(s.x - x, s.y - y) < REACH.minSpacing)) continue;
    spots.push({ x, y });
  }
  return spots;
}

function makePlanets(rand, system) {
  const count = 1 + Math.floor(rand() * (system.depth > 0.5 ? 4 : 3.4));
  let orbit = system.star.radius * 3.2;
  const planets = [];
  for (let index = 0; index < count; index += 1) {
    orbit += range(rand, 150, 260);
    const kind = pick(rand, PLANET_KINDS);
    const radius = kind === 'gas' ? range(rand, 52, 74) : range(rand, 22, 42);
    planets.push({
      type: 'planet',
      id: `${system.id}-${index}`,
      name: planetName(system.name, index),
      system,
      kind,
      radius,
      orbit,
      phase: rand() * Math.PI * 2,
      spin: (chance(rand, 0.5) ? 1 : -1) * (14 / orbit),
      ringed: kind === 'gas' ? chance(rand, 0.6) : chance(rand, 0.08),
      paint: Math.floor(rand() * 1e9),
      site: chooseSite(rand, kind, system.depth),
      scanned: false,
      claimed: false,
    });
  }
  return planets;
}

function makeBelt(rand, system) {
  const last = system.planets[system.planets.length - 1];
  const at = last.orbit + range(rand, 150, 220);
  const rocks = [];
  for (let index = 0; index < 46; index += 1) {
    rocks.push({ angle: rand() * Math.PI * 2, orbit: at + range(rand, -45, 45), size: range(rand, 6, 15), shape: Math.floor(rand() * 1e6) });
  }
  return { orbit: at, rocks, spin: 6 / at };
}

/** The whole Reach for `seed`. Planet positions move with time: see bodyPosition. */
export function makeReach(seed) {
  const rand = makeRandom(seed);
  const used = new Set();
  const systems = placeSystems(rand).map((spot, index) => {
    const depth = Math.hypot(spot.x, spot.y) / REACH.radius;
    const kind = starKindFor(rand, depth);
    const info = STAR_KINDS[kind];
    const system = { id: `s${index}`, name: starName(rand, used), x: spot.x, y: spot.y, depth, sighted: false, visited: false };
    system.star = { kind, label: info.label, radius: range(rand, info.radius[0], info.radius[1]), mass: info.mass, color: info.color, glow: info.glow };
    system.planets = makePlanets(rand, system);
    system.belt = chance(rand, 0.3) ? makeBelt(rand, system) : null;
    return system;
  });

  // The Hollow Choir lies at the rim; no system crowds it.
  const choirAngle = rand() * Math.PI * 2;
  const choir = { type: 'choir', id: 'choir', name: 'The Hollow Choir', x: Math.cos(choirAngle) * 7700, y: Math.sin(choirAngle) * 7700, radius: 60, site: 'choir', scanned: false, claimed: false, sighted: false };
  const kept = systems.filter((s) => Math.hypot(s.x - choir.x, s.y - choir.y) > 1100);

  // Three relic beacons, on worlds in middle systems spread around the Tender.
  const middle = kept.filter((s) => s.depth > 0.3 && s.depth < 0.8).sort(() => rand() - 0.5);
  // Spread them as widely as the map allows: ask for wide gaps first, narrower if that fails.
  let relicSystems = [];
  for (const gap of [1.4, 1, 0.6, 0]) {
    relicSystems = [];
    for (const system of middle) {
      const angle = Math.atan2(system.y, system.x);
      if (relicSystems.every((other) => Math.abs(Math.atan2(Math.sin(angle - other.angle), Math.cos(angle - other.angle))) > gap)) relicSystems.push({ system, angle });
      if (relicSystems.length === REACH.relics) break;
    }
    if (relicSystems.length === REACH.relics) break;
  }
  for (const { system } of relicSystems) {
    const world = pick(rand, system.planets);
    world.site = 'relic';
  }

  const nebulae = [];
  for (let index = 0; index < REACH.nebulae; index += 1) {
    const distance = range(rand, 2200, REACH.radius);
    const angle = rand() * Math.PI * 2;
    nebulae.push({ x: Math.cos(angle) * distance, y: Math.sin(angle) * distance, radius: range(rand, 900, 1600), tint: pick(rand, NEBULA_TINTS), puffs: Math.floor(rand() * 1e9) });
  }

  const derelicts = [];
  for (let tries = 0; derelicts.length < 5 && tries < 500; tries += 1) {
    const distance = range(rand, 2000, REACH.radius * 0.9);
    const angle = rand() * Math.PI * 2;
    const x = Math.cos(angle) * distance;
    const y = Math.sin(angle) * distance;
    if (kept.some((s) => Math.hypot(s.x - x, s.y - y) < 1000)) continue;
    derelicts.push({ type: 'derelict', id: `d${derelicts.length}`, name: derelictName(derelicts.length), x, y, radius: 16, spin: range(rand, -0.6, 0.6), site: 'probe', scanned: false, claimed: false, sighted: false });
  }

  return { seed, systems: kept, nebulae, derelicts, choir, tender: { x: 0, y: 0, radius: 40 } };
}

/** Where a body is at `time` seconds, and its velocity. */
export function bodyPosition(body, time) {
  if (body.type !== 'planet') return { x: body.x, y: body.y, vx: 0, vy: 0 };
  const angle = body.phase + body.spin * time;
  const { x, y } = body.system;
  return {
    x: x + Math.cos(angle) * body.orbit,
    y: y + Math.sin(angle) * body.orbit,
    vx: -Math.sin(angle) * body.orbit * body.spin,
    vy: Math.cos(angle) * body.orbit * body.spin,
  };
}

/** Every body a ship can scan or land on. */
export function allBodies(reach) {
  return [...reach.systems.flatMap((s) => s.planets), ...reach.derelicts, reach.choir];
}

/** The nebula holding (x, y), or null. */
export function nebulaAt(reach, x, y) {
  return reach.nebulae.find((n) => Math.hypot(n.x - x, n.y - y) < n.radius * 0.85) ?? null;
}

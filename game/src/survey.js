// The survey's rules: the clock, the data carried and banked at the Tender, scanning and landing,
// what each find gives, the relic bearings that lead to the Hollow Choir, the survey log, and the
// four ways a survey ends.
import { CLOCK, COLORS, LANDING, REACH, SCAN, SHIP } from './config.js';
import { allBodies, bodyPosition, makeReach, nebulaAt } from './galaxy.js';
import { makeRandom } from './random.js';
import { SITES, UPGRADES, depthPay } from './sites.js';
import { makeShip, stepShip } from './ship.js';

export function newSurvey(seed) {
  const reach = makeReach(seed);
  const shuffle = makeRandom(seed ^ 0x5eed);
  const order = Object.keys(UPGRADES).map((id) => [shuffle(), id]).sort((a, b) => a[0] - b[0]).map((pair) => pair[1]);
  const survey = {
    seed, reach, time: 0, extraDays: 0,
    ship: makeShip(),
    carried: 0, banked: 0,
    log: [], toasts: [], events: [], bearings: [], trail: [],
    upgradesLeft: order, upgrades: [],
    scan: { target: null, progress: 0 },
    stats: { scans: 0, landings: 0, visited: 0, distance: 0, farthest: 0 },
    ending: null, recall: 0, sightTimer: 0,
  };
  survey.ship.scanRange = SCAN.range;
  note(survey, 'Undocked from the Tender. The signal is faint, somewhere past the rim.', COLORS.hud);
  return survey;
}

export const surveyDay = (survey) => survey.time * CLOCK.daysPerSecond + survey.extraDays;
export const daysLeft = (survey) => Math.max(0, CLOCK.surveyDays - surveyDay(survey));
export const relicCount = (survey) => allBodies(survey.reach).filter((b) => b.site === 'relic').length;

export function note(survey, text, color, mark = '·') {
  survey.log.unshift({ day: Math.floor(surveyDay(survey)), text, color, mark });
  if (survey.log.length > 60) survey.log.pop();
}

function discover(survey, title, sub, color) {
  survey.toasts.push({ title, sub, color, age: 0 });
  survey.events.push({ kind: 'discovery' });
}

const depthOf = (body) => Math.min(1, Math.hypot(body.x ?? body.system.x, body.y ?? body.system.y) / REACH.radius);

/** The body under the cursor that the scanner can reach, or null. */
export function scanTargetAt(survey, worldX, worldY) {
  const { ship } = survey;
  let best = null;
  for (const body of allBodies(survey.reach)) {
    if (body.type === 'choir' && !body.sighted) continue;
    const at = bodyPosition(body, survey.time);
    const fromCursor = Math.hypot(at.x - worldX, at.y - worldY);
    if (fromCursor > body.radius + 40) continue;
    if (Math.hypot(at.x - ship.x, at.y - ship.y) - body.radius > ship.scanRange) continue;
    if (!best || fromCursor < best.d) best = { body, d: fromCursor };
  }
  return best?.body ?? null;
}

/** Holding the scan on `body` fills its progress; a full bar reveals the site. */
export function stepScan(survey, body, dt) {
  const scan = survey.scan;
  if (body !== scan.target) {
    scan.target = body;
    scan.progress = 0;
  }
  if (!body || body.scanned) return;
  const slow = nebulaAt(survey.reach, survey.ship.x, survey.ship.y) ? SCAN.nebulaSlow : 1;
  scan.progress += (dt * survey.ship.scanSpeed) / (SCAN.seconds * slow * (1 + depthOf(body) * 0.5));
  survey.events.push({ kind: 'scanning', progress: scan.progress });
  if (scan.progress >= 1) finishScan(survey, body);
}

function finishScan(survey, body) {
  const site = SITES[body.site];
  body.scanned = true;
  survey.stats.scans += 1;
  const pay = Math.round(site.scanData * depthPay(depthOf(body)));
  survey.carried += pay;
  const hint = site.land ? ' Land to recover it.' : '';
  note(survey, `${body.name}: ${site.line}. +${pay} data.${hint}`, body.site === 'relic' ? COLORS.relic : COLORS.data, '◈');
  if (body.site !== 'barren') discover(survey, site.title, `${body.name} · +${pay} data${site.land ? ' · land [E]' : ''}`, body.site === 'relic' || body.site === 'choir' ? COLORS.relic : COLORS.data);
  else survey.events.push({ kind: 'scanned' });
}

/** The scanned, unclaimed body the ship is slow enough and near enough to land on, or the Tender. */
export function landingSpot(survey) {
  const { ship, reach } = survey;
  const tender = reach.tender;
  if (Math.hypot(ship.x - tender.x, ship.y - tender.y) < tender.radius + 110 && Math.hypot(ship.vx, ship.vy) < LANDING.maxSpeed + 20) return { tender: true };
  for (const body of allBodies(reach)) {
    const at = bodyPosition(body, survey.time);
    const gap = Math.hypot(at.x - ship.x, at.y - ship.y) - body.radius - SHIP.radius;
    if (gap > LANDING.reach) continue;
    const slowEnough = Math.hypot(ship.vx - at.vx, ship.vy - at.vy) < LANDING.maxSpeed;
    return { body, slowEnough, at };
  }
  return null;
}

function giveUpgrade(survey, source) {
  const id = survey.upgradesLeft.shift();
  const ship = survey.ship;
  if (!id) {
    survey.carried += 80;
    note(survey, `${source}: spare parts, logged for the archive. +80 data.`, COLORS.data, '◈');
    return;
  }
  survey.upgrades.push(id);
  if (id === 'tank') { ship.fuelMax += 35; ship.fuel = ship.fuelMax; }
  if (id === 'lens') { ship.scanRange += 220; ship.scanSpeed = 1.6; }
  if (id === 'plating') { ship.hullMax += 30; ship.hull = ship.hullMax; }
  if (id === 'vanes') ship.scoopBoost = 1.8;
  note(survey, `${source}: fitted the ${UPGRADES[id].title} (${UPGRADES[id].text}).`, COLORS.lamp, '✦');
  discover(survey, UPGRADES[id].title, UPGRADES[id].text, COLORS.lamp);
}

function dock(survey) {
  const ship = survey.ship;
  const banked = survey.carried;
  survey.banked += banked;
  survey.carried = 0;
  ship.fuel = ship.fuelMax;
  ship.hull = Math.min(ship.hullMax, ship.hull + 25);
  ship.vx = 0;
  ship.vy = 0;
  survey.extraDays += 3;
  note(survey, `Docked at the Tender: banked ${banked} data, tanks filled, hull patched.`, COLORS.hull, '⌂');
  survey.events.push({ kind: 'dock' });
}

/** Lands on what landingSpot found: recovers its site's goods, takes two days. */
export function land(survey) {
  const spot = landingSpot(survey);
  if (!spot) return 'Nothing in reach to land on.';
  if (spot.tender) {
    dock(survey);
    return null;
  }
  const { body, slowEnough, at } = spot;
  if (!body.scanned) return `Scan ${body.name} before landing.`;
  if (!slowEnough) return 'Too fast to land: match its drift.';
  if (body.claimed) return `${body.name} is already surveyed.`;
  const site = SITES[body.site];
  if (!site.land) return `Nothing on ${body.name} to recover.`;
  const ship = survey.ship;
  body.claimed = true;
  survey.stats.landings += 1;
  survey.extraDays += CLOCK.landingDays;
  ship.vx = at.vx;
  ship.vy = at.vy;
  const goods = site.land;
  const parts = [];
  if (goods.fuel) { ship.fuel = Math.min(ship.fuelMax, ship.fuel + goods.fuel); parts.push(`+${goods.fuel} fuel`); }
  if (goods.hull) { ship.hull = Math.max(1, Math.min(ship.hullMax, ship.hull + goods.hull)); parts.push(`${goods.hull > 0 ? '+' : ''}${goods.hull} hull`); }
  if (goods.data) {
    const pay = Math.round(goods.data * depthPay(depthOf(body)));
    survey.carried += pay;
    parts.push(`+${pay} data`);
  }
  if (parts.length) note(survey, `Landed on ${body.name}: ${site.title.toLowerCase()}, ${parts.join(', ')}.`, goods.hull < 0 ? COLORS.danger : goods.fuel ? COLORS.fuel : COLORS.hull, '▼');
  if (goods.upgrade) giveUpgrade(survey, body.name);
  if (goods.relic) readRelic(survey, body, at);
  if (goods.choir) end(survey, 'choir');
  else if (!goods.upgrade && !goods.relic) discover(survey, site.title, parts.join(' · '), goods.fuel ? COLORS.fuel : COLORS.hull);
  survey.events.push({ kind: 'land' });
  return null;
}

function compass(angle) {
  const names = ['E', 'ESE', 'SE', 'SSE', 'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW', 'N', 'NNE', 'NE', 'ENE'];
  return names[(Math.round((angle / (Math.PI * 2)) * 16) + 16) % 16];
}

function readRelic(survey, body, at) {
  const choir = survey.reach.choir;
  const angle = Math.atan2(choir.y - at.y, choir.x - at.x);
  survey.bearings.push({ x: at.x, y: at.y, angle, from: body.name });
  const count = survey.bearings.length;
  if (count >= 2) choir.sighted = true;
  const total = relicCount(survey);
  note(survey, `Relic on ${body.name} sings a bearing: the signal lies ${compass(angle)} (${count}/${total}).`, COLORS.relic, '✧');
  discover(survey, 'Relic bearing read', count >= 2 ? 'bearings cross: the Choir is charted' : `the signal lies ${compass(angle)} · find another relic`, COLORS.relic);
}

/** Ends the survey: 'clock', 'lost', 'recall' or 'choir'. */
export function end(survey, why) {
  if (survey.ending) return;
  const home = Math.hypot(survey.ship.x, survey.ship.y) < 400;
  let kept = 0;
  if (why === 'choir' || (why === 'clock' && home)) kept = survey.carried;
  else if (why === 'clock' || why === 'recall') kept = Math.floor(survey.carried / 2);
  survey.banked += kept;
  survey.ending = { why, kept, lost: survey.carried - kept, day: Math.floor(surveyDay(survey)) };
  survey.carried = 0;
  survey.events.push({ kind: why === 'choir' ? 'victory' : 'ending' });
}

function sightAndVisit(survey) {
  const { ship, reach } = survey;
  const sight = nebulaAt(reach, ship.x, ship.y) ? REACH.sightRange / 2 : REACH.sightRange;
  for (const system of reach.systems) {
    const distance = Math.hypot(system.x - ship.x, system.y - ship.y);
    if (!system.sighted && distance < sight + system.star.radius * 6) system.sighted = true;
    const edge = system.planets[system.planets.length - 1].orbit + 120;
    if (!system.visited && distance < edge) {
      system.visited = true;
      survey.stats.visited += 1;
      const pay = Math.round(10 * depthPay(system.depth));
      survey.carried += pay;
      note(survey, `Entered ${system.name}, ${system.star.label} with ${system.planets.length} world${system.planets.length > 1 ? 's' : ''}. +${pay} data.`, COLORS.dim, '○');
    }
  }
  for (const body of [...reach.derelicts, reach.choir]) {
    if (!body.sighted && Math.hypot(body.x - ship.x, body.y - ship.y) < sight * 0.6) {
      body.sighted = true;
      note(survey, body.type === 'choir' ? 'Something vast is singing just ahead.' : `Sighted a faint beacon: ${body.name}.`, body.type === 'choir' ? COLORS.choir : COLORS.dim, '○');
    }
  }
}

/** One step of the whole survey under `controls`. */
export function stepSurvey(survey, controls, dt) {
  if (survey.ending) return;
  const ship = survey.ship;
  const before = { x: ship.x, y: ship.y };
  stepShip(ship, survey.reach, controls, survey.time, survey.events, dt);
  survey.time += dt;
  survey.stats.distance += Math.hypot(ship.x - before.x, ship.y - before.y);
  survey.stats.farthest = Math.max(survey.stats.farthest, Math.hypot(ship.x, ship.y));
  survey.sightTimer -= dt;
  if (survey.sightTimer <= 0) {
    survey.sightTimer = 0.25;
    sightAndVisit(survey);
    const last = survey.trail[survey.trail.length - 1];
    if (!last || Math.hypot(last.x - ship.x, last.y - ship.y) > 60) survey.trail.push({ x: ship.x, y: ship.y });
    if (survey.trail.length > 3000) survey.trail.shift();
  }
  for (const toast of survey.toasts) toast.age += dt;
  survey.toasts = survey.toasts.filter((t) => t.age < 3.6);
  survey.recall = controls.recall ? survey.recall + dt : 0;
  if (survey.recall > 1.5) end(survey, 'recall');
  if (ship.hull <= 0) end(survey, 'lost');
  if (daysLeft(survey) <= 0) end(survey, 'clock');
}

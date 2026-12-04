// The screenshot scenes behind ?shot=cover|chart|find|report. Each flies a real survey forward with
// the game's own rules (fly to a world, scan it, land where it pays), then freezes one frame, so a
// seed always gives the same picture and every number on it was earned by the rules.
import { STEP } from './config.js';
import { chartFrame } from './chart.js';
import { emitShipFx, stepFx } from './fx.js';
import { mouse } from './input.js';
import { allBodies, bodyPosition } from './galaxy.js';
import { makeRandom } from './random.js';
import { SITES, depthPay } from './sites.js';
import { land, newSurvey, stepScan, stepSurvey } from './survey.js';

const IDLE = { forward: false, back: false, left: 0, right: 0, boost: false, recall: false };

/** Flies (by hop) to `body`, scans it and, when `landing` and it pays, lands on it. */
function tour(survey, body, landing, hopSeconds, fuelSpent) {
  survey.time += hopSeconds;
  const ship = survey.ship;
  const at = bodyPosition(body, survey.time);
  const fromStar = body.type === 'planet' ? Math.atan2(at.y - body.system.y, at.x - body.system.x) : 0.6;
  const x = at.x + Math.cos(fromStar + 0.4) * (body.radius + 40);
  const y = at.y + Math.sin(fromStar + 0.4) * (body.radius + 40);
  survey.stats.distance += Math.hypot(x - ship.x, y - ship.y);
  ship.x = x;
  ship.y = y;
  ship.vx = at.vx;
  ship.vy = at.vy;
  ship.fuel = Math.max(8, ship.fuel - fuelSpent);
  survey.trail.push({ x: ship.x, y: ship.y });
  for (let step = 0; step < 20; step += 1) stepSurvey(survey, IDLE, STEP);
  for (let step = 0; step < 2000 && !body.scanned; step += 1) stepScan(survey, body, STEP);
  if (landing && SITES[body.site].land) {
    const now = bodyPosition(body, survey.time);
    ship.x = now.x + Math.cos(fromStar) * (body.radius + 30);
    ship.y = now.y + Math.sin(fromStar) * (body.radius + 30);
    ship.vx = now.vx;
    ship.vy = now.vy;
    land(survey);
  }
  survey.toasts.length = 0;
  survey.events.length = 0;
}

function homeRun(survey) {
  survey.time += 30;
  const ship = survey.ship;
  survey.stats.distance += Math.hypot(ship.x, ship.y);
  survey.trail.push({ x: 30, y: 30 });
  ship.x = 30;
  ship.y = 30;
  ship.vx = 0;
  ship.vy = 0;
  land(survey);
}

/** A survey some forty days in: the nearest systems toured, one trip home to bank, a relic read. */
function playedSurvey(seed, relicsToRead) {
  const survey = newSurvey(seed);
  const near = [...survey.reach.systems].sort((a, b) => a.depth - b.depth);
  for (const system of near.slice(0, 3)) for (const planet of system.planets) tour(survey, planet, true, 9, 7);
  homeRun(survey);
  const probe = [...survey.reach.derelicts].sort((a, b) => Math.hypot(a.x, a.y) - Math.hypot(b.x, b.y))[0];
  if (probe) tour(survey, probe, true, 14, 8);
  const relics = allBodies(survey.reach).filter((b) => b.site === 'relic').sort((a, b) => a.system.depth - b.system.depth);
  for (const relic of relics.slice(0, relicsToRead)) {
    for (const planet of relic.system.planets) if (planet !== relic) tour(survey, planet, true, 10, 9);
    tour(survey, relic, true, 12, 10);
  }
  return survey;
}

/**
 * The cover's moment: of the systems close enough to reach, the pair of worlds and the time (after
 * `from`) where they swing near each other with their star in the frame, a ringed or gas world
 * among them if it can be had.
 */
function coverMoment(survey, from) {
  let best = null;
  for (const system of survey.reach.systems) {
    if (system.depth > 0.75 || system.planets.length < 2) continue;
    for (let k = 0; k < 40; k += 1) {
      const time = from + k * 3;
      for (const a of system.planets) {
        for (const b of system.planets) {
          if (a === b || !(a.ringed || a.kind === 'gas')) continue;
          const pa = bodyPosition(a, time);
          const pb = bodyPosition(b, time);
          const apart = Math.hypot(pa.x - pb.x, pa.y - pb.y);
          const starOff = Math.hypot((pa.x + pb.x) / 2 - system.x, (pa.y + pb.y) / 2 - system.y);
          const score = (a.ringed ? 2 : 0) + (a.site !== 'barren' && a.site !== 'relic' ? 3 : 0) + system.planets.length * 0.3 - Math.abs(apart - 440) / 150 - Math.max(0, starOff - 600) / 150;
          if (!best || score > best.score) best = { score, system, ringed: a, target: b, time };
        }
      }
    }
  }
  return best;
}

function stageCover(app, seed) {
  const survey = playedSurvey(seed, 1);
  const { system, ringed, target, time } = coverMoment(survey, survey.time + 20);
  for (const planet of system.planets) if (planet !== ringed && planet !== target) tour(survey, planet, true, 0, 6);
  survey.time = Math.max(survey.time, time - 6);
  tour(survey, ringed, false, 6, 4);
  const at = bodyPosition(ringed, survey.time);
  target.scanned = false;
  target.claimed = false;
  const ship = survey.ship;
  const goal = bodyPosition(target, survey.time);
  const toGoal = Math.atan2(goal.y - at.y, goal.x - at.x);
  const gap = Math.min(Math.hypot(goal.x - at.x, goal.y - at.y) * 0.4, 260);
  ship.x = at.x + Math.cos(toGoal) * (ringed.radius + gap);
  ship.y = at.y + Math.sin(toGoal) * (ringed.radius + gap);
  ship.angle = toGoal - 0.35;
  ship.vx = Math.cos(ship.angle) * 140;
  ship.vy = Math.sin(ship.angle) * 140;
  ship.thrust = 0.6;
  survey.scan.target = target;
  survey.scan.progress = 0.62;
  const site = SITES[ringed.site];
  survey.toasts.push({ title: site.title, sub: `${ringed.name} · +${Math.round(site.scanData * depthPay(system.depth))} data${site.land ? ' · land [E]' : ''}`, color: '#b9a4ff', age: 1.1 });
  // Frame the two worlds and the ship, leaning toward the star, clear of the side panels.
  app.camera.x = (ship.x + at.x + goal.x + system.x * 0.5) / 3.5 + 150;
  app.camera.y = (ship.y + at.y + goal.y + system.y * 0.5) / 3.5 - 70;
  app.camera.zoom = Math.max(0.62, Math.min(1.1, 560 / Math.max(240, Math.hypot(goal.x - at.x, goal.y - at.y))));
  app.focus = target;
  app.survey = survey;
  app.screen = 'flight';
  warmExhaust(ship);
}

function warmExhaust(ship) {
  const rand = makeRandom(3);
  for (let step = 0; step < 30; step += 1) {
    emitShipFx(ship, [], rand, STEP);
    stepFx(STEP);
  }
}

function stageChart(app, seed, canvas) {
  const survey = playedSurvey(seed, 2);
  app.survey = survey;
  app.screen = 'chart';
  const choir = survey.reach.choir;
  app.waypoint = { x: choir.x * 0.97, y: choir.y * 0.97 };
  // Hover the last relic's system so the sidebar reads out its worlds.
  const read = survey.bearings[survey.bearings.length - 1];
  const system = survey.reach.systems.find((s) => s.planets.some((p) => p.name === read.from));
  [mouse.x, mouse.y] = chartFrame(canvas.width, canvas.height).toChart(system.x, system.y);
}

/** The approach to the Hollow Choir: charted by two bearings, its scan nearly read. */
function stageFind(app, seed) {
  const survey = playedSurvey(seed, 2);
  const choir = survey.reach.choir;
  const ship = survey.ship;
  const inward = Math.atan2(-choir.y, -choir.x);
  survey.time += 50;
  survey.stats.distance += Math.hypot(choir.x - ship.x, choir.y - ship.y);
  ship.x = choir.x + Math.cos(inward) * 330;
  ship.y = choir.y + Math.sin(inward) * 330;
  survey.trail.push({ x: ship.x, y: ship.y });
  ship.fuel = Math.max(12, ship.fuel - 30);
  for (let step = 0; step < 30; step += 1) stepSurvey(survey, IDLE, STEP);
  ship.angle = inward + Math.PI + 0.2;
  ship.vx = Math.cos(ship.angle) * 90;
  ship.vy = Math.sin(ship.angle) * 90;
  ship.thrust = 0.6;
  survey.scan.target = choir;
  survey.scan.progress = 0.8;
  survey.toasts.push({ title: 'The Hollow Choir', sub: 'the source of the signal · scanning', color: '#ff8de1', age: 1.2 });
  app.survey = survey;
  app.camera.x = (ship.x * 0.45 + choir.x * 0.55) + 90;
  app.camera.y = (ship.y * 0.45 + choir.y * 0.55) + 30;
  app.camera.zoom = 1.1;
  app.focus = choir;
  app.screen = 'flight';
  warmExhaust(ship);
}

function stageReport(app, seed) {
  const survey = playedSurvey(seed, 3);
  const choir = survey.reach.choir;
  tour(survey, choir, true, 40, 20);
  app.survey = survey;
  app.screen = 'report';
}

/** Sets `app` to the named scene and freezes it, then tells the screenshot tool it is ready. */
export function stageShot(app, name, seed, canvas) {
  if (name === 'cover') stageCover(app, seed);
  if (name === 'chart') stageChart(app, seed, canvas);
  if (name === 'find') stageFind(app, seed);
  if (name === 'report') stageReport(app, seed);
  if (name === 'title') app.survey.time = 3;
  app.frozen = true;
  requestAnimationFrame(() => requestAnimationFrame(() => { window.__shotReady = true; }));
}

// Headless rule checks for Lampmoth over many seeds: flight burns fuel and stays finite, every
// Reach holds three relics, reading two charts the Choir, and landing there ends the survey won.
//   node tools/sim-check.mjs
import assert from 'node:assert/strict';
import { STEP } from '../game/src/config.js';
import { allBodies, bodyPosition } from '../game/src/galaxy.js';
import { land, newSurvey, stepScan, stepSurvey } from '../game/src/survey.js';

const idle = { forward: false, back: false, left: 0, right: 0, boost: false, recall: false };

function arriveAndLand(survey, body) {
  const at = bodyPosition(body, survey.time);
  Object.assign(survey.ship, { x: at.x + body.radius + 30, y: at.y, vx: at.vx, vy: at.vy });
  for (let step = 0; step < 3000 && !body.scanned; step += 1) stepScan(survey, body, STEP);
  assert.ok(body.scanned, `${body.name} never finished scanning`);
  const now = bodyPosition(body, survey.time);
  Object.assign(survey.ship, { x: now.x + body.radius + 30, y: now.y, vx: now.vx, vy: now.vy });
  assert.equal(land(survey), null, `landing on ${body.name} refused`);
}

for (let seed = 1; seed <= 40; seed += 1) {
  const survey = newSurvey(seed);
  for (let step = 0; step < 600; step += 1) stepSurvey(survey, { ...idle, forward: true, boost: step < 120 }, STEP);
  const ship = survey.ship;
  assert.ok(Number.isFinite(ship.x) && Number.isFinite(ship.vx), 'ship position went bad');
  assert.ok(ship.fuel < ship.fuelMax, 'thrust burned no fuel');
}

for (let seed = 1; seed <= 40; seed += 1) {
  const survey = newSurvey(seed);
  const relics = allBodies(survey.reach).filter((b) => b.site === 'relic');
  assert.equal(relics.length, 3, `seed ${seed}: ${relics.length} relics`);
  arriveAndLand(survey, relics[0]);
  assert.equal(survey.reach.choir.sighted, false);
  arriveAndLand(survey, relics[1]);
  assert.equal(survey.reach.choir.sighted, true, 'two bearings should chart the Choir');
  const before = survey.carried;
  arriveAndLand(survey, survey.reach.choir);
  assert.equal(survey.ending?.why, 'choir');
  assert.ok(survey.banked >= before, 'the Choir should bank what was aboard');
}

// Running out the clock far from home keeps half the data aboard.
const late = newSurvey(5);
late.carried = 200;
late.ship.x = 5000;
late.time = 1e6;
stepSurvey(late, idle, STEP);
assert.equal(late.ending.why, 'clock');
assert.ok(late.ending.kept > 0 && late.ending.lost - late.ending.kept <= 1, 'half the data aboard should be kept');
console.log('sim-check: 40 seeds pass');

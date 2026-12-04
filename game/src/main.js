// Lampmoth's frame loop: the title, flight, the star chart and the survey report, stepped at a
// fixed rate and drawn to one full-window canvas. ?shot=<scene> stages a screenshot instead.
import { STEP } from './config.js';
import { startAudio, toggleMute, updateAudio } from './audio.js';
import { chartFrame, drawChart } from './chart.js';
import { drawFx, emitShipFx, shake, stepFx } from './fx.js';
import { endFrame, flightControls, listen, mouse, wasPressed } from './input.js';
import { makeRandom } from './random.js';
import { drawHud } from './render-hud.js';
import { drawSpace, makeView } from './render-space.js';
import { drawReport, drawTitle } from './screens.js';
import { stageShot } from './shots.js';
import { land, newSurvey, scanTargetAt, stepScan, stepSurvey } from './survey.js';

const canvas = document.getElementById('game');
const g = canvas.getContext('2d');
const status = document.getElementById('status');
const fxRand = makeRandom(7);

export const app = {
  screen: 'title',
  survey: newSurvey(Math.floor(Math.random() * 1e9)),
  camera: { x: 0, y: 0, zoom: 0.85, wantZoom: 0.85 },
  waypoint: null,
  message: '',
  messageAge: 0,
  focus: null,
  best: Number(localStorage.getItem('lampmoth-best') || 0),
  frozen: false,
};

function resize() {
  canvas.width = innerWidth;
  canvas.height = innerHeight;
}

function say(text) {
  if (status.textContent !== text) status.textContent = text;
}

function startSurvey() {
  app.survey = newSurvey(Math.floor(Math.random() * 1e9));
  app.camera.x = app.survey.ship.x;
  app.camera.y = app.survey.ship.y;
  app.waypoint = null;
  app.screen = 'flight';
}

export function flightView() {
  const { camera, survey } = app;
  const jolt = shake.amount;
  return makeView(camera.x + (Math.random() - 0.5) * jolt, camera.y + (Math.random() - 0.5) * jolt, camera.zoom, canvas.width, canvas.height);
}

function stepFlight(dt) {
  const survey = app.survey;
  const view = flightView();
  const [wx, wy] = view.toWorld(mouse.x, mouse.y);
  app.focus = scanTargetAt(survey, wx, wy);
  stepScan(survey, mouse.down ? app.focus : null, dt);
  stepSurvey(survey, flightControls(), dt);
  const ship = survey.ship;
  const lead = 0.35;
  app.camera.x += (ship.x + ship.vx * lead - app.camera.x) * Math.min(1, dt * 4);
  app.camera.y += (ship.y + ship.vy * lead - app.camera.y) * Math.min(1, dt * 4);
  app.camera.zoom += (app.camera.wantZoom - app.camera.zoom) * Math.min(1, dt * 5);
  emitShipFx(ship, survey.events, fxRand, dt);
  updateAudio(ship, survey.scan.target && !survey.scan.target.scanned && mouse.down ? survey.scan.progress : 0, survey.events);
  survey.events.length = 0;
  app.messageAge += dt;
  if (app.messageAge > 2.5) app.message = '';
  if (survey.ending) {
    app.best = Math.max(app.best, survey.banked);
    localStorage.setItem('lampmoth-best', String(app.best));
    app.screen = 'report';
    say(`Survey over: ${survey.banked} data banked.`);
  } else if (survey.toasts.length) say(`${survey.toasts[survey.toasts.length - 1].title}: ${survey.toasts[survey.toasts.length - 1].sub}`);
}

function handleKeys() {
  if (mouse.clicked || wasPressed('Enter') || wasPressed('KeyE') || wasPressed('KeyW')) startAudio();
  if (wasPressed('KeyN')) app.message = toggleMute() ? 'sound off' : 'sound on';
  if (app.screen === 'title' && (wasPressed('Enter') || wasPressed('Space') || mouse.clicked)) startSurvey();
  else if (app.screen === 'report' && wasPressed('Enter')) startSurvey();
  else if (app.screen === 'flight') {
    if (wasPressed('KeyM') || wasPressed('Tab')) app.screen = 'chart';
    if (wasPressed('KeyE')) {
      const refusal = land(app.survey);
      app.message = refusal ?? '';
      app.messageAge = 0;
    }
    if (mouse.wheel) app.camera.wantZoom = Math.min(1.5, Math.max(0.3, app.camera.wantZoom * (mouse.wheel > 0 ? 0.85 : 1.18)));
  } else if (app.screen === 'chart') {
    if (wasPressed('KeyM') || wasPressed('Tab') || wasPressed('Escape')) app.screen = 'flight';
    if (mouse.clicked) {
      const [x, y] = chartFrame(canvas.width, canvas.height).toWorld(mouse.x, mouse.y);
      app.waypoint = { x, y };
    }
  }
}

/** Draws the current screen. */
export function render() {
  const { survey } = app;
  const w = canvas.width;
  const h = canvas.height;
  if (app.screen === 'title') drawTitle(g, survey, w, h, app.best);
  else if (app.screen === 'chart') drawChart(g, survey, w, h, app.waypoint, mouse);
  else if (app.screen === 'report') drawReport(g, survey, w, h, app.best);
  else {
    const view = flightView();
    drawSpace(g, view, survey, app.focus);
    drawFx(g, view);
    drawHud(g, survey, view, app.focus, app.waypoint, app.message);
  }
}

let last = performance.now();
let spare = 0;
function frame(now) {
  spare = Math.min(0.25, spare + (now - last) / 1000);
  last = now;
  if (!app.frozen) {
    handleKeys();
    while (spare >= STEP) {
      if (app.screen === 'flight') stepFlight(STEP);
      else if (app.screen === 'title') app.survey.time += STEP;
      stepFx(STEP);
      spare -= STEP;
    }
    endFrame();
  }
  render();
  requestAnimationFrame(frame);
}

resize();
addEventListener('resize', resize);
listen(canvas);
const shot = new URLSearchParams(location.search).get('shot');
if (shot) stageShot(app, shot, Number(new URLSearchParams(location.search).get('seed') || 1), canvas);
say('Lampmoth: click or press Enter to undock.');
requestAnimationFrame(frame);

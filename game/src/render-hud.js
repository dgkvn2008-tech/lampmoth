// The cockpit overlay: fuel, hull, clock and data gauges, the survey log, the short-range radar,
// what the cursor is pointing at, landing prompts, warnings and the discovery cards.
import { CLOCK, COLORS, LANDING } from './config.js';
import { bodyPosition } from './galaxy.js';
import { SITES } from './sites.js';
import { daysLeft, landingSpot, relicCount, surveyDay } from './survey.js';

export const FONT = 'ui-monospace, "Cascadia Mono", Consolas, monospace';

export function panel(g, x, y, w, h) {
  g.fillStyle = 'rgba(10,10,18,0.78)';
  g.fillRect(x, y, w, h);
  g.strokeStyle = 'rgba(233,220,192,0.28)';
  g.lineWidth = 1;
  g.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
  g.fillStyle = COLORS.lamp;
  g.fillRect(x, y, 14, 2);
  g.fillRect(x, y, 2, 14);
}

/** Splits `text` into lines no wider than `width` pixels in the current font. */
export function wrap(g, text, width) {
  const lines = [];
  let line = '';
  for (const word of text.split(' ')) {
    const next = line ? `${line} ${word}` : word;
    if (g.measureText(next).width > width && line) {
      lines.push(line);
      line = word;
    } else line = next;
  }
  if (line) lines.push(line);
  return lines;
}

function gauge(g, x, y, w, label, value, max, color, warn) {
  g.font = `11px ${FONT}`;
  g.fillStyle = COLORS.dim;
  g.textAlign = 'left';
  g.fillText(label, x, y);
  g.textAlign = 'right';
  g.fillStyle = warn ? COLORS.danger : COLORS.hud;
  g.font = `bold 13px ${FONT}`;
  g.fillText(`${Math.ceil(value)} / ${Math.round(max)}`, x + w, y);
  g.fillStyle = 'rgba(233,220,192,0.12)';
  g.fillRect(x, y + 5, w, 8);
  g.fillStyle = warn ? COLORS.danger : color;
  g.fillRect(x, y + 5, (w * Math.max(0, value)) / max, 8);
  g.fillStyle = 'rgba(0,0,0,0.35)';
  for (let tick = 1; tick < 10; tick += 1) g.fillRect(x + (w * tick) / 10, y + 5, 1, 8);
}

function drawGauges(g, survey) {
  const { ship } = survey;
  panel(g, 16, 16, 300, 176);
  g.textAlign = 'left';
  g.fillStyle = COLORS.lamp;
  g.font = `bold 15px ${FONT}`;
  g.fillText('LAMPMOTH', 30, 40);
  g.fillStyle = COLORS.dim;
  g.font = `11px ${FONT}`;
  g.fillText(`${Math.round(Math.hypot(ship.vx, ship.vy))} u/s`, 130, 40);
  g.textAlign = 'right';
  g.fillText(`${Math.round(Math.hypot(ship.x, ship.y) / 100) / 10}k from Tender`, 302, 40);
  gauge(g, 30, 64, 272, 'FUEL', ship.fuel, ship.fuelMax, COLORS.fuel, ship.fuel < ship.fuelMax * 0.2);
  gauge(g, 30, 96, 272, 'HULL', ship.hull, ship.hullMax, COLORS.hull, ship.hull < ship.hullMax * 0.25);
  const left = daysLeft(survey);
  gauge(g, 30, 128, 272, 'DAY', surveyDay(survey), CLOCK.surveyDays, '#d9c48f', left < 20);
  g.textAlign = 'left';
  g.font = `11px ${FONT}`;
  g.fillStyle = COLORS.dim;
  g.fillText('DATA', 30, 166);
  g.font = `bold 15px ${FONT}`;
  g.fillStyle = COLORS.data;
  g.fillText(`${survey.carried} aboard`, 30, 183);
  g.fillStyle = COLORS.hull;
  g.textAlign = 'right';
  g.fillText(`${survey.banked} banked`, 302, 183);
}

function drawLog(g, survey, w) {
  const x = w - 376;
  const width = 360;
  panel(g, x, 16, width, 318);
  g.textAlign = 'left';
  g.font = `bold 13px ${FONT}`;
  g.fillStyle = COLORS.lamp;
  g.fillText('SURVEY LOG', x + 14, 38);
  g.font = `11px ${FONT}`;
  g.fillStyle = COLORS.dim;
  g.textAlign = 'right';
  g.fillText(`relics ${survey.bearings.length}/${relicCount(survey)} · worlds ${survey.stats.scans}`, x + width - 14, 38);
  g.textAlign = 'left';
  let y = 60;
  for (const entry of survey.log) {
    g.font = `12px ${FONT}`;
    const lines = wrap(g, entry.text, width - 78);
    if (y + lines.length * 15 > 326) break;
    g.fillStyle = COLORS.dim;
    g.fillText(`D${String(entry.day).padStart(3, '0')}`, x + 14, y);
    g.fillStyle = entry.color;
    g.fillText(entry.mark, x + 52, y);
    for (const line of lines) {
      g.fillText(line, x + 66, y);
      y += 15;
    }
    y += 5;
  }
}

function drawRadar(g, survey, h) {
  const cx = 110;
  const cy = h - 110;
  const r = 90;
  const scale = r / 3000;
  const { ship, reach } = survey;
  g.fillStyle = 'rgba(10,10,18,0.78)';
  g.beginPath();
  g.arc(cx, cy, r, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = 'rgba(233,220,192,0.3)';
  g.stroke();
  g.strokeStyle = 'rgba(233,220,192,0.1)';
  g.beginPath();
  g.arc(cx, cy, r / 2, 0, Math.PI * 2);
  g.stroke();
  g.save();
  g.beginPath();
  g.arc(cx, cy, r, 0, Math.PI * 2);
  g.clip();
  const dot = (x, y, size, color) => {
    g.fillStyle = color;
    g.beginPath();
    g.arc(cx + (x - ship.x) * scale, cy + (y - ship.y) * scale, size, 0, Math.PI * 2);
    g.fill();
  };
  for (const system of reach.systems) {
    if (!system.sighted) continue;
    dot(system.x, system.y, 3.5, system.star.color);
    for (const planet of system.planets) {
      const at = bodyPosition(planet, survey.time);
      dot(at.x, at.y, 1.6, planet.scanned ? (planet.claimed ? COLORS.dim : COLORS.data) : 'rgba(233,220,192,0.6)');
    }
  }
  for (const derelict of reach.derelicts) if (derelict.sighted) dot(derelict.x, derelict.y, 2, COLORS.lamp);
  if (reach.choir.sighted) dot(reach.choir.x, reach.choir.y, 4, COLORS.choir);
  dot(0, 0, 3, COLORS.hull);
  g.restore();
  g.save();
  g.translate(cx, cy);
  g.rotate(ship.angle);
  g.fillStyle = COLORS.lamp;
  g.beginPath();
  g.moveTo(7, 0);
  g.lineTo(-5, -4);
  g.lineTo(-5, 4);
  g.fill();
  g.restore();
  g.font = `10px ${FONT}`;
  g.fillStyle = COLORS.dim;
  g.textAlign = 'center';
  g.fillText('RADAR 3k', cx, cy + r + 13);
}

function edgeArrow(g, w, h, view, x, y, color, label) {
  const [sx, sy] = view.toScreen(x, y);
  if (sx > 40 && sx < w - 40 && sy > 40 && sy < h - 40) return;
  const angle = Math.atan2(sy - h / 2, sx - w / 2);
  const reachX = w / 2 - 50;
  const reachY = h / 2 - 50;
  const t = Math.min(reachX / Math.abs(Math.cos(angle) || 1e-6), reachY / Math.abs(Math.sin(angle) || 1e-6));
  const ax = w / 2 + Math.cos(angle) * t;
  const ay = h / 2 + Math.sin(angle) * t;
  g.save();
  g.translate(ax, ay);
  g.rotate(angle);
  g.fillStyle = color;
  g.beginPath();
  g.moveTo(10, 0);
  g.lineTo(-6, -7);
  g.lineTo(-6, 7);
  g.fill();
  g.restore();
  g.font = `10px ${FONT}`;
  g.textAlign = 'center';
  g.fillStyle = color;
  g.fillText(label, ax - Math.cos(angle) * 22, ay - Math.sin(angle) * 22 + 3);
}

function describeTarget(survey, body) {
  const kind = body.type === 'planet' ? `${body.kind} world` : body.type === 'choir' ? 'signal source' : 'derelict';
  if (!body.scanned) return [`${body.name} · ${kind}`, 'hold left mouse to scan'];
  const site = SITES[body.site];
  return [`${body.name} · ${site.title}`, body.claimed ? 'surveyed' : site.land ? 'scanned · fly close and land [E]' : 'scanned · nothing to land for'];
}

function drawPrompts(g, survey, focus, w, h, message) {
  const lines = [];
  if (focus) lines.push(...describeTarget(survey, focus));
  const spot = landingSpot(survey);
  if (spot?.tender) lines.push('[E] dock at the Tender: bank data, refuel');
  else if (spot?.body?.scanned && !spot.body.claimed && SITES[spot.body.site].land) {
    lines.push(spot.slowEnough ? `[E] land on ${spot.body.name}` : `match its drift to land (under ${LANDING.maxSpeed} u/s)`);
  }
  if (message) lines.push(message);
  if (survey.ship.heat > 0) lines.push('HULL HEATING: pull out of the corona');
  else if (survey.ship.scoop > 0) lines.push('scooping fuel from the corona');
  if (survey.ship.fuel <= 0) lines.push('TANKS DRY: drift to a star to scoop, or hold R to recall');
  if (survey.recall > 0) lines.push(`recalling... ${Math.round((survey.recall / 1.5) * 100)}%`);
  if (lines.length === 0) return;
  g.font = `13px ${FONT}`;
  const width = Math.max(...lines.map((line) => g.measureText(line).width)) + 32;
  const top = h - 30 - lines.length * 18;
  panel(g, w / 2 - width / 2, top - 6, width, lines.length * 18 + 14);
  g.textAlign = 'center';
  lines.forEach((line, index) => {
    g.fillStyle = /HEAT|DRY/.test(line) ? COLORS.danger : index === 0 && focus ? COLORS.lamp : COLORS.hud;
    g.fillText(line, w / 2, top + 12 + index * 18);
  });
}

function drawToasts(g, survey, w) {
  const toast = survey.toasts[survey.toasts.length - 1];
  if (!toast) return;
  const enter = Math.min(1, toast.age * 4);
  const leave = Math.min(1, (3.6 - toast.age) * 3);
  const alpha = Math.min(enter, leave);
  const y = 26 + (1 - enter) * -30;
  g.globalAlpha = alpha;
  g.font = `bold 22px ${FONT}`;
  const width = Math.max(380, g.measureText(toast.title).width + 60);
  panel(g, w / 2 - width / 2, y, width, 74);
  g.fillStyle = toast.color;
  g.fillRect(w / 2 - width / 2, y + 72, width * Math.min(1, toast.age / 0.6), 2);
  g.textAlign = 'center';
  g.font = `11px ${FONT}`;
  g.fillStyle = COLORS.dim;
  g.fillText('DISCOVERY', w / 2, y + 18);
  g.font = `bold 22px ${FONT}`;
  g.fillStyle = toast.color;
  g.fillText(toast.title, w / 2, y + 44);
  g.font = `12px ${FONT}`;
  g.fillStyle = COLORS.hud;
  g.fillText(toast.sub, w / 2, y + 62);
  g.globalAlpha = 1;
}

function drawKeys(g, w, h) {
  g.font = `11px ${FONT}`;
  g.textAlign = 'right';
  g.fillStyle = 'rgba(233,220,192,0.5)';
  g.fillText('W thrust · Shift boost · A/D turn · S retro · mouse: scan · E land · M chart · wheel zoom · R recall', w - 16, h - 14);
}

/** The whole cockpit for one frame. */
export function drawHud(g, survey, view, focus, waypoint, message) {
  const { w, h } = view;
  edgeArrow(g, w, h, view, 0, 0, COLORS.hull, 'TENDER');
  if (waypoint) edgeArrow(g, w, h, view, waypoint.x, waypoint.y, COLORS.lamp, 'MARK');
  if (survey.reach.choir.sighted) edgeArrow(g, w, h, view, survey.reach.choir.x, survey.reach.choir.y, COLORS.choir, 'CHOIR');
  drawGauges(g, survey);
  drawLog(g, survey, w);
  drawRadar(g, survey, h);
  drawPrompts(g, survey, focus, w, h, message);
  drawToasts(g, survey, w);
  drawKeys(g, w, h);
}

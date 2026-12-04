// The title screen and the survey report at the end: what was found, what was banked, and the
// route flown, drawn over the chart of the Reach.
import { COLORS, REACH } from './config.js';
import { drawChartMap } from './chart.js';
import { FONT, panel, wrap } from './render-hud.js';
import { drawShip, drawSpace, makeView } from './render-space.js';

const ENDINGS = {
  choir: ['THE CHOIR ANSWERS', 'You reached the Hollow Choir. Its song carried every byte aboard home to the Tender.'],
  clock: ['SURVEY TIME IS UP', 'Day 150. The Tender called the Lampmoth home.'],
  recall: ['RECALLED', 'You called the Tender for a tow. Half the data aboard survived the haul.'],
  lost: ['LAMPMOTH LOST', 'The hull gave out. Only what was banked at the Tender is kept.'],
};

/** The title: a live view of the nearest system with the ship parked before it. */
export function drawTitle(g, survey, w, h, best) {
  const system = survey.reach.systems[0];
  const view = makeView(system.x, system.y + 120, 0.9, w, h);
  drawSpace(g, view, { ...survey, ship: { ...survey.ship, x: -1e9, y: -1e9 } }, null);
  g.fillStyle = 'rgba(5,6,13,0.55)';
  g.fillRect(0, 0, w, h);
  drawShip(g, w / 2, h / 2 - 40, -Math.PI / 2 + Math.sin(survey.time * 0.6) * 0.08, 3.4, { thrust: 0.5, scoop: 0.6 + Math.sin(survey.time * 2) * 0.4 });
  g.textAlign = 'center';
  g.fillStyle = COLORS.lamp;
  g.font = `bold 64px ${FONT}`;
  g.fillText('LAMPMOTH', w / 2, h / 2 + 110);
  g.fillStyle = COLORS.hud;
  g.font = `18px ${FONT}`;
  g.fillText('a survey of the Umber Reach', w / 2, h / 2 + 142);
  g.font = `13px ${FONT}`;
  g.fillStyle = COLORS.dim;
  const lines = [
    'Fly out from the Tender, scan worlds, land on what is worth it, and bank your data before day 150.',
    'Scoop fuel from stars, but not too close. Three relic beacons point toward the Hollow Choir.',
  ];
  lines.forEach((line, index) => g.fillText(line, w / 2, h / 2 + 186 + index * 20));
  g.fillStyle = COLORS.hud;
  g.font = `bold 16px ${FONT}`;
  g.fillText(Math.sin(survey.time * 3) > -0.4 ? 'click or press Enter to undock' : '', w / 2, h / 2 + 250);
  if (best > 0) {
    g.font = `12px ${FONT}`;
    g.fillStyle = COLORS.data;
    g.fillText(`best survey: ${best} data banked`, w / 2, h / 2 + 276);
  }
}

/** The report once the survey ends. */
export function drawReport(g, survey, w, h, best) {
  g.fillStyle = '#04050b';
  g.fillRect(0, 0, w, h);
  const size = Math.min(w * 0.5, h - 40);
  const scale = size / (REACH.radius * 2.25);
  const cx = 20 + size / 2;
  const cy = h / 2;
  drawChartMap(g, survey, { scale, cx, cy, toChart: (x, y) => [cx + x * scale, cy + y * scale] }, null, null);
  const ending = survey.ending;
  const [title, story] = ENDINGS[ending.why];
  const x = size + 50;
  const width = w - x - 24;
  panel(g, x, 20, width, h - 40);
  g.textAlign = 'left';
  g.fillStyle = COLORS.dim;
  g.font = `12px ${FONT}`;
  g.fillText(`SURVEY REPORT · DAY ${ending.day}`, x + 20, 48);
  g.fillStyle = ending.why === 'lost' ? COLORS.danger : ending.why === 'choir' ? COLORS.choir : COLORS.lamp;
  g.font = `bold 30px ${FONT}`;
  g.fillText(title, x + 20, 88);
  g.font = `13px ${FONT}`;
  g.fillStyle = COLORS.hud;
  wrap(g, story, width - 40).forEach((line, index) => g.fillText(line, x + 20, 114 + index * 18));
  g.font = `bold 40px ${FONT}`;
  g.fillStyle = COLORS.data;
  g.fillText(`${survey.banked}`, x + 20, 186);
  g.font = `13px ${FONT}`;
  g.fillStyle = COLORS.dim;
  g.fillText(`data banked${ending.lost ? ` · ${ending.lost} lost` : ''}${best > 0 ? ` · best ${best}` : ''}`, x + 20, 206);
  const stats = [
    `systems visited ${survey.stats.visited} · worlds scanned ${survey.stats.scans} · landings ${survey.stats.landings}`,
    `relic bearings ${survey.bearings.length} · upgrades ${survey.upgrades.length} · flown ${(survey.stats.distance / 1000).toFixed(1)}k`,
  ];
  stats.forEach((line, index) => g.fillText(line, x + 20, 232 + index * 18));
  g.fillStyle = COLORS.lamp;
  g.font = `bold 13px ${FONT}`;
  g.fillText('FINDS', x + 20, 284);
  let y = 304;
  g.font = `12px ${FONT}`;
  for (const entry of survey.log.filter((e) => '◈✦✧▼'.includes(e.mark))) {
    const lines = wrap(g, entry.text, width - 90);
    if (y + lines.length * 15 > h - 70) break;
    g.fillStyle = COLORS.dim;
    g.fillText(`D${String(entry.day).padStart(3, '0')}`, x + 20, y);
    g.fillStyle = entry.color;
    for (const line of lines) {
      g.fillText(line, x + 66, y);
      y += 15;
    }
    y += 4;
  }
  g.textAlign = 'center';
  g.fillStyle = COLORS.hud;
  g.font = `bold 14px ${FONT}`;
  g.fillText('press Enter for a new Reach', x + width / 2, h - 40);
}

// The star chart (M): the whole Reach as charted so far. Sighted stars with their names, visited
// systems ringed, what each world's scan found, relic bearings drawn across the dark and, once two
// cross, the Hollow Choir. A click sets a mark the cockpit points to.
import { COLORS, REACH } from './config.js';
import { FONT, panel, wrap } from './render-hud.js';
import { SITES } from './sites.js';
import { drawShip } from './render-space.js';
import { relicCount } from './survey.js';

export function chartFrame(w, h) {
  const scale = Math.min(w - 420, h - 40) / (REACH.radius * 2.05);
  const cx = (w - 380) / 2 + 10;
  const cy = h / 2;
  return { scale, cx, cy, toChart: (x, y) => [cx + x * scale, cy + y * scale], toWorld: (sx, sy) => [(sx - cx) / scale, (sy - cy) / scale] };
}

/** The sighted system nearest the chart point, within a few pixels. */
export function systemAtChart(survey, frame, sx, sy) {
  let best = null;
  for (const system of survey.reach.systems) {
    if (!system.sighted) continue;
    const [x, y] = frame.toChart(system.x, system.y);
    const d = Math.hypot(x - sx, y - sy);
    if (d < 18 && (!best || d < best.d)) best = { system, d };
  }
  return best?.system ?? null;
}

function drawGrid(g, frame) {
  g.strokeStyle = 'rgba(233,220,192,0.06)';
  g.lineWidth = 1;
  for (let ring = 2000; ring <= REACH.radius + 1200; ring += 2000) {
    g.beginPath();
    g.arc(frame.cx, frame.cy, ring * frame.scale, 0, Math.PI * 2);
    g.stroke();
  }
  g.font = `10px ${FONT}`;
  g.fillStyle = 'rgba(233,220,192,0.25)';
  g.textAlign = 'left';
  for (let ring = 2000; ring <= REACH.radius; ring += 2000) g.fillText(`${ring / 1000}k`, frame.cx + ring * frame.scale + 3, frame.cy - 3);
}

function drawBearings(g, frame, survey) {
  for (const bearing of survey.bearings) {
    const [x, y] = frame.toChart(bearing.x, bearing.y);
    const far = REACH.radius * 2.2 * frame.scale;
    g.strokeStyle = 'rgba(126,240,255,0.55)';
    g.lineWidth = 1.5;
    g.setLineDash([8, 6]);
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + Math.cos(bearing.angle) * far, y + Math.sin(bearing.angle) * far);
    g.stroke();
    g.setLineDash([]);
    g.fillStyle = COLORS.relic;
    g.beginPath();
    g.arc(x, y, 4, 0, Math.PI * 2);
    g.fill();
  }
  const choir = survey.reach.choir;
  if (choir.sighted) {
    const [x, y] = frame.toChart(choir.x, choir.y);
    g.strokeStyle = COLORS.choir;
    g.lineWidth = 2;
    g.beginPath();
    g.arc(x, y, 9 + Math.sin(survey.time * 3) * 2, 0, Math.PI * 2);
    g.stroke();
    g.fillStyle = COLORS.choir;
    g.font = `bold 12px ${FONT}`;
    g.textAlign = 'center';
    g.fillText('THE HOLLOW CHOIR', x, y - 16);
  }
}

function drawSystems(g, frame, survey, hover) {
  for (const cloud of survey.reach.nebulae) {
    const [x, y] = frame.toChart(cloud.x, cloud.y);
    const glow = g.createRadialGradient(x, y, 0, x, y, cloud.radius * frame.scale);
    glow.addColorStop(0, `rgba(${cloud.tint},0.22)`);
    glow.addColorStop(1, `rgba(${cloud.tint},0)`);
    g.fillStyle = glow;
    g.beginPath();
    g.arc(x, y, cloud.radius * frame.scale, 0, Math.PI * 2);
    g.fill();
  }
  for (const system of survey.reach.systems) {
    if (!system.sighted) continue;
    const [x, y] = frame.toChart(system.x, system.y);
    const r = 2.5 + system.star.radius / 40;
    g.fillStyle = system.star.color;
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    g.fill();
    const scanned = system.planets.filter((p) => p.scanned).length;
    if (system.visited) {
      g.strokeStyle = scanned === system.planets.length ? COLORS.hull : 'rgba(233,220,192,0.5)';
      g.lineWidth = 1;
      g.beginPath();
      g.arc(x, y, r + 5, 0, Math.PI * 2);
      g.stroke();
    }
    g.font = `${system === hover ? 'bold ' : ''}11px ${FONT}`;
    g.fillStyle = system === hover ? COLORS.lamp : COLORS.dim;
    g.textAlign = 'center';
    g.fillText(system.name, x, y + r + 16);
    if (system.planets.some((p) => p.site === 'relic' && p.scanned && !p.claimed)) {
      g.fillStyle = COLORS.relic;
      g.fillText('✧ relic', x, y - r - 8);
    }
  }
  for (const derelict of survey.reach.derelicts) {
    if (!derelict.sighted) continue;
    const [x, y] = frame.toChart(derelict.x, derelict.y);
    g.fillStyle = derelict.claimed ? COLORS.dim : COLORS.lamp;
    g.fillRect(x - 2.5, y - 2.5, 5, 5);
  }
}

function drawRoute(g, frame, survey, waypoint) {
  g.strokeStyle = 'rgba(255,207,107,0.6)';
  g.lineWidth = 1.5;
  g.beginPath();
  for (const point of survey.trail) g.lineTo(...frame.toChart(point.x, point.y));
  g.lineTo(...frame.toChart(survey.ship.x, survey.ship.y));
  g.stroke();
  const [tx, ty] = frame.toChart(0, 0);
  g.fillStyle = COLORS.hull;
  g.beginPath();
  g.arc(tx, ty, 5, 0, Math.PI * 2);
  g.fill();
  g.font = `bold 11px ${FONT}`;
  g.textAlign = 'center';
  g.fillText('TENDER', tx, ty + 18);
  const [sx, sy] = frame.toChart(survey.ship.x, survey.ship.y);
  g.strokeStyle = 'rgba(233,220,192,0.15)';
  g.beginPath();
  g.arc(sx, sy, REACH.sightRange * frame.scale, 0, Math.PI * 2);
  g.stroke();
  drawShip(g, sx, sy, survey.ship.angle, 0.7, survey.ship);
  if (waypoint) {
    const [wx, wy] = frame.toChart(waypoint.x, waypoint.y);
    g.strokeStyle = COLORS.lamp;
    g.lineWidth = 1.5;
    g.beginPath();
    g.moveTo(wx - 7, wy);
    g.lineTo(wx + 7, wy);
    g.moveTo(wx, wy - 7);
    g.lineTo(wx, wy + 7);
    g.stroke();
    g.setLineDash([4, 6]);
    g.beginPath();
    g.moveTo(sx, sy);
    g.lineTo(wx, wy);
    g.stroke();
    g.setLineDash([]);
    const distance = Math.hypot(waypoint.x - survey.ship.x, waypoint.y - survey.ship.y);
    g.fillStyle = COLORS.lamp;
    g.font = `11px ${FONT}`;
    g.fillText(`${(distance / 1000).toFixed(1)}k`, wx, wy - 12);
  }
}

function drawSidebar(g, survey, w, h, hover) {
  const x = w - 376;
  panel(g, x, 16, 360, h - 32);
  g.textAlign = 'left';
  g.font = `bold 15px ${FONT}`;
  g.fillStyle = COLORS.lamp;
  g.fillText('STAR CHART · UMBER REACH', x + 16, 42);
  g.font = `12px ${FONT}`;
  const sighted = survey.reach.systems.filter((s) => s.sighted).length;
  const rows = [
    [`systems sighted ${sighted}/${survey.reach.systems.length} · visited ${survey.stats.visited}`, COLORS.hud],
    [`worlds scanned ${survey.stats.scans} · landings ${survey.stats.landings}`, COLORS.hud],
    [`relic bearings ${survey.bearings.length}/${relicCount(survey)}`, COLORS.relic],
    [`data aboard ${survey.carried} · banked ${survey.banked}`, COLORS.data],
    [`farthest out ${(survey.stats.farthest / 1000).toFixed(1)}k · flown ${(survey.stats.distance / 1000).toFixed(1)}k`, COLORS.dim],
  ];
  rows.forEach(([text, color], index) => {
    g.fillStyle = color;
    g.fillText(text, x + 16, 70 + index * 18);
  });
  let y = 180;
  g.fillStyle = COLORS.dim;
  g.fillText(hover ? `${hover.name} · ${hover.star.label}` : 'hover a star to read its worlds', x + 16, y);
  y += 22;
  if (hover) {
    for (const planet of hover.planets) {
      g.fillStyle = planet.scanned ? (planet.claimed ? COLORS.dim : planet.site === 'relic' ? COLORS.relic : COLORS.data) : COLORS.hud;
      const found = planet.scanned ? SITES[planet.site].title + (planet.claimed ? ' (done)' : '') : 'unscanned';
      g.fillText(`${planet.name.split(' ').pop().padEnd(4)} ${planet.kind.padEnd(7)} ${found}`, x + 16, y);
      y += 18;
    }
    if (hover.belt) {
      g.fillStyle = COLORS.danger;
      g.fillText('asteroid belt: fly the gaps', x + 16, y);
      y += 18;
    }
  }
  // The latest finds, as far down as the panel allows.
  y += 14;
  g.fillStyle = COLORS.lamp;
  g.font = `bold 12px ${FONT}`;
  g.fillText('LATEST FINDS', x + 16, y);
  y += 20;
  g.font = `12px ${FONT}`;
  for (const entry of survey.log.filter((e) => '◈✦✧▼'.includes(e.mark))) {
    const lines = wrap(g, entry.text, 290);
    if (y + lines.length * 15 > h - 110) break;
    g.fillStyle = COLORS.dim;
    g.fillText(`D${String(entry.day).padStart(3, '0')}`, x + 16, y);
    g.fillStyle = entry.color;
    for (const line of lines) {
      g.fillText(line, x + 56, y);
      y += 15;
    }
    y += 4;
  }
  g.fillStyle = COLORS.dim;
  g.font = `11px ${FONT}`;
  const tips = ['click: set a mark · M or Esc: back to flight', 'rings: visited · teal: every world scanned', 'cyan: relic bearings; two cross at the Choir', 'the far Reach pays more, the Tender is far'];
  tips.forEach((tip, index) => g.fillText(tip, x + 16, h - 92 + index * 16));
}

/** The map alone, in `frame`: also the survey report's thumbnail. */
export function drawChartMap(g, survey, frame, hover, waypoint) {
  drawGrid(g, frame);
  drawSystems(g, frame, survey, hover);
  drawBearings(g, frame, survey);
  drawRoute(g, frame, survey, waypoint);
}

export function drawChart(g, survey, w, h, waypoint, mouse) {
  g.fillStyle = '#04050b';
  g.fillRect(0, 0, w, h);
  const frame = chartFrame(w, h);
  const hover = systemAtChart(survey, frame, mouse.x, mouse.y);
  drawChartMap(g, survey, frame, hover, waypoint);
  drawSidebar(g, survey, w, h, hover);
}

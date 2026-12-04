// Draws the Reach around the ship: parallax starfield, nebulae, stars with their coronas and scoop
// bands, orbit lines, belts, lit worlds with rings, drifting probes, the Tender, the Hollow Choir,
// the route behind and the Lampmoth itself with its scan beam.
import { COLORS, STAR } from './config.js';
import { bodyPosition } from './galaxy.js';
import { planetSurface } from './paint-planet.js';
import { makeRandom } from './random.js';
import { rockPosition } from './ship.js';

/** A camera on the world: centre, zoom and the canvas size, with conversions both ways. */
export function makeView(x, y, zoom, w, h) {
  return {
    x, y, zoom, w, h,
    toScreen: (wx, wy) => [(wx - x) * zoom + w / 2, (wy - y) * zoom + h / 2],
    toWorld: (sx, sy) => [(sx - w / 2) / zoom + x, (sy - h / 2) / zoom + y],
    sees: (wx, wy, r) => Math.abs(wx - x) * zoom < w / 2 + r * zoom + 40 && Math.abs(wy - y) * zoom < h / 2 + r * zoom + 40,
  };
}

const STAR_LAYERS = [0.08, 0.2, 0.45].map((depth, layer) => {
  const rand = makeRandom(91 + layer);
  const points = [];
  for (let index = 0; index < 160; index += 1) points.push({ x: rand() * 1400, y: rand() * 1400, b: 0.25 + rand() * 0.75, tint: rand() });
  return { depth, points };
});

function drawStarfield(g, view, time) {
  g.fillStyle = COLORS.space;
  g.fillRect(0, 0, view.w, view.h);
  for (const layer of STAR_LAYERS) {
    const ox = -view.x * layer.depth;
    const oy = -view.y * layer.depth;
    for (const p of layer.points) {
      const sx = ((((p.x + ox) % 1400) + 1400) % 1400) * (view.w / 1400 + 0.0001);
      const sy = ((((p.y + oy) % 1400) + 1400) % 1400) * (view.h / 1400 + 0.0001);
      const twinkle = 0.75 + 0.25 * Math.sin(time * 2 + p.x);
      g.fillStyle = p.tint > 0.85 ? `rgba(255,200,160,${p.b * twinkle})` : p.tint < 0.15 ? `rgba(170,200,255,${p.b * twinkle})` : `rgba(235,230,220,${p.b * twinkle * 0.8})`;
      const size = layer.depth > 0.4 ? 2 : 1.2;
      g.fillRect(sx, sy, size, size);
    }
  }
}

function drawNebulae(g, view, reach) {
  for (const cloud of reach.nebulae) {
    if (!view.sees(cloud.x, cloud.y, cloud.radius)) continue;
    const rand = makeRandom(cloud.puffs);
    for (let index = 0; index < 9; index += 1) {
      const px = cloud.x + (rand() - 0.5) * cloud.radius * 1.1;
      const py = cloud.y + (rand() - 0.5) * cloud.radius * 1.1;
      const pr = cloud.radius * (0.35 + rand() * 0.4);
      const [sx, sy] = view.toScreen(px, py);
      const glow = g.createRadialGradient(sx, sy, 0, sx, sy, pr * view.zoom);
      glow.addColorStop(0, `rgba(${cloud.tint},0.16)`);
      glow.addColorStop(1, `rgba(${cloud.tint},0)`);
      g.fillStyle = glow;
      g.fillRect(sx - pr * view.zoom, sy - pr * view.zoom, pr * 2 * view.zoom, pr * 2 * view.zoom);
    }
  }
}

function drawStar(g, view, system, time) {
  const star = system.star;
  const [sx, sy] = view.toScreen(system.x, system.y);
  const r = star.radius * view.zoom;
  const corona = g.createRadialGradient(sx, sy, r * 0.6, sx, sy, r * 5);
  corona.addColorStop(0, `${star.glow}0.55)`);
  corona.addColorStop(0.3, `${star.glow}0.14)`);
  corona.addColorStop(1, `${star.glow}0)`);
  g.fillStyle = corona;
  g.fillRect(sx - r * 5, sy - r * 5, r * 10, r * 10);
  // The scoop band: fuel is drawn in here; the inner dashed ring is where the heat starts.
  g.strokeStyle = `${star.glow}0.22)`;
  g.lineWidth = 1;
  g.setLineDash([3, 7]);
  g.beginPath();
  g.arc(sx, sy, r * STAR.scoopBand, 0, Math.PI * 2);
  g.stroke();
  g.strokeStyle = 'rgba(255,106,90,0.3)';
  g.beginPath();
  g.arc(sx, sy, r * STAR.heatBand, 0, Math.PI * 2);
  g.stroke();
  g.setLineDash([]);
  const body = g.createRadialGradient(sx - r * 0.2, sy - r * 0.2, r * 0.1, sx, sy, r);
  body.addColorStop(0, '#fffaf0');
  body.addColorStop(0.55, star.color);
  body.addColorStop(1, `${star.glow}0.9)`);
  g.fillStyle = body;
  g.beginPath();
  g.arc(sx, sy, r * (1 + 0.015 * Math.sin(time * 3)), 0, Math.PI * 2);
  g.fill();
}

function drawPlanet(g, view, planet, time, focus) {
  const at = bodyPosition(planet, time);
  if (!view.sees(at.x, at.y, planet.radius * 2.4)) return;
  const [sx, sy] = view.toScreen(at.x, at.y);
  const r = planet.radius * view.zoom;
  const toStar = Math.atan2(planet.system.y - at.y, planet.system.x - at.x);
  if (planet.ringed) drawRing(g, sx, sy, r, planet, true);
  const surface = planetSurface(planet);
  g.drawImage(surface, sx - r, sy - r, r * 2, r * 2);
  // Night side: shade away from the star.
  const lx = sx + Math.cos(toStar) * r * 0.55;
  const ly = sy + Math.sin(toStar) * r * 0.55;
  const shade = g.createRadialGradient(lx, ly, r * 0.2, lx, ly, r * 1.9);
  shade.addColorStop(0, 'rgba(0,0,0,0)');
  shade.addColorStop(0.55, 'rgba(3,4,12,0.35)');
  shade.addColorStop(1, 'rgba(3,4,12,0.92)');
  g.fillStyle = shade;
  g.beginPath();
  g.arc(sx, sy, r, 0, Math.PI * 2);
  g.fill();
  if (planet.kind === 'ocean' || planet.kind === 'moss') {
    g.strokeStyle = 'rgba(140,210,255,0.35)';
    g.lineWidth = 2 * view.zoom;
    g.beginPath();
    g.arc(sx, sy, r + 1.5 * view.zoom, toStar - 1.3, toStar + 1.3);
    g.stroke();
  }
  if (planet.ringed) drawRing(g, sx, sy, r, planet, false);
  drawSiteMark(g, sx, sy, r, planet, focus);
}

function drawRing(g, sx, sy, r, planet, back) {
  g.save();
  g.translate(sx, sy);
  g.rotate((planet.paint % 100) / 100 - 0.5);
  g.scale(1, 0.32);
  g.strokeStyle = 'rgba(230,210,170,0.55)';
  g.lineWidth = r * 0.5;
  g.beginPath();
  g.arc(0, 0, r * 1.75, back ? Math.PI : 0, back ? Math.PI * 2 : Math.PI);
  g.stroke();
  g.strokeStyle = 'rgba(255,240,210,0.35)';
  g.lineWidth = r * 0.12;
  g.beginPath();
  g.arc(0, 0, r * 2.05, back ? Math.PI : 0, back ? Math.PI * 2 : Math.PI);
  g.stroke();
  g.restore();
}

/** A bracket around a scanned world; filled when its site is claimed; pulsing when a scan targets it. */
function drawSiteMark(g, sx, sy, r, body, focus) {
  const pad = r + 9;
  if (focus) {
    g.strokeStyle = COLORS.lamp;
    g.lineWidth = 1.5;
    for (let corner = 0; corner < 4; corner += 1) {
      const a = corner * (Math.PI / 2) + Math.PI / 4;
      const cx = sx + Math.cos(a) * pad * 1.2;
      const cy = sy + Math.sin(a) * pad * 1.2;
      g.beginPath();
      g.arc(cx, cy, 5, a + Math.PI * 0.75, a + Math.PI * 1.25);
      g.stroke();
    }
  }
  if (!body.scanned) return;
  g.fillStyle = body.claimed ? COLORS.dim : body.site === 'relic' ? COLORS.relic : body.site === 'barren' ? COLORS.dim : COLORS.data;
  g.beginPath();
  g.moveTo(sx, sy - pad - 9);
  g.lineTo(sx + 5, sy - pad - 3);
  g.lineTo(sx, sy - pad + 3);
  g.lineTo(sx - 5, sy - pad - 3);
  g.closePath();
  if (body.claimed) g.globalAlpha = 0.6;
  g.fill();
  g.globalAlpha = 1;
}

function drawOrbitsAndBelt(g, view, system, time) {
  const [sx, sy] = view.toScreen(system.x, system.y);
  g.strokeStyle = 'rgba(233,220,192,0.07)';
  g.lineWidth = 1;
  for (const planet of system.planets) {
    g.beginPath();
    g.arc(sx, sy, planet.orbit * view.zoom, 0, Math.PI * 2);
    g.stroke();
  }
  if (!system.belt) return;
  g.fillStyle = '#6b5f55';
  g.strokeStyle = '#2b2520';
  for (const rock of system.belt.rocks) {
    const at = rockPosition(system, rock, time);
    if (!view.sees(at.x, at.y, rock.size)) continue;
    const [rx, ry] = view.toScreen(at.x, at.y);
    const shape = makeRandom(rock.shape);
    g.beginPath();
    for (let corner = 0; corner < 7; corner += 1) {
      const a = (corner / 7) * Math.PI * 2 + time * 0.2;
      const d = rock.size * (0.7 + shape() * 0.4) * view.zoom;
      g.lineTo(rx + Math.cos(a) * d, ry + Math.sin(a) * d);
    }
    g.closePath();
    g.fill();
    g.stroke();
  }
}

function drawDerelict(g, view, body, time, focus) {
  if (!view.sees(body.x, body.y, 40)) return;
  const [sx, sy] = view.toScreen(body.x, body.y);
  const z = view.zoom;
  g.save();
  g.translate(sx, sy);
  g.rotate(time * body.spin);
  g.fillStyle = '#9a8f80';
  g.fillRect(-6 * z, -6 * z, 12 * z, 12 * z);
  g.fillStyle = '#4c6f86';
  g.fillRect(-22 * z, -3 * z, 14 * z, 6 * z);
  g.fillRect(8 * z, -3 * z, 14 * z, 6 * z);
  g.restore();
  const blink = (Math.sin(time * 4) + 1) / 2;
  g.fillStyle = `rgba(255,207,107,${0.3 + blink * 0.7})`;
  g.beginPath();
  g.arc(sx, sy, 2.5 * z, 0, Math.PI * 2);
  g.fill();
  drawSiteMark(g, sx, sy, 16 * z, body, focus);
}

function drawTender(g, view, tender, time) {
  if (!view.sees(tender.x, tender.y, 120)) return;
  const [sx, sy] = view.toScreen(tender.x, tender.y);
  const z = view.zoom;
  g.save();
  g.translate(sx, sy);
  g.rotate(time * 0.1);
  g.strokeStyle = '#c9b48a';
  g.lineWidth = 6 * z;
  g.beginPath();
  g.arc(0, 0, 40 * z, 0, Math.PI * 2);
  g.stroke();
  g.fillStyle = '#7a6a52';
  for (let spoke = 0; spoke < 4; spoke += 1) {
    g.rotate(Math.PI / 2);
    g.fillRect(-2 * z, 8 * z, 4 * z, 30 * z);
  }
  g.fillStyle = '#e9dcc0';
  g.beginPath();
  g.arc(0, 0, 10 * z, 0, Math.PI * 2);
  g.fill();
  g.restore();
  g.fillStyle = COLORS.hull;
  g.font = `${Math.max(10, 12 * z)}px ui-monospace, monospace`;
  g.textAlign = 'center';
  g.fillText('THE TENDER', sx, sy + 62 * z);
}

function drawChoir(g, view, choir, time) {
  if (!choir.sighted || !view.sees(choir.x, choir.y, 300)) return;
  const [sx, sy] = view.toScreen(choir.x, choir.y);
  const z = view.zoom;
  const glow = g.createRadialGradient(sx, sy, 0, sx, sy, 260 * z);
  glow.addColorStop(0, 'rgba(255,141,225,0.45)');
  glow.addColorStop(1, 'rgba(255,141,225,0)');
  g.fillStyle = glow;
  g.fillRect(sx - 260 * z, sy - 260 * z, 520 * z, 520 * z);
  for (let ring = 0; ring < 5; ring += 1) {
    g.strokeStyle = `rgba(255,${160 + ring * 18},235,${0.75 - ring * 0.12})`;
    g.lineWidth = (5 - ring) * z;
    g.beginPath();
    const r = (30 + ring * 22) * z;
    const turn = time * (ring % 2 ? -0.4 : 0.3) + ring;
    g.arc(sx, sy, r, turn, turn + Math.PI * (1.2 + ring * 0.12));
    g.stroke();
  }
  g.fillStyle = '#fff2fb';
  g.beginPath();
  g.arc(sx, sy, 12 * z, 0, Math.PI * 2);
  g.fill();
}

/** The Lampmoth: a lamp at the nose, two pairs of moth wings with eye-spots that glow while scooping. */
export function drawShip(g, sx, sy, angle, scale, ship) {
  g.save();
  g.translate(sx, sy);
  g.rotate(angle);
  g.scale(scale, scale);
  if (ship.thrust > 0) {
    const flame = g.createLinearGradient(-12, 0, -40 - ship.thrust * 22, 0);
    flame.addColorStop(0, 'rgba(255,230,170,0.95)');
    flame.addColorStop(1, 'rgba(255,120,40,0)');
    g.fillStyle = flame;
    g.beginPath();
    g.moveTo(-11, -4);
    g.lineTo(-40 - ship.thrust * 22 - Math.random() * 6, 0);
    g.lineTo(-11, 4);
    g.fill();
  }
  const spot = 0.35 + ship.scoop * 0.65;
  for (const side of [-1, 1]) {
    g.fillStyle = '#5a3d2b';
    g.strokeStyle = '#e9dcc0';
    g.lineWidth = 1.2;
    g.beginPath();
    g.moveTo(4, side * 3);
    g.quadraticCurveTo(-2, side * 26, -16, side * 24);
    g.quadraticCurveTo(-10, side * 12, -6, side * 4);
    g.closePath();
    g.fill();
    g.stroke();
    g.fillStyle = '#3d2a1f';
    g.beginPath();
    g.moveTo(-6, side * 4);
    g.quadraticCurveTo(-14, side * 16, -22, side * 13);
    g.quadraticCurveTo(-16, side * 6, -12, side * 3);
    g.closePath();
    g.fill();
    g.stroke();
    g.fillStyle = `rgba(255,207,107,${spot})`;
    g.beginPath();
    g.arc(-6, side * 16, 3.2, 0, Math.PI * 2);
    g.fill();
  }
  g.fillStyle = '#e9dcc0';
  g.beginPath();
  g.ellipse(-2, 0, 13, 4.6, 0, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = '#e9dcc0';
  g.lineWidth = 1;
  for (const side of [-1, 1]) {
    g.beginPath();
    g.moveTo(10, side * 2);
    g.quadraticCurveTo(18, side * 4, 21, side * 10);
    g.stroke();
  }
  const lamp = g.createRadialGradient(12, 0, 0, 12, 0, 14);
  lamp.addColorStop(0, 'rgba(255,240,190,1)');
  lamp.addColorStop(0.3, 'rgba(255,207,107,0.6)');
  lamp.addColorStop(1, 'rgba(255,207,107,0)');
  g.fillStyle = lamp;
  g.beginPath();
  g.arc(12, 0, 14, 0, Math.PI * 2);
  g.fill();
  g.restore();
}

function drawTrail(g, view, trail, ship) {
  if (trail.length < 2) return;
  g.strokeStyle = 'rgba(255,207,107,0.22)';
  g.lineWidth = 1.5;
  g.setLineDash([2, 6]);
  g.beginPath();
  for (const point of trail.slice(-160)) g.lineTo(...view.toScreen(point.x, point.y));
  g.lineTo(...view.toScreen(ship.x, ship.y));
  g.stroke();
  g.setLineDash([]);
}

function drawScan(g, view, survey) {
  const { ship, scan } = survey;
  const [sx, sy] = view.toScreen(ship.x, ship.y);
  g.strokeStyle = 'rgba(185,164,255,0.18)';
  g.lineWidth = 1;
  g.setLineDash([6, 10]);
  g.beginPath();
  g.arc(sx, sy, ship.scanRange * view.zoom, 0, Math.PI * 2);
  g.stroke();
  g.setLineDash([]);
  const target = scan.target;
  if (!target || target.scanned || scan.progress <= 0) return;
  const at = bodyPosition(target, survey.time);
  const [tx, ty] = view.toScreen(at.x, at.y);
  const beam = g.createLinearGradient(sx, sy, tx, ty);
  beam.addColorStop(0, 'rgba(185,164,255,0.8)');
  beam.addColorStop(1, 'rgba(185,164,255,0.15)');
  g.strokeStyle = beam;
  g.lineWidth = 2;
  g.beginPath();
  g.moveTo(sx, sy);
  g.lineTo(tx, ty);
  g.stroke();
  const r = target.radius * view.zoom + 14;
  g.strokeStyle = COLORS.data;
  g.lineWidth = 3;
  g.beginPath();
  g.arc(tx, ty, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.min(1, scan.progress));
  g.stroke();
  // Sweep lines across the world while it is read.
  g.strokeStyle = 'rgba(185,164,255,0.5)';
  g.lineWidth = 1;
  const sweep = ((survey.time * 1.6) % 1) * 2 - 1;
  g.beginPath();
  g.moveTo(tx - r, ty + sweep * (r - 10));
  g.lineTo(tx + r, ty + sweep * (r - 10));
  g.stroke();
}

/** Everything in the flight view except the HUD. `focus` is the body under the cursor. */
export function drawSpace(g, view, survey, focus) {
  const { reach, time } = survey;
  drawStarfield(g, view, time);
  drawNebulae(g, view, reach);
  for (const system of reach.systems) {
    if (!view.sees(system.x, system.y, 1400)) continue;
    drawOrbitsAndBelt(g, view, system, time);
    drawStar(g, view, system, time);
    for (const planet of system.planets) drawPlanet(g, view, planet, time, planet === focus);
  }
  for (const derelict of reach.derelicts) drawDerelict(g, view, derelict, time, derelict === focus);
  drawChoir(g, view, reach.choir, time);
  drawTender(g, view, reach.tender, time);
  drawTrail(g, view, survey.trail, survey.ship);
  drawScan(g, view, survey);
  const [sx, sy] = view.toScreen(survey.ship.x, survey.ship.y);
  drawShip(g, sx, sy, survey.ship.angle, Math.max(1, view.zoom * 1.5), survey.ship);
}

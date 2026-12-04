// Paints each world once into its own small canvas: banded gas giants, cratered rock, cracked ice,
// glowing oceans, cinder worlds with lava seams, faceted glass and mossy cloud worlds. The light
// side is laid over at draw time, facing the world's star.
import { makeRandom, range } from './random.js';

const PALETTES = {
  rock: ['#6d625a', '#8a7d70', '#4f4741', '#a29484'],
  ice: ['#cfe6f2', '#9cc3db', '#eef7fb', '#7ea7c4'],
  ocean: ['#13426b', '#1d6b8f', '#2fb3a7', '#0c2a4a'],
  gas: ['#d9a86c', '#f0d2a0', '#b5704a', '#8f4f3a'],
  cinder: ['#2a1a17', '#3b2420', '#ff7a2e', '#ffb04a'],
  glass: ['#5b4aa8', '#8f7fe0', '#55d6e8', '#2c2360'],
  moss: ['#2f6b4a', '#4f9a5c', '#a7c97a', '#1d4a3a'],
};
const GAS_TINTS = [['#d9a86c', '#f0d2a0', '#b5704a', '#8f4f3a'], ['#6fa3b8', '#bfe0e6', '#476e8f', '#2e4766'], ['#b48fd0', '#e6d0f0', '#7c5aa8', '#4a3270']];

const cache = new Map();

function blobs(g, rand, size, colors, count, low, high, alpha) {
  for (let index = 0; index < count; index += 1) {
    g.globalAlpha = alpha;
    g.fillStyle = colors[Math.floor(rand() * colors.length)];
    g.beginPath();
    g.arc(rand() * size, rand() * size, range(rand, low, high) * size, 0, Math.PI * 2);
    g.fill();
  }
  g.globalAlpha = 1;
}

function bands(g, rand, size, colors) {
  let y = 0;
  while (y < size) {
    const tall = range(rand, 0.03, 0.12) * size;
    g.fillStyle = colors[Math.floor(rand() * colors.length)];
    g.beginPath();
    g.moveTo(0, y);
    for (let x = 0; x <= size; x += size / 16) g.lineTo(x, y + Math.sin(x * 0.05 + y) * size * 0.012);
    g.lineTo(size, y + tall);
    g.lineTo(0, y + tall);
    g.fill();
    y += tall;
  }
  // One storm eye.
  g.fillStyle = colors[2];
  g.globalAlpha = 0.85;
  g.beginPath();
  g.ellipse(range(rand, 0.3, 0.7) * size, range(rand, 0.35, 0.7) * size, size * 0.09, size * 0.05, 0, 0, Math.PI * 2);
  g.fill();
  g.globalAlpha = 1;
}

function craters(g, rand, size, count) {
  for (let index = 0; index < count; index += 1) {
    const x = rand() * size;
    const y = rand() * size;
    const r = range(rand, 0.02, 0.08) * size;
    g.fillStyle = 'rgba(0,0,0,0.28)';
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = 'rgba(255,255,255,0.18)';
    g.lineWidth = Math.max(1, r * 0.2);
    g.beginPath();
    g.arc(x - r * 0.15, y - r * 0.15, r, Math.PI * 0.9, Math.PI * 1.7);
    g.stroke();
  }
}

function seams(g, rand, size, color, width, count) {
  g.strokeStyle = color;
  g.lineWidth = width;
  g.lineCap = 'round';
  for (let index = 0; index < count; index += 1) {
    let x = rand() * size;
    let y = rand() * size;
    g.beginPath();
    g.moveTo(x, y);
    for (let step = 0; step < 6; step += 1) {
      x += range(rand, -0.12, 0.12) * size;
      y += range(rand, -0.12, 0.12) * size;
      g.lineTo(x, y);
    }
    g.stroke();
  }
}

function facets(g, rand, size, colors) {
  for (let index = 0; index < 26; index += 1) {
    g.fillStyle = colors[Math.floor(rand() * colors.length)];
    g.globalAlpha = 0.6;
    g.beginPath();
    const cx = rand() * size;
    const cy = rand() * size;
    for (let corner = 0; corner < 3; corner += 1) g.lineTo(cx + range(rand, -0.2, 0.2) * size, cy + range(rand, -0.2, 0.2) * size);
    g.fill();
  }
  g.globalAlpha = 1;
}

/** The world's surface as a square canvas, circle-clipped, painted at 1.5 times its size for zooming in. */
export function planetSurface(planet) {
  const key = planet.id;
  if (cache.has(key)) return cache.get(key);
  const size = Math.ceil(planet.radius * 3);
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const g = canvas.getContext('2d');
  const rand = makeRandom(planet.paint);
  const colors = planet.kind === 'gas' ? GAS_TINTS[planet.paint % GAS_TINTS.length] : PALETTES[planet.kind];
  g.beginPath();
  g.arc(size / 2, size / 2, size / 2, 0, Math.PI * 2);
  g.clip();
  g.fillStyle = colors[0];
  g.fillRect(0, 0, size, size);
  if (planet.kind === 'gas') bands(g, rand, size, colors);
  if (planet.kind === 'rock') { blobs(g, rand, size, colors, 30, 0.05, 0.2, 0.5); craters(g, rand, size, 14); }
  if (planet.kind === 'ice') { blobs(g, rand, size, colors, 24, 0.06, 0.22, 0.5); seams(g, rand, size, 'rgba(70,120,170,0.55)', size * 0.012, 7); }
  if (planet.kind === 'ocean') { blobs(g, rand, size, [colors[1], colors[3]], 20, 0.08, 0.25, 0.6); blobs(g, rand, size, [colors[2]], 9, 0.03, 0.1, 0.8); blobs(g, rand, size, ['#e8f6ff'], 10, 0.04, 0.12, 0.25); }
  if (planet.kind === 'cinder') { blobs(g, rand, size, [colors[1]], 20, 0.06, 0.2, 0.7); seams(g, rand, size, colors[2], size * 0.025, 9); seams(g, rand, size, colors[3], size * 0.01, 6); }
  if (planet.kind === 'glass') facets(g, rand, size, colors);
  if (planet.kind === 'moss') { blobs(g, rand, size, colors, 34, 0.05, 0.2, 0.6); blobs(g, rand, size, ['#f2f7f0'], 12, 0.05, 0.14, 0.35); }
  cache.set(key, canvas);
  return canvas;
}

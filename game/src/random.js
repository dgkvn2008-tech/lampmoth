// A small seeded random source, so a seed always grows the same Reach.

/** Returns a function giving floats in [0, 1) from a 32-bit seed (mulberry32). */
export function makeRandom(seed) {
  let a = seed >>> 0;
  return function next() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const range = (rand, low, high) => low + rand() * (high - low);
export const pick = (rand, list) => list[Math.floor(rand() * list.length)];
export const chance = (rand, p) => rand() < p;

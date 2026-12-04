// Names for the Reach's stars and worlds, grown from syllables so every seed has its own atlas.
import { pick } from './random.js';

const OPENINGS = ['Or', 'Vel', 'Tes', 'Mau', 'Ky', 'Asc', 'Bri', 'Hol', 'Ner', 'Sab', 'Quo', 'Lun', 'Ith', 'Dra', 'Pell', 'Cen', 'Wy', 'Zar'];
const MIDDLES = ['u', 'a', 'e', 'io', 'ae', 'o', 'y', 'ai'];
const ENDINGS = ['vel', 'ra', 'nth', 'mor', 'sk', 'lis', 'dun', 'phe', 'cor', 'thas', 'wen', 'rix', 'lune', 'gard'];
const NUMERALS = ['I', 'II', 'III', 'IV', 'V', 'VI'];

/** A star's name, never one already used in this Reach. */
export function starName(rand, used) {
  for (let tries = 0; tries < 50; tries += 1) {
    const name = pick(rand, OPENINGS) + pick(rand, MIDDLES) + pick(rand, ENDINGS);
    if (!used.has(name)) {
      used.add(name);
      return name;
    }
  }
  return `Mark ${used.size + 1}`;
}

/** A planet is named for its star and its place outward from it. */
export const planetName = (star, index) => `${star} ${NUMERALS[index] ?? index + 1}`;

const DERELICT_NAMES = ['Patient Wick', 'Lowlight 9', 'Saint Ember', 'Moth-of-Iron', 'Cold Votive', 'Second Lantern', 'Pale Gnomon'];
export const derelictName = (index) => DERELICT_NAMES[index % DERELICT_NAMES.length];

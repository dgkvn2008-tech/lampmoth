// What can be found on a world: each site says which kinds of world hold it, how deep in the Reach
// it starts to appear, what a scan reveals and what landing recovers. Rewards grow with depth.
import { chance, pick } from './random.js';

export const SITES = {
  barren: { title: 'Quiet stone', scanData: 10, kinds: ['rock', 'cinder', 'ice', 'glass'], line: 'nothing but quiet stone' },
  seep: { title: 'Frozen fuel seep', scanData: 15, land: { fuel: 42 }, kinds: ['ice', 'gas'], line: 'a frozen fuel seep under the ice' },
  salvage: { title: 'Wrecked ore hauler', scanData: 20, land: { hull: 35 }, kinds: ['rock', 'cinder', 'ice'], line: 'a wrecked ore hauler, plates still good' },
  ruin: { title: 'Lantern-tower ruins', scanData: 40, land: { data: 90 }, kinds: ['rock', 'glass', 'moss'], depth: 0.15, line: 'ruined lantern-towers in rows' },
  ocean: { title: 'Glowing ocean', scanData: 120, kinds: ['ocean', 'moss'], depth: 0.2, line: 'an ocean that glows when it is watched' },
  storm: { title: 'Singing storm bands', scanData: 70, kinds: ['gas'], line: 'storm bands that sing on the radio' },
  geode: { title: 'Hollow glass geodes', scanData: 30, land: { data: 170, hull: -12 }, kinds: ['glass'], depth: 0.3, line: 'hollow glass geodes, sharp-edged' },
  vents: { title: 'Magma vents', scanData: 25, land: { fuel: 26, hull: -10, data: 50 }, kinds: ['cinder'], line: 'magma vents breathing fuel gas' },
  cache: { title: 'Old Tender cache', scanData: 20, land: { upgrade: true }, kinds: ['rock', 'ice', 'moss'], depth: 0.3, rare: 0.35, line: 'an old Tender cache, sealed' },
  probe: { title: 'Drifting probe', scanData: 30, land: { upgrade: true, data: 40 }, kinds: [], line: 'a drifting survey probe, still warm' },
  relic: { title: 'Relic beacon', scanData: 60, land: { relic: true, data: 120 }, kinds: [], line: 'a relic beacon pointing into the dark' },
  choir: { title: 'The Hollow Choir', scanData: 300, land: { choir: true, data: 600 }, kinds: [], line: 'the Hollow Choir, the source of the signal' },
};

/** Upgrades a cache or probe can hold; each is found once. */
export const UPGRADES = {
  tank: { title: 'Wide tank', text: 'fuel tank +35' },
  lens: { title: 'Long lens', text: 'scan range +220, faster scans' },
  plating: { title: 'Moth plating', text: 'hull +30' },
  vanes: { title: 'Scoop vanes', text: 'star scooping x1.8' },
};

/** Scales a site's data by how far out it lies: the far Reach pays up to 2.6 times as much. */
export const depthPay = (depth) => 1 + depth * 1.6;

/** Picks a site for a world of `kind` at `depth` (0 at the Tender, 1 at the rim). */
export function chooseSite(rand, kind, depth) {
  const fits = Object.entries(SITES).filter(([, site]) => site.kinds.includes(kind) && depth >= (site.depth ?? 0) && (!site.rare || chance(rand, site.rare)));
  if (fits.length === 0 || chance(rand, 0.18 - depth * 0.12)) return 'barren';
  return pick(rand, fits)[0];
}

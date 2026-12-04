// Lampmoth: Survey of the Umber Reach, handed in for make.fun's space exploration game bounty.
// The game is game/ (plain static files, ES modules, no library, no network). This program copies
// game/ and screenshots/ to /output (MAKEFUN_OUTPUT_DIR outside the grader) and writes
// /output/dossier.json with the kit's buildDossier, so the judge reads exactly these files.
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
import { cpSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const repo = fileURLToPath(new URL('.', import.meta.url));
const output = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's caps: text over 160 KiB is cut, at most 4 screenshots of 256 KiB, game/ within 993 entries and 48 MiB.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function handIn(): void {
  mkdirSync(output, { recursive: true });
  cpSync(join(repo, 'game'), join(output, 'game'), { recursive: true });
  cpSync(join(repo, 'screenshots'), join(output, 'screenshots'), { recursive: true });
  writeFileSync(join(output, 'dossier.json'), buildDossier(output, caps));
}

try {
  handIn();
} catch (error) {
  if (!(error instanceof DossierError)) throw error;
  console.error(`dossier refused: ${error.message}`);
  process.exitCode = 1;
}

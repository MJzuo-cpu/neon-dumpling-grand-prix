// Neon Dumpling Grand Prix - entry hand-in program (Node 22, standard library only).
// Copies this repository's game/ and screenshots/ into the output directory and
// writes dossier.json there with the vendored make.fun library, byte for byte the
// way the gate rebuilds it. Outside the grader, MAKEFUN_OUTPUT_DIR names the
// output directory instead of /output.

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, type DossierCaps } from './vendor/makefun-game.ts';

const repoRoot = fileURLToPath(new URL('.', import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's caps for this competition: the dossier text budget, at most four
// screenshots of 256 KiB each, and the game/ tree limits.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function copyTree(name: string): void {
  const from = join(repoRoot, name);
  if (!existsSync(from)) throw new Error(`missing ${name}/ beside main.ts`);
  cpSync(from, join(outputDir, name), { recursive: true });
}

mkdirSync(outputDir, { recursive: true });
copyTree('game');
copyTree('screenshots');
writeFileSync(join(outputDir, 'dossier.json'), buildDossier(outputDir, caps));
console.log('dossier.json written to', outputDir);

// SUNSET GRAND PRIX — the hand-in program (Node 22, standard library only).
// It copies this directory's game/ and screenshots/ to /output and writes
// /output/dossier.json, the summary the judge reads, with the vendored
// make.fun library. Run locally with:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// Outside the grader, MAKEFUN_OUTPUT_DIR stands in for /output.

import { cpSync, existsSync, lstatSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  buildDossier,
  DossierError,
  type DossierCaps,
} from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

// The scorer's own caps: only text_max_bytes shapes the bytes; the others
// refuse an entry the scorer would refuse (more than 4 screenshots or one
// over 256 KiB; more than 993 files in game/ or 48 MiB of game files in all,
// or a path under game/ over 1000 bytes).
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
  console.log(`dossier written: ${join(out, 'dossier.json')}`);
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error('main.ts: no dossier.json written: buildDossier refuses this entry.');
  console.error(`  ${err.message}`);
  for (const line of quickRefusals(out)) console.error(`  ${line}`);
  process.exitCode = 1;
}

/**
 * A short second opinion on the obvious caps (screenshot count and size,
 * game/ file count and bytes), so a local run names the problem instead of
 * only repeating buildDossier's first refusal.
 */
function quickRefusals(dir: string): string[] {
  const found: string[] = [];
  const shotsDir = join(dir, 'screenshots');
  try {
    const shots = readdirSync(shotsDir, { withFileTypes: true })
      .filter((e) => e.isFile() && !e.name.startsWith('.'))
      .map((e) => e.name)
      .sort();
    if (shots.length === 0) found.push('dossier: screenshots/ holds no image');
    if (shots.length > 4) found.push(`dossier cap: screenshots/ has ${shots.length} files (max 4)`);
    for (const name of shots) {
      const bytes = lstatSync(join(shotsDir, name)).size;
      if (bytes > 262144) found.push(`dossier cap: screenshots/${name} is ${bytes} bytes (max 262144)`);
      if (!/^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/.test(name)) found.push(`dossier: screenshots/${name}: bad name`);
    }
  } catch {
    found.push('dossier: screenshots/ cannot be read');
  }
  let entries = 0;
  let bytes = 0;
  const stack = [join(dir, 'game')];
  while (stack.length > 0) {
    const current = stack.pop()!;
    for (const e of readdirSync(current, { withFileTypes: true })) {
      entries += 1;
      const path = join(current, e.name);
      if (e.isDirectory()) stack.push(path);
      else if (e.isFile()) bytes += lstatSync(path).size;
      else found.push(`dossier: game/${e.name} is not a plain file`);
    }
  }
  if (entries > 993) found.push(`dossier cap: game/ has ${entries} entries (max 993)`);
  if (bytes > 50331648) found.push(`dossier cap: game/ is ${bytes} bytes (max 50331648)`);
  return found;
}

// main.ts — the hand-in program for Wordbrew (Node 22, standard library only).
//
// It copies this repository's game/ and screenshots/ into the output
// directory and writes output/dossier.json with the vendored make.fun
// library, exactly the way the gate rebuilds it. Inside the grader's
// container the output directory is /output; outside it, set
// MAKEFUN_OUTPUT_DIR to point somewhere else:
//
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
//
// The whole run finishes in well under the ten-second limit: it is two
// directory copies and one dossier build, nothing more.

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

// The dossier gate's caps for this bounty: 160 KiB of source text, at
// most 4 screenshots of 256 KiB each, game/ within 993 files and 48 MiB.
const CAPS: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

/** The directory this file lives in, and the output directory to fill. */
function locations() {
  const here = fileURLToPath(new URL('.', import.meta.url));
  const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
  return { here, out };
}

/** Copy a directory tree when it exists; the game tree always does. */
function copyTree(from, to) {
  if (existsSync(from)) cpSync(from, to, { recursive: true });
}

/** Stage game/ and screenshots/ into the output directory. */
function stage({ here, out }: { here: string; out: string }) {
  mkdirSync(out, { recursive: true });
  copyTree(join(here, 'game'), join(out, 'game'));
  mkdirSync(join(out, 'screenshots'), { recursive: true });
  copyTree(join(here, 'screenshots'), join(out, 'screenshots'));
}

/** Build the dossier from the staged output and write it next to the game. */
function writeDossier(out: string) {
  const dossierPath = join(out, 'dossier.json');
  writeFileSync(dossierPath, buildDossier(out, CAPS));
  console.log(`wrote ${dossierPath}`);
}

const place = locations();
stage(place);
try {
  writeDossier(place.out);
} catch (err) {
  if (err instanceof DossierError) {
    console.error(`main.ts: no dossier.json written: ${err.message}`);
    process.exitCode = 1;
  } else {
    throw err;
  }
}

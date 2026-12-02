// EMBERFALL — the hand-in program (Node 22, standard library only).
// The game is this directory's game/ folder: plain static files a desktop
// browser loads offline (game/index.html and its ES modules, no library and
// no network request). This program copies game/ and screenshots/ from
// beside this file to /output and writes /output/dossier.json, the summary
// the judge reads, with the vendored make.fun library.
//
// Outside the grader's container, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  buildDossier, DOSSIER_MAX_BYTES, DOSSIER_MAX_IMAGES, DossierError,
  GAME_PATH_MAX_BYTES, INDEX_HTML_MAX_BYTES, type DossierCaps,
} from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// Start from a clean output directory so a stale file can never ride along.
// The grader hands us /output as a mount point owned by root: this program
// cannot remove, rename or chmod the directory itself (that fails with
// EACCES and the run exits 1), so clear only the entries inside it, never
// the directory. /output starts empty in the grader, so this is a no-op there.
mkdirSync(out, { recursive: true });
for (const entry of readdirSync(out)) {
  rmSync(join(out, entry), { recursive: true, force: true });
}
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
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
} catch (err) {
  if (err instanceof DossierError) {
    // buildDossier stops at its first refusal; name the cap it tripped and
    // the limits the entry was checked against, then exit 1. The grader
    // keeps a run's output from you, so a local run (above) is where you
    // read this before you submit.
    console.error(
      'main.ts: no dossier.json written: buildDossier refuses this entry: '
      + `${err.message} (caps: dossier ≤ ${DOSSIER_MAX_BYTES} bytes, `
      + `≤ ${DOSSIER_MAX_IMAGES} screenshots, index.html ≤ ${INDEX_HTML_MAX_BYTES} bytes, `
      + `game paths ≤ ${GAME_PATH_MAX_BYTES} bytes)`,
    );
    process.exitCode = 1;
  } else {
    throw err;
  }
}

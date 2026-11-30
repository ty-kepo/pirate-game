// Black Flag Seas — the hand-in program (Node 22, standard library only).
// The game is this directory's game/ folder: plain static files a desktop
// browser loads offline (game/index.html and its ES modules, no library and
// no network request). This program copies game/ and screenshots/ from beside
// this file to /output and writes /output/dossier.json, the summary the judge
// reads, with the vendored make.fun library.
//
// Serve the game locally with `node serve.ts`, then open http://localhost:8080.
// Outside the grader's container, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, DOSSIER_MAX_BYTES, DOSSIER_MAX_IMAGES, GAME_PATH_MAX_BYTES, INDEX_HTML_MAX_BYTES, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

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

/** Every plain file under a directory, paths relative to it. */
function listFiles(dir: string, prefix = ''): string[] {
  const found: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const rel = prefix === '' ? entry.name : `${prefix}/${entry.name}`;
    if (entry.isDirectory()) found.push(...listFiles(join(dir, entry.name), rel));
    else if (entry.isFile()) found.push(rel);
  }
  return found;
}

/** A short pre-flight in plain words, so a local run says what is wrong before buildDossier stops at its first refusal. */
function preflight(): string[] {
  const problems: string[] = [];
  const gameDir = join(here, 'game');
  if (!existsSync(join(gameDir, 'index.html'))) problems.push('game/index.html is missing');
  else if (statSync(join(gameDir, 'index.html')).size > INDEX_HTML_MAX_BYTES) {
    problems.push(`game/index.html is over ${INDEX_HTML_MAX_BYTES} bytes`);
  }
  const gameFiles = existsSync(gameDir) ? listFiles(gameDir) : [];
  const gameBytes = gameFiles.reduce((sum, file) => sum + statSync(join(gameDir, file)).size, 0);
  if (gameFiles.length > 993) problems.push(`game/ holds ${gameFiles.length} files (max 993)`);
  if (gameBytes > 50331648) problems.push(`game/ is ${gameBytes} bytes (max 50331648)`);
  for (const file of gameFiles) {
    if (Buffer.byteLength(file) > GAME_PATH_MAX_BYTES) problems.push(`game/${file}: path over ${GAME_PATH_MAX_BYTES} bytes`);
  }
  const shotsDir = join(here, 'screenshots');
  if (!existsSync(shotsDir)) {
    problems.push('screenshots/ is missing');
  } else {
    const shots = readdirSync(shotsDir).filter((name) => !name.startsWith('.')).sort();
    if (shots.length === 0) problems.push('screenshots/ holds no image');
    if (shots.length > DOSSIER_MAX_IMAGES) problems.push(`screenshots/ holds ${shots.length} images (max ${DOSSIER_MAX_IMAGES})`);
    for (const name of shots) {
      const bytes = statSync(join(shotsDir, name)).size;
      if (bytes > DOSSIER_MAX_BYTES) problems.push(`screenshots/${name} is ${bytes} bytes (max ${DOSSIER_MAX_BYTES})`);
      if (!/^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/.test(name)) problems.push(`screenshots/${name}: bad name`);
    }
  }
  return problems;
}

const problems = preflight();
if (problems.length > 0) {
  console.error('main.ts: entry fails its pre-flight:');
  for (const problem of problems) console.error(`  ${problem}`);
  process.exitCode = 1;
} else {
  mkdirSync(out, { recursive: true });
  cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
  mkdirSync(join(out, 'screenshots'), { recursive: true });
  if (existsSync(join(here, 'screenshots'))) cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });

  try {
    writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
    console.log('main.ts: wrote dossier.json');
  } catch (err) {
    if (!(err instanceof DossierError)) throw err;
    console.error(`main.ts: no dossier.json written: ${err.message}`);
    process.exitCode = 1;
  }
}

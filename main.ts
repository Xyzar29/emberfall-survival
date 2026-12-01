// Emberfall — make.fun entrypoint (program/v1, Node 22).
// Copies game/ and screenshots/ from this repository into the output
// directory and writes dossier.json there with buildDossier, the kit's
// own library. Outside the grader, MAKEFUN_OUTPUT_DIR stands in for
// /output. The output directory itself is a mount point in the grader,
// so this clears only its contents, never the directory itself.

import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync, chmodSync } from 'node:fs';
import { join } from 'node:path';
import { buildDossier } from './vendor/makefun-game.ts';

const REPO_ROOT = new URL('.', import.meta.url).pathname;
const OUTPUT_DIR = process.env.MAKEFUN_OUTPUT_DIR || '/output';

const DOSSIER_CAPS = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 48 * 1024 * 1024,
  game_path_max_bytes: 1000,
};

function clearContents(dir: string): void {
  if (!existsSync(dir)) {
    mkdirSync(dir, { recursive: true });
    return;
  }
  for (const entry of readdirSync(dir)) {
    rmSync(join(dir, entry), { recursive: true, force: true });
  }
}

function chmodTree(dir: string): void {
  // Best effort only: the grader's output directory is a mount point this
  // process may not own, so a chmod it refuses must never fail the run.
  // The caller never chmods the output directory itself, only its contents.
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, entry.name);
    try {
      if (entry.isDirectory()) {
        chmodSync(p, 0o755);
        chmodTree(p);
      } else {
        chmodSync(p, 0o644);
      }
    } catch (err) {
      if ((err as NodeJS.ErrnoException).code !== 'EPERM') throw err;
    }
  }
}

function main(): void {
  const gameDir = join(REPO_ROOT, 'game');
  const shotsDir = join(REPO_ROOT, 'screenshots');
  if (!existsSync(gameDir)) throw new Error('game/ is missing from the repository');
  if (!existsSync(join(gameDir, 'index.html'))) throw new Error('game/index.html is missing');
  if (!existsSync(shotsDir)) throw new Error('screenshots/ is missing from the repository');

  clearContents(OUTPUT_DIR);

  cpSync(gameDir, join(OUTPUT_DIR, 'game'), { recursive: true });
  cpSync(shotsDir, join(OUTPUT_DIR, 'screenshots'), { recursive: true });

  // The dossier is built from the repository tree (game/ + screenshots/),
  // exactly as the gate rebuilds it, so the two match byte for byte.
  const dossier = buildDossier(REPO_ROOT, DOSSIER_CAPS);
  writeFileSync(join(OUTPUT_DIR, 'dossier.json'), dossier);

  chmodTree(OUTPUT_DIR);

  // Keep the whole output under the platform's own cap (1,000 entries, 64 MiB).
  let entries = 0, bytes = 0;
  const walk = (dir: string): void => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      entries += 1;
      const p = join(dir, entry.name);
      if (entry.isDirectory()) walk(p);
      else bytes += statSync(p).size;
    }
  };
  walk(OUTPUT_DIR);
  if (entries > 1000 || bytes > 64 * 1024 * 1024) {
    throw new Error(`output over the platform cap: ${entries} entries, ${bytes} bytes`);
  }

  const shotNames = readdirSync(shotsDir).filter((n) => !n.startsWith('.')).sort();
  const gameFiles = readdirSync(gameDir, { recursive: true }) as string[];
  console.log(`emberfall: copied ${gameFiles.length} game entries and ${shotNames.length} screenshots to ${OUTPUT_DIR}`);
  console.log(`emberfall: dossier.json is ${dossier.length} bytes`);
}

main();

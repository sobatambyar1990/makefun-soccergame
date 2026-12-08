// Senja Cup — Kampung Football: the hand-in program. It copies game/ and
// screenshots/ into the output directory and writes dossier.json with
// buildDossier from the kit's vendored library. Standard library only, no
// network, deterministic: running it twice writes the same bytes.
import { buildDossier } from './vendor/makefun-game.ts';
import { chmodSync, cpSync, existsSync, mkdirSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const ROOT = resolve(import.meta.dirname);
const OUT = resolve(process.env.MAKEFUN_OUTPUT_DIR ?? '/output');

const DOSSIER_CAPS = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
} as const;

function fail(message: string): never {
  console.error(`main.ts: ${message}`);
  process.exit(1);
}

function copyTree(src: string, dst: string): void {
  if (!existsSync(src)) fail(`missing ${src}`);
  mkdirSync(dst, { recursive: true });
  chmodSync(dst, 0o755);
  for (const name of readdirSync(src).sort()) {
    const from = join(src, name);
    const to = join(dst, name);
    const st = statSync(from);
    if (st.isDirectory()) copyTree(from, to);
    else if (st.isFile()) {
      cpSync(from, to);
      // Copies keep the source mode (0444 in the grader's read-only /bot);
      // make every output file world-readable so the grader can read it.
      chmodSync(to, 0o644);
    } else fail(`not a plain file or directory: ${from}`);
  }
}

function clearEntries(dir: string): void {
  // Remove only the entries INSIDE the output directory, never the
  // directory itself: in the grader /output is a mount point owned by
  // root and the program (uid 65534) cannot remove, rename or chmod it.
  for (const name of readdirSync(dir)) {
    rmSync(join(dir, name), { recursive: true, force: true });
  }
}

function main(): void {
  // Start from a clean output directory so stale files can never leak in.
  // OUT itself is never removed — only its contents are cleared.
  mkdirSync(OUT, { recursive: true });
  clearEntries(OUT);
  copyTree(join(ROOT, 'game'), join(OUT, 'game'));
  copyTree(join(ROOT, 'screenshots'), join(OUT, 'screenshots'));
  const dossier = buildDossier(OUT, DOSSIER_CAPS);
  const dossierPath = join(OUT, 'dossier.json');
  writeFileSync(dossierPath, dossier);
  chmodSync(dossierPath, 0o644);
  const entries = readdirSync(OUT);
  console.log(`main.ts: wrote ${OUT} (${entries.join(', ')})`);
}

main();

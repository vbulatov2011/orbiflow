// esbuild.mjs — shared esbuild binary resolver for Orbiflow build tools.
// Checks ESBUILD_BIN, local node_modules/.bin/esbuild, cached ~/.npm/_npx esbuild,
// and finally falls back to `npx --yes esbuild`.

import { execFile } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';
import { fileURLToPath } from 'node:url';

const execFileAsync = promisify(execFile);
const HERE = path.dirname(fileURLToPath(import.meta.url));
export const REPO_ROOT = path.resolve(HERE, '..', '..');

/** Locate a ready-to-run esbuild executable without triggering network traffic. */
export function findEsbuildBin(rootDir = REPO_ROOT) {
  const candidates = [];
  if (process.env.ESBUILD_BIN) candidates.push(process.env.ESBUILD_BIN);
  candidates.push(path.join(rootDir, 'node_modules', '.bin', 'esbuild'));
  for (const c of candidates) {
    if (c && fs.existsSync(c)) return c;
  }
  // Check cached npx installs (~/.npm/_npx/<hash>/node_modules/.bin/esbuild)
  const npxDir = path.join(os.homedir(), '.npm', '_npx');
  if (fs.existsSync(npxDir)) {
    try {
      const bins = [];
      for (const entry of fs.readdirSync(npxDir)) {
        const bin = path.join(npxDir, entry, 'node_modules', '.bin', 'esbuild');
        if (fs.existsSync(bin)) {
          const st = fs.statSync(bin);
          bins.push({ bin, mtimeMs: st.mtimeMs });
        }
      }
      bins.sort((a, b) => b.mtimeMs - a.mtimeMs);
      if (bins.length) return bins[0].bin;
    } catch {
      // ignore unreadable cache
    }
  }
  return null;
}

/** Run esbuild with the given CLI args, returning `{ stdout, stderr }`. */
export async function runEsbuild(args, { cwd = REPO_ROOT, maxBuffer = 256 * 1024 * 1024 } = {}) {
  const bin = findEsbuildBin(cwd);
  const cmd = bin || 'npx';
  const cmdArgs = bin ? args : ['--yes', 'esbuild', ...args];
  return execFileAsync(cmd, cmdArgs, { cwd, maxBuffer });
}

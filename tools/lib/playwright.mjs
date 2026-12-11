// playwright.mjs — shared Playwright & Chrome resolver for Orbiflow browser tools.
// Resolution order:
//   1. PLAYWRIGHT_MJS env var
//   2. <repo>/node_modules/playwright/index.mjs
//   3. ~/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/index.mjs
//   4. Standard Node package resolution ('playwright')

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
export const REPO_ROOT = path.resolve(HERE, '..', '..');

export const DEFAULT_CHROME_BIN = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';

export function resolvePlaywrightPath() {
  const candidates = [
    process.env.PLAYWRIGHT_MJS,
    path.join(REPO_ROOT, 'node_modules', 'playwright', 'index.mjs'),
    path.join(
      os.homedir(),
      '.cache',
      'codex-runtimes',
      'codex-primary-runtime',
      'dependencies',
      'node',
      'node_modules',
      'playwright',
      'index.mjs',
    ),
  ].filter(Boolean);
  for (const c of candidates) {
    if (fs.existsSync(c)) return pathToFileURL(c).href;
  }
  return 'playwright';
}

export async function loadPlaywright() {
  const target = resolvePlaywrightPath();
  try {
    return await import(target);
  } catch (err) {
    throw new Error(
      `Could not load Playwright (${target}): ${err.message}. `
      + 'Set PLAYWRIGHT_MJS=/path/to/playwright/index.mjs or install playwright locally.',
    );
  }
}

export function resolveChromeBin() {
  const candidates = [
    process.env.CHROME_BIN,
    process.env.CHROME,
    DEFAULT_CHROME_BIN,
    '/usr/bin/google-chrome',
    '/usr/bin/chromium',
  ].filter(Boolean);
  for (const c of candidates) {
    if (fs.existsSync(c)) return c;
  }
  return undefined;
}

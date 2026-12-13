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

/**
 * The checks' own browser on a Mac: the newest Google Chrome for Testing under ~/Library/Caches/chrome-for-testing/<version>/
 * (Google's zip, unpacked there), or undefined. It is another app to macOS than Google Chrome. A headless copy of his
 * installed Chrome counts as "Chrome is already open", so while the checks ran, opening Chrome gave him no window and no
 * error (Sat 12 Dec 2026). Playwright's own cached build is not used: 145 drew at 120 Hz headless and failed three checks.
 */
export function testBrowserBin(home = os.homedir()) {
  const cache = path.join(home, 'Library', 'Caches', 'chrome-for-testing');
  let versions = [];
  try { versions = fs.readdirSync(cache).filter((d) => /^\d+(\.\d+)+$/.test(d)); } catch { return undefined; }
  versions.sort((a, b) => b.localeCompare(a, 'en', { numeric: true }));
  for (const version of versions) {
    for (const arch of ['chrome-mac-arm64', 'chrome-mac-x64']) {
      const bin = path.join(cache, version, arch, 'Google Chrome for Testing.app', 'Contents', 'MacOS', 'Google Chrome for Testing');
      if (fs.existsSync(bin)) return bin;
    }
  }
  return undefined;
}

/** CHROME_BIN or CHROME if set, then the checks' own browser, then the installed Chrome. */
export function resolveChromeBin() {
  const candidates = [
    process.env.CHROME_BIN,
    process.env.CHROME,
    testBrowserBin(),
    DEFAULT_CHROME_BIN,
    '/usr/bin/google-chrome',
    '/usr/bin/chromium',
  ].filter(Boolean);
  for (const c of candidates) {
    if (fs.existsSync(c)) return c;
  }
  return undefined;
}

// playwright.mjs — shared Playwright & Chrome resolver for Orbiflow browser tools, and the one door every driven browser
// comes through (the collector's guard, below).
// Resolution order:
//   1. PLAYWRIGHT_MJS env var
//   2. <repo>/node_modules/playwright/index.mjs
//   3. ~/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/index.mjs
//   4. Standard Node package resolution ('playwright')
//
// The collector's guard. His word, Sun 13 Dec 2026, 16:05, with the collector's dashboard saying "D1 DB is overloaded":
// "the cloudflare database should only be used for user events, not for automated tests". The class: the collector's
// database holds what people did on the page, and nothing a machine drove. So the browser types loadPlaywright() hands
// out keep the collector out of reach of every browser they launch, unless the launch names how it is to be answered:
//   collector: 'refused'    the default: nothing in the browser reaches the collector, to write or to read;
//   collector: 'answered'   every request to it is answered inside the browser with an empty OK and goes no further,
//                           for a check that must see the page's own post (tools/telemetry-hosts.mjs);
// and nothing else: no tool needs a driven browser to write a real episode.
// Chromium is launched with --host-resolver-rules mapping the collector's names to ~NOTFOUND, first among the rules: that
// holds for a beacon sent as the page closes, for a worker and for a service worker, where a route can miss. It adds no
// route ('answered' does: a route answers before any name is looked up), because a route turns on Playwright's
// interception of every request and turns the cache off. WebKit and Firefox take a route on every context instead. What
// would get around the rule is refused: a browser launched elsewhere (connect, connectOverCDP), Playwright's _android
// and _electron, and a proxy, at launch or in a context (it looks the name up itself). A proxy the Mac itself is set to
// use would too: the mini has none, and the M5's own script sends only names of a private network through one (read
// Sun 13 Dec 2026, `scutil --proxy`). test/collector-guard.test.js holds this: every file that launches a browser or
// drives a device comes through here, or is named there with its reason.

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

/** Playwright's module, its browser types behind the collector's guard (guardPlaywright). */
export async function loadPlaywright() {
  const target = resolvePlaywrightPath();
  let mod;
  try {
    mod = await import(target);
  } catch (err) {
    throw new Error(
      `Could not load Playwright (${target}): ${err.message}. `
      + 'Set PLAYWRIGHT_MJS=/path/to/playwright/index.mjs or install playwright locally.',
    );
  }
  return guardPlaywright(mod);
}

// ------------------------------------------------------------------------------------------------ the collector's guard
/** The collector (collector/wrangler.jsonc: the worker fn-telemetry, reached at its workers.dev name). */
export const COLLECTOR_HOST = 'fn-telemetry.mathornament.workers.dev';
/** Its names: its own, and Cloudflare's name for a version of it (<id>-fn-telemetry.…), which has the same database. */
export const COLLECTOR_HOSTS = Object.freeze([COLLECTOR_HOST, `*-${COLLECTOR_HOST}`]);
/** The two ways a launch may have the collector answered; the first is the default. */
export const COLLECTOR_MODES = Object.freeze(['refused', 'answered']);
/** What 'answered' gives every request to the collector: the empty OK tools/telemetry-hosts.mjs gave the page's posts. */
export const COLLECTOR_ANSWER = Object.freeze({
  status: 200,
  contentType: 'application/json',
  headers: Object.freeze({ 'access-control-allow-origin': '*' }),
  body: '{"ok":true,"inserted":0,"ids":[]}',
});

const globRe = (pattern) => new RegExp(`^${String(pattern).toLowerCase().split('*').map((s) => s.replace(/[.+?^${}()|[\]\\]/g, '\\$&')).join('.*')}$`);

/** Whether a host name is one of `hosts` (a * stands for any run of letters, as in Chromium's rules). */
export function isCollectorHost(hostname, hosts = COLLECTOR_HOSTS) {
  const h = String(hostname ?? '').trim().toLowerCase().replace(/\.$/, '');
  return !!h && hosts.some((p) => globRe(p).test(h));
}

/** Whether an address (text or a URL) is the collector's. */
export function isCollectorUrl(url, hosts = COLLECTOR_HOSTS) {
  try { return isCollectorHost(new URL(String(url?.href ?? url)).hostname, hosts); } catch { return false; }
}

/** The way a launch names: none is 'refused'; anything but the two ways is refused, with the reason. */
export function collectorMode(mode) {
  if (mode === undefined) return 'refused';
  if (COLLECTOR_MODES.includes(mode)) return mode;
  throw new Error(`collector: ${JSON.stringify(mode)} is not a way to answer the collector: 'refused' (the default) or 'answered' (tools/lib/playwright.mjs)`);
}

/** Chromium's rules that give each of `hosts` no address. */
export const collectorRules = (hosts = COLLECTOR_HOSTS) => hosts.map((h) => `MAP ${h} ~NOTFOUND`).join(', ');

/** A launch's arguments with the collector's rules first in --host-resolver-rules (Chromium takes the last such switch:
 *  the caller's last one is kept, after ours). */
export function withCollectorRules(args = [], hosts = COLLECTOR_HOSTS) {
  const RULES = /^--host-resolver-rules=([\s\S]*)$/;
  let theirs = '';
  const out = [];
  for (const a of args ?? []) {
    const m = RULES.exec(String(a));
    if (m) theirs = m[1].trim(); else out.push(a);
  }
  out.push(`--host-resolver-rules=${collectorRules(hosts)}${theirs ? `, ${theirs}` : ''}`);
  return out;
}

// (a proxy looks the name up itself, past the rules; --host-rules sends a name's connection elsewhere before the rules)
const AROUND_THE_RULES = /^--(?:proxy-server|proxy-pac-url|proxy-auto-detect|host-rules)(?:=|$)/;
function refuseAroundTheRules(opts, where) {
  if (opts && opts.proxy) throw new Error(`${where}: a proxy looks the collector's name up itself, past the guard (tools/lib/playwright.mjs)`);
  const bad = (opts?.args ?? []).find((a) => AROUND_THE_RULES.test(String(a)));
  if (bad) throw new Error(`${where}: ${String(bad).split('=')[0]} would take the collector's name past the guard (tools/lib/playwright.mjs)`);
}

const GUARDED_CONTEXTS = new WeakSet();
/** A context whose requests to the collector are refused (namenotresolved, as Chromium's rule has it) or answered. */
export async function guardContext(ctx, mode = 'refused', hosts = COLLECTOR_HOSTS) {
  if (!ctx || GUARDED_CONTEXTS.has(ctx)) return ctx;
  GUARDED_CONTEXTS.add(ctx);
  const how = collectorMode(mode);
  await ctx.route((url) => isCollectorUrl(url, hosts), (route) => (how === 'answered'
    ? route.fulfill({ ...COLLECTOR_ANSWER, headers: { ...COLLECTOR_ANSWER.headers } })
    : route.abort('namenotresolved')));
  return ctx;
}

/** Every context of the browser refuses a proxy; and, when `route`, takes the guard's route. */
function guardBrowser(browser, mode, hosts, route) {
  if (typeof browser?.newContext === 'function') {
    const newContext = browser.newContext.bind(browser);
    browser.newContext = async (opts, ...more) => {
      refuseAroundTheRules(opts, 'newContext');
      const ctx = await newContext(opts, ...more);
      return route ? guardContext(ctx, mode, hosts) : ctx;
    };
  }
  if (typeof browser?.newPage === 'function') {
    const newPage = browser.newPage.bind(browser);
    browser.newPage = async (opts, ...more) => {
      refuseAroundTheRules(opts, 'newPage');
      const page = await newPage(opts, ...more);
      if (route) await guardContext(page.context(), mode, hosts);
      return page;
    };
  }
  return browser;
}

/** A browser type whose browsers cannot reach the collector unless a launch names `collector: 'answered'`. `engine` is
 *  the type's key in Playwright's module (chromium, firefox, webkit); by default the type's own name(). */
export function guardBrowserType(type, { hosts = COLLECTOR_HOSTS, engine = typeof type?.name === 'function' ? type.name() : '' } = {}) {
  if (!type || typeof type !== 'object') return type;
  const chromium = engine === 'chromium';
  const take = (opts, where) => {
    const { collector, ...rest } = opts ?? {};
    const mode = collectorMode(collector);
    refuseAroundTheRules(rest, where);
    return { mode, opts: chromium ? { ...rest, args: withCollectorRules(rest.args, hosts) } : rest, route: !chromium || mode === 'answered' };
  };
  const elsewhere = (what) => async () => {
    throw new Error(`${engine}.${what}: a browser launched elsewhere cannot be kept from the collector; launch it through tools/lib/playwright.mjs`);
  };
  return Object.freeze({
    name: () => engine,
    executablePath: (...a) => type.executablePath(...a),
    async launch(opts) {
      const t = take(opts, `${engine}.launch`);
      return guardBrowser(await type.launch(t.opts), t.mode, hosts, t.route);
    },
    async launchPersistentContext(dir, opts) {
      const t = take(opts, `${engine}.launchPersistentContext`);
      const ctx = await type.launchPersistentContext(dir, t.opts);
      return t.route ? guardContext(ctx, t.mode, hosts) : ctx;
    },
    async launchServer(opts) {
      const t = take(opts, `${engine}.launchServer`);
      if (t.route) throw new Error(`${engine}.launchServer: its contexts are made elsewhere, where no route of the guard is put (tools/lib/playwright.mjs)`);
      return type.launchServer(t.opts);
    },
    connect: elsewhere('connect'),
    connectOverCDP: elsewhere('connectOverCDP'),
  });
}

/** Playwright's module with its browser types behind the guard; its other drivers (_android, _electron) refused. */
export function guardPlaywright(mod, { hosts = COLLECTOR_HOSTS } = {}) {
  const out = { ...mod };
  for (const k of Object.keys(out)) {
    if (!k.startsWith('_')) continue;
    out[k] = new Proxy({}, {
      get: (_, p) => {
        if (typeof p !== 'string' || p === 'then') return undefined;
        throw new Error(`playwright.${k}: it drives a device or an app past the collector's guard (tools/lib/playwright.mjs)`);
      },
    });
  }
  for (const k of ['chromium', 'firefox', 'webkit']) if (mod[k]) out[k] = guardBrowserType(mod[k], { hosts, engine: k });
  out.default = out;
  return out;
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

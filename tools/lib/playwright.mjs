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
// Chromium is launched with --host-resolver-rules mapping the collector's names to ~NOTFOUND, each also with its final
// dot (another string to the rules, the same name to the network), first among the rules: that holds for a beacon sent
// as the page closes, for a worker and for a service worker, where a route can miss. It adds no route ('answered' does:
// a route answers before any name is looked up), because a route turns on Playwright's interception of every request
// and turns the cache off. WebKit and Firefox take a route on every context instead. What would get around the rule is
// refused: a browser launched elsewhere (connect, connectOverCDP, a Selenium hub that SELENIUM_REMOTE_URL or
// Playwright's test hook names), Playwright's _android and _electron, and any option of its test hooks (__testHook…); a
// server a launch opens (launchServer) or a browser the door launched opens for other clients (bind, by a WebSocket or a
// socket's path), and a debugging port (--remote-debugging-port or -address): a client of a tool's own there makes
// contexts the door never hands out; a proxy, at launch, in a context, in a context the debugging protocol makes, or
// the one Playwright puts before a context for its client certificates (each looks the name up
// itself); --host-rules; an extension (it can set a proxy, and its settings stand above every switch); an EXCLUDE among
// a launch's own rules (it undoes the MAP); each switch in either spelling Chromium takes, two dashes or one
// (-proxy-server is --proxy-server to it); Playwright's ignoreDefaultArgs where it would take the door's arguments off
// (refuseIgnoredArgs); and in a session of the debugging protocol the door hands out, a command sent inside another and
// the protocol handed to a page, each a way past its check of every command (guardSession). A kept profile is launched
// with --no-proxy-server, which stands above the proxy its own preferences may name. A tool's own routes on what the
// door hands out are held (holdRoutes): given a request to the collector, a handler may read it, answer it, refuse it
// or hand it on to the route before, and its continue() is the launch's way, since in WebKit and Firefox a route added
// after the guard's runs before it; its fetch() is refused, since Playwright makes it from Node, past every rule of the
// browser, and for that reason a context's request API, which its pages share, refuses an address of the collector
// (holdRequest), and so does the fetch() of a route of any other request, to the address it goes to: its own, or its
// request's, which a fallback() may have moved (holdOverrides). A browser's browserType() is the guarded type. What the
// door judges (a launch's or a context's options, an argument, a command and its parameters, an address) it reads once,
// as Playwright reads it, and hands Playwright what it read (optionsOnce, paramsOnce): a getter or a String that answers
// otherwise the second time is not asked twice; a list it judges that is no list (args, client certificates) and an
// address it reads as anything but text are refused.
// Not held here: what a tool sends from Node by its own means (Node's fetch, Playwright's own request.newContext(), as
// curl would), a request a route was given among them: a reader's or a writer's, not what Playwright sends for what the
// door hands out; a proxy the Mac itself is set to use, which a fresh profile follows: the mini has none, and the
// M5's own script sends only names of a private network through one (read Sun 13 Dec 2026, `scutil --proxy`); on Linux
// (the lab box), a proxy in the environment (http_proxy, https_proxy, all_proxy, auto_proxy, given in a launch's env or
// the machine's own), which Chromium there takes and a Mac's does not (a launch's env tried on the mini, Mon 14 Dec
// 2026; the lab box's own environment not read); and Playwright's own objects reached past the door's wrappers, by an
// object's prototype (Object.getPrototypeOf(browser).newContext took a proxy, the second review's F) or a private
// member (request._playwright is Playwright's own module): deliberate only, and the sweep does not see them.
// test/collector-guard.test.js holds this: every file that launches a browser or drives a device comes through here, or
// is named there with its reason.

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

const GLOBS = new Map();
const globRe = (pattern) => {
  const p = String(pattern).toLowerCase();
  if (!GLOBS.has(p)) GLOBS.set(p, new RegExp(`^${p.split('*').map((s) => s.replace(/[.+?^${}()|[\]\\]/g, '\\$&')).join('.*')}$`));
  return GLOBS.get(p);
};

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

/** Chromium's rules that give each of `hosts` no address, by its name and by its name with the final dot: Chromium's
 *  rules match a name as it is written, and the network takes `name.` for `name`. */
export const collectorRules = (hosts = COLLECTOR_HOSTS) => hosts.flatMap((h) => [`MAP ${h} ~NOTFOUND`, `MAP ${h}. ~NOTFOUND`]).join(', ');

// (Chromium takes a switch spelt with one dash as the same switch: -host-resolver-rules=… is --host-resolver-rules=…)
const RULES = /^--?host-resolver-rules=([\s\S]*)$/;
/** A launch's arguments with the collector's rules first in --host-resolver-rules (Chromium takes the last such switch:
 *  the caller's last one is kept, after ours; the first MAP that matches a name is the one that holds). */
export function withCollectorRules(args = [], hosts = COLLECTOR_HOSTS) {
  let theirs = '';
  const out = [];
  for (const a of args ?? []) {
    const m = RULES.exec(String(a));
    if (m) theirs = m[1].trim(); else out.push(a);
  }
  out.push(`--host-resolver-rules=${collectorRules(hosts)}${theirs ? `, ${theirs}` : ''}`);
  return out;
}

// (a proxy looks the name up itself, past the rules; --host-rules sends a name's connection elsewhere before the rules;
// an extension can set a proxy, and an extension's settings stand above every switch, --no-proxy-server's too; each in
// either spelling Chromium takes, two dashes or one: -proxy-server=… took a guarded browser's post to a proxy)
const AROUND_THE_RULES = /^--?(?:proxy-server|proxy-pac-url|proxy-auto-detect|host-rules|load-extension|disable-extensions-except)(?:=|$)/;
// (a debugging port the launch opens, in either spelling, at any address: a client of a tool's own on this machine, a
// WebSocket of Node's with the port it named or read from a kept profile's DevToolsActivePort, has the browser's whole
// protocol there, in a session the door never hands out, and its context with a proxy took a guarded browser's post to a
// stand-in proxy: the third review's S-a, Tue 15 Dec 2026. Playwright's own pipe is Playwright's, and it refuses another.)
const OPENS_THE_PROTOCOL = /^--?remote-debugging-(?:port|address)(?:=|$)/;
// A kept profile's own preferences may name a proxy ("proxy" in its Preferences: one took a guarded browser's post to the
// collector's name, the second look's N2). The command line stands above a profile's own preferences, so a kept profile
// is launched with no proxy. A fresh one names none, and its launch is left to follow the machine's own settings.
const NO_PROXY = '--no-proxy-server';
// Playwright's ignoreDefaultArgs takes arguments off a launch, and it filters every one it builds, the caller's args and
// so the door's among them: a list naming the door's rule took the rule off (the second look's N5), one naming
// --no-proxy-server let a kept profile's own proxy take the post, and one naming --disable-extensions let an extension
// load and set one (the second review's D-2). Any value but a list takes them all, and with them Playwright's own checks of
// args: a fresh launch then reached a kept profile (--user-data-dir among its args) that has no --no-proxy-server. So any
// value but a list is refused, and so is a list naming one of the three; a list naming another of Playwright's own
// arguments is the caller's (tools/telemetry-hosts.mjs names --enable-automation).
const KEPT_ARGS = /^--?(?:host-resolver-rules|no-proxy-server|disable-extensions)(?:=|$)/;
// (what the door judges it reads once, and what it read is what Playwright is handed: a getter that answered nothing to
// the door and a proxy to Playwright, a String whose text was harmless and whose value was what the door refuses, in a
// launch's args, its ignoreDefaultArgs or a command's name, each took a guarded browser's post past the door's check, the
// third review's notes, Tue 15 Dec 2026; Playwright takes a String by its value, and writes a command's parameters with
// JSON.stringify, which reads a getter again)
/** A value as Playwright takes it, read once: a String by its value, anything else as it is. */
const once = (v) => (v instanceof String ? String(v.valueOf()) : v);
/** A tool's options read once into a plain object, each of its own fields by its getter, as Playwright's own copy reads
 *  them; the lists the door judges copied, their text read once. */
function optionsOnce(opts) {
  if (!opts || typeof opts !== 'object') return opts;
  const o = { ...opts };
  for (const k of ['args', 'ignoreDefaultArgs', 'clientCertificates']) if (Array.isArray(o[k])) o[k] = Array.from(o[k], once);
  if (o.baseURL instanceof String) o.baseURL = once(o.baseURL);
  return o;
}
/** A command's parameters as the browser is sent them, read once (Playwright writes them with JSON.stringify). */
function paramsOnce(params) {
  if (params === undefined) return params;
  const text = JSON.stringify(params);
  return text === undefined ? undefined : JSON.parse(text);
}

function refuseIgnoredArgs(ignore, where) {
  if (!ignore) return;
  if (!Array.isArray(ignore)) throw new Error(`${where}: ignoreDefaultArgs: ${JSON.stringify(ignore)} takes every argument off the launch, the guard's too (tools/lib/playwright.mjs)`);
  const bad = ignore.find((a) => KEPT_ARGS.test(String(a)));
  if (bad) throw new Error(`${where}: ignoreDefaultArgs naming ${String(bad).split('=')[0]} takes off what keeps the collector's name from the browser (tools/lib/playwright.mjs)`);
}
// (Playwright's test hooks, options whose names begin __testHook, pass its checks when PWTEST_UNDER_TEST was set as it
// loaded, and act past the door: __testHookSeleniumRemoteURL asked a Selenium hub for a browser launched elsewhere, past
// the door's refusal of SELENIUM_REMOTE_URL, and with the hub's capabilities replaced a guarded launch's post reached a
// stand-in, the third review's note, Tue 15 Dec 2026; __testHookLookup chooses where Node's request goes. No tool needs one.)
function refuseTestHooks(opts, where) {
  const hook = opts && typeof opts === 'object' ? Object.keys(opts).find((k) => k.startsWith('__testHook')) : undefined;
  if (hook) throw new Error(`${where}: ${hook} is one of Playwright's test hooks, which act past the guard (tools/lib/playwright.mjs)`);
}
function refuseAroundTheRules(opts, where) {
  refuseTestHooks(opts, where);
  // (a list the door judges is read alike by the door and by Playwright only when it is a list: args that were no Array,
  // whose find() answered nothing to the checks below while the rule's own step read them by iteration and handed
  // Playwright a proxy, and client certificates with a map() and no length, which Playwright maps and the check below
  // reads by their length, each took a guarded browser's post past the door, the fourth review's notes, Tue 15 Dec 2026)
  for (const k of ['args', 'clientCertificates']) {
    if (opts?.[k] && !Array.isArray(opts[k])) throw new Error(`${where}: ${k} given as no list is read otherwise here than by Playwright, past the guard (tools/lib/playwright.mjs)`);
  }
  if (opts && opts.proxy) throw new Error(`${where}: a proxy looks the collector's name up itself, past the guard (tools/lib/playwright.mjs)`);
  // (for client certificates Playwright puts a proxy of its own, in Node, before the context: it looks every name up
  // itself, and one took a guarded browser's post to the collector's name, Tue 15 Dec 2026)
  if (opts?.clientCertificates?.length) throw new Error(`${where}: client certificates put Playwright's own proxy before the context, which looks the collector's name up itself, past the guard (tools/lib/playwright.mjs)`);
  const bad = (opts?.args ?? []).find((a) => AROUND_THE_RULES.test(String(a)));
  if (bad) throw new Error(`${where}: ${String(bad).split('=')[0]} would take the collector's name past the guard (tools/lib/playwright.mjs)`);
  const port = (opts?.args ?? []).find((a) => OPENS_THE_PROTOCOL.test(String(a)));
  if (port) throw new Error(`${where}: ${String(port).split('=')[0]} opens the debugging protocol to a client the door does not hand it to, which can make a context with a proxy, past the guard (tools/lib/playwright.mjs)`);
  const exclude = (opts?.args ?? []).find((a) => /(?:^|,)\s*EXCLUDE\b/i.test(RULES.exec(String(a))?.[1] ?? ''));
  if (exclude) throw new Error(`${where}: an EXCLUDE among a launch's own --host-resolver-rules undoes the collector's MAP, past the guard (tools/lib/playwright.mjs)`);
}

// The debugging protocol, in a session the door hands out (browser.newBrowserCDPSession(), context.newCDPSession()):
// a context it makes with a proxy (Target.createBrowserContext's proxyServer: one took a guarded browser's post to the
// collector's name, the second review's D-1) and an extension it loads are refused, and so are the two ways past this
// check: a command sent inside another (Target.sendMessageToTarget) and the protocol handed to a page
// (Target.exposeDevToolsProtocol), each of which made such a context too. Every other command goes through as it was:
// the tools trace, time and touch their pages through it.
const REFUSED_COMMANDS = {
  'Target.createBrowserContext': (p) => (p?.proxyServer ? 'a context with a proxy looks the collector\'s name up itself, past the guard' : ''),
  'Target.sendMessageToTarget': () => 'a command sent inside another goes past the guard\'s check of each command',
  'Target.exposeDevToolsProtocol': () => 'a page handed the protocol goes past the guard\'s check of each command',
  'Extensions.loadUnpacked': () => 'an extension can set a proxy, and its settings stand above every switch, past the guard',
};
const GUARDED_SESSIONS = new WeakSet();
function guardSession(session) {
  if (!session || typeof session.send !== 'function' || GUARDED_SESSIONS.has(session)) return session;
  GUARDED_SESSIONS.add(session);
  const send = session.send.bind(session);
  session.send = async (method, params, ...more) => {
    const m = once(method), p = paramsOnce(params);
    const why = Object.hasOwn(REFUSED_COMMANDS, m) ? REFUSED_COMMANDS[m](p) : '';
    if (why) throw new Error(`${m}: ${why} (tools/lib/playwright.mjs)`);
    return send(m, p, ...more);
  };
  return session;
}

/** What the launch's way does with a request to the collector: refuse it (namenotresolved, as Chromium's rule has it) or answer it. */
const answerOrRefuse = (route, how) => (how === 'answered'
  ? route.fulfill({ ...COLLECTOR_ANSWER, headers: { ...COLLECTOR_ANSWER.headers } })
  : route.abort('namenotresolved'));

const GUARDED_CONTEXTS = new WeakSet();
/** A context whose requests to the collector are refused (namenotresolved, as Chromium's rule has it) or answered. */
export async function guardContext(ctx, mode = 'refused', hosts = COLLECTOR_HOSTS) {
  if (!ctx || GUARDED_CONTEXTS.has(ctx)) return ctx;
  GUARDED_CONTEXTS.add(ctx);
  const how = collectorMode(mode);
  await ctx.route((url) => isCollectorUrl(url, hosts), (route) => answerOrRefuse(route, how));
  return ctx;
}

/** A route a tool's handler is given for a request to the collector: it may read it, answer it, refuse it, or hand it on
 *  to the route before (which ends at the guard's own route or at Chromium's rule); continue() is the launch's way, and
 *  fetch() is refused (Playwright would make it from Node, past every rule of the browser). */
const heldRoute = (route, how) => ({
  request: () => route.request(),
  fulfill: (...a) => route.fulfill(...a),
  abort: (...a) => route.abort(...a),
  fallback: (...a) => route.fallback(...a),
  continue: () => answerOrRefuse(route, how),
  fetch: async () => { throw new Error('route.fetch(): Playwright would ask the collector from Node, past the guard (tools/lib/playwright.mjs)'); },
});

/** An address a tool hands Playwright, read once as Playwright reads it (a String by its value), and whether it is the
 *  collector's, against `base` (the context's baseURL) as Playwright resolves it. */
function addressOf(url, base, hosts) {
  const at = url instanceof String ? String(url.valueOf()) : url;
  let abs = at;
  try { abs = new URL(at, base || undefined).href; } catch { /* Playwright sends it as it is given */ }
  return { at, collector: at !== undefined && isCollectorUrl(abs, hosts) };
}
/** An address the door read that is not text: handed on as read, Playwright would send to an address it reads itself. */
const notText = (where, at) => new Error(`${where}: its address, read as ${at === undefined ? 'nothing' : at === null ? 'null' : typeof at}, is not text, so where Playwright sends it is not what the door judged, past the guard (tools/lib/playwright.mjs)`);

// (Playwright sends a route's fetch() from Node, to the address of its own the tool gives it, past every rule of the
// browser; and a route's continue() to such an address ends the routes in WebKit and Firefox before the guard's own. A
// fetch() given no address of its own goes to its request's, which the tool's own fallback({ url }) may have moved to the
// collector's, or to the url() of a request in its options: a fallback's so moved took the page's post there from Node,
// the fourth review's FB-fetch, Tue 15 Dec 2026)
const HELD_OVERRIDES = new WeakSet();
/** The route itself, which a tool's handler is given for any other request, held where a tool sends it on: its fetch()
 *  is refused where the address it goes to is the collector's or is not text (its `url`, else the url() of its request,
 *  the one in its options before the route's own, read once as Playwright reads it and handed on as read), as a
 *  context's request API's is; its continue() to an address of the tool's own (`url`, read once) that is the
 *  collector's is the launch's way (a handler's fallback() before its own continue() Playwright refuses itself). */
function holdOverrides(route, how, hosts, base) {
  if (!route || typeof route !== 'object' || HELD_OVERRIDES.has(route)) return route;
  HELD_OVERRIDES.add(route);
  const refused = async () => { throw new Error('route.fetch(): Playwright would send it to the collector from Node, past the guard (tools/lib/playwright.mjs)'); };
  for (const [name, toCollector] of [['fetch', refused], ['continue', () => answerOrRefuse(route, how)]]) {
    if (typeof route[name] !== 'function') continue;
    const given = route[name].bind(route);
    route[name] = async (options, ...more) => {
      const o = { ...(options ?? {}) };
      refuseTestHooks(o, `route.${name}()`);
      const fetches = name === 'fetch';
      const own = o.url !== undefined || !fetches ? o.url : (Object.hasOwn(o, 'request') ? o.request : route.request())?.url?.();
      const { at, collector } = addressOf(own, base, hosts);
      if (collector) return toCollector();
      if (fetches && typeof at !== 'string') throw notText(`route.${name}()`, at);
      // Node follows redirects outside the browser's routes. Return the first response
      // so each subsequent destination goes through the same address check.
      if (fetches) o.maxRedirects = 0;
      return given(at === undefined ? o : { ...o, url: at }, ...more);
    };
  }
  return route;
}

const HELD_ROUTES = new WeakSet();
/** A context or a page whose tools' routes are held: each handler is given heldRoute() for a request to the collector,
 *  and the route itself for any other, held where it is sent on to an address of the tool's own (holdOverrides, against
 *  `base`); unroute() finds a handler as the tool gave it. */
function holdRoutes(target, how, hosts, base) {
  if (!target || typeof target.route !== 'function' || HELD_ROUTES.has(target)) return target;
  HELD_ROUTES.add(target);
  const route = target.route.bind(target), unroute = typeof target.unroute === 'function' ? target.unroute.bind(target) : null;
  const held = new WeakMap();
  const hold = (handler) => {
    if (typeof handler !== 'function') return handler;
    if (!held.has(handler)) held.set(handler, (r, ...more) => handler(isCollectorUrl(r.request().url(), hosts) ? heldRoute(r, how) : holdOverrides(r, how, hosts, base), ...more));
    return held.get(handler);
  };
  target.route = (url, handler, ...more) => route(url, hold(handler), ...more);
  if (unroute) target.unroute = (url, handler, ...more) => unroute(url, (handler && held.get(handler)) || handler, ...more);
  return target;
}

// (a context's request API, which its pages share, sends from Node, past every rule of the browser: a tool's route that
// answered the page's post with ctx.request.fetch(route.request()), Playwright's way before route.fetch() came, took the
// page's own body to a stand-in collector, the third review's S-b, Tue 15 Dec 2026)
const HELD_REQUESTS = new WeakSet();
/** A context's request API (a page's is its context's): its fetch(), which its get(), post(), put(), patch(), delete()
 *  and head() go through, refuses an address of the collector. The address is read once, as Playwright reads it (the
 *  url in the options, else the text given, else the url() of the request, the one in the options before the one given;
 *  a String by its value), against the context's baseURL, and that address is what Playwright is handed; one read as
 *  anything but text is refused (a request whose url() answered nothing to the door, and the collector's to Playwright
 *  when it read it again, took a post there: the fourth review's REQ-two, Tue 15 Dec 2026). */
function holdRequest(request, base, hosts) {
  if (!request || typeof request.fetch !== 'function' || HELD_REQUESTS.has(request)) return;
  HELD_REQUESTS.add(request);
  const fetch = request.fetch.bind(request);
  request.fetch = async (urlOrRequest, options, ...more) => {
    const o = { ...(options ?? {}) };
    refuseTestHooks(o, 'request.fetch()');
    const text = typeof urlOrRequest === 'string' || urlOrRequest instanceof String;
    const given = o.url !== undefined ? o.url : (text ? urlOrRequest : (Object.hasOwn(o, 'request') ? o.request : urlOrRequest)?.url?.());
    const { at, collector } = addressOf(given, base, hosts);
    if (collector) throw new Error('request.fetch(): Playwright would send it to the collector from Node, past the guard (tools/lib/playwright.mjs)');
    if (typeof at !== 'string') throw notText('request.fetch()', at);
    return fetch(urlOrRequest, { ...o, url: at, maxRedirects: 0 }, ...more);
  };
}

const HELD_CONTEXTS = new WeakSet();
/** A context whose routes are held, and the routes of every page in it (those there, those it makes, a popup); its
 *  request API refuses the collector (holdRequest, against `base`, its baseURL); the debugging protocol's sessions it
 *  makes are guarded (guardSession). When the guard's own route is on it (`guarded`), unrouteAll() puts it back. */
function holdContext(ctx, how, hosts, guarded, base) {
  if (!ctx || HELD_CONTEXTS.has(ctx)) return ctx;
  HELD_CONTEXTS.add(ctx);
  holdRoutes(ctx, how, hosts, base);
  holdRequest(ctx.request, base, hosts);
  if (typeof ctx.newCDPSession === 'function') {
    const newCDPSession = ctx.newCDPSession.bind(ctx);
    ctx.newCDPSession = async (...a) => guardSession(await newCDPSession(...a));
  }
  if (guarded && typeof ctx.unrouteAll === 'function') {
    const unrouteAll = ctx.unrouteAll.bind(ctx);
    ctx.unrouteAll = async (...a) => {
      await unrouteAll(...a);
      GUARDED_CONTEXTS.delete(ctx);
      await guardContext(ctx, how, hosts);
    };
  }
  if (typeof ctx.newPage === 'function') {
    const newPage = ctx.newPage.bind(ctx);
    ctx.newPage = async (...a) => holdRoutes(await newPage(...a), how, hosts, base);
  }
  for (const page of typeof ctx.pages === 'function' ? ctx.pages() : []) holdRoutes(page, how, hosts, base);
  if (typeof ctx.on === 'function') ctx.on('page', (page) => holdRoutes(page, how, hosts, base));
  return ctx;
}

/** Every context of the browser refuses a proxy and holds its tools' routes; when `route`, it takes the guard's route;
 *  its debugging protocol's sessions are guarded (guardSession); its bind() is refused; and the browser's browserType()
 *  is `type`, the guarded one, not Playwright's own. */
function guardBrowser(browser, mode, hosts, route, type) {
  if (!browser || typeof browser !== 'object') return browser;
  // (bind() opens a server on a browser the door launched, a WebSocket or a socket's path, for other clients: Playwright's
  // own connect() there, around the door, made a context with a proxy that took a guarded browser's post to a stand-in
  // proxy, by either kind of server, Tue 15 Dec 2026, the fourth review's S1: launchServer's class, after the launch)
  if (typeof browser.bind === 'function') {
    browser.bind = async () => {
      throw new Error('browser.bind(): its server is reached by a client the door does not hand out, which makes its contexts past the guard (tools/lib/playwright.mjs)');
    };
  }
  if (typeof browser.newBrowserCDPSession === 'function') {
    const newBrowserCDPSession = browser.newBrowserCDPSession.bind(browser);
    browser.newBrowserCDPSession = async (...a) => guardSession(await newBrowserCDPSession(...a));
  }
  if (typeof browser.newContext === 'function') {
    const newContext = browser.newContext.bind(browser);
    browser.newContext = async (given, ...more) => {
      const opts = optionsOnce(given);
      refuseAroundTheRules(opts, 'newContext');
      const ctx = await newContext(opts, ...more);
      if (route) await guardContext(ctx, mode, hosts);
      return holdContext(ctx, mode, hosts, route, opts?.baseURL);
    };
  }
  if (typeof browser.newPage === 'function') {
    const newPage = browser.newPage.bind(browser);
    browser.newPage = async (given, ...more) => {
      const opts = optionsOnce(given);
      refuseAroundTheRules(opts, 'newPage');
      const page = await newPage(opts, ...more);
      if (route) await guardContext(page.context(), mode, hosts);
      holdContext(page.context(), mode, hosts, route, opts?.baseURL);
      return holdRoutes(page, mode, hosts, opts?.baseURL);
    };
  }
  if (type && typeof browser.browserType === 'function') browser.browserType = () => type;
  return browser;
}

/** A browser type whose browsers cannot reach the collector unless a launch names `collector: 'answered'`. `engine` is
 *  the type's key in Playwright's module (chromium, firefox, webkit); by default the type's own name(). */
export function guardBrowserType(type, { hosts = COLLECTOR_HOSTS, engine = typeof type?.name === 'function' ? type.name() : '' } = {}) {
  if (!type || typeof type !== 'object') return type;
  const chromium = engine === 'chromium';
  const take = (opts, where, kept = false) => {
    const { collector, ...rest } = optionsOnce(opts) ?? {};
    const mode = collectorMode(collector);
    refuseAroundTheRules(rest, where);
    refuseIgnoredArgs(rest.ignoreDefaultArgs, where);
    if (!chromium) return { mode, opts: rest, route: true };
    // (with SELENIUM_REMOTE_URL in the environment, Playwright's launch of Chromium asks that Selenium hub for a browser
    // and connects to it: a browser launched elsewhere, given the door's arguments only as what it asks for, which
    // SELENIUM_REMOTE_CAPABILITIES, also from the environment, replaces whole; one so replaced took a guarded launch's
    // post to a stand-in by a name the rule refuses, Tue 15 Dec 2026. A kept profile is launched here, whatever the
    // environment says.)
    if (!kept && process.env.SELENIUM_REMOTE_URL) throw new Error(`${where}: SELENIUM_REMOTE_URL asks a Selenium hub for a browser launched elsewhere, past the guard (tools/lib/playwright.mjs)`);
    const args = withCollectorRules(rest.args, hosts);
    if (kept && !args.includes(NO_PROXY)) args.push(NO_PROXY);
    return { mode, opts: { ...rest, args }, route: mode === 'answered' };
  };
  const elsewhere = (what) => async () => {
    throw new Error(`${engine}.${what}: a browser launched elsewhere cannot be kept from the collector; launch it through tools/lib/playwright.mjs`);
  };
  const guarded = Object.freeze({
    name: () => engine,
    executablePath: (...a) => type.executablePath(...a),
    async launch(opts) {
      const t = take(opts, `${engine}.launch`);
      return guardBrowser(await type.launch(t.opts), t.mode, hosts, t.route, guarded);
    },
    async launchPersistentContext(dir, opts) {
      const t = take(opts, `${engine}.launchPersistentContext`, true);
      const ctx = await type.launchPersistentContext(dir, t.opts);
      if (t.route) await guardContext(ctx, t.mode, hosts);
      // (Playwright gives a kept profile a browser of its own, which can make contexts too: it is guarded as a launched one)
      const browser = typeof ctx?.browser === 'function' ? ctx.browser() : null;
      if (browser) guardBrowser(browser, t.mode, hosts, t.route, guarded);
      return holdContext(ctx, t.mode, hosts, t.route, t.opts.baseURL);
    },
    // (a server's browser is reached by a client the door does not hand out, which makes its contexts where neither the
    // guard's route nor its refusal of a proxy is: through a server the door had launched, Playwright's own client, around
    // the door, made a context with a proxy that took a guarded browser's post to a stand-in proxy, Tue 15 Dec 2026, the
    // class of the third review's S-a. The door refuses connect(), so no tool reaches a server through it.)
    async launchServer(opts) {
      take(opts, `${engine}.launchServer`);
      throw new Error(`${engine}.launchServer: its browser is reached by a client the door does not hand out, which makes its contexts past the guard (tools/lib/playwright.mjs)`);
    },
    connect: elsewhere('connect'),
    connectOverCDP: elsewhere('connectOverCDP'),
  });
  return guarded;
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

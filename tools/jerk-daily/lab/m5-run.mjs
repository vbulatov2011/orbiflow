#!/usr/bin/env node
// lab/m5-run.mjs — the M5's own lab run, on the laptop (DESIGN-v3 §4, §5, §6). lib/lab/devices.mjs copies this file,
// parse.mjs, the built page at origin/main (docs/index.html and docs/orbiflow-coi-sw.js, as GitHub Pages serves them)
// and cells.json to <m5.work>/<date>/m5-<run>/ (a folder of its own each run), then runs over ssh
//   node m5-run.mjs --dir <that folder> --cap-s 720 --idle-start-s 900 --width <w> --height <h> --dpr <d>
//        [--play-s 20] [--expect-model <hw.model>] [--chrome <path>]
// (the size is the laptop's profile in tools/lib/devices.mjs, handed over by the Intel: never a size of its own).
// One JSON line comes out.
//
// Before anything opens, on the spot:
// - the machine must be the laptop: Apple silicon (sysctl hw.optional.arm64), a battery (pmset -g batt names
//   InternalBattery) and, when --expect-model is given, that hw.model; else the run refuses (`refused`) and opens
//   nothing (the Intel and the mini fail the first two);
// - the gates, read again (he may have come back while the run was copied): the keyboard and mouse idle at least
//   --idle-start-s, the screen unlocked with someone at it, the lid open, on AC, nothing but a caffeinate holding the
//   display awake and no audio assertion of coreaudiod (pmset -g assertions), and no other run on the laptop (ps,
//   lab/parse.mjs's M5 rules, this process and its parent left out);
// - a stop asked for before or during the browser's launch closes it at once.
//
// The run:
// - The folder is served on 127.0.0.1 (a port the system picks), the two page files only.
// - His installed Google Chrome (/Applications/Google Chrome.app, or --chrome) opens headed through Playwright, in a
//   fresh temporary profile inside the folder, at his laptop's size, on the main display.
// - Each cell of cells.json is one address: loaded without play=1, its pace set with orbiflow.path.set({rate}) (the
//   direction kept) and Play started with orbiflow.goOn(true), which must leave orbiflow.play().kind === 'go' (else
//   "Play did not start"); after a reset of the meters it is held 20 s (the smoke run: 6 s). The page's own meters are
//   read at the end: frames and skips (orbiflow.sync.get()), pops and the ghost meter (orbiflow.fidelity.get(), and
//   the ghosts the top line counts, fidelity.mark().ghostText), and the cost of a frame (orbiflow.perf.summary(n)).
// - A watcher reads the laptop every 2 s and stops the run at once on a sign of him (`stoppedBy: 'you'`): the HID idle
//   time under 10 s, the screen locked, the lid closed, AC power lost, or a display or audio assertion that is not the
//   lab's own Chrome's (left out by its pids); another run on the laptop stops it as `another-tool`. Three passes in a
//   row with a reading it could not take stop it too. 12 minutes at most. On every path the browser is closed, the
//   server stopped and the folder deleted.
//
// Telemetry (§5): none leaves a run. The host is 127.0.0.1 (host `local`, not one that reports by itself), the profile
// is new (no endpoint stored by an earlier skiplog=), Playwright sets navigator.webdriver, and the addresses carry no
// skiplog= or device= (lib/lab/cells.mjs safeHash). Before anything is measured the page's endpoint must read ''
// (orbiflow.skipLog.getEndpoint()), else the cell reads "telemetry was on: not measured"; the log is then paused. The
// context answers the collector's ingest path itself and counts the posts: one post drops the cell ("the page tried to
// send telemetry"). Each cell records {endpoint, paused, posts}.
//
// It never activates or hides another app, never holds the display awake itself and changes no setting: the window it
// opens is its own, and it closes it.
import { execFile } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import {
  BUSY_PS_TREE, busyNames, judgeAssertions, M5_BUSY_RULES, macWatchVerdict, parseAssertions, parseBatt, parseClamshell, parseConsole, parseHidIdle,
  processTree, programName, psRows,
} from './parse.mjs';

export const SCHEMA = 'jerk-daily/m5-run/v2';
export const INGEST_PATH = '/api/ingest';
export const PAGE = 'index.html';
export const FILES = new Set([PAGE, 'orbiflow-coi-sw.js']);
export const MAC_CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const CODEX_PLAYWRIGHT = path.join(os.homedir(), '.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/index.mjs');
const BIN = { ioreg: '/usr/sbin/ioreg', pmset: '/usr/bin/pmset', ps: '/bin/ps', sysctl: '/usr/sbin/sysctl', netstat: '/usr/sbin/netstat' };

/** The command line -> options. The size has no default here: it is the laptop's profile in tools/lib/devices.mjs. */
export function parseArgs(argv) {
  const arg = (k, d) => { const i = argv.indexOf(k); return i >= 0 && i + 1 < argv.length ? argv[i + 1] : d; };
  const num = (k, d) => { const v = Number(arg(k, d)); return Number.isFinite(v) ? v : d; };
  const w = Number(arg('--width', NaN)), h = Number(arg('--height', NaN)), dpr = Number(arg('--dpr', NaN));
  return {
    dir: path.resolve(arg('--dir', path.dirname(fileURLToPath(import.meta.url)))),
    capMs: num('--cap-s', 720) * 1000,
    idleStopS: num('--idle-stop-s', 10),
    idleStartS: num('--idle-start-s', 15 * 60),
    expectModel: arg('--expect-model', ''),
    playS: num('--play-s', 20),
    size: w > 0 && h > 0 && dpr > 0 ? { width: Math.round(w), height: Math.round(h), dpr } : null,
    chrome: arg('--chrome', MAC_CHROME),
    playwright: arg('--playwright', CODEX_PLAYWRIGHT),
    watchMs: 2000,
  };
}

class Stopped extends Error {
  constructor(why, by = null) { super(why); this.by = by; }
}
class Refused extends Error {}

const firstLine = (e) => String(e?.message ?? e).split('\n')[0].slice(0, 300);

// ------------------------------------------------------------------------------------------------ the laptop's state
/** The laptop, and no other: refused (never a window) on any machine that is not it. */
export async function isTheLaptop(exec, { platform = process.platform, expectModel = '' } = {}) {
  if (platform !== 'darwin') throw new Refused('not a Mac');
  if (String(await exec(BIN.sysctl, ['-n', 'hw.optional.arm64']) ?? '').trim() !== '1') throw new Refused('not Apple silicon: this is not the laptop');
  if (!/InternalBattery/.test(await exec(BIN.pmset, ['-g', 'batt']) ?? '')) throw new Refused('no battery: this is not the laptop');
  if (expectModel) {
    const model = String(await exec(BIN.sysctl, ['-n', 'hw.model']) ?? '').trim();
    if (model !== expectModel) throw new Refused(`the model is ${model || 'unknown'}, not the laptop's`);
  }
}

/**
 * Everything the watcher (and the start) reads, in one pass, all read-only: {idleSec, console, lidShut, ac, assertions,
 * pidNames, ownPids, busy, sharing}. The lab's own processes are this process's tree and any process started with the
 * run's profile folder (its Chrome and Chrome's helpers); they are left out of the assertions and of the busy rules.
 * `sharing` is the gate's screen-sharing read, again each pass: screensharingd in ps, or an established connection on
 * port 5900 (netstat) -> {screensharingd, vnc} (vnc null when netstat could not be read). `framebufferOn` is the
 * gate's quick display read (the built-in panel's power state): false when it is asleep, null when not read.
 */
export async function readWatch(exec, { profileDir = null, selfPid = process.pid, parentPid = process.ppid } = {}) {
  const [idle, con, lid, batt, asr, ps, net, fb] = await Promise.all([
    exec(BIN.ioreg, ['-r', '-c', 'IOHIDSystem', '-d', '1', '-k', 'HIDIdleTime']),
    exec(BIN.ioreg, ['-n', 'Root', '-d1', '-k', 'IOConsoleUsers']),
    exec(BIN.ioreg, ['-r', '-k', 'AppleClamshellState', '-d', '4']),
    exec(BIN.pmset, ['-g', 'batt']),
    exec(BIN.pmset, ['-g', 'assertions']),
    exec(BIN.ps, BUSY_PS_TREE),
    exec(BIN.netstat, ['-an', '-p', 'tcp']),
    exec(BIN.ioreg, ['-r', '-c', 'IOMobileFramebuffer', '-d1', '-k', 'IOPowerManagement']),
  ]);
  const fbStates = fb == null ? [] : [...String(fb).matchAll(/"CurrentPowerState"=(\d+)/g)].map((m) => Number(m[1]));
  const rows = ps == null ? [] : psRows(ps, { ppid: true });
  const roots = [selfPid, ...rows.filter((r) => profileDir && r.command.includes(profileDir)).map((r) => r.pid)];
  const own = processTree(rows, roots);
  const pidNames = Object.fromEntries(rows.filter((r) => r.pid != null).map((r) => [r.pid, programName(r.command)]));
  return {
    idleSec: idle == null ? null : parseHidIdle(idle),
    console: con == null ? null : parseConsole(con),
    lidShut: lid == null ? null : parseClamshell(lid),
    ac: batt == null ? null : parseBatt(batt),
    assertions: asr == null ? null : parseAssertions(asr),
    pidNames,
    ownPids: [...own],
    busy: ps == null ? null : busyNames(ps, M5_BUSY_RULES, { ppid: true, skipPids: [...own, parentPid] }),
    sharing: {
      screensharingd: ps == null ? null : rows.some((r) => /(?:^|\/)screensharingd(?:\s|$)/.test(r.command)),
      vnc: net == null ? null : (String(net).match(/[.]5900\s.*ESTABLISHED/g) ?? []).length,
    },
    framebufferOn: fbStates.length ? fbStates.some((v) => v > 0) : null,
  };
}

/** One watcher pass -> a stop {by, why} or null; `state.unread` counts the passes in a row with a reading missing. */
export function watchStep(reads, state, { idleStopS = 10 } = {}) {
  const v = macWatchVerdict(reads, { idleStopS, ownPids: reads?.ownPids ?? [] });
  if (v.stop) return v.stop;
  if (reads?.busy?.length) return { by: 'another-tool', why: `stopped: another tool was using it (${reads.busy.slice(0, 4).join(', ')})` };
  // the display went to sleep: no one is watching it, and nothing drawn from here on would count (not a sign of him)
  if (reads?.framebufferOn === false) return { by: null, why: 'stopped: the display went to sleep' };
  const unread = [...v.unread, ...(reads?.busy == null ? ['ps'] : [])];
  state.unread = unread.length ? (state.unread ?? 0) + 1 : 0;
  if (state.unread >= 3) return { by: 'you', why: `stopped: the laptop's state could not be read three times in a row (${unread.join(', ')})` };
  return null;
}

/** The gates read again at the start, before anything opens -> null, or the reason the run does not start. */
export function startVerdict(r, { idleStartS = 900, idleStopS = 10 } = {}) {
  if (r.idleSec == null) return { by: null, why: 'stopped: the idle time could not be read' };
  if (r.idleSec < Math.max(idleStopS, idleStartS)) return { by: 'you', why: `stopped: in use: the keyboard or mouse was touched ${Math.round(r.idleSec)} s ago (needs ${Math.round(idleStartS / 60)} min idle at the start)` };
  if (!r.console) return { by: null, why: "stopped: the screen's state could not be read" };
  if (r.console.screenLocked) return { by: 'you', why: 'stopped: the screen is locked' };
  if (r.console.onConsole !== true || r.console.loginDone !== true) return { by: 'you', why: 'stopped: no one is logged in at the screen' };
  if (r.lidShut === true) return { by: 'you', why: 'stopped: the lid is shut' };
  if (r.lidShut == null) return { by: null, why: "stopped: the lid's state could not be read" };
  if (r.ac === false) return { by: 'you', why: 'stopped: on battery' };
  if (r.ac == null) return { by: null, why: 'stopped: the power source could not be read' };
  const a = judgeAssertions(r.assertions, { ownPids: r.ownPids ?? [], pidNames: r.pidNames ?? {} });
  if (!a.pass) return { by: r.assertions?.complete ? 'you' : null, why: `stopped: ${a.why}` };
  if (r.busy == null) return { by: null, why: 'stopped: busy? whether another run is using it could not be read (ps)' };
  if (r.busy.length) return { by: 'another-tool', why: `stopped: busy: another run is using it (${r.busy.slice(0, 6).join(', ')})` };
  if (r.sharing?.screensharingd || (r.sharing?.vnc ?? 0) > 0) return { by: 'you', why: 'stopped: a screen-sharing session is on' };
  // the gate read the display up to minutes before: asleep now, nothing starts (a refusal; it is never woken)
  if (r.framebufferOn === false) return { by: null, why: 'stopped: the display is asleep (never woken)' };
  return null;
}

// ------------------------------------------------------------------------------------------------ the page
function serve(dir) {
  const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8' };
  const srv = http.createServer((req, res) => {
    let p = '';
    try { p = decodeURIComponent(new URL(req.url, 'http://127.0.0.1').pathname).replace(/^\/+/, '') || PAGE; } catch { /* bad address */ }
    if (!FILES.has(p)) { res.writeHead(404); res.end(); return; }
    res.writeHead(200, { 'Content-Type': types[path.extname(p)] ?? 'application/octet-stream', 'Cache-Control': 'no-store' });
    fs.createReadStream(path.join(dir, p)).pipe(res);
  });
  return new Promise((resolve, reject) => { srv.once('error', reject); srv.listen(0, '127.0.0.1', () => resolve(srv)); });
}

// eval-fleet.mjs's IN_PAGE_INSTALL, cut to what is read here: page errors, console errors, failed shaders.
export const IN_PAGE = `(() => {
  if (window.__labObs) return;
  const obs = { errors: [] };
  const push = (m) => { const s = String(m || 'error').replace(/\\s+/g, ' ').trim().slice(0, 240); if (s && !obs.errors.includes(s) && obs.errors.length < 20) obs.errors.push(s); };
  addEventListener('error', (e) => push((e && e.message) || 'error'));
  addEventListener('unhandledrejection', (e) => { const r = e && e.reason; push((r && r.message) || r || 'rejection'); });
  const ce = console.error ? console.error.bind(console) : null;
  if (ce) console.error = (...a) => { try { push('console.error: ' + a.map((x) => (typeof x === 'string' ? x : (x && x.message) || String(x))).join(' ')); } catch {} return ce(...a); };
  for (const C of [window.WebGL2RenderingContext, window.WebGLRenderingContext]) {
    if (!C || !C.prototype) continue;
    const gsp = C.prototype.getShaderParameter;
    C.prototype.getShaderParameter = function (s, p) { const v = gsp.call(this, s, p); if (p === this.COMPILE_STATUS && v === false) push('WebGL shader compile failed'); return v; };
    const gpp = C.prototype.getProgramParameter;
    C.prototype.getProgramParameter = function (g, p) { const v = gpp.call(this, g, p); if (p === this.LINK_STATUS && v === false) push('WebGL program link failed'); return v; };
  }
  window.__labObs = obs;
})();`;

// What runs in the page (handed to page.evaluate: each uses nothing of this file). The page's API is window.orbiflow
// (window.fn on builds before the rename).
export const PAGE_FN = {
  up: () => { const o = window.orbiflow || window.fn; return !!(o && o.state && o.sync && o.fidelity && o.perf && o.skipLog && o.path && o.goOn && o.play); },
  telemetry: () => {
    const o = window.orbiflow || window.fn, s = o && o.skipLog;
    return { endpoint: s && typeof s.getEndpoint === 'function' ? String(s.getEndpoint()) : null, canPause: !!(s && typeof s.setPaused === 'function') };
  },
  pause: () => { const o = window.orbiflow || window.fn; o.skipLog.setPaused(true); o.sync.reset(); o.fidelity.reset(); o.perf.reset(); return true; },
  play: (rate) => {
    const o = window.orbiflow || window.fn;
    const was = (o.path.get && o.path.get()) || {};
    o.path.set({ rate, dir: was.dir });
    const went = !!o.goOn(true);
    const p = o.play && o.play();
    const now = (o.path.get && o.path.get()) || {};
    return { went, kind: p ? p.kind : null, rate: now.rate == null ? null : now.rate };
  },
  reset: () => { const o = window.orbiflow || window.fn; o.sync.reset(); o.fidelity.reset(); o.perf.reset(); return true; },
  read: (n) => {
    const o = window.orbiflow || window.fn;
    const g = o.sync.get() || {}, f = o.fidelity.get() || {}, m = (o.fidelity.mark && o.fidelity.mark()) || {};
    const causes = {};
    for (const ev of g.events || []) for (const k of ev.kinds || ['late']) causes[k] = (causes[k] || 0) + 1;
    const gh = f.ghost || {};
    const p = (o.perf.summary && o.perf.summary(n)) || {};
    const st = (x) => (x && x.n > 0 ? { n: x.n, p50: x.p50, p95: x.p95, max: x.max } : null);
    const pk = o.play && o.play();
    const s = o.skipLog;
    const num = (v) => (typeof v === 'number' && isFinite(v) ? v : null);
    return {
      frames: g.frames || 0, skips: g.skips || 0, by: g.by || null, clockHz: g.clockHz || null, causes,
      pops: f.pops || 0, grade: f.grade || null,
      ghost: { ghostFrames: num(gh.ghostFrames), movingFrames: num(gh.movingFrames), shutterCoveredPct: num(gh.shutterCoveredPct), stepPx: num(gh.stepPx),
        maxScore: num(gh.maxScore), grade: gh.grade || null, copies: num(gh.copies) },
      ghostText: String(m.ghostText || ''),
      perf: { frames: num(p.frames), script: st(p.scriptTotalMs), gpu: st(p.gpuTotalMs) },
      playKind: pk ? pk.kind : null,
      endpoint: s && typeof s.getEndpoint === 'function' ? String(s.getEndpoint()) : null,
      visible: document.visibilityState, build: window.__ORBIFLOW_BUILD__ || window.__FN_BUILD__ || null,
      ua: navigator.userAgent, errors: (window.__labObs && window.__labObs.errors) || [],
    };
  },
  stop: () => { const o = window.orbiflow || window.fn; try { o.goOn(false); } catch (e) { /* stopped */ } return true; },
};

const r2 = (v) => (Number.isFinite(Number(v)) && v !== null ? Math.round(Number(v) * 100) / 100 : null);

/**
 * One cell: load, the telemetry assertion, Play at its pace, the hold, the meters. -> a row (frames null when it is not
 * counted, with the reason in `note`). `posts` is the context's count of ingest posts ({n}), reset here. `hold(ms)`
 * throws Stopped when the run is stopped.
 */
export async function runOne(page, sc, { port, playS = 20, hold, posts = { n: 0 }, settleMs = 1500, playSettleMs = 700, upMs = 20_000, now = Date.now, stopReason = () => null } = {}) {
  const row = {
    id: sc.id, cell: sc.cell ?? null, view: sc.view ?? null, act: 'play', hash: sc.hash, rate: sc.rate ?? null,
    frames: null, skips: null, pops: null, errors: [], note: null, telemetry: null, play: null,
  };
  posts.n = 0;
  const t = now();
  const notCounted = (why) => { row.note = why; return row; };
  try {
    await page.goto('about:blank');
    await page.goto(`http://127.0.0.1:${port}/${PAGE}#${sc.load ?? sc.hash}`, { waitUntil: 'load', timeout: 30_000 });
    let up = false;
    const until = now() + upMs;
    while (!up && now() < until) {
      up = await page.evaluate(PAGE_FN.up).catch(() => false);
      if (!up) await hold(100);
    }
    if (!up) return notCounted('failed: the page has no orbiflow API (an older build?)');
    const tel = await page.evaluate(PAGE_FN.telemetry);
    row.telemetry = { endpoint: tel?.endpoint ?? null, paused: false, posts: 0 };
    if (tel?.endpoint !== '' || !tel?.canPause) { row.dropped = 'telemetry'; return notCounted('telemetry was on: not measured'); }
    await page.evaluate(PAGE_FN.pause);
    row.telemetry.paused = true;
    await hold(700);
    await page.evaluate(PAGE_FN.pause);
    await hold(settleMs);
    const pl = await page.evaluate(PAGE_FN.play, Number(sc.rate) || 4);
    row.play = pl ?? null;
    if (!pl?.went || pl?.kind !== 'go') return notCounted(`Play did not start (${!pl?.went ? 'orbiflow.goOn(true) said no: a still view, a decomposition, or no picture' : `Play is ${pl?.kind ?? 'off'}`}): not counted`);
    await hold(playSettleMs);
    await page.evaluate(PAGE_FN.reset);
    const a0 = now();
    await hold(playS * 1000);
    const seconds = (now() - a0) / 1000;
    const s = await page.evaluate(PAGE_FN.read, Math.max(60, Math.round(playS * 120)));
    await page.evaluate(PAGE_FN.stop).catch(() => {});
    row.telemetry.posts = posts.n;
    if (s?.endpoint != null) row.telemetry.endpoint = s.endpoint;
    const g = s?.ghost ?? {};
    const script = s?.perf?.script ?? null, gpu = s?.perf?.gpu ?? null;
    Object.assign(row, {
      seconds: Math.round(seconds * 10) / 10, by: s?.by ?? null, clockHz: s?.clockHz ? Math.round(s.clockHz * 10) / 10 : null, causes: s?.causes ?? {},
      pops: Number.isFinite(s?.pops) ? s.pops : null, fidGrade: s?.grade ?? null,
      ghostFrames: s?.ghostText ? (parseInt(s.ghostText, 10) || 0) : 0, ghostText: s?.ghostText ?? '',
      meterGhostFrames: g.ghostFrames ?? null, movingFrames: g.movingFrames ?? null, shutterCoveredPct: g.shutterCoveredPct ?? null,
      ghostStepPx: r2(g.stepPx), ghostMax: r2(g.maxScore), ghostGrade: g.grade ?? null, copies: r2(g.copies),
      scriptP50Ms: r2(script?.p50), scriptP95Ms: r2(script?.p95), gpuP50Ms: r2(gpu?.p50), gpuP95Ms: r2(gpu?.p95), perfFrames: s?.perf?.frames ?? null,
      playKind: s?.playKind ?? null, build: s?.build ?? null, ua: s?.ua ?? null,
    });
    row.costP50Ms = row.scriptP50Ms == null ? null : r2(row.scriptP50Ms + (row.gpuP50Ms ?? 0));
    row.costP95Ms = row.scriptP95Ms == null ? null : r2(row.scriptP95Ms + (row.gpuP95Ms ?? 0));
    row.errors.push(...(Array.isArray(s?.errors) ? s.errors : []));
    if (posts.n > 0) { row.dropped = 'telemetry'; return notCounted(`the page tried to send telemetry (${posts.n} ${posts.n === 1 ? 'post' : 'posts'}, answered here): not measured`); }
    if (s?.endpoint !== '') { row.dropped = 'telemetry'; return notCounted('telemetry was on: not measured'); }
    if (s?.playKind !== 'go') return notCounted(`Play stopped during the hold (${s?.playKind ?? 'off'}): not counted`);
    // A page that drew far fewer frames than the hold allows was not on screen (display asleep, window covered): its
    // counts are not kept, so they cannot pass for a clean run.
    const frames = Number(s?.frames) || 0;
    if (s?.visible !== 'visible' || frames < 0.3 * 60 * seconds) return notCounted(`the page drew ${frames} frames in ${Math.round(seconds)} s (${s?.visible}): not counted`);
    row.frames = frames;
    row.skips = Number(s?.skips) || 0;
  } catch (e) {
    const why = e instanceof Stopped ? e.message : stopReason();
    row.note = why ? `${why} during this one: not counted` : `failed: ${firstLine(e).slice(0, 200)}`;
  } finally {
    row.ms = now() - t;
  }
  return row;
}

// ------------------------------------------------------------------------------------------------ the run
/** Playwright's version, from the package.json beside the module run.mjs imports (the M5's runtime updates itself,
 *  outside the approved commit): recorded in the result, so a change shows. null when it cannot be read. */
export function playwrightVersion(modulePath, read = (f) => fs.readFileSync(f, 'utf8')) {
  try {
    const v = JSON.parse(read(path.join(path.dirname(modulePath), 'package.json')))?.version;
    return typeof v === 'string' && /^[0-9A-Za-z.+-]{1,40}$/.test(v) ? v : null;
  } catch {
    return null;
  }
}

function defaultExec(cmd, args) {
  return new Promise((res) => execFile(cmd, args, { timeout: 10_000, maxBuffer: 16 << 20 }, (err, so) => res(err ? null : String(so))));
}

/** Only this run's own folder: <home>/…/<YYYY-MM-DD>/m5. */
export function removableDir(dir, home = os.homedir()) {
  return /^m5(?:-[a-z0-9]+)?$/.test(path.basename(dir)) && /^\d{4}-\d{2}-\d{2}$/.test(path.basename(path.dirname(dir))) && dir.startsWith(`${home}/`);
}
function removeFolder(dir) {
  try { fs.rmSync(dir, { recursive: true, force: true }); } catch { /* gone */ }
  try { fs.rmdirSync(path.dirname(dir)); } catch { /* not empty: another run's folder is there */ }
}

/**
 * The whole run -> its JSON (never throws). deps (tests): exec, exists, serve, importPlaywright, platform, pid, ppid,
 * home, removeDir, now, sleep, onSignal.
 */
export async function run(o, deps = {}) {
  const exec = deps.exec ?? defaultExec;
  const exists = deps.exists ?? fs.existsSync;
  const now = deps.now ?? Date.now;
  const sleep = deps.sleep ?? ((ms) => new Promise((r) => setTimeout(r, ms)));
  const pid = deps.pid ?? process.pid, ppid = deps.ppid ?? process.ppid;
  const t0 = now();
  const profileDir = path.join(o.dir, 'profile');
  const size = o.size;
  const out = {
    schema: SCHEMA, ok: false, opened: false, stopped: null, stoppedBy: null, refused: null, startedAt: new Date(t0).toISOString(), endedAt: null,
    build: null, browser: null, chrome: null, playwright: null, profile: 'temporary profile', size: size ? `${size.width}x${size.height}@${size.dpr}` : null,
    gates: null, telemetry: { posts: 0 }, scenarios: [], errors: [],
  };
  const stop = {
    reason: null, by: null, hooks: [],
    set(reason, by = null) {
      if (this.reason) return;
      this.reason = reason;
      this.by = by;
      for (const f of this.hooks) { try { f(reason); } catch { /* closing anyway */ } }
    },
  };
  const hold = async (ms) => {
    const end = now() + ms;
    while (now() < end) {
      if (stop.reason) throw new Stopped(stop.reason, stop.by);
      await sleep(Math.min(250, Math.max(0, end - now())));
    }
    if (stop.reason) throw new Stopped(stop.reason, stop.by);
  };
  deps.onSignal?.(() => stop.set('stopped: the run was told to stop'));
  let srv = null, ctx = null, watcher = null, cap = null;
  const posts = { n: 0, total: 0 };
  try {
    if (!size) throw new Error("no --width, --height and --dpr: the size is the laptop's profile in tools/lib/devices.mjs, handed over by the Intel");
    const spec = JSON.parse(fs.readFileSync(path.join(o.dir, 'cells.json'), 'utf8'));
    const scenarios = (Array.isArray(spec.scenarios) ? spec.scenarios : []).filter((s) => s && typeof s.hash === 'string' && s.id);
    if (!scenarios.length) throw new Error('cells.json holds no scenario');
    await isTheLaptop(exec, { platform: deps.platform ?? process.platform, expectModel: o.expectModel });
    const r0 = await readWatch(exec, { profileDir, selfPid: pid, parentPid: ppid });
    const a0 = judgeAssertions(r0.assertions, { ownPids: r0.ownPids, pidNames: r0.pidNames });
    out.gates = { idleSec: r0.idleSec, lidShut: r0.lidShut, ac: r0.ac, ...a0.facts, busy: r0.busy };
    // A sign of him at the start is a stop by him (it ends the night), another run on it one by another tool; a reading
    // it could not take is a refusal (a later round may try again), never a stop that no one made.
    const no = startVerdict(r0, o);
    if (no) throw no.by ? new Stopped(no.why, no.by) : new Refused(no.why.replace(/^stopped: /, ''));
    if (!exists(o.chrome)) throw new Error(`the browser could not be started: no Google Chrome at ${o.chrome.replace(deps.home ?? os.homedir(), '~')}`);
    if (!deps.importPlaywright && !exists(o.playwright)) throw new Error(`the browser could not be started: no Playwright at ${o.playwright.replace(deps.home ?? os.homedir(), '~')}`);
    srv = await (deps.serve ?? serve)(o.dir);
    const port = srv.address().port;
    const { chromium } = await (deps.importPlaywright ?? ((p) => import(pathToFileURL(p).href)))(o.playwright);
    out.playwright = (deps.playwrightVersion ?? playwrightVersion)(o.playwright);
    // The watcher and the cap run from here: a sign of him during the launch closes the window at once.
    const wstate = { unread: 0 };
    let busyPass = false;
    watcher = setInterval(async () => {
      if (busyPass || stop.reason) return;
      busyPass = true;
      try {
        const r = await readWatch(exec, { profileDir, selfPid: pid, parentPid: ppid });
        const s = watchStep(r, wstate, o);
        if (s) stop.set(s.why, s.by);
      } finally { busyPass = false; }
    }, o.watchMs ?? 2000);
    cap = setTimeout(() => stop.set(`stopped: the ${Math.round(o.capMs / 60000)}-minute cap`), o.capMs);
    const con = parseConsole(await exec(BIN.ioreg, ['-n', 'Root', '-d1', '-k', 'IOConsoleUsers']) ?? '');
    if (con.screenLocked) throw new Stopped('stopped: the screen locked', 'you');
    if (stop.reason) throw new Stopped(stop.reason, stop.by);
    try {
      ctx = await chromium.launchPersistentContext(profileDir, {
        executablePath: o.chrome,
        headless: false,
        viewport: { width: size.width, height: size.height },
        deviceScaleFactor: size.dpr,
        colorScheme: 'dark',
        args: ['--no-first-run', '--no-default-browser-check', '--window-position=0,0', `--window-size=${size.width},${size.height + 90}`],
      });
    } catch (e) {
      throw new Error(`the browser could not be started: ${firstLine(e).slice(0, 200)}`);
    }
    out.opened = true;
    stop.hooks.push(() => { ctx?.close().catch(() => {}); });
    if (stop.reason) throw new Stopped(stop.reason, stop.by);   // asked during the launch: the window closes in finally
    await ctx.route((url) => String(url?.pathname ?? '').endsWith(INGEST_PATH), async (route) => {
      posts.n++;
      posts.total++;
      await route.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: '{"ok":true,"inserted":0,"ids":[]}' });
    });
    await ctx.addInitScript(IN_PAGE);
    const page = ctx.pages()[0] ?? await ctx.newPage();
    page.on?.('pageerror', (e) => { if (out.errors.length < 20) out.errors.push(`pageerror: ${firstLine(e).slice(0, 200)}`); });
    for (const sc of scenarios) {
      if (stop.reason) break;
      if (now() - t0 > o.capMs - (o.playS + 25) * 1000) { out.errors.push('the cap was near: the remaining cells were left out'); break; }
      const row = await runOne(page, sc, { port, playS: o.playS, hold, posts, now, settleMs: o.settleMs ?? 1500, playSettleMs: o.playSettleMs ?? 700, stopReason: () => stop.reason });
      out.build ??= row.build ?? null;
      out.browser ??= (/Chrome\/([\d.]+)/.exec(row.ua || '') || [])[1] || null;
      delete row.build;
      delete row.ua;
      out.scenarios.push(row);
    }
    out.ok = !stop.reason;
  } catch (e) {
    if (e instanceof Refused) out.refused = e.message;
    else if (e instanceof Stopped) stop.set(e.message, e.by);
    else out.errors.push(firstLine(e));
  } finally {
    if (watcher) clearInterval(watcher);
    if (cap) clearTimeout(cap);
    out.stopped = stop.reason;
    out.stoppedBy = stop.by;
    out.telemetry.posts = posts.total;
    out.chrome = out.browser ? `Google Chrome ${out.browser}` : null;
    try { await ctx?.close(); } catch { /* closed */ }
    try { srv?.close(); srv?.closeAllConnections?.(); } catch { /* stopped */ }
    if (removableDir(o.dir, deps.home ?? os.homedir())) (deps.removeDir ?? removeFolder)(o.dir);
    out.endedAt = new Date(now()).toISOString();
  }
  return out;
}

// ------------------------------------------------------------------------------------------------ main
const isMain = (() => { try { return import.meta.url === pathToFileURL(fs.realpathSync(process.argv[1] ?? '')).href; } catch { return false; } })();
if (isMain) {
  const o = parseArgs(process.argv.slice(2));
  // The last resort: nothing may outlive the cap by more than a minute.
  const last = setTimeout(() => {
    if (removableDir(o.dir)) removeFolder(o.dir);
    process.exit(3);
  }, o.capMs + 60_000);
  last.unref();
  process.stdout.on('error', () => { /* the ssh link went away: finish and clean up anyway */ });
  const out = await run(o, {
    onSignal: (f) => { for (const sig of ['SIGTERM', 'SIGINT', 'SIGHUP']) process.on(sig, f); },
  });
  process.stdout.write(`${JSON.stringify(out)}\n`, () => process.exit(0));
}

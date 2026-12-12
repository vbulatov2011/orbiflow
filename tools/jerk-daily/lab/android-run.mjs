#!/usr/bin/env node
// lab/android-run.mjs — a phone's lab run (the Pixel 9 at night; the Pixel 10 on demand), on the laptop. DESIGN-v3 §4,
// §5, §8. lib/lab/devices.mjs copies this file, parse.mjs, cells.json, orbiflow's tools/sync-android.mjs (patched
// there: it never presses KEYCODE_WAKEUP, never runs `am start` or `adb devices`, opens its tabs in a browser context
// of the run's own and names each tab and the context on stderr, and refuses to measure unless the page's telemetry
// endpoint reads '') and the built docs/index.html (with docs/orbiflow-coi-sw.js) to <m5.work>/<date>/android-<key>-<run>/,
// and runs over ssh
//   node android-run.mjs --dir <that folder> --adb <adb> --serial <serial> --key pixel9 --name 'the Pixel 9'
//        --cap-s 360 --activity-min 10 [--hold-s 20] [--own-profile-approved]
// One JSON line comes out; the serial never appears in it.
//
// 0. adb's server must be running already (pgrep): with none, the run asks adb nothing and does not start (a started
//    server would connect the phones paired for wireless debugging).
// 1. adb's forward and reverse lists are read first: an entry for the phone already there is another run on it, and
//    the run does not start. Nor does it when ps shows a process naming the phone, running a suite on it or an
//    `adb … install` (this process and its parent left out). The ports are chosen among those not taken.
// 2. The gates are read once more on the spot (one user, unlocked, awake, untouched for 10 min, Chrome in front, on a
//    charger with Stay awake on for it, nothing playing).
// 3. `adb shell getevent` streams the phone's own input devices from here on: any touch or key on the phone (EV_KEY,
//    EV_REL, EV_ABS) stops the run as `stoppedBy: 'you'`. When getevent cannot be read the run does not start.
// 4. Watch only, with no input event at all: for each cell (at most 3; the attended first run 1), sync-android.mjs
//    --do watch --hash '<the cell's address with rate and play=1>' --seconds 20 --json, against the local copy served
//    through `adb reverse`. The page starts Play from its address; nothing touches the phone, and a touch the page
//    sees in a watch cell drops the cell. Never --url, so never a live page.
// 5. While the cells run the phone is read every 2 s, and so are the laptop's ps and adb's lists:
//    - a sign of him stops the run as `stoppedBy: 'you'`, which ends the night for every device: the phone asleep or
//      locked, unplugged, something starting to play (dumpsys media_session, dumpsys audio), another app or the
//      notification shade in front, or three readings in a row it could not take;
//    - another tool stops it as `stoppedBy: 'another-tool'`, which ends this device's night only: a busy rule in ps,
//      an `adb … install`, an adb forward or reverse entry that is not the run's own, the package installer in front,
//      or a window in front while an install runs or within 60 s of one (android-autoupdate's dialog is not his).
//    6 minutes at most.
// 6. Afterwards, on every path: every tab it named is closed by its id, then asked for by its id (never a list of his
//    tabs) to tell that none is left, and its contexts disposed of (Chrome's DevTools socket is given 5 s to answer);
//    the run's own adb entries are removed (the forwards on its CDP and closing ports, the reverse on its HTTP port),
//    and only those: a new entry of another tool is left, and named in `errors`; the folder is deleted. A signal before
//    a cell starts stops the run there. If the run is still going at its cap plus 60 s (a socket that never answers),
//    a last resort stops the suite, removes the run's own entries and its folder, and exits 3.
import { execFile, execFileSync, spawn } from 'node:child_process';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import {
  ADB_SERVER_WHY, adbEntries, androidLoopVerdict, BUSY_PS_TREE, busyNames, entryPort, foreignEntries, inputEventKind, installAgeSec, judgeAndroidGates, mask,
  parseAndroidGates, parsePhoneReads, PHONE_GATE_SCRIPT, PHONE_INSTALL_SCRIPT, PHONE_LOOP_SCRIPT, PIXEL_BUSY_RULES, processTree, psRows,
} from './parse.mjs';

export const SCHEMA = 'jerk-daily/android-run/v1';
export const CHROME = 'com.android.chrome';
const n0 = (v) => (Number.isFinite(Number(v)) && v !== null && v !== '' ? Number(v) : null);
const firstLine = (e) => String(e?.message ?? e).split('\n')[0].slice(0, 300);

export function parseArgs(argv) {
  const arg = (k, d) => { const i = argv.indexOf(k); return i >= 0 && i + 1 < argv.length ? argv[i + 1] : d; };
  const num = (k, d) => { const v = Number(arg(k, d)); return Number.isFinite(v) ? v : d; };
  return {
    dir: path.resolve(arg('--dir', path.dirname(fileURLToPath(import.meta.url)))),
    adb: arg('--adb', 'adb'),
    serial: arg('--serial', ''),
    key: arg('--key', 'pixel9'),
    name: arg('--name', 'the phone'),
    capMs: num('--cap-s', 360) * 1000,
    activityMin: num('--activity-min', 10),
    holdS: num('--hold-s', 20),
    ownProfile: argv.includes('--own-profile-approved'),
    loopMs: 2000,
  };
}

// ------------------------------------------------------------------------------------------------ the reads
/** The run's own processes: this one's tree (its adb calls, getevent, each suite and the suite's adb calls) and its
 *  parent (the ssh session's shell, whose command line names the serial). */
export function ownPids(psText, { selfPid = process.pid, parentPid = process.ppid } = {}) {
  return [...processTree(psRows(psText, { ppid: true }), [selfPid]), parentPid];
}

/**
 * One pass of the 2 s loop -> {stop: {by, why} | null, state}. deps: adb(args, timeoutMs) -> {ok, out, err} (always
 * with -s <serial>), ps() -> {ok, out} (`ps -axo pid,ppid,etime,command`), now(). ctx: {serial, name, own: {forward:
 * [ports], reverse: [ports]}, state, selfPid, parentPid}.
 */
export async function loopOnce(deps, ctx) {
  const [ph, ps, fw, rv] = await Promise.all([
    deps.adb(['shell', PHONE_LOOP_SCRIPT], 10_000), deps.ps(), deps.adb(['forward', '--list'], 10_000), deps.adb(['reverse', '--list'], 10_000),
  ]);
  const hits = [];
  const busy = ps?.ok
    ? busyNames(ps.out, PIXEL_BUSY_RULES, { ppid: true, serial: ctx.serial, name: ctx.name, skipPids: ownPids(ps.out, ctx), hits })
    : null;
  const pass = {
    phone: ph?.ok ? parsePhoneReads(ph.out) : { complete: false },
    busy: busy ?? [],
    install: hits.some((r) => r.install),
    foreign: fw?.ok && rv?.ok ? foreignEntries({ forward: fw.out, reverse: rv.out, serial: ctx.serial, ownForward: ctx.own?.forward ?? [], ownReverse: ctx.own?.reverse ?? [] }) : {},
  };
  if (busy == null || !fw?.ok || !rv?.ok) pass.phone = { complete: false };   // a read missing counts as an unread pass
  const now = deps.now();
  let v = androidLoopVerdict(pass, { now, state: ctx.state });
  if (v.needInstallAge) {
    const r = await deps.adb(['shell', PHONE_INSTALL_SCRIPT], 20_000);
    v = androidLoopVerdict({ ...pass, install: false, installAgeSec: r?.ok ? installAgeSec(r.out) : null }, { now, state: v.state });
  }
  ctx.state = v.state;
  return v.stop;
}

/** The phone's gates read on the spot -> {facts, pass, why, by}. A refusal that shows him (locked, touched, another app,
 *  unplugged, something playing, asleep) is his ('you'); one that could not be read is no one's. */
export async function spotGates(deps, { activityMin = 10, name = 'the phone', serial = null } = {}) {
  const st = await deps.adb(['get-state'], 20_000);
  const ph = st.ok && st.out.trim() === 'device' ? await deps.adb(['shell', PHONE_GATE_SCRIPT], 20_000) : { ok: false, out: '' };
  // adb's server: run() found it running before any adb call (deps.serverUp)
  const text = ['@server', 'up', '@state', st.ok ? st.out.trim() : (st.err || 'absent').trim(), ph.out ?? '', '@end'].join('\n');
  const facts = parseAndroidGates(text, { serial });
  const j = judgeAndroidGates(facts, { activityMinMin: activityMin, name });
  const his = facts.state === 'device' && facts.complete && (facts.locked === true || (facts.activityAgeMin != null && facts.activityAgeMin < activityMin)
    || (facts.focusApp && !facts.chromeInFront) || facts.plugged === false || facts.mediaPlaying?.length > 0 || facts.audioStarted?.length > 0
    || (facts.wakefulness && facts.wakefulness !== 'Awake'));
  return { facts, ...j, by: j.pass ? null : his ? 'you' : null };
}

// ------------------------------------------------------------------------------------------------ a cell
/** The suite's stderr -> the ids it named (JERK_TARGET, JERK_CONTEXT) and how its tabs were opened. */
export function namedOf(stderr) {
  const ids = (re) => [...new Set([...String(stderr ?? '').matchAll(re)].map((m) => m[1]).filter((x) => x && x !== 'undefined' && x !== 'null'))];
  return {
    targets: ids(/^JERK_TARGET (\S+)$/gm),
    contexts: ids(/^JERK_CONTEXT (\S+)$/gm),
    own: /^JERK_MODE own$/m.test(String(stderr ?? '')),
    refusal: (/JERK_REFUSE (.*)$/m.exec(String(stderr ?? '')) ?? [])[1] ?? null,
    telemetry: /JERK_TELEMETRY/.test(String(stderr ?? '')),
  };
}

const lastJsonLine = (text) => {
  const line = String(text ?? '').trim().split('\n').reverse().find((l) => l.trim().startsWith('{'));
  if (!line) return null;
  try { return JSON.parse(line); } catch { return null; }
};

/**
 * One cell's outcome -> a row. Counted (frames kept) only when the suite gave its JSON, nothing stopped it, the page
 * saw no touch (watch only), the telemetry check passed, and Play was going at the end when the suite says so. The
 * page's count is kept beside Android's record (SurfaceFlinger's own presents): pictures late or never shown, those
 * at a counted skip, and skips with no late picture behind them.
 */
export function cellResult(sc, { code = null, stdout = '', stderr = '', stopped = null } = {}) {
  const named = namedOf(stderr);
  const j = lastJsonLine(stdout);
  const row = {
    id: sc.id, cell: sc.cell ?? null, view: sc.view ?? null, act: 'play', hash: sc.hash, rate: sc.rate ?? null, code,
    frames: null, skips: null, pops: null, errors: [], note: null, telemetry: { endpoint: null, paused: null, posts: null }, touches: null,
  };
  const tail = String(stderr ?? '').split('\n').filter((l) => l.trim() && !/^JERK_(TARGET|CONTEXT|MODE) /.test(l)).slice(-1)[0] ?? '';
  if (named.telemetry) { row.dropped = 'telemetry'; row.telemetry.endpoint = 'not empty'; row.note = 'telemetry was on: not measured'; return row; }
  if (named.refusal) { row.note = `refused: ${named.refusal.slice(0, 240)}`; row.refused = true; return row; }
  if (stopped) { row.note = `${stopped} during this one: not counted`; if (!j) return row; }
  if (!j) { row.note = `the suite gave no result (exit ${code ?? '?'})${tail ? `: ${tail.replace(/^sync-android: /, '').slice(0, 200)}` : ''}`; return row; }
  // The patched S.start threw unless the endpoint read '' and then paused the log: a JSON means both held.
  row.telemetry = { endpoint: '', paused: true, posts: null };
  const late = n0(j.late) ?? 0, lost = n0(j.lost) ?? 0, counted = n0(j.counted) ?? 0, backed = n0(j.backed) ?? 0, skips = n0(j.skips);
  const g = j.ghostMeter && typeof j.ghostMeter === 'object' ? j.ghostMeter : {};
  Object.assign(row, {
    pops: n0(j.pops), ghostFrames: n0(j.ghostFrames), meterGhostFrames: n0(g.ghostFrames ?? j.ghostFrames), movingFrames: n0(g.movingFrames),
    shutterCoveredPct: n0(g.shutterCoveredPct), ghostStepPx: n0(g.stepPx), ghostMax: n0(g.maxScore), ghostGrade: g.grade ?? null, copies: n0(g.copies),
    fidGrade: j.fidGrade ?? null, playKind: j.playKind ?? null, playRate: n0(j.playRate),
    errors: Array.isArray(j.errors) ? j.errors.map(String).slice(0, 8) : [],
    touches: Array.isArray(j.touches) ? j.touches.length : n0(j.touches),
    android: {
      agrees: !!j.ok, late, lost, pictures: late + lost, atCountedSkip: counted, missedByPage: Math.max(0, late + lost - counted),
      withoutPicture: skips == null ? null : Math.max(0, skips - backed), panelHz: n0(j.panelHz) == null ? null : Math.round(j.panelHz * 10) / 10,
      seconds: n0(j.seconds) == null ? null : Math.round(j.seconds * 10) / 10, compared: n0(j.compared),
    },
    device: j.device ?? null,
  });
  if (stopped) return row;
  if (row.touches > 0) { row.dropped = 'touch'; row.note = `the page saw ${row.touches} ${row.touches === 1 ? 'touch' : 'touches'} in a watch-only cell: not counted`; return row; }
  if (j.playKind !== undefined && j.playKind !== 'go') { row.note = `Play was not going on the phone at the end of the cell (${j.playKind ?? 'off'}): not counted`; return row; }
  row.frames = n0(j.frames);
  row.skips = skips;
  row.note = j.ok ? "the page's count agrees with Android's record" : "the page's count and Android's record disagree";
  return row;
}

// ------------------------------------------------------------------------------------------------ clean-up
/** Closes what the run named, by id only, through a forward of its own; then asks for each tab by its id
 *  (Target.getTargetInfo: never a list) to tell how many are left. In his own profile (approved) the run's address
 *  has its storage cleared as well. -> {named, closed, left, contexts, cleared}; left is null when it could not be
 *  asked. */
export async function closeLeft({ targets = [], contexts = [], origin = null }, port, deps) {
  const done = { named: targets.length, closed: 0, left: targets.length ? null : 0, contexts: 0, cleared: false };
  if (!targets.length && !contexts.length && !origin) return done;
  if (typeof WebSocket !== 'function') return done;
  const f = await deps.adb(['forward', `tcp:${port}`, 'localabstract:chrome_devtools_remote'], 10_000);
  if (!f.ok) return done;
  try {
    // Chrome may hold the socket open and never answer: 5 s, by the signal and by a timer of its own (a fetch that
    // ignores its signal is cut as well).
    const ms = deps.fetchTimeoutMs ?? 5000;
    const get = (deps.fetch ?? fetch)(`http://127.0.0.1:${port}/json/version`, { signal: AbortSignal.timeout(ms) }).then((r) => r.json());
    let timer;
    const v = await Promise.race([get, new Promise((_, rej) => { timer = setTimeout(() => rej(new Error('DevTools did not answer')), ms + 500); })]).finally(() => clearTimeout(timer));
    const ws = new WebSocket(String(v.webSocketDebuggerUrl).replace(/ws:\/\/[^/]+/, `ws://127.0.0.1:${port}`));
    await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; setTimeout(rej, 5000); });
    let id = 0;
    const pending = new Map();
    ws.onmessage = (m) => { try { const d = JSON.parse(m.data); pending.get(d.id)?.(d); } catch { /* not ours */ } };
    const send = (method, params) => new Promise((res) => { const n = ++id; pending.set(n, res); ws.send(JSON.stringify({ id: n, method, params })); setTimeout(() => res(null), 3000); });
    for (const targetId of targets) if ((await send('Target.closeTarget', { targetId }))?.result?.success) done.closed++;
    let left = 0, asked = 0;
    for (const targetId of targets) {
      const r = await send('Target.getTargetInfo', { targetId });
      if (r == null) continue;
      asked++;
      if (r.result?.targetInfo) left++;
    }
    done.left = asked === targets.length ? left : null;
    for (const browserContextId of contexts) if ((await send('Target.disposeBrowserContext', { browserContextId }))?.result) done.contexts++;
    if (origin) done.cleared = !!(await send('Storage.clearDataForOrigin', { origin, storageTypes: 'all' }))?.result;
    ws.close();
  } catch { /* Chrome is gone, and its tabs with it: left stays unknown unless nothing was named */ }
  return done;
}

// ------------------------------------------------------------------------------------------------ the run
const freeLocal = (port) => new Promise((res) => { const s = net.createServer(); s.once('error', () => res(false)); s.listen(port, '127.0.0.1', () => s.close(() => res(true))); });
async function pickPort(from, taken, avoid = new Set(), free = freeLocal) {
  for (let p = from; p < from + 40; p++) if (!taken.has(`tcp:${p}`) && !avoid.has(p) && await free(p)) return p;
  throw new Error(`no free port from ${from}`);
}

function defaultDeps(o) {
  const adb = (args, timeout = 20_000) => new Promise((res) => execFile(o.adb, ['-s', o.serial, ...args], { timeout, maxBuffer: 32 << 20 }, (err, so, se) => res({ ok: !err, out: String(so ?? ''), err: String(se ?? '') })));
  return {
    adb,
    ps: () => new Promise((res) => execFile('ps', BUSY_PS_TREE, { timeout: 10_000, maxBuffer: 16 << 20 }, (err, so) => res({ ok: !err, out: String(so ?? '') }))),
    now: Date.now,
    serverUp: () => new Promise((res) => execFile('pgrep', ['-x', 'adb'], { timeout: 10_000 }, (err) => res(!err))),
    sleep: (ms) => new Promise((r) => setTimeout(r, ms)),
    exists: fs.existsSync,
    freePort: freeLocal,
    spawnSuite: (args, env) => spawn(process.execPath, args, { cwd: o.dir, stdio: ['ignore', 'pipe', 'pipe'], detached: true, env: { ...process.env, ...env } }),
    killSuite: (child) => {
      try { process.kill(-child.pid, 'SIGTERM'); } catch { try { child.kill('SIGTERM'); } catch { /* gone */ } }
      setTimeout(() => { try { process.kill(-child.pid, 'SIGKILL'); } catch { /* gone */ } }, 5000).unref();
    },
    watchInput: (onHand, onLost) => new Promise((resolve, reject) => {
      let g;
      try { g = spawn(o.adb, ['-s', o.serial, 'shell', '-tt', 'getevent', '-q'], { stdio: ['pipe', 'pipe', 'pipe'] }); } catch (e) { reject(e); return; }
      let buf = '', errText = '', settled = false, stopping = false;
      g.stdout.on('data', (d) => {
        buf += d.toString('latin1');
        let i;
        while ((i = buf.indexOf('\n')) >= 0) {
          const line = buf.slice(0, i);
          buf = buf.slice(i + 1);
          if (inputEventKind(line)) onHand();
        }
        if (buf.length > 4096) buf = buf.slice(-512);
      });
      g.stderr.on('data', (d) => { errText += d; });
      g.on('error', (e) => { if (!settled) { settled = true; reject(new Error(`getevent could not start (${e.message})`)); } });
      g.on('close', () => {
        if (!settled) { settled = true; reject(new Error(`the phone's input could not be watched (getevent: ${errText.trim().split('\n')[0].slice(0, 120) || 'it stopped'})`)); }
        else if (!stopping) onLost();
      });
      setTimeout(() => { if (!settled) { settled = true; resolve({ stop: () => { stopping = true; try { g.kill('SIGTERM'); } catch { /* gone */ } } }); } }, 1500);
    }),
    closeLeft,
    removeDir: (dir) => {
      try { fs.rmSync(dir, { recursive: true, force: true }); } catch { /* gone */ }
      try { fs.rmdirSync(path.dirname(dir)); } catch { /* another run's folder is there */ }
    },
    home: os.homedir(),
  };
}

/** Only this run's own folder: <home>/…/<YYYY-MM-DD>/android-<key>-<run> (each run names its own; android-<key> was
 *  the name before). */
export function removableDir(dir, home = os.homedir()) {
  return /^android-[a-z0-9]+(?:-[a-z0-9]+)?$/.test(path.basename(dir)) && /^\d{4}-\d{2}-\d{2}$/.test(path.basename(path.dirname(dir))) && dir.startsWith(`${home}/`);
}

/** The run's own adb entries, as `<kind> tcp:<port>`: the forwards on its CDP and closing ports, the reverse on its
 *  HTTP port. */
export function ownEntries(ports) {
  return ports ? [`forward tcp:${ports.cdp}`, `forward tcp:${ports.closer}`, `reverse tcp:${ports.http}`] : [];
}

/**
 * The last resort, when the run is still going at its cap plus 60 s: the suite is told to stop (stopRun), the run's own
 * adb entries are removed (each call with a timeout of its own) and its folder deleted. -> the entries it removed.
 */
export function lastResort(o, ports, { stopRun = null, execSync = execFileSync, home = os.homedir(), removeDir = null } = {}) {
  try { stopRun?.(); } catch { /* gone */ }
  const removed = [];
  for (const e of ownEntries(ports)) {
    const [kind, spec] = e.split(' ');
    try { execSync(o.adb, ['-s', o.serial, kind, '--remove', spec], { timeout: 10_000, stdio: 'ignore' }); removed.push(e); } catch { /* not there, or adb is gone */ }
  }
  if (removableDir(o.dir, home)) {
    if (removeDir) removeDir(o.dir);
    else { try { fs.rmSync(o.dir, { recursive: true, force: true }); } catch { /* gone */ } }
  }
  return removed;
}

/** The whole run -> its JSON (never throws). `deps` replaces any part (tests). */
export async function run(o, deps0 = {}) {
  const deps = { ...defaultDeps(o), ...deps0 };
  const t0 = deps.now();
  const out = {
    schema: SCHEMA, key: o.key, ok: false, opened: false, reason: null, stopped: null, stoppedBy: null, startedAt: new Date(t0).toISOString(), endedAt: null,
    gates: null, device: null, chrome: null, mode: null, context: null, cells: [], targets: 0, cleanup: null, removed: [], errors: [],
  };
  const stop = {
    reason: null, by: null, child: null,
    set(reason, by = null) {
      if (!this.reason) { this.reason = reason; this.by = by; }
      if (this.child && !this.child.__killed) { this.child.__killed = true; deps.killSuite(this.child); }
    },
  };
  deps.onSignal?.(() => stop.set('stopped: the run was told to stop'));
  let before = null, ports = null, input = null, added = false, loop = null;
  const ctx = { serial: o.serial, name: o.name, own: { forward: [], reverse: [] }, state: {}, selfPid: deps.pid ?? process.pid, parentPid: deps.ppid ?? process.ppid };
  const named = { targets: [], contexts: [], own: false, refusal: null };
  try {
    if (!o.serial) throw new Error('no --serial');
    const tool = path.join(o.dir, 'tools', 'sync-android.mjs');
    if (!deps.exists(tool) || !deps.exists(path.join(o.dir, 'docs', 'index.html'))) throw new Error('the copied suite or page is missing');
    const cells = JSON.parse(fs.readFileSync(path.join(o.dir, 'cells.json'), 'utf8'));
    const scenarios = (Array.isArray(cells.scenarios) ? cells.scenarios : []).filter((s) => s && s.id && typeof s.hash === 'string' && s.hash);
    if (!scenarios.length) throw new Error('cells.json holds no cell');
    if (deps.serverUp && !(await deps.serverUp())) { out.reason = ADB_SERVER_WHY; throw null; }
    const [fwd0, rev0] = [await deps.adb(['forward', '--list']), await deps.adb(['reverse', '--list'])];
    if (!fwd0.ok || !rev0.ok) throw new Error("adb's forward or reverse list could not be read");
    before = { fwd: adbEntries(fwd0.out), rev: adbEntries(rev0.out) };
    const mineF = before.fwd.filter((l) => l.split(/\s+/)[0] === o.serial);
    if (mineF.length || before.rev.length) {
      const n = (k, list) => (list.length ? `${list.length} ${k} ${list.length === 1 ? 'entry' : 'entries'}` : null);
      out.reason = `busy: adb already holds ${[n('forward', mineF), n('reverse', before.rev)].filter(Boolean).join(' and ')} (another run on the phone)`;
      throw null;
    }
    const ps0 = await deps.ps();
    if (!ps0.ok) { out.reason = 'busy? whether another run is using it could not be read (ps)'; throw null; }
    const busy0 = busyNames(ps0.out, PIXEL_BUSY_RULES, { ppid: true, serial: o.serial, name: o.name, skipPids: ownPids(ps0.out, ctx) });
    if (busy0.length) { out.reason = `busy: another run is using it (${busy0.slice(0, 6).join(', ')})`; throw null; }
    const http = await pickPort(8771, new Set(before.rev.map(entryPort)), new Set(), deps.freePort);
    const cdp = await pickPort(9333, new Set(before.fwd.map(entryPort)), new Set(), deps.freePort);
    const closer = await pickPort(9373, new Set(before.fwd.map(entryPort)), new Set([cdp]), deps.freePort);
    ports = { http, cdp, closer };
    deps.onPorts?.(ports);
    ctx.own = { forward: [cdp, closer], reverse: [http] };
    const g = await spotGates(deps, { activityMin: o.activityMin, name: o.name, serial: o.serial });
    out.gates = g.facts;
    if (!g.pass) { out.reason = `gates: ${g.why}`; if (g.by) { stop.set(`stopped: ${g.why}`, g.by); } throw null; }
    try {
      input = await deps.watchInput(() => stop.set('stopped: the phone was touched (a hand on its screen or keys)', 'you'),
        () => stop.set("stopped: the phone's input could no longer be watched", 'you'));
    } catch (e) { out.reason = `not started: ${firstLine(e).slice(0, 200)}`; throw null; }
    if (stop.reason) throw null;   // touched, or told to stop, before the start
    const cap = setTimeout(() => stop.set(`stopped: the ${Math.round(o.capMs / 60000)}-minute cap`), o.capMs);
    let watching = true;
    loop = (async () => {
      while (watching) {
        await deps.sleep(o.loopMs ?? 2000);
        if (!watching || stop.reason) continue;
        let s = null;
        try { s = await loopOnce(deps, ctx); } catch (e) { out.errors.push(`the loop: ${firstLine(e).slice(0, 120)}`); }
        if (s && watching) stop.set(s.why, s.by);
      }
    })();
    try {
      for (const sc of scenarios) {
        if (stop.reason) break;
        if (deps.now() - t0 > o.capMs - (o.holdS + 40) * 1000) { out.errors.push('the cap was near: the remaining cells were left out'); break; }
        added = true;
        out.opened = true;
        const child = deps.spawnSuite([tool, '--serial', o.serial, '--do', 'watch', '--hash', sc.hash, '--seconds', String(o.holdS), '--json',
          '--port', String(http), '--cdp', String(cdp)], { ADB: o.adb, JERK_ORIGIN: `http://127.0.0.1:${http}`, JERK_OWN_PROFILE: o.ownProfile ? 'approved' : '' });
        stop.child = child;
        const so = [], se = [];
        child.stdout.on('data', (d) => so.push(d));
        child.stderr.on('data', (d) => se.push(d));
        const { code, signal } = await new Promise((res) => child.on('close', (c, s) => res({ code: c, signal: s })));
        stop.child = null;
        const stdout = Buffer.concat(so).toString('utf8'), stderr = Buffer.concat(se).toString('utf8');
        const nm = namedOf(stderr);
        named.targets.push(...nm.targets.filter((x) => !named.targets.includes(x)));
        named.contexts.push(...nm.contexts.filter((x) => !named.contexts.includes(x)));
        named.own ||= nm.own;
        named.refusal ??= nm.refusal;
        const row = cellResult(sc, { code: code ?? signal, stdout, stderr, stopped: stop.reason });
        out.device ??= row.device ?? null;
        delete row.device;
        out.cells.push(row);
        if (nm.refusal) break;   // no context of the run's own: the next cell would be refused the same way
      }
    } finally {
      watching = false;
      clearTimeout(cap);
      await loop;
    }
    out.targets = named.targets.length;
    out.mode = named.contexts.length ? 'context' : named.own ? 'own profile (approved)' : null;
    if (named.refusal && /made no browser context/.test(named.refusal)) out.context = 'refused';
    out.chrome = (/Chrome[ /]([\d.]+)/.exec(out.device ?? '') ?? [])[1] ?? null;
    if (stop.reason) out.reason = stop.reason;
    else if (named.refusal) out.reason = `refused: ${named.refusal.slice(0, 240)}`;
    else if (!out.cells.some((c) => c.frames > 0)) out.reason = out.cells[0]?.note ?? 'no cell was measured';
    out.ok = out.cells.length > 0 && out.cells.every((c) => c.frames > 0) && !stop.reason && !named.refusal;
  } catch (e) {
    if (e) out.errors.push(firstLine(e));
    out.reason ??= e ? `failed: ${firstLine(e).slice(0, 200)}` : (stop.reason ?? null);
  } finally {
    try { input?.stop(); } catch { /* gone */ }
    out.stopped = stop.reason;
    out.stoppedBy = stop.by;
    if (added && ports) {
      out.cleanup = await deps.closeLeft({ targets: named.targets, contexts: named.contexts, origin: named.own ? `http://127.0.0.1:${ports.http}` : null }, ports.closer, deps);
    }
    if (added && before && ports) {
      // The entries that were not there before: forwards for this phone (adb lists every phone's), reverses (this
      // phone's). The run removes its own (ownEntries) and leaves any other: another tool's, named in errors.
      const own = new Set(ownEntries(ports));
      const nowFwd = adbEntries((await deps.adb(['forward', '--list'])).out).filter((l) => l.split(/\s+/)[0] === o.serial && !before.fwd.includes(l));
      const nowRev = adbEntries((await deps.adb(['reverse', '--list'])).out).filter((l) => !before.rev.includes(l));
      for (const [kind, list] of [['forward', nowFwd], ['reverse', nowRev]]) {
        for (const spec of new Set(list.map(entryPort))) {
          if (!own.has(`${kind} ${spec}`)) { out.errors.push(`left: another tool's ${kind} ${spec}`); continue; }
          if ((await deps.adb([kind, '--remove', spec])).ok) out.removed.push(`${kind} ${spec}`);
        }
      }
    }
    if (removableDir(o.dir, deps.home)) deps.removeDir(o.dir);
    out.endedAt = new Date(deps.now()).toISOString();
  }
  return JSON.parse(mask(JSON.stringify(out), [o.serial]));
}

// ------------------------------------------------------------------------------------------------ main
const isMain = (() => { try { return import.meta.url === pathToFileURL(fs.realpathSync(process.argv[1] ?? '')).href; } catch { return false; } })();
if (isMain) {
  const o = parseArgs(process.argv.slice(2));
  process.stdout.on('error', () => { /* the ssh link went away: clean up anyway */ });
  let stopRun = null, ports = null;
  // The last resort (as m5-run's): still going at the cap plus 60 s, the run's own entries and folder go, and it exits 3.
  // Kept referenced, so that it fires even when nothing else holds the process; cleared when the run returns.
  const last = setTimeout(() => {
    const removed = lastResort(o, ports, { stopRun });
    const why = 'stopped: the run went past its cap and was ended';
    const line = { schema: SCHEMA, key: o.key, ok: false, reason: why, stopped: why, stoppedBy: null, removed, errors: [] };
    setTimeout(() => process.exit(3), 2000).unref();
    process.stdout.write(`${JSON.stringify(line)}\n`, () => process.exit(3));
  }, o.capMs + 60_000);
  const out = await run(o, {
    onSignal: (f) => { stopRun = f; for (const sig of ['SIGTERM', 'SIGINT', 'SIGHUP']) process.on(sig, f); },
    onPorts: (p) => { ports = p; },
  });
  clearTimeout(last);
  process.stdout.write(`${JSON.stringify(out)}\n`, () => process.exit(0));
}

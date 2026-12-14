// meter-tape.mjs — the meters' tape, apart from the browser: a recorded copy of a tree, and the tape's files.
// tools/meter-tape.mjs is its command; its head says what the tape is for.
//
// A copy (installShims): the tree is taken whole into a folder of its own (`git archive`, or the files of a working
// tree), and there each meter's file X.js becomes X.real.js beside a shim X.js that re-exports it and wraps its factory
// (meter-tape-shims/door-*.js): src/vsync.js, src/fidelity.js, src/latency.js, src/skip-log.js, and src/meters.js once
// a tree has it. The fidelity tracker's GL pipe (src/fidelity-gl.js) becomes the outside's (out-fidelity-gl.js). The
// logger's three files are given the page's globals through src/meter-tape-env.js by one line put before their first,
// on the same line, so that no line of theirs moves. Nothing else of the tree is changed, and the copy is built by
// its own tools/build.mjs.
//
// A tape (readTape, writeTape): gzip of lines of JSON. The first is the head (what was recorded: the cell, the class,
// the commit, the browser, the clock's day, what the logger's globals were), then an entry of the top a line
// (meter-tape-shims/meter-tape-rec.js says what an entry is), and last the foot (the names of the references and of the
// inside's functions). Nothing in it depends on when or where it was recorded but the browser and the machine's own
// answers, so two recordings of one build are one file, byte for byte.

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { back } from './meter-tape-shims/meter-tape-kept.js';
import { findEsbuildBin } from './esbuild.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
export const ROOT = path.resolve(HERE, '..', '..');
export const SHIMS = path.join(HERE, 'meter-tape-shims');
export const TAPE_VERSION = 2;          // (2: the math table kept in ulps from the replaying engine's answer)

/** Each meter's file, and the shim that stands in its place in a copy. `optional`: a tree may not have it yet. */
export const DOORS = Object.freeze([
  { file: 'vsync.js', shim: 'door-vsync.js', factory: 'createSyncMonitor', door: 'sync' },
  { file: 'fidelity.js', shim: 'door-fidelity.js', factory: 'createFidelityTracker', door: 'fid' },
  { file: 'latency.js', shim: 'door-latency.js', factory: 'createLatencyMeter', door: 'lat' },
  { file: 'skip-log.js', shim: 'door-skip-log.js', factory: 'createSkipLogger', door: 'log' },
  { file: 'meters.js', shim: 'door-meters.js', factory: 'createMeters', door: 'meters', optional: true },
  { file: 'fidelity-gl.js', shim: 'out-fidelity-gl.js', outside: true },
]);
/** The logger's files, which are given the page's globals through the tape's door (meter-tape-env.js). */
export const ENV_FILES = Object.freeze(['skip-log.js', 'skip-log-capture.js', 'skip-log-format.js']);
export const ENV_NAMES = Object.freeze(['navigator', 'location', 'document', 'window', 'screen', 'localStorage', 'sessionStorage', 'crypto',
  'setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'fetch', 'ResizeObserver', 'MutationObserver', 'PerformanceObserver']);
/** The line put before a logger file's first, on its first line (no line of the file moves). */
export const envLine = (from) => `import { ${ENV_NAMES.join(', ')} } from '${from}'; `;
const RUNTIME = ['meter-tape-rec.js', 'meter-tape-kept.js', 'meter-tape-env.js', 'meter-tape-math.js'];
/** The line put before the first of every file of the meters' own (the inside's Math: meter-tape-math.js). */
export const mathLine = (from) => `import { Math } from '${from}'; `;

const IMPORTS = /(?:^|[\s;}])(?:import|export)\s[^'"`;]*?from\s*['"]([^'"]+)['"]|(?:^|[\s;])import\s*['"]([^'"]+)['"]/g;
/**
 * The files of the meters' own in a tree's src/: the `roots` (the doors' files) and every file they import, as paths
 * from src/; `skip`: files that are the outside's (the GL pipe) and are not followed.
 */
export function insideFiles(srcDir, roots, skip = []) {
  const out = new Set(), todo = roots.filter((r) => fs.existsSync(path.join(srcDir, r)));
  while (todo.length) {
    const rel = todo.pop();
    if (out.has(rel) || skip.includes(rel)) continue;
    out.add(rel);
    const text = fs.readFileSync(path.join(srcDir, rel), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1');
    for (const m of text.matchAll(IMPORTS)) {
      const spec = m[1] || m[2];
      if (!spec || !spec.startsWith('.')) continue;
      const to = path.posix.normalize(path.posix.join(path.posix.dirname(rel), spec));
      if (!to.startsWith('..') && fs.existsSync(path.join(srcDir, to))) todo.push(to);
    }
  }
  return [...out].sort();
}

// ------------------------------------------------------------------------------------------------ the copy

const cleanEnv = () => { const env = { ...process.env }; for (const k of Object.keys(env)) if (/^GIT_/.test(k)) delete env[k]; delete env.NODE_TEST_CONTEXT; return env; };
const run = (cmd, args, opts = {}) => spawnSync(cmd, args, { encoding: 'utf8', env: cleanEnv(), maxBuffer: 1 << 28, ...opts });

/** What a build reads of a tree (tools/build.mjs, READS) and what the copy needs to make one. */
const PARTS = ['src', 'cards', 'data', 'tools', 'package.json'];

/** A commit of `repo`, as a folder of its own at `dest` (git archive): the parts a build reads. Returns its full id. */
export function archiveTree(rev, dest, repo = ROOT) {
  const sha = run('git', ['-C', repo, 'rev-parse', '--verify', `${rev}^{commit}`]);
  if (sha.status !== 0) throw new Error(`${rev}: not a commit of ${repo}`);
  const id = sha.stdout.trim();
  const have = run('git', ['-C', repo, 'ls-tree', '--name-only', id]).stdout.split('\n').filter(Boolean);
  const parts = PARTS.filter((p) => have.includes(p)).concat(have.includes('package-lock.json') ? ['package-lock.json'] : []);
  fs.mkdirSync(dest, { recursive: true });
  const tar = run('git', ['-C', repo, 'archive', '--format=tar', id, '--', ...parts], { encoding: 'buffer' });
  if (tar.status !== 0) throw new Error(`git archive ${id}: ${String(tar.stderr).trim().split('\n')[0]}`);
  const x = spawnSync('tar', ['-x', '-C', dest], { input: tar.stdout, maxBuffer: 1 << 28 });
  if (x.status !== 0) throw new Error(`tar: ${String(x.stderr).trim().split('\n')[0]}`);
  return id;
}

/** The commit a working tree stands on, and whether what a build reads differs from it: `abc1234` or `abc1234 and changes`. */
export function headOf(tree) {
  const sha = run('git', ['-C', tree, 'rev-parse', '--short=7', 'HEAD']);
  if (sha.status !== 0) return 'no commit';
  const changed = run('git', ['-C', tree, 'status', '--porcelain', '--', ...PARTS]).stdout.trim();
  return `${sha.stdout.trim()}${changed ? ' and changes' : ''}`;
}

/** The files of a working tree as they stand (what is not committed too), as a folder of its own at `dest`. */
export function copyTree(from, dest) {
  fs.mkdirSync(dest, { recursive: true });
  for (const part of [...PARTS, 'package-lock.json']) {
    const src = path.join(from, part);
    if (!fs.existsSync(src)) continue;
    fs.cpSync(src, path.join(dest, part), { recursive: true, filter: (f) => !/(^|\/)(node_modules|tmp)(\/|$)/.test(path.relative(from, f)) });
  }
}

/**
 * The shims put into a copy's src/: each door's file renamed X.real.js with its shim as X.js, the GL pipe's likewise,
 * the runtime beside them, and the logger's three files given the env's line. Returns what was done.
 */
export function installShims(dir) {
  const src = path.join(dir, 'src'), done = [];
  if (!fs.existsSync(path.join(src, 'vsync.js'))) throw new Error(`${dir}: no src/vsync.js: not a tree of Orbiflow`);
  for (const d of DOORS) {
    const file = path.join(src, d.file), real = file.replace(/\.js$/, '.real.js');
    if (!fs.existsSync(file)) { if (d.optional) continue; throw new Error(`${dir}: no src/${d.file}`); }
    if (fs.existsSync(real)) throw new Error(`${dir}: src/${path.basename(real)} is there already: a copy is shimmed once`);
    fs.renameSync(file, real);
    fs.copyFileSync(path.join(SHIMS, d.shim), file);
    done.push(d.file);
  }
  for (const f of RUNTIME) fs.copyFileSync(path.join(SHIMS, f), path.join(src, f));
  const real = (f) => (DOORS.some((d) => d.file === f && !d.outside && done.includes(f)) ? f.replace(/\.js$/, '.real.js') : f);
  for (const f of ENV_FILES) {
    const file = path.join(src, real(f)), text = fs.readFileSync(file, 'utf8');
    if (text.startsWith('#!')) throw new Error(`${file}: begins with #!, and the env's line cannot go before it`);
    fs.writeFileSync(file, envLine('./meter-tape-env.js') + text);
  }
  // (the GL pipe's two files are the outside's, and the shims and the runtime the tape's own)
  const inside = insideFiles(src, DOORS.filter((d) => !d.outside && done.includes(d.file)).map((d) => real(d.file)), ['fidelity-gl.js', 'fidelity-gl.real.js', ...done, ...RUNTIME]);
  for (const rel of inside) {
    const file = path.join(src, rel), up = path.posix.relative(path.posix.dirname(rel), 'meter-tape-math.js');
    fs.writeFileSync(file, mathLine(up.startsWith('.') ? up : `./${up}`) + fs.readFileSync(file, 'utf8'));
  }
  done.inside = inside;
  return done;
}

/** The page of a copy, built by the copy's own tools/build.mjs into `out`; returns what the builder said last. */
export function buildCopy(dir, out) {
  const env = cleanEnv(), esbuild = env.ESBUILD_BIN || findEsbuildBin(ROOT);
  if (esbuild) env.ESBUILD_BIN = esbuild;
  fs.mkdirSync(path.dirname(out), { recursive: true });
  const r = spawnSync(process.execPath, [path.join(dir, 'tools', 'build.mjs'), '--out', out], { cwd: dir, env, encoding: 'utf8', maxBuffer: 1 << 26 });
  if (r.status !== 0 || !fs.existsSync(out)) throw new Error(`the copy at ${dir} does not build (${r.status === null ? r.signal : r.status}):\n${(r.stderr || r.stdout || '').trim().split('\n').slice(-8).join('\n')}`);
  return (r.stdout.trim().split('\n').pop() || '').trim();
}

// ------------------------------------------------------------------------------------------------ tapes as files

/** A tape written: its head, its entries of the top (as lines of JSON, or objects), its foot. */
export function writeTape(file, { head, lines, foot }) {
  const body = [JSON.stringify(head), ...lines.map((l) => (typeof l === 'string' ? l : JSON.stringify(l))), JSON.stringify(foot)].join('\n') + '\n';
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, zlib.gzipSync(Buffer.from(body), { level: 9 }));
  return { bytes: fs.statSync(file).size, raw: body.length };
}

/** A tape read: { head, top: [entries], foot, lines: the text of each entry of the top }. */
export function readTape(file) {
  const raw = fs.readFileSync(file);
  const body = (raw[0] === 0x1f && raw[1] === 0x8b ? zlib.gunzipSync(raw) : raw).toString('utf8');
  const lines = body.split('\n').filter(Boolean);
  if (lines.length < 2) throw new Error(`${file}: not a tape (no head and foot)`);
  const head = JSON.parse(lines[0]), foot = JSON.parse(lines[lines.length - 1]);
  if (head.tool !== 'meter-tape') throw new Error(`${file}: not a tape of the meters`);
  if (head.version !== TAPE_VERSION) throw new Error(`${file}: a tape of version ${head.version}, and this tool reads ${TAPE_VERSION}`);
  const body2 = lines.slice(1, -1);
  return { head, foot, lines: body2, top: body2.map((l) => JSON.parse(l)) };
}

/** Every entry of a tape, depth first, with its place: [place, entry]. */
export function* entriesOf(top, at = []) {
  for (let i = 0; i < top.length; i++) { const e = top[i], p = [...at, i]; yield [p, e]; if (e.c) yield* entriesOf(e.c, p); }
}

/** What a tape holds, counted: entries by kind, the top's, the doors' calls by name. */
export function countTape(tape) {
  const out = { entries: 0, top: tape.top.length, byKind: {}, byDoor: {} };
  for (const [, e] of entriesOf(tape.top)) {
    out.entries++;
    out.byKind[e.k] = (out.byKind[e.k] || 0) + 1;
    if (e.k === 'in' && e.w) { const d = e.w.replace(/[.(].*$/, ''); out.byDoor[d] = (out.byDoor[d] || 0) + 1; }
  }
  return out;
}

/** A double's 64 bits as a whole number, and back: how many representable doubles apart two answers are. */
const F64 = new Float64Array(1), I64 = new BigInt64Array(F64.buffer);
const bitsOf = (x) => { F64[0] = x; return I64[0]; };
const ofBits = (b) => { I64[0] = b; return F64[0]; };
/** This engine's answer moved by `ulps` representable doubles (an answer kept as such: mathDiffs). */
export const movedBy = (y, ulps) => ofBits(bitsOf(y) + BigInt(ulps));

/**
 * The browser's answers to the inside's transcendental functions (TAPE.math: [argument, answer] by function), less those
 * this engine gives too: what is kept is only where Chrome and Node part (Sun 13 Dec 2026, one cell: a tenth of
 * Math.exp's arguments, a sixth of Math.log10's, none of Math.hypot's). Each is kept as [argument, ulps]: how many
 * representable doubles the browser's answer is from this engine's (one, or two: 50 of 32,016 in the Jets' cell), which
 * the replay adds to its own; where the two are of another sign or not finite, as [argument, the answer, 1].
 * Returns { math, asked, kept, engine }.
 */
export function mathDiffs(math = {}) {
  const out = {}, asked = {};
  let kept = 0;
  for (const [name, pairs] of Object.entries(math)) {
    asked[name] = pairs.length;
    const f = Math[name], keep2 = [];
    for (const [k, v] of pairs) {
      const args = k.split(',').map((x) => (x === '-0' ? -0 : Number(x))), r = back(v, { ref() {}, fn() {}, door() {} }), y = f(...args);
      if (Object.is(y, r)) continue;
      const d = Number.isFinite(y) && Number.isFinite(r) && Math.sign(y) === Math.sign(r) && y !== 0 && r !== 0 ? bitsOf(r) - bitsOf(y) : null;
      keep2.push(d !== null && d >= -1000n && d <= 1000n ? [k, Number(d)] : [k, v, 1]);
    }
    if (keep2.length) { out[name] = keep2; kept += keep2.length; }
  }
  return { math: out, asked, kept, engine: `node ${process.versions.node}, V8 ${process.versions.v8}` };
}

export const tmpDir = (tag) => fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()), `meter-tape-${tag}-`));

// ------------------------------------------------------------------------------------------------ the scripted host

/**
 * A tape recorded in Node, with no browser: the page's own host of the meters (src/page-fidelity.js, createPageFidelity)
 * on stand-ins for the page, in a shimmed copy at `dir` (installShims), driven by a script through 175 frames on a
 * clock the script steps: a drag under the shutter, a faster one, a step of quality, late frames and late handovers, a
 * stretch with no shutter, looks at the picture, a rest, two episodes flushed. (The steps architect's trial of Sun 13 Dec
 * 2026, design/meters-steps/tape_try.mjs, made a function.) The logger's timers run on that clock, and the browser's
 * random numbers are the script's, so two runs give one tape. Returns { head, lines, foot } (writeTape).
 */
export async function recordScripted(dir, { seed = 7 } = {}) {
  const src = path.join(dir, 'src');
  let T = 20000;
  const DAY = Date.UTC(2026, 11, 13, 12), timers = new Map();
  let nextTimer = 1, rnd = seed >>> 0;
  const saved = { now: performance.now, dnow: Date.now, st: globalThis.setTimeout, ct: globalThis.clearTimeout, si: globalThis.setInterval, ci: globalThis.clearInterval, uuid: Object.getOwnPropertyDescriptor(globalThis.crypto, 'randomUUID') };
  const later = (cb, ms, every, a) => { const id = nextTimer++; timers.set(id, { at: T + Math.max(every ? 1 : 0, Number(ms) || 0), cb, a, every: every ? Math.max(1, Number(ms) || 0) : 0 }); return id; };
  globalThis.setTimeout = (cb, ms, ...a) => later(cb, ms, false, a);
  globalThis.setInterval = (cb, ms, ...a) => later(cb, ms, true, a);
  globalThis.clearTimeout = globalThis.clearInterval = (id) => { timers.delete(id); };
  performance.now = () => T;
  Date.now = () => DAY + T;
  Object.defineProperty(globalThis.crypto, 'randomUUID', { configurable: true, writable: true, value: () => {
    const h = [];
    for (let i = 0; i < 4; i++) { rnd = (Math.imul(rnd, 1664525) + 1013904223) >>> 0; h.push(rnd.toString(16).padStart(8, '0')); }
    const s = h.join('');
    return `${s.slice(0, 8)}-${s.slice(8, 12)}-${s.slice(12, 16)}-${s.slice(16, 20)}-${s.slice(20, 32)}`;
  } });
  /** The clock moved on by ms, the timers that fall due run at their times (as tools/lib/frames.mjs, steppedClock). */
  const advance = (ms) => {
    const end = T + ms;
    for (let guard = 0; guard < 10000; guard++) {
      let id = null, t = null;
      for (const [k, v] of timers) if (v.at <= end && (!t || v.at < t.at)) { id = k; t = v; }
      if (!t) break;
      T = Math.max(T, t.at);
      if (t.every) t.at += t.every; else timers.delete(id);
      t.cb(...t.a);
    }
    T = end;
  };
  try {
    const base = pathToFileURL(src + path.sep).href;
    const REC = await import(base + 'meter-tape-rec.js');
    const { createPageFidelity } = await import(base + 'page-fidelity.js');
    const { createCameraAccumulator } = await import(base + 'page-loop.js');
    const P = { path: '2d', blur: null, scale: 1, moving: false, holding: false };
    const el = (w, h) => ({ width: w, height: h, clientWidth: w / 2, clientHeight: h / 2, addEventListener() {}, removeEventListener() {}, getBoundingClientRect: () => ({ left: 0, top: 0, width: w / 2, height: h / 2 }), parentElement: { dataset: {}, querySelector: () => null } });
    const c2El = el(1800, 1400), c3El = el(800, 800);
    const disc = {
      rect: () => ({ left: 0, top: 0, width: 900, height: 700 }), Rpx: () => 330, scaleE: 120, cellScale: 1,
      moving: () => P.moving, holding: () => P.holding, renderPath: () => P.path,
      blurInfo: () => (P.blur
        ? { blurActive: true, blurTaps: P.blur.taps, effectiveTaps: P.blur.taps, blurPasses: P.blur.passes, blurSteps: P.blur.steps, blurJitter: false, drewCones: true, drsScale: P.scale }
        : { blurActive: false, blurTaps: 0, blurPasses: 0, drewCones: false, drsScale: P.scale, pxPerCss: 0 }),
      lodInfo: () => ({ ...disc.blurInfo(), patScale: 1 }),
      lodState: () => ({ reduced: P.scale < 0.985, scale: P.scale, ppt: +(1 / P.scale).toFixed(3), drsTier: P.scale < 1 ? 1 : 0, coarseCollar: false, domainStretched: false, reprojected: false, renderPath: P.path, source: P.scale < 0.985 ? 'drs' : 'full' }),
      marksShown: () => ({ off: true }), names: () => [], commaStats: () => ({ maxSpanFrac: 0 }),
      wheelKind: () => '', getGpuMetrics: () => null, isGlActive: () => false, clearGlFrameDrawn() {},
    };
    const fstate = { didMove: false, zoomChanged: false, hadSlide: false, hadPhase: false, restSnap: false, keepMoving: false, animating: false, fluidRunning: false, fluidShutNow: false, drewNonFluid2: false, drewPattern2: false, drewSurface3: false, notifiedSurface3: false, consumedInputSeq: 0, hasConsumedInputSeq: false };
    const lodGov = { drsTier: 0, justRestored: false, velEma: 0 };
    let frameDraws = 0;
    const pf = createPageFidelity({
      rootEl: { classList: { contains: () => false, add() {}, remove() {}, toggle() {} } },
      fpsBtn: null, fpsHideBtn: null, fpsCanvas: null, c2El, c3El, isDark: () => false,
      getModel: () => ({ kind: 'E', st: { view: [1, 0, 0, 0, 1, 0, 0, 0, 1] } }), getPrint: () => ({ kind: 'chain' }),
      getDisc: () => disc,
      getFluid: () => ({ hasDomain: () => false, isActive: () => false, isPainting: () => false, isRunning: () => false, stats: () => null, painted: () => null, getMode: () => '', getJetsLook: () => '' }),
      getChainGl: () => null, getMotionPacer: () => ({ snapshot: () => ({ hz: 60, div: 1, drawHz: 60 }), hz: () => 60, div: () => 1 }),
      getStage: () => ({ ok: false, loopState: () => ({ wantTick: false, animating: false }), meshStats: () => null }),
      getPaneBridge: () => ({ on: false, getGl: () => null }), getPane: () => null,
      getPlayCtrl: () => ({ getPlay: () => null, playSummary: () => null }),
      getFluidInitStats: () => null, getFstate: () => fstate, getLodGov: () => lodGov,
      getGlide: () => null, getPendingSlide: () => null, getSlideUntil: () => 0, getSlideSettleFrames: () => 0, decSlideSettleFrames() {},
      getFrameDrawCount: () => frameDraws, getLastFrameBlurred: () => !!P.blur, getLastWheelAt: () => -1e9,
      isInTick: () => false, isShown2: () => true, isShown3: () => false,
      fluidy: () => false, activeChart: () => 'plane', isRosette: () => false,
      getPatZoom: () => 1, getUhpAngle: () => 0, getRiemannView: () => null, getLpPanY: () => 0,
      getTimes: () => ({ scene: 0, paint: 0, weave: 0, collars: 0 }), fitMain() {}, request() {},
    });
    const { skipLog, idleSleepCtrl } = pf.initTelemetry({
      app: 'orbiflow', search: '?skiplog=off', hash: '',
      perf: { summary: () => ({ stages: { 'disc.draw': { n: 10, mean: 2.4, p95: 3.1, max: 4.0 } } }), ring: () => [] },
      loop: { setPaused() {} }, cardsEl: null, getCatalogOpenSnap: () => null, handAt: () => -1e9,
      getUiFlags: () => ({ mainTab: 'pattern', marksOn: false, full: false, visc: 0, multiscale: false }),
      getAddrLast: () => 's=2222&p=chain', getPhasesLen: () => 0, onSleep() {}, onWake() {},
    });
    // (a look at the picture, as the probe hands it over: 32 x 32, stripes `ink` wide on a light ground)
    const look = (ink, shift) => {
      const px = new Uint8ClampedArray(32 * 32 * 4);
      for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) {
        const on = ((x + shift) % 8) < ink, o = 4 * (y * 32 + x);
        px[o] = on ? 30 : 236; px[o + 1] = on ? 60 : 232; px[o + 2] = on ? 140 : 224; px[o + 3] = 255;
      }
      return px;
    };
    const camAcc = createCameraAccumulator(), sync = pf.syncMon, fid = pf.fidelity;
    let serialNow = -1, frames = 0;
    const beat = ({ stepPx = 0, blur = null, scale = 1, dt = 1000 / 60, late = 1.1, work = 3.2 }) => {
      advance(dt);
      const t = T;
      sync.clock(t, 0);
      if (serialNow >= 0) sync.handed(t, late);
      P.blur = blur; P.scale = scale; P.path = blur ? '2d-blur' : '2d'; P.moving = stepPx > 0; P.holding = stepPx > 0;
      fstate.didMove = stepPx > 0; fstate.keepMoving = stepPx > 0; fstate.animating = stepPx > 0; fstate.drewNonFluid2 = true;
      fstate.restSnap = stepPx === 0 && frames > 0 && frames < 3;
      if (stepPx > 0) camAcc.addE([1, 0, stepPx / disc.scaleE, 0], true);
      frameDraws++; frames++;
      pf.afterFrameFidelity({ t, dtSec: dt / 1000, pace: { hz: 60, div: 1, stepSec: 1 / 60 } }, { blurNow: !!blur, activeDraw: stepPx > 0 || fstate.restSnap, camAcc, cameraSnap: {} });
      serialNow = sync.cursor().serial;
      T += work;
      sync.ended(serialNow, T);
      T -= work;
    };
    const meta = (stepPx, extra = {}) => ({ source: 'chain', renderPath: P.path, moving: stepPx > 0, blurActive: !!P.blur, drsScale: P.scale, ppt: +(1 / P.scale).toFixed(3), discMask: null, isHyperbolicDisc: false, isUhPlane: false, isCircularOrRosette: false, stepPx, zooming: false, sliding: false, t: T, flipY: false, ...extra });
    const even = { taps: 16, passes: 2, steps: 1 }, tent = { taps: 32, passes: 2, steps: 2 };
    advance(1500);                                                 // (past the meter's first second, in which it counts nothing)
    for (let i = 0; i < 40; i++) { beat({ stepPx: 14, blur: even }); if (i % 6 === 5) fid.sampleCanvasPixels(look(2, i), 32, 32, meta(14)); }
    for (let i = 0; i < 15; i++) { beat({ stepPx: 30, blur: tent, dt: i === 9 || i === 10 ? 33.4 : 1000 / 60 }); if (i % 6 === 5) fid.sampleCanvasPixels(look(2, i), 32, 32, meta(30)); }
    for (let i = 0; i < 25; i++) { beat({ stepPx: 30, blur: tent, scale: 0.75, late: i === 12 ? 13.5 : i === 16 ? 9 : 1.1, work: i === 20 ? 24 : 3.2 }); if (i === 0 || i % 6 === 5) fid.sampleCanvasPixels(look(i === 0 ? 4 : 2, i), 32, 32, meta(30, i === 0 ? { drsChanged: true, lodChanged: true } : {})); }
    skipLog.flush('marker');
    for (let i = 0; i < 40; i++) beat({ stepPx: 30, blur: null });   // (no shutter: every frame leaves its copies)
    for (let i = 0; i < 4; i++) beat({ stepPx: 0 });
    pf.endStreak('pattern');
    advance(700);
    for (let i = 0; i < 26; i++) beat({ stepPx: 14, blur: even, dt: i === 14 ? 50.1 : 1000 / 60 });
    pf.endStreak('pattern');
    for (let i = 0; i < 20; i++) beat({ stepPx: 0, dt: 1000 / 60 });
    advance(9000);                                                 // (the logger's own timers: an idle flush, a visit)
    skipLog.flush('marker');
    sync.stats(); fid.get();
    idleSleepCtrl?.destroy?.();
    skipLog.close();
    const TAPE = REC.TAPE, st = TAPE.state();
    const lines = TAPE.take().split('\n').filter(Boolean);
    const head = { tool: 'meter-tape', version: TAPE_VERSION, cell: 'scripted', class: 'node', device: 'none', browser: `node ${process.version}`, day: DAY, env: st.env, plants: [], frames };
    const m = mathDiffs(st.math);
    const foot = { names: st.names, fnNames: st.fnNames, math: m.math, mathAsked: m.asked, mathEngine: m.engine, orphans: st.orphans, open: st.open, refs: st.refs, fns: st.fns };
    return { head, lines, foot };
  } finally {
    performance.now = saved.now; Date.now = saved.dnow;
    globalThis.setTimeout = saved.st; globalThis.clearTimeout = saved.ct; globalThis.setInterval = saved.si; globalThis.clearInterval = saved.ci;
    if (saved.uuid) Object.defineProperty(globalThis.crypto, 'randomUUID', saved.uuid); else delete globalThis.crypto.randomUUID;
  }
}

// ------------------------------------------------------------------------------------------------ in the page

/**
 * The plants, and what else the tape owns, put into the page after golden frames' stepped clock (tools/lib/frames.mjs)
 * and before the page's own scripts. `from`: the step of the cell from which drawn frames are counted (golden frames'
 * SETTLE: the motion's own part). `plants`: [{ kind, at, ms }], each at the `at`th frame the page draws from then on:
 *   beat       the next frame's time comes `ms` after its refresh, as WebKit gives a frame the moment it began with it
 *              (src/rhythm.js: on his iPad, beats begun 4 to 13 ms late); the frame after is on its refresh again
 *   handover   the frame's handover task runs `ms` late: the clock is moved on by ms before it (a frame handed over
 *              late, the drawing after it late as well)
 *   draw       the frame's end task runs `ms` late: its drawing took that long; the next beat is missed, and the clock
 *              stands until it has caught up
 * The clock stays the stepped clock's: a plant moves performance.now and Date.now on within a frame, and the next frame
 * is again on the beat (or one late), never before a time the page has read. `own`: the build's stamp (one name and one
 * time for every build, so that two builds of a commit tape alike) and the browser's high-entropy hints (answered at
 * once with what the browser gave beforehand: its own answer comes from its other process, at no fixed frame), its
 * chance (Math.random, crypto's random values and ids: one seeded sequence, so that the logger's ids are the same), and
 * its long tasks (an observer of them alone is told of none: on the stepped clock a long task is the machine's), the
 * logger's ResizeObserver (it tells of no resize: meter-tape-env.js), and the window's resize (the page is told of none).
 */
export function tapePage({ from = 120, plants = [], hints = null, build = { id: 'meter-tape', ts: '2026-12-12T18:00:00.000Z', mark: '' } } = {}) {
  for (const [k, v] of [['__ORBIFLOW_BUILD__', build.id], ['__ORBIFLOW_BUILD_TS__', build.ts], ['__ORBIFLOW_BUILD_MARK__', build.mark]]) {
    Object.defineProperty(window, k, { configurable: false, enumerable: true, get: () => v, set: () => {} });
  }
  if (hints && typeof NavigatorUAData !== 'undefined' && NavigatorUAData.prototype.getHighEntropyValues) {
    NavigatorUAData.prototype.getHighEntropyValues = function () { return Promise.resolve(JSON.parse(JSON.stringify(hints))); };
  }
  // (a task that took long is the machine's, on the stepped clock: an observer of long tasks alone is told of none, as on
  // a machine that has none. The logger watches them: src/skip-log.js, episodeLongTasks)
  if (typeof PerformanceObserver === 'function') {
    const observe = PerformanceObserver.prototype.observe;
    PerformanceObserver.prototype.observe = function (o) {
      const types = [o && o.type, ...((o && o.entryTypes) || [])].filter(Boolean);
      if (types.length && types.every((t) => t === 'longtask')) return undefined;
      return observe.call(this, o);
    };
  }
  // (the logger's ResizeObserver tells of no resize: meter-tape-env.js says why. Nor is the page told of a resize of its
  // window: in a cell the window keeps its size, and the browser of a phone's class tells of one as its viewport settles,
  // at no fixed place among the page's first tasks, and in some runs not at all: two recordings of a cell parted there,
  // 10 of 39 in the phone's class, Sun 13 Dec 2026. The page then paints its meter, and the logger forgets a rect)
  window.__meterTapeQuietResize = true;
  window.addEventListener('resize', (e) => { if (e.isTrusted) e.stopImmediatePropagation(); }, true);
  // (the browser's chance, one sequence for every run: the logger names its device, its visit and each episode by it)
  let seed = 0x6d65746e;
  const next = () => { seed = (seed + 0x6d2b79f5) >>> 0; let x = seed; x = Math.imul(x ^ (x >>> 15), x | 1); x ^= x + Math.imul(x ^ (x >>> 7), x | 61); return ((x ^ (x >>> 14)) >>> 0); };
  Math.random = () => next() / 4294967296;
  if (typeof Crypto !== 'undefined') {
    Crypto.prototype.getRandomValues = function (a) { const b = new Uint8Array(a.buffer, a.byteOffset, a.byteLength); for (let i = 0; i < b.length; i++) b[i] = next() & 255; return a; };
    Crypto.prototype.randomUUID = function () {
      const h = Array.from({ length: 4 }, () => next().toString(16).padStart(8, '0')).join('');
      return `${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(13, 16)}-${'89ab'[next() & 3]}${h.slice(17, 20)}-${h.slice(20, 32)}`;
    };
  }
  const S = window.__step;
  const P = (window.__meterTapePlants = { off: 0, floor: 0, hold: false, holdNext: false, late: 0, lateNext: 0, drawn: 0, step: -1, fired: [] });
  const basePerf = performance.now, day = Date.now() - basePerf();
  performance.now = () => Math.max(basePerf() + P.off, P.floor);
  Date.now = () => day + performance.now();
  const rawRaf = window.requestAnimationFrame, rawCancel = window.cancelAnimationFrame, live = new Map();
  let ids = 1 << 24, inRaf = false, inFlush = false;
  window.requestAnimationFrame = (cb) => {
    const id = ids++;
    const run = (t) => {
      if (P.hold) { live.set(id, rawRaf(run)); return; }
      live.delete(id);
      if (P.late) { t += P.late; P.floor = Math.max(P.floor, t); }
      inRaf = true;
      try { cb(t); } finally { inRaf = false; }
    };
    live.set(id, rawRaf(run));
    return id;
  };
  window.cancelAnimationFrame = (id) => { if (live.has(id)) { rawCancel(live.get(id)); live.delete(id); } else rawCancel(id); };
  const due = (kind) => plants.findIndex((p, i) => p.kind === kind && p.at === P.drawn && !P.fired.includes(i));
  if (window.scheduler && typeof scheduler.postTask === 'function') {
    const post0 = scheduler.postTask.bind(scheduler);
    // (a task posted from a frame of the page's is its handover (src/ahead.js); one posted while that runs, its end (src/vsync.js, createFrameEndClock))
    scheduler.postTask = (fn, o) => {
      const kind = inRaf ? 'flush' : inFlush ? 'end' : '';
      return post0(() => {
        if (kind === 'flush') {
          if (P.step >= from) P.drawn++;
          const h = due('handover'); if (h >= 0) { P.off += plants[h].ms; P.fired.push(h); }
          const b = due('beat'); if (b >= 0) { P.lateNext = plants[b].ms; P.fired.push(b); }
          inFlush = true;
          try { return fn(); } finally { inFlush = false; }
        }
        if (kind === 'end') { const d = due('draw'); if (d >= 0) { P.off += plants[d].ms; P.holdNext = true; P.fired.push(d); } }
        return fn();
      }, o);
    };
  }
  const frame0 = S.frame;
  S.frame = async (act) => {
    P.step++;
    P.floor = Math.max(P.floor, basePerf() + P.off); P.off = 0;
    P.hold = P.holdNext; P.holdNext = false;
    P.late = P.lateNext; P.lateNext = 0;
    return frame0(act);
  };
}

/** The plants of a recording (spec-meters.md, lane T): a late beat; handovers 4, 9 and 14 ms late; a 22 ms drawing. */
export const PLANTS = Object.freeze([
  { kind: 'beat', at: 3, ms: 7 },
  { kind: 'handover', at: 6, ms: 4 },
  { kind: 'handover', at: 9, ms: 9 },
  { kind: 'handover', at: 12, ms: 14 },
  { kind: 'draw', at: 15, ms: 22 },
].map((p) => Object.freeze(p)));

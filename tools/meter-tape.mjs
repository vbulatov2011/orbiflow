#!/usr/bin/env node
// meter-tape.mjs — the meters' tape: every call into the meters and the logger as the page made it, recorded in a
// browser and replayed in Node, so that a change of the meters' code is held to the same calls, answers and episodes.
//
// Why (docs/reports/refactor/design/spec-meters.md, lane T; request r4 of docs/reports/skips-ghosts-refactors): the
// meters and the telemetry are refactored a group at a time (one report of each frame, the host's feed of the meters as
// a module that runs in Node, one row for each field of an episode), and NOTHING THEY COUNT MAY CHANGE. Golden frames
// sees the pictures, not the counts; the unit tests see what they were written to see. The tape sees every crossing of
// the meters' doors: the page's calls into the four meters (src/vsync.js, src/fidelity.js, src/latency.js,
// src/skip-log.js, and src/meters.js once it exists) with their arguments and answers, the callbacks they make into the
// page, the logger's questions to the page and its timers, its listeners and their events, what it reads of the page's
// globals, and the answers of the fidelity tracker's GL pipe and of the card's `_readSamplesSince`, which no JSON of the
// page carries. In Node a tree's own meters, made fresh, are fed the tape and must give the same answers, call for call,
// and the same episodes, byte for byte.
//
//   node tools/meter-tape.mjs --record <dir>     a copy of a tree, shimmed (tools/lib/meter-tape.mjs, installShims) and
//                                                built, played on golden frames' cells (tools/lib/golden.mjs) on the
//                                                stepped clock in headless Chrome: <dir>/<cell>.tape.gz, a tape a cell,
//                                                and <dir>/_tapes.json, what was recorded and how long it took
//        --rev <commit>                          the tree to record: a commit (git archive), or by default the tree you
//                                                stand in, as its files are (what is not committed too)
//        --class desktop|tablet|phone|phone-mid|phone-low   golden frames' class (default desktop)
//        --sample (default) | --full | --cells a,b   golden frames' cells (its head says what each is)
//        --jobs <n>                              browsers at once (default 2)
//        --no-plants                             no plants (below)
//        --twice                                 each cell recorded twice, and the two tapes must be one file
//   node tools/meter-tape.mjs --list             the cells, without recording
//
//   node tools/meter-tape.mjs --replay <dir or tape>   each tape under <dir> (its folders too: a commit's folder of
//                                                classes) fed to a tree's own meters in Node, made fresh: every
//                                                answer, every question and callback, every episode as the tape has it,
//                                                or the first difference (where, what the tape had, what the replay gave)
//        --src <tree>                            the tree whose meters are replayed (its root or its src/; default: the
//                                                tree you stand in), or --rev <commit>
//        --webkit                                the sync monitor made as WebKit's (src/rhythm.js): its answers are not
//                                                the browser's then, and the replay goes on by a fixed rule and keeps a
//                                                log of every answer; with --against <tree or commit> the same tapes are
//                                                replayed so through that tree too, and the two logs must be one
//   node tools/meter-tape.mjs --compare <A> <B>  two recordings (dirs or tapes) set beside each other, entry for entry:
//                                                the first place where they part. A and B: BASE's and the lane's, or two
//                                                recordings of one build
//
// Exit 0: recorded, the same, or replayed with no difference. 1: a cell failed, a tape differs, a replay found a
// difference. 2: it could not run.
//
// The plants (tools/lib/meter-tape.mjs, PLANTS and tapePage): on the stepped clock every frame is on time, and a tape
// of it would hold no skip; so in each cell, from the motion's first frame on, the 3rd frame the page draws is followed
// by a beat that comes late (its time 7 ms after its refresh, as WebKit gives the time a frame began: the case of
// src/rhythm.js, which --webkit replays by WebKit's rule), the 6th, 9th and 12th are handed over 4, 9 and 14 ms late,
// and the 15th takes 22 ms to draw (and the next refresh is missed). A cell where the page draws fewer frames gets
// fewer (the tape's head says which fired).
//
// What the tape owns, besides golden frames' own (the stepped clock, the card, the workers, the browser's frame), each
// because two recordings of one build parted there (tools/lib/meter-tape.mjs, tapePage; meter-tape-env.js): the
// build's stamp (every build of a commit is named `meter-tape` and stamped at one time); the page's address (a fixed
// origin, served by a route: no port is in an episode); the browser's high-entropy hints of itself (answered at once,
// with what it gave beforehand); its chance (Math.random and crypto's random values and ids, one seeded sequence: the
// logger names its device, its visit and each episode by them); its long tasks (an observer of long tasks alone is told
// of none: on the stepped clock a long task is the machine's); the logger's ResizeObserver, and the page's resize of its
// window (neither tells of a resize: the browser tells of a first size, and of a phone's viewport settling, at no fixed
// place among the page's first tasks, and a phone's in some runs not at all; in a cell the window keeps its size); the
// logger's timers' numbers (its own, 1, 2, 3: the page's count of timers and frames before them is the machine's); and
// the inside's transcendental math, which is the engine's (Math.sin, Math.exp, Math.log10 of Chrome and of Node part in
// the last bit: the browser's answer is kept where Node's is not the same). A cell whose worker was late (golden
// frames' own `late`) is played again. No browser of this tool reaches the telemetry collector: they are launched
// through tools/lib/playwright.mjs with the collector refused, and the page is on 127.0.0.1.
//
// What a tape is not: his devices. It is Chromium on the stepped clock, at a class's size, with a card that says the
// class's name (golden frames' head); WebKit's timing is replayed from it (--webkit), not recorded.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadPlaywright, resolveChromeBin } from './lib/playwright.mjs';
import { pick, contextOf } from './lib/devices.mjs';
import { steppedClock } from './lib/frames.mjs';
import * as GOLD from './lib/golden.mjs';
import * as TAPE from './lib/meter-tape.mjs';

if (process.env.NODE_TEST_CONTEXT) process.exit(0);
const here = path.dirname(fileURLToPath(import.meta.url)), root = path.join(here, '..');
const ORIGIN = 'http://127.0.0.1:41234';                // (served by a route: no server listens there)
const CHUNK = 40;                                       // (steps played at once, and the tape taken after them)
const CELL_MS = 300000;
const ARGS = ['--enable-webgl', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader', '--hide-scrollbars', '--disable-accelerated-2d-canvas'];
const HINTS = ['model', 'platform', 'platformVersion', 'fullVersionList'];

const opt = { mode: '', dir: '', rev: '', klass: 'desktop', set: 'sample', cells: [], jobs: 2, plants: true, twice: false, src: '', webkit: false, against: '', a: '', b: '' };
const usage = () => { const l = fs.readFileSync(fileURLToPath(import.meta.url), 'utf8').split('\n'); return l.slice(1, l.findIndex((s, i) => i && !s.startsWith('//'))).map((s) => s.replace(/^\/\/ ?/, '')).join('\n'); };
const stop = (code, words) => { if (words) (code ? console.error : console.log)(words); process.exit(code); };
{
  const argv = process.argv.slice(2), mode = (m) => { if (opt.mode) stop(2, `--${opt.mode} and --${m}: one at a time`); opt.mode = m; };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i], next = () => { if (argv[i + 1] === undefined) stop(2, `${a} needs a value (node tools/meter-tape.mjs --help)`); return argv[++i]; };
    if (a === '--record') { mode('record'); opt.dir = path.resolve(next()); }
    else if (a === '--list') mode('list');
    else if (a === '--replay') { mode('replay'); opt.dir = path.resolve(next()); }
    else if (a === '--compare') { mode('compare'); opt.a = path.resolve(next()); opt.b = path.resolve(next()); }
    else if (a === '--src') opt.src = path.resolve(next());
    else if (a === '--webkit') opt.webkit = true;
    else if (a === '--against') opt.against = next();
    else if (a === '--rev') opt.rev = next();
    else if (a === '--class') opt.klass = next();
    else if (a === '--sample' || a === '--full') opt.set = a.slice(2);
    else if (a === '--cells') { opt.set = 'cells'; opt.cells.push(...next().split(',').map((s) => s.trim()).filter(Boolean)); }
    else if (a === '--jobs' || a === '-j') opt.jobs = Math.max(1, Math.floor(Number(next())) || 1);
    else if (a === '--no-plants') opt.plants = false;
    else if (a === '--twice') opt.twice = true;
    else if (a === '-h' || a === '--help') stop(0, usage());
    else stop(2, `unknown argument ${a} (node tools/meter-tape.mjs --help)`);
  }
  if (!opt.mode) stop(2, usage());
  if (!GOLD.CLASSES[opt.klass]) stop(2, `no such class: ${opt.klass} (${Object.keys(GOLD.CLASSES).join(', ')})`);
}

const secs = (ms) => (ms / 1000).toFixed(1);
const envOf = () => { const c = GOLD.CLASSES[opt.klass], device = pick(c.device)[0]; return { device, klass: opt.klass, card: c.card, vendor: c.vendor, gpu: c.gpu, levels: c.levels }; };

/** A shimmed copy of the tree asked for, built: { html, commit, dir }. The caller removes `dir`. */
function prepare() {
  const dir = TAPE.tmpDir('copy');
  let commit = '';
  try {
    if (opt.rev) commit = TAPE.archiveTree(opt.rev, dir);
    else { TAPE.copyTree(root, dir); commit = `the working tree on ${TAPE.headOf(root)}`; }
    const shimmed = TAPE.installShims(dir);
    const html = path.join(dir, 'tape-page.html');
    TAPE.buildCopy(dir, html);
    return { dir, html, commit, shimmed };
  } catch (e) { fs.rmSync(dir, { recursive: true, force: true }); throw e; }
}

/** Browsers, `jobs` of them, and a page served at ORIGIN in each context. */
async function openLab(html) {
  const page = fs.readFileSync(html);
  const { chromium } = await loadPlaywright(), browsers = [];
  const launch = () => chromium.launch({ executablePath: resolveChromeBin(), headless: true, args: ARGS });
  return {
    page,
    async run(items, work) {
      let at = 0;
      await Promise.all(Array.from({ length: Math.max(1, Math.min(opt.jobs, items.length)) }, async (_, w) => {
        for (;;) {
          const i = at++;
          if (i >= items.length) return;
          if (!browsers[w] || !browsers[w].isConnected()) browsers[w] = await launch();
          const lost = await work(items[i], browsers[w], i);
          if (lost) { await browsers[w].close().catch(() => {}); browsers[w] = null; }
        }
      }));
    },
    async close() { for (const b of browsers) if (b) await b.close().catch(() => {}); },
  };
}

/** A context at the class's size whose only page is the built one, at ORIGIN; everything else refused. */
async function contextAt(browser, lab, env) {
  const ctx = await browser.newContext({ ...contextOf(env.device), serviceWorkers: 'block' });
  await ctx.route('**/*', (route) => {
    const url = new URL(route.request().url());
    if (url.origin !== ORIGIN) return route.abort();
    if (url.pathname === '/' || url.pathname === '/index.html') return route.fulfill({ status: 200, contentType: 'text/html; charset=utf-8', headers: { 'cache-control': 'no-store' }, body: lab.page });
    return route.fulfill({ status: 404, body: '' });
  });
  return ctx;
}

/** What the browser says of itself when asked for its high-entropy hints (once a run: they are an input of the tape). */
async function hintsOf(lab, env) {
  let hints = null;
  await lab.run([0], async (_, browser) => {
    const ctx = await contextAt(browser, { page: Buffer.from('<!doctype html><title>hints</title>') }, env);
    try {
      const p = await ctx.newPage();
      await p.goto(`${ORIGIN}/index.html`, { waitUntil: 'load' });
      hints = await p.evaluate(async (want) => (navigator.userAgentData && navigator.userAgentData.getHighEntropyValues ? navigator.userAgentData.getHighEntropyValues(want) : null), HINTS);
    } finally { await ctx.close().catch(() => {}); }
  });
  return hints;
}

/** A page of the lab at a cell's address, with golden frames' clock, hand and look, and the tape's plants, ready. */
async function openPage(browser, lab, hash, env, plants, hints) {
  const ctx = await contextAt(browser, lab, env);
  try {
    await ctx.addInitScript(GOLD.goldenOwn, { card: env.card, vendor: env.vendor, not: [] });
    await ctx.addInitScript(steppedClock);
    await ctx.addInitScript(TAPE.tapePage, { from: GOLD.SETTLE, plants, hints });
    await ctx.addInitScript({ content: GOLD.pageScript({ touch: env.device.touch }) });
    const page = await ctx.newPage(), errors = [];
    page.on('console', (m) => { if (m.type() === 'error' && !/favicon|Failed to load resource/.test(m.text())) errors.push(m.text().slice(0, 300)); });
    page.on('pageerror', (e) => errors.push(String((e && e.message) || e).slice(0, 300)));
    await page.goto(`${ORIGIN}/index.html#${hash}`, { waitUntil: 'load', timeout: 60000 });
    const ready = await page.evaluate(() => !!(window.orbiflow && window.__golden && window.__golden.play && window.__step && window.__meterTape && window.__meterTapePlants));
    if (!ready) throw new Error('the page did not come up with the tape in it');
    await page.evaluate(() => window.__golden.begin());
    return { ctx, page, errors };
  } catch (e) { await ctx.close().catch(() => {}); throw e; }
}

const within = (ms, what, work) => {
  let t;
  work.catch(() => {});
  return Promise.race([work, new Promise((_, no) => { t = setTimeout(() => no(Object.assign(new Error(`${what} did not end in ${secs(ms)} s`), { hung: true })), ms); })]).finally(() => clearTimeout(t));
};

/** What the page offers on each kind of surface (golden frames' plan), asked of the built page. */
async function planOf(lab, env) {
  const surfaces = new Array(GOLD.SURFACES.length);
  await lab.run(GOLD.SURFACES.map((s, i) => ({ ...s, i })), async (s, browser) => {
    const { ctx, page } = await within(90000, `the page at ${s.sig}`, openPage(browser, lab, `k=${s.sig}`, env, [], null));
    try { surfaces[s.i] = { role: s.role, ...(await within(90000, `the plan of ${s.sig}`, page.evaluate(() => window.__golden.plan()))), sig: s.sig }; } finally { await ctx.close().catch(() => {}); }
  });
  return { prints: surfaces[0].prints, surfaces };
}

async function cellsOf(lab, env) {
  if (opt.set === 'cells') { try { return opt.cells.map(GOLD.cellOf); } catch (e) { stop(2, e.message); } }
  return GOLD.cellsOfPlans(opt.set, await planOf(lab, env));
}

/**
 * One cell played and taped: golden frames' steps (none of its looks taken), then the page's own last word on its
 * meters (the logger's episode flushed, sync.get() and fidelity.get() of its api), every entry taken off the page's
 * tape. Returns { head, lines, foot, errors, fired }.
 */
async function tapeCell(browser, lab, cell, env, plants, hints) {
  const steps = GOLD.framesOf(cell.motion).map((s) => ({ ...s, rec: false }));
  const { ctx, page, errors } = await openPage(browser, lab, cell.hash, env, plants, hints);
  try {
    const lines = [];
    const take = async () => { const t = await page.evaluate(() => window.__meterTape.take()); if (t) lines.push(...t.split('\n')); };
    await take();
    for (let i = 0; i < steps.length; i += CHUNK) { await page.evaluate((c) => window.__golden.play(c), steps.slice(i, i + CHUNK)); await take(); }
    const said = await page.evaluate(() => {
      const o = window.orbiflow, out = {};
      try { out.episode = !!o.skipLog.flush('marker'); } catch (e) { out.flush = String((e && e.message) || e); }
      try { o.sync.get(); } catch (e) { out.sync = String((e && e.message) || e); }
      try { o.fidelity.get(); } catch (e) { out.fidelity = String((e && e.message) || e); }
      return out;
    });
    await take();
    const st = await page.evaluate(() => ({ ...window.__meterTape.state(), day: Date.now() - performance.now(), fired: window.__meterTapePlants.fired.slice(), drawn: window.__meterTapePlants.drawn, late: window.__golden.late, noFrame: window.__golden.noFrame }));
    // (golden frames' own check: a worker that gave no answer within 5 s of the machine's time lets its answer land in
    // another frame on another run, and the tape is then no proof of itself)
    if (st.late) throw Object.assign(new Error(`a worker gave no answer within 5 s, ${st.late} time${st.late === 1 ? '' : 's'}: its answer may land in another frame on another run`), { again: true });
    const head = {
      tool: 'meter-tape', version: TAPE.TAPE_VERSION, cell: cell.id, hash: cell.hash, class: env.klass, device: env.device.id,
      browser: browser.version(), day: st.day, env: st.env, steps: steps.length, from: GOLD.SETTLE,
      plants: plants.map((p, i) => ({ ...p, fired: st.fired.includes(i) })), drawn: st.drawn, said,
    };
    const m = TAPE.mathDiffs(st.math);
    const foot = { names: st.names, fnNames: st.fnNames, math: m.math, mathAsked: m.asked, mathEngine: m.engine, orphans: st.orphans, open: st.open, refs: st.refs, fns: st.fns };
    return { head, lines, foot, errors: errors.slice() };
  } finally { await ctx.close().catch(() => {}); }
}

async function record() {
  const env = envOf(), t0 = Date.now();
  console.log(`meter-tape: a copy of ${opt.rev || 'the tree you stand in'}, shimmed and built…`);
  const copy = prepare();
  console.log(`  ${copy.commit}: shims on ${copy.shimmed.join(', ')}; built in ${secs(Date.now() - t0)} s`);
  const lab = await openLab(copy.html);
  try {
    const hints = await hintsOf(lab, env);
    const cells = await cellsOf(lab, env);
    const plants = opt.plants ? TAPE.PLANTS.map((p) => ({ ...p })) : [];
    fs.mkdirSync(opt.dir, { recursive: true });
    console.log(`meter-tape: ${cells.length} cells (${opt.set}), ${env.klass} on ${env.device.id}, ${opt.jobs} browsers, ${plants.length ? 'with the plants' : 'no plants'}${opt.twice ? ', each twice' : ''}`);
    const done = new Array(cells.length);
    // (a cell whose worker was late is played again, twice at most: that is the machine's, not the page's)
    const tapeOf = async (browser, cell, what) => {
      for (let k = 0; ; k++) {
        try { return await within(CELL_MS, what, tapeCell(browser, lab, cell, env, plants, hints)); } catch (e) { if (!(e && e.again) || k >= 2) throw e; }
      }
    };
    await lab.run(cells, async (cell, browser, i) => {
      const t1 = Date.now();
      try {
        const one = await tapeOf(browser, cell, `the cell ${cell.id}`);
        const file = path.join(opt.dir, `${cell.id}.tape.gz`);
        const size = TAPE.writeTape(file, one);
        const counts = TAPE.countTape({ top: one.lines.map((l) => JSON.parse(l)) });
        let twice = null;
        if (opt.twice) {
          const two = await tapeOf(browser, cell, `the cell ${cell.id}, again`);
          const file2 = path.join(opt.dir, `${cell.id}.again.tape.gz`);
          TAPE.writeTape(file2, two);
          twice = Buffer.compare(fs.readFileSync(file), fs.readFileSync(file2)) === 0;
          if (twice) fs.rmSync(file2);
        }
        const fired = one.head.plants.filter((p) => p.fired).length;
        done[i] = { id: cell.id, ok: !one.errors.length && !one.foot.open && twice !== false, bytes: size.bytes, raw: size.raw, entries: counts.entries, top: counts.top, byDoor: counts.byDoor, drawn: one.head.drawn, fired, orphans: one.foot.orphans, open: one.foot.open, errors: one.errors, twice, took: +secs(Date.now() - t1) };
        const d = done[i];
        console.log(`${d.ok ? 'ok  ' : 'FAIL'} ${cell.id}  ${d.entries} entries (${d.top} at the top), ${(d.bytes / 1024).toFixed(0)} kB, ${d.drawn} frames drawn, ${fired} of ${plants.length} plants${twice === null ? '' : twice ? ', twice the same' : ', TWICE NOT THE SAME'}${d.orphans ? `, ${d.orphans} orphans` : ''}${d.open ? ', LEFT OPEN' : ''}, ${d.took} s${d.errors.length ? `\n     the page logged: ${d.errors[0]}` : ''}`);
      } catch (e) {
        const why = String((e && e.message) || e).split('\n')[0].slice(0, 300);
        done[i] = { id: cell.id, ok: false, problems: [why] };
        console.log(`FAIL ${cell.id}  ${why}`);
        return !!(e && e.hung) || /Target .*closed|browser has been closed|crash/i.test(why);
      }
      return false;
    });
    const failed = done.filter((d) => !d.ok).length, bytes = done.reduce((s, d) => s + (d.bytes || 0), 0);
    const index = { tool: 'meter-tape', version: TAPE.TAPE_VERSION, commit: copy.commit, class: env.klass, device: env.device.id, set: opt.set, plants, machine: `${os.platform()} ${os.arch()}, ${os.cpus().length} cores`, jobs: opt.jobs, took: +secs(Date.now() - t0), bytes, cells: done };
    fs.writeFileSync(path.join(opt.dir, '_tapes.json'), `${JSON.stringify(index, null, 1)}\n`);
    console.log(`${done.length - failed} of ${done.length} cells taped of ${copy.commit}, ${(bytes / 1024 / 1024).toFixed(2)} MB, in ${secs(Date.now() - t0)} s: ${opt.dir}${failed ? `; ${failed} FAILED` : ''}`);
    return failed ? 1 : 0;
  } finally { await lab.close(); fs.rmSync(copy.dir, { recursive: true, force: true }); }
}

async function list() {
  const env = envOf(), copy = prepare(), lab = await openLab(copy.html);
  try {
    const cells = await cellsOf(lab, env);
    for (const c of cells) console.log(`${c.id.padEnd(40)} #${c.hash}  ${GOLD.framesOf(c.motion).length} steps`);
    console.log(`${cells.length} cells (${opt.set})`);
    return 0;
  } finally { await lab.close(); fs.rmSync(copy.dir, { recursive: true, force: true }); }
}

/**
 * The tapes under a folder and its folders (a commit's folder of classes, or one class's), or the one tape named:
 * [[its name from the folder, its file]]. A folder with no tape is an error: replaying nothing proves nothing.
 */
function tapesOf(where) {
  if (!fs.existsSync(where)) stop(2, `no such tape or folder: ${where}`);
  if (fs.statSync(where).isFile()) return [[path.basename(where), where]];
  const out = fs.readdirSync(where, { recursive: true }).map(String).filter((f) => f.endsWith('.tape.gz') && !f.endsWith('.again.tape.gz')).sort().map((f) => [f, path.join(where, f)]);
  if (!out.length) stop(2, `no tape under ${where}`);
  return out;
}

/** A tree's src/ to replay into: --src (a root or its src/), --rev, or the tree you stand in. { src, name, done() }. */
function treeFor(spec) {
  if (spec && fs.existsSync(spec)) {
    const src = fs.existsSync(path.join(spec, 'src', 'vsync.js')) ? path.join(spec, 'src') : spec;
    if (!fs.existsSync(path.join(src, 'vsync.js'))) stop(2, `${spec}: no src/vsync.js there`);
    return { src, name: path.relative(process.cwd(), spec) || spec, done() {} };
  }
  if (spec) {
    const dir = TAPE.tmpDir('tree');
    try { const id = TAPE.archiveTree(spec, dir); return { src: path.join(dir, 'src'), name: id.slice(0, 7), done: () => fs.rmSync(dir, { recursive: true, force: true }) }; } catch (e) { fs.rmSync(dir, { recursive: true, force: true }); stop(2, e.message); }
  }
  return { src: path.join(root, 'src'), name: `the tree you stand in (${TAPE.headOf(root)})`, done() {} };
}

const whereText = (f) => `${f.at && f.at.length ? `at ${f.at.join('.')}` : 'before the first entry'}${Number.isFinite(f.t) ? ` (t ${f.t.toFixed(1)} ms)` : ''}: ${f.path && f.path.length ? f.path.join(' > ') : f.entry}: ${f.what}\n       the tape: ${f.was}\n       replay:   ${f.is}`;

async function replayAll() {
  const files = tapesOf(opt.dir), tree = treeFor(opt.src || opt.rev), other = opt.against ? treeFor(opt.against) : null;
  if (other && !opt.webkit) stop(2, '--against is for --webkit: a strict replay is held to the tape itself');
  try {
    console.log(`meter-tape: ${files.length} tape${files.length === 1 ? '' : 's'} replayed through ${tree.name}${opt.webkit ? ', as WebKit' : ''}${other ? `, and through ${other.name} beside it` : ''}`);
    let bad = 0, n = 0;
    for (const [name, f] of files) {
      const tape = TAPE.readTape(f), t0 = Date.now(), cell = name.replace(/\.tape\.gz$/, '');
      if (tape.foot.mathEngine && !tape.foot.mathEngine.includes(`V8 ${process.versions.v8}`)) console.log(`note: ${name}'s math was kept against ${tape.foot.mathEngine}; this is V8 ${process.versions.v8}: a last bit of a transcendental function may be the engines'`);
      const r = await TAPE.replay(tape, tree.src, { webkit: opt.webkit });
      const ms = Date.now() - t0;
      n++;
      if (!opt.webkit) {
        if (r.first) { bad++; console.log(`DIFF ${cell}  ${whereText(r.first)}`); }
        else console.log(`same ${cell}  ${r.top} entries at the top, ${r.compared} answers and arguments compared, ${ms} ms; at the end ${r.end.frames} frames, ${r.end.skips} skips, ${r.end.pops} pops, ${r.end.ghostFrames} ghost frames, ${r.end.grade}`);
        continue;
      }
      if (r.first) { bad++; console.log(`FAIL ${cell}  as WebKit: ${whereText(r.first)}`); continue; }
      const apart = r.log.filter((l) => l.startsWith('!')).length, math = r.log.filter((l) => l.startsWith('~')).length;
      const said = `${r.log.length} lines in its log, ${r.otherAnswers} answers not the browser's, ${apart} where the inside did not do what the tape has, ${math} of Node's math; at the end ${r.end.skips} skips, ${r.end.pops} pops`;
      if (!other) { console.log(`ok   ${cell}  as WebKit: ${said}`); continue; }
      const r2 = await TAPE.replay(tape, other.src, { webkit: true });
      const d = r2.first ? { at: '-', was: 'the replay ran', is: r2.first.what } : TAPE.compareLogs(r2.log, r.log);
      if (d) { bad++; console.log(`DIFF ${cell}  as WebKit, at line ${d.at} of the logs:\n       ${other.name}: ${d.was}\n       ${tree.name}: ${d.is}`); }
      else console.log(`same ${cell}  as WebKit, through both trees: ${said}`);
    }
    console.log(bad ? `${bad} of ${n} tapes DIFFER${opt.webkit ? ' (as WebKit)' : ''}` : opt.webkit && !other ? `${n} of ${n} replayed as WebKit (with no tree beside them: --against)` : `${n} of ${n} the same${opt.webkit ? ' (as WebKit, through both trees)' : ''}`);
    return bad ? 1 : 0;
  } finally { tree.done(); if (other) other.done(); }
}

async function compare() {
  const A = new Map(tapesOf(opt.a)), B = new Map(tapesOf(opt.b));
  let bad = 0;
  for (const name of [...new Set([...A.keys(), ...B.keys()])].sort()) {
    const cell = name.replace(/\.tape\.gz$/, '');
    if (!A.has(name) || !B.has(name)) { bad++; console.log(`DIFF ${cell}  in ${A.has(name) ? 'A' : 'B'} only`); continue; }
    const same = Buffer.compare(fs.readFileSync(A.get(name)), fs.readFileSync(B.get(name))) === 0;
    if (same) { console.log(`same ${cell}  byte for byte`); continue; }
    const d = TAPE.compareTapes(TAPE.readTape(A.get(name)), TAPE.readTape(B.get(name)));
    if (!d) { console.log(`same ${cell}  entry for entry (the heads differ only in what says where they were made)`); continue; }
    bad++;
    console.log(`DIFF ${cell}  ${Array.isArray(d.at) ? `at ${d.at.join('.')}` : `in the ${d.at}`}${d.entry ? `: ${d.entry}` : ''}: ${d.what}\n       A: ${d.was}\n       B: ${d.is}`);
  }
  console.log(bad ? `${bad} cells DIFFER` : 'The same.');
  return bad ? 1 : 0;
}

const run = { record, list, replay: replayAll, compare }[opt.mode];
const code = await run().catch((e) => { console.error(String((e && e.stack) || e)); return 2; });
process.exitCode = code;
process.stdout.write('', () => process.exit(code));

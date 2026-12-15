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
//                                                stand in, as its files are (what is not committed too); either with
//                                                the files outside src/ its page imports (collector/src/touch-path.js)
//        --class desktop|tablet|phone|phone-mid|phone-low   golden frames' class (default desktop)
//        --sample (default) | --full | --cells a,b   golden frames' cells (its head says what each is)
//        --jobs <n>                              browsers at once (default 2)
//        --no-plants                             no plants (below)
//        --twice                                 each cell recorded twice, and the two tapes must be one file
//   node tools/meter-tape.mjs --list             the cells, without recording
//   node tools/meter-tape.mjs --reach            what the host runs of the meters' own files besides what the doors'
//                                                makers make, file by file and name by name (which --replay never
//                                                runs: "HOW A LANE IS HELD TO THE TAPE", below), and the files
//                                                --replay alone holds
//        --src <tree> | --rev <commit>           the tree (default: the one you stand in); --all: every name
//
//   node tools/meter-tape.mjs --replay <dir or tape>   each tape under <dir> (its folders too: a commit's folder of
//                                                classes) fed to a tree's own meters in Node, made fresh: every
//                                                answer, every question and callback, every episode as the tape has it,
//                                                or the first difference (where, what the tape had, what the replay gave)
//        --src <tree>                            the tree whose meters are replayed (its root or its src/; default: the
//                                                tree you stand in), or --rev <commit>. A src/ alone, which lacks the
//                                                files outside src/ its page imports, loads this tree's: a note says so
//        --webkit                                the sync monitor made as WebKit's (src/rhythm.js): its answers are not
//                                                the browser's then, and the replay goes on by a fixed rule and keeps a
//                                                log of every answer; with --against <tree or commit> the same tapes are
//                                                replayed so through that tree too, and the two logs must be one
//   node tools/meter-tape.mjs --spoil <dir>      plan-mutate's spoilings (tools/lib/plan-proof.mjs, spoilingsOf) of the
//                                                meters' files, each replayed against the tapes under <dir> (its folders
//                                                too): a spoiling that no tape's replay tells from the tree is a SURVIVOR,
//                                                listed with its reason: no tape runs its code (V8's block coverage of
//                                                the clean replays), or the tapes run it and nothing they hold changes
//                                                (a replay that hangs, or ends its process, tells it: hung, crashed)
//        --files vsync.js,skip-account.js,fidelity.js,skip-log-format.js   (the default: spec-meters.md, lane T)
//        --only <words>                          the spoilings whose id holds these words
//        --jobs <n>                              replays at once, each in a process of its own (default 2)
//        --most <n>                              a spoiling is replayed against at most the n tapes that run its text
//                                                most (default 10): one that none of them tells LIVED on those n
//        --out <file>                            every spoiling's verdict as JSON (and <file>.lines, each as it comes)
//        --resume <file.lines>                   the verdicts an earlier run of the same tree and tapes gave there are
//                                                taken as given (by file and id), and only the rest are replayed
//        --src <tree> | --rev <commit>           the tree (as --replay)
//   node tools/meter-tape.mjs --compare <A> <B>  two recordings (dirs or tapes) set beside each other, entry for entry:
//                                                the first place where they part, named by its key down to the value.
//                                                A and B: BASE's and the lane's, or two recordings of one build, made on
//                                                ONE machine with ONE browser (the heads say which): two machines or two
//                                                browsers are refused, exit 2. A difference only of the tool's books of
//                                                the browser's Math (the foot's math, mathAsked, mathEngine) is a note,
//                                                not a difference of the cell
//        --any-machine                           set two machines' or two browsers' tapes beside each other all the
//                                                same: to see how they part, never as a lane's proof
//
// Exit 0: recorded, the same, or replayed with no difference. 1: a cell failed, a tape differs, a replay found a
// difference. 2: it could not run, or --compare refused two machines or browsers.
//
// The plants (tools/lib/meter-tape.mjs, PLANTS and tapePage): on the stepped clock every frame is on time, and a tape
// of it would hold no skip; so in each cell, from the motion's first frame on, the 3rd frame the page draws is followed
// by a beat that comes late (its time 7 ms after its refresh, as WebKit gives the time a frame began: the case of
// src/rhythm.js, which --webkit replays by WebKit's rule), the 6th, 9th and 12th are handed over 4, 9 and 14 ms late,
// and the 15th takes 22 ms to draw (and the next refresh is missed); the 18th, 19th and 20th are followed by beats begun
// 4, 9 and 13 ms late, one after another (WebKit's, on his iPad: its rhythm gives way to each), and the 24th by one 6 ms
// late (the account loses a step and the clock does not slip); once 26 frames are drawn the logger is asked for an
// episode (so that the cell's last counts "since the episode before" from one that holds skips and pops); the 44th and
// 48th are handed over 5.25 and 5.4 ms late, either side of LATE_SHARE's 5.33 ms; and the 52nd to 57th are followed by
// six beats begun 2.2, 5.1, 7.3, 10.2, 12.4 and 15.3 ms late (his iPad's page that is full, beats 18.9 and 19.6 ms apart
// in turn: by WebKit's rule the rhythm then keeps the beats' own time, and in Chrome the account books a loss), well
// past a zoom's turn, whose one still sample the fidelity tracker's rule of a stalled camera reads. A cell where the page draws fewer frames gets fewer (the tape's head says which fired: all of them in 28 of the 39
// cells of the sample). At its end the tool asks for the cell's last episode and then for every episode the logger made
// (`window.orbiflow.skipLog.list()`): each is on the tape whole, the visit's that the logger's own timer flushes at the
// motion's first step among them.
//
// What the tape owns, besides golden frames' own (the stepped clock, the card, the workers, the browser's frame), each
// because two recordings of one build parted there (tools/lib/meter-tape.mjs, tapePage; meter-tape-env.js): the build's
// stamp (every build of a commit is named `meter-tape` and stamped at one time); the page's address (a fixed origin,
// served by a route: no port is in an episode); the browser's high-entropy hints of itself (answered at once, with what
// it gave beforehand); its chance (Math.random and crypto's random values and ids, one seeded sequence: the logger
// names its device, its visit and each episode by them); its long tasks (an observer of long tasks alone is told of
// none: on the stepped clock a long task is the machine's); the CPU's pressure (an observer of it is told of none, and
// never begun: the machine's, which the logger reads since 0032d7e2); the logger's ResizeObserver, and the page's
// resize of its window (neither tells of a resize: the browser tells of a first size, and of a phone's viewport
// settling, at no fixed place among the page's first tasks, and a phone's in some runs not at all; in a cell the window
// keeps its size); the logger's timers' numbers (its own, 1, 2, 3: the page's count of timers and frames before them is
// the machine's); and the inside's transcendental math, which is the engine's (Math.sin, Math.exp, Math.log10 of Chrome
// and of Node part in the last bit: the browser's answer is kept where Node's is not the same). A cell whose worker was
// late (golden frames' own `late`) is played again. The wall clock (Date.now) is the stepped clock's day and the page's
// clock in WHOLE milliseconds, as a browser gives it (the head says `wall: 'ms'`, and the replay keeps it so): an
// episode's field taken from the page's clock where it was the wall clock's is then seen. The head names the machine
// and its graphics card (`machine`: no host name). No browser of this tool reaches the telemetry collector: they are
// launched through tools/lib/playwright.mjs with the collector refused, and the page is on 127.0.0.1.
//
// THE TAPES OF RECORD of a commit (spec-meters.md, lane T, item 4): golden frames' sample in each of the five classes,
// with the plants, each cell recorded twice (the two must be one file), in a folder the integrator names
// (S/tapes/meter/<commit>-mini/<class> for those made on the mini: 5aa81b8's are S/tapes/meter/5aa81b8-mini), recorded
// where browsers run (the mini, --jobs 2): for c in desktop tablet phone phone-mid phone-low:
//   node tools/meter-tape.mjs --record <folder>/<commit>-mini/$c --rev <commit> --class $c --sample --twice --jobs 2
//
// HOW A LANE IS HELD TO THE TAPE: two proofs, and which a lane owes is a matter of the files it edits.
//   --replay feeds the tape's calls, in Node, to what the doors' MAKERS make (createSyncMonitor, createFidelityTracker,
//     createLatencyMeter, createSkipLogger; createMeters once a tree has it) and to every function of the meters' files
//     that those call. IT HOLDS NOTHING ELSE, not even of the same files. It never runs the host (src/page-fidelity.js,
//     page-meter.js, page-loop.js, page.js, a painter), nor the GL pipe (fidelity-gl.js: its answers are the tape's),
//     nor what the host runs of the meters' own files besides the makers, which is a great deal: at 5aa81b8 the host
//     runs something of 45 of the 46 files of the meters' own (the doors' files and every file they import; --reach
//     lists it, file by file). Of the doors' files: vsync.js's createFrameEndClock (loop.js: every frame's end,
//     sync.ended's argument), createPresentationProbe, syncMark, syncTitle, screenRateNote, pageTimingOnly,
//     parseSyncConfig, and defaultSlowScreens and defaultMaxClockHz (the tape's own door reads them before the monitor
//     is made: their answers are the tape's arguments); fidelity.js's fidelityMark, fidelityTitle and
//     computeCameraFidelityMotion (made in fidelity-math.js: the camera's motion the tracker is handed); latency.js's
//     fmtFps and fmtMs; skip-log.js's DEFAULT_TELEMETRY_ENDPOINT (passed on from skip-log-format.js, whose readParam
//     and device keys the meter reads too). Of the files they import: rhythm.js's createRhythm (the pacer,
//     src/vendor/motion/motion-60hz.js) and begunLate (canvas-probe.js); fidelity-math.js's shaders (the GL pipe);
//     skip-account.js through vsync.js; the geometry the logger imports (chart.js, model.js, motifs.js, …). A change
//     there is not seen by --replay: a frame-end clock spoiled to read a frame's end 1 ms late, and the camera's motion
//     with the plane's dy of the other sign, were each 195 of 195 tapes "the same", and told by --record and --compare
//     (4 of 4 and 3 of 4 cells: the second look of Mon 14 Dec 2026, N9b and N9a), as a host that asks clockHz before
//     drawHz was (H1). The replay says so (a NOTE at its top and foot) where the tree replayed differs from the commit
//     its tapes were made of (their _tapes.json) in a file the host runs (TAPE.hostReach at both: the host's own, a
//     painter, the GL pipe, cards/ and data/, and the meters' own files the host runs too). It is told file by file,
//     not line by line: a file of which the host runs one name counts whole, and so does everything it imports of the
//     meters' own where that name is its own (and not one it passes on); so the NOTE may name more than the host runs,
//     never less.
//   --record and --compare run the whole page, the host with it: BASE and the lane's tree each recorded, and set beside
//     each other call for call. A tape is the machine's and the browser's as well as the page's: the mini's recording of
//     5aa81b8 parted from the M5's tapes of record of it in 39 of 39 desktop cells (the browser's version and hints; in 15
//     the pixels the GPU gives the fidelity tracker). So BASE is recorded ON THE MACHINE THE LANE IS RECORDED ON, with the
//     same browser and this tool, and --compare refuses two machines or two browsers (exit 2, with why).
//   The tapes of record serve --replay and --replay --webkit on any machine (in Node: the browser's Math travels with
//     them), and --compare only beside a recording of the machine and the browser that made them.
// So EVERY LANE of spec-meters.md owes --record and --compare, unless --reach, at BASE and at the lane's head, says
// "held by --replay alone" of each file it edits (at 5aa81b8, of src/skip-log-capture.js only). E1 and E2 too
// (skip-log.js passes DEFAULT_TELEMETRY_ENDPOINT on to the host; skip-log-format.js gives the meter readParam), and a
// take-out of vsync.js, fidelity.js, latency.js, rhythm.js or fidelity-math.js:
//   - BASE's tapes of record replayed through the lane's tree, the same (--replay <folder>/<BASE>-mini --src .); as
//     WebKit through it and BASE, one log (--replay <folder>/<BASE>-mini --webkit --against <BASE>); --spoil over the
//     files it edits of the meters' own, its survivors set beside BASE's (the fast checks, in Node, and the only ones
//     that name the first call where the meters themselves part);
//   - and, on one machine: BASE recorded (--record <dir>/base/<c> --rev <BASE> --class <c> --sample --jobs 2), the
//     lane's tree recorded (--record <dir>/lane/<c> --class <c> --sample --jobs 2), and --compare <dir>/base/<c>
//     <dir>/lane/<c>: "The same." in each class its proof names.
// And the tapes replay where their Math was kept against the same V8 (the replay says when it was not).
//
// What the tape does not hold (the reviews of Mon 14 Dec 2026; a lane that changes one of these proves it its own way):
//   - what the host runs, even of the meters' own files (above, "HOW A LANE IS HELD TO THE TAPE"): --replay never runs
//     it; --record and --compare do;
//   - the governor: no door of src/governor.js, so its calls are on no tape (spec-meters.md, section 2, counts them in
//     "the same, by tape"; lane T's item 1 does not). Lane H, which moves the governor's calls into meters.frame, holds
//     their order another way (golden frames' tier facts, its twin), or gives the governor a door first;
//   - a host that calls the meters through meters.js (lane H): on the lane's tape the four meters' calls stand inside
//     meters.frame, on BASE's at the top, and --compare parts at the first meters.frame;
//   - an object's identity: plain data crosses by value, so a record the host keeps between frames and fills again
//     (spec-meters.md's frame report) reaches a replay's meters as a new object each frame;
//   - of WebKit's rule (src/rhythm.js), replayed as WebKit (--webkit) over the plants: held are the own-time count (own
//     < 3 moved to 2 or 4), OWN_TIME (0.3), SAME (0.5) and FOLLOW moved to 0.5; NOT held are FIRST_BEATS and the
//     caught-up rule (they move only place.gone, which the pacer reads: the host, src/vendor/motion/motion-60hz.js; the
//     sync monitor reads the place), EARLY moved to 0.2 (a beat a tenth to a fifth of a refresh sooner than the rhythm has
//     it is placed alike either way unless it also comes after a missed refresh, which the plants do not make as WebKit
//     would), and FOLLOW moved by a hundredth or three (0.03, 0.05: a place moved by a fraction of a millisecond crosses
//     no threshold of the account's; with the six beats after the 30th it did, at one, by chance of the grid there);
//   - the logger's counts since the episode before of lost refreshes and of causes (lastReportedLostRefreshes,
//     lastReportedCauseCounts, src/skip-log.js): read only where the sync window gives none for the episode's skips, a
//     fallback no cell reaches (lane E2's twin holds them);
//   - the bodies the logger sends (the page reads navigator.webdriver true and has no endpoint; test/episode-entry.test.js
//     pins them), and a second view within a visit (every cell has one view);
//   - the skip account's told() (NEAR, STEADY): a witness that cannot time a loss books only where no handover came for
//     90 frames, and on the stepped clock every frame is handed over, with no GPU timing (spec-meters.md, risk 6);
//   - the globals the inside reads outside the logger's three files (ENV_FILES): location through flags.js and
//     url-param-store.js, window and document in wheel-route.js. A lane that moves a read of navigator, screen, location
//     or the storage into a file of its own names that file in ENV_FILES first, or the replay hands it Node's;
//   - on a tape made before the second round of mends (Mon 14 Dec 2026, 04:30: no `episode` among its plants), the
//     visit's episode is on it only by the stored list's few fields, and the cell's last episode counts "since the episode
//     before" from one that holds nothing, so a count not moved on at a flush is not seen; nor are the six beats of
//     WebKit's own time or LATE_SHARE's two sides. Those tapes: S/tapes/meter/5aa81b8-mini-r1 (the first round's) and
//     S/tapes/meter/5aa81b8 (the M5's, of the first tool, whose wall clock is moreover the page's clock: no `wall` and
//     no `machine` in their heads). The tapes of record of 5aa81b8 are S/tapes/meter/5aa81b8-mini.
//
// What a tape is not: his devices. It is Chromium on the stepped clock, at a class's size, with a card that says the
// class's name (golden frames' head); WebKit's timing is replayed from it (--webkit), not recorded.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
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

const opt = { mode: '', dir: '', rev: '', klass: 'desktop', set: 'sample', cells: [], jobs: 2, plants: true, twice: false, src: '', webkit: false, against: '', a: '', b: '', files: ['vsync.js', 'skip-account.js', 'fidelity.js', 'skip-log-format.js'], only: [], out: '', job: '', most: 10, resume: '', anyMachine: false, all: false };
const usage = () => { const l = fs.readFileSync(fileURLToPath(import.meta.url), 'utf8').split('\n'); return l.slice(1, l.findIndex((s, i) => i && !s.startsWith('//'))).map((s) => s.replace(/^\/\/ ?/, '')).join('\n'); };
const stop = (code, words) => { if (words) (code ? console.error : console.log)(words); process.exit(code); };
{
  const argv = process.argv.slice(2), mode = (m) => { if (opt.mode) stop(2, `--${opt.mode} and --${m}: one at a time`); opt.mode = m; };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i], next = () => { if (argv[i + 1] === undefined) stop(2, `${a} needs a value (node tools/meter-tape.mjs --help)`); return argv[++i]; };
    if (a === '--record') { mode('record'); opt.dir = path.resolve(next()); }
    else if (a === '--list') mode('list');
    else if (a === '--reach') mode('reach');
    else if (a === '--all') opt.all = true;
    else if (a === '--replay') { mode('replay'); opt.dir = path.resolve(next()); }
    else if (a === '--compare') { mode('compare'); opt.a = path.resolve(next()); opt.b = path.resolve(next()); }
    else if (a === '--src') opt.src = path.resolve(next());
    else if (a === '--webkit') opt.webkit = true;
    else if (a === '--against') opt.against = next();
    else if (a === '--spoil') { mode('spoil'); opt.dir = path.resolve(next()); }
    else if (a === '--spoil-worker') { mode('worker'); opt.job = path.resolve(next()); }
    else if (a === '--files') opt.files = next().split(',').map((x) => x.trim()).filter(Boolean);
    else if (a === '--only') opt.only.push(next());
    else if (a === '--out') opt.out = path.resolve(next());
    else if (a === '--most') opt.most = Math.max(1, Math.floor(Number(next())) || 1);
    else if (a === '--resume') opt.resume = path.resolve(next());
    else if (a === '--rev') opt.rev = next();
    else if (a === '--class') opt.klass = next();
    else if (a === '--sample' || a === '--full') opt.set = a.slice(2);
    else if (a === '--cells') { opt.set = 'cells'; opt.cells.push(...next().split(',').map((s) => s.trim()).filter(Boolean)); }
    else if (a === '--jobs' || a === '-j') opt.jobs = Math.max(1, Math.floor(Number(next())) || 1);
    else if (a === '--no-plants') opt.plants = false;
    else if (a === '--twice') opt.twice = true;
    else if (a === '--any-machine') opt.anyMachine = true;
    else if (a === '-h' || a === '--help') stop(0, usage());
    else stop(2, `unknown argument ${a} (node tools/meter-tape.mjs --help)`);
  }
  if (!opt.mode) stop(2, usage());
  if (!GOLD.CLASSES[opt.klass]) stop(2, `no such class: ${opt.klass} (${Object.keys(GOLD.CLASSES).join(', ')})`);
  if (opt.mode === 'worker' && opt.job) opt.jobs = 1;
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
    return { dir, html, commit, shimmed, outside: TAPE.outsideFiles(dir) };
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

/**
 * What the browser says of itself when asked for its high-entropy hints (once a run: they are an input of the tape), and
 * the graphics card it draws with, as its WebGL names it before golden frames' card stands in for it (the tape's head
 * names the machine by it: TAPE.machineOf). { hints, gpu }.
 */
async function hintsOf(lab, env) {
  let hints = null, gpu = null;
  await lab.run([0], async (_, browser) => {
    const ctx = await contextAt(browser, { page: Buffer.from('<!doctype html><title>hints</title>') }, env);
    try {
      const p = await ctx.newPage();
      await p.goto(`${ORIGIN}/index.html`, { waitUntil: 'load' });
      hints = await p.evaluate(async (want) => (navigator.userAgentData && navigator.userAgentData.getHighEntropyValues ? navigator.userAgentData.getHighEntropyValues(want) : null), HINTS);
      gpu = await p.evaluate(() => {
        try {
          const gl = document.createElement('canvas').getContext('webgl2') || document.createElement('canvas').getContext('webgl');
          if (!gl) return 'no WebGL';
          const x = gl.getExtension('WEBGL_debug_renderer_info');
          return String(x ? gl.getParameter(x.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER));
        } catch (e) { return `no WebGL (${String((e && e.message) || e).slice(0, 80)})`; }
      });
    } finally { await ctx.close().catch(() => {}); }
  });
  return { hints, gpu };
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
async function tapeCell(browser, lab, cell, env, plants, hints, machine) {
  const steps = GOLD.framesOf(cell.motion).map((s) => ({ ...s, rec: false }));
  const { ctx, page, errors } = await openPage(browser, lab, cell.hash, env, plants, hints);
  try {
    const lines = [];
    const take = async () => { const t = await page.evaluate(() => window.__meterTape.take()); if (t) lines.push(...t.split('\n')); };
    await take();
    for (let i = 0; i < steps.length; i += CHUNK) { await page.evaluate((c) => window.__golden.play(c), steps.slice(i, i + CHUNK)); await take(); }
    // (the cell's last episode, then every episode the logger made, whole: the visit's, which its own timer flushes at
    // the motion's first step and which no answer of the page's carries but the stored list's few fields, the one the
    // plants asked for in the middle, and the last. The second look of Mon 14 Dec 2026, must 2)
    const said = await page.evaluate(() => {
      const o = window.orbiflow, out = {};
      try { out.episode = !!o.skipLog.flush('marker'); } catch (e) { out.flush = String((e && e.message) || e); }
      try { out.episodes = o.skipLog.list().length; } catch (e) { out.list = String((e && e.message) || e); }
      try { o.sync.get(); } catch (e) { out.sync = String((e && e.message) || e); }
      try { o.fidelity.get(); } catch (e) { out.fidelity = String((e && e.message) || e); }
      return out;
    });
    await take();
    const st = await page.evaluate(() => ({ ...window.__meterTape.state(), day: window.__meterTapePlants.day, wall: window.__meterTapePlants.wall, fired: window.__meterTapePlants.fired.slice(), asked: window.__meterTapePlants.episodes.slice(), drawn: window.__meterTapePlants.drawn, late: window.__golden.late, noFrame: window.__golden.noFrame }));
    // (golden frames' own check: a worker that gave no answer within 5 s of the machine's time lets its answer land in
    // another frame on another run, and the tape is then no proof of itself)
    if (st.late) throw Object.assign(new Error(`a worker gave no answer within 5 s, ${st.late} time${st.late === 1 ? '' : 's'}: its answer may land in another frame on another run`), { again: true });
    const head = {
      tool: 'meter-tape', version: TAPE.TAPE_VERSION, cell: cell.id, hash: cell.hash, class: env.klass, device: env.device.id,
      browser: browser.version(), machine, day: st.day, wall: st.wall, env: st.env, steps: steps.length, from: GOLD.SETTLE,
      plants: plants.map((p, i) => ({ ...p, fired: st.fired.includes(i) })), drawn: st.drawn, said: { ...said, ...(st.asked.length ? { asked: st.asked } : {}) },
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
  console.log(`  ${copy.commit}: shims on ${copy.shimmed.join(', ')}${copy.outside.length ? `; with ${copy.outside.join(', ')} from outside src/` : ''}; built in ${secs(Date.now() - t0)} s`);
  const lab = await openLab(copy.html);
  try {
    const { hints, gpu } = await hintsOf(lab, env), machine = TAPE.machineOf(gpu);
    const cells = await cellsOf(lab, env);
    const plants = opt.plants ? TAPE.PLANTS.map((p) => ({ ...p })) : [];
    fs.mkdirSync(opt.dir, { recursive: true });
    console.log(`meter-tape: ${cells.length} cells (${opt.set}), ${env.klass} on ${env.device.id}, ${opt.jobs} browsers, ${plants.length ? 'with the plants' : 'no plants'}${opt.twice ? ', each twice' : ''}; ${machine.os}, ${machine.cpu}, ${machine.gpu}`);
    const done = new Array(cells.length);
    // (a cell whose worker was late is played again, twice at most: that is the machine's, not the page's)
    const tapeOf = async (browser, cell, what) => {
      for (let k = 0; ; k++) {
        try { return await within(CELL_MS, what, tapeCell(browser, lab, cell, env, plants, hints, machine)); } catch (e) { if (!(e && e.again) || k >= 2) throw e; }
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
    const index = { tool: 'meter-tape', version: TAPE.TAPE_VERSION, commit: copy.commit, class: env.klass, device: env.device.id, set: opt.set, plants, machine: { ...machine, cores: os.cpus().length }, jobs: opt.jobs, took: +secs(Date.now() - t0), bytes, cells: done };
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

/** git's answer in `cwd`, or null (no git tree there, no such commit). */
const gitOut = (cwd, args) => {
  const env = { ...process.env };
  for (const k of Object.keys(env)) if (/^GIT_/.test(k)) delete env[k];
  const r = spawnSync('git', ['-C', cwd, ...args], { encoding: 'utf8', env, maxBuffer: 1 << 24 });
  return r.status === 0 ? r.stdout : null;
};

/**
 * A tree's src/ to replay into: --src (a root or its src/), --rev, or the tree you stand in. { src, name, done(), and
 * `git` (the root of a git tree whose files these are, as they stand) or `rev` (the commit archived) where known }.
 */
function treeFor(spec) {
  if (spec && fs.existsSync(spec)) {
    const src = fs.existsSync(path.join(spec, 'src', 'vsync.js')) ? path.join(spec, 'src') : spec;
    if (!fs.existsSync(path.join(src, 'vsync.js'))) stop(2, `${spec}: no src/vsync.js there`);
    const top = gitOut(path.dirname(src), ['rev-parse', '--show-toplevel']);
    const git = top && fs.realpathSync(top.trim()) === fs.realpathSync(path.dirname(src)) ? path.dirname(src) : null;
    return { src, name: path.relative(process.cwd(), spec) || spec, git, done() {} };
  }
  if (spec) {
    const dir = TAPE.tmpDir('tree');
    try { const id = TAPE.archiveTree(spec, dir); return { src: path.join(dir, 'src'), name: id.slice(0, 7), rev: id, done: () => fs.rmSync(dir, { recursive: true, force: true }) }; } catch (e) { fs.rmSync(dir, { recursive: true, force: true }); stop(2, e.message); }
  }
  return { src: path.join(root, 'src'), name: `the tree you stand in (${TAPE.headOf(root)})`, git: root, done() {} };
}

/**
 * What a tree to replay lacks of the files outside src/ that its page imports (a copy of src/ alone), which its replays
 * load from the tree this tool stands in instead (TAPE.lentFor, TAPE.loadMeters), in words: '' where it lacks none.
 */
function lentNote(tree) {
  const lent = TAPE.lentFor(path.dirname(tree.src));
  return lent.length ? `note: ${tree.name} holds no ${lent.join(', ')}, which its src/ imports from outside src/: its replays load ${lent.length === 1 ? 'that file' : 'those files'} from the tree this tool stands in (${root})` : '';
}

/** BASE's hostReach, from its src/ taken by git archive out of `repo`; null where it cannot be had. */
function reachAt(commit, repo) {
  const dir = TAPE.tmpDir('base');
  try { TAPE.archiveTree(commit, dir, repo, ['src']); return TAPE.hostReach(path.join(dir, 'src')); } catch { return null; } finally { fs.rmSync(dir, { recursive: true, force: true }); }
}

/**
 * The files that differ between the commit the tapes were made of (the _tapes.json beside them) and the tree replayed,
 * sorted by who runs them (TAPE.heldByReplay, by TAPE.hostReach at both): `host`, [[file, why]], those of which the host
 * runs something, which --replay never runs (the host's own files, a painter, the GL pipe, the build's other parts, and
 * the meters' own files the host runs too: vsync.js's frame-end clock, fidelity-math.js, rhythm.js …); `held`, those the
 * replay holds. { base, host, held, unknown }; both empty where nothing differs, or where it cannot be told, and then
 * `unknown` says why (no _tapes.json naming one commit, a tree that is not a git tree, a commit this clone has not got).
 */
function hostChanges(files, tree) {
  const commits = new Set();
  for (const dir of new Set(files.map(([, f]) => path.dirname(f)))) {
    let c = '';
    try { c = String(JSON.parse(fs.readFileSync(path.join(dir, '_tapes.json'), 'utf8')).commit || ''); } catch { /* none */ }
    commits.add(/^[0-9a-f]{40}$/.test(c) ? c : '');
  }
  if (commits.size !== 1 || commits.has('')) return { base: null, host: [], held: [], unknown: commits.size > 1 ? 'the tapes are of more than one commit' : 'no _tapes.json beside the tapes names the commit they were made of' };
  const [base] = commits, repo = tree.rev ? root : tree.git;
  const out = tree.rev ? gitOut(root, ['diff', '--name-only', base, tree.rev, '--', 'src', 'cards', 'data']) : tree.git ? gitOut(tree.git, ['diff', '--name-only', base, '--', 'src', 'cards', 'data']) : null;
  if (out === null) return { base, host: [], held: [], unknown: tree.git || tree.rev ? `this clone has not got ${base.slice(0, 7)}` : `${tree.name} is not a git tree of its own` };
  const changed = out.split('\n').map((l) => l.trim()).filter(Boolean);
  if (!changed.length) return { base, host: [], held: [] };
  const { host, held } = TAPE.heldByReplay(changed, [reachAt(base, repo), TAPE.hostReach(tree.src)]);
  // (the meters' host first: the files that make the meters and call them, then the rest by name)
  const first = (f) => (/^src\/(page-fidelity|page-meter|page-loop|frame-report|frame-gather|fidelity-gl|page)\.js$/.test(f) ? 0 : 1);
  return { base, host: host.sort(([a], [b]) => first(a) - first(b) || (a < b ? -1 : a > b ? 1 : 0)), held };
}

/** --reach: what the host runs of the meters' own files of a tree, file by file, and what --replay alone holds. */
async function reachOf() {
  const tree = treeFor(opt.src || opt.rev);
  try {
    const { inside, reach } = TAPE.hostReach(tree.src), held = [...inside].filter((f) => !reach.has(f)).sort();
    console.log(`meter-tape --reach: ${tree.name}: ${inside.size} files of the meters' own (the four doors' files and every file they import, the GL pipe apart)`);
    console.log(`\nthe host runs something of ${reach.size} of them besides what the doors' makers make (${TAPE.DOORS.filter((d) => !d.outside).map((d) => d.factory).join(', ')}), and --replay never runs it: a lane that edits one owes --record and --compare (the head, "HOW A LANE IS HELD TO THE TAPE")`);
    for (const f of [...reach.keys()].sort()) console.log(`  src/${f}: ${TAPE.reachText(reach.get(f), opt.all ? Infinity : 8)}`);
    console.log(`\nheld by --replay alone (${held.length}: the host runs nothing of them but through the doors' makers)${held.length ? `: ${held.map((f) => `src/${f}`).join(', ')}` : ''}`);
    console.log('\nEvery other file of src/ is the host\'s own: a change there too owes --record and --compare.');
    return 0;
  } finally { tree.done(); }
}

const whereText = (f) => `${f.at && f.at.length ? `at ${f.at.join('.')}` : 'before the first entry'}${Number.isFinite(f.t) ? ` (t ${f.t.toFixed(1)} ms)` : ''}: ${f.path && f.path.length ? f.path.join(' > ') : f.entry}: ${f.what}\n       the tape: ${f.was}\n       replay:   ${f.is}`;

async function replayAll() {
  const files = tapesOf(opt.dir), tree = treeFor(opt.src || opt.rev), other = opt.against ? treeFor(opt.against) : null;
  if (other && !opt.webkit) stop(2, '--against is for --webkit: a strict replay is held to the tape itself');
  try {
    console.log(`meter-tape: ${files.length} tape${files.length === 1 ? '' : 's'} replayed through ${tree.name}${opt.webkit ? ', as WebKit' : ''}${other ? `, and through ${other.name} beside it` : ''}`);
    for (const t of other ? [tree, other] : [tree]) { const lent = lentNote(t); if (lent) console.log(lent); }
    // (a replay runs what the doors' makers make and never the host: a change the host runs is seen only by --record and --compare)
    const hc = hostChanges(files, tree);
    const hostNote = hc.host.length
      ? `NOTE: ${hc.host.length} file${hc.host.length === 1 ? '' : 's'} that differ${hc.host.length === 1 ? 's' : ''} from ${hc.base.slice(0, 7)}, the commit these tapes were made of, ${hc.host.length === 1 ? 'is' : 'are'} run by the host, which --replay never runs:\n${hc.host.slice(0, 12).map(([f, why]) => `    ${f} (${why})`).join('\n')}${hc.host.length > 12 ? `\n    and ${hc.host.length - 12} more` : ''}\n  --replay feeds the tape's calls to what the doors' makers make (${TAPE.DOORS.filter((d) => !d.outside).map((d) => d.factory).join(', ')}) and holds nothing else: record this tree and --compare it with ${hc.base.slice(0, 7)} recorded on this machine (node tools/meter-tape.mjs --help, "HOW A LANE IS HELD TO THE TAPE"; --reach names what the host runs of the meters' own files).${hc.held.length ? `\n  Held by this replay: ${hc.held.join(', ')}.` : ''}`
      : hc.held.length ? `note: ${hc.held.length} file${hc.held.length === 1 ? '' : 's'} of the meters' own that the host does not run differ${hc.held.length === 1 ? 's' : ''} from ${hc.base.slice(0, 7)}: ${hc.held.join(', ')}; this replay holds ${hc.held.length === 1 ? 'it' : 'them'}.`
        : hc.unknown ? `note: whether this tree differs from the tapes' commit in a file the host runs cannot be told here (${hc.unknown}): where it may, record it and --compare (node tools/meter-tape.mjs --help, "HOW A LANE IS HELD TO THE TAPE").` : '';
    if (hostNote) console.log(hostNote);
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
    if (hostNote) console.log(hostNote);
    return bad ? 1 : 0;
  } finally { tree.done(); if (other) other.done(); }
}

/**
 * Two recordings set beside each other, cell by cell. Two machines or two browsers are refused before any cell (exit 2):
 * a tape is theirs as well as the page's, and their differences would read as the lane's (--any-machine: all the same).
 */
async function compare() {
  const A = new Map(tapesOf(opt.a)), B = new Map(tapesOf(opt.b)), names = [...new Set([...A.keys(), ...B.keys()])].sort();
  if (!opt.anyMachine) {
    for (const name of names.filter((n) => A.has(n) && B.has(n))) {
      const why = TAPE.apartMachines(TAPE.readHead(A.get(name)), TAPE.readHead(B.get(name)));
      if (!why) continue;
      console.error(`meter-tape --compare refuses: ${name.replace(/\.tape\.gz$/, '')}: ${why}.\n  A tape is the machine's and the browser's as well as the page's: only recordings made on one machine with one browser are set beside each other. Record BASE again where the lane is recorded (node tools/meter-tape.mjs --help, "HOW A LANE IS HELD TO THE TAPE"); --any-machine sets them beside each other all the same, to see how they part, never as a proof.`);
      return 2;
    }
  }
  let bad = 0, noted = 0;
  for (const name of names) {
    const cell = name.replace(/\.tape\.gz$/, '');
    if (!A.has(name) || !B.has(name)) { bad++; console.log(`DIFF ${cell}  in ${A.has(name) ? 'A' : 'B'} only`); continue; }
    const same = Buffer.compare(fs.readFileSync(A.get(name)), fs.readFileSync(B.get(name))) === 0;
    if (same) { console.log(`same ${cell}  byte for byte`); continue; }
    const notes = [];
    const d = TAPE.compareTapes(TAPE.readTape(A.get(name)), TAPE.readTape(B.get(name)), { notes });
    if (!d) {
      if (notes.length) noted++;
      console.log(`same ${cell}  entry for entry${notes.length ? `; note, the tool's books of the browser's Math alone differ (no crossing of the meters' doors): ${notes.map((x) => `the foot's ${x.key}, ${x.what}`).join('; ')}` : ' (the heads differ only in what says where they were made)'}`);
      continue;
    }
    bad++;
    console.log(`DIFF ${cell}  ${Array.isArray(d.at) ? `at ${d.at.join('.')}` : `in the ${d.at}`}${d.entry ? `: ${d.entry}` : ''}: ${d.what}\n       A: ${d.was}\n       B: ${d.is}`);
  }
  console.log(bad ? `${bad} cells DIFFER` : `The same.${noted ? ` (${noted} cell${noted === 1 ? '' : 's'} with a note of the tool's Math books alone)` : ''}`);
  return bad ? 1 : 0;
}

const ITEMS_A_WORKER = 30, QUIET_MS = 180000, WORKER_HEAP_MB = 1536;    // (a process makes every module anew for each replay, and keeps them, 7 MB a replay: so
const REPLAYS_A_WORKER = 50;                      // it ends after 50 replays, and what it had not done goes to the next. It says a line
                                                  // before each replay: one that says nothing for three minutes has hung.
                                                  // Its heap is held to WORKER_HEAP_MB, three times what 50 replays take:
                                                  // a spoiling that runs away with memory ends its own process there, as
                                                  // crashed, and not the whole run at its runner's cap)

/** Each spoiling of the meters' files replayed against the tapes that run its code, in `jobs` processes at once. */
async function spoilAll() {
  const { spoilingsOf, spoiled } = await import('./lib/plan-proof.mjs');
  const tapes = tapesOf(opt.dir), tree = treeFor(opt.src || opt.rev), t0 = Date.now();
  const count = (vs, r) => vs.filter((v) => v.result === r).length;
  try {
    console.log(`meter-tape --spoil: ${opt.files.join(', ')} of ${tree.name}, against ${tapes.length} tapes under ${opt.dir}`);
    const lent = lentNote(tree);
    if (lent) console.log(`  ${lent}`);
    // what the clean replays run, tape by tape (and that they are clean: a tape that is not proves nothing of a spoiling)
    const cov = await TAPE.coverageOf(tapes, tree.src, opt.files);
    if (cov.dirty.length) { for (const [name, f] of cov.dirty.slice(0, 5)) console.log(`DIRTY ${name}: ${f.entry}: ${f.what}`); console.error(`${cov.dirty.length} tapes do not replay clean through ${tree.name}: no spoiling can be judged against them`); return 1; }
    console.log(`  the clean replays: ${tapes.length} of ${tapes.length} without a difference, their coverage taken (${((Date.now() - t0) / 1000).toFixed(0)} s)`);
    const items = [], verdicts = [], texts = {}, before = new Map();
    if (opt.resume) {
      if (!fs.existsSync(opt.resume)) { console.error(`--resume: no such file: ${opt.resume}`); return 2; }
      for (const l of fs.readFileSync(opt.resume, 'utf8').split('\n')) {
        let m = null;
        try { m = JSON.parse(l); } catch { continue; }
        if (m && m.file && m.id && m.result) before.set(`${m.file}\t${m.id}`, m);
      }
    }
    let taken = 0;
    for (const file of opt.files) {
      const text = texts[file] = fs.readFileSync(path.join(tree.src, file), 'utf8');
      const all = spoilingsOf(text).filter((x) => !opt.only.length || opt.only.some((w) => x.id.includes(w)));
      for (const x of all) {
        // (the tapes that run the spoiled text, the one that runs it most first: the likeliest to tell it)
        const runs = tapes.map(([name]) => [name, TAPE.countAt((cov.runs[name] || {})[file], x.from)]).filter(([, c]) => c > 0).sort((a, b) => b[1] - a[1]).map(([name]) => name);
        const v = { file, id: x.id, kind: x.kind, line: x.line, col: x.col, was: x.was, into: x.text, runs: runs.length };
        verdicts.push(v);
        if (!runs.length) { v.result = 'never run'; continue; }
        const was = before.get(`${file}\t${x.id}`);
        if (was) { const { n, file: f, id, ...r } = was; Object.assign(v, r); taken++; continue; }
        items.push({ n: verdicts.length - 1, file, x, tapes: runs.slice(0, opt.most) });   // (its text is made as its batch goes out)
      }
    }
    console.log(`  ${verdicts.length} spoilings; ${count(verdicts, 'never run')} in code no tape runs; ${taken ? `${taken} given in ${opt.resume}; ` : ''}${items.length} to replay, in ${opt.jobs} processes`);
    const given = (n, r) => {
      Object.assign(verdicts[n], r);
      if (opt.out) fs.appendFileSync(`${opt.out}.lines`, `${JSON.stringify({ ...r, n, file: verdicts[n].file, id: verdicts[n].id })}\n`);
    };
    const failed = await runWorkers(items, tree.src, tapes, (it) => spoiled(texts[it.file], it.x), given);
    if (failed) { console.error(`meter-tape --spoil stopped: ${failed}`); return 2; }
    const KINDS = ['number', 'string', 'boolean', 'comparison', 'logic', 'not', 'min-max', 'branch'];
    for (const file of opt.files) {
      const of = verdicts.filter((v) => v.file === file);
      console.log(`\n  ${file}: ${of.length} spoilings: caught ${count(of, 'caught')}, never run ${count(of, 'never run')}, LIVED where run ${count(of, 'lived')}, not valid ${count(of, 'not valid')}, hung ${count(of, 'hung')}, crashed ${count(of, 'crashed')}`);
      for (const k of KINDS) { const ok = of.filter((v) => v.kind === k); if (ok.length) console.log(`    ${k.padEnd(11)} ${String(ok.length).padStart(5)}  caught ${String(count(ok, 'caught')).padStart(5)}  never run ${String(count(ok, 'never run')).padStart(5)}  lived ${String(count(ok, 'lived')).padStart(4)}`); }
    }
    const lived = verdicts.filter((v) => v.result === 'lived');
    if (lived.length) {
      console.log(`\n  LIVED where the tapes run them (${lived.length}): the tapes hold nothing that tells them from the tree`);
      for (const v of lived.slice(0, 400)) console.log(`    ${v.file}:${v.line}:${v.col}  ${v.id}  (run by ${v.runs} tape${v.runs === 1 ? '' : 's'}${v.runs > opt.most ? `, replayed against the ${opt.most} that run it most` : ''})`);
    }
    if (opt.out) fs.writeFileSync(opt.out, `${JSON.stringify({ tree: tree.name, tapes: tapes.length, files: opt.files, took: Math.round((Date.now() - t0) / 1000), verdicts }, null, 1)}\n`);
    console.log(`\nmeter-tape --spoil: ${verdicts.length} spoilings, ${count(verdicts, 'caught')} caught, ${count(verdicts, 'hung')} hung and ${count(verdicts, 'crashed')} crashed (told, as the caught are), ${count(verdicts, 'never run')} in code no tape runs, ${lived.length} lived where run, ${count(verdicts, 'not valid')} not valid (the spoiling's text, not the tape), in ${Math.round((Date.now() - t0) / 1000)} s`);
    return 0;
  } finally { tree.done(); }
}

/**
 * The items, a batch a process. A process that says nothing for QUIET_MS has HUNG on the spoiling it was replaying; one
 * that ends inside a replay (the spoiled meters ran its memory out, or threw where no replay catches) has CRASHED on it:
 * both are told from the tree, and counted with the caught. What a process had not begun goes to the next; a process
 * that ends before its first replay, three times running, stops the run (the machine's fault, not a spoiling's).
 */
async function runWorkers(items, src, tapes, textOf, done) {
  const files = Object.fromEntries(tapes), queue = [], t0 = Date.now();
  for (let i = 0; i < items.length; i += ITEMS_A_WORKER) queue.push(items.slice(i, i + ITEMS_A_WORKER));
  let finished = 0, stillborn = 0, failed = '';
  const said = (n, v) => {
    done(n, v); finished++;
    if (process.stderr.isTTY) process.stderr.write(`\r  ${finished} of ${items.length}`);
    else if (finished % 250 === 0) console.log(`  ${finished} of ${items.length} replayed, ${Math.round((Date.now() - t0) / 1000)} s`);
  };
  const one = (batch) => new Promise((resolve) => {
    const dir = TAPE.tmpDir('job'), job = path.join(dir, 'job.json');      // (the process's copy of the tree goes in here too)
    fs.writeFileSync(job, JSON.stringify({ src, tapes: files, items: batch.map((it) => ({ n: it.n, file: it.file, text: textOf(it), tapes: it.tapes })) }));
    const child = spawn(process.execPath, [`--max-old-space-size=${WORKER_HEAP_MB}`, fileURLToPath(import.meta.url), '--spoil-worker', job], { stdio: ['ignore', 'pipe', 'pipe'] });
    const left = new Map(batch.map((it) => [it.n, it]));
    let buf = '', errTail = '', at = null, timer = null, began = false, hung = false;
    const lastWord = () => { const ls = errTail.trim().split('\n').map((l) => l.trim()).filter(Boolean); return (ls.filter((l) => /error|out of memory/i.test(l)).pop() || ls.pop() || '').slice(0, 200); };
    const quiet = () => { clearTimeout(timer); timer = setTimeout(() => { hung = true; child.kill('SIGKILL'); }, QUIET_MS); };
    quiet();
    child.stdout.on('data', (d) => {
      buf += d;
      for (let k = buf.indexOf('\n'); k >= 0; k = buf.indexOf('\n')) {
        const line = buf.slice(0, k); buf = buf.slice(k + 1);
        let m = null;
        try { m = JSON.parse(line); } catch { continue; }                       // (a line the spoiled meters printed)
        if (!m || typeof m !== 'object' || !Number.isInteger(m.start ?? m.n)) continue;
        if (m.start !== undefined) { at = m.start; began = true; quiet(); continue; }
        if (!left.has(m.n)) continue;
        left.delete(m.n); at = null;
        const { n, ...r } = m;
        said(n, r);
      }
    });
    child.stderr.on('data', (d) => { errTail = (errTail + d).slice(-4000); });
    child.on('close', (code, signal) => {
      clearTimeout(timer);
      fs.rmSync(dir, { recursive: true, force: true });
      if (at !== null && left.has(at)) {
        const last = lastWord();
        said(at, hung ? { result: 'hung', what: `nothing said for ${QUIET_MS / 1000} s in a replay` } : { result: 'crashed', what: `its process ended in a replay (${signal || `exit ${code}`})${last ? `: ${last}` : ''}` });
        left.delete(at);
      }
      stillborn = began ? 0 : stillborn + 1;
      if (stillborn >= 3 && !failed) { failed = `three processes running ended before their first replay (the last: ${signal || `exit ${code}`}${lastWord() ? `: ${lastWord()}` : ''})`; queue.length = 0; }
      if (left.size && !failed) queue.unshift([...left.values()]);
      resolve();
    });
  });
  await Promise.all(Array.from({ length: Math.max(1, opt.jobs) }, async () => { for (let b = queue.shift(); b; b = queue.shift()) await one(b); }));
  if (process.stderr.isTTY) process.stderr.write('\r');
  return failed;
}

/** A process of --spoil: its batch's spoilings, each written into a copy of the tree and replayed. A line each. */
async function spoilWorker() {
  const job = JSON.parse(fs.readFileSync(opt.job, 'utf8')), dir = path.join(path.dirname(opt.job), 'tree'), src = path.join(dir, 'src');
  fs.cpSync(job.src, src, { recursive: true });
  // (and the files outside src/ that its page imports, as the tree holds them: a spoiling's meters load as the clean
  //  replays' did, and never "caught" for a module the copy lacks)
  TAPE.carryOutside(path.dirname(job.src), dir);
  const cache = new Map(), tapeOf = (name) => {
    if (!cache.has(name)) { if (cache.size >= 12) cache.delete(cache.keys().next().value); cache.set(name, TAPE.readTape(job.tapes[name])); }
    return cache.get(name);
  };
  const texts = new Map();
  let replays = 0;
  try {
    for (const it of job.items) {
      process.stdout.write(`${JSON.stringify({ start: it.n })}\n`);
      const file = path.join(src, it.file);
      if (!texts.has(it.file)) texts.set(it.file, fs.readFileSync(file, 'utf8'));
      fs.writeFileSync(file, it.text);
      let out = { n: it.n, result: 'lived', replayed: 0 };
      try {
        for (const name of it.tapes) {
          out.replayed++;
          if (out.replayed > 1) process.stdout.write(`${JSON.stringify({ start: it.n })}\n`);
          const r = await TAPE.replay(tapeOf(name), src);
          if (r.first) { out = { n: it.n, result: 'caught', replayed: out.replayed, tape: name, at: r.first.at, entry: r.first.entry, what: r.first.what }; break; }
        }
      } catch (e) {
        const why = String((e && e.message) || e).split('\n')[0].slice(0, 200);
        out = { n: it.n, result: e instanceof SyntaxError || /SyntaxError/.test(String(e && e.name)) ? 'not valid' : 'caught', replayed: out.replayed, what: `the meters do not load: ${why}` };
      }
      fs.writeFileSync(file, texts.get(it.file));
      process.stdout.write(`${JSON.stringify(out)}\n`);
      replays += out.replayed || 0;
      if (replays >= REPLAYS_A_WORKER) break;
    }
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
  return 0;
}

const run = { record, list, replay: replayAll, compare, spoil: spoilAll, worker: spoilWorker, reach: reachOf }[opt.mode];
const code = await run().catch((e) => { console.error(String((e && e.stack) || e)); return 2; });
process.exitCode = code;
process.stdout.write('', () => process.exit(code));

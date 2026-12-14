// The page's tape (tools/page-tape.mjs, tools/lib/page-tape.mjs) held to its own proof: the spec's lane T1
// (docs/reports/refactor/design/spec-state.md): "a tree taped twice is one tape. Three spoiled copies (two reads
// swapped; a || short cut lost; a clock read moved) are each named at their first line. Done when it runs --against
// any commit." The lanes after it (F, G, read-loop, B, S) are held to the tape, so a tape that cannot see a fault, or
// sees one that is not there, misleads every one of them: each check here is seen to fail on a spoiled copy.
//
// The copies are of this tree's src/ and package.json, in a folder of the system's own under os.tmpdir(), removed
// after. Nothing here asks git for more than a commit's tree, and nothing compares the working tree with HEAD (a lane
// runs this with its change not yet committed).

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync, execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { RUNS, FSTATE_FIELDS, recordTree, firstDifference, countKinds, bagLiteralOf, pageRecordOf, closingBracket, createShow, linesRun, notRun, ranInOne } from '../tools/lib/page-tape.mjs';

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const TOOL = path.join(REPO, 'tools', 'page-tape.mjs');

/** A copy of this tree (src/ and package.json) with each edit [file, from, to] made where `from` stands once. */
function treeWith(edits = []) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'page-tape-test-'));
  fs.cpSync(path.join(REPO, 'src'), path.join(dir, 'src'), { recursive: true });
  fs.copyFileSync(path.join(REPO, 'package.json'), path.join(dir, 'package.json'));
  for (const [file, from, to] of edits) {
    const f = path.join(dir, 'src', file);
    const s = fs.existsSync(f) ? fs.readFileSync(f, 'utf8') : '';
    if (from === null) { fs.writeFileSync(f, to); continue; }
    const n = s.split(from).length - 1;
    assert.equal(n, 1, `${file}: the text to change stands ${n} times, not once: ${from.slice(0, 80)}`);
    fs.writeFileSync(f, s.replace(from, () => to));
  }
  return dir;
}
const gone = (dir) => fs.rmSync(dir, { recursive: true, force: true });
const tool = (args) => spawnSync(process.execPath, [TOOL, ...args], { cwd: REPO, encoding: 'utf8', maxBuffer: 1 << 28 });
const frameOf = (lines, i) => { for (let j = i; j >= 0; j--) if (lines[j].startsWith('── frame ')) return lines[j]; return ''; };

async function tapeOf(root, runs) {
  const res = await recordTree(root, { runs });
  for (const r of res) assert.ok(!r.error, `run ${r.id} could not be taped: ${r.error}`);
  return res;
}

// The 21 fields of the loop's fstate, as the meters read them (src/page-loop.js, `const fstate = {…}`): written here,
// not taken from the tool, so that a tool that leaves one off its fstate line fails.
const FSTATE_21 = ['animating', 'consumedInputSeq', 'didMove', 'drewNonFluid2', 'drewPattern2', 'drewSurface3', 'fastCollar',
  'fluidRunning', 'fluidShutNow', 'hadPhase', 'hadSlide', 'hasConsumedInputSeq', 'inLodStill', 'keepMoving', 'motion', 'moved0',
  'notifiedSurface3', 'preScene', 'restSnap', 'zoomChanged', 'zoomLogDelta'];

/** The top-level keys of a `{k:v,…}` text (values may hold brackets and strings). */
function topKeys(text) {
  const keys = [];
  let depth = 0, at = 1, inStr = false;
  for (let i = 1; i < text.length - 1; i++) {
    const c = text[i];
    if (inStr) { if (c === '\\') i++; else if (c === '"') inStr = false; continue; }
    if (c === '"') inStr = true;
    else if (c === '{' || c === '[' || c === '(') depth++;
    else if (c === '}' || c === ']' || c === ')') depth--;
    else if (c === ',' && depth === 0) { keys.push(text.slice(at, i).split(':')[0]); at = i + 1; }
  }
  if (text.length > 2) keys.push(text.slice(at, text.length - 1).split(':')[0]);
  return keys;
}

// The spoilings of the spec, and one more of the bag, each as an edit of one place in src/.
const SPOILINGS = {
  'two reads swapped': [['page-loop.js',
    'const dirty2 = getDirty2(), dirty3 = getDirty3();',
    'const dirty3 = getDirty3(), dirty2 = getDirty2();']],
  'a || short cut lost': [['page-loop.js',
    'const patAnim = getPhases().length > 0 || !!getGlide() || !!playCtrl.getPlay() || disc.moving() || disc.holding() || !!getPendingSlide() || fluidRunning;',
    'const patAnim = [getPhases().length > 0, !!getGlide(), !!playCtrl.getPlay(), disc.moving(), disc.holding(), !!getPendingSlide(), fluidRunning].some(Boolean);']],
  'a clock read moved': [
    ['page-loop.js', '    const scrollLayout = usesScrollLayout(print.kind), fluidyPrint = fluidy();\n', '    const t0 = performance.now();\n    const scrollLayout = usesScrollLayout(print.kind), fluidyPrint = fluidy();\n'],
    ['page-loop.js', 'const encKey = encode(m), t0 = performance.now();', 'const encKey = encode(m);'],
  ],
  'a key of the bag wired to another field': [['page.js',
    'getPendingSlide: () => pendingSlide, getGlide: () => glide,',
    'getPendingSlide: () => pendingSlide, getGlide: () => pendingSlide,']],
  // (outside a frame: the governor's rest timer, 680 ms after the last frame that moved, which read-loop edits. It goes
  //  off with Play on and no step in `globe` and `fluid`, where the short cut leaves the pane unasked)
  'a || short cut lost in a timer (the governor\'s rest)': [['page-loop.js',
    'if (!getModel() || getPhases().length > 0 || !!getGlide() || !!playCtrl.getPlay() || disc.moving() || disc.holding()) return;',
    'if ([!getModel(), getPhases().length > 0, !!getGlide(), !!playCtrl.getPlay(), disc.moving(), disc.holding()].some(Boolean)) return;']],
};
/** The run each spoiling is taped in (`plane` where none is named). */
const RUN_OF = { 'a || short cut lost in a timer (the governor\'s rest)': 'globe' };

test('the bag createPageLoop is handed is found in page.js, past strings, templates, comments and regular expressions', () => {
  const page = fs.readFileSync(path.join(REPO, 'src', 'page.js'), 'utf8');
  const bag = bagLiteralOf(page);
  assert.ok(bag && bag.startsWith('{') && bag.endsWith('}'), 'an object literal');
  for (const key of ['getModel: () => m', 'setDirty2: (v) => { dirty2 = v; }', 'clearProbe: () => { probe = null; }', 'getSphereChart: () => activeSphereChart()', 'flushSlide']) {
    assert.ok(bag.includes(key), `the bag holds ${key}`);
  }
  // a scanner that counts brackets in a string, a template, a comment or a regular expression closes too soon
  const src = 'f({ a: "}", b: `${ {x: 1}.x }}`, /* } */ c: /[}]\\}/g, // }\n d: (x) => x / 2 })';
  assert.equal(closingBracket(src, 2), src.length - 2);
  assert.equal(bagLiteralOf('import { createPageLoop } from "./x.js";\nfunction createPageLoop(d) {}\n'), null);
  // and the record page.js makes (lane F's façade, lane S's store), past comments and members of other objects
  assert.equal(pageRecordOf(page), null, 'page.js makes no record yet');
  assert.deepEqual(pageRecordOf('// page = createPageState({ x })\n * page = createPageState(1)\nx.page = createPageState(2);\nconst page = createPageState({ get g() { return g; }, set g(v) { g = v; } });\n'),
    { name: 'page', args: '{ get g() { return g; }, set g(v) { g = v; } }' });
  assert.deepEqual(pageRecordOf('let rec;\nrec = createPageState();\n'), { name: 'rec', args: '' });
});

test('values: exact numbers (-0 kept), objects by identity, a nested long value by its digest', () => {
  const { show, peek } = createShow();
  const o = { b: 0.1 + 0.2, a: -0, s: 'x' };
  assert.equal(show(o), '@1{a:-0,b:0.30000000000000004,s:"x"}');
  assert.equal(peek(o), '@1');
  assert.equal(show([o, o]), '@2[@1,@1]');
  const big = { list: Array.from({ length: 200 }, (_, i) => i) };
  assert.match(show({ big }), /^@\d+\{big:@\d+\{list:@\d+‹\d+ #[0-9a-f]{12}›\}\}$/);
  assert.notEqual(createShow().show({ big: { list: [1, 2, 3, 4] } }), createShow().show({ big: { list: [1, 2, 3, 5] } }));
});

test('a tree taped twice is one tape, byte for byte, in every run; and every kind of line is on it', async () => {
  const first = await tapeOf(REPO, RUNS.map((r) => r.id));
  const second = await tapeOf(REPO, RUNS.map((r) => r.id));
  assert.equal(first.length, RUNS.length);
  const total = { reads: 0, writes: 0, parts: 0, page: 0, clock: 0, draws: 0, timers: 0, frames: 0, threw: 0 };
  for (let i = 0; i < first.length; i++) {
    assert.equal(first[i].id, second[i].id);
    assert.equal(firstDifference(first[i].lines, second[i].lines), -1, `run ${first[i].id}: the second tape differs`);
    assert.equal(first[i].lines.join('\n'), second[i].lines.join('\n'));
    assert.deepEqual(first[i].meta.unknown, [], `run ${first[i].id}: names page.js's scope did not know`);
    const k = countKinds(first[i].lines);
    for (const key of Object.keys(total)) total[key] += k[key];
    assert.ok(k.frames >= 40, `run ${first[i].id}: ${k.frames} frames`);
  }
  assert.equal(total.threw, 0, 'no run threw');
  for (const key of ['reads', 'writes', 'parts', 'page', 'clock', 'draws', 'timers', 'frames']) assert.ok(total[key] > 100, `${key}: ${total[key]}`);
  // the spec's list, each on the tape: reads and writes by field, through a key; questions to the parts; the clock;
  // draws with their arguments; timers; and the loop's own steps
  const all = first.flatMap((r) => r.lines);
  const has = (re, what) => assert.ok(all.some((l) => re.test(l)), what);
  has(/^get glide → /, 'a read through a key');
  has(/^get \w+ → @\d+[A-Za-z]*[{[]/, 'a value read: an object with its content, the first time');
  has(/^paneBridge\.on → (true|false)$/, 'a value read off a part');
  has(/^set dirty2 ← false$/, 'a write through a key');
  has(/^set probe ← null$/, 'a write through a key that takes no value (clearProbe)');
  has(/^page\.activeSphereChart\(\) → /, 'a key that asks a function of the page (getSphereChart)');
  has(/^disc\.moving\(\) → (true|false)$/, 'a question to the pane');
  has(/^disc\.draw\(@\d+\{.*motion:/, 'a draw with its arguments');
  has(/^disc\.reprojectGL\(/, 'the last picture moved');
  has(/^stage\.setPose\(/, 'the surface posed');
  has(/^fluid\.stepAndRender\(/, 'the fluid stepped');
  has(/^page\.panePush\(/, 'the pane pushed');
  has(/^clock → \d/, 'a clock read');
  has(/^timer #\d+ in 680$/, 'the governor\'s rest timer');
  has(/^── timer #\d+ at /, 'a timer going off');
  has(/^loop\.later\("tiler\.epochSync"/, 'work put after the frame');
  has(/^── after the frame$/, 'the frame-end task');
  has(/^geoWorker\.submit\(/, 'the geometry worker asked');
  has(/^── the geometry worker answers$/, 'the geometry worker answering');
  has(/^gate → \{keepGoing:(true|false),pace:@\d+,resetCadence:(true|false),run:true\}$/, 'the gate of a frame that runs');
  has(/^gate → \{keepGoing:(true|false),resetCadence:(true|false),run:false\}$/, 'the gate of a frame that does not');
  has(/^end → \{cause:"",flags:@\d+,keepGoing:(true|false),knobs:@\d+,lateKind:"",skip:false\}$/, 'the frame\'s end');
  has(/^stage input\.step$/, 'a stage');
  has(/^fstate \{animating:/, 'the frame\'s state');
  has(/^set now3 ← /, 'a layout\'s phase');
  has(/^times\.paint ← \d/, 'the frame\'s times');
  has(/^── timer #\d+ at [\d.]+$/, 'the governor\'s rest timer going off');
  // fstate's line holds the 21 fields the meters read, each by name, every time (lane G's proof rests on them)
  assert.deepEqual([...FSTATE_FIELDS].sort(), FSTATE_21, 'the tool\'s list of fstate\'s fields');
  const fstateLines = all.filter((l) => l.startsWith('fstate {'));
  assert.ok(fstateLines.length > 1000, `${fstateLines.length} fstate lines`);
  for (const l of fstateLines) assert.deepEqual(topKeys(l.slice('fstate '.length)), FSTATE_21, l.slice(0, 200));
  // the governor's rest timer goes off with Play on, where its short cut leaves the pane unasked
  const timerQuestions = (run) => {
    const out = [];
    const ls = first.find((r) => r.id === run).lines;
    for (let i = 0; i < ls.length; i++) if (/^── timer #\d+ at /.test(ls[i]) && /^get m → @\d+$/.test(ls[i + 1] || '')) out.push(ls.slice(i + 1, i + 7).join(' | '));
    return out;
  };
  assert.ok(timerQuestions('globe').some((q) => /play\.getPlay\(\) → @\d+\{kind:"go"\} \| (?!disc\.)/.test(q)), 'the rest timer goes off with Play on');
});

for (const [name, edits] of Object.entries(SPOILINGS)) {
  test(`a spoiled copy is named at its first line: ${name}`, async () => {
    const run = RUN_OF[name] || 'plane';
    const clean = (await tapeOf(REPO, [run]))[0];
    const dir = treeWith(edits);
    try {
      const spoiled = (await tapeOf(dir, [run]))[0];
      const i = firstDifference(clean.lines, spoiled.lines);
      assert.ok(i >= 0, 'the tapes differ');
      const a = clean.lines[i], b = spoiled.lines[i];
      if (RUN_OF[name]) {
        // the timer's questions, asked alike up to Play; then the short cut's: the pane asked where it was not
        assert.match(clean.lines[i - 1], /^play\.getPlay\(\) → @\d+\{kind:"go"\}$/);
        assert.equal(spoiled.lines[i - 1], clean.lines[i - 1]);
        assert.match(b, /^disc\.moving\(\) → (true|false)$/);
        assert.doesNotMatch(a, /^disc\./);
        assert.match(spoiled.places[i], /^src\/page-loop\.js:\d+$/);
        return;
      }
      if (name === 'two reads swapped') {
        assert.match(a, /^get dirty2 → /); assert.match(b, /^get dirty3 → /);
        assert.equal(frameOf(clean.lines, i), '── frame 0 at 1016.6666666666666');
      } else if (name === 'a || short cut lost') {
        // (in the drag's first frame the pane is moving: the short cut never asked whether it is held)
        assert.match(b, /^disc\.holding\(\) → true$/); assert.match(a, /^page\.fluidy\(\) → /);
        assert.match(frameOf(clean.lines, i), /^── frame 1 at /);
      } else if (name === 'a clock read moved') {
        assert.match(a, /^page\.fluidy\(\) → /); assert.match(b, /^clock → \d/);
      } else {
        assert.match(a, /^get glide → /); assert.match(b, /^get pendingSlide → /);
      }
      // and where in src/ each side wrote the line
      assert.match(clean.places[i], /^src\/page-loop\.js:\d+$/);
      assert.match(spoiled.places[i], /^src\/page-loop\.js:\d+$/);
    } finally { gone(dir); }
  });
}

test('what changes nothing is one tape: the gate\'s plan kept in a record of the loop\'s and reused, not made anew', async () => {
  // (loop.js reads the plan's members and keeps nothing: a lane that keeps it to make no allocation a frame, as the
  //  frame state's lane may, changes nothing, and the tape must not say it does)
  const dir = treeWith([
    ['page-loop.js', '  loop.configure({\n    beforeFrame(t) {', '  const RUN_PLAN = {};\n  loop.configure({\n    beforeFrame(t) {'],
    ['page-loop.js', 'return { run: true, pace: p, keepGoing: false, resetCadence: true };', 'return Object.assign(RUN_PLAN, { run: true, pace: p, keepGoing: false, resetCadence: true });'],
  ]);
  try {
    const runs = ['plane', 'surface', 'jets'];
    const clean = await tapeOf(REPO, runs), kept = await tapeOf(dir, runs);
    for (let j = 0; j < runs.length; j++) assert.equal(firstDifference(clean[j].lines, kept[j].lines), -1, `run ${runs[j]}`);
  } finally { gone(dir); }
});

// The record as lane F makes it (spec-state, section 1 and section 3, F step 2) and as lane S leaves it: a page-state.js
// with its PAGE rows and createPageState(src?) (with src each field is src's accessor, a row without one throws; else
// its init), page.js making `page` by a façade of accessors over its `let`s or by the store, the bag handing it, and the
// loop's getGlide() and setDirty2(v) moved onto it as read-loop moves them.
const PAGE_STATE = (rows) => `export const PAGE = Object.freeze({
${rows.map(([f, rec]) => `  ${f}: Object.freeze({ rec: '${rec}', from: 'src/page.js', init: null }),`).join('\n')}
});
export function createPageState(src) {
  const recs = {};
  for (const [f, row] of Object.entries(PAGE)) {
    const r = recs[row.rec] || (recs[row.rec] = {});
    if (src) {
      const d = Object.getOwnPropertyDescriptor(src, f);
      if (!d || !d.get || !d.set) throw new Error('createPageState: no accessor for ' + f);
      Object.defineProperty(r, f, { get: () => src[f], set: (v) => { src[f] = v; }, enumerable: true });
    } else r[f] = row.init;
  }
  for (const r of Object.values(recs)) Object.seal(r);
  return Object.freeze(recs);
}
`;
const ROWS = [['glide', 'hand'], ['pendingSlide', 'hand'], ['dirty2', 'pane'], ['dirty3', 'pane']];
/**
 * A copy whose page.js makes `page` (`facade`: by accessors, each over the `let` of its name unless `wire` names
 * another, `'get glide'` or `'set dirty2'`; `store`: createPageState() with no façade; `none`: page.js makes none) and
 * hands it to the loop, whose getGlide() reads page.hand.glide and setDirty2(v) writes page.pane.dirty2; then each of
 * `after` (an edit of page-loop.js made where its text stands once). `rows`: page-state.js's PAGE rows; `skip`: rows
 * the façade has no accessor for.
 */
function recordCopy({ make = 'facade', wire = {}, rows = ROWS, skip = [], after = [] } = {}) {
  const acc = rows.filter(([f]) => !skip.includes(f)).map(([f]) => `get ${f}() { return ${wire['get ' + f] || f}; }, set ${f}(v) { ${wire['set ' + f] || f} = v; }`).join(', ');
  const decl = make === 'facade' ? `const page = createPageState({ ${acc} });\n` : make === 'store' ? 'const page = createPageState();\n' : '';
  const dir = treeWith([
    ...(make === 'none' ? [] : [['page.js', "import { createPageLoop } from './page-loop.js';", "import { createPageLoop } from './page-loop.js';\nimport { createPageState } from './page-state.js';"]]),
    ['page.js', 'pageLoop = createPageLoop({\n  stage2,', `${decl}pageLoop = createPageLoop({\n  page, stage2,`],
    ['page-state.js', null, PAGE_STATE(rows)],
    ['page-loop.js', '  const {\n    stage2,', '  const {\n    page,\n    stage2,'],
  ]);
  const f = path.join(dir, 'src', 'page-loop.js');
  let s = fs.readFileSync(f, 'utf8');
  for (const [from, to] of [['getGlide()', 'page.hand.glide'], ['setDirty2(false)', '(page.pane.dirty2 = false)'], ['setDirty2(true)', '(page.pane.dirty2 = true)']]) {
    assert.ok(s.includes(from), `page-loop.js calls ${from}`);
    s = s.split(from).join(to);
  }
  for (const [from, to] of after) {
    assert.equal(s.split(from).length - 1, 1, `page-loop.js: the text to change stands once: ${from}`);
    s = s.replace(from, () => to);
  }
  fs.writeFileSync(f, s);
  return dir;
}
// (the loop's write of dirty2 where the pattern is drawn at rest; and its first read of glide, in the gate)
const WRITE_AT_REST = ["    } else if ((getDirty2() || fstate.restSnap) && shown2()) {\n      (page.pane.dirty2 = false);", "    } else if ((getDirty2() || fstate.restSnap) && shown2()) {\n      (page.pane.dirty3 = false);"];
const GATE_READ = ['const patAnim = getPhases().length > 0 || !!page.hand.glide ||', 'const patAnim = getPhases().length > 0 || !!page.hand.pendingSlide ||'];

test('the record as page.js makes it: a façade rightly wired is one tape in every run, reads and writes through it alike', async () => {
  const runs = RUNS.map((r) => r.id);
  const clean = await tapeOf(REPO, runs);
  const dir = recordCopy();
  try {
    const got = await tapeOf(dir, runs);
    for (let j = 0; j < runs.length; j++) assert.equal(firstDifference(clean[j].lines, got[j].lines), -1, `run ${runs[j]} differs`);
    // (and the record's reads and writes were on the tape, made through page-state.js's accessors)
    const k = got.findIndex((r) => r.id === 'plane');
    const i = got[k].lines.indexOf('set dirty2 ← false');
    assert.ok(i >= 0);
    assert.match(got[k].places[i], /^src\/page-state\.js:\d+ ← src\/page-loop\.js:\d+$/);
  } finally { gone(dir); }
});

test('the record as page.js makes it: a field read or written through another key, a field its record lacks, the store, and a record page.js does not make', async () => {
  const clean = (await tapeOf(REPO, ['plane']))[0];
  /** The first difference of a copy's `plane` against the clean tree's: [the clean line, the copy's line, its place]. */
  const firstOf = async (dir) => {
    try {
      const got = (await tapeOf(dir, ['plane']))[0];
      const i = firstDifference(clean.lines, got.lines);
      assert.ok(i >= 0, 'the tapes differ');
      return [clean.lines[i], got.lines[i], got.places[i], got.meta.unknown];
    } finally { gone(dir); }
  };
  // the façade's getter of glide wired to the pendingSlide `let`: named at its first read (M1 of the review)
  let [a, b, at] = await firstOf(recordCopy({ wire: { 'get glide': 'pendingSlide' } }));
  assert.match(a, /^get glide → /); assert.match(b, /^get pendingSlide → /);
  assert.match(at, /^src\/page-state\.js:\d+ ← src\/page-loop\.js:\d+$/);
  // the façade's setter of dirty2 wired to dirty3: named at its first write
  [a, b] = await firstOf(recordCopy({ wire: { 'set dirty2': 'dirty3' } }));
  assert.equal(a, 'set dirty2 ← false'); assert.equal(b, 'set dirty3 ← false');
  // the loop writes another field through the record, or reads one
  [a, b] = await firstOf(recordCopy({ after: [WRITE_AT_REST] }));
  assert.equal(a, 'set dirty2 ← false'); assert.equal(b, 'set dirty3 ← false');
  [a, b] = await firstOf(recordCopy({ after: [GATE_READ] }));
  assert.match(a, /^get glide → /); assert.match(b, /^get pendingSlide → /);
  // a field read through a record its PAGE row does not name (spec-state, section 6, risk 2): the loop throws in the
  // gate, loop.js reports it, and the tape says so where the read stood
  [a, b] = await firstOf(recordCopy({ after: [[GATE_READ[0], GATE_READ[0].replace('page.hand.glide', 'page.view.glide')]] }));
  assert.match(a, /^get glide → /);
  assert.match(b, /^✗ (threw|reported) Cannot read properties of undefined \(reading 'glide'\)$/);
  // a façade with no accessor for a row of PAGE: the tree's createPageState throws as page.js makes the record, and the
  // run ends there, a tape like any other (not one that could not be made)
  [a, b] = await firstOf(recordCopy({ rows: [...ROWS, ['phaseAt', 'figure']], skip: ['phaseAt'] }));
  assert.match(a, /^perf\.registerStage\(/);
  assert.equal(b, '✗ threw createPageState: no accessor for phaseAt');
  // the store (lane S on): reads and writes through the record are the same lines; one write to another field is named
  const runs = ['plane', 'fluid', 'surface'];
  const cleanS = await tapeOf(REPO, runs);
  let dir = recordCopy({ make: 'store' });
  try {
    const got = await tapeOf(dir, runs);
    for (let j = 0; j < runs.length; j++) assert.equal(firstDifference(cleanS[j].lines, got[j].lines), -1, `the store: run ${runs[j]} differs`);
  } finally { gone(dir); }
  [a, b] = await firstOf(recordCopy({ make: 'store', after: [WRITE_AT_REST] }));
  assert.equal(a, 'set dirty2 ← false'); assert.equal(b, 'set dirty3 ← false');
  // the store with glide's row in another record: the loop's read of page.hand.glide finds nothing, and says nothing
  [a, b] = await firstOf(recordCopy({ make: 'store', rows: [['glide', 'view'], ...ROWS.slice(1)] }));
  assert.match(a, /^get glide → /); assert.doesNotMatch(b, /^get glide/);
  // the bag hands a `page` that page.js does not make: no record is made up for it (in the page it is no name at all)
  let unknown;
  [a, b, at, unknown] = await firstOf(recordCopy({ make: 'none' }));
  assert.equal(b, 'get page → undefined');
  assert.deepEqual(unknown, ['page']);
});

test('the command: --record and --compare name a spoiled copy\'s first line (exit 1), --twice and --against a commit (exit 0)', () => {
  const clean = treeWith(), spoiled = treeWith(SPOILINGS['two reads swapped']);
  const recs = fs.mkdtempSync(path.join(os.tmpdir(), 'page-tape-test-records-'));
  try {
    let r = tool(['--record', path.join(recs, 'a'), '--root', clean, '--runs', 'plane,sphere']);
    assert.equal(r.status, 0, r.stderr);
    r = tool(['--record', path.join(recs, 'b'), '--root', spoiled, '--runs', 'plane,sphere']);
    assert.equal(r.status, 0, r.stderr);
    r = tool(['--compare', path.join(recs, 'a'), path.join(recs, 'b')]);
    assert.equal(r.status, 1, r.stdout + r.stderr);
    assert.match(r.stdout, /plane: DIFFER at line \d+/);
    assert.match(r.stdout, /- \d+ {2}get dirty2 → true {4}«src\/page-loop\.js:\d+»/);
    assert.match(r.stdout, /\+ \d+ {2}get dirty3 → \w+ {4}«src\/page-loop\.js:\d+»/);
    r = tool(['--compare', path.join(recs, 'a'), path.join(recs, 'a')]);
    assert.equal(r.status, 0, r.stdout);
    // a tree whose loop throws as it is made is a tape that ends there, compared as any other (exit 1, not 2)
    const broken = treeWith([['page-loop.js', 'const camAcc = createCameraAccumulator();', 'const camAcc = createCameraAccumulatorX();']]);
    try {
      r = tool(['--record', path.join(recs, 'c'), '--root', broken, '--runs', 'plane,sphere']);
      assert.equal(r.status, 0, r.stderr);
      r = tool(['--compare', path.join(recs, 'a'), path.join(recs, 'c')]);
      assert.equal(r.status, 1, r.stdout + r.stderr);
      assert.match(r.stdout, /\+ \d+ {2}✗ threw createCameraAccumulatorX is not defined/);
      // (and says, in every mode, that a tape stops at an error: two that stop alike are one tape)
      r = tool(['--compare', path.join(recs, 'c'), path.join(recs, 'c'), '--quiet']);
      assert.equal(r.status, 0, r.stdout + r.stderr);
      assert.match(r.stdout, /: 1 line ✗ \(an error left the loop, or loop\.js reported one\); the first: ✗ threw createCameraAccumulatorX is not defined/);
    } finally { gone(broken); }
    // a name the bag reads that page.js's scope has no field for is said beside the verdict, in every mode
    const unnamed = treeWith([['page.js', 'pageLoop = createPageLoop({\n  stage2,', 'pageLoop = createPageLoop({\n  page, stage2,']]);
    try {
      r = tool(['--record', path.join(recs, 'd'), '--root', unnamed, '--runs', 'plane']);
      assert.equal(r.status, 0, r.stderr);
      r = tool(['--compare', path.join(recs, 'd'), path.join(recs, 'd'), '--quiet']);
      assert.equal(r.status, 0, r.stdout + r.stderr);
      assert.match(r.stdout, /names page\.js's scope had no field for, read as undefined: page$/m);
    } finally { gone(unnamed); }
    // two long lines that part past what is shown of them (a draw's arguments): the two around where they part
    const tent = treeWith([['page-loop.js', 'motion: drawPlan.keepTent ? { ...motion, keepTent: true } : motion,', 'motion,']]);
    try {
      r = tool(['--record', path.join(recs, 'e'), '--root', clean, '--runs', 'clocks']);
      assert.equal(r.status, 0, r.stderr);
      r = tool(['--record', path.join(recs, 'f'), '--root', tent, '--runs', 'clocks']);
      assert.equal(r.status, 0, r.stderr);
      r = tool(['--compare', path.join(recs, 'e'), path.join(recs, 'f')]);
      assert.equal(r.status, 1, r.stdout + r.stderr);
      assert.match(r.stdout, /- \d+ {2}disc\.draw\(.{380,} … \(\d+ characters\)/);
      assert.match(r.stdout, /the two part at character \d+; around it:\n {4}- …[^\n]*keepTent:true[^\n]*\n {4}\+ …(?:(?!keepTent)[^\n])*\n/);
    } finally { gone(tent); }
    r = tool(['--twice', '--root', clean, '--runs', 'plane']);
    assert.equal(r.status, 0, r.stdout + r.stderr);
    assert.match(r.stdout, /one tape: 1 runs/);
    // a commit's tree by git archive, twice: one tape (HEAD's against HEAD's; never HEAD against the working tree)
    r = tool(['--against', 'HEAD', '--head', 'HEAD', '--runs', 'plane']);
    assert.equal(r.status, 0, r.stdout + r.stderr);
    r = tool(['--list']);
    assert.equal(r.status, 0);
    assert.equal(r.stdout.trim().split('\n').length, RUNS.length);
    r = tool(['--against']);
    assert.equal(r.status, 2);
    r = tool(['--frobnicate']);
    assert.equal(r.status, 2);
  } finally { gone(clean); gone(spoiled); gone(recs); }
});

test('older commits: 5aa81b8 and 089ab9f differ where loop.js stopped handing the stages four fields (c7879f6)', (t) => {
  const have = (c) => { try { execFileSync('git', ['-C', REPO, 'cat-file', '-e', c + '^{commit}'], { stdio: 'ignore' }); return true; } catch { return false; } };
  if (!have('5aa81b8') || !have('089ab9f')) { t.skip('the commits are not in this clone'); return; }
  const r = tool(['--against', '5aa81b8', '--head', '089ab9f', '--runs', 'plane']);
  assert.equal(r.status, 1, r.stdout + r.stderr);
  assert.match(r.stdout, /- \d+ {2}fidelity\.afterFrameFidelity\(@\d+\{dtMs:[^}]*frame:0,handoverMs:NaN,keepGoing:false,meta:null,pace:@\d+,plan:@\d+\{keepGoing:false,pace:@\d+,resetCadence:true,run:true\},reason:"",t:1016\.6666666666666\}/);
  assert.match(r.stdout, /\+ \d+ {2}fidelity\.afterFrameFidelity\(@\d+\{dtMs:[^}]*,handoverMs:NaN,keepGoing:false,pace:@\d+,t:1016\.6666666666666\}/);
});

test('coverage: V8\'s block counts become lines that ran, did not, or hold no code; over runs, lines no run ran and lines one run alone ran', () => {
  const source = 'function f(x) {\n  if (x) {\n    return 1;\n  }\n  return 2;\n}\n// a note\nf(0);\n';
  const fnStart = 0, fnEnd = source.indexOf('}\n// a') + 1;
  const ifStart = source.indexOf('{\n    return 1'), ifEnd = source.indexOf('}\n  return 2') + 1;
  const functions = [
    { ranges: [{ startOffset: 0, endOffset: source.length, count: 1 }] },
    { ranges: [{ startOffset: fnStart, endOffset: fnEnd, count: 1 }, { startOffset: ifStart, endOffset: ifEnd, count: 0 }] },
  ];
  assert.deepEqual(linesRun(source, functions), [1, 1, 0, 0, 1, 1, -1, 1, -1]);
  // and over runs: the stretches no run ran, and those one run alone ran (past lines with no code on them)
  const per = [[1, -1, 1, 0, 1, 0], [0, -1, 0, 1, 1, 0]];
  assert.deepEqual(notRun(per), [{ from: 6, to: 6 }]);
  assert.deepEqual(ranInOne(per), [{ from: 1, to: 3, run: 0 }, { from: 4, to: 4, run: 1 }]);
});

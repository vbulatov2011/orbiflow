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
import { RUNS, recordTree, firstDifference, countKinds, bagLiteralOf, closingBracket, createShow, linesRun } from '../tools/lib/page-tape.mjs';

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
};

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
});

for (const [name, edits] of Object.entries(SPOILINGS)) {
  test(`a spoiled copy is named at its first line: ${name}`, async () => {
    const clean = (await tapeOf(REPO, ['plane']))[0];
    const dir = treeWith(edits);
    try {
      const spoiled = (await tapeOf(dir, ['plane']))[0];
      const i = firstDifference(clean.lines, spoiled.lines);
      assert.ok(i >= 0, 'the tapes differ');
      const a = clean.lines[i], b = spoiled.lines[i];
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

test('a read through the record is the same line as a read through a key: page.hand.glide is getGlide(); a field its record lacks is seen', async () => {
  const runs = RUNS.map((r) => r.id);
  const clean = await tapeOf(REPO, runs);
  const src = fs.readFileSync(path.join(REPO, 'src', 'page-loop.js'), 'utf8');
  const calls = src.split('getGlide()').length - 1;
  assert.ok(calls >= 4, `getGlide() is called ${calls} times`);
  const moved = (extra = []) => {
    const dir = treeWith([
      ['page-loop.js', '  const {\n    stage2,', '  const {\n    page,\n    stage2,'],
      ['page.js', 'pageLoop = createPageLoop({\n  stage2,', 'pageLoop = createPageLoop({\n  page, stage2,'],
      ...extra,
    ]);
    const f = path.join(dir, 'src', 'page-loop.js');
    fs.writeFileSync(f, fs.readFileSync(f, 'utf8').split('getGlide()').join('page.hand.glide'));
    return dir;
  };
  // the record any record and field (no page-state.js), and a tree's own page-state.js with its PAGE
  const pageState = `export const PAGE = Object.freeze({ glide: Object.freeze({ rec: 'hand', from: 'src/page.js', init: null }) });
export function createPageState(src) {
  const recs = {};
  for (const [f, row] of Object.entries(PAGE)) {
    const r = recs[row.rec] || (recs[row.rec] = {});
    if (src) Object.defineProperty(r, f, { get: () => src[f], set: (v) => { src[f] = v; }, enumerable: true });
    else r[f] = row.init;
  }
  for (const r of Object.values(recs)) Object.seal(r);
  return Object.freeze(recs);
}
`;
  // (every run through the recording record; through a PAGE table, the runs that read glide in the gate, in a timer,
  //  in draw2 and in the fluid's stage)
  for (const [what, extra, some] of [['the recording record', [], runs], ['the tree\'s own PAGE table', [['page-state.js', null, pageState]], ['plane', 'fluid', 'surface']]]) {
    const dir = moved(extra);
    try {
      const got = await tapeOf(dir, some);
      for (let j = 0; j < some.length; j++) assert.equal(firstDifference(clean[runs.indexOf(some[j])].lines, got[j].lines), -1, `${what}: run ${some[j]} differs`);
    } finally { gone(dir); }
  }
  // and a move that reads another field is seen at its line
  let dir = moved();
  try {
    const f = path.join(dir, 'src', 'page-loop.js');
    fs.writeFileSync(f, fs.readFileSync(f, 'utf8').replace('!!page.hand.glide', '!!page.hand.pendingSlide'));
    const got = (await tapeOf(dir, ['plane']))[0];
    const i = firstDifference(clean[0].lines, got.lines);
    assert.ok(i >= 0);
    assert.match(clean[0].lines[i], /^get glide → /);
    assert.match(got.lines[i], /^get pendingSlide → /);
  } finally { gone(dir); }
  // a field read through a record its PAGE row does not name (spec-state, section 6, risk 2): the loop throws in the
  // gate, loop.js reports it, and the tape says so where the read stood
  dir = moved([['page-state.js', null, pageState]]);
  try {
    const f = path.join(dir, 'src', 'page-loop.js');
    fs.writeFileSync(f, fs.readFileSync(f, 'utf8').replace('!!page.hand.glide', '!!page.view.glide'));
    const got = (await tapeOf(dir, ['plane']))[0];
    const i = firstDifference(clean[0].lines, got.lines);
    assert.ok(i >= 0);
    assert.match(clean[0].lines[i], /^get glide → /);
    assert.match(got.lines[i], /^✗ (threw|reported) Cannot read properties of undefined \(reading 'glide'\)$/);
  } finally { gone(dir); }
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
    } finally { gone(broken); }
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

test('coverage: V8\'s block counts become lines that ran, did not, or hold no code', () => {
  const source = 'function f(x) {\n  if (x) {\n    return 1;\n  }\n  return 2;\n}\n// a note\nf(0);\n';
  const fnStart = 0, fnEnd = source.indexOf('}\n// a') + 1;
  const ifStart = source.indexOf('{\n    return 1'), ifEnd = source.indexOf('}\n  return 2') + 1;
  const functions = [
    { ranges: [{ startOffset: 0, endOffset: source.length, count: 1 }] },
    { ranges: [{ startOffset: fnStart, endOffset: fnEnd, count: 1 }, { startOffset: ifStart, endOffset: ifEnd, count: 0 }] },
  ];
  assert.deepEqual(linesRun(source, functions), [1, 1, 0, 0, 1, 1, -1, 1, -1]);
});

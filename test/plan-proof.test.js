// The tools a lane is judged by, tested: tools/lib/plan-proof.mjs (the text's reading, the cut from git, the grid, the
// watch, the spoilings), tools/plan-mutate.mjs and tools/plan-space.mjs.
//
// His ask, Sun 13 Dec 2026: "The 706 places to decide how to draw frame is too much. It needs to be centralized, and
// the contexting needs to be reduced significantly." (request p-2aaa7589-1213-1046-r7; step 0 of the levers' wave.)
// Seven lanes move their decisions into src/plan-*.js and prove each move with these tools, so a hole here is a hole
// in all of them. Every check of the proof is therefore shown to fail here: a plan that differs from its old lines in
// one cell, a name read and not declared (through destructuring, a record, `in`, a listing, a helper), a name declared
// and never read, a block of old lines that is not git's (a blank, a comment, a line number off by one, another
// commit), a spoiling that the test lets pass.
//
// The fixture (test/fixtures/plan/) is one lane done whole: these tests run the commands on it.

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

import {
  regionsOf, codeOf, statementsOf, placeOf, purityFaults, leverFaults, rulesOf, fromOf, repoOf, hasCommit, cutOf, cutText, recut, blocksOf, cutFaults,
  sameValue, exportText, watched, seeded, gridOf, cellAt, walk, freeOf, proveLever, foldedValues, onRow, unreachableOf, diffLever, levelOf,
  movedNumbers, spoilingsOf, spoiled, changesNothingOf, MAX_CELLS, SEED, LEVERS_BASE, CLASS_NAMES, DRESSED_ROWS, DEV_FACTS,
} from '../tools/lib/plan-proof.mjs';
import { DEVICE_ROWS, deviceView } from '../src/device-profile.js';
import * as fixturePlan from './fixtures/plan/src/plan-fixture.js';
import * as fixtureLegacy from './fixtures/plan/test/legacy/plan-fixture.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const PLAN = 'test/fixtures/plan/src/plan-fixture.js', LEGACY = 'test/fixtures/plan/test/legacy/plan-fixture.mjs', TEST = 'test/fixtures/plan/test/plan-fixture.test.js';
const read = (rel) => fs.readFileSync(path.join(root, rel), 'utf8');
const planText = read(PLAN), legacyText = read(LEGACY);
const repo = repoOf(root), gitHasBase = hasCommit(repo, LEVERS_BASE);

/** A command of this tree, run: { status, out, err }. */
function run(args, { cwd = root, env = {} } = {}) {
  const e = { ...process.env, ...env };
  delete e.NODE_TEST_CONTEXT;
  const r = spawnSync(process.execPath, args, { cwd, env: e, encoding: 'utf8', maxBuffer: 1 << 26 });
  return { status: r.status, out: r.stdout, err: r.stderr };
}
/** A folder of its own for one test, taken away afterwards. */
function scratch(t) {
  const dir = fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()), 'plan-proof-test-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  return dir;
}
const throwsWith = (fn, re) => assert.throws(fn, (e) => { assert.match(e.message, re); return true; });

// ---- 1. how the text is read --------------------------------------------------------------------------------------------

test('the text is read as code, comments, strings, templates and regular expressions, and only code is left to search', () => {
  const text = [
    'const a = 1; // a comment with a && b and \'a string\'',
    '/* a block\n   with x < y */ const b = "two // not a comment";',
    'const c = `a template ${a < b ? `inner ${a || b}` : "}"} with || and 7`;',
    'const re = /a|b\\/[/&&]+x<y/gi, half = a / 2 / b;',
    'function f(x) { return /^\\d+ < 3$/.test(x) ? x / 2 : (x) / 3; }',
    'const s = \'it\\\'s || fine\', t = a<b&&c>=d;',
  ].join('\n');
  const regions = regionsOf(text), code = codeOf(text, regions);
  // they cover the text, in order and without a gap
  let at = 0;
  for (const r of regions) { assert.equal(r.from, at); assert.ok(r.to > r.from); at = r.to; }
  assert.equal(at, text.length);
  assert.equal(code.length, text.length);
  assert.equal(code.split('\n').length, text.split('\n').length, 'line for line');
  const kinds = (kind) => regions.filter((r) => r.kind === kind).map((r) => text.slice(r.from, r.to));
  assert.deepEqual(kinds('comment'), ['// a comment with a && b and \'a string\'', '/* a block\n   with x < y */']);
  assert.deepEqual(kinds('string'), ['"two // not a comment"', '\'it\\\'s || fine\'']);
  assert.deepEqual(kinds('template'), ['`a template ${a < b ? `inner ${a || b}` : "}"} with || and 7`']);
  assert.deepEqual(kinds('regex'), ['/a|b\\/[/&&]+x<y/gi', '/^\\d+ < 3$/']);
  // what is left: the operators of the code, and none of the others'
  assert.equal((code.match(/&&/g) || []).length, 1);
  assert.equal((code.match(/\|\|/g) || []).length, 0);
  assert.equal((code.match(/</g) || []).length, 1);
  assert.equal((code.match(/\//g) || []).length, 2 + 2 + 2, 'two divisions twice, and the first slash of each regular expression');
  assert.deepEqual(placeOf(text, text.indexOf('const b')), { line: 3, col: 18 });
  // A text that ends inside a string, a comment or a template is read to its end and no further.
  for (const cut of ['const a = \'open', 'x /* open', 'y = `open ${a', 'z = /open']) assert.equal(regionsOf(cut).reduce((n, r) => n + r.to - r.from, 0), cut.length, cut);

  const st = statementsOf('import { a } from \'./x.js\';\nexport const B = { c: [1, 2] };\nexport function* f(x) { if (x) { return 1; } }\nconst g = (x) => { return x; };\nexport { g };\nexport * from \'./y.js\';\nfunction h() {}\n');
  assert.deepEqual(st.map((s) => [s.kind, s.name, s.exported]), [['import', '', false], ['binding', 'B', true], ['function', 'f', true], ['binding', 'g', false], ['export-list', '', true], ['export-from', '', true], ['function', 'h', false]]);
});

// ---- 2. the rules of a plan module --------------------------------------------------------------------------------------

test('a plan module is pure: what it may import, and what it may not name outside comments and strings', () => {
  assert.deepEqual(purityFaults(planText), []);
  const pure = [
    '// it names no window, document or navigator, and calls no flag( or knob(: said in a comment\nexport const f = (dev, s) => s.a ? \'window.gl\' : `performance.now() ${s.b}`;\n',
    'import { POWERVR_D_RE } from \'./device-profile.js\';\nimport * as other from "./plan-fluid.js";\nexport { other };\nexport const glGpuClass = (dev) => dev.gpuClass, updated = 1, flagged = (s) => s.flags, knobs = 2;\n',
    'export function* planCanvas(f) { const useSphereGL = f.sphereGL; return yield \'ask\'; }\n',
    // a template's text is no code; what its `${…}` holds is, and there a string or a regular expression is none
    'export const f = (s) => `${s.a} self console innerWidth ${\'window\'} ${/navigator/.source} ${`deviceProfile ${s.b}`}`;\n',
    'import { classifyGpu, deviceView, withClass, POWERVR_D_RE } from \'./device-profile.js\';\nexport const f = (s) => withClass(deviceView(s, classifyGpu(s.r).gpuClass), s.c);\n',
  ];
  for (const text of pure) assert.deepEqual(purityFaults(text), [], text);
  const impure = [
    ['import { flag } from \'./flags.js\';\n', /imports '\.\/flags\.js'/],
    ['import fs from \'node:fs\';\n', /imports 'node:fs'/],
    ['import \'./fluid-gl.js\';\n', /imports '\.\/fluid-gl\.js'/],
    ['import { x } from \'../src/plan-x.js\';\n', /imports '\.\.\/src\/plan-x\.js'/],
    ['import { x } from \'./plan-x/inner.js\';\n', /imports/],
    ['export { createFluidGL } from \'./fluid-gl.js\';\n', /imports '\.\/fluid-gl\.js'/],
    ['export * from "./governor.js";\n', /imports '\.\/governor\.js'/],
    ['export const f = async () => (await import(\'./fluid-gl.js\')).x;\n', /import\(/],
    ['export const f = () => import.meta.url;\n', /import\.meta/],
    ['export function f(dev, s) { const inner = () => { return performance.now() > s.t; }; return inner(); }\n', /names performance/],
    ['export const f = (dev) => window.innerWidth > 500;\n', /names window/],
    ['export const f = () => typeof document !== \'undefined\';\n', /names document/],
    ['export const f = () => navigator.maxTouchPoints;\n', /names navigator/],
    ['export const f = () => screen.width;\n', /names screen/],
    ['export const f = () => globalThis.x;\n', /names globalThis/],
    ['export const f = () => Date.now();\n', /names Date/],
    ['export const f = () => new Date();\n', /names Date/],
    ['export const f = () => Math.random() < 0.5;\n', /Math\.random/],
    ['export const f = () => Math . random();\n', /Math\.random/],
    ['export const f = (dev, s) => s.gl.getParameter(1);\n', /names gl/],
    ['export const f = (gl) => 1;\n', /names gl/],
    ['export const f = () => flag(\'perf.governor\') === true;\n', /calls flag\(/],
    ['export const f = (s) => s.knob (\'fluid.stepRate\');\n', /calls knob\(/],
    ['const r = require(\'x\');\n', /calls require\(/],
    ['export const f = (t) => eval(t);\n', /calls eval\(/],
    ['export const f = (t) => new Function(t);\n', /makes a function from text/],
    ['export const f = () => setTimeout(() => 1, 0);\n', /names setTimeout/],
    ['export const f = () => localStorage.getItem(\'a\');\n', /names localStorage/],
    ['export const f = () => process.env.X;\n', /names process/],
    // the device profile may be imported, but not its readers of the browser and of a GL context
    ['import { detectDevice } from \'./device-profile.js\';\n', /names detectDevice, which reads the browser or a GL context when called/],
    ['import * as dp from \'./device-profile.js\'; export const f = () => dp.deviceProfile().fluid;\n', /names deviceProfile/],
    ['export { detectGovernorDevice } from \'./device-profile.js\';\n', /names detectGovernorDevice/],
    ['import { readGlRenderer as r } from \'./device-profile.js\';\n', /names readGlRenderer/],
    ['import { readMaxTexSize } from \'./device-profile.js\';\n', /names readMaxTexSize/],
    // the browser's globals named bare, and text made a function or run
    ['export const f = () => devicePixelRatio > 1;\n', /names devicePixelRatio/],
    ['export const f = () => innerWidth < 500;\n', /names innerWidth/],
    ['export const f = () => matchMedia(\'(pointer: coarse)\').matches;\n', /names matchMedia/],
    ['export const f = () => self.x;\n', /names self/],
    ['export const f = () => crypto.getRandomValues(new Uint8Array(1))[0];\n', /names crypto/],
    ['export const f = (s) => { console.log(s); return 1; };\n', /names console/],
    ['export const f = () => Function(\'return 1\')();\n', /makes a function from text/],
    ['export const f = (t) => (0, eval)(t);\n', /names eval/],
    // the code inside a template's `${…}`, nested too
    ['export const f = (s) => `${window.x}`;\n', /names window/],
    ['export const f = (s) => `a ${s.b ? `b ${performance.now()}` : \'\'}`;\n', /names performance/],
  ];
  for (const [text, re] of impure) {
    const faults = purityFaults(text);
    assert.equal(faults.length, 1, `${text} -> ${faults.join(' | ')}`);
    assert.match(faults[0], re, text);
    assert.match(faults[0], /^line 1: /);
  }
  // The line is the place's own, inside a template too.
  assert.match(purityFaults('// one\n// two\nexport const f = () => window;\n')[0], /^line 3: names window$/);
  assert.deepEqual(purityFaults('export const f = (s) => `one\ntwo ${s.a}\n${\n  window.x}`;\n'), ['line 4: names window']);
});

const goodEntry = () => ({ from: 'src/fluid-gl.js:10-12', dev: 'dev', when: 'frame', reads: ['a', 'rec', 'rec.kind', 'devGl', 'devGl.gpuClass'], edges: { a: [1, 2], rec: [null, { kind: 'H' }] }, odd: '' });

test('an entry of LEVERS is whole: its from, dev, when, reads and edges, each as the grid needs it', () => {
  const fn = (dev, s) => s.a;
  assert.deepEqual(leverFaults('x', goodEntry(), fn), []);
  assert.deepEqual(leverFaults('x', { ...goodEntry(), odd: undefined }, (dev, s, out) => out), []);
  const broken = [
    [(e) => { e.from = 'fluid-gl.js:10'; }, /from/], [(e) => { e.from = 'src/fluid-gl.js'; }, /from/], [(e) => { e.from = 'src/fluid-gl.js:12-10'; }, /from/],
    [(e) => { e.from = 'src/fluid-gl.js:0'; }, /from/], [(e) => { e.from = 'src/fluid-gl.js:10-12,11'; }, /from/], [(e) => { delete e.from; }, /from/],
    [(e) => { e.dev = 'ctx'; }, /dev/], [(e) => { delete e.dev; }, /dev/], [(e) => { e.when = 'always'; }, /when/], [(e) => { delete e.when; }, /when/],
    [(e) => { e.odd = 7; }, /odd/], [(e) => { delete e.reads; }, /reads/], [(e) => { e.reads = ['a', 'a']; }, /reads/], [(e) => { e.reads = ['a b']; }, /reads/],
    [(e) => { e.reads = ['a', 'rec.kind']; e.edges = { a: [1], rec: [null] }; }, /reads has rec\.kind and not rec/],
    [(e) => { delete e.edges; }, /no edges/], [(e) => { delete e.edges.a; }, /reads a and has no edge/], [(e) => { e.edges.a = []; }, /reads a and has no edge/],
    [(e) => { e.edges.a = [1, 1]; }, /a value twice/], [(e) => { e.edges.a = [NaN, NaN]; }, /a value twice/], [(e) => { e.edges.b = [1]; }, /an edge for b, which reads does not name/],
    [(e) => { e.edges.devGl = ['mobile_low']; }, /devGl has no edge of its own/],
  ];
  for (const [spoil, re] of broken) {
    const e = goodEntry();
    spoil(e);
    const faults = leverFaults('x', e, fn);
    assert.ok(faults.length >= 1 && faults.some((f) => re.test(f)), `${JSON.stringify(e)} -> ${faults.join(' | ')}`);
  }
  assert.match(leverFaults('x', goodEntry(), undefined)[0], /exports no function of that name/);
  assert.match(leverFaults('x', goodEntry(), () => 1)[0], /not 0 parameters/);
  assert.match(leverFaults('x', goodEntry(), (a, b, c, d) => d)[0], /not 4 parameters/);
  assert.match(leverFaults('x', null, fn)[0], /no record/);
  assert.deepEqual(fromOf('src/fluid-gl.js:846-849,856'), { file: 'src/fluid-gl.js', ranges: [[846, 849], [856, 856]] });
});

/** A plan module written to a folder of its own beside a device profile, and loaded: { text, module }. */
async function loadVariant(dir, name, text) {
  const src = path.join(dir, 'src');
  fs.mkdirSync(src, { recursive: true });
  if (!fs.existsSync(path.join(dir, 'package.json'))) fs.writeFileSync(path.join(dir, 'package.json'), '{ "type": "module" }\n');
  if (!fs.existsSync(path.join(src, 'device-profile.js'))) fs.writeFileSync(path.join(src, 'device-profile.js'), `export * from ${JSON.stringify(pathToFileURL(path.join(root, 'src/device-profile.js')).href)};\n`);
  fs.writeFileSync(path.join(src, name), text);
  return { text, module: await import(pathToFileURL(path.join(src, name)).href) };
}

test('the rules of a whole module: the fixture keeps them, and each way of breaking them is told', async (t) => {
  assert.deepEqual(rulesOf({ text: planText, module: fixturePlan, base: LEVERS_BASE }), []);
  const dir = scratch(t);
  let n = 0;
  const variant = async (from, to, re, base = LEVERS_BASE) => {
    assert.ok(planText.includes(from), from);
    const v = await loadVariant(dir, `plan-v${n++}.js`, planText.replace(from, to));
    const faults = rulesOf({ ...v, base });
    assert.ok(faults.some((f) => re.test(f)), `${to.slice(0, 60)} -> ${faults.join(' | ') || 'no fault'}`);
  };
  await variant('export const BASE = \'df5c945\';', 'export const BASE = \'7c72383\';', /BASE is 7c72383: the levers are cut from df5c945/);
  await variant('export const BASE = \'df5c945\';', 'export const BASE = \'main\';', /no commit's name/);
  await variant('export const LEVERS = Object.freeze({', 'export const LEVERS = ({', /not frozen/);
  await variant('    edges: { perfGovernor: [true, false, 1, undefined], stepRate: [1, 2, 3], displayFilterKnob: [\'catmull\', \'bilinear\', undefined] },\n', '', /gridDisplayFilter: it has no edges/);
  await variant('stepRate: [1, 2, 3], ', '', /reads stepRate and has no edge/);
  await variant('    dev: \'dev\',\n', '', /gridDisplayFilter: dev undefined/);
  await variant('    when: \'view\',\n', '', /gridDisplayFilter: when undefined/);
  await variant('    from: \'src/fluid-gl.js:846-849\',\n', '', /gridDisplayFilter: from undefined/);
  await variant('export function gridDisplayFilter(dev, s) {', 'function gridDisplayFilter(dev, s) {', /gridDisplayFilter is in LEVERS and the module exports no function of that name/);
  // An export that is no lever and that nothing calls; one that a lever does call is a helper and is let be.
  await variant('export const CLASS_COUNT', 'export function loose(dev, s) { return s.a; }\nexport const CLASS_COUNT', /loose is exported, is no lever of LEVERS, and no lever calls it/);
  await variant('export const CLASS_COUNT', 'export const looseArrow = (dev, s) => s.a;\nexport const CLASS_COUNT', /looseArrow is exported, is no lever/);
  const helped = await loadVariant(dir, 'plan-helped.js', planText
    .replace('export const CLASS_COUNT', 'export function heavy(a, b) { return a || b; }\nexport const CLASS_COUNT')
    .replace('gpuClassNow === \'desktop_igpu\' || tabletHeavyR || deskHeavyR)', 'gpuClassNow === \'desktop_igpu\' || heavy(tabletHeavyR, deskHeavyR))'));
  assert.deepEqual(rulesOf({ ...helped, base: LEVERS_BASE }), []);
  // A module with no LEVERS is held to purity alone, whatever it exports (src/plan-pattern.js is one).
  const plain = await loadVariant(dir, 'plan-plain.js', '// the GL painter, window and all: in a comment\nconst done = Object.freeze;\nexport function ask(steps, page) { return done({ steps, page }); }\nexport function* planCanvas(f) { return done({ useSphereGL: f.sphereGL, painter: \'sphere-gl\' }); }\n');
  assert.deepEqual(rulesOf({ ...plain, base: LEVERS_BASE }), []);
  assert.match(rulesOf({ text: 'import { flag } from \'./flags.js\';\n', module: null })[0], /imports/);
});

// ---- 3. the cut from git ------------------------------------------------------------------------------------------------

test('the cut: a legacy file\'s blocks are found by their marks, each in the exported function it stands in', () => {
  const blocks = blocksOf(legacyText);
  assert.deepEqual(blocks.map((b) => [b.name, b.spec]), [['bloomLevels', 'src/fluid-gl.js:1975-1981'], ['gridDisplayFilter', 'src/fluid-gl.js:846-849'], ['movingLeastNext', 'src/fluid-gl.js:1990-2001']]);
  assert.equal(blocks[0].text.split('\n').length, 7);
  assert.equal(blocks[2].text.split('\n').length, 12);
  assert.ok(blocks[1].text.startsWith('  const adaptiveGridDisplayFilter = (stepRate) =>\n'));
  assert.equal(legacyText.slice(blocks[0].from, blocks[0].to), `${blocks[0].text}\n`);
  throwsWith(() => blocksOf('export function f() {\n  //<<< src/a.js:1\n  x;\n}\n'), /opened and not closed/);
  throwsWith(() => blocksOf('export function f() {\n  //>>>\n}\n'), /closes that was not opened/);
  throwsWith(() => blocksOf('export function f() {\n  //<<< src/a.js:1\n  //<<< src/a.js:2\n  //>>>\n  //>>>\n}\n'), /opens inside the block of line 2/);
  throwsWith(() => blocksOf('export function f() {\n  /*\n  //<<< src/a.js:1\n  x;\n  //>>>\n  */\n}\n'), /no comment of its own/);
  throwsWith(() => blocksOf('export const t = `\n  //<<< src/a.js:1\n  //>>>\n`;\n'), /no comment of its own/);
  // An exported arrow holds a block as an exported function does.
  assert.deepEqual(blocksOf('export const f = ({ a }) => {\n  //<<< src/a.js:3\n  const b = a;\n  //>>>\n  return b;\n};\n').map((b) => [b.name, b.spec, b.text]), [['f', 'src/a.js:3', '  const b = a;']]);
  // A block outside every exported function has no name: cutFaults refuses it.
  assert.deepEqual(blocksOf('//<<< src/a.js:1\nx;\n//>>>\nfunction g() {\n  //<<< src/a.js:2\n  //>>>\n}\n').map((b) => b.name), ['', '']);
});

test('the cut: each block is git\'s lines at BASE byte for byte, and every way it is not is told', (t) => {
  const levers = fixturePlan.LEVERS;
  // With no repository the shape alone is judged, and the answer says that nothing was set against git.
  const noGit = cutFaults({ legacyText, levers, base: LEVERS_BASE, repo: '' });
  assert.deepEqual([noGit.faults, noGit.compared], [[], 0]);
  assert.match(noGit.skipped, /no git repository/);
  const faultsOf = (text, lv = levers, base = LEVERS_BASE, r = repo) => cutFaults({ legacyText: text, levers: lv, base, repo: r });
  const swap = (from, to) => { assert.ok(legacyText.includes(from), from); return legacyText.replace(from, to); };
  // The shape, which needs no git.
  const shape = (text, re, lv = levers) => { const f = faultsOf(text, lv, LEVERS_BASE, '').faults; assert.ok(f.some((x) => re.test(x)), f.join(' | ') || 'no fault'); };
  shape(swap('  //<<< src/fluid-gl.js:846-849\n', '  //<<< src/fluid-gl.js:846-848\n'), /gridDisplayFilter: its blocks say src\/fluid-gl\.js:846-848, and LEVERS says src\/fluid-gl\.js:846-849/);
  shape(swap('  //<<< src/fluid-gl.js:846-849\n', '  //<<< src/fluid-gl-step.js:846-849\n'), /gridDisplayFilter: its blocks say/);
  shape(swap('export function movingLeastNext(', 'function movingLeastNext('), /a block that stands in no exported function/);
  shape(swap('export function movingLeastNext(', 'export function movingLeastThen('), /a block in movingLeastThen, which is no lever/);
  shape(swap('export function movingLeastNext(', 'export function movingLeastThen('), /movingLeastNext: the legacy file has no block for it/);
  shape(swap('  //<<< src/fluid-gl.js:1990-2001\n', '  if (!shut) return 1.0;\n  //<<< src/fluid-gl.js:1990-2001\n'), /movingLeastNext: a return stands before its last block ends/);
  shape(legacyText, /bloomLevels: its blocks say src\/fluid-gl\.js:1975-1981, and LEVERS says src\/fluid-gl\.js:1975-1980,1981/, { ...levers, bloomLevels: { from: 'src/fluid-gl.js:1975-1980,1981' } });
  shape('export function f() {\n  //<<< src/a.js:1\n', /the legacy file: line 2: a block is opened and not closed/);

  if (!gitHasBase) { t.diagnostic(`git has no commit ${LEVERS_BASE} here: the blocks were not set against git in this run`); return; }
  const clean = faultsOf(legacyText);
  assert.deepEqual([clean.faults, clean.compared, clean.skipped], [[], 3, '']);
  assert.equal(cutOf(repo, LEVERS_BASE, 'src/fluid-gl.js:1934')[0], '        const tapCap = Math.min(rawTapCap, isPhone ? 4 : (fastTouchShut ? 6 : 8));');
  assert.equal(cutText(repo, LEVERS_BASE, 'src/fluid-gl.js:1934'), '  //<<< src/fluid-gl.js:1934\n        const tapCap = Math.min(rawTapCap, isPhone ? 4 : (fastTouchShut ? 6 : 8));\n  //>>>');
  assert.equal(cutOf(repo, LEVERS_BASE, 'src/fluid-gl.js:846-847,849').length, 2);
  assert.equal(cutOf(repo, LEVERS_BASE, 'src/no-such-file.js:1'), null);
  throwsWith(() => cutOf(repo, LEVERS_BASE, 'src/fluid-gl.js:999999'), /beyond its end/);
  // A lever of two ranges has two blocks in its function, in order: each is set against its own lines.
  const twoRanges = `export function grids({ flag, readKnob, gpuClass, glGpuClass }) {\n${cutText(repo, LEVERS_BASE, 'src/fluid-gl.js:846-849,856')}\n  return [adaptiveGridDisplayFilter, fullGrids];\n}\n`;
  const two = faultsOf(twoRanges, { grids: { from: 'src/fluid-gl.js:846-849,856' } });
  assert.deepEqual([two.faults, two.compared], [[], 2]);
  assert.match(faultsOf(twoRanges, { grids: { from: 'src/fluid-gl.js:846-849,857' } }).faults.join('\n'), /grids: its blocks say src\/fluid-gl\.js:846-849 and src\/fluid-gl\.js:856, and LEVERS says src\/fluid-gl\.js:846-849,857/);
  assert.match(faultsOf(twoRanges.replace('tier <= (gpuClass', 'tier < (gpuClass'), { grids: { from: 'src/fluid-gl.js:846-849,856' } }).faults.join('\n'), /grids: the block of line 8 is not git's src\/fluid-gl\.js:856 at df5c945\. Line 856/);
  const against = (text, re, lv = levers, base = LEVERS_BASE) => { const f = faultsOf(text, lv, base).faults; assert.ok(f.some((x) => re.test(x)), f.join(' | ') || 'no fault'); };
  // a blank more, a blank less at a line's end, a tab for blanks
  against(swap('        const hyp = currentDomain.kind === \'H\';', '       const hyp = currentDomain.kind === \'H\';'), /movingLeastNext: the block of line \d+ is not git's src\/fluid-gl\.js:1990-2001 at df5c945\. Line 1990/);
  against(swap('        let least = 1.0;\n', '        let least = 1.0; \n'), /Line 1991/);
  // a comment dropped, a number changed, a line taken out, a line added, the lines of the line before
  against(swap('          ? 0\n', '          ? 0 // none\n'), /bloomLevels: the block of line \d+ is not git's/);
  against(swap('least = 0.68;', 'least = 0.69;'), /Line 1994/);
  against(swap('          const back = least - leastShutScale;\n', ''), /Line 1999/);
  against(swap('      ? \'catmull\'\n', '      ? \'catmull\'\n\n'), /gridDisplayFilter: the block/);
  // the right text under a line number off by one: the mark and LEVERS agree, git does not
  against(swap('  //<<< src/fluid-gl.js:846-849\n', '  //<<< src/fluid-gl.js:845-848\n'), /gridDisplayFilter: the block of line \d+ is not git's src\/fluid-gl\.js:845-848/, { ...levers, gridDisplayFilter: { from: 'src/fluid-gl.js:845-848' } });
  // the right lines of another commit: the first commit of the repository does not have them
  const first = spawnSync('git', ['-C', repo, 'rev-list', '--max-parents=0', 'HEAD'], { encoding: 'utf8' }).stdout.trim().split('\n')[0].slice(0, 12);
  if (first) { const other = faultsOf(legacyText, levers, first).faults; assert.ok(other.length >= 3, `against the first commit ${first}: ${other.join(' | ')}`); }
  // git lacks the commit: skipped, and said
  const lacking = faultsOf(legacyText, levers, 'abcdef0');
  assert.deepEqual([lacking.faults, lacking.compared], [[], 0]);
  assert.match(lacking.skipped, /git has no commit abcdef0 here/);
  // filled again from git, a spoiled file is the file it was; one that was whole is left as it is
  const again = recut(swap('least = 0.68;', 'least = 0.69;'), repo, LEVERS_BASE);
  assert.deepEqual([again.text === legacyText, again.filled, again.blocks], [true, 1, 3]);
  assert.deepEqual([recut(legacyText, repo, LEVERS_BASE).text === legacyText, recut(legacyText, repo, LEVERS_BASE).filled], [true, 0]);
});

// ---- 4. the watch -------------------------------------------------------------------------------------------------------

test('the watch tells every name read: through destructuring, a record, `in`, a listing and a helper; and nothing is written', () => {
  const reads = [];
  const s = { a: 1, b: undefined, rec: { kind: 'H', deep: { x: 1 } }, list: [1, 2, 3], view: deviceView({ isPhone: false, isTouch: true }, 'tablet_high'), none: null };
  const w = watched(s, (r) => reads.push(r));
  const seen = (fn) => { reads.length = 0; fn(); return [...reads]; };
  assert.deepEqual(seen(() => w.a), ['a']);
  assert.deepEqual(seen(() => { const { a, b } = w; return a + b; }), ['a', 'b']);
  assert.deepEqual(seen(() => w.rec.kind), ['rec', 'rec.kind']);
  assert.deepEqual(seen(() => { const { rec: { deep: { x } } } = w; return x; }), ['rec', 'rec.deep', 'rec.deep.x']);
  assert.deepEqual(seen(() => 'a' in w), ['a']);
  assert.deepEqual(seen(() => 'kind' in w.rec), ['rec', 'rec.kind']);
  assert.deepEqual(seen(() => w.missing), ['missing'], 'a name the cell does not have is a read too');
  assert.deepEqual(seen(() => Object.keys(w))[0], '*');
  assert.ok(seen(() => ({ ...w })).includes('*'));
  assert.ok(seen(() => JSON.stringify(w)).includes('*'));
  assert.deepEqual(seen(() => { for (const k in w.rec) void k; })[1], 'rec.*');
  // a question of a field's own presence is a read of it: Object.hasOwn, hasOwnProperty, its descriptor
  assert.deepEqual(seen(() => Object.hasOwn(w, 'b')), ['b']);
  assert.deepEqual(seen(() => Object.prototype.hasOwnProperty.call(w, 'missing')), ['missing']);
  assert.deepEqual(seen(() => Object.getOwnPropertyDescriptor(w.rec, 'kind')), ['rec', 'rec.kind']);
  const helper = (record) => record.kind === 'H' && record.deep.x > 0;
  assert.deepEqual(seen(() => helper(w.rec)), ['rec', 'rec.kind', 'rec.deep', 'rec.deep.x']);
  assert.deepEqual(seen(() => w.view.gpuClass), ['view', 'view.gpuClass'], 'a frozen view is watched like any record');
  assert.deepEqual(seen(() => w.list[1] + w.list.length), ['list', 'list'], 'an array is one name');
  assert.equal(w.list, s.list);
  assert.equal(w.none, null);
  assert.equal(w.a, 1);
  assert.equal(w.rec.deep.x, 1);
  assert.equal(w.rec, w.rec, 'the same record behind the same watch');
  for (const write of [() => { w.a = 2; }, () => { w.rec.kind = 'E'; }, () => { delete w.a; }, () => { Object.defineProperty(w, 'z', { value: 1 }); }, () => { w.fresh = 1; }]) throwsWith(write, /a plan function writes nothing but out/);
  assert.equal(s.a, 1);
});

// ---- 5. the grid --------------------------------------------------------------------------------------------------------

test('the grid: every row by every edge, all six class names for the second view, each cell once; and the draw beyond', () => {
  const entry = { dev: 'dev', reads: ['a', 'devGl', 'devGl.gpuClass', 'rec', 'rec.kind'], edges: { a: [1, 2, 3], rec: [null, { kind: 'H' }] } };
  const grid = gridOf(entry);
  assert.deepEqual(grid.dims.map((d) => [d.name, d.values.length]), [['row', 18], ['devGl', 6], ['a', 3], ['rec', 2]]);
  assert.deepEqual([grid.total, grid.full, grid.count, grid.seed], [18 * 6 * 3 * 2, true, 648, SEED]);
  assert.equal(grid.dims[0].values.length, DEVICE_ROWS.length);
  assert.deepEqual(grid.dims[1].values, CLASS_NAMES);
  assert.ok(Object.isFrozen(grid.dims[3].values[1]), 'a record of an edge is frozen: a plan cannot change it for the next cell');
  const seen = new Set();
  const r = walk(grid, (at) => {
    const { row, dev, s } = cellAt(grid, at);
    assert.equal(dev, row.view);
    assert.equal(s.devGl, deviceView(row.view, CLASS_NAMES[at[1]]), 'the second view has the row\'s flags under each class name');
    assert.deepEqual(Object.keys(s), ['devGl', 'a', 'rec']);
    seen.add(`${row.id}|${s.devGl.gpuClass}|${s.a}|${s.rec && s.rec.kind}`);
  });
  assert.deepEqual([r.cells, r.rarest, seen.size], [648, null, 648]);
  // no device: one row; but where the lever reads s.devGl, which carries the device's flags, one row of each pair of
  // flags; other rows where a lane says so
  assert.deepEqual(gridOf({ ...entry, dev: 'none' }).dims[0].values.map((x) => x.id), ['desktop:desktop_high', 'tablet:desktop_high', 'phone:desktop_high']);
  assert.equal(gridOf({ ...entry, dev: 'none' }).total, 3 * 36);
  assert.equal(gridOf({ dev: 'none', reads: ['a'], edges: { a: [1, 2, 3] } }).total, 3);
  assert.equal(gridOf({ ...entry, dev: 'none' }, { rows: [...DEVICE_ROWS, ...DRESSED_ROWS] }).dims[0].values.length, 4);
  assert.equal(gridOf(entry, { rows: [...DEVICE_ROWS, ...DRESSED_ROWS] }).total, 24 * 36);
  assert.deepEqual(DRESSED_ROWS.map((x) => [x.view.isPhone, x.view.isTouch, x.can]), CLASS_NAMES.map(() => [true, false, false]));
  assert.equal(gridOf({ dev: 'dev', reads: ['a'], edges: { a: [] } }).total, 0);
  assert.equal(MAX_CELLS, 2000000);

  // Beyond the most: that many cells are drawn, the same for the same seed, and every value and every pair is reached.
  const drawn = gridOf(entry, { max: 500 });
  assert.deepEqual([drawn.full, drawn.count, drawn.total], [false, 500, 648]);
  const cellsOf = (g) => { const list = []; const res = walk(g, (at) => list.push(at.join(','))); return { list, res }; };
  const one = cellsOf(drawn), two = cellsOf(gridOf(entry, { max: 500 })), other = cellsOf(gridOf(entry, { max: 500, seed: 7 }));
  assert.deepEqual(one.list, two.list);
  assert.notDeepEqual(one.list, other.list);
  assert.equal(one.list.length, 500);
  // (count it here, apart from the walk's own count: how often each value and each pair of two dimensions' values came up)
  const sizes = drawn.dims.map((d) => d.values.length), singles = sizes.map((z) => new Array(z).fill(0)), pairs = new Map();
  for (const cell of one.list) {
    const at = cell.split(',').map(Number);
    at.forEach((v, i) => { singles[i][v]++; });
    for (let i = 0; i < at.length; i++) for (let j = i + 1; j < at.length; j++) { const k = `${i}:${at[i]}|${j}:${at[j]}`; pairs.set(k, (pairs.get(k) || 0) + 1); }
  }
  let allPairs = 0;
  for (let i = 0; i < sizes.length; i++) for (let j = i + 1; j < sizes.length; j++) allPairs += sizes[i] * sizes[j];
  assert.equal(one.res.rarest.value, Math.min(...singles.flat()));
  assert.equal(one.res.rarest.pair, pairs.size === allPairs ? Math.min(...pairs.values()) : 0);
  assert.ok(one.res.rarest.value >= 10, `the rarest value came up ${one.res.rarest.value} times in 500`);
  // A draw too small for its grid misses a pair, and says which.
  const thin = walk(gridOf(entry, { max: 60 }), () => {});
  assert.equal(thin.rarest.pair, 0);
  assert.match(thin.rarest.least, /^\w+ #\d+ with \w+ #\d+$/);
  // The first pass of plan-mutate draws the first cells of the whole proof's draw, and cells of the whole grid.
  const quick = cellsOf(gridOf(entry, { max: 500, quick: 100 }));
  assert.deepEqual(quick.list, one.list.slice(0, 100));
  const inWhole = new Set(cellsOf(gridOf(entry)).list);
  for (const c of cellsOf(gridOf(entry, { quick: 200 })).list) assert.ok(inWhole.has(c));
  assert.equal(gridOf(entry, { quick: 5000 }).full, true, 'a grid smaller than the first pass is walked whole');
  const next = seeded(1), a = [next(), next(), next()];
  assert.ok(a.every((x) => x >= 0 && x < 1) && new Set(a).size === 3);
  assert.deepEqual(freeOf(deviceView({ isPhone: true, isTouch: true }, 'mobile_mid'), { tier: 2, devGl: deviceView({ isPhone: true, isTouch: true }, 'mobile_low') }),
    { isPhone: true, isTouch: true, gpuClass: 'mobile_mid', glGpuClass: 'mobile_low', gpuClassNow: 'mobile_mid', gpuClassS: 'mobile_mid', tier: 2, devGl: deviceView({ isPhone: true, isTouch: true }, 'mobile_low') });
  assert.deepEqual(DEV_FACTS, ['isPhone', 'isTouch', 'gpuClass']);
});

// ---- 6. a lever proven, and every way it is not ---------------------------------------------------------------------------

// A small lever in the three shapes: one value, a second view, several values.
const cap = {
  entry: { from: 'src/fluid-gl.js:1934', dev: 'dev', when: 'frame', reads: ['raw', 'fast'], edges: { raw: [0, 4, 8], fast: [false, true] }, odd: '' },
  legacy: ({ raw, isPhone, fast }) => Math.min(raw, isPhone ? 4 : (fast ? 6 : 8)),
  plan: (dev, s) => { const { isPhone } = dev, { raw, fast } = s; return Math.min(raw, isPhone ? 4 : (fast ? 6 : 8)); },
};
const proveCap = (over = {}, more = {}) => proveLever({ name: 'cap', entry: { ...cap.entry, ...(over.entry || {}) }, plan: over.plan || cap.plan, legacy: over.legacy || cap.legacy, ...more });

test('a lever is proven where the plan is its old lines on every cell and reads what it says', () => {
  const r = proveCap();
  assert.deepEqual([r.cells, r.total, r.full, r.part, r.rarest], [18 * 3 * 2, 108, true, false, null]);
  assert.deepEqual([r.reads, r.devReads], [['fast', 'raw'], ['isPhone']]);
  // the fixture's three, as its own test proves them (a part of the largest)
  const names = Object.keys(fixturePlan.LEVERS);
  assert.deepEqual(names, ['bloomLevels', 'gridDisplayFilter', 'movingLeastNext']);
  const b = proveLever({ name: 'bloomLevels', entry: fixturePlan.LEVERS.bloomLevels, plan: fixturePlan.bloomLevels, legacy: fixtureLegacy.bloomLevels });
  assert.deepEqual([b.cells, b.devReads], [3456, ['gpuClass', 'isPhone']]);
  const m = proveLever({ name: 'movingLeastNext', entry: fixturePlan.LEVERS.movingLeastNext, plan: fixturePlan.movingLeastNext, legacy: fixtureLegacy.movingLeastNext, quick: 4000 });
  assert.deepEqual([m.cells, m.part, m.total], [4000, true, 18 * 3 * 2 * 2 * 2 * 17 * 4 * 3 * 1 * 7]);
});

test('a lever is not proven: one cell that differs is named with its inputs, and so is every breach of the watch', () => {
  const fails = (over, re, more) => throwsWith(() => proveCap(over, more), re);
  // one cell of 108: a phone, raw 8
  fails({ plan: (dev, s) => { const { isPhone } = dev, { raw, fast } = s; return Math.min(raw, isPhone ? (raw === 8 && fast ? 5 : 4) : (fast ? 6 : 8)); } },
    /cap \(src\/fluid-gl\.js:1934\): 108 cells; the plan is not the old lines on 6 of them\. The first:\n {2}phone:desktop_high, \{ raw: 8, fast: true \}\n {6}the old lines: 4\n {6}the plan: {6}5/);
  // a value of another kind, and one that differs in the sign of zero alone
  fails({ plan: (dev, s) => (s.raw === 4 && !s.fast && !dev.isPhone ? '4' : cap.plan(dev, s)) }, /the plan is not the old lines on 12 of them/);
  fails({ plan: (dev, s) => (s.raw === 0 && s.fast ? -0 : cap.plan(dev, s)) }, /the old lines: 0\n\s+the plan:\s+-0/);
  // one throws and the other does not; both throw, for other reasons
  fails({ plan: (dev, s) => { if (s.raw === 8 && s.fast && dev.isPhone) throw new RangeError('too many'); return cap.plan(dev, s); } }, /the plan:\s+throws RangeError: too many/);
  fails({ legacy: () => { throw new Error('old'); }, plan: (dev, s) => { void s.raw; void s.fast; void dev.isPhone; throw new Error('new'); } }, /the old lines: throws Error: old\n\s+the plan:\s+throws Error: new/);
  assert.equal(proveCap({ legacy: () => { throw new TypeError('same'); }, plan: (dev, s) => { void s.raw; void s.fast; void dev.isPhone; throw new TypeError('same'); } }).cells, 108);
  // the watch: a name read and not declared, by each way of reading
  fails({ plan: (dev, s) => { void s.extra; return cap.plan(dev, s); } }, /it reads s\.extra, which reads does not name/);
  fails({ plan: (dev, s) => { const { raw, fast, more } = s; void more; return cap.legacy({ raw, fast, isPhone: dev.isPhone }); } }, /it reads s\.more/);
  fails({ plan: (dev, s) => { void ('tier' in s); return cap.plan(dev, s); } }, /it reads s\.tier/);
  fails({ plan: (dev, s) => { void Object.keys(s); return cap.plan(dev, s); } }, /it reads s\.\*/);
  fails({ plan: (dev, s) => { const all = { ...s }; return cap.legacy({ ...all, isPhone: dev.isPhone }); } }, /it reads s\.\*/);
  fails({ plan: (dev, s) => { const helper = (x) => x.hidden; void helper(s); return cap.plan(dev, s); } }, /it reads s\.hidden/);
  fails({ plan: (dev, s) => { void Object.hasOwn(s, 'extra'); return cap.plan(dev, s); } }, /it reads s\.extra/);
  fails({ plan: (dev, s) => { void Object.getOwnPropertyDescriptor(s, 'tier'); return cap.plan(dev, s); } }, /it reads s\.tier/);
  // a name declared and never read, and one read only where an edge never goes
  fails({ entry: { reads: ['raw', 'fast', 'tier'], edges: { ...cap.entry.edges, tier: [0, 1] } } }, /reads names tier, which no cell of the grid made it read/);
  // of a record, each field apart
  const rec = { entry: { reads: ['raw', 'fast', 'domain', 'domain.kind'], edges: { ...cap.entry.edges, domain: [{ kind: 'H', rosette: true }, { kind: 'E' }] } }, legacy: (f) => (f.domain.kind === 'H' ? cap.legacy(f) : 0) };
  assert.equal(proveCap({ ...rec, plan: (dev, s) => (s.domain.kind === 'H' ? cap.plan(dev, s) : (void s.raw, void s.fast, 0)) }).cells, 216);
  fails({ ...rec, plan: (dev, s) => (s.domain.kind === 'H' && s.domain.rosette !== 7 ? cap.plan(dev, s) : (void s.raw, void s.fast, 0)) }, /it reads s\.domain\.rosette/);
  // the device: more than the three facts; a view where it says none; none where it says a view
  fails({ plan: (dev, s) => { void dev.tablet; return cap.plan(dev, s); } }, /it reads dev\.tablet: of a view a lever reads isPhone, isTouch, gpuClass and no more/);
  fails({ plan: (dev, s) => { void dev.formFactor; return cap.plan(dev, s); } }, /it reads dev\.formFactor/);
  assert.deepEqual(proveCap({ plan: (dev, s) => { void dev.tablet; return cap.plan(dev, s); } }, { forms: true }).devReads, ['isPhone', 'tablet']);
  fails({ entry: { dev: 'none' }, legacy: ({ raw, fast }) => Math.min(raw, fast ? 6 : 8), plan: (dev, s) => { void dev.isTouch; return Math.min(s.raw, s.fast ? 6 : 8); } }, /its dev is 'none' and it reads dev\.isTouch/);
  fails({ legacy: ({ raw, fast }) => Math.min(raw, fast ? 6 : 8), plan: (dev, s) => Math.min(s.raw, s.fast ? 6 : 8) }, /its dev is 'dev' and it reads nothing of the device: say 'none'/);
  assert.equal(proveCap({ entry: { dev: 'none' }, legacy: ({ raw, fast }) => Math.min(raw, fast ? 6 : 8), plan: (dev, s) => Math.min(s.raw, s.fast ? 6 : 8) }).cells, 6);
  // a write to s
  fails({ plan: (dev, s) => { s.raw = 1; return cap.plan(dev, s); } }, /throws TypeError: a plan function writes nothing but out/);
  // an entry that is not whole, a legacy function that is not there
  fails({ entry: { edges: { raw: [0, 4, 8] } } }, /it reads fast and has no edge for it/);
  throwsWith(() => proveLever({ name: 'cap', entry: cap.entry, plan: cap.plan, legacy: undefined }), /the legacy module exports no function of that name/);
  // In a part of the grid (plan-mutate's first pass) what only a whole grid can say is left out; a difference is not.
  assert.equal(proveCap({ entry: { reads: ['raw', 'fast', 'tier'], edges: { ...cap.entry.edges, tier: [0, 1] } } }, { quick: 50 }).part, true);
  fails({ plan: (dev, s) => cap.plan(dev, s) + 1 }, /the plan is not the old lines on 50 of them/, { quick: 50 });
});

test('a lever is not proven: the second view is tried under all six names, and a lever of several values writes every field at every call', () => {
  const two = {
    entry: { from: 'src/fluid-gl.js:1136', dev: 'dev', when: 'load', reads: ['on', 'devGl', 'devGl.gpuClass'], edges: { on: [true, false] }, odd: '' },
    legacy: ({ gpuClass, glGpuClass, on }) => (gpuClass === 'mobile_low' || glGpuClass === 'mobile_low') && on === true,
    plan: (dev, s) => (dev.gpuClass === 'mobile_low' || s.devGl.gpuClass === 'mobile_low') && s.on === true,
  };
  const r = proveLever({ name: 'two', ...two });
  assert.deepEqual([r.cells, r.reads, r.devReads], [18 * 6 * 2, ['devGl', 'devGl.gpuClass', 'on'], ['gpuClass']]);
  // a plan that goes wrong for one name of the second view alone, on one row
  for (const name of CLASS_NAMES) {
    throwsWith(() => proveLever({ name: 'two', ...two, plan: (dev, s) => (s.devGl.gpuClass === name && dev.gpuClass === 'tablet_high' && dev.isPhone ? 'wrong' : two.plan(dev, s)) }),
      new RegExp(`the plan is not the old lines on 2 of them\\. The first:\\n {2}phone:tablet_high, \\{ devGl: '${name}', on: true \\}`));
  }
  // the second view's flags are the row's
  assert.equal(proveLever({ name: 'two', ...two, entry: { ...two.entry, reads: [...two.entry.reads, 'devGl.isPhone'] }, plan: (dev, s) => { assert.equal(s.devGl.isPhone, dev.isPhone); return two.plan(dev, s); } }).cells, 216);
  // of s.devGl too, a lever reads the three facts and no more (but in the wave after)
  const formRead = { ...two.entry, reads: [...two.entry.reads, 'devGl.formFactor'] }, formPlan = (dev, s) => (s.devGl.formFactor === 'never' ? 0 : two.plan(dev, s));
  throwsWith(() => proveLever({ name: 'two', ...two, entry: formRead, plan: formPlan }), /it reads s\.devGl\.formFactor: of a view a lever reads isPhone, isTouch, gpuClass and no more in this wave, of s\.devGl too/);
  assert.equal(proveLever({ name: 'two', ...two, entry: formRead, plan: formPlan, forms: true }).cells, 216);
  // A lever of dev 'none' that reads s.devGl meets the device's flags there: it is tried under each pair of them.
  const glOnly = { from: 'src/fluid-gl.js:1136', dev: 'none', when: 'load', reads: ['devGl', 'devGl.gpuClass', 'devGl.isTouch'], edges: {}, odd: '' };
  const glLegacy = ({ glGpuClass, isTouch }) => (glGpuClass === 'tablet_high' || isTouch ? 1 : 0);
  assert.equal(proveLever({ name: 'gl', entry: glOnly, legacy: glLegacy, plan: (dev, s) => (s.devGl.gpuClass === 'tablet_high' || s.devGl.isTouch ? 1 : 0) }).cells, 3 * 6);
  throwsWith(() => proveLever({ name: 'gl', entry: glOnly, legacy: glLegacy, plan: (dev, s) => (s.devGl.gpuClass === 'tablet_high' ? 1 : 0) + (s.devGl.isTouch ? 7 : 0) }),
    /the plan is not the old lines on 12 of them\. The first:\n {2}tablet:desktop_high, \{ devGl: 'desktop_high' \}/);

  const several = {
    entry: { from: 'src/fluid-gl-step.js:792-849', dev: 'devNow', when: 'frame', reads: ['tier'], edges: { tier: [0, 1, 2, 3] }, odd: '' },
    legacy: ({ isPhone, tier }) => ({ iters: isPhone ? 4 : 8, half: tier >= 1 }),
    plan: (dev, s, out) => { out.iters = dev.isPhone ? 4 : 8; out.half = s.tier >= 1; return out; },
  };
  assert.equal(proveLever({ name: 'several', ...several }).cells, 72);
  throwsWith(() => proveLever({ name: 'several', ...several, plan: (dev, s, out) => { out.iters = dev.isPhone ? 4 : 8; if (s.tier >= 1) out.half = true; else if (out.half === undefined) out.half = false; return out; } }),
    /a field is not written at every call/);
  throwsWith(() => proveLever({ name: 'several', ...several, plan: (dev, s, out) => { out.iters = dev.isPhone ? 4 : 8; out.half = s.tier >= 1; out.more = 1; return out; } }), /the plan is not the old lines on 72 of them/);
  throwsWith(() => proveLever({ name: 'several', ...several, plan: (dev, s, out) => { out.iters = dev.isPhone ? 4 : 8; out.half = s.tier > 1; return out; } }), /\{ tier: 1 \}\n\s+the old lines: \{ iters: 8, half: true \}\n\s+the plan:\s+\{ iters: 8, half: false \}/);
  // A field written at some calls only fails where the old lines give it at some calls only as well, whatever the
  // order of the cells: here the grid's last cell alone writes it, so no record kept from a cell before has it.
  const lastOnly = (dev, tier) => dev.isPhone && dev.gpuClass === 'unknown' && tier === 3;
  throwsWith(() => proveLever({
    name: 'several', ...several,
    legacy: ({ isPhone, gpuClass, tier }) => { const r = { iters: isPhone ? 4 : 8 }; if (lastOnly({ isPhone, gpuClass }, tier)) r.half = true; return r; },
    plan: (dev, s, out) => { out.iters = dev.isPhone ? 4 : 8; if (lastOnly(dev, s.tier)) out.half = true; return out; },
  }), /a field is not written at every call: the plan writes \{ iters \} \(first at desktop:desktop_high, \{ tier: 0 \}\) and \{ half, iters \} \(first at phone:unknown, \{ tier: 3 \}\)/);
  // a record kept from another call is not read: here as memory, under a test of its kind that a marker would pass
  throwsWith(() => proveLever({ name: 'several', ...several, plan: (dev, s, out) => { out.iters = typeof out.iters === 'number' ? out.iters : (dev.isPhone ? 4 : 8); out.half = s.tier >= 1; return out; } }),
    /a field is not written at every call, or out is read/);
  assert.equal(sameValue({ a: 1, b: [1, { c: NaN }] }, { b: [1, { c: NaN }], a: 1 }), true);
  [[new Set([1, 2]), new Set([1, 2])], [new Map([['a', { b: 1 }]]), new Map([['a', { b: 1 }]])], [new Float32Array([1, 2]), new Float32Array([1, 2])]].forEach(([a, b], i) => assert.equal(sameValue(a, b), true, `the same, pair ${i}`));
  [[0, -0], [{ a: 1 }, { a: 1, b: undefined }], [[1, 2], { 0: 1, 1: 2 }], [{ a: 1 }, null], [1, '1'], [{ a: { b: 1 } }, { a: { b: 2 } }],
    [new Set([1]), new Set([2])], [new Set([1]), new Set([1, 2])], [new Map([[1, 1]]), new Map()], [new Map([[1, 1]]), new Map([[1, 2]])], [new Map([[1, 1]]), new Map([[2, 1]])],
    [new Set([1]), new Map([[1, 1]])], [new Float32Array([1]), { 0: 1 }], [new Float32Array([1]), new Float64Array([1])], [Object.create(null), {}]].forEach(([a, b], i) => assert.equal(sameValue(a, b), false, `not the same, pair ${i}`));
  // a lever whose value is a Set is set against the old lines entry by entry
  throwsWith(() => proveCap({ plan: (dev, s) => new Set([s.raw, s.fast, dev.isPhone]), legacy: ({ raw, fast, isPhone }) => new Set([raw, fast, !isPhone]) }), /the plan is not the old lines on 108 of them/);
  // and in order: the same entries in another order are another Set or Map, for a walk over it meets them in that order
  // (step 0's second review, R3: a Set compared in any order passed every test)
  [[new Set([1, 2]), new Set([2, 1])], [new Map([[1, 1], [2, 2]]), new Map([[2, 2], [1, 1]])], [new Set([{ a: 1 }, { b: 2 }]), new Set([{ b: 2 }, { a: 1 }])]].forEach(([a, b], i) => assert.equal(sameValue(a, b), false, `another order, pair ${i}`));
  throwsWith(() => proveCap({ plan: (dev, s) => new Set([s.fast, s.raw, dev.isPhone]), legacy: ({ raw, fast, isPhone }) => new Set([raw, fast, isPhone]) }), /the plan is not the old lines on 108 of them/);
});

// ---- 7. the spoilings ---------------------------------------------------------------------------------------------------

test('the spoilings: each kind is made, each has an id of its own, and nothing that is no code is touched', () => {
  const text = [
    '// a comment: 7 && 8 || \'no\' < 3 ? true : false',
    'import { X } from \'./device-profile.js\';',
    'export const BASE = \'df5c945\';',
    'const RE = /a < 3 && b || 4/;',
    'export function lever(dev, s) {',
    '  const { isPhone } = dev, label = `not ${1 < 2 ? 3 : 4} here || there`;',
    '  if (s.tier >= 2 && !isPhone) return Math.min(4, s.raw);',
    '  return s.kind === \'H\' ? (s.fast ? 6 : 8.50) : (s.wide || s.tall ? 1.2e6 : 0);',
    '}',
    'export const helper = (a, b = 0.5) => a ?? b;',
    'export const LEVERS = Object.freeze({ lever: { from: \'src/a.js:1\', dev: \'dev\', when: \'frame\', reads: [\'tier\'], edges: { tier: [0, 1, 2] }, odd: \'\' } });',
  ].join('\n');
  const all = spoilingsOf(text), ids = all.map((s) => s.id);
  assert.equal(new Set(ids).size, ids.length, 'every id once');
  const want = [
    'lever: 2 -> 3 #1', 'lever: 2 -> 1 #1', 'lever: >= -> > #1', 'lever: >= -> <= #1', 'lever: && -> || #1', 'lever: ! dropped #1', 'lever: if turned round #1',
    'lever: Math.min -> Math.max #1', 'lever: 4 -> 5 #1', 'lever: 4 -> 3 #1', 'lever: === -> !== #1', 'lever: \'H\' -> \'H~\' #1',
    'lever: ?: turned round #1', 'lever: ?: turned round #2', 'lever: ?: turned round #3', 'lever: 6 -> 7 #1', 'lever: 6 -> 5 #1', 'lever: 8.50 -> 8.51 #1', 'lever: 8.50 -> 8.49 #1',
    'lever: || -> && #1', 'lever: || -> ?? #1', 'lever: 1.2e6 -> 1.3e6 #1', 'lever: 1.2e6 -> 1.1e6 #1', 'lever: 0 -> 1 #1', 'lever: 0 -> (-1) #1',
    'helper: 0.5 -> 0.6 #1', 'helper: 0.5 -> 0.4 #1', 'helper: ?? -> || #1',
  ];
  assert.deepEqual([...ids].sort(), [...want].sort());
  // Each spoiled copy differs from the text in its own place alone, and parses.
  for (const s of all) {
    const copy = spoiled(text, s);
    assert.equal(copy.slice(0, s.from), text.slice(0, s.from), s.id);
    assert.equal(copy.slice(s.from + s.text.length), text.slice(s.to), s.id);
    assert.notEqual(copy, text, s.id);
    assert.deepEqual([s.line, s.col], [placeOf(text, s.from).line, placeOf(text, s.from).col]);
    assert.doesNotThrow(() => new Function(copy.replace(/^import .*$/m, '').replace(/export /g, '')), `${s.id}: ${copy.split('\n')[s.line - 1]}`);
  }
  const by = (id) => spoiled(text, all.find((s) => s.id === id)).split('\n');
  assert.equal(by('lever: if turned round #1')[6], '  if (!(s.tier >= 2 && !isPhone)) return Math.min(4, s.raw);');
  assert.equal(by('lever: ?: turned round #1')[7], '  return s.kind === \'H\' ? (s.wide || s.tall ? 1.2e6 : 0) : (s.fast ? 6 : 8.50);');
  assert.equal(by('lever: ?: turned round #2')[7], '  return s.kind === \'H\' ? (s.fast ? 8.50 : 6) : (s.wide || s.tall ? 1.2e6 : 0);');
  assert.equal(by('lever: ?: turned round #3')[7], '  return s.kind === \'H\' ? (s.fast ? 6 : 8.50) : (s.wide || s.tall ? 0 : 1.2e6);');
  assert.equal(by('lever: ! dropped #1')[6], '  if (s.tier >= 2 && isPhone) return Math.min(4, s.raw);');
  assert.equal(by('lever: 0 -> (-1) #1')[7], '  return s.kind === \'H\' ? (s.fast ? 6 : 8.50) : (s.wide || s.tall ? 1.2e6 : (-1));');
  // `||` becomes `??` only where it stands alone: beside another `||` or `&&` it would not parse.
  const chained = spoilingsOf('export const f = (a, b, c) => (a || b || c) && (a || b) && [a || b, a && b || c];\n').map((s) => s.id);
  assert.equal(chained.filter((id) => id.includes('|| -> ??')).length, 2);
  assert.equal(chained.filter((id) => id.includes('|| -> &&')).length, 5);
  // A ternary inside a ternary, an optional chain and a nullish default are told apart.
  const nested = spoilingsOf('export const g = (a, b) => (a?.x ?? b ? (b ? 1 : 2) : a ? 3 : 4);\n');
  assert.deepEqual(nested.filter((s) => s.kind === 'branch').map((s) => spoiled('export const g = (a, b) => (a?.x ?? b ? (b ? 1 : 2) : a ? 3 : 4);\n', s).trim()), [
    'export const g = (a, b) => (a?.x ?? b ? a ? 3 : 4 : (b ? 1 : 2));', 'export const g = (a, b) => (a?.x ?? b ? (b ? 2 : 1) : a ? 3 : 4);', 'export const g = (a, b) => (a?.x ?? b ? (b ? 1 : 2) : a ? 4 : 3);',
  ]);
  assert.deepEqual(movedNumbers('0.40'), ['0.41', '0.39']);
  assert.deepEqual(movedNumbers('8'), ['9', '7']);
  assert.deepEqual(movedNumbers('12.0e6'), ['12.1e6', '11.9e6']);
  assert.deepEqual(movedNumbers('1.'), ['2.', '0.'].map((x) => x.replace('.', '')));
  assert.deepEqual(movedNumbers('.5'), ['0.6', '0.4']);
  assert.deepEqual(movedNumbers('0'), ['1', '(-1)']);
  assert.deepEqual(movedNumbers('1e-9'), ['2e-9', '0e-9']);
  assert.deepEqual(movedNumbers('0x10'), []);
});

test('the spoilings of the fixture: every kind, each in a lever, each a module that loads; and the list of those that change nothing reads', async (t) => {
  const all = spoilingsOf(planText);
  assert.ok(all.length >= 130, `${all.length} spoilings`);
  for (const kind of ['number', 'string', 'boolean', 'comparison', 'logic', 'not', 'min-max', 'branch']) assert.ok(all.some((s) => s.kind === kind), `no spoiling of the kind ${kind}`);
  assert.deepEqual([...new Set(all.map((s) => s.fn))].sort(), ['bloomLevels', 'gridDisplayFilter', 'movingLeastNext']);
  assert.ok(!all.some((s) => planText.slice(s.from, s.to).includes('df5c945') || /src\/fluid-gl\.js/.test(s.was)), 'BASE and LEVERS are left alone');
  // Every spoiled copy is a module that loads: none is cut where it does not parse.
  const dir = scratch(t);
  for (let i = 0; i < all.length; i++) await assert.doesNotReject(loadVariant(dir, `plan-s${i}.js`, spoiled(planText, all[i])), `${all[i].id} does not load`);
  const listed = changesNothingOf(read(TEST)), ids = new Set(all.map((s) => s.id));
  assert.equal(Object.keys(listed).length, 11);
  for (const id of Object.keys(listed)) assert.ok(ids.has(id), `the fixture lists ${id}, which is no spoiling`);
  assert.deepEqual(changesNothingOf('import test from \'node:test\';\n'), {});
  throwsWith(() => changesNothingOf('export const CHANGES_NOTHING = { \'a: 1 -> 2 #1\': \'\' };'), /has no reason/);
  throwsWith(() => changesNothingOf('export const CHANGES_NOTHING = { \'a: 1 -> 2 #1\': };'), /does not read/);
});

// ---- 8. the commands ----------------------------------------------------------------------------------------------------

test('plan-space lists the fixture: its levers, one lever folded, one device, the odd ones, the cells nothing reaches', () => {
  const list = run(['tools/plan-space.mjs', '--dir', 'test/fixtures/plan/src']);
  assert.equal(list.status, 0, list.err);
  assert.match(list.out, /plan-fixture\.js\s+3 levers: at load 0, at a view 1, in a frame 2, at an event 0; odd 1\n\s+bloomLevels, gridDisplayFilter, movingLeastNext/);
  assert.match(list.out, /1 plan module in test\/fixtures\/plan\/src\/, 3 levers/);
  assert.match(list.out, /the plan's share of the by-case census: \d+ of \d+ places \(\d+%\)/);
  const src = run(['tools/plan-space.mjs', '--json']);
  assert.equal(src.status, 0, src.err);
  const j = JSON.parse(src.out);
  assert.equal(j.dir, 'src');
  for (const m of j.modules) assert.deepEqual(m.faults, [], `${m.name} breaks a rule`);
  assert.equal(j.census.plan + j.census.engines > 600, true);

  const lever = run(['tools/plan-space.mjs', '--dir', 'test/fixtures/plan/src', '--lever', 'bloomLevels']);
  assert.equal(lever.status, 0, lever.err);
  assert.match(lever.out, /^bloomLevels {3}test\/fixtures\/plan\/src\/plan-fixture\.js {3}from src\/fluid-gl\.js:1975-1981 at df5c945 {3}dev: devNow {3}when: frame\n {2}reads {3}tierR, wPx, hPx, powerVrDR, tabletHeavyR, deskHeavyR\n/);
  assert.match(lever.out, /3456 cells: 18 rows x 4 tierR x 6 wPx x 1 hPx x 2 powerVrDR x 2 tabletHeavyR x 2 deskHeavyR/);
  assert.match(lever.out, /\n {2}desktop:desktop_high, tablet:desktop_high\n {4}wPx 5900 \| 6000 \| 6100 \| 11900 \| 12000\n {6}powerVrDR false\n {8}tabletHeavyR false\n {10}deskHeavyR false -> 3\n {10}deskHeavyR true -> 2\n {8}tabletHeavyR true -> 2\n {6}powerVrDR true -> 1\n {4}wPx 12100 -> 0\n/);
  assert.match(lever.out, /\n {2}phone:desktop_high\n/);
  // (what it prints is what the function gives: one cell asked here)
  assert.equal(fixturePlan.bloomLevels(DEVICE_ROWS[0].view, { tierR: 0, wPx: 5900, hPx: 1000, powerVrDR: false, tabletHeavyR: false, deskHeavyR: false }), 3);
  const folded = foldedValues(fixturePlan.gridDisplayFilter, fixturePlan.LEVERS.gridDisplayFilter);
  assert.equal(folded.filter((l) => /^ {2}\S/.test(l)).length, 2, 'two groups of rows: the weak class, and the others');
  assert.ok(folded.includes('  desktop:mobile_low, tablet:mobile_low, phone:mobile_low'));

  const device = run(['tools/plan-space.mjs', '--dir', 'test/fixtures/plan/src', '--device', 'phone:mobile_low']);
  assert.equal(device.status, 0, device.err);
  assert.match(device.out, /^phone:mobile_low {3}\(a device that can be: its card Mali-G78; its class goes from tier 2 to 2\)/);
  assert.match(device.out, /bloomLevels\s+tierR 0, 1: one of 3: 0 , 1 , 2 {3}\(no level of this class\)\n\s+tierR 2, 3: 0\n/);
  assert.match(run(['tools/plan-space.mjs', '--dir', 'test/fixtures/plan/src', '--device', 'desktop:unknown']).out, /only a test or a tool makes this row/);
  const row = onRow(fixturePlan.bloomLevels, fixturePlan.LEVERS.bloomLevels, DEVICE_ROWS.find((r) => r.id === 'phone:mobile_low'));
  assert.deepEqual([row.level, row.fixed, row.levels.map((l) => l.values.length)], ['tierR', false, [3, 3, 1, 1]]);
  assert.equal(levelOf(gridOf(fixturePlan.LEVERS.gridDisplayFilter)), '');

  const odd = run(['tools/plan-space.mjs', '--dir', 'test/fixtures/plan/src', '--odd']);
  assert.match(odd.out, /^bloomLevels {3}test\/fixtures\/plan\/src\/plan-fixture\.js {3}from src\/fluid-gl\.js:1975-1981\n {4}the arm that gives 2 names three classes/);
  assert.match(odd.out, /\n1 odd lever of 3\n$/);

  const un = run(['tools/plan-space.mjs', '--dir', 'test/fixtures/plan/src', '--unreachable']);
  assert.match(un.out, /bloomLevels\s+3456 cells: 1536 in 8 rows that cannot be, 1056 at a tierR outside the class's tiers\n {4}desktop:desktop_high: tierR 1, 2, 3 \(its class goes from 0 to 0\)/);
  assert.match(un.out, /gridDisplayFilter\s+3888 cells: 1728 in 8 rows that cannot be; it has no level/);
  const u = unreachableOf(fixturePlan.LEVERS.bloomLevels);
  assert.deepEqual([u.cells, u.dressed, u.level, u.rows.length], [3456, 8 * 192, 1056, 8]);
  // (counted here by hand: of the ten rows that can be, the levels of 0 to 3 that lie outside each class's tiers)
  const outside = DEVICE_ROWS.filter((r) => r.can).reduce((n, r) => n + [0, 1, 2, 3].filter((v) => v < r.tiers.floor || v > r.tiers.extreme).length, 0);
  assert.equal(u.level, outside * (3456 / 18 / 4));

  // what it refuses
  for (const [args, re] of [[['--lever', 'nosuch'], /no lever nosuch/], [['--device', 'nosuch'], /no row nosuch/], [['--nosuch'], /unknown argument/], [['--lever'], /needs a value/], [['--odd', '--unreachable'], /one at a time/], [['--expect-none'], /goes with --diff/], [['--dir', '../elsewhere'], /not a folder of this tree/], [['--diff', 'no-such-commit'], /git knows no commit|no git/]]) {
    const r = run(['tools/plan-space.mjs', '--dir', 'test/fixtures/plan/src', ...args]);
    assert.equal(r.status, 2, args.join(' '));
    assert.match(r.err, re, args.join(' '));
  }
  assert.match(run(['tools/plan-space.mjs', '--help']).out, /plan-space\.mjs — the plan, listed/);
});

test('plan-space --diff: a cell that another version of a lever moves is printed, and --expect-none ends with 1', (t) => {
  // The library first: two versions of one lever, of which the second moves one cell and reads one edge value more.
  const before = { entry: cap.entry, fn: cap.plan };
  const after = { entry: { ...cap.entry, edges: { raw: [0, 4, 8, 9], fast: [false, true] } }, fn: (dev, s) => (s.raw === 8 && s.fast && dev.gpuClass === 'tablet_high' && !dev.isPhone && dev.isTouch ? 7 : cap.plan(dev, s)) };
  const same = diffLever(before, before);
  assert.deepEqual([same.cells, same.count, same.drawn], [108, 0, false]);
  const d = diffLever(before, after);
  assert.deepEqual([d.cells, d.count], [18 * 4 * 2, 1], 'the values of both versions\' edges are tried');
  assert.deepEqual(d.differ, [{ row: 'tablet:tablet_high', s: { raw: 8, fast: true }, before: '6', after: '7' }]);
  assert.equal(diffLever(before, after, { max: 50 }).drawn, true);

  // The command, in a repository of its own: the fixture committed, then one number of one lever changed.
  const dir = scratch(t), git = (...args) => spawnSync('git', ['-C', dir, '-c', 'user.name=plan-space test', '-c', 'user.email=test@example.invalid', '-c', 'commit.gpgsign=false', '-c', 'core.hooksPath=/dev/null', ...args], { encoding: 'utf8' });
  if (git('init', '-q').status !== 0) { t.diagnostic('git could not make a repository here: the command was not tried'); return; }
  for (const f of ['package.json', 'tools/plan-space.mjs', 'tools/lib/plan-proof.mjs', 'tools/lib/by-case.mjs', 'src/device-profile.js', PLAN, 'test/fixtures/plan/src/device-profile.js']) {
    fs.mkdirSync(path.dirname(path.join(dir, f)), { recursive: true });
    fs.copyFileSync(path.join(root, f), path.join(dir, f));
  }
  git('add', '-A');
  assert.equal(git('commit', '-q', '-m', 'the fixture').status, 0);
  const diff = (...more) => run(['tools/plan-space.mjs', '--dir', 'test/fixtures/plan/src', '--diff', 'HEAD', ...more], { cwd: dir });
  const none = diff('--expect-none');
  assert.equal(none.status, 0, none.err + none.out);
  assert.match(none.out, /3 levers in both, \d+ cells: no cell differs; 0 added, 0 gone/);
  // the weak class at tier 2 keeps its bloom where the picture is small: 3 rows by 2 widths by the 8 of three booleans
  assert.ok(planText.includes('(tierR >= 2 && gpuClassNow === \'mobile_low\')'));
  fs.writeFileSync(path.join(dir, PLAN), planText.replace('(tierR >= 2 && gpuClassNow === \'mobile_low\')', '(tierR >= 3 && gpuClassNow === \'mobile_low\')').replace('export function gridDisplayFilter(', 'export function gridFilter(').replace('  gridDisplayFilter: {', '  gridFilter: {'));
  const moved = diff('--expect-none');
  assert.equal(moved.status, 1, moved.err + moved.out);
  assert.match(moved.out, /gone: {3}plan-fixture\.js:gridDisplayFilter\nadded: {2}plan-fixture\.js:gridFilter\n/);
  assert.match(moved.out, /plan-fixture\.js:bloomLevels: 48 of 3456 cells differ\n {4}desktop:mobile_low, \{ tierR: 2, wPx: 5900, hPx: 1000, powerVrDR: false, tabletHeavyR: false, deskHeavyR: false \}: {2}0 {2}-> {2}2\n/);
  assert.match(moved.out, /2 levers in both, \d+ cells: 48 differ in 1 lever; 1 added, 1 gone/);
  assert.equal(diff().status, 0, 'without --expect-none it lists and ends with 0');
  const asJson = JSON.parse(diff('--json').out);
  assert.deepEqual([asJson.diff.differ, asJson.diff.added, asJson.diff.gone], [48, ['plan-fixture.js:gridFilter'], ['plan-fixture.js:gridDisplayFilter']]);

  // What no cell can compare is said and counted: a module with no LEVERS (as src/plan-pattern.js is), by its code,
  // its comments aside; and a value a module exports that is no function.
  const SHAPES = 'test/fixtures/plan/src/plan-shapes.js', shapesText = 'import { GPU_CLASSES } from \'./device-profile.js\';\n// the shapes\nexport const SHAPES = Object.freeze([\'disc\', \'uhp\']);\nexport function shapeOf(i) { return SHAPES[i % SHAPES.length] + GPU_CLASSES.length; }\n';
  fs.writeFileSync(path.join(dir, PLAN), planText);
  fs.writeFileSync(path.join(dir, SHAPES), shapesText);
  git('add', '-A');
  assert.equal(git('commit', '-q', '-m', 'a module with no LEVERS').status, 0);
  assert.equal(diff('--expect-none').status, 0);
  fs.writeFileSync(path.join(dir, SHAPES), shapesText.replace('// the shapes\n', '// the shapes, said otherwise\n\n').replace('{ return', '{  return'));
  const comment = diff('--expect-none');
  assert.equal(comment.status, 0, `a comment and a blank are no change: ${comment.out}${comment.err}`);
  fs.writeFileSync(path.join(dir, SHAPES), shapesText.replace('i % SHAPES.length', '(i + 1) % SHAPES.length'));
  const code = diff('--expect-none');
  assert.equal(code.status, 1, code.out + code.err);
  assert.match(code.out, /NOT COMPARED, no cells to set against each other: plan-shapes\.js: no LEVERS, and its code changed\n/);
  assert.match(code.out, /3 levers in both, \d+ cells: no cell differs; 0 added, 0 gone; 0 values changed; 1 module changed that no cell compares/);
  assert.equal(diff().status, 0);
  fs.rmSync(path.join(dir, SHAPES));
  assert.match(diff('--expect-none').out, /plan-shapes\.js: gone, which had no levers/);
  fs.writeFileSync(path.join(dir, SHAPES), shapesText);
  fs.writeFileSync(path.join(dir, PLAN), planText.replace('export const CLASS_COUNT = GPU_CLASSES.length;', 'export const CLASS_COUNT = GPU_CLASSES.length + 1;'));
  const value = diff('--expect-none');
  assert.equal(value.status, 1, value.out + value.err);
  assert.match(value.out, /value plan-fixture\.js:CLASS_COUNT: 5 {2}-> {2}6\n/);
  assert.deepEqual(JSON.parse(diff('--json').out).diff.values, [{ value: 'plan-fixture.js:CLASS_COUNT', before: '5', after: '6' }]);

  // What a reader of an exported value could tell, --diff tells (exportText): a table's keys and a Map's entries in
  // another order (a walk over them takes the first that matches), and a rule inside a table, by its text. And in a
  // module with no LEVERS, a line end where it ends a statement: `return` with its value on the next line, or a comment
  // that holds a line end between them, gives undefined. (Step 0's second review, R2: each of these went through.)
  const TABLES = 'export const ORDER = Object.freeze({ mobile_low: 2, mobile_mid: 1 });\nexport const RULES = Object.freeze([Object.freeze({ when: (d) => d.isPhone, v: 1 })]);\nexport const BY = new Map([[\'a\', 1], [\'b\', 2]]);\n';
  const KINDS = 'test/fixtures/plan/src/plan-kinds.js', kindsOf = (body) => `import { GPU_CLASSES } from './device-profile.js';\nexport function kindOf(i) {\n  ${body}\n}\n`, RETURN = 'return GPU_CLASSES[i % 5];';
  const both = (tables, kinds) => { fs.writeFileSync(path.join(dir, PLAN), planText + tables); fs.writeFileSync(path.join(dir, KINDS), kindsOf(kinds)); };
  both(TABLES, RETURN);
  git('add', '-A');
  assert.equal(git('commit', '-q', '-m', 'three tables, and a module that returns').status, 0);
  assert.equal(diff('--expect-none').status, 0);
  for (const [tables, kinds, re] of [
    [TABLES.replace('{ mobile_low: 2, mobile_mid: 1 }', '{ mobile_mid: 1, mobile_low: 2 }'), RETURN, /\nvalue plan-fixture\.js:ORDER: \{ "mobile_low": 2, "mobile_mid": 1 \} {2}-> {2}\{ "mobile_mid": 1, "mobile_low": 2 \}\n/],
    [TABLES.replace('(d) => d.isPhone', '(d) => d.isTouch'), RETURN, /\nvalue plan-fixture\.js:RULES: \[\{ "when": \[function when\] \(d\) => d\.isPhone, "v": 1 \}\] {2}-> {2}\[\{ "when": \[function when\] \(d\) => d\.isTouch, "v": 1 \}\]\n/],
    [TABLES.replace('new Map([[\'a\', 1], [\'b\', 2]])', 'new Map([[\'b\', 2], [\'a\', 1]])'), RETURN, /\nvalue plan-fixture\.js:BY: Map \{ "a" => 1, "b" => 2 \} {2}-> {2}Map \{ "b" => 2, "a" => 1 \}\n/],
    [TABLES, 'return\n    GPU_CLASSES[i % 5];', /\nNOT COMPARED, no cells to set against each other: plan-kinds\.js: no LEVERS, and its code changed\n/],
    [TABLES, 'return /*\n    */ GPU_CLASSES[i % 5];', /\nNOT COMPARED, no cells to set against each other: plan-kinds\.js: no LEVERS, and its code changed\n/],
  ]) {
    both(tables, kinds);
    const r = diff('--expect-none');
    assert.equal(r.status, 1, `${kinds} ${tables}: ${r.out}${r.err}`);
    assert.match(r.out, re);
    assert.match(r.out, /; 1 value changed; 0 modules changed|; 0 values changed; 1 module changed/);
  }
  // None of these is a change: the same values written otherwise; a comment within a line; blank lines, the spacing
  // within a line, and a comment at a line's end.
  for (const [tables, kinds] of [
    [TABLES.replace('{ mobile_low: 2, mobile_mid: 1 }', '{\n  mobile_low: 2,\n  mobile_mid: 1,\n}').replace('[[\'a\', 1], [\'b\', 2]]', '[["a", 1],   ["b", 2]]'), 'return /* the class */ GPU_CLASSES[i % 5];'],
    [TABLES.replace('{ when:', '{\n  when:'), '\n\n  return  GPU_CLASSES[i  %  5]; // the class\n'],
  ]) {
    both(tables, kinds);
    const r = diff('--expect-none');
    assert.equal(r.status, 0, `${kinds} ${tables}: ${r.out}${r.err}`);
    assert.match(r.out, /; 0 values changed; 0 modules changed that no cell compares\n$/);
  }
  // (a function inside a table is its text: written otherwise, even by a blank, it is told, and a lane says why)
  both(TABLES.replace('(d) => d.isPhone', '(d) =>  d.isPhone'), RETURN);
  assert.match(diff('--expect-none').out, /\nvalue plan-fixture\.js:RULES: .* {2}-> {2}.*\(d\) => {2}d\.isPhone/);

  // Step 0's second review, R3: two sentences of the mends that no test held. An exported record is compared by its
  // values, not by its keys alone: a value changed under the same key, in a table and in a record inside a list.
  for (const [tables, re] of [
    [TABLES.replace('mobile_low: 2', 'mobile_low: 3'), /\nvalue plan-fixture\.js:ORDER: \{ "mobile_low": 2, "mobile_mid": 1 \} {2}-> {2}\{ "mobile_low": 3, "mobile_mid": 1 \}\n/],
    // (shown from a little before the first place the two part)
    [TABLES.replace('v: 1 })', 'v: 2 })'), /\nvalue plan-fixture\.js:RULES: … \[function when\] \(d\) => d\.isPhone, "v": 1 \}\] {2}-> {2}… \[function when\] \(d\) => d\.isPhone, "v": 2 \}\]\n/],
  ]) {
    both(tables, RETURN);
    const r = diff('--expect-none');
    assert.equal(r.status, 1, r.out + r.err);
    assert.match(r.out, re);
  }
  // And a module with no LEVERS keeps its strings, templates and regular expressions as they are: their spacing too.
  const LITERALS = 'test/fixtures/plan/src/plan-literals.js', STR = '\'one  of\'', TPL = '`${1}  of`', RE = '/^1  2$/';
  const literalsOf = (str, tpl, re) => `export function said(i) {\n  return ${str} + ${tpl} + String(${re}.test(String(i)));\n}\n`;
  both(TABLES, RETURN);
  fs.writeFileSync(path.join(dir, LITERALS), literalsOf(STR, TPL, RE));
  git('add', '-A');
  assert.equal(git('commit', '-q', '-m', 'a module of literals').status, 0);
  assert.equal(diff('--expect-none').status, 0);
  for (const literals of [[STR.replace('  ', ' '), TPL, RE], [STR, TPL.replace('  ', ' '), RE], [STR, TPL, RE.replace('  ', ' ')]]) {
    fs.writeFileSync(path.join(dir, LITERALS), literalsOf(...literals));
    const r = diff('--expect-none');
    assert.equal(r.status, 1, `${literals.join(' ')}: ${r.out}${r.err}`);
    assert.match(r.out, /\nNOT COMPARED, no cells to set against each other: plan-literals\.js: no LEVERS, and its code changed\n/);
  }
});

test('exportText: a value a plan module exports as text, the same only where nothing that walks it can tell two apart', () => {
  const same = [
    [{ a: 1, b: [1, { c: NaN }] }, { a: 1, b: [1, { c: NaN }] }], [new Map([['a', { b: 1 }]]), new Map([['a', { b: 1 }]])], [new Set([1, 'x']), new Set([1, 'x'])],
    [Object.freeze({ when: (d) => d.isPhone }), { when: (d) => d.isPhone }], [/a+b/g, /a+b/g], [new Float32Array([1, 2]), new Float32Array([1, 2])], [[1, , 3], [1, , 3]], // eslint-disable-line no-sparse-arrays
  ];
  same.forEach(([a, b], i) => assert.equal(exportText(a), exportText(b), `the same, pair ${i}`));
  const apart = [
    [{ a: 1, b: 2 }, { b: 2, a: 1 }], [new Map([[1, 1], [2, 2]]), new Map([[2, 2], [1, 1]])], [new Set([1, 2]), new Set([2, 1])],
    [{ when: (d) => d.isPhone }, { when: (d) => d.isTouch }], [{ when: (d) => d.isPhone }, { when: (e) => e.isPhone }], [0, -0], ['a b', 'a  b'], [1, '1'], [1, 1n], [undefined, 'undefined'], [null, 'null'],
    [[1, , 3], [1, undefined, 3]], [/a/g, /a/i], [new Float32Array([1]), new Float64Array([1])], [new Float32Array([1]), { 0: 1 }], [Object.create(null), {}], [[1, 2], { 0: 1, 1: 2 }], // eslint-disable-line no-sparse-arrays
    [{ a: { b: 1 } }, { a: { b: 2 } }], [{ a: 1 }, { a: 1, b: undefined }], [Object.assign([1], { x: 2 }), [1]], [new Map([['a', 1]]), new Set(['a'])],
  ];
  apart.forEach(([a, b], i) => assert.notEqual(exportText(a), exportText(b), `apart, pair ${i}: ${exportText(a)}`));
  const loop = { a: 1 };
  loop.self = loop;
  assert.equal(exportText(loop), '{ "a": 1, "self": [Circular] }');
  const twice = { x: 1 };
  assert.equal(exportText({ p: twice, q: twice }), '{ "p": { "x": 1 }, "q": { "x": 1 } }', 'met twice, not inside itself: no circle');
  assert.equal(exportText(Object.freeze({ mobile_low: 2, when: (d) => d.isPhone })), '{ "mobile_low": 2, "when": [function when] (d) => d.isPhone }');
});

test('plan-mutate on the fixture: it lists its spoilings, fails where one lives, and passes where each fails or is listed', (t) => {
  const list = run(['tools/plan-mutate.mjs', PLAN, '--list']);
  assert.equal(list.status, 0, list.err);
  assert.match(list.out, /\n(\d+) spoilings of test\/fixtures\/plan\/src\/plan-fixture\.js: number \d+, string \d+, boolean \d+, comparison \d+, logic \d+, not \d+, min-max \d+, branch \d+\n$/);
  assert.equal(Number(/\n(\d+) spoilings of/.exec(list.out)[1]), spoilingsOf(planText).length);
  for (const [args, re] of [[[], /plan-mutate\.mjs — a plan module spoiled/], [['src/no-such-plan.js'], /no such file/], [[PLAN, '--test', 'test/no-such.test.js'], /no test for/], [['tools/plan-space.mjs'], /no test for/], [[PLAN, '--nosuch'], /unknown argument/], [['/etc/hosts'], /not a file of this tree/]]) {
    const r = run(['tools/plan-mutate.mjs', ...args]);
    assert.equal(r.status, 2, args.join(' '));
    assert.match(r.err, re, args.join(' '));
  }
  // A few spoilings, whole: two that the test fails on and one that it lists.
  const some = run(['tools/plan-mutate.mjs', PLAN, '--jobs', '2', '--only', 'gridDisplayFilter: 2 -> 3', '--only', 'bloomLevels: ?: turned round #1', '--only', 'movingLeastNext: 0.78 -> 0.77 #1']);
  assert.equal(some.status, 0, some.out + some.err);
  assert.match(some.out, /3 spoilings of \d+ in 3 functions; unspoiled the test passes/);
  assert.match(some.out, /in all\s+3\s+2\s+1\s+0\s+0\n/);
  assert.match(some.out, /listed as changing nothing, and the test does pass on them \(1\):\n {4}'movingLeastNext: 0\.78 -> 0\.77 #1': the ramp ends at/);
  assert.match(some.out, /plan-mutate: every spoiling fails the test, or is listed with its reason\n$/);

  // In a tree of its own, with another list each time: the three ways the command ends with 1, one at a time.
  const dir = scratch(t);
  for (const f of ['package.json', 'tools/plan-mutate.mjs', 'tools/lib/plan-proof.mjs', 'src/device-profile.js', PLAN, 'test/fixtures/plan/src/device-profile.js', LEGACY, TEST]) {
    fs.mkdirSync(path.dirname(path.join(dir, f)), { recursive: true });
    fs.copyFileSync(path.join(root, f), path.join(dir, f));
  }
  const testText = read(TEST), from = testText.indexOf('export const CHANGES_NOTHING = {'), to = testText.indexOf('\n};', from) + 3;
  assert.ok(from > 0 && to > from);
  const LIVES = 'movingLeastNext: 0.78 -> 0.77 #1', FAILS = 'bloomLevels: ?: turned round #1';
  const withList = (list, only) => {
    fs.writeFileSync(path.join(dir, TEST), `${testText.slice(0, from)}export const CHANGES_NOTHING = ${JSON.stringify(list)};${testText.slice(to)}`);
    return run(['tools/plan-mutate.mjs', PLAN, '--jobs', '1', '--whole', '--only', only], { cwd: dir });
  };
  // a spoiling the test passes on, which the list does not name
  const lived = withList({}, LIVES);
  assert.equal(lived.status, 1, lived.out + lived.err);
  assert.match(lived.out, /LIVED: the test passes on 1 spoiled copy\.[^\n]*\n {4}'movingLeastNext: 0\.78 -> 0\.77 #1'\n {8}test\/fixtures\/plan\/src\/plan-fixture\.js:\d+:\d+ {2}\} else if \(wPx \* hPx > 1\.35e6/);
  assert.doesNotMatch(lived.out, /LISTED AS CHANGING NOTHING|NAMES SPOILINGS THIS TOOL DOES NOT MAKE/);
  assert.match(lived.out, /plan-mutate: NOT PROVEN\n$/);
  // the same spoiling listed: nothing is wrong
  assert.equal(withList({ [LIVES]: 'the ramp ends at 0.78' }, LIVES).status, 0);
  // the list names a spoiling that is none
  const stale = withList({ [LIVES]: 'the ramp ends at 0.78', 'bloomLevels: 99 -> 100 #1': 'no such spoiling is made' }, LIVES);
  assert.equal(stale.status, 1, stale.out + stale.err);
  assert.match(stale.out, /CHANGES_NOTHING NAMES SPOILINGS THIS TOOL DOES NOT MAKE \(1\)[^\n]*\n {4}'bloomLevels: 99 -> 100 #1'\n/);
  assert.doesNotMatch(stale.out, /LIVED:|LISTED AS CHANGING NOTHING/);
  // the list names a spoiling that the test does fail on
  const wrong = withList({ [FAILS]: 'said to change nothing, and it does' }, FAILS);
  assert.equal(wrong.status, 1, wrong.out + wrong.err);
  assert.match(wrong.out, /LISTED AS CHANGING NOTHING, AND THE TEST FAILS ON THEM[^\n]*\n {4}'bloomLevels: \?: turned round #1'\n/);
  assert.doesNotMatch(wrong.out, /LIVED:|NAMES SPOILINGS THIS TOOL DOES NOT MAKE/);
  // a reason too short to be one: it could not run
  const noReason = withList({ [LIVES]: 'ok' }, LIVES);
  assert.equal(noReason.status, 2, noReason.out + noReason.err);
  assert.match(noReason.err, /has no reason a reader can check/);
  const asJson = JSON.parse(run(['tools/plan-mutate.mjs', PLAN, '--list', '--json', '--only', FAILS, '--only', LIVES], { cwd: dir }).out);
  assert.deepEqual(asJson.map((x) => [x.id, x.kind, x.in]), [[FAILS, 'branch', 'bloomLevels'], [LIVES, 'number', 'movingLeastNext']]);
  fs.writeFileSync(path.join(dir, TEST), testText);
  // A test that fails before anything is spoiled is no proof of anything: 2.
  fs.writeFileSync(path.join(dir, LEGACY), legacyText.replace('least = 0.68;', 'least = 0.69;'));
  const broken = run(['tools/plan-mutate.mjs', PLAN, '--only', 'bloomLevels: ?: turned round #1'], { cwd: dir });
  assert.equal(broken.status, 2, broken.out + broken.err);
  assert.match(broken.err, /fails before anything is spoiled/);

  // A spoiling that does not parse was not tried, and the verdict says so: a table keyed by tier, whose key 0 moved
  // below zero is `{ (-1): 1 }`. (A lane of its own, in this tree: its plan, its old lines and its test.)
  const KEYED = 'test/fixtures/plan/src/plan-keyed.js', KEYED_LEGACY = 'test/fixtures/plan/test/legacy/plan-keyed.mjs', KEYED_TEST = 'test/fixtures/plan/test/plan-keyed.test.js';
  const keyedText = 'export const BASE = \'df5c945\';\nconst ONE_BY_TIER = { 0: 1, 1: 2 };\nexport function keyed(dev, s) { const { isPhone } = dev; return isPhone ? ONE_BY_TIER[s.tier] : 0; }\n'
    + 'export const LEVERS = Object.freeze({ keyed: { from: \'src/fluid-gl.js:1\', dev: \'dev\', when: \'frame\', reads: [\'tier\'], edges: { tier: [0, 1, 2] }, odd: \'\' } });\n';
  fs.writeFileSync(path.join(dir, KEYED), keyedText);
  fs.writeFileSync(path.join(dir, KEYED_LEGACY), 'const ONE_BY_TIER = { 0: 1, 1: 2 };\nexport function keyed({ isPhone, tier }) {\n  let v;\n  //<<< src/fluid-gl.js:1\n  v = isPhone ? ONE_BY_TIER[tier] : 0;\n  //>>>\n  return v;\n}\n');
  fs.writeFileSync(path.join(dir, KEYED_TEST), 'import test from \'node:test\';\nimport * as plan from \'../src/plan-keyed.js\';\nimport * as legacy from \'./legacy/plan-keyed.mjs\';\nimport { proveLevers } from \'../../../../tools/lib/plan-proof.mjs\';\n'
    + 'export const CHANGES_NOTHING = {};\nproveLevers(test, { plan, legacy, planFile: new URL(\'../src/plan-keyed.js\', import.meta.url), legacyFile: new URL(\'./legacy/plan-keyed.mjs\', import.meta.url) });\n');
  const made = spoilingsOf(keyedText);
  assert.ok(made.some((s) => s.id === 'ONE_BY_TIER: 0 -> (-1) #1'));
  const untried = run(['tools/plan-mutate.mjs', KEYED, '--test', KEYED_TEST, '--jobs', '1', '--whole'], { cwd: dir });
  assert.equal(untried.status, 0, untried.out + untried.err);
  assert.match(untried.out, new RegExp(`in all\\s+${made.length}\\s+${made.length - 1}\\s+0\\s+0\\s+1\\n`));
  assert.match(untried.out, /not valid: 1 spoiled copy does not parse[^\n]*\n {4}'ONE_BY_TIER: 0 -> \(-1\) #1'/);
  assert.match(untried.out, new RegExp(`plan-mutate: every spoiling that parses fails the test, or is listed with its reason; 1 of ${made.length} did not parse and was NOT TRIED \\(this tool's reading, not the test: 'not valid' above\\)\\n$`));
});

test('the commands of the cut: the old lines are printed between their marks, and a legacy file is filled again', (t) => {
  if (!gitHasBase) { t.diagnostic(`git has no commit ${LEVERS_BASE} here: the commands of the cut were not tried`); return; }
  const cut = run(['tools/lib/plan-proof.mjs', 'cut', 'src/fluid-gl.js:1934']);
  assert.equal(cut.status, 0, cut.err);
  assert.equal(cut.out, '  //<<< src/fluid-gl.js:1934\n        const tapCap = Math.min(rawTapCap, isPhone ? 4 : (fastTouchShut ? 6 : 8));\n  //>>>\n');
  assert.equal(run(['tools/lib/plan-proof.mjs', 'cut', 'src/fluid-gl.js:846-847,849']).out.split('//<<<').length, 3);
  for (const [args, re] of [[['cut', 'fluid-gl.js:1'], /is no 'src/], [['cut', 'src/fluid-gl.js:999999'], /beyond its end/], [['cut', 'src/no-such.js:1'], /git has no src\/no-such\.js/], [['cut', 'src/fluid-gl.js:1', '--base', 'abcdef0'], /git has no commit abcdef0/], [[], /node tools\/lib\/plan-proof\.mjs cut/]]) {
    const r = run(['tools/lib/plan-proof.mjs', ...args]);
    assert.equal(r.status, 2, args.join(' '));
    assert.match(r.err, re, args.join(' '));
  }
  const dir = scratch(t), file = path.join(dir, 'plan-fixture.mjs');
  fs.writeFileSync(file, legacyText.replace('least = 0.68;', 'least = 0.69;'));
  const again = run(['tools/lib/plan-proof.mjs', 'recut', file]);
  assert.equal(again.status, 0, again.err);
  assert.match(again.out, /3 blocks, 1 filled again from df5c945/);
  assert.equal(fs.readFileSync(file, 'utf8'), legacyText);
});

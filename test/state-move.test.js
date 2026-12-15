// The mover of the page's state (tools/state-move.mjs, tools/lib/state-move.mjs; spec-state §1 and §3, lane T2): its
// resolver of names on small texts, each mode on made-up trees, and each mode on this tree's own files, with copies of
// its output spoiled in the ways a move goes wrong, each seen to fail. It writes nothing in the tree.
//
// Two kinds of test. The tool's, on made-up trees, run in every run. The tree's, which read today's src/page.js, its
// readers and the committed census baseline, run only when asked: ORBIFLOW_STATE_TREE=1 (SM.TREE_FLAG). Without it each
// of them skips with one line that says why and how to ask, so a feature never meets them (his word, typed Mon 14 Dec
// 2026 about 14:10: "The golden frames were overkill, the point of golden frames is to simply refactor during regular
// feature development. It just slows things down."; the fifth look's must M5-1: a feature that added a let a bag
// reaches failed four to six of them, and their remedy was seven edits of this lane's files). The gate itself is held
// by the last test here, the gate's: it runs this file in two child processes, without the flag and with it, over a
// made-up tree whose page.js adds state as a feature does, and holds that without it no test reads the tree or fails,
// and with it every test held back runs (the sixth look's should S6-2: a tree test left ungated, or the default turned,
// passed every check). A state lane runs them first on the main it branches from, absorbs what features moved as its
// own first commit, and each failure names its remedy (the library's head says how). No count of the table is pinned
// here, so one row is the whole of a new piece of state: the tool's tests on made-up trees run on the library's text
// with a table of their own, spec-state's (MU), which no row a lane adds or takes out reaches; the tree's tests and the
// four that run the library as it stands (the must's, the census's command line's, the gate's, the words') take every
// count and name from its table (SM) (the sixth look's should S6-3: made-up tests that wrote names of the table by hand
// failed when a row was put at the head of view, or gone or flagsSnap was taken out).
//
// The tree's tests hold at every point of the waves (F, each reader, B, S): a number a later lane is meant to change is
// held as a bound or an end state, never pinned (the fixer's round 1: the tool's own test failed once F, a reader or B
// had landed). It needs acorn and acorn-walk (and esbuild for the store's second witness), devDependencies: in a tree
// without them (no `npm install --ignore-scripts --no-package-lock`) each test skips and says so.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import * as SM from '../tools/lib/state-move.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');
const NO_PARSER = SM.PARSER_MISSING || false;
/**
 * The table as spec-state §1 made it at 791c7f8 (68 fields in six records), and its parts (eight there, and clocksView,
 * a part since 504503a). A state lane's first commit may add a row or a part (a feature's state, absorbed) or take out
 * one whose let went; it never makes a field a part, a part a field, or a field another record's: each would change
 * what the store moves, with no other test failing. (Not a count: nothing here holds how many rows there are.) The
 * tests on made-up trees run on this table (MU, below).
 */
const SPEC_RECORDS = {
  view: ['m', 'feats', 'featAt', 'chartKind', 'uhpAngle', 'riemannView', 'lpPanY', 'patZoom', 'home', 'gone', 'trip', 'moves', 'movedAt'],
  choice: ['sel', 'pv', 'active', 'printWant', 'marksHis', 'openCut'],
  hand: ['glide', 'pendingSlide', 'slideUntil', 'slideRestTimer', 'probe', 'probedSlideId', 'goCaught', 'twisting', 'twistOff', 'zKeyHeld', 'inTick', 'lastPanAddrAt', 'lastWheelAt', 'lastInputAt', 'lastGestureTouch'],
  figure: ['L', 'now3', 'phases', 'phaseAt', 'layoutStale', 'eyeAt', 'eyeSeen', 'guestEye', 'guestFrame', 'guestFigure', 'guestOpaque3', 'cuffSet', 'zipSteps', 'addrQuiet'],
  layout: ['mainTab', 'decomposing', 'toy', 'toyAsked', 'addrLast'],
  pane: ['dirty2', 'dirty3', 'sc', 'scStale', 'scOnlyLines', 'scMoves', 'scKey', 'tagsSeeded', 'collar', 'collarFor', 'collarFast', 'sharpAnchor', 'cutInkCached', 'flagsSnap', 'knobsSnap'],
};
const SPEC_PARTS = ['disc', 'fluid', 'pageLoop', 'about', 'zipView', 'unfView', 'catalogUI', 'bookWalks', 'clocksView'];
/**
 * The library's own text with another table, and nothing else: its RECORDS and PARTS made these, loaded beside this one
 * (a data: module, so nothing is written; its three imports by name made absolute, since a data: module resolves no
 * bare or relative name).
 */
async function libraryOf(records, parts) {
  let text = read('tools/lib/state-move.mjs');
  const swap = (from, to) => { assert.equal(text.split(from).length, 2, `the library holds, once: ${from}`); text = text.replace(from, () => to); };
  swap("await import('acorn')", `await import(${JSON.stringify(import.meta.resolve('acorn'))})`);
  swap("await import('acorn-walk')", `await import(${JSON.stringify(import.meta.resolve('acorn-walk'))})`);
  swap("await import('./esbuild.mjs')", `await import(${JSON.stringify(new URL('../tools/lib/esbuild.mjs', import.meta.url).href)})`);
  const list = (names) => names.map((n) => `'${n}'`).join(', ');
  const table = [[/^export const RECORDS = Object\.freeze\(\{\n[\s\S]*?\n\}\);$/m, `export const RECORDS = Object.freeze({\n${Object.entries(records).map(([rec, names]) => `  ${rec}: Object.freeze([${list(names)}]),`).join('\n')}\n});`],
    [/^export const PARTS = Object\.freeze\(\[.*\]\);$/m, `export const PARTS = Object.freeze([${list(parts)}]);`]];
  for (const [re, to] of table) { assert.equal((text.match(new RegExp(re.source, 'gm')) || []).length, 1, `the library declares, once: ${re}`); text = text.replace(re, () => to); }
  return import('data:text/javascript,' + encodeURIComponent(text));
}
/**
 * The library the tests on made-up trees run on: the same text, its table spec-state's (SPEC_RECORDS, SPEC_PARTS). A row
 * a state lane adds to the library's table or takes out of it never reaches them, so the row is the whole of it (the
 * sixth look's should S6-3: a row put before m at the head of view, or the row gone or flagsSnap taken out, failed
 * made-up tests that write those names by hand). The tree's tests, the test of the must, the census's command line, the
 * gate's test and the words' run on SM, the library as it stands, and follow its table.
 */
const MU = NO_PARSER ? SM : await libraryOf(SPEC_RECORDS, SPEC_PARTS);
// the store's second witness (esbuild's renamer, both ways) is part of its proofs: without esbuild they cannot pass.
// Not installed, the store's tests skip and say so; installed and not answering (a machine under load, the review's
// note N-d), they skip saying that, and the test below fails: a skip passes a suite, and a witness that cannot answer
// here is no proof
const WITNESS_PROBE = NO_PARSER ? null : await SM.esbuildWitness('let a = 1;\n');
const NO_ESBUILD = NO_PARSER || (WITNESS_PROBE.ran ? false : WITNESS_PROBE.installed ? `esbuild is installed and its witness did not answer (${WITNESS_PROBE.why}): the store's proofs were not run` : 'esbuild is not installed here (a devDependency): the store\'s proofs need its renamer');
test('the store\'s second witness answers here, where esbuild is installed', { skip: NO_PARSER || (WITNESS_PROBE.installed ? false : 'esbuild is not installed here') }, () => {
  assert.equal(WITNESS_PROBE.ran, true, `esbuild is installed and did not answer: ${WITNESS_PROBE.why}`);
});
// The tree's own tests run only when asked (the head of this file): the skip of each says why and how to ask.
const TREE = process.env[SM.TREE_FLAG] === '1';
const TREE_SKIP = NO_PARSER || (TREE ? false : SM.TREE_SKIP);
/**
 * The variable a child run of the gate's test (the last test here) starts with: the log its tracer writes, then the
 * made-up tree's paths it watches. Set, it tells the gate's test in that child to start no child of its own, and the
 * census's command line's test to skip (the tracer does not see a process that test starts, and it is half the run).
 */
const GATE_CHILD = 'ORBIFLOW_STATE_GATE_CHILD';
// Once the storage has moved (wave 4, S), page.js holds no field's let: the modes are then proven on the made-up page
// below alone, and the tree's page.js is held to the end state instead.
const STORED = !TREE_SKIP && (() => { const P = SM.readPage(read('src/page.js')); return SM.FIELDS.every((f) => !P.lets.has(f.name)); })();
const BEFORE_STORE = TREE_SKIP || (STORED ? 'the storage has moved: page.js holds no field\'s let (wave 4 has landed)' : false);
const BEFORE_STORE_W = BEFORE_STORE || NO_ESBUILD;
// the reader's proofs: with esbuild's witness wherever it answers here (the third look's should S-2), and on the rest
// where it does not
const RW = { witness: !NO_ESBUILD };
// every code file of src/, for the census (which reads each for writes of a field's chain): the tree's tests alone
const SRC_FILES = TREE_SKIP ? [] : fs.readdirSync(path.join(ROOT, 'src'), { recursive: true }).map((f) => `src/${String(f).split(path.sep).join('/')}`).filter((f) => /\.(?:m|c)?js$/.test(f)).sort();

/**
 * A made-up page.js: every field and part a let, each reached from one bag, and the forms a move meets: a field alone
 * on its line, keeps and fields mixed, computed initializers (among them a method called with no argument, as page.js's
 * `home = ORIGIN.slice()`: the look's should S4-1), a part beside a field, a local of a field's name (a parameter; a
 * second declarator; a var in a nested block), a shorthand read and a shorthand written, a write, a field called, and a
 * function declared below every let and called from above them inside a try (a let read too early threw, and the throw
 * was caught). Its fields and parts are those of the library it is made for: MU's, spec-state's table, for the made-up
 * tests; SM's, the table as it stands, for the test of the must and the gate's (a name it writes by hand that the table
 * does not hold is a let like any other there).
 */
function madeUpPage(S = MU) {
  const names = [...S.FIELDS.map((f) => f.name), ...S.PARTS];
  const special = new Set(['m', 'sel', 'featAt', 'flagsSnap', 'knobsSnap', 'pendingSlide', 'printWant', 'fluid', 'glide', 'guestEye', 'dirty2', 'lastPanAddrAt', 'gone']);
  const key = (n) => 'get' + n[0].toUpperCase() + n.slice(1);
  return [
    "import { createPageLoop } from './page-loop.js';",                                         // 1
    "import { getFlags, getKnobs } from './flags.js';",                                         // 2
    'try { early(); } catch { /* a let read too early threw, and was caught */ }',             // 3
    'let m = null;',                                                                             // 4
    'let keepA = 1, sel = [], featAt = new Map(), keepB = keepA;',                               // 5
    'let flagsSnap = getFlags(), knobsSnap = getKnobs();',                                       // 6
    'let fluid = null, pendingSlide = null, printWant = ORIGIN.slice();',                        // 7
    'let glide = null, guestEye = () => 1, dirty2 = true, lastPanAddrAt = -Infinity, gone = [1, 0, 0];', // 8
    `let ${names.filter((n) => !special.has(n)).map((n) => `${n} = 0`).join(', ')};`,            // 9
    'function sizeOf(m) { return m ? m.length : sel.length; }',                                  // 10
    'function standIn(on) { const k = on ? 1 : 0, home = k ? 2 : 3; if (on) { var gone = home; } return gone + home; }', // 11
    `const loop = createPageLoop({ ${names.map((n) => `${key(n)}: () => ${n}`).join(', ')}${S.REC_OF.has('dirty2') ? ', setDirty2: (v) => { dirty2 = v; }' : ''}, sizeOf });`, // 12 (a setter of a field)
    'if (dirty2) { dirty2 = false; glide = { m, sel }; }',                                       // 13
    '({ glide } = loop.next());',                                                                // 14
    'guestEye();',                                                                               // 15
    'function early() { return toyAsked + standIn(m); }',                                        // 16
    'export { loop };',                                                                          // 17
    '',
  ].join('\n');
}

/**
 * A name for a made-up test's own let that no row or part of the table holds. A state lane may add any name to the
 * table, and the made-up page is built from the table: a test that declares a let of a name a lane has added declares it
 * twice (this round's demonstration added fooOn as a row, and the made-up test of the remedy, which declared fooOn of its
 * own, stopped on "Identifier 'fooOn' has already been declared"). No row or part of either table, the made-up tests'
 * or the library's.
 */
const freshName = (n) => { while ([SM, MU].some((S) => S.REC_OF.has(n) || S.PARTS.includes(n))) n += 'X'; return n; };
const cap = (n) => n[0].toUpperCase() + n.slice(1);

// ─────────────────────────────────────────────── the resolver ──────────────────────────────────────────────────────
/** name@line → 'module' | 'local' | 'free', for every reference in a text. */
function resolved(code) {
  const out = [];
  MU.references(MU.parse(code), ({ node, name, scope, write }) => out.push(`${name}@${node.loc.start.line}:${!scope ? 'free' : scope.kind === 'module' ? 'module' : 'local'}${write ? ':w' : ''}`));
  return out;
}

test('the resolver tells a module\'s binding from a local of the same name', { skip: NO_PARSER }, () => {
  const code = [
    'let glide = null, m = 1;',                                          // 1
    'function f(glide) { return glide; }',                                // 2  a parameter
    'function g() { { let m = 2; m++; } return m; }',                     // 3  a block's own let, then the module's
    'try { x(); } catch (glide) { glide = 1; }',                          // 4  a catch's parameter
    'const h = (a = glide) => { let glide = 3; return a + glide; };',     // 5  a default sees the module's, the body its own
    'for (const m of []) use(m);',                                        // 6  the loop's own
    'class C { k = glide; static { let glide; } meth() { return m; } }',   // 7  a field initializer, a static block
    '({ glide, m: other } = obj);',                                       // 8  a shorthand written, and a key that is no reference
    'const o = { glide, m };',                                            // 9  shorthand reads
    'label: for (;;) { break label; }',                                   // 10 a label is no reference
    'function d2() { const on = 1, glide = on; return glide; }',          // 11 a second declarator is a local too
    'function v() { if (m) { var glide = 2; } return glide; }',           // 12 a var in a nested block is the function's
  ].join('\n');
  assert.deepEqual(resolved(code), [
    'glide@2:local',
    'm@3:local:w', 'm@3:module',
    'x@4:free', 'glide@4:local:w',
    'glide@5:module', 'a@5:local', 'glide@5:local',
    'use@6:free', 'm@6:local',
    'glide@7:module', 'm@7:module',
    'glide@8:module:w', 'other@8:free:w', 'obj@8:free',
    'glide@9:module', 'm@9:module',
    'on@11:local', 'glide@11:local',
    'm@12:module', 'glide@12:local',
  ]);
});

test('the resolver throws on a node it was not told about, so that nothing is passed over unseen', { skip: NO_PARSER }, () => {
  const ast = MU.parse('let a = 1;');
  ast.body.push({ type: 'MadeUpStatement', start: 0, end: 0 });
  assert.throws(() => MU.references(ast, () => {}), /statement MadeUpStatement/);
});

test('edits are applied in order and taken back out exactly', { skip: NO_PARSER }, () => {
  const base = 'let a = 1, b = 2;\nuse(a, b);\n';
  const edits = [{ a: 0, b: 4, text: '' }, { a: 22, b: 23, text: 'page.x.a' }, { a: 18, b: 18, text: '// head\n' }];
  const moved = MU.applyEdits(base, edits);
  assert.equal(moved, 'a = 1, b = 2;\n// head\nuse(page.x.a, b);\n');
  assert.equal(MU.invertEdits(moved, base, edits), base);
  assert.equal(MU.invertEdits(moved.replace('use', 'usE'), base, edits) === base, false, 'a change outside the edits is not taken back');
  assert.equal(MU.invertEdits(moved.replace('// head', '// heap'), base, edits), null, 'nor a change inside one');
});

// ─────────────────────────────────────────────── the table ─────────────────────────────────────────────────────────
// (spec-state's table, SPEC_RECORDS and SPEC_PARTS, stands at the head of this file: the made-up tests run on it)
/** What the table has gained or lost since spec-state's, one line each (for a diagnostic). */
function tableSinceSpec(S = SM) {
  const out = [];
  const specRec = new Map(Object.entries(SPEC_RECORDS).flatMap(([rec, names]) => names.map((n) => [n, rec])));
  for (const f of S.FIELDS) if (!specRec.has(f.name)) out.push(`a row more: ${f.name} (${f.rec})`);
  for (const [n, rec] of specRec) if (!S.REC_OF.has(n) && !S.PARTS.includes(n)) out.push(`a row gone: ${n} (${rec})`);
  for (const n of S.PARTS) if (!SPEC_PARTS.includes(n)) out.push(`a part more: ${n}`);
  for (const n of SPEC_PARTS) if (!S.PARTS.includes(n) && !S.REC_OF.has(n)) out.push(`a part gone: ${n}`);
  return out;
}

test('the table keeps spec-state\'s six records and each name\'s role: a row or a part may come or go, and a field never becomes a part or another record\'s', (t) => {
  assert.deepEqual(Object.keys(SM.RECORDS), Object.keys(SPEC_RECORDS), 'the six records of spec-state §1 (a record more is the spec\'s to make)');
  const wrong = [];
  for (const [rec, names] of Object.entries(SPEC_RECORDS)) for (const n of names) {
    if (SM.PARTS.includes(n)) wrong.push(`${n}: a field of ${rec} in spec-state's table, made a part in ${SM.TABLE_FILE} (the store would no longer move it)`);
    else if (SM.REC_OF.has(n) && SM.REC_OF.get(n) !== rec) wrong.push(`${n}: a field of ${rec} in spec-state's table, made ${SM.REC_OF.get(n)}'s in ${SM.TABLE_FILE}`);
  }
  for (const n of SPEC_PARTS) if (SM.REC_OF.has(n)) wrong.push(`${n}: a part in spec-state's table, made a field of ${SM.REC_OF.get(n)} in ${SM.TABLE_FILE}`);
  assert.deepEqual(wrong, [], wrong.join('\n'));
  const since = tableSinceSpec();
  if (since.length) t.diagnostic(`the table since spec-state's of 791c7f8 (a state lane's rows): ${since.join('; ')}`);
});

test('the table names every let the bags reach, and each of its fields is a let of page.js: a failure names the row (or the part) that is the whole remedy', { skip: BEFORE_STORE }, (t0) => {
  const P = SM.readPage(read('src/page.js'));
  const t = SM.tableAgainst(P);
  // (the bound of 77 that stood here, the lets the bags reached at 7fe34ba, is the table's own: with no let unnamed, the
  // bags reach at most its fields and its parts. B takes the keys nobody reads, and with them some lets fall out of reach)
  assert.deepEqual({ notLet: t.notLet, unnamed: t.unnamed }, { notLet: [], unnamed: [] }, SM.tableRemedy(P, t).join('\n'));
  // (a part that is no let is said, never refused: nothing moves a part; every one of the nine is a let at 7fe34ba)
  if (t.partsNotLet.length) t0.diagnostic(`parts that are no let of page.js here: ${t.partsNotLet.join(', ')}`);
});

test('the table on a made-up page: a part need not be a let (clocksView was a const at 791c7f8); a let the bags reach that the table does not name is refused', { skip: NO_PARSER }, () => {
  const base = madeUpPage();
  const t = MU.tableAgainst(MU.readPage(base));
  assert.deepEqual([t.notLet, t.partsNotLet, t.unnamed, t.reached.size], [[], [], [], MU.FIELDS.length + MU.PARTS.length]);
  // the ninth part a const, as on 791c7f8: said, and every mode goes on (no part moves)
  const asConst = base.replace(', clocksView = 0', '').replace('function sizeOf(m)', 'const clocksView = 0;\nfunction sizeOf(m)');
  assert.notEqual(asConst, base);
  const tc = MU.tableAgainst(MU.readPage(asConst));
  assert.deepEqual([tc.notLet, tc.partsNotLet, tc.unnamed], [[], ['clocksView'], []]);
  assert.equal(MU.moveStore(asConst).moved, MU.FIELDS.length);
  assert.equal(MU.tableRows(MU.readPage(asConst)).length, MU.FIELDS.length);
  assert.ok(MU.moveFacade(asConst).code.includes('const clocksView = 0;'));
  // a field that is no let is refused by every mode that moves it
  const fieldConst = base.replace('let m = null;', 'const m = null;');
  assert.deepEqual(MU.tableAgainst(MU.readPage(fieldConst)).notLet, ['m']);
  for (const f of [() => MU.moveStore(fieldConst), () => MU.moveFacade(fieldConst), () => MU.tableRows(MU.readPage(fieldConst))]) assert.throws(f, /not a top-level let of page\.js: m/);
  // a made object held in a let the table does not name, reached by a bag (as clocksView was before it was named)
  const drawView = freshName('drawView');
  const stranger = base.replace('let m = null;', `let m = null, ${drawView} = null;`).replace(', sizeOf });', `, get${cap(drawView)}: () => ${drawView}, sizeOf });`);
  assert.notEqual(stranger, base);
  assert.deepEqual(MU.tableAgainst(MU.readPage(stranger)).unnamed, [drawView]);
  assert.throws(() => MU.moveFacade(stranger), new RegExp(`the bags reach lets the table does not name: ${drawView}\\n${drawView} \\(src/page\\.js:4, reached by the bag of createPageLoop\\): a let the table does not name\\.`));
});

/**
 * The library as a state lane leaves it after absorbing a feature's state: its own table with one name more at the end
 * of a record of RECORDS and one more at the end of PARTS, and nothing else (libraryOf).
 */
const libraryWith = ({ rec, field, part }) => libraryOf({ ...SM.RECORDS, [rec]: [...SM.RECORDS[rec], field] }, [...SM.PARTS, part]);

test('a let the bags reach that the table does not name: each check that meets it names the remedy, one row or one part, and with that alone every mode moves the page (the fifth look\'s must M5-1)', { skip: NO_PARSER }, async () => {
  // a feature's page: a piece of state, `let fooOn = false;`, handed by a getter to an engine's bag (createDisc: the
  // look's V4) and to a page part's (createPageLoop: V5); and a made object held in a let, `fooView = createFooView(…)`,
  // handed by a getter (V6, as clocksView was). Their names are no row or part of the table (freshName). The page is
  // made for the table as it stands, and the made object reads the first of its fields (so a row put or taken out is
  // the whole of it here too: the sixth look's should S6-3).
  const on = freshName('fooOn'), view = freshName('fooView'), f0 = SM.FIELDS[0].name;
  const isOn = `is${cap(on)}`, getView = `get${cap(view)}`, make = `create${cap(view)}`, getF0 = `get${cap(f0)}`;
  const base = madeUpPage(SM);
  const page = base
    .replace("import { getFlags", `import { createDisc } from './disc.js';\nimport { ${make} } from './foo-view.js';\nimport { getFlags`)
    .replace('let m = null;', `let m = null, ${on} = false, ${view} = null;`)
    .replace(', sizeOf });', `, ${isOn}: () => ${on}, ${getView}: () => ${view}, sizeOf });`)
    + `${view} = ${make}({ ${getF0}: () => ${f0} });\nconst disc2 = createDisc({ ${isOn}: () => ${on} });\n`;
  for (const s of ['./disc.js', `${on} = false`, `${isOn}: () => ${on}, ${getView}`]) assert.ok(page.includes(s) && !base.includes(s), s);
  // (the page loop's part reads the first field by its key in the loop's bag, as the made-up page hands every field)
  const loopPart = `export function createPageLoop(deps) {\n  const { ${getF0}, ${isOn}, ${getView} } = deps;\n  return () => (${isOn}() ? ${getF0}() : ${getView}());\n}\n`;
  const lineOf = (s) => page.split('\n').findIndex((l) => l.includes(s)) + 1;
  // with the table as it stands: the table names neither, and each refusal ends with the remedy of each, by its place
  const P = SM.readPage(page);
  const t = SM.tableAgainst(P);
  assert.deepEqual([t.notLet, t.unnamed], [[], [on, view]]);
  const remedy = SM.tableRemedy(P, t);
  assert.equal(remedy.length, 3, remedy.join('\n'));
  assert.ok(remedy[0].startsWith(`${on} (src/page.js:${lineOf(`${on} = false`)}, reached by the bags of createPageLoop, createDisc): a let the table does not name. If it holds state, it is one row: add '${on}' to the record of RECORDS in tools/lib/state-move.mjs whose fields are its kin: ${Object.keys(SM.RECORDS)[0]} (`), remedy[0]);
  assert.ok(remedy[0].endsWith(`. If it holds a made object, add it to PARTS there instead.`), remedy[0]);
  for (const rec of Object.keys(SM.RECORDS)) assert.ok(remedy[0].includes(` ${rec} (${SM.RECORDS[rec][0]}, `), `${rec}: ${remedy[0]}`);
  assert.equal(remedy[1], `${view} (src/page.js:${lineOf(`${view} = null`)}, reached by the bag of createPageLoop): a let the table does not name. It is assigned ${make}(…) at line ${lineOf(`${view} = ${make}`)}: a made object, so a part: add '${view}' to PARTS in tools/lib/state-move.mjs (as clocksView was). If it holds state instead, it is a row of a record of RECORDS there.`);
  assert.equal(remedy[2], 'That is the whole remedy: every count of the tool and of its test follows the table. Then `node tools/state-census.mjs --init` (the census rose with the key that hands the let, and counts the getter of a new field once it is a row), in the same commit: a state lane\'s first, before its own work. A feature never meets this (ORBIFLOW_STATE_TREE=1 asks for it).');
  // a collection the page keeps (`new Map()`, as featAt is) is state: a row, never told to be a part; the same let made
  // by a factory is a part
  const kept = freshName('fooSeen');
  const keptPage = (init) => base.replace('let m = null;', `let m = null, ${kept} = ${init};`).replace(', sizeOf });', `, get${cap(kept)}: () => ${kept}, sizeOf });`);
  const [asMap] = SM.tableRemedy(SM.readPage(keptPage('new Map()')));
  assert.ok(asMap.startsWith(`${kept} (src/page.js:4, reached by the bag of createPageLoop): a let the table does not name. If it holds state, it is one row: `), asMap);
  const [asMade] = SM.tableRemedy(SM.readPage(keptPage('createSeenView({})')));
  assert.ok(asMade.startsWith(`${kept} (src/page.js:4, reached by the bag of createPageLoop): a let the table does not name. It is assigned createSeenView(…) at line 4: a made object, so a part: `), asMade);
  for (const [why, f] of [['facade', () => SM.moveFacade(page)], ['reader', () => SM.moveReader(page, loopPart, 'page-loop.js')]]) {
    let message = '';
    assert.throws(f, (e) => { message = e.message; return true; }, why);
    for (const l of remedy) assert.ok(message.includes(l), `${why}: ${message}`);
  }
  // the remedy: the state at the end of pane, the made object at the end of PARTS, nothing else
  const SM2 = await libraryWith({ rec: 'pane', field: on, part: view });
  assert.deepEqual([SM2.FIELDS.length, SM2.PARTS.length, SM2.REC_OF.get(on)], [SM.FIELDS.length + 1, SM.PARTS.length + 1, 'pane']);
  const P2 = SM2.readPage(page);
  const t2 = SM2.tableAgainst(P2);
  assert.deepEqual([t2.notLet, t2.unnamed, SM2.tableRemedy(P2, t2)], [[], [], []]);
  assert.equal(SM2.tableRows(P2).length, SM2.FIELDS.length);
  // each mode moves the page, its counts the table's: the façade (a pair of accessors more), the store (a field more,
  // and its proofs, esbuild's witness among them where it answers), the reader (the field's getter moves; the part's
  // stays, a part being no field)
  const f = SM2.moveFacade(page);
  const pf = SM2.proveFacade(page, f.code, f);
  assert.deepEqual([pf.ok, pf.accessors], [true, 2 * SM2.FIELDS.length], JSON.stringify(pf));
  const st = SM2.moveStore(page);
  assert.equal(st.moved, SM2.FIELDS.length);
  assert.ok(st.code.includes(`${isOn}: () => page.pane.${on}, ${getView}: () => ${view},`), 'the field moves, the part stays a let');
  const ps = await SM2.proveStore(page, st.code, st, { witness: !NO_ESBUILD });
  assert.equal(ps.ok, true, JSON.stringify({ ...ps, witness: ps.witness && ps.witness.differ }));
  const rd = SM2.moveReader(page, loopPart, 'page-loop.js');
  assert.ok(rd.code.includes(`return () => (page.pane.${on} ? page.${SM2.REC_OF.get(f0)}.${f0} : ${getView}());`), rd.code);
  const pr = await SM2.proveReader(loopPart, rd.code, rd, { witness: !NO_ESBUILD });
  assert.equal(pr.ok, true, JSON.stringify(pr));
  // and the census: its getters of the new field are counted now, so the baseline made before the row rises; one
  // --init, then it holds (the row plus --init: the whole of a state lane's first commit)
  const files = { 'src/page.js': page, 'src/page-loop.js': loopPart, 'src/disc.js': `export function createDisc(deps) { return deps.${isOn}(); }\n`, 'src/foo-view.js': `export function ${make}(deps) { return deps.${getF0}(); }\n` };
  const before = SM.censusMeasures(SM.census((rel) => files[rel], { files: Object.keys(files) }));
  const c2 = SM2.census((rel) => files[rel], { files: Object.keys(files) });
  const rose = SM2.censusCommand('check', { census: c2, baseline: before });
  assert.equal(rose.exit, 1);
  for (const r of ['  ROSE createDisc.getters: 0 → 1', `  ROSE createDisc.${isOn}: get ${on}, the baseline no getter or setter of a field`, `  ROSE createPageLoop.${isOn}: get ${on}, the baseline no getter or setter of a field`]) assert.ok(rose.lines.includes(r), rose.lines.join('\n'));
  const init = SM2.censusCommand('init', { census: c2, baseline: before });
  assert.equal(SM2.censusCommand('check', { census: c2, baseline: JSON.parse(init.write) }).exit, 0);
});

// ─────────────────────────────────────────────── store ─────────────────────────────────────────────────────────────
const storeOf =(() => { let memo = null; return () => (memo ||= (() => { const base = read('src/page.js'); return { base, mv: SM.moveStore(base) }; })()); })();

test('store, on a made-up page: the forms of a move, word for word', { skip: NO_ESBUILD }, async () => {
  const base = madeUpPage();
  const mv = MU.moveStore(base);
  assert.equal(mv.moved, MU.FIELDS.length);
  const lines = mv.code.split('\n');
  assert.deepEqual(lines.slice(0, 11), [
    "import { createPageLoop } from './page-loop.js';",
    "import { getFlags, getKnobs } from './flags.js';",
    MU.PAGE_IMPORT,
    '',
    MU.HEAD_COMMENT,
    'const page = createPageState();',
    'try { early(); } catch { /* a let read too early threw, and was caught */ }',
    'let keepA = 1; page.view.featAt = new Map(); let keepB = keepA;',          // a field alone went with its line
    'page.pane.flagsSnap = getFlags(); page.pane.knobsSnap = getKnobs();',
    'let fluid = null; page.choice.printWant = ORIGIN.slice();',                 // a method called with no argument stays
    'page.figure.guestEye = () => 1;',                                           // of five fields, the one computed stays
  ]);
  assert.equal(lines[11], `let ${MU.PARTS.filter((n) => n !== 'fluid').map((n) => `${n} = 0`).join(', ')};`, 'the parts stay lets, and the fields of their line leave it');
  assert.ok(!lines.some((l) => /^let .*\bglide\b/.test(l)), 'no field is declared');
  assert.ok(mv.code.includes('function sizeOf(m) { return m ? m.length : page.choice.sel.length; }'), 'a parameter of a field\'s name stays');
  assert.ok(mv.code.includes('function standIn(on) { const k = on ? 1 : 0, home = k ? 2 : 3; if (on) { var gone = home; } return gone + home; }'), 'a second declarator and a var in a nested block stay locals');
  assert.ok(mv.code.includes('getM: () => page.view.m, '), 'a getter reads the field');
  assert.ok(mv.code.includes('setDirty2: (v) => { page.pane.dirty2 = v; }'), 'a setter writes it');
  assert.ok(mv.code.includes('if (page.pane.dirty2) { page.pane.dirty2 = false; page.hand.glide = { m: page.view.m, sel: page.choice.sel }; }'), 'shorthand reads are written out');
  assert.ok(mv.code.includes('({ glide: page.hand.glide } = loop.next());'), 'and a shorthand written');
  assert.ok(mv.code.includes('page.figure.guestEye();'));
  assert.ok(mv.code.includes('function early() { return page.layout.toyAsked + standIn(page.view.m); }'));
  assert.deepEqual(mv.calls, ['guestEye@15']);
  assert.deepEqual(mv.rows.filter((r) => r.computed !== null).map((r) => r.name), ['featAt', 'printWant', 'guestEye', 'flagsSnap', 'knobsSnap'], 'in the table\'s order');
  assert.deepEqual(mv.rows.find((r) => r.name === 'printWant'), { name: 'printWant', rec: 'choice', line: 7, init: null, computed: 'ORIGIN.slice()' });
  assert.equal(mv.rows.find((r) => r.name === 'lastPanAddrAt').init, '-Infinity');
  assert.equal(mv.rows.find((r) => r.name === 'gone').init, '[1, 0, 0]');
  // the reads that may run before their let (spec-state §6, risk 1): none above a let here; two reached through early,
  // declared below every let and called above them (a hoisted function), the throw of today caught by the try
  assert.deepEqual(mv.tdz, ['toyAsked@16 (in early, which line 3 reaches: early)', 'm@16 (in early, which line 3 reaches: early)']);
  assert.deepEqual([mv.tdzLexical, mv.tdzReached], [0, 2]);
  const p = await MU.proveStore(base, mv.code, mv);
  assert.equal(p.ok, true, JSON.stringify(p));
  assert.equal(p.witness.ran, true);
  assert.deepEqual(p.witness.differ, []);
  assert.throws(() => MU.moveStore(base.replace('let m = null;', 'let m = null; const page = 1;')), /"page" is declared in page.js already/);
  assert.throws(() => MU.moveStore(base.replace('let m = null;', '')), /not a top-level let of page.js: m/);
});

test('store: a read above a let, by a statement or through a function declared below it, is listed with the way it is reached', { skip: NO_PARSER }, () => {
  // the review's spoiling C: a top-level try that calls a function above the let of a field it reads
  const base = madeUpPage().replace('let m = null;', 'let m = null;\ntry { syncOpen(); } catch {}\nconst early2 = () => toy;')
    .replace('export { loop };', 'function syncOpen() { return opener(); }\nfunction opener() { return toy + pv; }\nexport { loop };');
  const mv = MU.moveStore(base);
  const lineOf = (s) => base.split('\n').findIndex((l) => l.includes(s)) + 1;
  assert.deepEqual(mv.tdz, [
    `toy@${lineOf('const early2')}`,                                             // in a closure of a statement above toy's let
    `toyAsked@${lineOf('function early()')} (in early, which line 3 reaches: early)`,
    `m@${lineOf('function early()')} (in early, which line 3 reaches: early)`,
    `toy@${lineOf('function opener')} (in opener, which line ${lineOf('try { syncOpen')} reaches: syncOpen → opener)`,
    `pv@${lineOf('function opener')} (in opener, which line ${lineOf('try { syncOpen')} reaches: syncOpen → opener)`,
  ]);
  // a read that runs at load, above its let, is said so
  const atLoad = MU.moveStore(madeUpPage().replace('let m = null;', 'const seen = sel;\nlet m = null;'));
  assert.deepEqual(atLoad.tdz.filter((x) => x.startsWith('sel@')), ['sel@4 (not in a closure)']);
  // an exported function declaration is hoisted too, and followed (the second review's note N-a)
  const exported = madeUpPage().replace('let m = null;', 'let m = null;\ntry { exportedEarly(); } catch {}')
    .replace('export { loop };', 'export function exportedEarly() { return zKeyHeld; }\nexport { loop };');
  const lineIn = (code, s) => code.split('\n').findIndex((l) => l.includes(s)) + 1;
  assert.deepEqual(MU.moveStore(exported).tdz.filter((x) => x.startsWith('zKeyHeld@')), [`zKeyHeld@${lineIn(exported, 'export function exportedEarly')} (in exportedEarly, which line ${lineIn(exported, 'try { exportedEarly')} reaches: exportedEarly)`]);
});

test('store: the façade is reached through page where a bag above a field\'s let hands it, and only there', { skip: NO_PARSER }, () => {
  // a field whose let stands below the first bag that takes page
  const base = madeUpPage().replace(', toyAsked = 0', '').replace('export { loop };', 'let toyAsked = 0;\nexport { loop };');
  const f = MU.moveFacade(base);
  const lineOf = (code, s) => code.split('\n').findIndex((l) => l.includes(s)) + 1;
  const loopLine = lineOf(f.code, 'const loop = createPageLoop(');
  const getter = lineOf(f.code, 'get toyAsked()');
  const early = lineOf(f.code, 'function early()');
  // with its getter in the bag: listed in the bag and in early (both above the let now), and the façade's accessor,
  // reached through page, which the bag hands
  assert.deepEqual(MU.moveStore(f.code).tdz.filter((x) => x.startsWith('toyAsked@')), [
    `toyAsked@${loopLine}`,
    `toyAsked@${early}`,
    `toyAsked@${getter} (the façade's accessor, which line ${loopLine} reaches: page)`,
  ]);
  // once B has taken the getter out of the bag, the façade is the way left from the bag, and it is still listed
  const afterB = f.code.replace('getToyAsked: () => toyAsked, ', '');
  assert.notEqual(afterB, f.code);
  assert.deepEqual(MU.moveStore(afterB).tdz.filter((x) => x.startsWith('toyAsked@')), [`toyAsked@${early}`, `toyAsked@${getter} (the façade's accessor, which line ${loopLine} reaches: page)`]);
  // a field whose let stands above the façade: never reached through it
  assert.ok(!MU.moveStore(f.code).tdz.some((x) => x.startsWith('glide@')));
});

test('store: every field of the table moves, un-moving gives page.js again, and no moved name is left free', { skip: BEFORE_STORE_W }, async () => {
  const { base, mv } = storeOf();
  assert.equal(mv.moved, SM.FIELDS.length, SM.tableRemedy(SM.readPage(base)).join('\n'));
  assert.equal(SM.moveStore(base).code, mv.code, 'two moves of one text are one text');
  const p = await SM.proveStore(base, mv.code, mv);
  assert.equal(p.parses, true);
  assert.equal(p.identity, true, p.firstDifference);
  assert.equal(p.unmoved, true);
  assert.deepEqual(p.left, []);
  assert.deepEqual(p.stillLets, []);
  assert.equal(p.chains, p.expectedChains);
  assert.equal(p.witness.ran, true, p.witness.why);
  assert.deepEqual(p.witness.differ, [], 'esbuild\'s renamer, both ways: each field\'s free references are its chains');
  assert.equal(p.ok, true);
  // the forms: no let declares a field; a computed initializer stays, as an assignment, where it stood
  const P = SM.readPage(mv.code);
  for (const f of SM.FIELDS) assert.equal(P.lets.has(f.name), false, `${f.name} is no let`);
  for (const r of mv.rows.filter((x) => x.computed !== null)) assert.ok(mv.code.includes(`page.${r.rec}.${r.name} = `), r.name);
  // and the split of literal and computed, held by the second evaluator, literalValue, which shares no code with the
  // store's isLiteralInit (the look's should S4-1: an isLiteralInit that took `ORIGIN.slice()` for a literal passed
  // every test, while the store dropped `page.view.home = ORIGIN.slice();`): every literal row is a literal to it, and
  // every computed one is not, but a bare Infinity or NaN, the one form isLiteralInit leaves computed and it takes (an
  // assignment where it stood: the same page). On 7fe34ba and a3d834e3: 60 literal, 8 computed, home among them.
  for (const r of mv.rows.filter((x) => x.computed === null)) assert.doesNotThrow(() => SM.literalValue(r.init), `${r.name}: the store takes ${r.init} for a literal, and drops its let`);
  for (const r of mv.rows.filter((x) => x.computed !== null && !/^(?:Infinity|NaN)$/.test(x.computed))) assert.throws(() => SM.literalValue(r.computed), /not a literal initializer/, `${r.name}: the store keeps ${r.computed} as an assignment, though it is a literal`);
  assert.ok(mv.code.includes(`${SM.PAGE_IMPORT}\n\n${SM.HEAD_COMMENT}\nconst page = createPageState();`));
  const P0 = SM.readPage(base);
  for (const part of SM.PARTS) assert.equal(P.lets.has(part), P0.lets.has(part), `the part ${part} stays as it was (a let at 7fe34ba)`);
});

/** Copies of a moved text, each spoiled in one way a move goes wrong. */
function spoilings(mv) {
  const { chains } = SM.fieldChains(mv.code);
  const long = chains.filter((c) => c.text.length >= 4);
  const one = long[Math.floor(long.length / 2)];
  const other = Object.keys(SM.RECORDS).find((r) => r !== SM.REC_OF.get(one.text));
  const lit = mv.code.indexOf('0.9945');
  return {
    'a reference left as it was': SM.applyEdits(mv.code, [{ a: one.a, b: one.b, text: one.text }]),
    'a field read from another record': SM.applyEdits(mv.code, [{ a: one.a, b: one.b, text: `page.${other}.${one.text}` }]),
    'a number changed by hand': lit >= 0 ? SM.applyEdits(mv.code, [{ a: lit, b: lit + 6, text: '0.9946' }]) : mv.code.replace('=== 0', '=== 1'),
  };
}

test('store --check: the move passes, and each of three spoiled copies fails', { skip: BEFORE_STORE_W }, async () => {
  const { base, mv } = storeOf();
  const good = await SM.checkStore(base, mv.code);
  assert.equal(good.ok, true);
  assert.equal(good.same, true);
  for (const [why, spoiled] of Object.entries(spoilings(mv))) {
    assert.notEqual(spoiled, mv.code, why);
    const r = await SM.checkStore(base, spoiled);
    assert.equal(r.ok, false, why);
    assert.equal(r.same, false, why);
    // and the proofs of the spoiled text's own, which do not lean on the mover's output, see it too
    const p = r.proofs;
    assert.equal(p.ok, false, `${why}: the proofs of the text alone`);
    if (why === 'a reference left as it was') { assert.equal(p.left.length, 1, why); assert.deepEqual(p.witness.under, [leftBare(spoiled, mv)], why); }
    else assert.equal(p.identity, false, why);
  }
});
/** The field a spoiling left as a bare name (the one the moved text has a chain of more than the spoiled one). */
function leftBare(spoiled, mv) {
  const count = (code) => { const m = new Map(); for (const c of SM.fieldChains(code).chains) m.set(c.text, (m.get(c.text) || 0) + 1); return m; };
  const a = count(mv.code), b = count(spoiled);
  return [...a].find(([k, n]) => (b.get(k) || 0) < n)[0];
}

test('the second witness sees a move both ways: a reference left (under), and a local made a field (over), each by its field', { skip: NO_ESBUILD }, async () => {
  const base = madeUpPage();
  const mv = MU.moveStore(base);
  // over: the local home of standIn (a second declarator) made the field, as a resolver that sees only the first
  // declarator of a function's let or const would make it (the review's spoiling D2); the move's own count of chains
  // holds it, so only the witness can tell
  const over = mv.code.replace('return gone + home; }', 'return gone + page.view.home; }');
  assert.notEqual(over, mv.code);
  const wo = await MU.esbuildWitness(over);
  assert.deepEqual(wo.differ, [{ name: 'home', chains: 2, free: 1 }]);
  assert.deepEqual([wo.over, wo.under], [['home'], []]);
  // and the var of a nested block (the review's spoiling V)
  const overV = mv.code.replace('return gone + home; }', 'return page.view.gone + home; }');
  assert.deepEqual((await MU.esbuildWitness(overV)).over, ['gone']);
  // under: a chain of a short field (aliased) left bare
  const under = mv.code.replace('sel: page.choice.sel };', 'sel: sel };');
  assert.notEqual(under, mv.code);
  const wu = await MU.esbuildWitness(under);
  assert.deepEqual(wu.differ, [{ name: 'sel', chains: MU.fieldChains(under).chains.filter((c) => c.text === 'sel').length, free: MU.fieldChains(under).chains.filter((c) => c.text === 'sel').length + 1 }]);
  assert.deepEqual(wu.under, ['sel']);
  // the store's proofs: the over passes every proof before the witness (identity, un-move, the count) when the move's
  // own edits hold it, and fails with the witness
  const move = { ...mv, edits: mv.edits.map((e) => e), stats: { ...mv.stats, refs: mv.stats.refs + 1 } };
  const at = mv.code.indexOf('return gone + home; }') + 'return gone + '.length;
  const baseAt = base.indexOf('return gone + home; }') + 'return gone + '.length;
  move.edits.push({ a: baseAt, b: baseAt + 4, text: 'page.view.home', kind: 'ref' });
  const p = await MU.proveStore(base, over, move);
  assert.ok(at > 0 && p.parses && p.identity && p.unmoved && !p.left.length && p.chains === p.expectedChains, JSON.stringify({ ...p, witness: undefined }));
  assert.equal(p.ok, false, 'the witness refuses it');
  // asked and unable to run (here: no answer in its time, the review's should S2), the proofs do not pass; not asked,
  // they say so and stand on the rest
  const late = await MU.proveStore(base, mv.code, mv, { witnessTimeoutMs: 1 });
  assert.deepEqual([late.witness.ran, late.ok], [false, false]);
  assert.match(late.witness.why, /esbuild did not answer in 0\.001 s/);
  const unasked = await MU.proveStore(base, mv.code, mv, { witness: false });
  assert.equal(unasked.ok, true);
  assert.equal(unasked.witness, null);
});

/**
 * A made-up src/page-state.js for the made-up page, as F would write it from the table (PAGE: a frozen row a field;
 * createPageState(src?): sealed records, each field the façade's accessor or its row's init, an array a copy), and
 * the ways it could be spoiled: { [field]: init text } changes rows, `drop` a row, `recOf` a row's record, `make` the
 * line that gives a field its init, `seal` how a record is closed.
 */
function pageStateText(rows, { change = {}, drop = null, recOf = {}, make = 'rec[name] = Array.isArray(row.init) ? row.init.slice() : row.init;', seal = 'Object.seal(r)', head = '' } = {}) {
  return [
    '// made for test/state-move.test.js: the table of the made-up page\'s state, as F would write it',
    head,
    'export const PAGE = Object.freeze({',
    ...rows.filter((r) => r.name !== drop).map((r) => `  ${r.name}: Object.freeze({ rec: '${recOf[r.name] || r.rec}', from: 'src/page.js:${r.line}', init: ${r.name in change ? change[r.name] : r.computed === null ? r.init : 'undefined'} }),`),
    '});',
    'export function createPageState(src) {',
    '  const recs = {};',
    '  for (const [name, row] of Object.entries(PAGE)) {',
    '    const rec = recs[row.rec] || (recs[row.rec] = {});',
    '    if (src) Object.defineProperty(rec, name, { ...Object.getOwnPropertyDescriptor(src, name), enumerable: true });',
    `    else ${make}`,
    '  }',
    `  for (const r of Object.values(recs)) ${seal};`,
    '  return Object.freeze(recs);',
    '}',
    '',
  ].join('\n');
}
const moduleOf = (text) => import('data:text/javascript,' + encodeURIComponent(text));

test('store: each field\'s row in src/page-state.js holds what its let started as, and the records it makes do too (the second review\'s must M-b)', { skip: NO_PARSER }, async () => {
  const base = madeUpPage();
  const mv = MU.moveStore(base);
  const right = await moduleOf(pageStateText(mv.rows));
  const good = MU.rowsAgainstPageState(mv.rows, right);
  assert.deepEqual(good, { held: true, differ: [], rows: MU.FIELDS.length });
  // the same rows by the table (table --check), and the store's proofs with the module
  assert.deepEqual(MU.rowsAgainstPageState(MU.tableRows(MU.readPage(base)), right).differ, []);
  // (the witness is no part of this: held, or not, by the tests above; here without it, so that a tree without esbuild holds the rows)
  const proofs = await MU.proveStore(base, mv.code, mv, { pageState: right, witness: false });
  assert.deepEqual([proofs.ok, proofs.rows.held, proofs.rows.differ], [true, true, []]);
  // before F there is no page-state.js: not held, and said so; the proofs stand on the rest
  const before = await MU.proveStore(base, mv.code, mv, { pageState: null, witness: false });
  assert.deepEqual([before.ok, before.rows.held, before.rows.why], [true, false, 'no src/page-state.js in the tree (before F)']);
  for (const [why, opts, seen] of [
    ['a literal\'s row with another init (the review\'s: dirty2 false, its let true)', { change: { dirty2: 'false' } }, /^dirty2: its row's init is false, page\.js's let starts it as true$/],
    ['an element of an array\'s init', { change: { gone: '[1, 0, 1]' } }, /^gone: its row's init is \[1, 0, 1\], page\.js's let starts it as \[1, 0, 0\]$/],
    ['-Infinity written Infinity', { change: { lastPanAddrAt: 'Infinity' } }, /^lastPanAddrAt: its row's init is Infinity/],
    ['a computed row given a value', { change: { flagsSnap: 'null' } }, /^flagsSnap: its row's init is null, and its initializer is computed \(getFlags\(\)\)/],
    ['a row of another record', { recOf: { glide: 'view' } }, /^glide: the table's hand, page-state\.js's view$/],
    ['a row missing', { drop: 'toyAsked' }, /^toyAsked: the table's layout, page-state\.js's none$/],
    ['an init the records do not take', { make: 'rec[name] = undefined;' }, /^createPageState\(\)\.pane\.dirty2 starts as undefined, not true$/],
    ['the row\'s own array handed', { make: 'rec[name] = row.init;' }, /^createPageState\(\)\.choice\.sel: its row's own array/],
    ['an array the page cannot grow', { make: 'rec[name] = Array.isArray(row.init) ? Object.freeze(row.init.slice()) : row.init;' }, /^createPageState\(\)\.choice\.sel: an array the page cannot grow or write/],
    ['one array for every state', { head: 'const KEPT = new Map();', make: 'rec[name] = Array.isArray(row.init) ? (KEPT.get(name) || KEPT.set(name, row.init.slice()).get(name)) : row.init;' }, /^createPageState\(\)\.choice\.sel: one array for every state made/],
    ['records the page cannot write', { seal: 'Object.freeze(r)' }, /^createPageState\(\)\.view\.m: the page cannot write it$/],
  ]) {
    const mod = await moduleOf(pageStateText(mv.rows, opts));
    const r = MU.rowsAgainstPageState(mv.rows, mod);
    assert.ok(r.differ.some((x) => seen.test(x)), `${why}: ${r.differ.join(' | ')}`);
    const p = await MU.proveStore(base, mv.code, mv, { pageState: mod, witness: false });
    assert.equal(p.ok, false, `${why}: the store's proofs`);
  }
  // a module without PAGE, or without createPageState
  assert.deepEqual(MU.rowsAgainstPageState(mv.rows, { createPageState: () => ({}) }).differ, ['src/page-state.js exports no PAGE']);
  assert.ok(MU.rowsAgainstPageState(mv.rows, { PAGE: right.PAGE }).differ.includes('src/page-state.js exports no createPageState'));
  // the values of the literal initializers, as a row holds them
  assert.deepEqual([MU.literalValue('-Infinity'), MU.literalValue('[1, -0, "a", `b`]'), MU.literalValue('undefined'), MU.literalValue("'#0f766e'")], [-Infinity, [1, -0, 'a', 'b'], undefined, '#0f766e']);
  assert.throws(() => MU.literalValue('getFlags()'), /not a literal initializer/);
  assert.equal(MU.sameValue([1, 0], [1, -0]), false, 'arrays element by element, by Object.is');
});

// ─────────────────────────────────────────────── pins ──────────────────────────────────────────────────────────────
// (in memory: the tool's command line lists a tree's tests; this file starts no process, and lists src/ alone)
/** A made-up tree: the made-up page and tests that read it, some of which pin a line the move rewrites. */
function madeUpTree() {
  const page = madeUpPage() + 'function quiet() { if (isOk(m.st)) { paneOff(); } }\n';
  return {
    page,
    tests: {
      'test/pins.test.js': [
        "import fs from 'node:fs';",
        "const page = fs.readFileSync(new URL('../src/page.js', import.meta.url), 'utf8');",
        "assert.ok(page.includes('if (dirty2) { dirty2 = false;'));",                    // a string: renamed
        'assert.match(page, /isOk\\(m\\.st\\)\\) \\{ paneOff\\(\\); \\}/);',                // a pattern: renamed
        'assert.ok(page.includes(`({ glide } = loop.next());`));',                         // a template: renamed
        'assert.match(page, /\\{ glide \\} = loop/);',                                     // a pattern over a shorthand: by hand
        "assert.ok(page.includes('function sizeOf(m) {'));",                               // still holds: no pin
        // a piece of a template with a hole is a fragment of a text built at run time (page-tape.test.js's `; }, set `
        // stopped the store at S on 7fe34ba): no pin, though it holds on the old text and not on the new
        'const built = `${tag} { dirty2 = false;`;',
        '',
      ].join('\n'),
      'test/other.test.js': "assert.ok('if (dirty2) { dirty2 = false;'.length > 0);\n",   // reads no file: no reader
    },
  };
}
const moved = (old, mv) => [{ file: 'page.js', old, now: mv.code, edits: mv.edits }];

test('pins: a test that pins a line the move rewrites is found, with the rename it takes', { skip: NO_PARSER }, () => {
  const { page, tests } = madeUpTree();
  const mv = MU.moveStore(page);
  const r = MU.findPins(moved(page, mv), { files: Object.keys(tests), read: (rel) => tests[rel] });
  assert.equal(r.readers, 1);
  assert.deepEqual(r.pins.map((p) => [p.line, p.kind, p.suggestion]), [
    [3, 'string', "'if (page.pane.dirty2) { page.pane.dirty2 = false;'"],
    [4, 'regex', '/isOk\\(page\\.view\\.m\\.st\\)\\) \\{ paneOff\\(\\); \\}/'],
    [5, 'template', '({ glide: page.hand.glide } = loop.next());'],
    [6, 'regex', null],
  ]);
  assert.equal(r.pins[3].why, 'its match holds a shorthand property written out');
  const renamed = MU.renamePins(tests['test/pins.test.js'], r.pins);
  for (const p of r.pins.filter((x) => x.suggestion !== null)) assert.ok(renamed.includes(p.suggestion), p.suggestion);
  assert.ok(renamed.includes('/\\{ glide \\} = loop/'), 'the one with no rename is left as it was');
  assert.ok(MU.isPinFile('test/x.test.js') && MU.isPinFile('tools/check/pane/a.mjs') && MU.isPinFile('tools/check.mjs'));
  assert.ok(!MU.isPinFile('test/state-move.test.js') && !MU.isPinFile('tools/build.mjs') && !MU.isPinFile('test/data.json'));
});

test('--check, tests too: a pinned test passes renamed, and fails left as it was, renamed by hand, or changed beside its rename', { skip: NO_PARSER }, () => {
  const { page, tests } = madeUpTree();
  const base = { ...tests, 'test/pins.test.js': tests['test/pins.test.js'].replace('assert.match(page, /\\{ glide \\} = loop/);\n', '') };
  const mv = MU.moveStore(page);
  const files = Object.keys(base);
  const pins = MU.findPins(moved(page, mv), { files, read: (rel) => base[rel] });
  const renamed = { ...base, 'test/pins.test.js': MU.renamePins(base['test/pins.test.js'], pins.pins) };
  const held = (tree, strict = true) => MU.checkPinnedTests(moved(page, mv), { files, readBase: (rel) => base[rel], readTree: (rel) => tree[rel], strict });
  const good = held(renamed);
  assert.equal(good.ok, true, JSON.stringify(good));
  assert.deepEqual(good.rows.map((x) => [x.file, x.pins, x.same]), [['test/pins.test.js', 3, true]]);
  const spoil = (from, to) => ({ ...renamed, 'test/pins.test.js': (() => { assert.ok(renamed['test/pins.test.js'].includes(from), from); return renamed['test/pins.test.js'].replace(from, to); })() });
  for (const [why, tree] of [
    ['left as it was', base],
    ['a pattern renamed to another record', spoil('page\\.view\\.m', 'page\\.pane\\.m')],
    ['a line beside the renames changed', spoil("'function sizeOf(m) {'", "'function sizeOf(m)  {'")],
  ]) {
    const r = held(tree);
    assert.equal(r.ok, false, why);
    assert.equal(r.rows[0].same, false, why);
  }
  // a pin with no rename: a strict check (store) fails; another owes a hand edit, listed and not judged
  const withHand = { ...tests };
  const strict = MU.checkPinnedTests(moved(page, mv), { files: Object.keys(withHand), readBase: (rel) => withHand[rel], readTree: (rel) => withHand[rel], strict: true });
  assert.equal(strict.ok, false);
  const loose = MU.checkPinnedTests(moved(page, mv), { files: Object.keys(withHand), readBase: (rel) => withHand[rel], readTree: (rel) => withHand[rel], strict: false });
  assert.equal(loose.ok, true);
  assert.equal(loose.rows[0].same, null);
  assert.deepEqual(loose.rows[0].byHand, [':6 its match holds a shorthand property written out']);
});

// ─────────────────────────────────────────────── facade ────────────────────────────────────────────────────────────
test('facade, on a made-up page: the import, the façade before the first bag that takes it, `page` last in that bag', { skip: NO_ESBUILD }, () => {
  const base = madeUpPage().replace('const loop = createPageLoop({ ', '// the loop\nconst loop = createPageLoop({\n  ').replace(', sizeOf });', ',\n  sizeOf,\n});')
    .replace("import { getFlags", "import { createDisc } from './disc.js';\nimport { getFlags") + 'const disc2 = createDisc({ getGlide: () => glide });\n';
  const mv = MU.moveFacade(base);
  assert.deepEqual(mv.bags, ['createPageLoop'], 'an engine\'s bag (disc.js) keeps its narrow getter and takes no page');
  const lines = mv.code.split('\n');
  assert.equal(lines[3], MU.PAGE_IMPORT, 'after the last import');
  const at = lines.indexOf('const page = createPageState({');
  const n = MU.FIELDS.length;                                  // (one line of accessors a field: the table's own count)
  assert.deepEqual(lines.slice(at - 2, at + 2), [...MU.FACADE_COMMENT, 'const page = createPageState({', '  get m() { return m; }, set m(v) { m = v; },']);
  assert.deepEqual(lines.slice(at + n + 1, at + n + 5), ['});', '', '// the loop', 'const loop = createPageLoop({'], 'before the bag and its comment');
  assert.deepEqual(lines.slice(at + n + 6, at + n + 9), ['  sizeOf,', '  page,', '});']);
  const p = MU.proveFacade(base, mv.code, mv);
  assert.equal(p.ok, true, JSON.stringify(p));
  assert.equal(p.accessors, 2 * n);
  // then the store: the façade goes, `page` stands after the imports, and every proof holds
  const st = MU.moveStore(mv.code);
  assert.equal(st.facade, true);
  assert.ok(!st.code.includes('get m()'), 'the façade went');
  assert.ok(st.code.includes('  sizeOf,\n  page,\n});'), 'the bag keeps its page');
  assert.ok(!st.code.includes(`\n${MU.PAGE_IMPORT}\n${MU.PAGE_IMPORT}`), 'one import');
  return MU.proveStore(mv.code, st.code, st).then((ps) => assert.equal(ps.ok, true, JSON.stringify(ps)));
});

test('facade --check: the façade passes, and each spoiled copy fails', { skip: NO_PARSER }, () => {
  const base = madeUpPage().replace("import { getFlags", "import { createDisc } from './disc.js';\nimport { getFlags") + 'const disc2 = createDisc({ getGlide: () => glide });\n';
  const mv = MU.moveFacade(base);
  assert.equal(MU.checkFacade(base, mv.code).ok, true);
  const spoiled = {
    'an accessor missing': [mv.code.replace('  get probe() { return probe; }, set probe(v) { probe = v; },\n', ''), (p) => p.missing.length === 2],
    'an accessor over another let': [mv.code.replace('get probe() { return probe; }', 'get probe() { return glide; }'), (p) => p.wrongAccessors.length === 1],
    'page handed to an engine\'s bag too': [mv.code.replace('createDisc({ getGlide: () => glide })', 'createDisc({ getGlide: () => glide, page })'), (p) => !p.unmoved],
    'a line changed by hand': [mv.code.replace('function sizeOf(m) { return m ? m.length', 'function sizeOf(m) { return m ? m.size'), (p) => !p.unmoved],
  };
  for (const [why, [text, seen]] of Object.entries(spoiled)) {
    assert.notEqual(text, mv.code, why);
    const r = MU.checkFacade(base, text);
    assert.equal(r.ok, false, why);
    assert.equal(r.same, false, why);
    assert.equal(r.proofs.ok, false, `${why}: the proofs of the text alone`);
    assert.ok(seen(r.proofs), `${why}: ${JSON.stringify(r.proofs)}`);
  }
});

test('facade: on this tree, before the first bag of a page part, with page last in each bag of the ten parts that takes it', { skip: BEFORE_STORE }, () => {
  const base = read('src/page.js');
  if (SM.findFacade(SM.readPage(base))) { assert.throws(() => SM.moveFacade(base), /façade already/); return; }
  const mv = SM.moveFacade(base);
  assert.equal(mv.before, 'createPaneBridge');
  const files = new Set();
  const P = SM.readPage(base);
  for (const b of P.bags) if (mv.bags.includes(b.id)) files.add(b.file.replace(/^\.\//, ''));
  assert.deepEqual([...files].sort(), [...SM.PAGE_PARTS].sort(), 'the ten page parts, and no engine');
  assert.equal(SM.proveFacade(base, mv.code, mv).ok, true);
});

test('facade: the census of this tree with its façade made is the census of the tree, measure for measure (the façade writes no field)', { skip: BEFORE_STORE }, () => {
  // the review's MUST 0: each accessor `set f(v) { f = v; }` was counted as page.js writing f, so F's census rose by 17
  const base = read('src/page.js');
  if (SM.findFacade(SM.readPage(base))) return;               // (F has landed: the baseline's test holds the tree)
  const made = SM.moveFacade(base).code;
  const before = SM.census(read, { files: SRC_FILES });
  const after = SM.census((rel) => (rel === 'src/page.js' ? made : read(rel)), { files: SRC_FILES });
  assert.deepEqual(SM.censusMeasures(after), SM.censusMeasures(before));
  assert.deepEqual(after.bags.map((b) => b.unread), before.bags.map((b) => b.unread), 'and no key is read or unread for it');
});

test('facade: the census of a made-up page with its façade made is its census, though a setter of the façade writes every field', { skip: NO_PARSER }, () => {
  const page = madeUpPage();
  const files = { 'src/page.js': page, 'src/page-loop.js': 'export function createPageLoop(deps) { return deps; }\n' };
  const f = MU.moveFacade(page);
  const c0 = MU.census((rel) => files[rel], { files: Object.keys(files) });
  const c1 = MU.census((rel) => (rel === 'src/page.js' ? f.code : files[rel]), { files: Object.keys(files) });
  assert.deepEqual(MU.censusMeasures(c1), MU.censusMeasures(c0));
});

// ─────────────────────────────────────────────── reader ────────────────────────────────────────────────────────────
/** A made-up page part (page-cards.js) and the page that hands it its bag: every form a reader meets. */
function madeUpReader() {
  const page = madeUpPage()
    .replace("import { createPageLoop } from './page-loop.js';", "import { createPageLoop } from './page-loop.js';\nimport { createCardsUI } from './page-cards.js';")
    + 'const cards = createCardsUI({ getModel: () => m, getGlide: () => glide, getSel: () => sel, getToy: () => toy, setDirty2: (v) => { dirty2 = v; }, setGlide: (v) => { glide = v; }, getDisc: () => disc, isOk: () => true });\n';
  const part = [
    "export function createCardsUI(deps) {",                                  // 1
    "  const {",                                                              // 2
    "    getModel,",                                                          // 3  every use moves: the key leaves
    "    getGlide,",                                                          // 4  passed on once: stays
    "    setDirty2,",                                                         // 5  every use moves: leaves
    "    setGlide,",                                                          // 6  its value used once: stays
    "    getDisc,",                                                           // 7  a part's getter: not the reader's
    "    getToy,",                                                            // 8  called optionally: stays
    "  } = deps;",                                                            // 9
    "  const draw = () => { const m = getModel(); if (m && getGlide()) setDirty2(true); return m; };",
    "  const later = () => setGlide(null);",                                  // 11 a setter whose value is returned
    "  setGlide(null);",                                                      // 12
    "  const plan = { glide: getGlide, toy: getToy?.() };",                   // 13 passed on; an optional call
    "  return { draw, later, plan, disc: getDisc(), sel: () => deps.getSel(), ok: typeof deps.getSel === 'function' };",
    "}",                                                                      // 15
    "export function buildCards(deps) { return deps.getModel() ? deps.getSel().length : 0; }",   // 16 a function of deps
    "export function syncCards(deps) {",                                      // 17 a use before the bag is taken apart
    "  if (!deps.getModel()) return null;",                                   // 18 reads deps.page: page is bound below
    "  const { getSel } = deps;",                                             // 19 every key leaves: page alone stays
    "  return getSel();",                                                     // 20
    "}",                                                                      // 21
    '',
  ].join('\n');
  return { page, part };
}

test('reader, on a made-up page part: the calls move, the keys leave, page joins, and the rest is listed', { skip: NO_PARSER }, async () => {
  const { page, part } = madeUpReader();
  const mv = MU.moveReader(page, part, 'page-cards.js');
  assert.deepEqual(mv.code.split('\n'), [
    'export function createCardsUI(deps) {',
    '  const {',
    '    getGlide,',
    '    setGlide,',
    '    getDisc,',
    '    getToy,',
    '    page,',
    '  } = deps;',
    '  const draw = () => { const m = page.view.m; if (m && page.hand.glide) page.pane.dirty2 = true; return m; };',
    '  const later = () => setGlide(null);',
    '  page.hand.glide = null;',
    '  const plan = { glide: getGlide, toy: getToy?.() };',
    "  return { draw, later, plan, disc: getDisc(), sel: () => page.choice.sel, ok: typeof deps.getSel === 'function' };",
    '}',
    'export function buildCards(deps) { return deps.page.view.m ? deps.page.choice.sel.length : 0; }',
    'export function syncCards(deps) {',
    '  if (!deps.page.view.m) return null;',
    '  const { page } = deps;',
    '  return page.choice.sel;',
    '}',
    '',
  ]);
  assert.deepEqual(mv.left.map((l) => l.at + ' ' + l.kind), ['setGlide@11 other', 'getGlide@13 passed on', 'getToy@13 optional', 'deps.getSel@14 guard']);
  assert.deepEqual(mv.stats.keysLeft, ['getGlide', 'getSel', 'getToy', 'setGlide']);
  assert.equal(mv.stats.reads, 7);
  assert.equal(mv.stats.writes, 2);
  assert.equal(mv.stats.viaDeps, 1, 'the use above the destructure of syncCards');
  assert.deepEqual(mv.goneLocals, ['getModel', 'getSel', 'setDirty2']);
  const p = await MU.proveReader(part, mv.code, mv, RW);
  assert.equal(p.ok, true, JSON.stringify(p));
  assert.equal(p.chains, 9);
  assert.throws(() => MU.moveReader(page, part.replace('const later', 'const page = 1; const later'), 'page-cards.js'), /declares "page" already/);
  // a bag taken apart away from the head of its function: listed, never passed over in silence
  const nested = MU.moveReader(page, part.replace("export function buildCards(deps) { return", "export function buildCards(deps) { if (deps) { const { getSel } = deps; void getSel; } return"), 'page-cards.js');
  assert.deepEqual(nested.left.filter((l) => l.key === '*').map((l) => l.at + ' ' + l.kind), ['deps@16 taken apart away from the head of its function']);
  assert.throws(() => MU.moveReader(page, part, 'page-views.js'), /hands no bag to page-views.js/);
  // a getter of a let the table does not name is refused (spec-state §6, risk 2), not passed over, and the refusal says
  // the remedy
  const fooBar = freshName('fooBar');
  const unmapped = page.replace('let m = null;', `let m = null, ${fooBar} = 1;`).replace('getToy: () => toy, setDirty2', `getToy: () => toy, get${cap(fooBar)}: () => ${fooBar}, setDirty2`);
  assert.notEqual(unmapped, page);
  assert.throws(() => MU.moveReader(unmapped, part, 'page-cards.js'), new RegExp(`hand a getter or setter of a let the table does not name: createCardsUI\\.get${cap(fooBar)} \\(gets ${fooBar}\\)\\n${fooBar} \\(src/page\\.js:5, reached by the bag of createCardsUI\\): a let the table does not name\\. If it holds state, it is one row`));
});

test('reader: the moved part runs as the old one did, with the page\'s state behind both, a use above the destructure included', { skip: NO_PARSER }, async () => {
  const { page, part } = madeUpReader();
  const mv = MU.moveReader(page, part, 'page-cards.js');
  const state = { m: { st: 1 }, glide: 'g', sel: [1, 2, 3], dirty2: false, toy: 't' };
  const bag = { getModel: () => state.m, getGlide: () => state.glide, getSel: () => state.sel, getToy: () => state.toy, setDirty2: (v) => { state.dirty2 = v; }, setGlide: (v) => { state.glide = v; }, getDisc: () => 'disc', isOk: () => true };
  const rec = { view: { get m() { return state.m; } }, hand: { get glide() { return state.glide; }, set glide(v) { state.glide = v; } }, choice: { get sel() { return state.sel; } }, pane: { set dirty2(v) { state.dirty2 = v; } } };
  const run = async (code, b) => {
    const mod = await import('data:text/javascript,' + encodeURIComponent(code));
    state.glide = 'g'; state.dirty2 = false;
    const ui = mod.createCardsUI(b);
    return JSON.stringify([state.glide, ui.plan.toy, ui.disc, ui.sel(), mod.buildCards(b), mod.syncCards(b), (state.glide = 'g', ui.draw()), state.dirty2]);
  };
  assert.equal(await run(mv.code, { ...bag, page: rec }), await run(part, bag));
});

test('reader --check: the move passes, and each spoiled copy fails', { skip: NO_PARSER }, async () => {
  const { page, part } = madeUpReader();
  const mv = MU.moveReader(page, part, 'page-cards.js');
  assert.equal((await MU.checkReader(page, part, mv.code, 'page-cards.js', RW)).ok, true);
  for (const [why, text, seen] of [
    ['a call left as it was, and its key gone', mv.code.replace('page.view.m; if', 'getModel(); if'), (p) => !p.identity && p.left.includes('getModel@9')],
    ['a field read from another record', mv.code.replace('deps.page.choice.sel.length', 'deps.page.view.sel.length'), (p) => !p.identity && p.chains === 8],
    ['page taken out of the destructure', mv.code.replace('    page,\n', ''), (p) => p.freePage === 5 && p.chains === 4 && !p.identity],
    ['a line changed by hand', mv.code.replace('return m; };', 'return m || null; };'), (p) => !p.identity && !p.unmoved],
    ['a key that left beside another, its call put back', mv.code.replace('return page.choice.sel;', 'return getSel();'), (p) => p.left.includes('getSel@19')],
  ]) {
    assert.notEqual(text, mv.code, why);
    const r = await MU.checkReader(page, part, text, 'page-cards.js', RW);
    assert.equal(r.ok, false, why);
    assert.equal(r.same, false, why);
    assert.equal(r.proofs.ok, false, why + ': the proofs of the text alone');
    assert.ok(seen(r.proofs), why + ': ' + JSON.stringify({ ...r.proofs, firstDifference: undefined }));
  }
});

test('reader: a call in a template literal\'s hole moves, and esbuild\'s witness sees a name left free with none of this tool\'s resolver (the third look\'s should S-2)', { skip: NO_PARSER }, async () => {
  const { page } = madeUpReader();
  // (a resolver that did not visit a template's holes left `${getUhpAngle()}` free in page-loop.js, and every proof of
  // the reader passed: its check of names left free asked the same resolver)
  const part = [
    'export function createCardsUI(deps) {',
    '  const { getModel, getSel: gs, getToy } = deps;',
    '  const key = `${getModel().st}|${gs().length}|${tag`x${getToy()}`}`;',
    '  return key;',
    '}',
    "const tag = (s, ...v) => s.raw.join('') + v.join('');",
    '',
  ].join('\n');
  const mv = MU.moveReader(page, part, 'page-cards.js');
  assert.deepEqual(mv.code.split('\n').slice(0, 4), [
    'export function createCardsUI(deps) {',
    '  const { page } = deps;',
    '  const key = `${page.view.m.st}|${page.choice.sel.length}|${tag`x${page.layout.toy}`}`;',
    '  return key;',
  ]);
  assert.deepEqual(mv.goneLocals, ['getModel', 'getToy', 'gs']);
  const p = await MU.proveReader(part, mv.code, mv, RW);
  assert.equal(p.ok, true, JSON.stringify(p));
  if (NO_ESBUILD) return;
  // the witness alone, on the old text and the moved one: no name free more often
  const w = await MU.readerWitness(part, mv.code, { watch: mv.goneLocals });
  assert.deepEqual([w.ran, w.differ, w.names], [true, [], 0], 'every name of this part is bound (tag too)');
  for (const [why, text, differ] of [
    ['a call left in a hole, its key gone (as that resolver would leave it)', mv.code.replace('${page.layout.toy}', '${getToy()}'), [{ name: 'getToy', old: 0, now: 1 }]],
    ['a short local left in a hole (aliased, as esbuild\'s own names are short)', mv.code.replace('${page.choice.sel.length}', '${gs().length}'), [{ name: 'gs', old: 0, now: 1 }]],
    ['any other name made free', mv.code.replace('return key;', 'return keyRing;'), [{ name: 'keyRing', old: 0, now: 1 }]],
  ]) {
    assert.notEqual(text, mv.code, why);
    assert.deepEqual((await MU.readerWitness(part, text, { watch: mv.goneLocals })).differ, differ, why);
    const pr = await MU.proveReader(part, text, mv, RW);
    assert.equal(pr.ok, false, why);
    assert.deepEqual(pr.witness.differ, differ, why);
  }
  // asked and unable to run (no answer in its time), the proofs do not pass; not asked, they say so and stand on the rest
  const late = await MU.proveReader(part, mv.code, mv, { witnessTimeoutMs: 1 });
  assert.deepEqual([late.witness.ran, late.ok], [false, false]);
  assert.match(late.witness.why, /esbuild did not answer in 0\.001 s/);
  const unasked = await MU.proveReader(part, mv.code, mv, { witness: false });
  assert.deepEqual([unasked.ok, unasked.witness], [true, null]);
});

test('reader: a part whose lane has landed is held to its end state, and a getter call put back in it is seen', { skip: NO_PARSER }, () => {
  const { page, part } = madeUpReader();
  const mv = MU.moveReader(page, part, 'page-cards.js');
  assert.equal(MU.readsPage(part), false);
  assert.equal(MU.readsPage(mv.code), true);
  assert.throws(() => MU.moveReader(page, mv.code, 'page-cards.js'), /declares "page" already \(it reads page: its lane has landed/);
  const end = MU.readerEndState(page, mv.code, 'page-cards.js');
  assert.deepEqual([end.reads, end.movable, end.elsewhere, end.unseen], [true, [], [], []]);
  assert.deepEqual(end.left, ['setGlide@10 (other)', 'getGlide@12 (passed on)', 'getToy@12 (optional)', 'deps.getSel@13 (guard)']);
  // spoiled: a plain call of a getter that stayed (passed on elsewhere), put back; page bound twice; a field read from
  // another record; a record taken whole
  for (const [why, text, seen] of [
    ['a plain call of a field\'s getter', mv.code.replace('toy: getToy?.() };', 'toy: getToy() };'), (e) => e.movable.join() === 'getToy@12'],
    ['page bound elsewhere too', mv.code.replace('  const later', '  const later2 = (page) => page;\n  const later'), (e) => e.elsewhere.join() === 'page@10'],
    ['a field read from another record', mv.code.replace('page.choice.sel;\n}', 'page.view.sel;\n}'), (e) => e.unseen.join() === 'page-cards.js:19 page.view.sel: no field of view'],
    ['a record taken whole', mv.code.replace('  return page.choice.sel;', '  const rec = page.choice;\n  return rec.sel;'), (e) => e.unseen.join() === 'page-cards.js:19 page.choice: the record taken whole'],
  ]) {
    assert.notEqual(text, mv.code, why);
    assert.ok(seen(MU.readerEndState(page, text, 'page-cards.js')), why + ': ' + JSON.stringify(MU.readerEndState(page, text, 'page-cards.js')));
  }
});

/**
 * A second made-up part (for the bag of madeUpReader's page): a call that a test of its own key's presence decides, in
 * each form (the second review's must M-a); a getter called with an argument (S-d, R1); a key written in its host, as a
 * local and through deps. (S-d, R2: the call after the write calls what was written, not the bag's getter); a key taken
 * with a default; and a function declared below its host's destructure and called above it (S-c, S1's hoisting twin).
 */
function madeUpGuards() {
  return [
    'const wrap = (f) => (...a) => [f(...a)];',                                                  // 1
    'export function createCardsUI(deps) {',                                                    // 2
    '  let { getModel, getGlide, getSel, getToy = () => null, setGlide } = deps;',              // 3
    "  const a = typeof getModel === 'function' ? getModel() : null;",                          // 4  guarded: a ?: whose test asks
    '  const b = getSel && getSel();',                                                          // 5  guarded: &&
    '  const c = !getSel || getSel();',                                                         // 6  guarded: || after !
    '  const d = getModel != null ? getModel() : 0;',                                           // 7  guarded: a test against null
    '  if (getModel) { setGlide(null); }',                                                      // 8  setGlide's own key untested: moves
    '  const e = getToy();',                                                                    // 9  defaulted: stays
    '  getGlide = wrap(getGlide);',                                                             // 10 written: every use of getGlide stays
    '  const f = getGlide();',                                                                  // 11
    '  const g = getModel(1);',                                                                 // 12 called with an argument: stays
    '  return { a, b, c, d, e, f, g, m: getModel() };',                                         // 13 no test decides this call: moves
    '}',                                                                                        // 14
    'export function buildCards(deps) {',                                                       // 15
    "  if (typeof deps.getModel !== 'function') return null;",                                  // 16 an early exit that asks
    '  const later = () => deps.getModel();',                                                   // 17 guarded: a closure made after it
    '  if (deps.getSel) { deps.getSel(); }',                                                    // 18 guarded: an if that asks
    '  deps.setGlide = wrap(deps.setGlide);',                                                   // 19 written through deps.
    '  deps.setGlide(null);',                                                                   // 20 stays
    '  return [later(), deps.getToy()];',                                                       // 21 moves
    '}',                                                                                        // 22
    'export function syncCards(deps) {',                                                        // 23
    '  const first = init();',                                                                  // 24 calls a function declared below the destructure
    '  const { getSel } = deps;',                                                               // 25
    '  function init() { return deps.getModel(); }',                                            // 26 hoisted: deps.page, not page
    '  return [first, getSel()];',                                                              // 27
    '}',                                                                                        // 28
    '',
  ].join('\n');
}

test('reader: a call a test of its own key decides stays a call, and so does every use of a key written or taken with a default', { skip: NO_PARSER }, async () => {
  const { page } = madeUpReader();
  const part = madeUpGuards();
  const mv = MU.moveReader(page, part, 'page-cards.js');
  assert.deepEqual(mv.code.split('\n'), [
    'const wrap = (f) => (...a) => [f(...a)];',
    'export function createCardsUI(deps) {',
    '  let { getModel, getGlide, getSel, getToy = () => null, page } = deps;',
    "  const a = typeof getModel === 'function' ? getModel() : null;",
    '  const b = getSel && getSel();',
    '  const c = !getSel || getSel();',
    '  const d = getModel != null ? getModel() : 0;',
    '  if (getModel) { page.hand.glide = null; }',
    '  const e = getToy();',
    '  getGlide = wrap(getGlide);',
    '  const f = getGlide();',
    '  const g = getModel(1);',
    '  return { a, b, c, d, e, f, g, m: page.view.m };',
    '}',
    'export function buildCards(deps) {',
    "  if (typeof deps.getModel !== 'function') return null;",
    '  const later = () => deps.getModel();',
    '  if (deps.getSel) { deps.getSel(); }',
    '  deps.setGlide = wrap(deps.setGlide);',
    '  deps.setGlide(null);',
    '  return [later(), deps.page.layout.toy];',
    '}',
    'export function syncCards(deps) {',
    '  const first = init();',
    '  const { page } = deps;',
    '  function init() { return deps.page.view.m; }',
    '  return [first, page.choice.sel];',
    '}',
    '',
  ]);
  assert.deepEqual(mv.left.map((l) => `${l.at} ${l.kind}`), [
    'getModel@4 guard', 'getModel@4 guarded', 'getSel@5 guard', 'getSel@5 guarded', 'getSel@6 guard', 'getSel@6 guarded',
    'getModel@7 guard', 'getModel@7 guarded', 'getModel@8 guard', 'getToy@9 defaulted', 'getGlide@10 written',
    'getGlide@10 passed on', 'getGlide@11 written', 'getModel@12 other',
    'deps.getModel@16 guard', 'deps.getModel@17 guarded', 'deps.getSel@18 guard', 'deps.getSel@18 guarded',
    'deps.setGlide@19 written', 'deps.setGlide@19 passed on', 'deps.setGlide@20 written',
  ]);
  assert.deepEqual(mv.goneLocals, ['getSel', 'setGlide'], 'setGlide leaves createCardsUI\'s destructure, getSel syncCards\'s (it stays in createCardsUI\'s)');
  assert.deepEqual([mv.stats.reads, mv.stats.writes, mv.stats.viaDeps], [4, 1, 1]);
  const p = await MU.proveReader(part, mv.code, mv, RW);
  assert.equal(p.ok, true, JSON.stringify(p));
  const end = MU.readerEndState(page, mv.code, 'page-cards.js');
  assert.deepEqual([end.movable, end.elsewhere, end.unseen], [[], [], []], 'the move is at its end state: a guarded call is no call the reader would move');
  // run, the old part and the moved one on the same state: the same answers (the old tool's move threw in syncCards,
  // whose init read page before its const, and read the field where the wrapped getter was called)
  const state = { m: { st: 1 }, glide: 'g', sel: [1, 2, 3], toy: 't' };
  const bag = () => ({ getModel: () => state.m, getGlide: () => state.glide, getSel: () => state.sel, getToy: () => state.toy, setGlide: (v) => { state.glide = v; } });
  const rec = { view: { get m() { return state.m; } }, hand: { get glide() { return state.glide; }, set glide(v) { state.glide = v; } }, choice: { get sel() { return state.sel; } }, layout: { get toy() { return state.toy; } } };
  const run = async (code, withPage) => {
    const mod = await import('data:text/javascript,' + encodeURIComponent(code));
    const out = [];
    for (const f of ['createCardsUI', 'buildCards', 'syncCards']) { state.glide = 'g'; const b = withPage ? { ...bag(), page: rec } : bag(); out.push(mod[f](b), state.glide); }
    return JSON.stringify(out);
  };
  assert.equal(await run(mv.code, true), await run(part, false));
  // a use inside a pattern of the parameters that page would join: refused, never written where page is not yet bound
  assert.throws(() => MU.moveReader(page, 'export function createCardsUI({ getSel, n = getSel() }) { return n; }\n', 'page-cards.js'), /takes its bag apart in its parameters, and a key's use stands in that pattern/);
});

test('reader: the tests that build a moved part with a bag of their own and no page are listed (the second review\'s should S-e)', { skip: NO_PARSER }, () => {
  const { page, part } = madeUpReader();
  const mv = MU.moveReader(page, part, 'page-cards.js');
  assert.deepEqual([mv.receivers, mv.movedKeys], [['createCardsUI'], ['getGlide', 'getModel', 'getSel', 'setDirty2', 'setGlide']]);
  const tests = {
    'test/cards.test.js': [
      "import { createCardsUI } from '../src/page-cards.js';",
      'const a = createCardsUI({ getModel: () => 1, getSel: () => [], other: 2 });',    // its own bag, no page: listed
      'const b = createCardsUI({ getModel: () => 1, page: {} });',                       // a page stand-in: not listed
      'const c = createCardsUI(makeDeps());',                                             // a bag made elsewhere: listed
      'const d = createCardsUI({ isOk: () => true });',                                   // hands no key the move reads through page
      '',
    ].join('\n'),
    'test/other.test.js': "import { createCardsUI } from './somewhere.js';\ncreateCardsUI({ getModel: () => 1 });\n",   // not the part
  };
  assert.deepEqual(MU.findBuilders(mv, { files: Object.keys(tests), read: (rel) => tests[rel] }), [
    { file: 'test/cards.test.js', line: 2, receiver: 'createCardsUI', how: 'own bag', keys: ['getModel', 'getSel'] },
    { file: 'test/cards.test.js', line: 4, receiver: 'createCardsUI', how: 'made elsewhere', keys: [] },
  ]);
});

test('reader: on this tree, the calls a test of their own key decides stay calls (play-controller.js, page-loop.js)', { skip: TREE_SKIP }, (t) => {
  // the three places of d41fa24 the second review named (must M-a); a place whose text has changed since is said, not held
  const page = read('src/page.js');
  for (const [file, key, text] of [
    ['play-controller.js', 'getChartKind', "typeof deps.getChartKind === 'function' ? deps.getChartKind() : ''"],
    ['play-controller.js', 'getUhpAngle', "typeof deps.getUhpAngle === 'function' ? round9(deps.getUhpAngle()) : 0"],
    ['page-loop.js', 'isGuestOpaque3', '!!(deps.isGuestOpaque3 && deps.isGuestOpaque3())'],
  ]) {
    const code = read('src/' + file);
    if (!code.includes(text)) { t.diagnostic(`${file}: ${text} is not there now; not held`); continue; }
    if (SM.readsPage(code)) continue;                       // (its lane has landed with the call kept: the text is there)
    const mv = SM.moveReader(page, code, file);
    assert.ok(mv.code.includes(text), `${file}: ${text} stays as it is`);
    const line = code.slice(0, code.indexOf(text)).split('\n').length;
    assert.ok(mv.left.some((l) => l.at === `deps.${key}@${line}` && l.kind === 'guarded'), `${file}: deps.${key}@${line} is listed as guarded`);
  }
});

test('reader: on this tree, each of the ten page parts moves and passes its proofs, esbuild\'s witness among them, or, its lane landed, holds its end state', { skip: TREE_SKIP }, async () => {
  const page = read('src/page.js');
  for (const f of SM.PAGE_PARTS) {
    const code = read('src/' + f);
    if (SM.readsPage(code)) {
      const e = SM.readerEndState(page, code, f);
      assert.deepEqual({ movable: e.movable, elsewhere: e.elsewhere, unseen: e.unseen }, { movable: [], elsewhere: [], unseen: [] }, f + ': its end state');
      continue;
    }
    const mv = SM.moveReader(page, code, f);
    const p = await SM.proveReader(code, mv.code, mv, RW);
    assert.equal(p.ok, true, f + ': ' + JSON.stringify({ ...p, firstDifference: p.firstDifference.slice(0, 300) }));
    if (RW.witness) assert.deepEqual([p.witness.ran, p.witness.differ], [true, []], f + ': esbuild\'s witness');
    // and the move made is at its end state
    const e = SM.readerEndState(page, mv.code, f);
    assert.deepEqual({ movable: e.movable, elsewhere: e.elsewhere, unseen: e.unseen }, { movable: [], elsewhere: [], unseen: [] }, f + ': the move\'s end state');
  }
});

// ─────────────────────────────────────────────── the census ────────────────────────────────────────────────────────
/** A made-up tree in memory: a page with two bags, their receivers, and a file no bag goes to. */
function madeUpCensusTree() {
  return {
    'src/page.js': [
      "import { createCardsUI } from './page-cards.js';",
      "import { createDisc } from './disc.js';",
      'let m = null, glide = null, dirty2 = true, sel = [], disc = null;',
      'const page = createPageState();',                             // the state, as page.js holds it after F (and S)
      'const cards = createCardsUI({ getModel: () => m, getGlide: () => glide, setDirty2: (v) => { dirty2 = v; }, onTap: () => { glide = null; }, getSel: () => sel, unused: 1, page });',
      'disc = createDisc(canvas, { getModel: () => m, onPan: () => { dirty2 = true; } });',
      'function go() { m = 1; }',
      '',
    ].join('\n'),
    'src/page-cards.js': [
      'export function createCardsUI(deps) {',
      '  const { getModel, getGlide } = deps;',                      // getGlide taken apart and never used: unread
      '  const f = () => getModel() && deps.onTap();',
      '  deps.page.view.m = 2;',                                    // a write of a field's chain: a writer of m
      '  return helper(deps);',                                     // the bag handed on to a function of the file: followed
      '}',
      'function helper(d) { return d.getSel(); }',
      '',
    ].join('\n'),
    'src/disc.js': 'export function createDisc(canvas, { getModel = () => null, onPan = () => {} } = {}) { return getModel; }\n',
    'src/plan-x.js': 'export function plan(steps) { return steps; }\n',   // no bag goes here
  };
}
const censusOf = (files) => MU.census((rel) => files[rel], { files: Object.keys(files) });

test('the census, on a made-up tree: each bag\'s keys, getters, setters and unread keys, and each field\'s writers', { skip: NO_PARSER }, () => {
  const files = madeUpCensusTree();
  const c = censusOf(files);
  assert.deepEqual(c.bags.map(({ id, file, handed, getters, setters, keys, of, unread }) => ({ id, file, handed, getters, setters, keys, of, unread })), [
    { id: 'createCardsUI', file: 'page-cards.js', handed: 6, getters: 3, setters: 1, keys: ['getGlide', 'getModel', 'getSel', 'onTap', 'setDirty2', 'unused'],
      of: { getGlide: 'get glide', getModel: 'get m', getSel: 'get sel', setDirty2: 'set dirty2' }, unread: ['getGlide', 'setDirty2', 'unused'] },
    { id: 'createDisc', file: 'disc.js', handed: 2, getters: 1, setters: 0, keys: ['getModel', 'onPan'], of: { getModel: 'get m' }, unread: ['onPan'] },
  ]);
  assert.deepEqual(c.writers.m, ['page-cards.js', 'page.js']);
  assert.deepEqual(c.writers.glide, ['page-cards.js']);
  assert.deepEqual(c.writers.dirty2, ['disc.js', 'page-cards.js']);
  assert.deepEqual(c.writers.sel, []);
  assert.deepEqual(c.unseen, []);
  assert.deepEqual(c.totals, { bags: 2, handed: 8, getters: 4, setters: 1, unread: 4, unknown: 0 });
  assert.deepEqual(censusOf(files), c, 'two censuses of one tree are one');
  assert.throws(() => MU.census((rel) => files[rel]), /hand it the files of src\//);
  // a bag handed on where the census cannot follow it: no key of it is called unread
  const escaped = { ...files, 'src/page-cards.js': files['src/page-cards.js'].replace('return helper(deps);', 'return { ...deps };') };
  const e = censusOf(escaped).bags[0];
  assert.equal(e.unread, null);
  assert.equal(e.why, 'the bag escapes where the census cannot follow it');
});

/**
 * A made-up tree whose bags hold every form of a key the real bags hold (S/reports/state-move.review2.rv/bagforms.mjs
 * on d41fa24: a let by its value, an array, a conditional, a call, a member, a shorthand of no binding of page.js's, a
 * part by shorthand and by name, an object whose closure writes, closures of none to two parameters with a block or
 * not, getters and setters with a block or not, a literal), and a bag of 52 keys of which 12 are getters: the sizes a
 * count wrong only in a large bag hides behind (the second review's should S-a: E1, E5, E6, E7 passed every test). The
 * state's page goes to both: to the bag of a page part (page-api.js), where it is not counted, and to an engine's
 * (zipview.js), where it is a key like any other, and the page handed on whole (the third look's should S-1).
 */
function madeUpFormsTree() {
  const twelve = MU.FIELDS.map((f) => f.name).filter((n) => !['m', 'glide', 'dirty2', 'sel'].includes(n)).slice(0, 12);
  return {
    'src/page.js': [
      "import { createZipView } from './zipview.js';",
      "import { createBigUI } from './page-api.js';",
      "import { makeCanvas, perf, fitIt } from './x.js';",
      `let m = null, glide = null, dirty2 = true, sel = [], disc = null, ${twelve.map((n) => `${n} = 0`).join(', ')};`,
      'const page = createPageState();',
      'function sizeOf() { return 1; }',
      'const zv = createZipView({',
      '  disc,',                                                    // a let by its value
      '  under: [m, sel],',                                         // an array
      '  bar: m ? 1 : 2,',                                          // a conditional
      '  canvas: makeCanvas(),',                                    // a call
      '  span: perf.span,',                                         // a member
      '  root,',                                                    // a shorthand of no binding of page.js's
      '  sizeOf,',                                                  // a part by shorthand
      '  fit: fitIt,',                                              // a part by name
      '  host: { frame: () => { dirty2 = true; } },',               // an object whose closure writes: a writer
      '  onPick: (a, b) => { glide = a; },',                        // a closure of two that writes
      '  onLook: (a) => fitIt(a),',                                 // a closure of one
      '  onTap: () => { fitIt(); },',                               // a closure with a block
      '  getGlide: () => { return glide; },',                       // a getter with a block
      '  getModel: () => m,',                                       // a getter
      '  setSel: (v) => { sel = v; },',                             // a setter
      '  setModel: (v) => m = v,',                                  // a setter without a block
      '  isOn: () => true,',                                        // a closure that gets no field
      "  label: 'zip',",                                            // a literal
      '  page,',
      '});',
      `const big = createBigUI({ ${twelve.map((n, i) => `get${i}: () => ${n}`).join(', ')}, ${Array.from({ length: 40 }, (_, i) => `k${i}: ${i}`).join(', ')}, page });`,
      '',
    ].join('\n'),
    'src/zipview.js': 'export function createZipView(deps) { const { disc, under, host, getModel, setSel } = deps; return [disc, under, host, getModel, setSel, deps.onPick]; }\n',
    'src/page-api.js': 'export function createBigUI(deps) { return deps.get0() + deps.k0; }\n',
  };
}

test('the census, on a made-up tree of every form a real bag\'s key takes, and a bag of 52 keys and 12 getters: exact counts', { skip: NO_PARSER }, () => {
  assert.deepEqual([...MU.PAGE_PARTS].sort(), [...PAGE_PART_FILES].sort(), 'the ten page parts of spec-state §1, as the count with none of the census\'s code knows them');
  const files = madeUpFormsTree();
  const c = censusOf(files);
  const [zv, big] = c.bags;
  assert.deepEqual({ id: zv.id, handed: zv.handed, getters: zv.getters, setters: zv.setters, keys: zv.keys, of: zv.of, unread: zv.unread }, {
    id: 'createZipView', handed: 19, getters: 2, setters: 2,
    keys: ['bar', 'canvas', 'disc', 'fit', 'getGlide', 'getModel', 'host', 'isOn', 'label', 'onLook', 'onPick', 'onTap', 'page', 'root', 'setModel', 'setSel', 'sizeOf', 'span', 'under'],
    of: { getGlide: 'get glide', getModel: 'get m', setModel: 'set m', setSel: 'set sel' },
    unread: ['bar', 'canvas', 'fit', 'getGlide', 'isOn', 'label', 'onLook', 'onTap', 'page', 'root', 'setModel', 'sizeOf', 'span'],
  });
  assert.deepEqual([big.id, big.file, big.handed, big.getters, big.setters, big.keys.length, Object.keys(big.of).length, big.unread.length], ['createBigUI', 'page-api.js', 52, 12, 0, 52, 12, 50]);
  assert.deepEqual(c.totals, { bags: 2, handed: 71, getters: 14, setters: 2, unread: 63, unknown: 0 });
  assert.deepEqual([c.writers.dirty2, c.writers.glide, c.writers.sel, c.writers.m], [['zipview.js'], ['zipview.js'], ['zipview.js'], ['zipview.js']], 'the object whose closure writes, the closure, and the setters');
  assert.deepEqual(c.unseen, ['page.js:26 page: the page handed on whole'], 'the state handed to an engine is the page handed on; to a page part, the record itself');
  // and the count again with none of the census's code agrees, bag by bag
  c.bags.forEach((b, i) => assert.deepEqual({ handed: b.handed, keys: b.keys, getters: b.getters, setters: b.setters }, bagsCountedAgain(files['src/page.js'], MU)[i], b.id));
});

test('the census reads every file of src/ for writes, in every form of a write, and lists the forms it cannot see', { skip: NO_PARSER }, () => {
  const files = madeUpCensusTree();
  const writes = (code) => censusOf({ ...files, 'src/plan-x.js': code });
  // a file no bag goes to (the review's spoiling I): its writes are seen, in each form
  for (const [code, field] of [
    ['export function reset(page) { page.view.m = null; }', 'm'],
    ['export function f(deps) { deps.page.choice.sel.push(1); deps.page.choice.sel = []; }', 'sel'],
    ['export function f(page, o) { ({ a: page.hand.glide } = o); }', 'glide'],
    ['export function f(page, o) { [page.pane.dirty2] = o; }', 'dirty2'],
    ['export function f(page) { page.pane.dirty2++; }', 'dirty2'],
    ['export function f(page, xs) { for (page.hand.glide of xs); }', 'glide'],
    ['export function f(page) { delete page.hand.glide; }', 'glide'],
  ]) assert.ok(writes(code).writers[field].includes('plan-x.js'), code);
  // a read is no write
  assert.ok(!writes('export function f(page) { return page.view.m + page.pane.dirty2; }').writers.m.includes('plan-x.js'));
  // the forms through which a field could be written that the census cannot name
  for (const [code, what] of [
    ['export function f(page) { const v = page.view; v.m = 1; }', 'plan-x.js:1 page.view: the record taken whole'],
    ['export function f(page, k) { page.view[k] = 1; }', 'plan-x.js:1 page.view[…]: a field reached by a computed key'],
    ['export function f(page) { const { view } = page; view.m = 1; }', 'plan-x.js:1 page taken apart into its records'],
    ['export function f(page) { page.view.zz = 1; }', 'plan-x.js:1 page.view.zz: no field of view'],
  ]) assert.deepEqual(writes(code).unseen, [what], code);
  // the page itself going where its chains are no longer page.<rec>.<field> (the second review's should S-b: A1 to A4
  // were neither followed nor listed)
  for (const [code, what] of [
    ['export function resetModel(st) { st.view.m = null; }', ['plan-x.js:1 st.view.m: a chain of the page\'s records on another name']],                    // A1
    ['export function f(deps) { const { page } = deps; resetModel(page); }', ['plan-x.js:1 page: the page handed on whole']],                                  // A1, its call
    ['export function f(deps) { const { page } = deps; const st = page; st.view.m = null; }', ['plan-x.js:1 page: the page handed on whole', 'plan-x.js:1 st.view.m: a chain of the page\'s records on another name']], // A2
    ['export function f(deps) { const { page: st } = deps; st.hand.glide = null; }', ['plan-x.js:1 page taken under another name, or taken apart', 'plan-x.js:1 st.hand.glide: a chain of the page\'s records on another name']], // A3
    ['page["view"].m = null;', ['plan-x.js:1 page["view"]: a record reached by a string key']],                                                                 // A4
    ['export function f(deps) { g(deps.page); return deps.page.view.m; }', ['plan-x.js:1 deps.page: the page handed on whole']],
    ['export function f(deps, k) { return deps.page.view.m + deps.page[k].m + deps.page.extra; }', ['plan-x.js:1 deps.page.extra: no record of the page', 'plan-x.js:1 deps.page[…]: a record reached by a computed key']],
    ['export function f({ page }, k) { return page.view.m + page.extra + page[k].m; }', ['plan-x.js:1 page.extra: no record of the page', 'plan-x.js:1 page[…]: a record reached by a computed key']],
    ['export function f({ page }) { return keep(page); }', ['plan-x.js:1 page: the page handed on whole']],                                                     // taken from a bag in the parameters, no chain of it
    ['export function f(deps) { if (deps) { const { page } = deps; keep(page); } }', ['plan-x.js:1 page: the page handed on whole']],                         // taken in a block
    ['export function f(page) { page.view.m = 1; return [page]; }', ['plan-x.js:1 page: the page handed on whole']],                                          // a page that heads a chain is the state
  ]) assert.deepEqual(writes(code).unseen, what, code);
  // and an <x>.page whose x heads no chain of a record is no state (unfoldview.js's alpha.page, an opacity)
  assert.deepEqual(writes('export function f(alpha, ll) { return alpha.page + ll.page; }').unseen, []);
  // and a local `page` that holds no record (build-watch.js's, plan-pattern.js's) is none of them; nor is the module
  // that makes the records (src/page-state.js, F's), though a write of a field there is a write
  assert.deepEqual(writes('export function f(page, s) { return page.ok ? page[s] : page.text(); }').unseen, []);
  const made = censusOf({ ...files, 'src/page-state.js': 'export function createPageState() { const page = {}; page.view = Object.seal({ m: null }); page.view.m = 1; return page; }\n' });
  assert.deepEqual(made.unseen, []);
  assert.ok(made.writers.m.includes('page-state.js'));
  // in page.js, a write inside a bag is its receiver's (the stored form: after S, the review's spoiling W)
  const stored = { ...files, 'src/page.js': files['src/page.js'].replace('setDirty2: (v) => { dirty2 = v; }', 'setDirty2: (v) => { page.pane.dirty2 = v; }').replace('function go() { m = 1; }', 'function go() { page.view.m = 1; }') };
  const cs = censusOf(stored);
  assert.deepEqual(cs.writers.dirty2, ['disc.js', 'page-cards.js']);
  assert.deepEqual(cs.writers.m, ['page-cards.js', 'page.js']);
});

test('the census\'s ratchet: what may only fall falls, and each rise is named, by name as well as by count', { skip: NO_PARSER }, () => {
  const files = madeUpCensusTree();
  const base = MU.censusMeasures(censusOf(files));
  assert.deepEqual(MU.ratchet(base, base), { rose: [], fell: [], ok: true });
  const after = (change) => MU.censusMeasures(censusOf({ ...files, ...change }));
  const page = files['src/page.js'];
  const rose = [
    ['a key more in a bag', { 'src/page.js': page.replace('unused: 1,', 'unused: 1, more: 2,') }, /createCardsUI\.handed: 6 → 7/],
    ['a getter more', { 'src/page.js': page.replace('unused: 1,', 'getMore: () => sel,') }, /createCardsUI\.getters: 3 → 4/],
    ['a writer more', { 'src/disc.js': files['src/disc.js'].replace('return getModel;', 'canvas.page.choice.sel = []; return getModel;') }, /sel: a writer the baseline does not list, disc\.js/],
    ['a bag more', { 'src/page.js': page + "import { createTcDialog } from './tc-ui.js';\ncreateTcDialog({ getGlide: () => glide });\n" }, /createTcDialog: a bag the baseline does not know/],
    // the review's spoiling H: a getter swapped for a getter of another field, the counts kept
    ['a key swapped for another, the counts kept', { 'src/page.js': page.replace('getModel: () => m, getGlide', 'getNewField: () => sel, getGlide') }, /createCardsUI: a key the baseline does not list, getNewField/],
    ['a getter made one of another field, its key kept', { 'src/page.js': page.replace('getSel: () => sel,', 'getSel: () => glide,') }, /createCardsUI\.getSel: get glide, the baseline get sel/],
    ['a form the census cannot see', { 'src/plan-x.js': 'export function f(page) { return page.view; }' }, /a form the census cannot see: plan-x\.js:1 page\.view: the record taken whole/],
    // a bag's key `page` is the record itself and not counted only where it hands page.js's state (the second review's
    // note N-c): one that hands anything else is a key like any other, and the state handed under another key is seen
    ['a bag\'s page that is not the state', { 'src/page.js': page.replace('unused: 1, page });', 'unused: 1, page: other });') }, /createCardsUI: a key the baseline does not list, page/],
    ['the state handed under another key', { 'src/page.js': page.replace('unused: 1, page });', 'unused: 1, page, state: page });') }, /a form the census cannot see: page\.js:5 page: the page handed on whole/],
    // the state handed to an engine's bag (createDisc, disc.js), where spec §1 keeps the narrow getters: a key like any
    // other, and the page handed on whole (the third look's should S-1: it passed, as a page part's would)
    ['the state handed to an engine\'s bag: a key', { 'src/page.js': page.replace('onPan: () => { dirty2 = true; } });', 'onPan: () => { dirty2 = true; }, page });') }, /createDisc: a key the baseline does not list, page/],
    ['the state handed to an engine\'s bag: the page handed on', { 'src/page.js': page.replace('onPan: () => { dirty2 = true; } });', 'onPan: () => { dirty2 = true; }, page });') }, /a form the census cannot see: page\.js:6 page: the page handed on whole/],
  ];
  for (const [why, change, seen] of rose) {
    const r = MU.ratchet(after(change), base);
    assert.equal(r.ok, false, why);
    assert.ok(r.rose.some((x) => seen.test(x)), why + ': ' + r.rose.join('; '));
  }
  const fell = MU.ratchet(after({ 'src/page.js': page.replace(' unused: 1,', '') }), base);
  assert.equal(fell.ok, true);
  assert.deepEqual(fell.fell, ['createCardsUI.handed: 6 → 5', 'createCardsUI: no longer hands unused', 'totals.handed: 8 → 7']);
  // the baseline's totals are held too (the review's spoiling J): lowered by hand, they are refused
  const lowered = JSON.parse(JSON.stringify(base));
  lowered.totals.handed -= 1;
  assert.ok(MU.ratchet(base, lowered).rose.some((x) => /the baseline's totals\.handed is 7, and its bags' handed sum to 8/.test(x)));
  // a baseline of the old form (counts alone) is refused, not read as allowing anything
  const old = JSON.parse(JSON.stringify(base));
  for (const b of Object.values(old.bags)) { delete b.keys; delete b.of; }
  delete old.unseen;
  assert.ok(MU.ratchet(base, old).rose.some((x) => /holds no names for this bag/.test(x)));
});

/**
 * A made-up tree whose receiver takes its bag apart where the resolver binds the locals in a scope of their own, not a
 * block's (the look's should S4-2): `body` is the receiver's body. The census looked for a local's uses in the nearest
 * block, and called a key read in a switch's case with no braces, a class's static block or a for's head unread: B
 * would take it out of its bag, and the receiver's call of it would throw.
 */
function madeUpTakenApart(body) {
  return {
    'src/page.js': [
      "import { createCardsUI } from './page-cards.js';",
      'let m = null, glide = null;',
      'const cards = createCardsUI({ getModel: () => m, getGlide: () => glide, unused: 1 }, 1);',
      '',
    ].join('\n'),
    'src/page-cards.js': `export function createCardsUI(deps, mode) {\n${body}\n}\n`,
  };
}

test('the census reads a key its receiver takes apart in a switch\'s case, a class\'s static block, a for\'s head or a var of a nested block, and B leaves it (the looks\' shoulds S4-2 and S5-2)', { skip: NO_PARSER }, async (t) => {
  for (const [form, body, unread] of [
    ['a switch\'s case with no braces', '  switch (mode) {\n    case 1: const { getModel, getGlide } = deps; return getModel();\n    default: return null;\n  }', ['getGlide', 'unused']],
    ['a class\'s static block', '  class Card { static { const { getModel, getGlide } = deps; Card.model = getModel(); } }\n  return Card;', ['getGlide', 'unused']],
    ['a for\'s head', '  for (const { getModel, getGlide } = deps; ;) return getModel();', ['getGlide', 'unused']],
    // and a local of the key's name in the function's body is another binding: the case's own, never used, is unread,
    // and the case's getGlide, called, is read (the nearest block took the body's getModel for the case's)
    ['a case\'s local unused beside a local of its name in the body', '  const getModel = () => null;\n  switch (mode) {\n    case 1: const { getModel, getGlide } = deps; return getGlide();\n  }\n  return getModel();', ['getModel', 'unused']],
    // a var taken apart in a nested block belongs to the function's body, which declares its name; the block holds the
    // declaration and does not declare it, so the binding scope is the innermost that holds the declaration AND declares
    // the name (the fifth look's should S5-2: its spoiling R3b dropped "declares", found the block, called getModel
    // unread, and B took it out of the bag its receiver calls it from; it passed every test)
    ['a var of a nested block, its key called after the block', '  if (mode) { var { getModel, getGlide } = deps; }\n  return getModel();', ['getGlide', 'unused']],
  ]) {
    await t.test(form, () => {
      const files = madeUpTakenApart(body);
      const c = censusOf(files);
      assert.deepEqual(c.bags.map((b) => [b.id, b.unread]), [['createCardsUI', unread]], form);
      const mv = MU.moveBags((rel) => files[rel], { files: Object.keys(files) });
      assert.deepEqual(mv.taken.map((x) => x.key), unread, `${form}: B takes the keys nobody reads, and no other`);
      assert.equal(MU.proveBags((rel) => files[rel], mv.code, mv, { files: Object.keys(files) }).ok, true, form);
    });
  }
});

/**
 * A census's receivers held as the tree's test below holds them: the census finds each bag's receiver, or the failure
 * names each bag it does not find with its place, the form its factory takes there and the remedy (the sixth look's
 * should S6-1: it said the bag's id alone). The made-up test after it runs it on each form.
 */
function holdReceivers(c) {
  const lost = SM.receiverRemedy(c);
  if (lost.length) assert.fail(lost.join('\n'));        // (its lines alone: an assertion's own message gains a diff)
}

test('the census of this tree: every bag\'s receiver is found, and two censuses are one: a failure names the form of each it does not find, and the remedy', { skip: TREE_SKIP }, () => {
  const c = SM.census(read, { files: SRC_FILES });
  assert.ok(c.bags.length > 0);
  holdReceivers(c);
  assert.equal(c.looked, SRC_FILES.length);
  assert.deepEqual(SM.census(read, { files: SRC_FILES }), c);
});

test('the census names the form of a bag whose receiver it does not find, and the receivers\' test its place and remedy: a factory imported by another name, re-exported, made by a call, a part\'s method, no function of its name (the sixth look\'s should S6-1)', { skip: NO_PARSER }, () => {
  const lost = [                                       // [the import, the bag, its factory's file, its why]
    ["import { createQux } from './qux.js';", 'createQux', 'qux.js', "export { createQux } from './qux-impl.js';\n", 'qux.js re-exports createQux from ./qux-impl.js, which the census does not follow'],
    ["import { createWaldo } from './waldo.js';", 'createWaldo', 'waldo.js', "import { createWaldo } from './waldo-impl.js';\nexport { createWaldo };\n", 'waldo.js imports createWaldo from ./waldo-impl.js and exports it again, which the census does not follow'],
    ["import { createThud } from './thud.js';", 'createThud', 'thud.js', "export * from './thud-impl.js';\n", 'thud.js re-exports every name of ./thud-impl.js (export *), which the census does not follow'],
    ["import { createGrault as createGraultView } from './grault.js';", 'createGraultView', 'grault.js', 'export function createGrault(deps) { return deps.getModel(); }\n', 'page.js imports createGrault from grault.js as createGraultView, and the census asks grault.js for a function named createGraultView'],
    ["import createPlugh from './plugh.js';", 'createPlugh', 'plugh.js', 'export default function makePlugh(deps) { return deps.getModel(); }\n', 'page.js imports plugh.js\'s default export as createPlugh, and the census asks plugh.js for a function named createPlugh'],
    ["import { createCorge } from './corge.js';", 'createCorge', 'corge.js', 'const make = (n) => (deps) => deps.getModel() + n;\nexport const createCorge = make(1);\n', 'corge.js holds createCorge by a call, make(1), not a function the census reads'],
    ["import { createPart } from './part.js';\nconst part = createPart();", 'part.initTelemetry', 'part.js', 'export function createPart() { return { initTelemetry(deps) { return deps.getModel(); } }; }\n', 'part.js declares no function named initTelemetry, the method page.js calls on part (a method of an object, or a function of another name)'],
    ["import { createFred } from './fred.js';", 'createFred', 'fred.js', 'export const fred = 1;\n', 'fred.js declares no function named createFred'],
  ];
  const fixes = [
    'teach census() to follow it into ./qux-impl.js, where it takes a bag\'s file for receiverIn',
    'teach census() to follow it into ./waldo-impl.js, where it takes a bag\'s file for receiverIn',
    'teach census() to follow it into ./thud-impl.js, where it takes a bag\'s file for receiverIn',
    'teach receiverIn to ask grault.js for the name it exports, createGrault (readPage keeps how page.js imports it: importedAs)',
    'teach receiverIn to ask plugh.js for its default export (readPage keeps how page.js imports it: importedAs)',
    'teach receiverIn to read the function it is, or, where none can be read, name this form where census() says why it reads no receiver (as it names a factory page.js declares itself), so that the bag stands whole by its form',
    'teach receiverIn where part.js makes initTelemetry, or name the form where census() says why it reads no receiver',
    'teach receiverIn where fred.js makes createFred, or name the form where census() says why it reads no receiver',
  ];
  const page = [
    "import { createCardsUI } from './page-cards.js';",
    ...lost.map(([imp]) => imp),
    'let m = null;',
    ...lost.map(([, id], i) => `${id}({ getModel: () => m, k${i}: 1 });`),
    'createCardsUI({ getModel: () => m, kept: 1 });',
    '',
  ].join('\n');
  const files = { 'src/page.js': page, 'src/page-cards.js': 'export function createCardsUI(deps) { return deps.getModel(); }\n', ...Object.fromEntries(lost.map(([, , file, text]) => [`src/${file}`, text])) };
  const c = censusOf(files);
  assert.deepEqual(c.bags.map((b) => [b.id, b.unread, b.why]), [...lost.map(([, id, , , why]) => [id, null, `${MU.RECEIVER_LOST}: ${why}`]), ['createCardsUI', ['kept'], '']]);
  // the receivers' test fails on it, a line a bag: its place, its file, the form, and the remedy, the census's
  let message = '';
  assert.throws(() => holdReceivers(c), (e) => { message = e.message; return true; });
  const lineOf = (s) => page.split('\n').findIndex((l) => l.startsWith(s)) + 1;
  assert.deepEqual(message.split('\n'), lost.map(([, id, file, , why], i) => `${id} (src/page.js:${lineOf(`${id}({`)}, its factory from ${file}): ${MU.RECEIVER_LOST}: ${why}. Until the census reads it, it calls no key of this bag unread, and B leaves the bag whole. The remedy is the census's, in tools/lib/state-move.mjs: ${fixes[i]}; then \`node tools/state-census.mjs --init\` if the census moved. A feature never meets this (ORBIFLOW_STATE_TREE=1 asks for it).`));
  // B leaves each such bag whole, by its form, and takes what the census reads of the rest
  const mv = MU.moveBags((rel) => files[rel], { files: Object.keys(files) });
  assert.deepEqual([mv.left.map((l) => `${l.bag}.${l.key}: ${l.why}`), mv.taken.map((t) => `${t.bag}.${t.key}`)], [lost.map(([, id, , , why]) => `${id}.*: ${MU.RECEIVER_LOST}: ${why}`), ['createCardsUI.kept']]);
  // and a census whose every receiver is found says nothing
  holdReceivers(censusOf({ 'src/page.js': "import { createCardsUI } from './page-cards.js';\nlet m = null;\ncreateCardsUI({ getModel: () => m, kept: 1 });\n", 'src/page-cards.js': files['src/page-cards.js'] }));
});

/** The ten page parts of spec-state §1, written out here for the count below (the census's own list must be this one). */
const PAGE_PART_FILES = ['page-loop.js', 'page-fidelity.js', 'play-controller.js', 'page-scene.js', 'page-api.js', 'page-ui-input.js', 'page-pane.js', 'page-views.js', 'page-cards.js', 'tc-ui.js'];

/**
 * Each bag of a page.js counted again with none of the census's code (the second review's should S-a: a census that
 * counts low, in a form or a size the made-up trees lack, passed every test): its keys by name, but the state's page
 * where a page part takes it (handed to any other bag, an engine's, it is a key like any other: the third look's should
 * S-1); its getters of a field (`() => f`, `() => { return f; }`, `() => page.<rec>.f`) and setters (`(v) => { f = v; }`,
 * `(v) => f = v`, or of a chain). Bags in the census's order: by where their object stands. A bag goes to the file its
 * factory is imported from, or, for a method of a made part (`pageFidelity.initTelemetry`), the file of the factory
 * that made that part. Its table is the library's it is given (S): the census it is set beside counts by that one.
 */
function bagsCountedAgain(code, S = SM) {
  const ast = S.parse(code);
  const stateConst = ast.body.some((s) => s.type === 'VariableDeclaration' && s.declarations.some((d) => d.id.type === 'Identifier' && d.id.name === 'page' && d.init && d.init.type === 'CallExpression' && d.init.callee.type === 'Identifier' && d.init.callee.name === 'createPageState'));
  const fileOf = new Map();
  for (const s of ast.body) if (s.type === 'ImportDeclaration') for (const sp of s.specifiers) fileOf.set(sp.local.name, s.source.value.replace(/^\.\//, ''));
  for (const s of ast.body) if (s.type === 'VariableDeclaration') for (const d of s.declarations) {
    if (d.id.type === 'Identifier' && d.init && d.init.type === 'CallExpression' && d.init.callee.type === 'Identifier' && fileOf.has(d.init.callee.name)) fileOf.set(d.id.name, fileOf.get(d.init.callee.name));
  }
  const text = (n) => code.slice(n.start, n.end);
  const field = (e) => (e && e.type === 'Identifier' && S.REC_OF.has(e.name) ? e.name
    : e && e.type === 'MemberExpression' && !e.computed && /^page\.(\w+)\.(\w+)$/.test(text(e)) && S.REC_OF.get(text(e).split('.')[2]) === text(e).split('.')[1] ? text(e).split('.')[2] : null);
  const out = [];
  S.eachNode(ast, (n) => {
    if (n.type !== 'CallExpression') return;
    const callee = text(n.callee);
    if (!(/^(?:create|install)[A-Z]\w*$/.test(callee) || /^\w+\.initTelemetry$/.test(callee)) || callee === 'createPageState') return;
    const toPart = PAGE_PART_FILES.includes(fileOf.get(callee.split('.')[0]) || '');
    for (const obj of n.arguments.filter((a) => a.type === 'ObjectExpression')) {
      const keys = [];
      let getters = 0, setters = 0;
      for (const p of obj.properties) {
        if (p.type !== 'Property') { keys.push('...'); continue; }
        const key = p.computed ? '[computed]' : p.key.type === 'Identifier' ? p.key.name : String(p.key.value);
        if (stateConst && toPart && key === 'page' && p.value.type === 'Identifier' && p.value.name === 'page') continue;
        keys.push(key);
        const v = p.value;
        if (p.kind !== 'init' || !(v.type === 'ArrowFunctionExpression' || v.type === 'FunctionExpression')) continue;
        const body = v.body.type === 'BlockStatement' ? (v.body.body.length === 1 ? v.body.body[0] : null) : { type: 'Expr', expression: v.body };
        if (!body) continue;
        if (v.params.length === 0 && (body.type === 'ReturnStatement' || body.type === 'Expr') && field(body.type === 'ReturnStatement' ? body.argument : body.expression)) getters++;
        if (v.params.length === 1 && v.params[0].type === 'Identifier' && (body.type === 'ExpressionStatement' || body.type === 'Expr')) {
          const e = body.expression;
          if (e.type === 'AssignmentExpression' && e.operator === '=' && e.right.type === 'Identifier' && e.right.name === v.params[0].name && field(e.left)) setters++;
        }
      }
      out.push({ at: obj.start, handed: keys.length, keys: keys.sort((x, y) => (x < y ? -1 : x > y ? 1 : 0)), getters, setters });
    }
  });
  return out.sort((x, y) => x.at - y.at).map(({ at, ...b }) => b);
}

test('the census of this tree counts each bag as a count with none of its code does: every key, getter and setter', { skip: TREE_SKIP }, () => {
  const c = SM.census(read, { files: SRC_FILES });
  const again = bagsCountedAgain(read('src/page.js'));
  assert.equal(c.bags.length, again.length, 'as many bags');
  c.bags.forEach((b, i) => assert.deepEqual({ handed: b.handed, keys: b.keys, getters: b.getters, setters: b.setters }, again[i], b.id));
  // and so with the façade made (F hands page to the page parts' bags: not counted there), and with page handed to an
  // engine's bag besides (counted there: the third look's should S-1, its cases M10 and M12)
  const page = read('src/page.js');
  if (SM.findFacade(SM.readPage(page)) || STORED) return;     // (F has landed: the tree above is that case)
  const f = SM.moveFacade(page).code;
  for (const [why, text] of [
    ['the façade made', f],
    ['and page handed to createFluidLoop\'s bag', f.replace(/(\bcreateFluidLoop\(\{)/, '$1 page,')],
    ['and page handed to createDisc\'s bag', f.replace(/(\bcreateDisc\([^{]*\{)/, '$1 page,')],
  ]) {
    assert.ok(why === 'the façade made' || text !== f, why);
    const cf = SM.census((rel) => (rel === 'src/page.js' ? text : read(rel)), { files: SRC_FILES });
    const af = bagsCountedAgain(text);
    cf.bags.forEach((b, i) => assert.deepEqual({ handed: b.handed, keys: b.keys, getters: b.getters, setters: b.setters }, af[i], `${why}: ${b.id}`));
    const withPage = cf.bags.filter((b) => b.keys.includes('page')).map((b) => b.id);
    assert.deepEqual(withPage, why === 'the façade made' ? [] : [why.includes('Fluid') ? 'createFluidLoop' : 'createDisc'], why);
    const r = SM.ratchet(SM.censusMeasures(cf), SM.censusMeasures(c));
    assert.equal(r.ok, why === 'the façade made', `${why}: ${r.rose.join('; ')}`);
  }
});

// ─────────────────────────────────────────────── bags ──────────────────────────────────────────────────────────────
test('bags, on a made-up tree: every key nobody reads leaves its bag, but one whose value does something', { skip: NO_PARSER }, () => {
  const files = madeUpCensusTree();
  files['src/page.js'] = files['src/page.js'].replace('unused: 1,', 'unused: 1, made: makeIt(),');
  const read = (rel) => files[rel];
  const opts = { files: Object.keys(files) };
  const mv = MU.moveBags(read, opts);
  assert.deepEqual(mv.taken.map((t) => t.bag + '.' + t.key), ['createCardsUI.getGlide', 'createCardsUI.setDirty2', 'createCardsUI.unused', 'createDisc.onPan']);
  assert.deepEqual(mv.left.map((l) => l.bag + '.' + l.key), ['createCardsUI.made']);
  assert.equal(mv.code.split('\n')[4], 'const cards = createCardsUI({ getModel: () => m, onTap: () => { glide = null; }, getSel: () => sel, made: makeIt(), page });');
  assert.equal(mv.code.split('\n')[5], 'disc = createDisc(canvas, { getModel: () => m });');
  const pr = MU.proveBags(read, mv.code, mv, opts);
  assert.equal(pr.ok, true, JSON.stringify(pr));
  // the writers the bags held fall with them: dirty2 was written through setDirty2 and onPan
  const after = MU.census((rel) => (rel === 'src/page.js' ? mv.code : files[rel]), opts);
  assert.deepEqual(after.writers.dirty2, []);
  assert.deepEqual(MU.moveBags(read, { ...opts, only: ['createDisc'] }).taken.map((t) => t.key), ['onPan']);
  assert.throws(() => MU.moveBags(read, { ...opts, only: ['createNothing'] }), /page\.js has no bag createNothing/);
  // the state handed to an engine's bag is counted there, and nobody reads it: B lists it and never takes it out
  const engine = { ...files, 'src/page.js': files['src/page.js'].replace('onPan: () => { dirty2 = true; } });', 'onPan: () => { dirty2 = true; }, page });') };
  const me = MU.moveBags((rel) => engine[rel], opts);
  assert.deepEqual(me.taken.map((t) => t.bag + '.' + t.key), ['createCardsUI.getGlide', 'createCardsUI.setDirty2', 'createCardsUI.unused', 'createDisc.onPan']);
  assert.deepEqual(me.left.map((l) => `${l.bag}.${l.key}: ${l.why}`), ['createCardsUI.made: its value is worked out as the bag is made, and could do something', 'createDisc.page: a key named page, which B never takes out']);
  assert.equal(me.taken.length, me.census.totals.unread - me.left.length);
});

test('bags --check: the move passes, and each spoiled copy fails', { skip: NO_PARSER }, () => {
  const files = madeUpCensusTree();
  const read = (rel) => files[rel];
  const opts = { files: Object.keys(files) };
  const mv = MU.moveBags(read, opts);
  assert.equal(MU.checkBags(read, mv.code, opts).ok, true);
  for (const [why, text, seen] of [
    ['a key taken that its receiver reads', mv.code.replace('getModel: () => m, onTap', 'onTap'), (p) => !p.exactly && !p.unmoved],
    ['a key nobody reads left in', mv.code.replace('getSel: () => sel, page', 'getSel: () => sel, unused: 1, page'), (p) => !p.exactly && p.stillUnread.includes('createCardsUI')],
    ['a value changed by hand', mv.code.replace('{ glide = null; }', '{ glide = undefined; }'), (p) => !p.unmoved && p.exactly],
  ]) {
    assert.notEqual(text, mv.code, why);
    const r = MU.checkBags(read, text, opts);
    assert.equal(r.ok, false, why);
    assert.equal(r.same, false, why);
    assert.equal(r.proofs.ok, false, why + ': the proofs of the text alone');
    assert.ok(seen(r.proofs), why + ': ' + JSON.stringify(r.proofs));
  }
});

test('bags: a bag whose receiver the census cannot read is left whole and a spread is listed, each with its form, and B\'s account names a key it misses by its form, not by a sum (the fifth look\'s should S5-3)', { skip: NO_PARSER }, () => {
  // the look's V7, a bag handed to a factory page.js declares itself; its kin, a method of an object no imported factory
  // makes; and V10, a spread in an engine's bag. On the tree the test of B summed `taken = unread - left`: V7 failed it
  // `5 !== 4` (a bag left whole counted as a key), V10 `5 !== 6` (a spread neither taken nor listed)
  const files = madeUpCensusTree();
  files['src/page.js'] = files['src/page.js']
    .replace('const page = createPageState();', 'const page = createPageState();\nconst common = { a: 1 };\nconst tele = makeTele();')
    .replace('onPan: () => { dirty2 = true; } });', 'onPan: () => { dirty2 = true; }, ...common });')
    + 'function createLocalThing(deps) { return deps.getModel(); }\nconst local = createLocalThing({ getModel: () => m, extra: 1 });\ntele.initTelemetry({ getSel: () => sel });\n';
  const read = (rel) => files[rel];
  const opts = { files: Object.keys(files) };
  const mv = MU.moveBags(read, opts);
  const c = mv.census;
  assert.deepEqual(c.bags.filter((b) => b.unread === null).map((b) => [b.id, b.why]), [
    ['createLocalThing', 'its factory, createLocalThing, is not imported: page.js\'s own function, or a global, where the census reads no receiver'],
    ['tele.initTelemetry', 'a method of tele, which no factory page.js imports makes: the census reads no receiver'],
  ]);
  assert.deepEqual(c.bags.find((b) => b.id === 'createDisc').unread, ['...', 'onPan']);
  assert.deepEqual(mv.taken.map((x) => `${x.bag}.${x.key}`), ['createCardsUI.getGlide', 'createCardsUI.setDirty2', 'createCardsUI.unused', 'createDisc.onPan']);
  assert.deepEqual(mv.left.map((l) => `${l.bag}.${l.key}`), ['createDisc....', 'createLocalThing.*', 'tele.initTelemetry.*']);
  assert.equal(mv.left[0].why, 'a spread: the census counts what it hands as one key, "...", and B takes no key out of it');
  assert.equal(MU.proveBags(read, mv.code, mv, opts).ok, true);
  // the account is whole, where the sum the tree's test made is off by the two bags left whole
  const acc = MU.bagsAccount(mv);
  assert.deepEqual([acc.unread, acc.taken, acc.left, acc.whole, acc.missing, acc.extra, acc.lines], [5, 4, 1, ['createLocalThing', 'tele.initTelemetry'], [], [], []]);
  assert.notEqual(mv.taken.length, c.totals.unread - mv.left.length, 'the old sum');
  // an account that misses the spread (B as it was), or takes a key the census reads: each named by its form
  const short = MU.bagsAccount({ ...mv, left: mv.left.filter((l) => l.key !== '...') });
  assert.deepEqual(short.missing, [{ bag: 'createDisc', key: '...', form: 'a spread' }]);
  assert.ok(short.lines.includes('  createDisc: a spread, "...", is unread, and B neither takes it nor lists it: moveBags in tools/lib/state-move.mjs lists what it leaves, with its reason'), short.lines.join('\n'));
  assert.ok(short.lines.includes('  (createLocalThing: left whole, its factory, createLocalThing, is not imported: page.js\'s own function, or a global, where the census reads no receiver; no key of it is counted)'), short.lines.join('\n'));
  const over = MU.bagsAccount({ ...mv, taken: [...mv.taken, { bag: 'createCardsUI', key: 'getModel' }] });
  assert.deepEqual(over.extra, [{ bag: 'createCardsUI', key: 'getModel', form: 'a key' }]);
  assert.ok(over.lines.includes('  createCardsUI: a key, "getModel", is taken or listed by B, and the census does not call it unread'), over.lines.join('\n'));
  // B asked for some bags alone is held to those alone
  const onlyDisc = MU.moveBags(read, { ...opts, only: ['createDisc'] });
  assert.deepEqual([MU.bagsAccount(onlyDisc).unread, MU.bagsAccount(onlyDisc).missing], [2, []]);
});

test('keys that leave side by side on one line take their commas with them, in a bag and in a destructure', { skip: NO_PARSER }, async () => {
  const files = {
    'src/page.js': "import { createTcDialog } from './tc-ui.js';\nlet glide = null;\ncreateTcDialog({\n  a: 1, b: 2, c: 3, d: 4,\n  e: 5, f: 6, g: 7,\n  h: 8,\n});\n",
    'src/tc-ui.js': 'export function createTcDialog(deps) { return deps.a + deps.d + deps.e + deps.h; }\n',
  };
  const opts = { files: Object.keys(files) };
  const mv = MU.moveBags((rel) => files[rel], opts);
  assert.deepEqual(mv.taken.map((t) => t.key), ['b', 'c', 'f', 'g']);
  assert.equal(mv.code, "import { createTcDialog } from './tc-ui.js';\nlet glide = null;\ncreateTcDialog({\n  a: 1, d: 4,\n  e: 5,\n  h: 8,\n});\n");
  assert.equal(MU.proveBags((rel) => files[rel], mv.code, mv, opts).ok, true);
  // a reader's destructure, several keys a line
  const page = "import { createCardsUI } from './page-cards.js';\nlet m = null, sel = [], glide = null;\ncreateCardsUI({ getModel: () => m, getSel: () => sel, getGlide: () => glide, other: 1 });\n";
  const part = 'export function createCardsUI(deps) {\n  const { other, getModel, getSel, getGlide } = deps;\n  return other + getModel() + getSel() + getGlide;\n}\n';
  const rd = MU.moveReader(page, part, 'page-cards.js');
  assert.equal(rd.code, 'export function createCardsUI(deps) {\n  const { other, getGlide, page } = deps;\n  return other + page.view.m + page.choice.sel + getGlide;\n}\n');
  assert.equal((await MU.proveReader(part, rd.code, rd, RW)).ok, true);
  // every key of a one-line destructure leaves: page alone stays (the review's note N4)
  const all = 'export function createCardsUI(deps) {\n  const { getModel, getSel } = deps;\n  return getModel() + getSel() + deps.other;\n}\n';
  const ra = MU.moveReader(page, all, 'page-cards.js');
  assert.equal(ra.code, 'export function createCardsUI(deps) {\n  const { page } = deps;\n  return page.view.m + page.choice.sel + deps.other;\n}\n');
  assert.equal((await MU.proveReader(all, ra.code, ra, RW)).ok, true);
  // two keys that left side by side, one of them put back free: the proof names it (the review's note N5)
  const back = await MU.proveReader(all, ra.code.replace('page.choice.sel + deps', 'getSel() + deps'), ra, RW);
  assert.deepEqual(back.left, ['getSel@3']);
});

test('bags: on this tree, the keys nobody reads leave, the census falls by exactly them, and every unread key is taken or left with its reason', { skip: TREE_SKIP }, (t) => {
  const opts = { files: SRC_FILES };
  const mv = SM.moveBags(read, opts);
  const pr = SM.proveBags(read, mv.code, mv, opts);
  assert.equal(pr.ok, true, JSON.stringify(pr));
  // B's account, key by key: a failure names each key that is off by its form, never a bare sum (the fifth look's
  // should S5-3: a bag handed to a factory page.js declares itself failed here `5 !== 4`, a spread in a bag `5 !== 6`)
  const acc = SM.bagsAccount(mv);
  assert.deepEqual({ missing: acc.missing, extra: acc.extra }, { missing: [], extra: [] }, acc.lines.join('\n'));
  if (mv.left.length) t.diagnostic(`left by B, listed: ${mv.left.map((l) => `${l.bag}.${l.key} (${l.why})`).join('; ')}`);
});

/**
 * A tree's census held to a baseline's text as `state-census --check` holds it (censusCommand, which the command line
 * runs): a rise fails, and the failure's message is the census's own, which names each rise and ends with who absorbs
 * it and how (CENSUS_RAISE). A baseline that does not parse (two changes that each ran --init, their merge's markers
 * left in it) fails with the census's word on that, as the command line's does (the fifth look's note N5-4), not with a
 * SyntaxError. This tree's test below runs it, and so does the made-up tree's that holds the message (with MU, the
 * made-up tests' library: S is the library whose census it takes).
 */
function holdBaseline(readFile, files, baselineText, S = SM) {
  let baseline = null, unreadable = '';
  try { baseline = JSON.parse(baselineText); } catch (e) { unreadable = e.message; }
  const r = S.censusCommand('check', { census: S.census(readFile, { files }), baseline, unreadable });
  assert.equal(r.exit, 0, r.lines.join('\n'));
  return r;
}

test('the census of this tree holds to its baseline: no bag hands a key it does not list, no getter of another field, no field gains a writer', { skip: TREE_SKIP }, (t) => {
  const r = holdBaseline(read, SRC_FILES, read('test/state-census.baseline.json'));
  const fell = r.lines.filter((l) => l.startsWith('  fell ')).map((l) => l.slice('  fell '.length));
  if (fell.length) t.diagnostic(`fell, for --tighten (node tools/state-census.mjs --tighten): ${fell.join('; ')}`);
});

test('a rise of the census is absorbed in one command: the baseline\'s failure names the rise and says who runs what and commits it, and after --init the check passes (the look\'s should S4-3)', { skip: NO_PARSER }, () => {
  const files = madeUpCensusTree();
  const readOf = (tree) => (rel) => tree[rel];
  const init = (tree, baseline) => MU.censusCommand('init', { census: censusOf(tree), baseline });
  const first = init(files, null);
  assert.deepEqual([first.exit, typeof first.write], [0, 'string']);
  holdBaseline(readOf(files), Object.keys(files), first.write, MU);
  // a feature's page gains a bag, with a getter of a field: the baseline's test fails, and its message names the rise
  // and says, word for word, who absorbs it, what to run and what to commit
  const gained = { ...files, 'src/page.js': files['src/page.js'] + "import { createTcDialog } from './tc-ui.js';\ncreateTcDialog({ getGlide: () => glide });\n" };
  let message = null;
  assert.throws(() => holdBaseline(readOf(gained), Object.keys(gained), first.write, MU), (e) => { message = e.message; return true; });
  assert.match(message, /^ {2}ROSE createTcDialog: a bag the baseline does not know \(1 keys: getGlide\)$/m);
  assert.ok(message.includes('A state lane meets this first, on the main it branches from, and absorbs it as its own first commit, before its own work: run `node tools/state-census.mjs --init`, then commit test/state-census.baseline.json, the rise named in the commit message with the commits that brought it.'), message);
  assert.ok(message.includes('In the lane\'s own work after that the census may only fall: a rise there stops the lane (spec-state §3), and `node tools/state-census.mjs --tighten` lowers it.'), message);
  assert.ok(message.includes('`git log --oneline -S \'<a name of a ROSE line>\' -- src/` finds the commit that brought it'), message);
  // a baseline that does not parse (a merge's markers in it): the census's own word, and --init writes over it
  const marked = `<<<<<<< HEAD\n${first.write}=======\n${first.write}>>>>>>> feature\n`;
  assert.throws(() => holdBaseline(readOf(files), Object.keys(files), marked, MU), /state-census: the baseline at test\/state-census\.baseline\.json cannot be read \(.+\); `node tools\/state-census\.mjs --init` writes it again/);
  // --tighten, the refactor's lanes' word, refuses the rise and writes nothing
  const tight = MU.censusCommand('tighten', { census: censusOf(gained), baseline: JSON.parse(first.write) });
  assert.deepEqual([tight.exit, tight.write], [1, null]);
  // --init writes over the baseline there and lists the rise, for the commit message; after it the test passes
  const again = init(gained, JSON.parse(first.write));
  assert.equal(again.exit, 0);
  assert.notEqual(again.write, first.write);
  assert.ok(again.lines.includes('  ROSE createTcDialog: a bag the baseline does not know (1 keys: getGlide)'), again.lines.join('\n'));
  holdBaseline(readOf(gained), Object.keys(gained), again.write, MU);
  // what --init writes is the tree's census alone, whatever stood there (a file that does not parse is written over)
  assert.equal(init(gained, null).write, again.write);
  const over = MU.censusCommand('init', { census: censusOf(gained), unreadable: 'Unexpected token' });
  assert.deepEqual([over.exit, over.write], [0, again.write]);
  // with no baseline, --check and --tighten stop, and say what writes one
  for (const mode of ['check', 'tighten']) {
    const none = MU.censusCommand(mode, { census: censusOf(files) });
    assert.deepEqual([none.exit, none.write, none.lines], [2, null, ['state-census: no baseline at test/state-census.baseline.json; `node tools/state-census.mjs --init` writes one']]);
  }
});

/** The census's command line run on a tree in a folder, as a state lane runs it: { status, out, err }. */
const CENSUS_CLI = path.join(ROOT, 'tools/state-census.mjs');
function censusCli(root, baseline, ...args) {
  const r = spawnSync(process.execPath, [CENSUS_CLI, ...args, '--root', root, '--baseline', baseline], { encoding: 'utf8' });
  return { status: r.status, out: r.stdout, err: r.stderr };
}

test('the census\'s command line on a made-up tree in a folder: a new bag rises (--check 1, with its words), one --init (0) writes the baseline over, and --check then holds (0) (the fifth look\'s should S5-1)', { skip: NO_PARSER || (process.env[GATE_CHILD] ? 'the gate\'s child run: the command line runs in a process of its own, on a folder of its own, which the gate\'s tracer does not see' : false) }, () => {
  // (the library's censusCommand is held above; this holds the command line around it: its flags, its file, its exit.
  // It names tools/state-census.mjs, which the test selector reads as listing src/ alone: no change but one of src/,
  // of the script or of what it imports brings this file for it)
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'state-census-'));
  try {
    const tree = madeUpCensusTree();
    for (const [rel, text] of Object.entries(tree)) { fs.mkdirSync(path.dirname(path.join(tmp, rel)), { recursive: true }); fs.writeFileSync(path.join(tmp, rel), text); }
    const baseline = path.join(tmp, 'baseline.json');
    const run = (...args) => censusCli(tmp, baseline, ...args);
    let r = run('--check');
    assert.deepEqual([r.status, r.err.trim()], [2, `state-census: no baseline at ${baseline}; \`node tools/state-census.mjs --init\` writes one`]);
    r = run('--init');
    assert.equal(r.status, 0, r.err);
    // (its counts are the library's own on that tree: the command line runs the library as it stands, whose table a
    // state lane edits, so a getter of a field is one of its rows: the sixth look's should S6-3)
    const { totals } = SM.census((rel) => tree[rel], { files: Object.keys(tree) });
    assert.ok(r.out.startsWith('state-census: wrote ') && r.out.includes(`baseline.json: ${totals.bags} bags, ${totals.handed} keys, ${totals.getters} getters and ${totals.setters} setters of a field`), r.out);
    const first = fs.readFileSync(baseline, 'utf8');
    r = run('--check');
    assert.deepEqual([r.status, r.out.trim().split('\n').at(-1)], [0, 'state-census: ok, at the baseline'], r.out + r.err);
    // a feature's page gains a bag: --check exits 1 with the rise and the census's words; --tighten refuses it and
    // writes nothing; one --init writes the baseline over and lists the rise; then --check holds
    fs.appendFileSync(path.join(tmp, 'src/page.js'), "import { createTcDialog } from './tc-ui.js';\ncreateTcDialog({ getGlide: () => glide });\n");
    r = run('--check');
    assert.equal(r.status, 1, r.out + r.err);
    assert.ok(r.out.includes('  ROSE createTcDialog: a bag the baseline does not know (1 keys: getGlide)\n'), r.out);
    assert.ok(r.out.includes(SM.CENSUS_RAISE), r.out);
    r = run('--tighten');
    assert.equal(r.status, 1, r.out + r.err);
    assert.equal(fs.readFileSync(baseline, 'utf8'), first, '--tighten wrote nothing');
    r = run('--init');
    assert.equal(r.status, 0, r.out + r.err);
    assert.ok(r.out.includes('  ROSE createTcDialog: a bag the baseline does not know (1 keys: getGlide)\n'), r.out);
    assert.notEqual(fs.readFileSync(baseline, 'utf8'), first);
    r = run('--check');
    assert.deepEqual([r.status, r.out.trim().split('\n').at(-1)], [0, 'state-census: ok, at the baseline'], r.out + r.err);
    // and a baseline that does not parse: --check stops (2) and says what writes it again; --init writes over it
    fs.writeFileSync(baseline, `<<<<<<< HEAD\n${first}=======\n${first}>>>>>>> feature\n`);
    r = run('--check');
    assert.equal(r.status, 2);
    assert.match(r.err, /cannot be read \(.+\); `node tools\/state-census\.mjs --init` writes it again/);
    assert.equal(run('--init').status, 0);
    assert.equal(run('--check').status, 0);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('the words on the tree\'s own tests and on who raises the census stand in the heads of the library and of the census\'s command line, word for word, and the skip of a tree test says how to ask', () => {
  // (state-census --help prints the library's SM.TREE_WORD and SM.CENSUS_WHO, state-move --help the first, and both
  // command lines' heads say them. This file names tools/state-census.mjs, which it runs above, and not
  // tools/state-move.mjs: the test selector counts a script a test names as run, and that one's listings of test/ and
  // tools/check/ (where a pin stands) would bring this test to every change of a test: test/test-areas.test.js's rule "a
  // test, the collector, a document bring their unit files and no section")
  const headOf = (rel) => {
    const head = [];
    for (const l of read(rel).split('\n').filter((x, i) => i > 0 || !x.startsWith('#!'))) { if (!l.startsWith('//')) break; head.push(l.replace(/^\/\/ ?/, '')); }
    return head.join(' ').replace(/\s+/g, ' ');
  };
  for (const [rel, words] of [['tools/lib/state-move.mjs', [SM.TREE_WORD, SM.CENSUS_WHO]], [path.relative(ROOT, CENSUS_CLI), [SM.TREE_WORD, SM.CENSUS_WHO]]]) {
    const said = headOf(rel);
    for (const word of words) assert.ok(said.includes(word), `${rel}: its head says, word for word: ${word}`);
  }
  assert.equal(SM.TREE_FLAG, 'ORBIFLOW_STATE_TREE');
  assert.equal(SM.TREE_ASK, 'ORBIFLOW_STATE_TREE=1 node --test test/state-move.test.js');
  assert.ok(SM.TREE_WORD.includes('holds today\'s tree (the table against src/page.js, the store, the façade and the ten readers of the tree, the independent count, B\'s account, the committed census baseline) only with ORBIFLOW_STATE_TREE=1'));
  assert.ok(SM.TREE_WORD.includes('A state lane runs them first, on the main it branches from: `ORBIFLOW_STATE_TREE=1 node --test test/state-move.test.js`.'));
  assert.ok(SM.TREE_WORD.includes('the lane absorbs that as its own first commit, before its own work: for each new let a bag reaches, one row'));
  assert.ok(SM.CENSUS_WHO.includes('held only where the tree\'s tests are asked for (ORBIFLOW_STATE_TREE=1): a feature never meets it, and pays nothing.'));
  assert.ok(SM.CENSUS_WHO.includes('In the lane\'s own work the census may only fall: it lowers it with `node tools/state-census.mjs --tighten`, and a rise there stops the lane (spec-state §3).'));
  // the one line a tree test skips with: why (not asked for; who runs it) and how to ask
  assert.ok(SM.TREE_SKIP.startsWith('a test of today\'s tree, run only when asked (a state lane runs it first, on the main it branches from; a feature never meets it): '));
  assert.ok(SM.TREE_SKIP.endsWith(SM.TREE_ASK) && !SM.TREE_SKIP.includes('\n'));
  if (!NO_PARSER) assert.equal(TREE_SKIP, TREE ? false : SM.TREE_SKIP);
});

// ─────────────────────────────────────────────── the gate ──────────────────────────────────────────────────────────
// (GATE_CHILD, the variable a child run starts with, stands at the head of this file)
/** How long a child run may take (this file takes 3 to 15 s alone; at a load of 50, more). */
const GATE_TIMEOUT_MS = 600000;
/** A child run's reporter: each top-level test, one line of JSON: its name, whether it passed, its skip, its failure. */
const GATE_REPORTER = [
  'export default async function* report(source) {',
  '  for await (const ev of source) {',
  "    if ((ev.type !== 'test:pass' && ev.type !== 'test:fail') || ev.data.nesting !== 0) continue;",
  '    const e = ev.data.details && ev.data.details.error;',
  "    yield JSON.stringify({ name: ev.data.name, ok: ev.type === 'test:pass', skip: ev.data.skip === undefined ? null : ev.data.skip, error: e ? String((e.cause && e.cause.message) || e.message) : null }) + '\\n';",
  '  }',
  '}',
  '',
].join('\n');
/**
 * Loaded before a child run's first line (--import): each call of fs that reads, lists or looks at the made-up tree (a
 * file or folder of its src/, or its census baseline) is one line of the log, whichever test makes it and whether that
 * test fails or not.
 */
const GATE_TRACER = [
  "import fs from 'node:fs';",
  "import path from 'node:path';",
  "import { fileURLToPath } from 'node:url';",
  "import { syncBuiltinESMExports } from 'node:module';",
  `const [log, ...tree] = JSON.parse(process.env.${GATE_CHILD});`,
  "const full = (p) => { try { return path.resolve(p instanceof URL || String(p).startsWith('file:') ? fileURLToPath(p) : String(p)); } catch { return ''; } };",
  'const seen = (p) => { const f = full(p); return tree.some((t) => f === t || f.startsWith(t + path.sep)); };',
  "for (const [o, names] of [[fs, ['readFileSync', 'readdirSync', 'existsSync', 'statSync', 'lstatSync', 'openSync', 'opendirSync', 'createReadStream', 'readFile', 'readdir', 'stat', 'lstat', 'open', 'opendir']], [fs.promises, ['readFile', 'readdir', 'stat', 'lstat', 'open', 'opendir']]]) {",
  '  for (const n of names) { const f = o[n]; o[n] = function (p, ...a) { if (seen(p)) fs.appendFileSync(log, `${n} ${path.relative(path.dirname(tree[0]), full(p))}\\n`); return f.call(this, p, ...a); }; }',
  '}',
  'syncBuiltinESMExports();',
  '',
].join('\n');

test('the gate: without ORBIFLOW_STATE_TREE no test of this file reads the tree, so a feature that adds state meets none of them; with it each test held back runs (this file run in two child processes over a made-up tree: the sixth look\'s should S6-2)', { skip: NO_PARSER || (process.env[GATE_CHILD] ? 'the gate\'s own child run: it starts no child of its own' : false) }, async () => {
  if (process.env[GATE_CHILD]) return;                       // (never a child's child, whatever the skip above says)
  // (by its real path: the child reads its tree there, and macOS's temporary folder is a link to another)
  const tmp = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'state-move-gate-')));
  try {
    const put = (rel, text) => { fs.mkdirSync(path.dirname(path.join(tmp, rel)), { recursive: true }); fs.writeFileSync(path.join(tmp, rel), text); };
    // the tool as it stands, spoiled or not: this file, the library and its esbuild helper, the census's command line;
    // and the packages, from where this run takes them
    const self = path.relative(ROOT, fileURLToPath(import.meta.url));
    for (const url of [import.meta.url, new URL('../tools/lib/state-move.mjs', import.meta.url), new URL('../tools/lib/esbuild.mjs', import.meta.url), pathToFileURL(CENSUS_CLI)]) {
      const file = fileURLToPath(url);
      put(path.relative(ROOT, file), fs.readFileSync(file, 'utf8'));
    }
    const acorn = fileURLToPath(import.meta.resolve('acorn'));
    fs.symlinkSync(acorn.slice(0, acorn.lastIndexOf(`${path.sep}node_modules${path.sep}`) + `${path.sep}node_modules`.length), path.join(tmp, 'node_modules'), 'dir');
    // a made-up tree for the table as it stands (the child's tree tests run on it), and what a feature does to it: a new
    // let, handed to a new bag that hands a writer of a field besides (the last of the table's); the census baseline
    // made before the feature
    const on = freshName('fooOn'), written = SM.FIELDS.at(-1).name;
    const before = { 'src/page.js': madeUpPage(SM), 'src/page-loop.js': 'export function createPageLoop(deps) { return deps; }\n' };
    const after = {
      ...before,
      'src/page.js': before['src/page.js'].replace("import { getFlags", "import { createBazView } from './baz-view.js';\nimport { getFlags").replace('let m = null;', `let m = null, ${on} = false;`)
        + `const baz = createBazView({ is${cap(on)}: () => ${on}, onClear: () => { ${written} = null; } });\n`,
      'src/baz-view.js': 'export function createBazView(deps) { return deps; }\n',
    };
    for (const s of [`${on} = false`, './baz-view.js']) assert.ok(after['src/page.js'].includes(s), s);
    put(SM.CENSUS_BASELINE, SM.censusCommand('init', { census: SM.census((rel) => before[rel], { files: Object.keys(before) }) }).write);
    for (const [rel, text] of Object.entries(after)) put(rel, text);
    put('gate-report.mjs', GATE_REPORTER);
    put('gate-trace.mjs', GATE_TRACER);
    // the two runs at once: this file without the flag, as a feature runs it, and with it, as a state lane does
    const run = (flag) => new Promise((resolve) => {
      const log = path.join(tmp, `gate-reads-${flag}.log`), out = path.join(tmp, `gate-report-${flag}.jsonl`);
      fs.writeFileSync(log, '');
      const env = { ...process.env, [GATE_CHILD]: JSON.stringify([log, path.join(tmp, 'src'), path.join(tmp, SM.CENSUS_BASELINE)]) };
      // (a child that kept NODE_TEST_CONTEXT would answer the runner of `node --test`, not its reporter)
      for (const k of [SM.TREE_FLAG, 'NODE_TEST_CONTEXT', 'NODE_TEST_WORKER_ID']) delete env[k];
      if (flag) env[SM.TREE_FLAG] = '1';
      const child = spawn(process.execPath, ['--import', pathToFileURL(path.join(tmp, 'gate-trace.mjs')).href, '--test-reporter', pathToFileURL(path.join(tmp, 'gate-report.mjs')).href, '--test-reporter-destination', out, path.join(tmp, self)], { cwd: tmp, env, stdio: ['ignore', 'pipe', 'pipe'] });
      let said = '';
      child.stdout.on('data', (d) => { said += d; });
      child.stderr.on('data', (d) => { said += d; });
      const timer = setTimeout(() => child.kill('SIGKILL'), GATE_TIMEOUT_MS);
      const lines = (f) => (fs.existsSync(f) ? fs.readFileSync(f, 'utf8').split('\n').filter(Boolean) : []);
      const end = (status, signal) => { clearTimeout(timer); resolve({ status, signal, said: said.slice(-3000), reads: lines(log), tests: lines(out).map((l) => JSON.parse(l)) }); };
      child.on('error', (e) => { said += String(e); end(null, null); });
      child.on('close', end);
    });
    const [none, flagged] = await Promise.all([run(''), run('1')]);
    const of = (r) => `exit ${r.status}${r.signal ? ` (${r.signal}: not done in ${GATE_TIMEOUT_MS / 1000} s)` : ''}, ${r.tests.length} tests reported${r.said ? `; it printed, at its end: ${r.said}` : ''}`;
    const by = new Map(flagged.tests.map((t) => [t.name, t]));
    // without the flag: nothing reads the tree; no test fails but one that fails with the flag too (its own fault, which
    // this run of the file reports beside the gate's: the gate does not say it twice); the run ends by itself; and the
    // tests held back each say why
    const failed = none.tests.filter((t) => !t.ok);
    assert.ok(none.tests.length > 0 && !none.signal, `without ${SM.TREE_FLAG}: ${of(none)}`);
    assert.deepEqual(none.reads, [], `without ${SM.TREE_FLAG}, this file read the tree (each line a read, a listing or a look), so a feature that adds state would meet it. The test that reads it, or the file's top, is held back as the tree's tests are: its skip is TREE_SKIP, or BEFORE_STORE or BEFORE_STORE_W, which begin with it${failed.length ? `. Failing without the flag: ${failed.map((t) => t.name.slice(0, 100)).join('; ')}` : ''}`);
    assert.deepEqual(failed.filter((t) => !(by.has(t.name) && !by.get(t.name).ok)).map((t) => `${t.name}: ${t.error}`), [], `without ${SM.TREE_FLAG}, a test failed on a tree where a feature added state, and not with the flag; a feature meets none`);
    const held = none.tests.filter((t) => t.skip === SM.TREE_SKIP).map((t) => t.name);
    assert.ok(held.length > 0, `without ${SM.TREE_FLAG}, no test skips with the line of a test of today's tree: ${of(none)}`);
    // with it: the same tests; each held back runs, reads the made-up tree and meets the feature's state; the flag
    // changes no other test
    assert.ok(!flagged.signal, `with ${SM.TREE_FLAG}=1: ${of(flagged)}`);
    assert.deepEqual([...by.keys()].sort(), none.tests.map((t) => t.name).sort(), `the same tests with ${SM.TREE_FLAG}=1: ${of(flagged)}`);
    assert.deepEqual(held.filter((n) => by.get(n).skip === SM.TREE_SKIP), [], `with ${SM.TREE_FLAG}=1, tests still held back`);
    assert.deepEqual(none.tests.filter((t) => !held.includes(t.name) && (by.get(t.name).ok !== t.ok || by.get(t.name).skip !== t.skip)).map((t) => t.name), [], `${SM.TREE_FLAG}=1 changes these, which it does not hold back`);
    assert.ok(flagged.reads.length > 0, `with ${SM.TREE_FLAG}=1, nothing read the made-up tree: ${of(flagged)}`);
    const met = flagged.tests.filter((t) => !t.ok).map((t) => t.error).join('\n');
    for (const s of [`${on} (src/page.js:`, '  ROSE createBazView: a bag the baseline does not know']) assert.ok(met.includes(s), `with ${SM.TREE_FLAG}=1, the tests held back meet the feature's state: ${s}\n${met.slice(0, 3000)}`);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

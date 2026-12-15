// page-state.test.js — src/page-state.js held to what spec-state says of it (docs/reports/refactor/design/spec-state.md,
// section 1 and lane F): PAGE, one frozen row a field in six records, is the table of tools/lib/state-move.mjs row for
// row, each row its `let` of src/page.js at BASE; createPageState() makes six sealed records, frozen together, that
// hold exactly PAGE, each field its row's init; createPageState(src) makes each field src's own getter and setter, and
// throws on a row src holds none for; and every page.<rec>.<field> read or written in src/ is a row of that record.
// `node tools/state-move.mjs table --check` holds the rows to src/page.js as it is (the lane's proof of the file).
//
// It runs nothing of the page. It reads src/ as text (for the chains), and asks git for src/page.js at BASE; where git
// has no BASE (a copy of the tree with no repository) the tests of the rows at BASE say so and are skipped, and where the
// parser (acorn, a devDependency) is missing the inits at BASE are not read, and the test says so.

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { BASE, PAGE, createPageState } from '../src/page-state.js';
import { FIELDS, RECORDS as TABLE_RECORDS, PARSER_MISSING, readPage, tableRows, rowsAgainstPageState } from '../tools/lib/state-move.mjs';
import { codeOf } from '../tools/lib/plan-proof.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..');
const MODULE = path.join(ROOT, 'src', 'page-state.js');

/** spec-state's six records, in its order. */
const SIX = ['view', 'choice', 'hand', 'figure', 'layout', 'pane'];
const NAMES = Object.keys(PAGE);
const rowsOf = (rec) => NAMES.filter((n) => PAGE[n].rec === rec);
const recOf = (name) => (Object.prototype.hasOwnProperty.call(PAGE, name) ? PAGE[name].rec : null);
/** How a lane that adds a row makes PAGE again (said where a test of the rows fails). */
const REMAKE = 'PAGE\'s rows are what `node tools/state-move.mjs table` prints on src/page.js at BASE, line for line: a state lane that adds a row (the same row as in RECORDS of tools/lib/state-move.mjs, and its two accessors in page.js\'s façade) takes the rows whole from `table` on its own base, and sets BASE to that commit';

/** A file of the repository at a commit, as git has it; null where git has no such commit or file here. */
function gitShow(rev, file) {
  const env = { ...process.env };
  for (const k of Object.keys(env)) if (/^GIT_/.test(k)) delete env[k];
  const r = spawnSync('git', ['-C', ROOT, 'show', `${rev}:${file}`], { encoding: 'utf8', env, maxBuffer: 1 << 26, stdio: ['ignore', 'pipe', 'ignore'] });
  return r.status === 0 ? r.stdout : null;
}
const PAGE_AT_BASE = gitShow(BASE, 'src/page.js');
const NO_BASE = PAGE_AT_BASE === null ? `git has no src/page.js at ${BASE} here (a copy of the tree with no repository, or a clone without that commit): the rows at BASE were not read` : false;

/**
 * page.js's façade in its own words, over `let`s of the given names that start as the store's values: { src, lets },
 * src the object of accessors handed to createPageState, lets() what the `let`s hold now.
 */
function facadeOver(store, names = NAMES) {
  // eslint-disable-next-line no-new-func
  return new Function('store', [
    `let ${names.map((n) => `${n} = store[${JSON.stringify(n)}]`).join(', ')};`,
    `return { src: { ${names.map((n) => `get ${n}() { return ${n}; }, set ${n}(v) { ${n} = v; }`).join(', ')} }, lets: () => ({ ${names.join(', ')} }) };`,
  ].join('\n'))(store);
}
/** A value no row starts as, to tell a field's write apart. */
const mark = (name) => ({ mark: name });

// ─────────────────────────────────────────────────────── the module ────────────────────────────────────────────────

test('page-state.js imports nothing', () => {
  const code = codeOf(fs.readFileSync(MODULE, 'utf8'));
  assert.doesNotMatch(code, /(?<![\w$.])import(?![\w$])|\brequire\s*\(/, 'it imports nothing');
  assert.doesNotMatch(code, /(?<![\w$.])export\s*(?:\*(?:\s*as\s+[\w$]+)?|\{[^}]*\})\s*from\s*['"]/, 'it exports nothing from another module');
});

test('PAGE: one frozen row a field, { rec, from, init }, in spec-state\'s six records and their order, frozen through', () => {
  assert.ok(Object.isFrozen(PAGE), 'PAGE is frozen');
  assert.ok(NAMES.length > 0);
  for (const [name, row] of Object.entries(PAGE)) {
    assert.match(name, /^[A-Za-z_$][\w$]*$/, `${name}: a name a let can have`);
    assert.notEqual(name, 'v', 'a field named v would be the façade\'s setters\' parameter');
    assert.ok(Object.isFrozen(row), `${name}: its row is frozen`);
    assert.deepEqual(Object.keys(row), ['rec', 'from', 'init'], `${name}: a row holds rec, from and init`);
    assert.ok(SIX.includes(row.rec), `${name}: ${row.rec} is one of the six records`);
    assert.match(row.from, /^src\/page\.js:[1-9]\d*$/, `${name}: from is a line of src/page.js`);
    const prim = (x) => x === null || ['undefined', 'boolean', 'number', 'string'].includes(typeof x);
    if (Array.isArray(row.init)) {
      assert.ok(Object.isFrozen(row.init), `${name}: the array it starts as is frozen with its row`);
      assert.ok(row.init.every(prim), `${name}: an array of literals`);
    } else assert.ok(prim(row.init), `${name}: a literal (${typeof row.init})`);
  }
  // the records in spec-state's order, each record's rows one after the other (the table's order)
  const order = NAMES.map((n) => PAGE[n].rec).filter((rec, i, all) => i === 0 || all[i - 1] !== rec);
  assert.deepEqual(order, SIX, 'the six records, each once, in their order');
});

test('PAGE is the table of tools/lib/state-move.mjs, row for row and in its order', () => {
  assert.deepEqual(Object.keys(TABLE_RECORDS), SIX, 'the library\'s six records');
  const here = NAMES.map((n) => `${PAGE[n].rec}.${n}`), there = FIELDS.map((f) => `${f.rec}.${f.name}`);
  const missing = there.filter((x) => !here.includes(x)), extra = here.filter((x) => !there.includes(x));
  assert.deepEqual({ missing, extra }, { missing: [], extra: [] }, `the library's table and PAGE: ${REMAKE}`);
  assert.deepEqual(here, there, 'in the table\'s order');
});

test('each row\'s from is the line of src/page.js at BASE that declares its let', { skip: NO_BASE }, () => {
  const lines = PAGE_AT_BASE.split('\n');
  const wrong = [];
  for (const [name, row] of Object.entries(PAGE)) {
    const n = Number(row.from.split(':')[1]);
    const line = lines[n - 1] ?? '';
    const declares = /^\s*let\s/.test(line) && new RegExp(`(?<![\\w$.])${name.replace(/\$/g, '\\$')}\\s*[=,;]`).test(line.replace(/^\s*let\s/, ' '));
    if (!declares) wrong.push(`${name}: ${row.from} at ${BASE} is ${JSON.stringify(line.slice(0, 120))}`);
  }
  assert.deepEqual(wrong, [], `${wrong.join('\n')}\n${REMAKE}`);
});

// (a string, even an empty one, is a reason to skip: hence `|| false`)
test('each row is what `node tools/state-move.mjs table` gives on src/page.js at BASE: its record, its line, its init', { skip: NO_BASE || PARSER_MISSING || false }, () => {
  const rows = tableRows(readPage(PAGE_AT_BASE));
  const wrong = [];
  for (const r of rows) {
    const row = PAGE[r.name];
    if (!row) { wrong.push(`${r.name}: a row of the table at ${BASE}, not in PAGE`); continue; }
    if (row.rec !== r.rec || row.from !== r.from) wrong.push(`${r.name}: { rec: '${row.rec}', from: '${row.from}' }, the table's { rec: '${r.rec}', from: '${r.from}' }`);
  }
  // (its init, and what createPageState() makes of it: the mover's own words, as `table --check` says them)
  const held = rowsAgainstPageState(rows, { PAGE, createPageState });
  assert.deepEqual([...wrong, ...held.differ], [], `${[...wrong, ...held.differ].join('\n')}\n${REMAKE}`);
  assert.equal(held.rows, NAMES.length);
});

// ─────────────────────────────────────────────── createPageState() ─────────────────────────────────────────────────

test('createPageState(): six records holding exactly PAGE, each field its row\'s init, an array a copy of its own for each state', () => {
  const page = createPageState();
  assert.deepEqual(Object.keys(page), SIX, 'the six records');
  for (const rec of SIX) {
    assert.deepEqual(Object.keys(page[rec]), rowsOf(rec), `${rec}: exactly its rows, in PAGE's order`);
    for (const name of rowsOf(rec)) {
      const d = Object.getOwnPropertyDescriptor(page[rec], name);
      assert.ok('value' in d && d.writable && d.enumerable, `${rec}.${name}: a field the page writes`);
      const init = PAGE[name].init;
      if (Array.isArray(init)) {
        assert.deepEqual(d.value, init, `${rec}.${name}: its row's array`);
        assert.notEqual(d.value, init, `${rec}.${name}: a copy, not the row's own array`);
        assert.ok(Object.isExtensible(d.value) && !Object.isFrozen(d.value), `${rec}.${name}: an array the page can grow and write`);
      } else assert.ok(Object.is(d.value, init), `${rec}.${name}: ${String(d.value)}, its row's ${String(init)}`);
    }
  }
  // each state its own records and arrays: a write to one leaves the other, and PAGE, as they were
  const other = createPageState();
  assert.deepEqual(Object.keys(createPageState(undefined)), SIX, 'no src is no façade');
  for (const rec of SIX) assert.notEqual(page[rec], other[rec], `${rec}: a record of its own`);
  const arrays = NAMES.filter((n) => Array.isArray(PAGE[n].init));
  assert.ok(arrays.length > 0);
  for (const name of arrays) {
    const rec = PAGE[name].rec;
    assert.notEqual(page[rec][name], other[rec][name], `${name}: an array of its own`);
    page[rec][name].push('x');
    assert.deepEqual(other[rec][name], PAGE[name].init, `${name}: the other state's array as it was`);
  }
  page.hand.glide = mark('glide');
  assert.equal(other.hand.glide, PAGE.glide.init);
});

test('createPageState(src): each field is src\'s own getter and setter for it, so a read or a write through a record is one of the let behind it', () => {
  const store = Object.fromEntries(NAMES.map((n) => [n, mark(n)]));
  const { src, lets } = facadeOver(store);
  const page = createPageState(src);
  assert.deepEqual(Object.keys(page), SIX);
  for (const rec of SIX) {
    assert.deepEqual(Object.keys(page[rec]), rowsOf(rec), `${rec}: exactly its rows`);
    for (const name of rowsOf(rec)) {
      const d = Object.getOwnPropertyDescriptor(page[rec], name), s = Object.getOwnPropertyDescriptor(src, name);
      assert.equal(d.get, s.get, `${rec}.${name}: src's own getter`);
      assert.equal(d.set, s.set, `${rec}.${name}: src's own setter`);
      assert.ok(d.enumerable && !d.configurable, `${rec}.${name}: enumerable, and not to be taken away`);
      assert.equal(page[rec][name], store[name], `${rec}.${name}: reads the let (not the row's init)`);
    }
  }
  // a write through a record is the let's; a write of the let is read through the record
  for (const name of NAMES) {
    const rec = PAGE[name].rec, v = { wrote: name };
    page[rec][name] = v;
    assert.equal(lets()[name], v, `${rec}.${name} = v: the let holds v`);
    src[name] = mark(`again ${name}`);
    assert.deepEqual(page[rec][name], mark(`again ${name}`), `${name} written by the façade: read through ${rec}`);
  }
});

test('createPageState(src) calls none of src\'s accessors: page.js makes its records above lets its façade reads, in their dead zone until their lines run', () => {
  // page.js's own order: the façade's call first, the lets after it. An accessor called as the records are made would
  // read a let before its line had run, and throw (as a bag's getter called there would today)
  // eslint-disable-next-line no-new-func
  const made = new Function('createPageState', [
    `const page = createPageState({ ${NAMES.map((n) => `get ${n}() { return ${n}; }, set ${n}(v) { ${n} = v; }`).join(', ')} });`,
    `let ${NAMES.map((n) => `${n} = ${JSON.stringify(n)}`).join(', ')};`,
    'return page;',
  ].join('\n'));
  const page = made(createPageState);
  // once the lets have run, each field reads its own
  for (const n of NAMES) assert.equal(page[PAGE[n].rec][n], n, n);
});

test('createPageState(src): a row src holds no getter and setter for throws, naming the row; so does a name of src that is no row, and a src that is no object', () => {
  const store = Object.fromEntries(NAMES.map((n) => [n, null]));
  for (const name of NAMES) {
    const { src } = facadeOver(store, NAMES.filter((n) => n !== name));
    assert.throws(() => createPageState(src), new RegExp(`^Error: createPageState: no accessor for ${name.replace(/\$/g, '\\$')}, a row of ${PAGE[name].rec} `), `${name} left out`);
  }
  const name = NAMES[NAMES.length - 1];
  const without = () => { const { src } = facadeOver(store, NAMES.filter((n) => n !== name)); return src; };
  const getterOnly = without(); Object.defineProperty(getterOnly, name, { get: () => 1, enumerable: true });
  const setterOnly = without(); Object.defineProperty(setterOnly, name, { set: () => {}, enumerable: true });
  const value = without(); value[name] = 1;
  for (const [why, src] of [['a getter alone', getterOnly], ['a setter alone', setterOnly], ['a value, no accessor', value]]) {
    assert.throws(() => createPageState(src), new RegExp(`no accessor for ${name}`), why);
  }
  const extra = facadeOver(store).src;
  Object.defineProperty(extra, 'notARow', { get: () => 1, set: () => {}, enumerable: true });
  assert.throws(() => createPageState(extra), /^Error: createPageState: the façade holds notARow, which is no row of PAGE$/);
  const sym = facadeOver(store).src;
  sym[Symbol('x')] = 1;
  assert.throws(() => createPageState(sym), /the façade holds Symbol\(x\), which is no row of PAGE/);
  for (const bad of [null, 0, 'page', true]) assert.throws(() => createPageState(bad), TypeError, String(bad));
});

test('the records are sealed and frozen together: no field can be added or taken away, and no record added, taken away or replaced (with src and without)', () => {
  const store = Object.fromEntries(NAMES.map((n) => [n, null]));
  for (const [how, page] of [['without src', createPageState()], ['with src', createPageState(facadeOver(store).src)]]) {
    assert.ok(Object.isFrozen(page), `${how}: the records are frozen together`);
    for (const rec of SIX) {
      const r = page[rec], first = rowsOf(rec)[0];
      assert.ok(Object.isSealed(r) && !Object.isExtensible(r), `${how}: ${rec} is sealed`);
      assert.throws(() => { r.notARow = 1; }, TypeError, `${how}: a field not in PAGE cannot be added to ${rec}`);
      assert.throws(() => { delete r[first]; }, TypeError, `${how}: ${rec}.${first} cannot be taken away`);
      assert.throws(() => Object.defineProperty(r, first, { get: () => 1 }), TypeError, `${how}: ${rec}.${first} cannot be made another thing`);
      assert.throws(() => { page[rec] = {}; }, TypeError, `${how}: ${rec} cannot be replaced`);
      assert.throws(() => { delete page[rec]; }, TypeError, `${how}: ${rec} cannot be taken away`);
      // and its fields are the page's to write
      r[first] = mark(first);
      assert.deepEqual(r[first], mark(first), `${how}: ${rec}.${first} written`);
    }
    assert.throws(() => { page.another = {}; }, TypeError, `${how}: no record can be added`);
    assert.deepEqual(Object.keys(page), SIX);
  }
});

// ─────────────────────────────────────────────── the chains in src/ ────────────────────────────────────────────────

const ID = '[A-Za-z_$][\\w$]*';
const CHAIN = new RegExp(`(?<![\\w$])page\\s*\\??\\.\\s*(${ID})\\s*\\??\\.\\s*(${ID})`, 'g');
const NOT_BY_NAME = new RegExp(`(?<![\\w$])page\\s*\\??\\.\\s*(${SIX.join('|')})(?![\\w$])(?!\\s*\\??\\.\\s*[A-Za-z_$])`, 'g');
/**
 * What a text reaches of the page's records, read as text (comments and strings too: a chain written anywhere is
 * held): { chains, faults }. A chain `page.<rec>.<field>` (on any head: `deps.page.hand.glide`; `?.` and line breaks
 * between) must name a row of that record; a chain whose second name is no record and whose third is a row is a record
 * misnamed; a record reached otherwise (taken whole, or a field by a computed key) cannot be held by name. A chain whose
 * names are neither (`page.template.html`, a file named in a comment) is no chain of the records.
 */
function chainsIn(text) {
  const lineOf = (i) => text.slice(0, i).split('\n').length;
  const flat = (s) => s.replace(/\s+/g, '');
  const faults = [];
  let chains = 0;
  for (const m of text.matchAll(CHAIN)) {
    const [all, rec, f] = m;
    if (SIX.includes(rec)) {
      chains++;
      if (recOf(f) !== rec) faults.push(`${lineOf(m.index)}: ${flat(all)}: ${recOf(f) ? `${f} is a row of ${recOf(f)}, not of ${rec}` : `no row of ${rec} is named ${f}`}`);
    } else if (recOf(f)) faults.push(`${lineOf(m.index)}: ${flat(all)}: ${rec} is no record of the page; ${f} is a row of ${recOf(f)}`);
  }
  for (const m of text.matchAll(NOT_BY_NAME)) faults.push(`${lineOf(m.index)}: ${flat(m[0])}: the record taken whole, or a field of it reached by a computed key (a field is read and written as page.${m[1]}.<field>)`);
  return { chains, faults };
}

test('every page.<rec>.<field> read or written in src/ is a row of that record, reached by its name', (t) => {
  const files = fs.readdirSync(path.join(ROOT, 'src'), { recursive: true }).map((f) => String(f).split(path.sep).join('/')).filter((f) => /\.(?:m|c)?js$/.test(f)).sort();
  assert.ok(files.includes('page.js') && files.includes('page-state.js'));
  const faults = [], found = [];
  for (const f of files) {
    const r = chainsIn(fs.readFileSync(path.join(ROOT, 'src', f), 'utf8'));
    for (const x of r.faults) faults.push(`src/${f}:${x}`);
    if (r.chains) found.push(`src/${f} ${r.chains}`);
  }
  assert.deepEqual(faults, [], faults.join('\n'));
  t.diagnostic(`${files.length} files of src/ read; chains of the records: ${found.length ? found.join(', ') : 'none'}`);
});

test('the reading of src/ sees a field no row of its record, a row of another, a record misnamed, and one not reached by name; and passes what a reader writes', () => {
  const take = (text) => chainsIn(text);
  // what the readers (wave 2) and the store (wave 4) write: on page, on deps.page, with ?. and over a line break
  assert.deepEqual(take('page.hand.glide = null; if (deps.page.pane.dirty2) f(page?.view?.m);\nconst z = page.view\n  .patZoom;\n'), { chains: 4, faults: [] });
  // a file name in a comment, another page's members, and a name that holds page: no chain of the records
  assert.deepEqual(take('// see page.template.html and page.test.js\nconst ok = page.ok; pageLoop.fstate.hand; mypage.hand.x;\n'), { chains: 0, faults: [] });
  const one = (text) => { const r = take(text); assert.equal(r.faults.length, 1, `${text}: ${r.faults.join(' | ')}`); return r.faults[0]; };
  assert.equal(one('x;\npage.hand.glidee = 1;'), '2: page.hand.glidee: no row of hand is named glidee');
  assert.equal(one('if (page.view.glide) go();'), '1: page.view.glide: glide is a row of hand, not of view');
  assert.equal(one('deps.page.hnad.glide = 2;'), '1: page.hnad.glide: hnad is no record of the page; glide is a row of hand');
  assert.equal(one('const { glide } = page.hand;'), '1: page.hand: the record taken whole, or a field of it reached by a computed key (a field is read and written as page.hand.<field>)');
  assert.match(one('page.pane[k] = true;'), /^1: page\.pane: the record taken whole, or a field of it reached by a computed key/);
  assert.match(one('f(page?.figure?.["now3"]);'), /^1: page\?\.figure: the record taken whole/);
  assert.equal(one('`${page.choice.sell}`'), '1: page.choice.sell: no row of choice is named sell');
});

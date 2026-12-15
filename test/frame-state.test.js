// frame-state.test.js — src/frame-state.js held to the lines it was moved from (docs/reports/refactor/design/
// spec-state.md, lane G): the frame's record against the loop's old fstate literal, field for field; FRAME_STATE
// against the lines it names at BASE; and every form of "is the picture moving?" (the eight of the report's r2) found
// in the table. tools/plan-mutate.mjs src/frame-state.js spoils the module one sign at a time: this test must fail on
// each spoiling, or name it in CHANGES_NOTHING with a reason a reader can check.
//
// The old lines are test/legacy/frame-state.mjs, cut from git at BASE. Without git (PLAN_PROOF_NO_GIT, as
// tools/plan-mutate.mjs runs this, or a copy of the tree with no repository) the blocks are judged by their shape and
// each home by the tree's own file, and the test says so.

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import * as FS from '../src/frame-state.js';
import * as legacy from './legacy/frame-state.mjs';
import { purityFaults, cutFaults, repoOf, fromOf, blocksOf, sameValue, hasCommit, codeOf } from '../tools/lib/plan-proof.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..');
const MODULE = path.join(ROOT, 'src', 'frame-state.js');
const LEGACY = path.join(HERE, 'legacy', 'frame-state.mjs');
const REPO = process.env.PLAN_PROOF_NO_GIT ? '' : repoOf(MODULE);
const GIT = !!REPO && hasCommit(REPO, FS.BASE);
const NO_GIT = !REPO ? 'no git repository around this tree (or PLAN_PROOF_NO_GIT)' : `git has no commit ${FS.BASE} here`;

/** Spoilings of src/frame-state.js that change nothing, by tools/plan-mutate.mjs's ids, each with its reason. */
export const CHANGES_NOTHING = {};

/** The eight answers to "is the picture moving?" that the report counted in one file (skips-ghosts-refactors, r2). */
const EIGHT = ['patAnim', 'movingOverlay', 'rest', 'restS', 'restNow', 'isAutonomous', 'activeDraw', 'keepGoing'];

const NAME = /^[A-Za-z_$][\w$]*$/;
const word = (name) => new RegExp(`(?<![\\w$])${name.replace(/\$/g, '\\$')}(?![\\w$])`);
const gitLines = new Map();
/** A file's lines at BASE, as git has them. */
function linesAtBase(file) {
  if (!gitLines.has(file)) gitLines.set(file, execFileSync('git', ['-C', REPO, 'show', `${FS.BASE}:${file}`], { encoding: 'utf8', maxBuffer: 1 << 26 }).split('\n'));
  return gitLines.get(file);
}
/** The sub-records of the record, in the order the stages name them. */
const recordsOf = () => [...new Set(Object.values(FS.FRAME_STATE.stages).map((st) => st.record))];
/** What the stages write under a sub-record, in their order. */
const writesUnder = (rec) => Object.values(FS.FRAME_STATE.stages).flatMap((st) => st.writes).filter((w) => w.startsWith(`${rec}.`)).map((w) => w.slice(rec.length + 1));
/** Every object reachable from v is frozen. */
function frozenThrough(v, at = 'FRAME_STATE') {
  if (v === null || typeof v !== 'object') return [];
  const out = Object.isFrozen(v) ? [] : [at];
  for (const [k, x] of Object.entries(v)) out.push(...frozenThrough(x, `${at}.${k}`));
  return out;
}

test('frame-state.js imports nothing, and names no window, document, clock or GL', () => {
  const text = fs.readFileSync(MODULE, 'utf8'), code = codeOf(text);
  assert.doesNotMatch(code, /(?<![\w$.])import(?![\w$])|\brequire\s*\(/, 'it imports nothing');
  assert.deepEqual(purityFaults(text), []);
});

test('the record is the loop\'s old fstate: its fields in their order with their first values, and a new record at each call', () => {
  const old = legacy.fields(), rec = FS.createFrameState(), records = recordsOf();
  assert.equal(Object.getPrototypeOf(rec), Object.prototype, 'a plain record, as the literal was');
  assert.deepEqual(Object.keys(rec), [...Object.keys(old), ...records], 'the literal\'s fields, then the stages\' records');
  for (const k of Object.keys(old)) assert.ok(sameValue(rec[k], old[k]), `${k}: ${String(rec[k])} where the literal had ${String(old[k])}`);
  for (const r of records) {
    assert.equal(Object.getPrototypeOf(rec[r]), Object.prototype, `${r}: a plain record`);
    assert.deepEqual(Object.keys(rec[r]), writesUnder(r), `${r}: the answers its stages write, in their order`);
    for (const k of Object.keys(rec[r])) assert.equal(rec[r][k], null, `${r}.${k}: null until its stage has run`);
  }
  // (as the literal: open to the loop's writes and the meters'; and the loop's own, made once a loop)
  assert.ok(Object.isExtensible(rec) && !Object.isSealed(rec), 'the record is open, as the literal was');
  const again = FS.createFrameState();
  assert.notEqual(again, rec, 'each call makes a record of its own');
  for (const r of records) assert.notEqual(again[r], rec[r], `${r}: each record has its own`);
});

test('FRAME_STATE.fields: each field is its line of the old literal at BASE, in the literal\'s order', () => {
  const lit = blocksOf(fs.readFileSync(LEGACY, 'utf8')).find((b) => b.name === 'fields');
  assert.ok(lit, 'test/legacy/frame-state.mjs holds the literal in fields()');
  const at = fromOf(lit.spec), [a, b] = at.ranges[0], lines = lit.text.split('\n');
  const names = Object.keys(FS.FRAME_STATE.fields);
  assert.deepEqual(names, Object.keys(legacy.fields()), 'the table\'s fields are the literal\'s, in its order');
  names.forEach((name, i) => {
    const from = fromOf(FS.FRAME_STATE.fields[name].from);
    assert.ok(from && from.file === at.file && from.ranges.length === 1 && from.ranges[0][0] === from.ranges[0][1], `${name}: from ${FS.FRAME_STATE.fields[name].from} is one line of ${at.file}`);
    const n = from.ranges[0][0];
    assert.equal(n, a + 1 + i, `${name}: field ${i + 1} of the literal stands on line ${a + 1 + i}`);
    assert.match(lines[n - a], new RegExp(`^\\s*${name}:`), `${name}: line ${n} of the literal`);
  });
  assert.equal(b, a + names.length + 1, 'the block is the literal, from its first line to its last');
});

test('the old lines are git\'s at BASE, byte for byte', (t) => {
  const names = Object.keys(FS.FRAME_STATE.fields);
  const first = fromOf(FS.FRAME_STATE.fields[names[0]].from), last = fromOf(FS.FRAME_STATE.fields[names[names.length - 1]].from);
  const levers = { fields: { from: `${first.file}:${first.ranges[0][0] - 1}-${last.ranges[0][0] + 1}` }, ...FS.FRAME_STATE.stages };
  const r = cutFaults({ legacyText: fs.readFileSync(LEGACY, 'utf8'), levers, base: FS.BASE, repo: REPO });
  assert.deepEqual(r.faults, []);
  t.diagnostic(r.skipped ? `THE CUT WAS NOT SET AGAINST GIT: ${r.skipped}. The blocks' shape alone was judged.` : `${r.compared} blocks, each git's lines at ${FS.BASE} byte for byte`);
});

test('FRAME_STATE.elsewhere: each form stands in its home', (t) => {
  const seen = new Set();
  for (const { form, home } of FS.FRAME_STATE.elsewhere) {
    assert.match(form, NAME, `${form}: a name`);
    const h = fromOf(home);
    assert.ok(h, `${form}: its home ${home} reads as src/<file>.js:<lines>`);
    assert.ok(!seen.has(`${form} ${home}`), `${form} in ${home} twice`);
    seen.add(`${form} ${home}`);
    if (GIT) {
      const lines = linesAtBase(h.file);
      for (const [a, b] of h.ranges) assert.match(lines.slice(a - 1, b).join('\n'), word(form), `${form}: in ${h.file}:${a}-${b} at ${FS.BASE}`);
    } else {
      assert.match(fs.readFileSync(path.join(ROOT, h.file), 'utf8'), word(form), `${form}: in this tree's ${h.file}`);
    }
  }
  if (!GIT) t.diagnostic(`THE HOMES WERE NOT READ AT ${FS.BASE}: ${NO_GIT}. Each form was looked for in this tree's file.`);
});

test('every form of the eight has its home in the table: a stage\'s answer, or elsewhere, not both', () => {
  const answered = new Set(Object.values(FS.FRAME_STATE.stages).flatMap((st) => st.writes.map((w) => w.split('.').pop())));
  const away = new Set(FS.FRAME_STATE.elsewhere.map((e) => e.form));
  for (const f of EIGHT) {
    assert.ok(answered.has(f) || away.has(f), `${f}: no stage answers it, and elsewhere does not name it`);
    assert.ok(!(answered.has(f) && away.has(f)), `${f}: a stage answers it, and elsewhere names it too`);
  }
});

test('the table is frozen through and through', () => {
  assert.deepEqual(frozenThrough(FS.FRAME_STATE), []);
});

test('page-loop.js makes its frame state once, by createFrameState, and keeps no literal of its own', () => {
  // (the meters write into the loop's record through pageLoop.fstate: a second record would part them; spec-state,
  //  section 6, risk 4)
  const code = codeOf(fs.readFileSync(path.join(ROOT, 'src', 'page-loop.js'), 'utf8'));
  assert.equal((code.match(/(?<![\w$.])createFrameState\s*\(/g) || []).length, 1, 'one call of createFrameState');
  assert.match(code, /\bconst\s+fstate\s*=\s*createFrameState\s*\(\s*\)/, 'fstate is that record');
  assert.doesNotMatch(code, /(?<![\w$.])fstate\s*=\s*\{/, 'no literal of fstate');
});

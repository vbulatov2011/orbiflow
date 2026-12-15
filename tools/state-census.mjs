#!/usr/bin/env node
// state-census.mjs — the census of the page's state (docs/reports/refactor/design/spec-state.md, §1), a ratchet that
// may only fall in the refactor's own lanes: for each bag page.js hands a part (an object literal handed to a create* or
// install* call), the keys it hands by name (`page`, the record itself, not counted in a bag of the ten page parts:
// handed to any other, an engine's, it is a key like any other), its getters and setters of a field with the field each
// gets or sets, and the keys its receiver never reads; for each field of the table, the files of src/ that write it; and
// the forms through which a file could write a field the census cannot name (a record taken whole, reached by a
// computed or string key, taken apart, or a name that is no field of its record; the page itself handed on whole,
// written, or taken under another name; a record's chain on another head, `st.view.m`). The library is
// tools/lib/state-move.mjs.
//
// The tree's own tests run only when asked. test/state-move.test.js holds the tool on made-up trees in every run, and
// holds today's tree (the table against src/page.js, the store, the façade and the ten readers of the tree, the
// independent count, B's account, the committed census baseline) only with ORBIFLOW_STATE_TREE=1; without it each of
// those says in one line that it was not asked for, and how to ask. So no feature ever meets them (his word of Mon 14
// Dec 2026: a refactor's tools never slow feature work). A state lane runs them first, on the main it branches from:
// `ORBIFLOW_STATE_TREE=1 node --test test/state-move.test.js`. Where features have moved page.js since the table and
// the baseline were last made, the lane absorbs that as its own first commit, before its own work: for each new let a
// bag reaches, one row (its name in a record of RECORDS in tools/lib/state-move.mjs if it holds state, in PARTS if it
// holds a made object; every count follows the table, so the row is the whole of it), and the census baseline by `node
// tools/state-census.mjs --init`, its rise named with the commits that brought it. Each failure of a tree test names
// its remedy.
//
// Who raises the census, and who lowers it. test/state-census.baseline.json is the refactor's ratchet, held only where
// the tree's tests are asked for (ORBIFLOW_STATE_TREE=1): a feature never meets it, and pays nothing. A state lane
// absorbs what features added since the baseline was made as its own first commit, before its own work: `node
// tools/state-census.mjs --init`, then test/state-census.baseline.json committed, its rise named in the commit message
// with the commits that brought it (--init lists what rose). In the lane's own work the census may only fall: it lowers
// it with `node tools/state-census.mjs --tighten`, and a rise there stops the lane (spec-state §3).
//
//   node tools/state-census.mjs                 the census, as a table
//   node tools/state-census.mjs --json          the census as JSON (the unread keys of each bag with it)
//   node tools/state-census.mjs --check         hold the census to test/state-census.baseline.json: exit 1 if a bag
//                                               hands a key it does not list (by name) or more keys than it allows, a
//                                               getter or setter of another field, a field has a writer it does not
//                                               list, a form it cannot see is new, or a total is above it (a baseline
//                                               whose totals are not its bags' sums is refused); what fell is listed;
//                                               a rise ends with what a state lane runs and commits
//   node tools/state-census.mjs --tighten       lower the baseline to what fell (refused while anything rose): the
//                                               refactor's lanes
//   node tools/state-census.mjs --init          write the baseline from this tree, over the one there if there is
//                                               one, and list what rose and fell against it (for the commit message):
//                                               a state lane's first commit, where features have moved page.js since
//                                               the baseline was made
//   node tools/state-census.mjs --help          this, and the words on the tree's tests and on who raises the census
// Options: --root <dir> (the tree; default this repository), --baseline <file> (default test/state-census.baseline.json).
// The keys nobody reads are no measure of the ratchet: a reader lane makes the getters it moves unread, and the bags
// lane takes them out (`node tools/state-move.mjs bags`); the census lists them for that lane.
// It needs acorn and acorn-walk (devDependencies): in a tree without node_modules it exits 2 and holds nothing, and
// test/state-move.test.js skips there (`npm install --ignore-scripts --no-package-lock` once in the tree); with them,
// its test of this baseline runs only when asked (ORBIFLOW_STATE_TREE=1).
// Exit: 0 when the census holds (or the baseline was written), 1 when a measure rose, 2 on a bad call or no baseline.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as SM from './lib/state-move.mjs';

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const say = (s) => process.stdout.write(s + '\n');
const USAGE = 'usage: node tools/state-census.mjs [--json | --check | --tighten | --init | --help] [--root <dir>] [--baseline <file>]';

function usage(msg) {
  if (msg) process.stderr.write(`state-census: ${msg}\n`);
  process.stderr.write(USAGE + '\n');
  process.exit(2);
}
function help() {
  // (the head of this file, from its first line of modes; and the words on the tree's tests and on who raises the
  // census, from the library)
  const text = fs.readFileSync(fileURLToPath(import.meta.url), 'utf8').split('\n');
  const from = text.findIndex((l) => l.startsWith('//   node tools/state-census.mjs '));
  const head = [];
  for (let i = from; i >= 0 && i < text.length && text[i].startsWith('//'); i++) head.push(text[i].replace(/^\/\/ ?/, ''));
  say(USAGE);
  say('');
  for (const l of head) say(l);
  for (const word of [SM.TREE_WORD, SM.CENSUS_WHO]) {
    say('');
    let line = '';
    for (const w of word.split(' ')) { if (line && line.length + 1 + w.length > 116) { say(line); line = w; } else line = line ? line + ' ' + w : w; }
    say(line);
  }
  process.exit(0);
}
const o = { root: REPO, baseline: null, json: false, check: false, tighten: false, init: false };
const argv = process.argv.slice(2);
for (let i = 0; i < argv.length; i++) {
  const a = argv[i];
  const val = () => { if (i + 1 >= argv.length) usage(`${a} wants a value`); return argv[++i]; };
  if (a === '--help' || a === '-h') help();
  else if (a === '--root') o.root = path.resolve(val());
  else if (a === '--baseline') o.baseline = val();
  else if (a === '--json') o.json = true;
  else if (a === '--check') o.check = true;
  else if (a === '--tighten') o.tighten = true;
  else if (a === '--init') o.init = true;
  else usage(`unknown argument ${a}`);
}
if ([o.json, o.check, o.tighten, o.init].filter(Boolean).length > 1) usage('one of --json, --check, --tighten, --init');
if (SM.PARSER_MISSING) { process.stderr.write(`state-census: ${SM.PARSER_MISSING}\n`); process.exit(2); }
const baselineFile = o.baseline ? path.resolve(o.baseline) : path.join(o.root, SM.CENSUS_BASELINE);
/**
 * The code files of the tree's src/, in a fixed order: the census reads each for writes of a field's chain. The listing
 * names its folder in its own call, so that the test selector (tools/lib/test-graph.mjs) reads this script as listing
 * src/ alone: test/state-move.test.js runs it on a made-up tree (the fifth look's should S5-1), and a walk through a
 * parameter read to the graph as the whole tree, which brought that test to every change. (The same files as the walk
 * it replaces: every entry but a folder whose name ends in a code file's ending, by its path from the tree, sorted.)
 */
function srcFiles(root) {
  return fs.readdirSync(path.join(root, 'src'), { recursive: true, withFileTypes: true })
    .filter((e) => !e.isDirectory() && /\.(?:m|c)?js$/.test(e.name))
    .map((e) => path.relative(root, path.join(e.parentPath, e.name)).split(path.sep).join('/'))
    .sort((x, y) => (x < y ? -1 : x > y ? 1 : 0));
}
const c = SM.census((rel) => fs.readFileSync(path.join(o.root, rel), 'utf8'), { files: srcFiles(o.root) });

if (o.json) { say(JSON.stringify(c, null, 1)); process.exit(0); }
if (o.init || o.check || o.tighten) {
  // the baseline there, if any (parsed here; what to do with it is the library's, which the test holds)
  let baseline = null, unreadable = '';
  if (fs.existsSync(baselineFile)) { try { baseline = JSON.parse(fs.readFileSync(baselineFile, 'utf8')); } catch (e) { unreadable = e.message; } }
  const r = SM.censusCommand(o.init ? 'init' : o.check ? 'check' : 'tighten', { census: c, baseline, unreadable, file: o.baseline || SM.CENSUS_BASELINE });
  if (r.write !== null) fs.writeFileSync(baselineFile, r.write);
  for (const l of r.lines) (r.exit === 2 ? process.stderr : process.stdout).write(l + '\n');
  process.exit(r.exit);
}
say('bag'.padEnd(28) + 'file'.padEnd(28) + 'handed  getters  setters  unread');
for (const b of c.bags) say(`${b.id.padEnd(28)}${b.file.padEnd(28)}${String(b.handed).padStart(6)}  ${String(b.getters).padStart(7)}  ${String(b.setters).padStart(7)}  ${b.unread === null ? '? (' + b.why + ')' : b.unread.length + (b.unread.length ? ': ' + b.unread.join(', ') : '')}`);
say(`${'all'.padEnd(56)}${String(c.totals.handed).padStart(6)}  ${String(c.totals.getters).padStart(7)}  ${String(c.totals.setters).padStart(7)}  ${c.totals.unread}${c.totals.unknown ? ` (and ${c.totals.unknown} bags it cannot follow)` : ''}`);
const many = Object.entries(c.writers).filter(([, w]) => w.length > 1).sort((x, y) => y[1].length - x[1].length || (x[0] < y[0] ? -1 : 1));
say(`fields written from more than one file: ${many.length} of ${SM.FIELDS.length} (${c.looked} files of src/ read for writes)`);
for (const [f, w] of many) say(`  ${f.padEnd(16)} ${w.length}: ${w.join(', ')}`);
say(`forms through which a field could be written that the census cannot name: ${c.unseen.length}${c.unseen.length ? '\n  ' + c.unseen.join('\n  ') : ''}`);

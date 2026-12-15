#!/usr/bin/env node
// state-move.mjs — the page's state moved by a program, never by hand (docs/reports/refactor/design/spec-state.md, §1
// and §3). It changes no file unless told to (--write, or --out <dir>); the library is tools/lib/state-move.mjs.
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
//   node tools/state-move.mjs <mode> [<args>] [options]
//
// Modes (each prints what it would do and its proofs; --write does it; --check holds a tree to it):
//   facade           wave 1, F: `const page = createPageState({ get f() {…}, set f(v) {…}, … })` before the first bag
//                    that takes it, and `page` handed to each bag of the ten page parts that hands a field's getter
//                    or setter
//   reader <file>    wave 2, a reader (src/<file>, one of the ten page parts): each plain call of a field's getter
//                    becomes page.<rec>.<field>, each setter called as a statement page.<rec>.<field> = v; a key
//                    whose every use moved leaves its destructure and `page` joins the first (deps.page.<rec>.<field>
//                    where a function reads its keys off deps., or a use stands above that destructure, or in a
//                    function declared below it when anything stands above it); any other use stays, and is listed:
//                    a test of the key's presence and a call that test decides (guard, guarded), a key written in its
//                    function or taken with a default (written, defaulted), an optional call, a getter passed on or
//                    called with arguments; a getter of a let the table does not name is refused. A part whose lane
//                    has landed (it reads page) is held to its end state instead: nothing left the reader would move
//   bags [<bag>…]    wave 3, B: every key no receiver reads leaves its bag (or only the bags named, by the census's
//                    names: createPageLoop, createZipView#2), but `page` and a key whose value does something as the
//                    bag is made (each listed); the census after it is the census before less exactly the keys taken
//   store            wave 4, S: each field's `let` goes, every reference becomes page.<rec>.<field>, the façade goes;
//                    the nine parts stay as they are; the tests that pin a rewritten line take the same rename. It lists
//                    the references that may run before their let has (in a statement above it, or reached from one
//                    through a function declared below it, or the façade's accessors through page), for S to read.
//                    Where the tree has its src/page-state.js, each field's row must hold what its let started as (a
//                    literal's value, undefined for a computed one), and createPageState() must make records that do
//   table            the table's rows as page-state.js's PAGE would hold them (rec, from, init); exit 1 where the bags
//                    reach a let the table does not name, with the remedy; with --check (no base), F's proof: the
//                    tree's src/page-state.js holds them, and the records it makes do too
//   pins [<mode>]    the tests (and browser checks) that pin a line a mode's move rewrites, each with the rename it
//                    would take (default: store); --write makes those renames. A pin is a string, a template with no
//                    hole or a pattern of eight characters or more; a piece of a template with holes is a fragment of
//                    a text the test builds, and no pin
//
// Options:
//   --root <dir>       the tree to read and write (default: this repository)
//   --write            write the move into the tree (the pinned tests' renames with it, or nothing at all)
//   --out <dir>        write the moved files under <dir>, at the same paths, instead
//   --check            hold the tree to the move of the base: each moved file byte for byte, its own text to the
//                      mode's proofs (un-moving gives the base's text, no moved name left free, …), and each test that
//                      pins a rewritten line to the base's with its rename made, and nothing else
//   --base <commit>    the base, as a commit of --root's repository (git show <commit>:<path>)
//   --base-dir <dir>   the base, as a tree in a folder
//   --json             the result as JSON on stdout
//   --no-witness       do not ask esbuild for the second witness (store, reader): its renamer is the one proof that does
//                      not ask this tool's resolver. The store's, both ways, sees a local's use made a field; the
//                      reader's, a name left free in the moved text (a use the resolver did not see); without it
//                      neither is seen. Asked and unable to run (no esbuild, or no answer in 120 s), the proofs do not
//                      pass
//   --help             this, and the word on the tree's own tests
// Exit: 0 when the move and its proofs hold (or --check passes), 1 when a proof or the check fails, 2 on a bad call.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import * as SM from './lib/state-move.mjs';

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PAGE = 'src/page.js';

function usage(msg) {
  if (msg) process.stderr.write(`state-move: ${msg}\n`);
  process.stderr.write('usage: node tools/state-move.mjs <facade|reader <file>|bags [<bag>…]|store|table|pins [<mode> [<arg>]]> [--root <dir>] [--write | --out <dir>] [--check --base <commit> | --base-dir <dir>] [--json] [--no-witness]\n       node tools/state-move.mjs table --check [--root <dir>] [--json]\n');
  process.exit(2);
}
/** The head of this file from its line of usage, and the library's word on the tree's own tests. */
function help() {
  const text = fs.readFileSync(fileURLToPath(import.meta.url), 'utf8').split('\n');
  const from = text.findIndex((l) => l.startsWith('//   node tools/state-move.mjs <mode>'));
  for (let i = from; i >= 0 && i < text.length && text[i].startsWith('//'); i++) process.stdout.write(text[i].replace(/^\/\/ ?/, '') + '\n');
  process.stdout.write('\n');
  let line = '';
  for (const w of SM.TREE_WORD.split(' ')) { if (line && line.length + 1 + w.length > 116) { process.stdout.write(line + '\n'); line = w; } else line = line ? line + ' ' + w : w; }
  process.stdout.write(line + '\n');
  process.exit(0);
}
function parseArgs(argv) {
  const o = { mode: null, args: [], root: REPO, write: false, out: null, check: false, base: null, baseDir: null, json: false, witness: true };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--help' || a === '-h') help();
    const val = () => { if (i + 1 >= argv.length) usage(`${a} wants a value`); return argv[++i]; };
    if (a === '--root') o.root = path.resolve(val());
    else if (a === '--write') o.write = true;
    else if (a === '--out') o.out = path.resolve(val());
    else if (a === '--check') o.check = true;
    else if (a === '--base') o.base = val();
    else if (a === '--base-dir') o.baseDir = path.resolve(val());
    else if (a === '--json') o.json = true;
    else if (a === '--no-witness') o.witness = false;
    else if (a.startsWith('--')) usage(`unknown option ${a}`);
    else if (!o.mode) o.mode = a;
    else o.args.push(a);
  }
  if (!o.mode) usage();
  if (o.check && !o.base && !o.baseDir && o.mode !== 'table') usage('--check wants --base <commit> or --base-dir <dir>');
  if (o.mode === 'table' && (o.base || o.baseDir || o.write || o.out)) usage('table reads the tree alone (--check holds its src/page-state.js to it)');
  if (o.write && o.out) usage('--write or --out, not both');
  return o;
}
const say = (s) => process.stdout.write(s + '\n');
/** The rows against src/page-state.js (rowsAgainstPageState), as a line and the differences under it. */
const showRows = (head, r) => say(`${head}: ${!r.held ? `not held (${r.why || r.differ.join('; ')})` : r.differ.length ? `NO, ${r.differ.length} of ${r.rows} rows${'\n    ' + r.differ.join('\n    ')}` : `yes (${r.rows} rows, and the records createPageState() makes)`}`);
const readTree = (o) => (rel) => fs.readFileSync(path.join(o.root, rel), 'utf8');
/** A file of the base: from a commit of the tree's repository, or from a folder. */
const readBase = (o) => (rel) => (o.baseDir ? fs.readFileSync(path.join(o.baseDir, rel), 'utf8')
  : execFileSync('git', ['-C', o.root, 'show', `${o.base}:${rel}`], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 }));
/** The files of a tree in a folder where a pin can stand (its tests and browser checks), in a fixed order. */
function pinFilesIn(root) {
  const out = [];
  const walkDir = (rel) => {
    const dir = path.join(root, rel);
    if (!fs.existsSync(dir)) return;
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const r = path.posix.join(rel, e.name);
      if (e.isDirectory()) walkDir(r); else out.push(r);
    }
  };
  for (const d of SM.PIN_FOLDERS) walkDir(d);
  if (fs.existsSync(path.join(root, 'tools/check.mjs'))) out.push('tools/check.mjs');
  return out.filter(SM.isPinFile).sort((x, y) => (x < y ? -1 : x > y ? 1 : 0));
}
/** The code files of a tree's src/ (the census reads each for writes of a field's chain), in a fixed order. */
function srcFilesIn(root) {
  const out = [];
  const walkDir = (rel) => {
    const dir = path.join(root, rel);
    if (!fs.existsSync(dir)) return;
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const r = path.posix.join(rel, e.name);
      if (e.isDirectory()) walkDir(r); else if (/\.(?:m|c)?js$/.test(e.name)) out.push(r);
    }
  };
  walkDir('src');
  return out.sort((x, y) => (x < y ? -1 : x > y ? 1 : 0));
}
/** The same of the base: a folder, or a commit's tree. */
function baseSrcFiles(o) {
  if (o.baseDir) return srcFilesIn(o.baseDir);
  const out = execFileSync('git', ['-C', o.root, 'ls-tree', '-r', '--name-only', o.base, '--', 'src'], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  return out.split('\n').filter((f) => /^src\/.+\.(?:m|c)?js$/.test(f)).sort((x, y) => (x < y ? -1 : x > y ? 1 : 0));
}
/** The same of the base: a folder, or a commit's tree. */
function basePinFiles(o) {
  if (o.baseDir) return pinFilesIn(o.baseDir);
  const out = execFileSync('git', ['-C', o.root, 'ls-tree', '-r', '--name-only', o.base, '--', ...SM.PIN_FOLDERS, 'tools/check.mjs'], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  return out.split('\n').filter(SM.isPinFile).sort((x, y) => (x < y ? -1 : x > y ? 1 : 0));
}
function pinsByFile(pins) {
  const by = new Map();
  for (const p of pins) { if (!by.has(p.file)) by.set(p.file, []); by.get(p.file).push(p); }
  return by;
}
const pinTargets = (made) => made.moved.map((m) => ({ file: path.posix.basename(m.rel), old: m.old, now: m.now, edits: m.edits }));
/** Write a file under the tree (or --out); its path relative to there, so that --json says the same on any machine. */
function writeOut(o, rel, text) {
  const file = path.join(o.out || o.root, rel);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, text);
  return rel;
}

// ─────────────────────────────────────────────────────── the modes ───────────────────────────────────────────────
// Each mode: make(read) → { moved: [{ rel, old, now, edits }], info }; prove(base, tree, made) → { ok, … } over the
// tree's own text; show(made, proofs) prints. `read` gives a file of a tree by its path.
const MODES = {
  store: {
    async make(read, o) {
      const old = read(PAGE);
      const mv = SM.moveStore(old);
      // (the tree's src/page-state.js, which the moved page.js imports: each row must hold what its let started as)
      const pageState = await SM.pageStateModule(o.root);
      return { moved: [{ rel: PAGE, old, now: mv.code, edits: mv.edits }], mv, pageState, proofs: await SM.proveStore(old, mv.code, mv, { witness: o.witness, pageState }) };
    },
    async prove(read, made, o) { return SM.proveStore(made.moved[0].old, read(PAGE), made.mv, { witness: o.witness, pageState: made.pageState }); },
    show(made) {
      const mv = made.mv;
      const notLet = mv.table.partsNotLet;
      say(`store: ${mv.moved} fields move into ${Object.keys(SM.RECORDS).length} records (the ${SM.PARTS.length} parts stay as they are${notLet.length ? `, ${notLet.join(', ')} no let here` : ', lets'}; the bags reach ${mv.table.reached.size} of page.js's lets now)${mv.facade ? '; the façade goes' : ''}`);
      say(`  references rewritten: ${mv.stats.refs} (${mv.stats.writes} writes; ${mv.stats.shorthand} shorthand properties written out); by record: ${Object.entries(mv.stats.byRec).map(([k, v]) => `${k} ${v}`).join(', ')}`);
      say(`  initializers: ${mv.rows.filter((r) => r.computed === null).length} literal (to the rows' init), ${mv.rows.filter((r) => r.computed !== null).length} computed and kept where they stood (${mv.rows.filter((r) => r.computed !== null).map((r) => r.name).join(', ')})`);
      if (mv.table.unnamed.length) say(`  the bags reach lets the table does not name: ${mv.table.unnamed.join(', ')}\n    ${SM.tableRemedy(SM.readPage(made.moved[0].old), { ...mv.table, notLet: [] }).join('\n    ')}`);
      say(`  a field called as a function (its \`this\` becomes the record): ${mv.calls.length ? mv.calls.join(', ') : 'none'}`);
      say(`  may run before its let has (a let threw there, and the throw may be caught; a field gives its init and goes on): ${mv.tdz.length}, ${mv.tdzLexical} in a top-level statement above the let, ${mv.tdzReached} reached from one through a function declared below it${mv.tdz.length ? '\n    ' + mv.tdz.join('\n    ') : ''}`);
    },
    showProofs(p) {
      say(`  parses: ${p.parses ? 'yes' : 'NO ' + (p.parseError || '')}`);
      say(`  un-move is the identity (each chain back to its name, the structural edits aside): ${p.identity ? 'yes' : 'NO, ' + p.firstDifference}`);
      say(`  un-moving gives the base's text: ${p.unmoved ? 'yes' : 'NO'}`);
      say(`  moved names left free: ${p.left.length}${p.left.length ? ' → ' + p.left.slice(0, 20).join(', ') : ''}; still a top-level binding: ${p.stillLets.length}${p.stillLets.length ? ' → ' + p.stillLets.slice(0, 20).join(', ') : ''}`);
      say(`  page.<rec>.<field> chains: ${p.chains} (the base's references and computed initializers: ${p.expectedChains})`);
      const w = p.witness;
      say(`  esbuild's renamer, both ways: ${!w ? 'not asked (--no-witness): a local\'s use made a field is NOT seen'
        : !w.ran ? 'NOT RUN (' + w.why + '): the proofs do not pass without it'
          : `${w.chains} chains of ${w.fields} fields (the short names aliased: ${w.aliased.join(', ')}); fields whose free references after renaming are not their chains: ${w.differ.length}${w.differ.length ? ' → ' + w.differ.map((d) => `${d.name}: chains ${d.chains}, free ${d.free} (${d.free > d.chains ? 'a reference left' : 'a local made a field'})`).join('; ') : ''}`}`);
      showRows('  each field\'s row in src/page-state.js holds what its let started as', p.rows);
    },
  },
  facade: {
    async make(read) {
      const old = read(PAGE);
      const mv = SM.moveFacade(old);
      return { moved: [{ rel: PAGE, old, now: mv.code, edits: mv.edits }], mv, proofs: SM.proveFacade(old, mv.code, mv) };
    },
    async prove(read, made) { return SM.proveFacade(made.moved[0].old, read(PAGE), made.mv); },
    show(made) {
      const mv = made.mv;
      say(`facade: ${SM.FIELDS.length} fields, each a getter and a setter over its let, before ${mv.before}; \`page\` handed to ${mv.bags.length} bags of the page parts: ${mv.bags.join(', ')}`);
    },
    showProofs(p) {
      say(`  parses: ${p.parses ? 'yes' : 'NO ' + (p.parseError || '')}`);
      say(`  taking the façade out gives the base's text: ${p.unmoved ? 'yes' : 'NO'}`);
      say(`  accessors over the module's own lets: ${p.accessors} of ${2 * SM.FIELDS.length}${p.wrongAccessors.length ? '; not an accessor of the table: ' + p.wrongAccessors.join(', ') : ''}${p.missing.length ? '; missing: ' + p.missing.slice(0, 12).join(', ') : ''}`);
      say(`  \`page\` declared ${p.declaredPage} time(s); handed in a bag and not the façade's: ${p.foreignPage.length}${p.foreignPage.length ? ' → ' + p.foreignPage.join(', ') : ''}`);
    },
  },
};

/** reader <file>: its file, from the mode's argument (one of the ten page parts). */
function readerFile(args) {
  const file = String(args[0] || '').replace(/^src\//, '');
  if (!file) usage('reader wants a file: one of ' + SM.PAGE_PARTS.join(', '));
  if (!SM.PAGE_PARTS.includes(file)) usage(`reader: ${file} is not one of the ten page parts (${SM.PAGE_PARTS.join(', ')})`);
  return file;
}
MODES.store.strictPins = true;
MODES.bags = {
  async make(read, o, args = o.args) {
    const mv = SM.moveBags(read, { only: args.length ? args : null, files: o.files });
    const old = read(PAGE);
    return { moved: [{ rel: PAGE, old, now: mv.code, edits: mv.edits }], mv, read, files: o.files, proofs: SM.proveBags(read, mv.code, mv, { files: o.files }) };
  },
  async prove(read, made) { return SM.proveBags(made.read, read(PAGE), made.mv, { files: made.files }); },
  show(made) {
    const { mv } = made;
    const byBag = new Map();
    for (const t of mv.taken) byBag.set(t.bag, [...(byBag.get(t.bag) || []), t.key]);
    say(`bags: ${mv.taken.length} keys nobody reads leave ${byBag.size} bags${byBag.size ? ': ' + [...byBag].map(([b, ks]) => `${b} (${ks.join(', ')})`).join('; ') : ''}`);
    if (mv.left.length) say(`  left, listed: ${mv.left.map((l) => `${l.bag}.${l.key} (${l.why})`).join('; ')}`);
  },
  showProofs(p) {
    say(`  parses: ${p.parses ? 'yes' : 'NO ' + (p.parseError || '')}`);
    say(`  putting the keys back gives the base's text: ${p.unmoved ? 'yes' : 'NO'}`);
    say(`  the census after: the census before less exactly the keys taken: ${p.exactly ? 'yes' : 'NO, ' + p.differences.join('; ')}${p.stillUnread.length ? '; a bag still unread: ' + p.stillUnread.join(', ') : ''}${p.gained.length ? '; a writer gained: ' + p.gained.join(', ') : ''}`);
  },
};
MODES.reader = {
  async make(read, o, args = o.args) {
    const file = readerFile(args);
    const rel = `src/${file}`;
    const mismatch = SM.tableAgainstPageState(await SM.pageStateRows(o.root));
    if (mismatch.length) throw new Error(`reader: the table and src/page-state.js disagree: ${mismatch.join('; ')}`);
    const old = read(rel), page = read(PAGE);
    const mv = SM.moveReader(page, old, file);
    // the tests that build this part with a bag of their own and no page (listed for the lane, never judged)
    mv.builders = SM.findBuilders(mv, { files: pinFilesIn(o.root), read: readTree(o) });
    return { moved: [{ rel, old, now: mv.code, edits: mv.edits }], mv, proofs: await SM.proveReader(old, mv.code, mv, { witness: o.witness }) };
  },
  async prove(read, made, o) { return SM.proveReader(made.moved[0].old, read(made.moved[0].rel), made.mv, { witness: o.witness }); },
  /** A part whose lane has landed is not moved again: it is held to its end state (readerEndState). */
  endState(o) {
    if (o.check) return null;
    const file = readerFile(o.args);
    const code = readTree(o)(`src/${file}`);
    if (!SM.readsPage(code)) return null;
    const e = SM.readerEndState(readTree(o)(PAGE), code, file);
    const ok = !e.movable.length && !e.elsewhere.length && !e.unseen.length;
    if (o.json) say(JSON.stringify({ mode: 'reader', args: o.args, endState: true, ok, ...e }, null, 1));
    else {
      say(`reader ${file}: it reads page already (its lane has landed), so it is held to its end state, not moved again`);
      say(`  a getter or setter of a field the reader would still move: ${e.movable.length}${e.movable.length ? ' → ' + e.movable.join(', ') : ''}`);
      say(`  page bound anywhere but a key of a host's pattern: ${e.elsewhere.length}${e.elsewhere.length ? ' → ' + e.elsewhere.join(', ') : ''}; a record's form the census cannot see: ${e.unseen.length}${e.unseen.length ? ' → ' + e.unseen.join(', ') : ''}`);
      say(`  left as they are, listed: ${e.left.length}${e.left.length ? ' → ' + e.left.join(', ') : ''}`);
      say(`reader: ${ok ? 'ok, at its end state' : 'FAILED'}`);
    }
    return ok ? 0 : 1;
  },
  show(made) {
    const { mv } = made, s = mv.stats;
    say(`reader ${mv.file}: the bags of ${s.bags.join(', ')} hand ${s.gets} getters and ${s.sets} setters of a field; in ${mv.hosts.join(', ')}`);
    say(`  reads rewritten ${s.reads}, writes rewritten ${s.writes}; fields now read through page: ${s.fields.length}${s.viaDeps ? `; read off deps.page where they stand before page's pattern: ${s.viaDeps}` : ''}`);
    say(`  left as they are, listed: ${mv.left.length}${mv.left.length ? ' → ' + mv.left.map((l) => `${l.at} (${l.kind})`).join(', ') : ''}`);
    const b = mv.builders || [];
    say(`  tests that build this part with a bag of their own and no page (once moved it reads page there: each wants a page stand-in made from the same state): ${b.length}${b.length ? '\n    ' + b.map((x) => `${x.file}:${x.line} ${x.receiver}(${x.how === 'own bag' ? `{ ${x.keys.join(', ')}, … }` : 'a bag made elsewhere: look'})`).join('\n    ') : ''}`);
  },
  showProofs(p) {
    say(`  parses: ${p.parses ? 'yes' : 'NO ' + (p.parseError || '')}`);
    say(`  the old text with exactly the listed calls replaced (and the destructures' edits): ${p.identity ? 'yes' : 'NO, ' + p.firstDifference}`);
    say(`  un-moving gives the base's text: ${p.unmoved ? 'yes' : 'NO'}`);
    say(`  page.<rec>.<field> chains: ${p.chains} (the calls moved: ${p.expectedChains}); a key gone from a destructure and left free: ${p.left.length}${p.left.length ? ' → ' + p.left.join(', ') : ''}; page left free: ${p.freePage}`);
    const w = p.witness;
    say(`  esbuild's renamer, the old text and the moved one: ${!w ? 'not asked (--no-witness): a name left free that this tool\'s resolver does not see is NOT seen'
      : !w.ran ? 'NOT RUN (' + w.why + '): the proofs do not pass without it'
        : `${w.names} names free in the old text; names free more or less often in the moved one: ${w.differ.length}${w.differ.length ? ' → ' + w.differ.map((d) => `${d.name}: ${d.old} → ${d.now}`).join('; ') : ''}`}`);
  },
};

/** `--check`, tests too (tools/lib/state-move.mjs, checkPinnedTests). */
const checkPinned = (o, made, strict) => SM.checkPinnedTests(pinTargets(made), { files: basePinFiles(o), readBase: readBase(o), readTree: readTree(o), strict });
const showTestRow = (x) => say(`    ${x.file}: ${x.pins} pins; ${x.same === null ? 'a hand edit owed, not held by the tool (the unit suite judges it): ' + x.byHand.length + ' with no rename the tool can make' : 'the base\'s with their renames made: ' + (x.same ? 'yes' : 'NO, ' + x.firstDifference) + (x.byHand.length ? '; no rename the tool can make: ' + x.byHand.join('; ') : '')}`);

async function runMode(o, M) {
  const end = M.endState ? M.endState(o) : null;
  if (end !== null) return end;
  if (o.check) {
    const made = await M.make(readBase(o), { ...o, files: baseSrcFiles(o) });
    const rows = made.moved.map((m) => { const tree = readTree(o)(m.rel); return { rel: m.rel, same: tree === m.now, firstDifference: tree === m.now ? '' : SM.firstDifference(m.now, tree) }; });
    const proofs = await M.prove(readTree(o), made, o);
    const tests = checkPinned(o, made, !!M.strictPins);
    const ok = rows.every((r) => r.same) && proofs.ok && tests.ok;
    if (o.json) say(JSON.stringify({ mode: o.mode, args: o.args, check: true, ok, files: rows, proofs, tests }, null, 1));
    else {
      say(`${o.mode} --check: the tree against the move of the base`);
      for (const r of rows) say(`  ${r.rel}: ${r.same ? 'the move of the base\'s, byte for byte' : 'DIFFERS from the move of the base\'s at ' + r.firstDifference}`);
      M.showProofs(proofs);
      say(`  tests too: ${tests.readers} tests read the moved files; ${tests.pins} pins in ${tests.rows.length} files`);
      for (const x of tests.rows) showTestRow(x);
      say(`${o.mode} --check: ${ok ? 'ok' : 'FAILED'}`);
    }
    return ok ? 0 : 1;
  }
  const made = await M.make(readTree(o), { ...o, files: srcFilesIn(o.root) });
  const pins = SM.findPins(pinTargets(made), { files: pinFilesIn(o.root), read: readTree(o) });
  const byHand = pins.pins.filter((p) => p.suggestion === null);
  // a strict mode (store) writes nothing while a pin has no rename the tool can make; the others write the move and
  // the renames they can make, and list the tests that owe a hand edit
  const ok = made.proofs.ok && !pins.unparsed && (!M.strictPins || !byHand.length);
  const owed = [...new Set(byHand.map((p) => p.file))];
  const wrote = [];
  if ((o.write || o.out) && ok) {
    for (const [file, ps] of pinsByFile(pins.pins)) if (!owed.includes(file)) wrote.push(writeOut(o, file, SM.renamePins(readTree(o)(file), ps)));
    for (const m of made.moved) wrote.push(writeOut(o, m.rel, m.now));
  }
  if (o.json) {
    const { mv } = made;
    say(JSON.stringify({ mode: o.mode, args: o.args, ok, proofs: made.proofs, info: mv && { ...mv, code: undefined, edits: undefined, table: undefined }, pins: pins.pins.map(({ a, b, ...p }) => p), wrote }, null, 1));
  } else {
    M.show(made);
    M.showProofs(made.proofs);
    say(`  tests that pin a line the move rewrites: ${pins.pins.length} (of ${pins.readers} that read the moved files)${pins.pins.length ? ': ' + pins.pins.map((p) => `${p.file}:${p.line}${p.suggestion === null ? ' (no rename the tool can make: ' + p.why + ')' : ''}`).join(', ') : ''}`);
    if (owed.length && !M.strictPins) say(`  a hand edit owed (the tool cannot rename what they pin; the unit suite judges them): ${owed.join(', ')}`);
    for (const f of wrote) say(`  wrote ${f}${o.out ? ' under ' + o.out : ''}`);
    if ((o.write || o.out) && !wrote.length) say('  wrote nothing: a proof failed, or a pin has no rename the tool can make');
    say(`${o.mode}: ${ok ? 'ok' : 'FAILED'}`);
  }
  return ok ? 0 : 1;
}

async function modePins(o) {
  // (each mode's own --check holds the tests that pin a line it rewrites; pins only lists them)
  if (o.check) usage('pins has no --check: `<mode> --check --base <commit>` holds the pinned tests of that mode');
  const which = o.args[0] || 'store';
  const M = MODES[which];
  if (!M) usage(`pins: no mode ${which} (${Object.keys(MODES).join(', ')})`);
  const made = await M.make(readTree(o), { ...o, witness: false, files: srcFilesIn(o.root) }, o.args.slice(1));
  const r = SM.findPins(pinTargets(made), { files: pinFilesIn(o.root), read: readTree(o) });
  const wrote = [];
  if (o.write || o.out) for (const [file, ps] of pinsByFile(r.pins)) if (!ps.some((p) => p.suggestion === null)) wrote.push(writeOut(o, file, SM.renamePins(readTree(o)(file), ps)));
  if (o.json) say(JSON.stringify({ mode: 'pins', of: which, readers: r.readers, unparsed: r.unparsed, pins: r.pins.map(({ a, b, ...p }) => p), wrote }, null, 1));
  else {
    say(`pins of ${[which, ...o.args.slice(1)].join(' ')}: ${r.readers} tests and browser checks read the moved files as text${r.unparsed ? ` (${r.unparsed} do not parse)` : ''}; ${r.pins.length} pins held on the old text and not on the moved one`);
    for (const p of r.pins) {
      say(`  ${p.file}:${p.line} (${p.kind}) ${p.raw.length > 160 ? p.raw.slice(0, 157) + '...' : p.raw}`);
      say(`      → ${p.suggestion !== null ? p.suggestion : 'no rename the tool can make: ' + p.why}`);
    }
    for (const f of wrote) say(`  wrote ${f}${o.out ? ' under ' + o.out : ''}`);
  }
  return r.unparsed || r.pins.some((p) => p.suggestion === null) ? 1 : 0;
}

async function modeTable(o) {
  const P = SM.readPage(readTree(o)(PAGE));
  const t = SM.tableAgainst(P);
  if (t.notLet.length) { process.stderr.write(`table: not a top-level let of page.js: ${t.notLet.join(', ')}\n${SM.tableRemedy(P, { ...t, unnamed: [] }).join('\n')}\n`); return 1; }
  const rows = SM.tableRows(P);
  if (o.check) {
    // F's proof of its src/page-state.js: every row as the table says (its record; a literal's value, or undefined for
    // a computed initializer), and the records createPageState() makes hold them (the second review's must M-b)
    const mod = await SM.pageStateModule(o.root);
    if (!mod) { process.stderr.write('table --check: the tree has no src/page-state.js to hold\n'); return 2; }
    const r = SM.rowsAgainstPageState(rows, mod);
    if (o.json) say(JSON.stringify({ mode: 'table', check: true, ok: !r.differ.length, ...r }, null, 1));
    else { showRows('table --check: src/page-state.js holds the table of page.js\'s lets', r); say(`table --check: ${r.differ.length ? 'FAILED' : 'ok'}`); }
    return r.differ.length ? 1 : 0;
  }
  if (o.json) say(JSON.stringify({ rows, parts: SM.PARTS, partsNotLet: t.partsNotLet, unnamed: t.unnamed, unreached: t.unreached }, null, 1));
  else {
    for (const r of rows) say(`  ${r.name}: { rec: '${r.rec}', from: '${r.from}', init: ${r.init === null ? 'undefined' : r.init} },${r.computed !== null ? `   // computed: ${r.computed}` : ''}`);
    say(`// the ${SM.PARTS.length} parts, made objects handed by name, never fields: ${SM.PARTS.join(', ')}${t.partsNotLet.length ? ` (no let here: ${t.partsNotLet.join(', ')})` : ''}`);
    if (t.unnamed.length) say(`// the bags reach lets the table does not name: ${t.unnamed.join(', ')}\n//   ${SM.tableRemedy(P, { ...t, notLet: [] }).join('\n//   ')}`);
    if (t.unreached.length) say(`// fields no bag reaches now: ${t.unreached.join(', ')}`);
  }
  return t.unnamed.length ? 1 : 0;
}

async function main() {
  const o = parseArgs(process.argv.slice(2));
  if (SM.PARSER_MISSING) { process.stderr.write(`state-move: ${SM.PARSER_MISSING}\n`); return 2; }
  if (o.mode === 'table') return modeTable(o);
  if (o.mode === 'pins') return modePins(o);
  const M = MODES[o.mode];
  if (!M) usage(`unknown mode ${o.mode}`);
  return runMode(o, M);
}
main().then((code) => process.exit(code), (e) => { process.stderr.write(`state-move: ${e && e.stack || e}\n`); process.exit(1); });

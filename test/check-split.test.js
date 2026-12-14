// check-split.test.js — tools/check-split.mjs, the split of the browser checks as a program (the tests' spec, lane
// split), and the form of the split it leaves. On a small tree of the form of tools/check.mjs: the whole split lists the
// same sections and prints the same lines when its sections run; it is the same made stage by stage or at once, and
// each stage holds to the file it was made from (--verify); made again it changes nothing; a section the map does not
// know stops it until --place gives its home; what it cannot move stops it. --verify passes the split, from the old file
// or from a commit's, and fails each spoiling of it, by file and line: a statement dropped, a byte of a comment, two
// statements of a file swapped, a section's own helper dropped with its names kept, a file of sections out of the
// registry's order, a name the options give set only once the sections have loaded, a statement doubled, a byte of a
// marker, emit() not counting its n/a lines, the registry's loop above its list, a change inside a statement known by
// its place alone, two such neighbours changed, a setter imported under another setter's name, the registry's list
// under another list's name or from another file, a helper nothing loads, the registry imported by a file (the entry,
// the harness, a helper, a file of sections) or loaded in the entry's head, a setter whose parameter has the name it
// sets. Then, on this tree and on the fixture, the form every commit of the split keeps: each file of tools/check/
// imports every shared name it uses, and writes none it imports.
import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { tokensOf, statementsOf, CHECK_DIR, MAP_FILE, SECTIONS_END } from '../tools/lib/test-graph.mjs';
import { freeNamesOf, freeUsesOf, writesAt, slugOf, verifySplit, ENTRY, HARNESS, REGISTRY, HELPERS } from '../tools/check-split.mjs';

// The fixture's files go by the program's own names for them (ENTRY, HARNESS ...), put together from CHECK_DIR, and the
// repository's root by no string: the selector's graph (tools/lib/test-graph.mjs) reads a string of this file that
// names a file of the tree as one this test runs or reads (two strings side by side as one: 'tools', 'check.mjs'), and a
// folder (tools, the top) as one it lists, every name with an ending in it too. This test runs and reads only its own
// copies, in a temporary folder; the tree's tools/check/ it reads for the form alone. (The text review's N2: it was
// chosen for every change a section reaches.)
const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const TOOLS = path.posix.dirname(ENTRY), PROGRAM = 'tools/check-split.mjs', LIBRARY = 'tools/lib/test-graph.mjs';
const idOf = (name) => `sec:${crypto.createHash('sha256').update(name).digest('hex').slice(0, 12)}`;

// a tools/check.mjs of the form the program splits: its usage, imports, options, a page module imported by a path made
// from `here` and a helper made from it, the harness's names (one set from the options), the two markers, sections of
// two areas between them (one counts its own n/a, one finds page modules by a path from tools/ and by its own address,
// a helper two areas share, one only its section uses, a loop), and a runner that sets the harness's names and runs
// every section in node, printing what each said
const NAMES = {
  twice: 'one: twice, a helper made from a page module',
  na: 'one: counts its own n/a',
  mine: 'two: a helper of its own, and a page module by a path from tools/',
  own: 'two: a page module by its own address',
};
const CHECK = `#!/usr/bin/env node
// check.mjs — a fixture of the form of tools/check.mjs.
//   node tools/check.mjs --serve-dir <dir>   (the words the ratchet looks for: --serve-dir, --filter-exact)
//   node tools/check.mjs --list-json         the sections
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { idOf } from './lib/ids.mjs';

if (process.env.NODE_TEST_CONTEXT) process.exit(0);
const here = path.dirname(fileURLToPath(import.meta.url)), repoRoot = path.join(here, '..');
const args = process.argv.slice(2), opt = {};
let listJson = false;
for (let i = 0; i < args.length; i++) {
  const a = args[i];
  if (a === '--list-json') listJson = true;
  else if (a.startsWith('--')) opt[a.slice(2)] = args[++i];
}

const TURNS = await import(path.join(here, '..', 'src', 'fixture-turn.js'));
/** made from a page module */
const twice = (x) => TURNS.turn(x) * 2;

let base = opt['server-url'] || opt.url || '';

const SECTIONS = [];
const section = (name, fn, weight = 10) => SECTIONS.push({ id: idOf(name), name, fn, weight });
let browser = null;
let failed = 0, count = 0, unjudged = 0;
let currentSection = null;
const said = [];
const emit = (line) => {
  if (typeof line === 'string' && line.startsWith('n/a  ')) {
    said.push('(an n/a)');
  }
  said.push(line);
};
const ok = (cond, what, more = '') => { count++; if (!cond) failed++; emit(\`\${cond ? 'ok  ' : 'FAIL'} \${what}\${more ? '  ' + more : ''}\`); };

// ---- Registered test sections ----

// ---- a helper of the head
section(${JSON.stringify(NAMES.twice)}, async () => {
  ok(twice(2) === 8, 'twice', \`(\${twice(2)})\`);
}, 14);

/** two areas use it */
const shared = (x) => x + 1;

section(${JSON.stringify(NAMES.na)}, async () => {
  if (shared(1) === 2) { unjudged++; emit('n/a  not judged here'); }
  ok(true, 'and judged there');
});

// (its own helper, which no other section uses)
const mine = () => 'mine';
section(${JSON.stringify(NAMES.mine)}, async () => {
  const { v } = await import('../src/v.js');
  ok(mine() === 'mine' && v === 5 && shared(2) === 3, 'mine, and the page module', \`(\${v})\`);
});
section(${JSON.stringify(NAMES.own)}, async () => {
  const src = (f) => import(new URL(\`../src/\${f}\`, import.meta.url).href);
  const { v } = await src('v.js');
  ok(v === 5, 'by its own address');
});
for (const k of ['a', 'b']) section(\`two: a loop, \${k}\`, async () => ok(base === '' && browser === 'the browser', \`loop \${k}\`, \`(\${base}, \${browser})\`));

// ---- coordinator / worker pool runner
if (listJson) { console.log(JSON.stringify(SECTIONS.map(({ id, name, weight }) => ({ id, name, weight })))); process.exit(0); }
browser = 'the browser';
for (const s of SECTIONS) {
  currentSection = s.name;
  failed = 0; count = 0; unjudged = 0;
  await s.fn();
  said.push(\`# \${s.name}: \${count} checks, \${failed} failed, \${unjudged} n/a\`);
}
currentSection = null;
console.log(said.join('\\n'));
`;
const LISTED = [NAMES.twice, NAMES.na, NAMES.mine, NAMES.own, 'two: a loop, a', 'two: a loop, b'];
const MAP = {
  about: 'a fixture', areas: ['one', 'two'], spine: [], src: { 'src/fixture-turn.js': 'one', 'src/v.js': 'two' }, noPage: [],
  sections: Object.fromEntries(LISTED.map((n) => [idOf(n), [n.startsWith('one') ? 'one' : 'two']])),
  retired: {}, smoke: { sections: [], units: [] }, always: [],
};
const FIXTURE = {
  [ENTRY]: CHECK,
  'tools/lib/ids.mjs': "import crypto from 'node:crypto';\nexport const idOf = (n) => `sec:${crypto.createHash('sha256').update(n).digest('hex').slice(0, 12)}`;\n",
  [LIBRARY]: null,
  [PROGRAM]: null,
  [MAP_FILE]: `${JSON.stringify(MAP, null, 1)}\n`,
  'src/fixture-turn.js': 'export const turn = (x) => x * 2;\n',
  'src/v.js': 'export const v = 5;\n',
};

function fixture(t, more = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'orbiflow-check-split-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  for (const [rel, text] of Object.entries({ ...FIXTURE, ...more })) {
    fs.mkdirSync(path.dirname(path.join(dir, rel)), { recursive: true });
    if (text === null) fs.copyFileSync(path.join(ROOT, rel), path.join(dir, rel));
    else fs.writeFileSync(path.join(dir, rel), text);
  }
  return dir;
}
const env = () => { const e = { ...process.env }; delete e.NODE_TEST_CONTEXT; return e; };
const node = (dir, ...a) => spawnSync(process.execPath, a, { cwd: dir, encoding: 'utf8', env: env() });
const split = (dir, ...a) => node(dir, path.join(dir, PROGRAM), ...a);
/** Every file under tools/ but the program and its library, by its path: text. */
function snapshot(dir) {
  const out = {};
  const walk = (rel) => { for (const e of fs.readdirSync(path.join(dir, rel), { withFileTypes: true })) { const below = rel ? `${rel}/${e.name}` : e.name; if (e.isDirectory()) walk(below); else if (below.startsWith(`${TOOLS}/`) && below !== PROGRAM && below !== LIBRARY) out[below] = fs.readFileSync(path.join(dir, below), 'utf8'); } };
  walk('');
  return out;
}

// ------------------------------------------------------------------------------------------------ the form of a split
/**
 * What a split tree must keep, its faults in words ([] when none): each file of tools/check/ (and the entry) imports
 * every name it uses that the harness, a helper or the entry declares at its top, unless it declares it itself; and no
 * file assigns a name it imports (an imported name cannot be assigned: the entry goes through the harness's setters).
 */
function faultsOf(root) {
  const files = new Map();
  const walk = (rel) => { if (!fs.existsSync(path.join(root, rel))) return; for (const e of fs.readdirSync(path.join(root, rel), { withFileTypes: true })) { const below = `${rel}/${e.name}`; if (e.isDirectory()) walk(below); else if (below.endsWith('.mjs')) files.set(below, fs.readFileSync(path.join(root, below), 'utf8')); } };
  walk(CHECK_DIR);
  if (!files.size) return [];
  files.set(ENTRY, fs.readFileSync(path.join(root, ENTRY), 'utf8'));
  const read = new Map([...files].map(([f, text]) => { const toks = tokensOf(text); return [f, { toks, sts: statementsOf(text, toks) }]; }));
  const shared = new Set();
  for (const { toks, sts } of read.values()) for (const st of sts) if (!(toks[st.a].t === 'id' && toks[st.a].v === 'import')) for (const n of st.names) shared.add(n);
  const faults = [];
  for (const [f, { toks, sts }] of read) {
    const imported = new Set(), declared = new Set();
    for (const st of sts) {
      if (toks[st.a].t === 'id' && toks[st.a].v === 'import' && !(toks[st.a + 1] && toks[st.a + 1].v === '(')) for (const n of st.names) imported.add(n);
      else for (const n of st.names) declared.add(n);
    }
    for (const st of sts) {
      if (toks[st.a].t === 'id' && toks[st.a].v === 'import' && !(toks[st.a + 1] && toks[st.a + 1].v === '(')) continue;
      for (const { k, name } of freeUsesOf(toks, st.a, st.b)) {
        if (declared.has(name)) continue;
        if (imported.has(name)) { if (writesAt(toks, k)) faults.push(`${f}:${toks[k].line}: writes ${name}, which it imports`); continue; }
        if (shared.has(name)) faults.push(`${f}:${toks[k].line}: uses ${name} and does not import it`);
      }
    }
  }
  return [...new Set(faults)];
}

// ------------------------------------------------------------------------------------------------ the program
test('the whole split of a small tree: the same sections, the same lines when they run, and every file where it belongs', (t) => {
  const dir = fixture(t);
  const before = node(dir, ENTRY), listBefore = node(dir, ENTRY, '--list-json');
  assert.equal(before.status, 0, before.stderr);
  assert.deepEqual(JSON.parse(listBefore.stdout).map((s) => s.name), LISTED);
  const r = split(dir, '--all');
  assert.equal(r.status, 0, `${r.stdout}\n${r.stderr}`);
  const after = node(dir, ENTRY);
  assert.equal(after.status, 0, after.stderr);
  assert.equal(node(dir, ENTRY, '--list-json').stdout, listBefore.stdout, 'the listing, byte for byte');
  assert.equal(after.stdout, before.stdout, 'what the sections print, and their counts, n/a counted by emit()');
  assert.match(before.stdout, /# one: counts its own n\/a: 1 checks, 0 failed, 1 n\/a/);
  const files = Object.keys(snapshot(dir)).sort();
  assert.deepEqual(files, [
    ENTRY, HARNESS, REGISTRY, 'tools/lib/ids.mjs', MAP_FILE,
    `${HELPERS}/shared.mjs`, `${HELPERS}/turns.mjs`, `${HELPERS}/twice.mjs`,
    `${CHECK_DIR}/one/${slugOf(NAMES.twice)}.mjs`, `${CHECK_DIR}/one/${slugOf(NAMES.na)}.mjs`,
    `${CHECK_DIR}/two/${slugOf(NAMES.mine)}.mjs`, `${CHECK_DIR}/two/${slugOf(NAMES.own)}.mjs`, `${CHECK_DIR}/two/${slugOf('two: a loop, ')}.mjs`,
  ].sort());
  const s = snapshot(dir);
  assert.match(s[`${CHECK_DIR}/two/${slugOf(NAMES.mine)}.mjs`], /^const mine = \(\) => 'mine';$/m, 'a helper only its section uses goes with it');
  assert.match(s[`${HELPERS}/shared.mjs`], /^export const shared = /m, 'one two areas use: a helper of its own');
  assert.match(s[HARNESS], /^export let base;$/m, 'a name the options give: bare in the harness');
  assert.match(s[ENTRY], /^setBase\(opt\['server-url'\] \|\| opt\.url \|\| ''\);$/m, '...and set by the entry where it stood');
  assert.match(s[ENTRY], /^setBrowser\('the browser'\);$/m, 'the runner sets through a setter');
  assert.ok(!s[HARNESS].split('\n').some((l) => !l.startsWith('//') && /\bsrc\b/.test(l)), 'no page module in the harness');
  assert.deepEqual(faultsOf(dir), []);
  assert.ok(s[ENTRY].includes('--serve-dir') && s[ENTRY].includes('--filter-exact'), 'the usage the ratchet reads');
});

test('made stage by stage or at once, the same bytes, each stage held to the old file; made again, nothing changes; --dry writes nothing', (t) => {
  const once = fixture(t), staged = fixture(t);
  assert.equal(split(once, '--all').status, 0);
  for (const a of [['--stage', 'inplace'], ['--stage', 'harness'], ['--area', 'two'], ['--area', 'one'], ['--stage', 'registry']]) {
    const r = split(staged, ...a);
    assert.equal(r.status, 0, `${a.join(' ')}: ${r.stderr}`);
    assert.match(r.stdout, /did:/, a.join(' '));
    assert.deepEqual(verifySplit(staged, CHECK).faults, [], `--verify after ${a.join(' ')}`);
  }
  assert.deepEqual(snapshot(staged), snapshot(once), 'two areas in the other order, the same tree');
  const again = split(once, '--all');
  assert.equal(again.status, 0, again.stderr);
  assert.equal(again.stdout.trim().split('\n').filter((l) => !/nothing to do$/.test(l)).length, 0, again.stdout);
  const dry = fixture(t), was = snapshot(dry);
  const d = split(dry, '--all', '--dry');
  assert.equal(d.status, 0, d.stderr);
  assert.match(d.stdout, /check-split inplace: would do:/);
  assert.deepEqual(snapshot(dry), was);
});

test('a section the map does not know stops it, named, until --place gives its home', (t) => {
  const dir = fixture(t, { [ENTRY]: CHECK.replace('// ---- coordinator / worker pool runner', "section('three: new on a paused branch', async () => ok(true, 'new'));\n\n// ---- coordinator / worker pool runner") });
  const stopped = split(dir, '--all');
  assert.equal(stopped.status, 1);
  assert.match(stopped.stderr, /the map does not know/);
  assert.ok(stopped.stderr.includes(idOf('three: new on a paused branch')), stopped.stderr);
  const was = snapshot(dir);
  assert.deepEqual(snapshot(dir), was, 'nothing written');
  const placed = split(dir, '--all', '--place', 'three: new=two');
  assert.equal(placed.status, 0, placed.stderr);
  assert.ok(fs.existsSync(path.join(dir, CHECK_DIR, 'two', `${slugOf('three: new on a paused branch')}.mjs`)));
  assert.equal(node(dir, ENTRY, '--list-json').status, 0);
});

test('what it cannot move stops it: a section that writes a name of the head, one that makes a path from its own address otherwise', (t) => {
  const writes = fixture(t, { [ENTRY]: CHECK.replace("ok(true, 'and judged there');", "count++; ok(true, 'and judged there');") });
  const r1 = split(writes, '--all');
  assert.equal(r1.status, 1);
  assert.match(r1.stderr, /writes unjudged other than|writes count/);
  const address = fixture(t, { [ENTRY]: CHECK.replace("const { v } = await import('../src/v.js');", "const { v } = { v: 5 }; fs.readFileSync(new URL('../src/v.js', import.meta.url));") });
  const r2 = split(address, '--all');
  assert.equal(r2.status, 1);
  assert.match(r2.stderr, /its own address/);
  assert.equal(split(writes, '--area', 'x').status, 2, 'an area the map does not have');
  assert.equal(split(writes, '--bogus').status, 2);
});

// ------------------------------------------------------------------------------------------------ --verify
/** The line a text's first `s` stands on. */
const lineOf = (text, s) => { const at = text.indexOf(s); assert.ok(at >= 0, `not found: ${s}`); return text.slice(0, at).split('\n').length; };

test('--verify: the split held to the file it was made from; each spoiling of it seen, by file and line', async (t) => {
  const dir = fixture(t);
  const env = { ...process.env, GIT_AUTHOR_NAME: 'T', GIT_AUTHOR_EMAIL: 't@example.invalid', GIT_COMMITTER_NAME: 'T', GIT_COMMITTER_EMAIL: 't@example.invalid' };
  const git = (...a) => { const r = spawnSync('git', ['-c', 'core.hooksPath=/dev/null', '-C', dir, ...a], { encoding: 'utf8', env }); assert.equal(r.status, 0, r.stderr); };
  git('init', '-q', '-b', 'main'); git('add', '-A'); git('commit', '-q', '-m', 'before the split');
  assert.equal(split(dir, '--all').status, 0);
  const OLD = 'the old file';
  /** The faults --verify finds in a copy of the split, made with edits (a file of the tree -> its text, '' for a new one -> the new text). */
  const spoiled = (edits) => {
    const copy = fs.mkdtempSync(path.join(os.tmpdir(), 'orbiflow-check-split-'));
    t.after(() => fs.rmSync(copy, { recursive: true, force: true }));
    fs.cpSync(dir, copy, { recursive: true });
    for (const [rel, edit] of Object.entries(edits)) { const p = path.join(copy, rel); const was = fs.existsSync(p) ? fs.readFileSync(p, 'utf8') : '', now = edit(was); assert.notEqual(now, was, `${rel}: the spoiling changed nothing`); fs.writeFileSync(p, now); }
    return verifySplit(copy, CHECK, OLD).faults;
  };
  /** The line of the import statement of a text that holds `name`. */
  const importLineOf = (text, name) => { const L = text.split('\n'); let i = L.findIndex((l) => l.includes(name)); assert.ok(i >= 0, `not found: ${name}`); while (i > 0 && !L[i].startsWith('import')) i--; return i + 1; };
  const swap = (text, a, b) => { const lines = text.split('\n'), i = lines.findIndex((l) => l.startsWith(a)); assert.ok(lines[i + 1].startsWith(b), `${a} then ${b}`); [lines[i], lines[i + 1]] = [lines[i + 1], lines[i]]; return lines.join('\n'); };
  // the oracle's form of the registry: its list alone, the entry importing the list (by `names`) and looping over it
  // between its markers in place of its await of the registry
  const reg = `./${path.posix.relative(TOOLS, REGISTRY)}`, files = `./${path.posix.relative(TOOLS, CHECK_DIR)}`;
  const loop = 'for (const f of FILES) await import(new URL(`' + files + '/${f}`, import.meta.url).href);';
  const entryLoop = (names, list = (s) => s) => ({
    [REGISTRY]: (s) => list(s.replace(/^for \(const f of FILES\) .*\n/m, '')),
    [ENTRY]: (s) => s.replace(`await import('${reg}');`, loop).replace("import { fileURLToPath } from 'node:url';\n", `import { fileURLToPath } from 'node:url';\nimport { ${names} } from '${reg}';\n`),
  });

  await t.test('a clean split passes: the old file read from a file or from a commit; each kind of rewrite listed', () => {
    assert.deepEqual(verifySplit(dir, CHECK, OLD).faults, []);
    const byCommit = split(dir, '--verify', `HEAD:${ENTRY}`);
    assert.equal(byCommit.status, 0, `${byCommit.stdout}\n${byCommit.stderr}`);
    assert.match(byCommit.stdout, /found whole and once: 28 of 28 statements/);
    for (const kind of [/step \(1\): unjudged\+\+ out of a section/, /step \(1\): emit\(\) counts the n\/a lines it prints/, /step \(1\): a path of src\/ mended for the file's place/,
      /export \(the harness\)/, /a setter of the harness/, /a setter in place of an assignment of the entry/, /here worked out again/, /a name the options give/,
      /the registry: its list of files/, /the loop that loads the registry's files/, /the entry awaits the registry/, /an import added \(a file of sections\)/]) assert.match(byCommit.stdout, kind);
    const before = path.join(os.tmpdir(), `orbiflow-check-split-${process.pid}-before.mjs`);
    fs.writeFileSync(before, CHECK);
    t.after(() => fs.rmSync(before, { force: true }));
    assert.equal(split(dir, '--verify', before).status, 0);
  });
  await t.test('a statement dropped', () => {
    assert.deepEqual(spoiled({ [ENTRY]: (s) => s.replace('if (process.env.NODE_TEST_CONTEXT) process.exit(0);\n', '') }),
      [{ where: `${OLD}:${lineOf(CHECK, 'if (process.env.NODE_TEST_CONTEXT)')}`, what: 'missing: if (process.env.NODE_TEST_CONTEXT) process.exit(0);' }]);
  });
  await t.test('one byte of a comment changed', () => {
    const faults = spoiled({ [`${HELPERS}/shared.mjs`]: (s) => s.replace('/** two areas use it */', '/** two areas use iT */') });
    assert.equal(faults.length, 1, JSON.stringify(faults));
    assert.equal(faults[0].where, `${HELPERS}/shared.mjs:3`);
    assert.equal(faults[0].what, `the comments above the old file's line ${lineOf(CHECK, 'const shared = ')} are not its own: its line 1, column 20: was "/** two areas use it */", is "/** two areas use iT */"`);
  });
  await t.test('two statements of one file swapped', () => {
    const at = (s) => lineOf(fs.readFileSync(path.join(dir, HARNESS), 'utf8'), s);
    assert.deepEqual(spoiled({ [HARNESS]: (s) => swap(s, 'export let browser = null;', 'export let failed = 0') }),
      [{ where: `${HARNESS}:${at('export let failed = 0')}`, what: `the old file's line ${lineOf(CHECK, 'let browser = null;')} stands after its line ${lineOf(CHECK, 'let failed = 0')} (${HARNESS}:${at('export let browser = null;')}): what a file does as it loads, it does in the old file's order` }]);
  });
  await t.test("a section's own helper dropped, its names kept (so no import is asked)", () => {
    const file = `${CHECK_DIR}/two/${slugOf(NAMES.mine)}.mjs`;
    const faults = spoiled({ [file]: (s) => s.replace("// (its own helper, which no other section uses)\nconst mine = () => 'mine';\n", '') });
    const after = fs.readFileSync(path.join(dir, file), 'utf8').replace("// (its own helper, which no other section uses)\nconst mine = () => 'mine';\n", '');
    assert.deepEqual(faults, [
      { where: `${OLD}:${lineOf(CHECK, "const mine = () => 'mine';")}`, what: "missing: const mine = () => 'mine';" },
      { where: `${file}:${lineOf(after, 'ok(mine()')}`, what: 'uses mine, which it neither declares nor imports (a ReferenceError when the line runs)' },
    ]);
  });
  await t.test("a file of sections out of the registry's order", () => {
    const [first, second] = [NAMES.twice, NAMES.na].map((n) => `${CHECK_DIR}/one/${slugOf(n)}.mjs`);
    const faults = spoiled({ [REGISTRY]: (s) => swap(s, `  '${first.slice(CHECK_DIR.length + 1)}',`, `  '${second.slice(CHECK_DIR.length + 1)}',`) });
    const at = (f) => lineOf(fs.readFileSync(path.join(dir, f), 'utf8'), 'section(');
    assert.deepEqual(faults, [{ where: `${first}:${at(first)}`, what: `registers the sections of the old file's line ${lineOf(CHECK, `section(${JSON.stringify(NAMES.twice)}`)} after those of its line ${lineOf(CHECK, `section(${JSON.stringify(NAMES.na)}`)} (${second}:${at(second)}): a section's place in the list is the number a worker runs it by` }]);
  });
  await t.test('a name the options give, set by the entry only once the sections have loaded (the review of --verify, M1)', () => {
    const set = "setBase(opt['server-url'] || opt.url || '');\n", load = `await import('./${path.posix.relative(TOOLS, REGISTRY)}');\n`;
    const move = (s) => s.replace(`${set}\n`, '').replace(load, `${load}${set}`);
    const after = move(fs.readFileSync(path.join(dir, ENTRY), 'utf8'));
    assert.deepEqual(spoiled({ [ENTRY]: move }), [{ where: `${ENTRY}:${lineOf(after, 'setBase(')}`, what: `the old file's line ${lineOf(CHECK, 'let base = ')} stood before the first marker, and the entry sets it between the markers here` }]);
  });
  await t.test('a statement doubled: a helper copied into a file of sections in place of its import', () => {
    const file = `${CHECK_DIR}/two/${slugOf(NAMES.mine)}.mjs`, helper = `${HELPERS}/shared.mjs`;
    const copy = (s) => s.replace(/^import \{ shared \} from .*\n/m, '/** two areas use it */\nconst shared = (x) => x + 1;\n');
    const after = copy(fs.readFileSync(path.join(dir, file), 'utf8'));
    assert.deepEqual(spoiled({ [file]: copy }), [{ where: `${file}:${lineOf(after, 'const shared = ')}`, what: `doubled: the old file's line ${lineOf(CHECK, 'const shared = ')} stands here and at ${helper}:${lineOf(fs.readFileSync(path.join(dir, helper), 'utf8'), 'export const shared = ')} (a name declared twice is two bindings: what one keeps, the other does not see)` }]);
  });
  await t.test("one byte of the entry's second marker changed", () => {
    const mark = (s) => s.replace(`${SECTIONS_END}\n`, `${SECTIONS_END}!\n`);
    const after = mark(fs.readFileSync(path.join(dir, ENTRY), 'utf8'));
    assert.deepEqual(spoiled({ [ENTRY]: mark }), [{ where: `${ENTRY}:${lineOf(after, SECTIONS_END)}`, what: `the lines between its statements are not the old file's (its markers, and what stands above each): its line 2, column ${SECTIONS_END.length + 1}: was ${JSON.stringify(SECTIONS_END)}, is ${JSON.stringify(`${SECTIONS_END}!`)}` }]);
  });
  await t.test('emit() no longer counting the n/a lines it prints, while the sections no longer count theirs', () => {
    const at = lineOf(fs.readFileSync(path.join(dir, HARNESS), 'utf8'), 'export const emit = ');
    assert.deepEqual(spoiled({ [HARNESS]: (s) => s.replace("    unjudged++;\n    said.push('(an n/a)');", "    said.push('(an n/a)');") }),
      [{ where: `${HARNESS}:${at}`, what: `emit() does not count the n/a lines it prints, and the sections no longer count theirs (the old file's lines ${lineOf(CHECK, "unjudged++; emit('n/a")})` }]);
  });
  await t.test("the registry's loop above its list", () => {
    const up = (s) => { const L = s.split('\n'), [loop] = L.splice(L.findIndex((l) => l.startsWith('for (')), 1); L.splice(L.findIndex((l) => l.startsWith('export const FILES')), 0, loop); return L.join('\n'); };
    const after = up(fs.readFileSync(path.join(dir, REGISTRY), 'utf8'));
    assert.deepEqual(spoiled({ [REGISTRY]: up }), [{ where: `${REGISTRY}:${lineOf(after, 'for (')}`, what: `the loop stands above the list it goes over (${REGISTRY}:${lineOf(after, 'export const FILES')}): it reads FILES before its declaration, and the registry throws as it loads` }]);
  });
  await t.test('a change inside a statement known by its place alone (the runner\'s loop; the options\' loop, whose neighbours stand in two files): the line where it differs', () => {
    const entryText = fs.readFileSync(path.join(dir, ENTRY), 'utf8');
    for (const [was, is, old, words] of [
      ['  await s.fn();\n', '  await s.fn(1);\n', 'for (const s of SECTIONS)', 'its line 4, column 14: was "  await s.fn();", is "  await s.fn(1);"'],
      ["  if (a === '--list-json') listJson = true;\n", "  if (a === '--list') listJson = true;\n", 'for (let i = 0;', `its line 3, column 20: was "  if (a === '--list-json') listJson = true;", is "  if (a === '--list') listJson = true;"`],
    ]) {
      const change = (s) => s.replace(was, is);
      assert.deepEqual(spoiled({ [ENTRY]: change }), [{ where: `${ENTRY}:${lineOf(change(entryText), is.trim())}`, what: `differs from the old file's line ${lineOf(CHECK, old)} (the one statement of the split where it stood): ${words}` }]);
    }
  });
  await t.test("a setter imported under another setter's name: each, at the import's line (the second review of --verify, M1)", () => {
    const entryText = fs.readFileSync(path.join(dir, ENTRY), 'utf8');
    const why = `a setter goes by its own name, from ${HARNESS} (each call of it is read back as the assignment its name stands for)`;
    for (const [is, faults] of [
      [' setBrowser as setBase, setBase as setBrowser,', [`imports setBrowser as setBase from ${HARNESS}: ${why}`, `imports setBase as setBrowser from ${HARNESS}: ${why}`]],
      [' setCurrentSection as setBase, setBrowser,', [`imports setCurrentSection as setBase from ${HARNESS}: ${why}`]],
    ]) {
      const alias = (s) => s.replace(' setBase, setBrowser,', is);
      const where = `${ENTRY}:${importLineOf(alias(entryText), is.trim())}`;
      assert.deepEqual(spoiled({ [ENTRY]: alias }), faults.map((what) => ({ where, what })), is);
    }
  });
  await t.test("the registry's list imported under another list's name, where the entry holds the loop (as the oracle's trial does)", () => {
    const other = (s) => { const m = /^export const FILES = \[\n([^]*?)\n\];$/m.exec(s); return `${s}export const OTHER = [\n${m[1].split('\n').reverse().join('\n')}\n];\n`; };
    assert.deepEqual(spoiled(entryLoop('FILES')), [], 'the loop in the entry, over the list it imports: a clean split');
    const why = `the registry's list goes by its own name, from ${REGISTRY} (the loop that loads its files is known by the name of the list it goes over)`;
    const after = entryLoop('OTHER as FILES')[ENTRY](fs.readFileSync(path.join(dir, ENTRY), 'utf8'));
    assert.deepEqual(spoiled(entryLoop('OTHER as FILES', other)), [{ where: `${ENTRY}:${importLineOf(after, 'OTHER as FILES')}`, what: `imports OTHER as FILES from ${REGISTRY}: ${why}` }]);
    // by its own name, from a module the old file imports that has a list of that name too
    const ids = 'tools/lib/ids.mjs', fromIds = (s) => entryLoop('FILES')[ENTRY](s).replace(`import { FILES } from '${reg}';`, "import { FILES } from './lib/ids.mjs';");
    const elsewhere = { ...entryLoop('FILES'), [ENTRY]: fromIds, [ids]: (s) => `${s}export const FILES = ['two/x.mjs'];\n` };
    assert.deepEqual(spoiled(elsewhere), [{ where: `${ENTRY}:${importLineOf(fromIds(fs.readFileSync(path.join(dir, ENTRY), 'utf8')), "import { FILES } from './lib/ids.mjs'")}`, what: `imports FILES from ${ids}: ${why}` }]);
  });
  await t.test("a helper nothing loads: the entry's guard moved into a new helper no file imports (the second review, S1)", () => {
    const guard = 'if (process.env.NODE_TEST_CONTEXT) process.exit(0);\n';
    assert.deepEqual(spoiled({ [ENTRY]: (s) => s.replace(guard, ''), [`${HELPERS}/guard.mjs`]: () => guard }),
      [{ where: `${HELPERS}/guard.mjs:1`, what: `a helper nothing loads: no import from ${ENTRY} or from a file of sections reaches it, so its statements never run` }]);
  });
  await t.test('two neighbours known by their place alone, both changed: neither paired with a guess, each said missing and each new one said (the second review, N1)', () => {
    const change = (s) => s.replace('setCurrentSection(null);\n', 'setCurrentSection(0);\n').replace("console.log(said.join('\\n'));", "console.log(said.join('\\n\\n'));");
    const after = change(fs.readFileSync(path.join(dir, ENTRY), 'utf8'));
    assert.deepEqual(spoiled({ [ENTRY]: change }), [
      { where: `${OLD}:${lineOf(CHECK, 'currentSection = null;\nconsole.log(')}`, what: 'missing: currentSection = null;' },
      { where: `${OLD}:${lineOf(CHECK, 'console.log(said.join(')}`, what: "missing: console.log(said.join('\\n'));" },
      { where: `${ENTRY}:${lineOf(after, 'setCurrentSection(0);')}`, what: 'a statement the old file does not have: setCurrentSection(0);' },
      { where: `${ENTRY}:${lineOf(after, 'console.log(said.join(')}`, what: "a statement the old file does not have: console.log(said.join('\\n\\n'));" },
    ]);
  });
  await t.test("the registry loaded anywhere but where the entry awaits it: imported by the entry (bare, or its list), the harness, a helper, a file of sections, or loaded in the entry's head; each at its line (the third review, M1)", () => {
    const read = (rel) => (fs.existsSync(path.join(dir, rel)) ? fs.readFileSync(path.join(dir, rel), 'utf8') : '');
    const from = (rel) => { const r = path.posix.relative(path.posix.dirname(rel), REGISTRY); return r.startsWith('.') ? r : `./${r}`; };
    const looped = (rel, how) => `${how} ${REGISTRY}, the registry, whose loop loads every file of sections: ${how === 'imports' ? `an import is linked before ${rel} runs a line, so they would register then` : 'they would register at this line'}, out of their place (the registry is loaded where ${ENTRY} awaits it between its markers, and nowhere else)`;
    const listed = (how) => `${how} ${REGISTRY}, the registry, which holds its list alone: ${ENTRY}, whose loop goes over that list, has it by an import of the list, and nothing else loads it`;
    const harnessFrom = `} from './${path.posix.relative(TOOLS, HARNESS)}';\n`, set = "setBase(opt['server-url'] || opt.url || '');\n";
    const helper = `${HELPERS}/shared.mjs`, file = `${CHECK_DIR}/one/${slugOf(NAMES.na)}.mjs`, fresh = `${HELPERS}/load.mjs`;
    const top = (line) => (s) => `${line}\n${s}`, afterHarness = (line) => (s) => s.replace(harnessFrom, `${harnessFrom}${line}\n`);
    const headLoad = `const { FILES } = await import('${from(ENTRY)}');`;
    for (const [edits, rel, line, what] of [
      [{ [ENTRY]: afterHarness(`import '${from(ENTRY)}';`) }, ENTRY, `import '${from(ENTRY)}';`, looped(ENTRY, 'imports')],
      [{ [ENTRY]: afterHarness(`import { FILES } from '${from(ENTRY)}';`) }, ENTRY, `import { FILES } from '${from(ENTRY)}';`, looped(ENTRY, 'imports')],
      [{ [HARNESS]: top(`import '${from(HARNESS)}';`) }, HARNESS, `import '${from(HARNESS)}';`, looped(HARNESS, 'imports')],
      [{ [helper]: top(`import '${from(helper)}';`) }, helper, `import '${from(helper)}';`, looped(helper, 'imports')],
      [{ [ENTRY]: afterHarness(`import './${path.posix.relative(TOOLS, fresh)}';`), [fresh]: top(`import '${from(fresh)}';`) }, fresh, `import '${from(fresh)}';`, looped(fresh, 'imports')],
      [{ [file]: top(`import '${from(file)}';`) }, file, `import '${from(file)}';`, looped(file, 'imports')],
      [{ [ENTRY]: (s) => s.replace(set, `${set}${headLoad}\n`) }, ENTRY, headLoad, looped(ENTRY, 'loads')],
      // the oracle's form (the registry its list alone, the entry looping over the list it imports): a helper's import of
      // the list; the entry's loading of it in place of its import
      [{ ...entryLoop('FILES'), [helper]: top(`import { FILES } from '${from(helper)}';`) }, helper, `import { FILES } from '${from(helper)}';`, listed('imports')],
      [{ ...entryLoop('FILES'), [ENTRY]: (s) => entryLoop('FILES')[ENTRY](s).replace(`import { FILES } from '${reg}';\n`, '').replace(loop, `${headLoad}\n${loop}`) }, ENTRY, headLoad, listed('loads')],
    ]) {
      const after = edits[rel](read(rel));
      assert.deepEqual(spoiled(edits), [{ where: `${rel}:${lineOf(after, line)}`, what }], `${rel}: ${line}`);
    }
    assert.deepEqual(spoiled(entryLoop('FILES')), [], "the good forms: the entry's await of the registry that loops (the first subtest), the entry's import of the list it loops over");
  });
  await t.test('a setter whose parameter has the name it sets writes its parameter: no setter, said at its line, in the form of an arrow and of a function; a parameter of a name of its own makes one (the third review, M2)', () => {
    const harnessText = fs.readFileSync(path.join(dir, HARNESS), 'utf8'), entryText = fs.readFileSync(path.join(dir, ENTRY), 'utf8');
    const swapIn = (was, is) => ({ [HARNESS]: (s) => s.replace(was, is) });
    const SB = 'export const setBrowser = (v) => { browser = v; };', SA = 'export const setBase = (v) => { base = v; };', SC = 'export const setCurrentSection = (v) => { currentSection = v; };';
    for (const is of ['export const setBrowser = (value) => { browser = value; };', 'export const setBrowser = (setBrowser) => { browser = setBrowser; };']) assert.deepEqual(spoiled(swapIn(SB, is)), [], is);
    assert.deepEqual(spoiled(swapIn(SC, 'export function setCurrentSection(v) { currentSection = v; }')), [], 'a function of the same form');
    const no = (name, sets) => ({ where: `${HARNESS}:${lineOf(harnessText, `export const ${name} = `)}`, what: `${name} is no setter: the ${sets} it assigns is bound inside it (its parameter has that name), so a call of it writes its parameter and the harness's ${sets} never changes (a setter's parameter takes a name of its own); its calls are not read back as the entry's assignments` });
    // each call of it the entry makes is then said as it stands: none is read back as the assignment it stood for
    assert.deepEqual(spoiled(swapIn(SB, 'export const setBrowser = (browser) => { browser = browser; };')), [
      no('setBrowser', 'browser'),
      { where: `${ENTRY}:${lineOf(entryText, "setBrowser('the browser');")}`, what: `differs from the old file's line ${lineOf(CHECK, "browser = 'the browser';")} (the one statement of the split where it stood): its line 1, column 1: was "browser = 'the browser';", is "setBrowser('the browser');"` },
    ]);
    assert.deepEqual(spoiled(swapIn(SA, 'export const setBase = (base) => { base = base; };')), [
      no('setBase', 'base'),
      { where: `${HARNESS}:${lineOf(harnessText, 'export let base;')}`, what: `differs from the old file's line ${lineOf(CHECK, 'let base = ')}: its line 1, column 9: was "let base = opt['server-url'] || opt.url || '';", is "let base;"` },
      { where: `${ENTRY}:${lineOf(entryText, 'setBase(')}`, what: "a statement the old file does not have: setBase(opt['server-url'] || opt.url || '');" },
    ]);
    assert.deepEqual(spoiled(swapIn(SC, 'export function setCurrentSection(currentSection) { currentSection = currentSection; }')), [
      no('setCurrentSection', 'currentSection'),
      { where: `${OLD}:${lineOf(CHECK, 'for (const s of SECTIONS)')}`, what: 'missing: for (const s of SECTIONS) {' },
      { where: `${OLD}:${lineOf(CHECK, 'currentSection = null;\nconsole.log(')}`, what: 'missing: currentSection = null;' },
      { where: `${ENTRY}:${lineOf(entryText, 'for (const s of SECTIONS)')}`, what: 'a statement the old file does not have: for (const s of SECTIONS) {' },
      { where: `${ENTRY}:${lineOf(entryText, 'setCurrentSection(null);')}`, what: 'a statement the old file does not have: setCurrentSection(null);' },
    ]);
  });
  await t.test('a fault exits 1 and is named; a wrong call exits 2', () => {
    fs.writeFileSync(path.join(dir, ENTRY), fs.readFileSync(path.join(dir, ENTRY), 'utf8').replace('if (process.env.NODE_TEST_CONTEXT) process.exit(0);\n', ''));
    const r = split(dir, '--verify', `HEAD:${ENTRY}`);
    assert.equal(r.status, 1);
    assert.match(r.stdout, /FAULTS \(1\):\n {4}HEAD:tools\/check\.mjs:\d+ {2}missing: if \(process\.env\.NODE_TEST_CONTEXT\) process\.exit\(0\);\ncheck-split --verify: FAIL: 1 fault/);
    assert.equal(split(dir, '--verify').status, 2, 'no file named');
    assert.equal(split(dir, '--verify', `nosuch:${ENTRY}`).status, 2, 'a commit git does not know');
    assert.equal(split(dir, '--verify', `HEAD:${ENTRY}`, '--all').status, 2, 'two things asked');
  });
});

// ------------------------------------------------------------------------------------------------ the form, held
test('the form of a split: each file imports the shared names it uses and writes none it imports (here, and spoiled)', (t) => {
  assert.deepEqual(faultsOf(ROOT), [], 'this tree');
  const dir = fixture(t);
  assert.equal(split(dir, '--all').status, 0);
  assert.deepEqual(faultsOf(dir), []);
  const file = path.join(dir, CHECK_DIR, 'two', `${slugOf(NAMES.mine)}.mjs`), text = fs.readFileSync(file, 'utf8');
  // a helper's import lost
  fs.writeFileSync(file, text.replace(/^import \{ shared \} from '\.\.\/helpers\/shared\.mjs';\n/m, ''));
  assert.deepEqual(faultsOf(dir).map((f) => f.replace(/:\d+:/, ':')), [`${CHECK_DIR}/two/${slugOf(NAMES.mine)}.mjs: uses shared and does not import it`]);
  fs.writeFileSync(file, text);
  // a name of the harness written where it is imported (an `unjudged++` left in)
  const na = path.join(dir, CHECK_DIR, 'one', `${slugOf(NAMES.na)}.mjs`), naText = fs.readFileSync(na, 'utf8');
  fs.writeFileSync(na, naText.replace("emit('n/a  not judged here')", "unjudged++; emit('n/a  not judged here')").replace(/import \{ ([^}]*) \} from '\.\.\/harness\.mjs';/, (m, names) => `import { ${names}, unjudged } from '../harness.mjs';`));
  assert.deepEqual(faultsOf(dir).map((f) => f.replace(/:\d+:/, ':')), [`${CHECK_DIR}/one/${slugOf(NAMES.na)}.mjs: writes unjudged, which it imports`]);
});

// ------------------------------------------------------------------------------------------------ the reader
test('the free names of a statement: bound by declarations, parameters, loops and catches; not keys, members or labels', () => {
  const free = (src) => { const toks = tokensOf(src); return [...freeNamesOf(toks, 0, toks.length - 1)].sort(); };
  assert.deepEqual(free('const a = b + c;'), ['b', 'c']);
  assert.deepEqual(free('f(({ a, b: c = d, ...e }) => a + c + e + g);'), ['d', 'f', 'g']);
  assert.deepEqual(free('for (const x of xs) use(x); use(x);'), ['of', 'use', 'x', 'xs'], '(`of` is read as a name: no top level declares one)');
  assert.deepEqual(free('try { a(); } catch (e) { b(e); } c(e);'), ['a', 'b', 'c', 'e']);
  assert.deepEqual(free('const o = { key: v, short, [k]: 1, m(p) { return p + q; } };'), ['k', 'q', 'short', 'v']);
  assert.deepEqual(free('x.y.z; ({ ...spread }); outer: for (;;) break outer;'), ['spread', 'x']);
  assert.deepEqual(free('function f(a = b) { var c = a; return c + f; } g(f);'), ['b', 'g']);
  assert.deepEqual(free('const h = (p) => p\n  + p;'), ['p'], 'an arrow\'s body ends early, at a new line: its name after is free (more, never less)');
  assert.deepEqual(free('{ let leave = 1; use(leave); } leave(2);'), ['leave', 'use'], 'a name of a block is not the one outside it');
  assert.deepEqual(free('const of = 1; set(of, get); for (const x of xs) x; class C { static m() {} get g() { return 1; } }').filter((n) => !['C', 'm', 'g'].includes(n)), ['get', 'set', 'static', 'xs'], 'a contextual word can be a name (a helper called set or get): taken as one');
  const toks = tokensOf('a = 1; b++; c += 2; d == 3; e => e; --f;');
  assert.deepEqual(freeUsesOf(toks, 0, toks.length - 1).filter(({ k }) => writesAt(toks, k)).map((u) => u.name), ['a', 'b', 'c', 'f']);
});

test('the words of a file: what a section says after the note it answers', () => {
  assert.equal(slugOf('his note of Sat 12 Dec 2026, 17:31: dashed mirror and glide lines on the sphere are painted on S² and do not travel'), 'dashed-mirror-and-glide-lines-on-the-sphere-are-painted-on');
  assert.equal(slugOf('S² and ∞ and ∗ and ×'), 's2-and-infinity-and-star-and-x');
  assert.equal(slugOf('a desktop + dragging: the pattern slides, the surface turns'), 'a-desktop-dragging-the-pattern-slides-the-surface-turns');
  assert.equal(slugOf('dark'), 'dark');
  assert.equal(slugOf('the ⓘ\'s card'), 'the-infos-card');
  assert.ok(slugOf('his notes of Wed 9 Dec 2026, 15:05 and 16:35 ("pick a subgroup ... perfect"): at ∗238c every jet').startsWith('at-star-238c-every-jet'));
});

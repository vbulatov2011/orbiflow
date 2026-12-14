// check-split.test.js — tools/check-split.mjs, the split of the browser checks as a program (the tests' spec, lane
// split), and the form of the split it leaves. On a small tree of the form of tools/check.mjs: the whole split lists the
// same sections and prints the same lines when its sections run; it is the same made stage by stage or at once; made
// again it changes nothing; a section the map does not know stops it until --place gives its home; what it cannot move
// stops it. Then, on this tree and on the fixture, the form every commit of the split keeps: each file of tools/check/
// imports every shared name it uses, and writes none it imports.
import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { tokensOf, statementsOf, CHECK_DIR, MAP_FILE } from '../tools/lib/test-graph.mjs';
import { freeNamesOf, freeUsesOf, writesAt, slugOf, ENTRY, HARNESS, REGISTRY, HELPERS } from '../tools/check-split.mjs';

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

test('made stage by stage or at once, the same bytes; made again, nothing changes; --dry writes nothing', (t) => {
  const once = fixture(t), staged = fixture(t);
  assert.equal(split(once, '--all').status, 0);
  for (const a of [['--stage', 'inplace'], ['--stage', 'harness'], ['--area', 'two'], ['--area', 'one'], ['--stage', 'registry']]) {
    const r = split(staged, ...a);
    assert.equal(r.status, 0, `${a.join(' ')}: ${r.stderr}`);
    assert.match(r.stdout, /did:/, a.join(' '));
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

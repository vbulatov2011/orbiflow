// test-areas.test.js — the selector's graph (tools/lib/test-graph.mjs): which unit files a change reaches. On a small
// tree made here, one case of each edge (import, run, read, scan) and what must not count as one; then the edges of
// this tree that the selector exists for, such as test/ratchet.test.js, which starts tools/check.mjs, which imports
// src/turn.js (the harness reader's case, Sun 13 Dec 2026: a change to turn.js did not pick it).
//
// Then the map (tools/test-areas.json), held to the tree: each file the page is built from has one area; each id the
// map names is a registered section (node tools/check.mjs --list-json) or retired; each registered section has a
// home; smoke and always name what is there; and the kinds of change on fixed inputs.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { graphOf, unitsFor, whyReached, isUnitFile, tokensOf, treeOf, readMap, srcLinesOf, kindOf } from '../tools/lib/test-graph.mjs';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');

/** The sections tools/check.mjs registers, as --list-json gives them (it does nothing under node --test's own flag). */
function registered() {
  const env = { ...process.env };
  delete env.NODE_TEST_CONTEXT;
  const r = spawnSync(process.execPath, [path.join(ROOT, 'tools', 'check.mjs'), '--list-json'], { encoding: 'utf8', env, maxBuffer: 1 << 26 });
  assert.equal(r.status, 0, `node tools/check.mjs --list-json: ${r.stderr}`);
  return JSON.parse(r.stdout);
}

function treeWith(t, files) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'orbiflow-test-graph-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  for (const [rel, text] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(path.join(dir, rel)), { recursive: true });
    fs.writeFileSync(path.join(dir, rel), text);
  }
  return dir;
}

const HEAD = "import fs from 'node:fs';\nimport os from 'node:os';\nimport path from 'node:path';\nimport { spawnSync } from 'node:child_process';\nconst ROOT = path.join(path.dirname(new URL(import.meta.url).pathname), '..');\n";
const SMALL = {
  'src/a.js': "import { b } from './b.js';\nexport const a = b;\n",
  'src/b.js': 'export const b = 1;\n',
  'src/c.js': "import { d } from './d.js';\nexport const c = d;\n",
  'src/d.js': 'export const d = 2;\n',
  'src/e.js': "import { e2 } from './e2.js';\nexport const e = e2;\n",
  'src/e2.js': 'export const e2 = 3;\n',
  'src/f.js': 'export const f = 4;\n',
  'tools/t.mjs': "import path from 'node:path';\nimport { fileURLToPath } from 'node:url';\nconst here = path.dirname(fileURLToPath(import.meta.url));\nconst E = await import(path.join(here, '..', 'src', 'e.js'));\nconsole.log(E.e);\n",
  // import: through every chain
  'test/imports.test.js': "import { a } from '../src/a.js';\n",
  // read: the file is reached, what it imports is not
  'test/reads.test.js': `${HEAD}const text = fs.readFileSync(path.join(ROOT, 'src', 'c.js'), 'utf8');\n`,
  // run: a tool a test starts, and what the tool imports, even by a path put together in the call
  'test/runs.test.js': `${HEAD}spawnSync(process.execPath, [path.join(ROOT, 'tools', 't.mjs')]);\n`,
  // a test that starts its tool through a helper of another file
  'test/names-a-tool.test.js': `${HEAD}import { start } from './_start.js';\nstart(path.join(ROOT, 'tools', 't.mjs'));\n`,
  'test/_start.js': "import { spawnSync } from 'node:child_process';\nexport const start = (f) => spawnSync(process.execPath, [f]);\n",
  // scan: a listing of src/, by a name set to the folder
  'test/scans.test.js': `${HEAD}const SRC = new URL('../src/', import.meta.url);\nfor (const f of fs.readdirSync(SRC)) fs.readFileSync(new URL(f, SRC));\n`,
  // no scan of the tree: a listing of a temporary folder; and a listing of a folder handed to a function by its default
  'test/temp.test.js': `${HEAD}const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'x-'));\nfs.readdirSync(tmp);\nimport '../src/f.js';\n`,
  'test/default.test.js': `${HEAD}export function cards(dir = path.join(ROOT, 'cards')) { return fs.readdirSync(dir); }\n`,
  'cards/one.json': '{}\n',
  // a module taken away still reaches the unit files that import it
  'test/gone.test.js': "import '../src/gone.js';\n",
  // a comment and a string are no import
  'test/words.test.js': "// import { e } from '../src/e.js';\nconst said = \"import { e } from '../src/e.js'\";\n/* import '../src/e.js' */\nexport { said };\n",
};

test('each kind of edge reaches what it should, and nothing else, on a small tree', (t) => {
  const dir = treeWith(t, SMALL);
  const g = graphOf(dir);
  const reached = (file) => [...unitsFor(g, [file]).keys()].sort();
  assert.deepEqual(reached('src/a.js'), ['test/imports.test.js', 'test/scans.test.js']);
  assert.deepEqual(reached('src/b.js'), ['test/imports.test.js', 'test/scans.test.js'], 'an import is followed through every chain');
  assert.deepEqual(reached('src/c.js'), ['test/reads.test.js', 'test/scans.test.js']);
  assert.deepEqual(reached('src/d.js'), ['test/scans.test.js'], 'a file read as text is not followed');
  assert.deepEqual(reached('src/e.js'), ['test/names-a-tool.test.js', 'test/runs.test.js', 'test/scans.test.js']);
  assert.deepEqual(reached('src/e2.js'), ['test/names-a-tool.test.js', 'test/runs.test.js', 'test/scans.test.js'], "what a started tool imports is followed");
  assert.deepEqual(reached('tools/t.mjs'), ['test/names-a-tool.test.js', 'test/runs.test.js']);
  assert.deepEqual(reached('src/new.js'), ['test/scans.test.js'], 'a file the tree does not have yet is in the folder a test lists');
  assert.deepEqual(reached('src/gone.js'), ['test/gone.test.js', 'test/scans.test.js']);
  assert.deepEqual(reached('src/f.js'), ['test/scans.test.js', 'test/temp.test.js'], 'a temporary folder listed is no folder of the tree');
  assert.deepEqual(reached('cards/two.json'), ['test/default.test.js'], "a parameter's default names the folder listed");
  assert.deepEqual(reached('test/_start.js'), ['test/_start.js', 'test/names-a-tool.test.js'], 'a helper under test/ is run by node --test too');
  assert.deepEqual(reached('README.md'), []);
  assert.equal(whyReached(g, 'test/runs.test.js', 'src/e2.js'), 'runs tools/t.mjs, which imports src/e.js, which imports src/e2.js');
  assert.equal(whyReached(g, 'test/reads.test.js', 'src/c.js'), 'reads src/c.js');
  assert.equal(whyReached(g, 'test/scans.test.js', 'src/new.js'), 'lists src/');
});

test('the tokens: strings, templates, comments and regular expressions are told apart', () => {
  const toks = tokensOf("const r = /'[/]/g; const s = '/*'; // 'x'\nconst t = `a${b + `c${d}`}e` / 2; /* ' */ f(\"g\\\"h\");");
  const of = (k) => toks.filter((x) => x.t === k).map((x) => (k === 'tpl' ? x.parts : x.v));
  assert.deepEqual(of('re'), ["/'[/]/g"]);
  assert.deepEqual(of('str'), ['/*', 'g"h']);
  assert.deepEqual(of('tpl'), [['a', 'e'], ['c', '']]);
  assert.deepEqual(of('id'), ['const', 'r', 'const', 's', 'const', 't', 'b', 'd', 'f']);
  assert.equal(toks.find((x) => x.v === 'f').line, 2);
});

test('a unit file is what node --test runs with no paths given: this tool and its library among them', () => {
  for (const f of ['test/a.test.js', 'test/support.js', 'test/_gl-mock.js', 'tools/jerk-daily/test/x.mjs', 'collector/test/w.js', 'tools/test-for.mjs', 'tools/lib/test-graph.mjs', 'x/y-test.cjs', 'x/y_test.mjs', 'x/test.js']) {
    assert.ok(isUnitFile(f), f);
  }
  for (const f of ['src/latest.js', 'tools/check.mjs', 'test/check-baseline.json', 'node_modules/p/test/a.test.js', '.claude/w/test/a.test.js', 'tools/contest.mjs']) {
    assert.ok(!isUnitFile(f), f);
  }
});

test('on this tree: a tool a test starts brings what it imports, and the folder scanners take every file of their folder', () => {
  const g = graphOf(ROOT);
  const why = (unit, file) => whyReached(g, unit, file);
  assert.match(why('test/ratchet.test.js', 'src/turn.js'), /^runs tools\/check\.mjs, which imports src\/turn\.js$/);
  assert.match(why('test/gate-verdicts.test.js', 'src/turn.js'), /runs tools\/ratchet\.mjs, which runs tools\/check\.mjs, which imports src\/turn\.js/);
  assert.match(why('test/by-case.test.js', 'src/a-file-not-there-yet.js'), /lists src\//);
  assert.match(why('test/stage-none.test.js', 'src/a-file-not-there-yet.js'), /lists src\//);
  assert.match(why('test/pacer-beats.test.js', 'src/vendor/motion/a-file-not-there-yet.js'), /lists src\//);
  assert.match(why('test/no-device-ids.test.js', 'cards/a-file-not-there-yet.json'), /lists the whole tree/);
  assert.match(why('test/fluid-sphere-gl.test.js', 'src/fluid-sphere-gl.js'), /^imports src\/fluid-sphere-gl\.js$/);
  assert.equal(why('test/fluid-sphere-gl.test.js', 'collector/src/worker.js'), '');
  // what the listing of a cache in the home folder lists is not the tree (tools/lib/playwright.mjs)
  assert.equal(why('test/test-browser.test.js', 'src/fluid-sphere-gl.js'), '');
});

test('the map: each file the page is built from has one area, and the map names no area it does not list', () => {
  const map = readMap(ROOT), { files } = treeOf(ROOT);
  const page = [...files].filter((f) => /^(src|cards|data)\//.test(f) && kindOf(map, f).kind !== 'noPage');
  assert.ok(page.length > 200, `${page.length} files of the page`);
  const wrong = page.map((f) => [f, srcLinesOf(map, f)]).filter(([, lines]) => lines.length !== 1).map(([f, lines]) => `${f}: ${lines.length ? lines.map((l) => l[0]).join(', ') : 'no line'}`);
  assert.deepEqual(wrong, [], 'a file the page is built from needs one line in the src of tools/test-areas.json');
  const named = new Set([...Object.values(map.src), ...Object.values(map.sections).flat()]);
  assert.deepEqual([...named].filter((a) => !map.areas.includes(a)), []);
});

test("the map: its ids are registered sections or retired ones, and every registered section has a home", () => {
  const map = readMap(ROOT), listed = registered(), ids = new Set(listed.map((s) => s.id));
  assert.ok(listed.length > 200, `${listed.length} sections`);
  const unknown = Object.keys(map.sections).filter((id) => !ids.has(id) && !(id in map.retired));
  assert.deepEqual(unknown, [], 'an id of the map that tools/check.mjs does not register is a mistake, or retired with its reason');
  assert.deepEqual(Object.keys(map.retired).filter((id) => ids.has(id)), [], 'a retired id is registered again');
  const homeless = listed.filter((s) => !(map.sections[s.id] && map.sections[s.id].length && map.areas.includes(map.sections[s.id][0])));
  assert.deepEqual(homeless.map((s) => `${s.id} ${s.name.slice(0, 80)}`), [], 'a new section needs a line in the sections of tools/test-areas.json');
  assert.deepEqual(map.smoke.sections.filter((id) => !ids.has(id)), [], 'smoke names a section that is not registered');
});

test('the map: smoke and always name unit files that are there', () => {
  const map = readMap(ROOT);
  for (const f of [...map.smoke.units, ...map.always]) assert.ok(isUnitFile(f) && fs.existsSync(path.join(ROOT, f)), f);
  assert.deepEqual(map.always, ['test/pacer-beats.test.js', 'test/stage-none.test.js', 'test/no-device-ids.test.js', 'tools/jerk-daily/test/no-private.test.mjs']);
});

test('the map: what a changed file is, on fixed inputs', () => {
  const map = readMap(ROOT);
  const cases = {
    'src/page.js': 'spine', 'src/vsync.js': 'spine', 'src/vendor/motion/motion-60hz.js': 'spine', 'src/page.template.html': 'spine',
    'tools/build.mjs': 'spine', 'tools/build-famous.mjs': 'spine', 'tools/lib/playwright.mjs': 'spine', 'package.json': 'spine',
    'tools/check/harness.mjs': 'spine',
    'src/fluid-sphere-gl.js': 'page fluid', 'src/skip-account.js': 'page meters', 'src/page-cards.js': 'page ui',
    'src/vendor/folding/groups.js': 'page unfold', 'cards/surfaces.json': 'page ui', 'data/famous-own.json': 'page ui',
    'test/drag.test.js': 'noPage', 'collector/src/worker.js': 'noPage', 'tools/perf/traces.mjs': 'noPage',
    'tools/jerk-daily/run.mjs': 'noPage', 'docs/index.html': 'noPage', 'AGENTS.md': 'noPage', 'cards/BRIEF.md': 'noPage',
    'tools/check.mjs': 'check', 'tools/check/fluid/jets.mjs': 'sections fluid',
    'tools/golden-frames.mjs': 'tool', 'tools/lib/ratchet.mjs': 'tool', 'tools/ratchet.mjs': 'tool',
    'src/a-module-the-map-does-not-name.js': 'unknown', 'LICENSE': 'unknown',
  };
  for (const [file, want] of Object.entries(cases)) {
    const k = kindOf(map, file);
    assert.equal([k.kind, k.area].filter(Boolean).join(' '), want, file);
  }
});

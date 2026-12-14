// meter-tape.test.js — the meters' tape (tools/meter-tape.mjs, tools/lib/meter-tape.mjs) held to what it is for: a tape
// that a replay gives back without a difference, where the meters are as they were; that names, at its first call, the
// place where meters that were spoiled part from it; that sees, replayed as WebKit through two trees, a spoiling of
// WebKit's own rule that the browser's replay cannot see; that is one file, byte for byte, however often it is
// recorded; and a --spoil that replays a spoiling against the tapes that run its code, names the code none runs, takes
// an earlier run's verdicts from their lines, and, where a process of its own ends early, gives no spoiling twice and
// does not go on for ever.
//
// Its host here is the page's own (src/page-fidelity.js, createPageFidelity) on stand-ins, driven by a script in Node
// (recordScripted): what a browser adds (golden frames' cells, the GL pipe, the hand's events) is the tool's to record,
// and its own runs say so (the lane's report). Three spoilings, one in each kind of meter: a share of a frame's time in
// src/vsync.js, a grade of the ghosting in src/fidelity.js, a rounding of the episode's numbers in src/skip-log-format.js.
// Each is set beside a recording of the spoiled tree itself: the replay must name the same first call as the two
// recordings part at.
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as T from '../tools/lib/meter-tape.mjs';
import { keep, back, text } from '../tools/lib/meter-tape-shims/meter-tape-kept.js';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const SRC = path.join(ROOT, 'src');

const made = [];
after(() => { for (const dir of made) fs.rmSync(dir, { recursive: true, force: true }); });

/** A copy of this tree's src/ in a folder of its own (removed when the tests end), with one text changed (or none). */
function copyOf(t, spoil = null) {
  const dir = T.tmpDir('test');
  made.push(dir);
  fs.cpSync(SRC, path.join(dir, 'src'), { recursive: true });
  if (spoil) {
    const file = path.join(dir, 'src', spoil.file), was = fs.readFileSync(file, 'utf8');
    assert.ok(was.includes(spoil.was), `${spoil.file} has "${spoil.was}" (the spoiling's text: mend the test if the file was changed)`);
    fs.writeFileSync(file, was.replace(spoil.was, spoil.is));
  }
  return dir;
}

/** The scripted host recorded in a shimmed copy: the tape, read back from its file. */
async function recorded(t, spoil = null) {
  const dir = copyOf(t, spoil);
  T.installShims(dir);
  const file = path.join(dir, 'scripted.tape.gz');
  T.writeTape(file, await T.recordScripted(dir));
  return { file, tape: T.readTape(file) };
}

let cleanOnce = null;
const clean = (t) => (cleanOnce ||= recorded(t));

test('a value is kept as the tape keeps it and made again: -0, NaN, typed arrays, maps, hidden functions, references', () => {
  const look = { ref: (v) => (v === REF ? 5 : undefined), fn: (v) => (typeof v === 'function' ? 3 : undefined), door: () => undefined };
  const REF = { el: true };
  const card = { gpuMs: 4.5, $: 'dollar' };
  Object.defineProperty(card, '_readSamplesSince', { value: () => [], enumerable: false });
  const v = { a: -0, b: NaN, c: Infinity, d: undefined, e: new Uint8ClampedArray([1, 2, 255]), f: new Float32Array([0.1, -2]), g: new Map([['x', 1]]), h: new Set([2]), r: REF, card, list: [1, 'two', null] };
  const k = keep(v, look);
  assert.equal(JSON.parse(JSON.stringify(k)).card.$h._readSamplesSince.$, 'f', 'a hidden function is kept, as a function of the inside');
  const REF2 = { the: 'ref' }, FN3 = () => [];
  const made = back(JSON.parse(JSON.stringify(k)), { ref: (i) => (i === 5 ? REF2 : null), fn: (i) => (i === 3 ? FN3 : null), door: () => null });
  assert.ok(Object.is(made.a, -0) && Number.isNaN(made.b) && made.c === Infinity && made.d === undefined && 'd' in made);
  assert.deepEqual([...made.e], [1, 2, 255]); assert.ok(made.e instanceof Uint8ClampedArray);
  assert.deepEqual([...made.f], [...new Float32Array([0.1, -2])]);
  assert.deepEqual([...made.g], [['x', 1]]); assert.deepEqual([...made.h], [2]);
  assert.equal(made.r, REF2); assert.equal(made.card.$, 'dollar'); assert.equal(made.card._readSamplesSince, FN3);
  assert.ok(!Object.keys(made.card).includes('_readSamplesSince'), 'and made again hidden');
  assert.equal(text(keep(made, { ref: (x) => (x === REF2 ? 5 : undefined), fn: (x) => (x === FN3 ? 3 : undefined), door: () => undefined })), text(k), 'kept again, the same');
});

test('a copy is shimmed: the doors renamed, their shims beside them, one line before the first of the logger\'s files and the meters\' own', (t) => {
  const dir = copyOf(t);
  const done = T.installShims(dir);
  assert.deepEqual(done.slice().sort(), ['fidelity-gl.js', 'fidelity.js', 'latency.js', 'skip-log.js', 'vsync.js']);
  const src = path.join(dir, 'src'), read = (f) => fs.readFileSync(path.join(src, f), 'utf8');
  for (const f of ['vsync', 'fidelity', 'latency', 'skip-log', 'fidelity-gl']) {
    assert.equal(read(`${f}.real.js`).split('\n').length, fs.readFileSync(path.join(SRC, `${f}.js`), 'utf8').split('\n').length, `${f}.real.js has as many lines as src/${f}.js`);
    assert.match(read(`${f}.js`), new RegExp(`from '\\./${f}\\.real\\.js'`));
  }
  for (const f of ['skip-log.real.js', 'skip-log-capture.js', 'skip-log-format.js']) assert.ok(read(f).startsWith(T.mathLine('./meter-tape-math.js') + T.envLine('./meter-tape-env.js')), `${f} begins with the Math's line and the env's`);
  assert.ok(done.inside.includes('ghost-model.js') && done.inside.includes('vsync.real.js'), 'the meters\' own files are found by their imports');
  for (const f of done.inside) {
    const theirs = fs.readFileSync(path.join(SRC, f.replace('.real.js', '.js')), 'utf8'), ours = read(f);
    assert.ok(ours.endsWith(theirs), `${f}: nothing of it but its first line's beginning is changed`);
    assert.equal(ours.split('\n').length, theirs.split('\n').length, `${f}: no line moves`);
  }
  assert.throws(() => T.installShims(dir), /shimmed once/);
});

test('a scripted host\'s tape holds the four doors\' calls, the logger\'s questions and timers, and its episodes whole', async (t) => {
  const { tape } = await clean(t);
  const n = T.countTape(tape);
  assert.ok(n.top > 3000 && n.byDoor.sync > 1000 && n.byDoor.fid > 1000 && n.byDoor.lat > 100 && n.byDoor.log > 200, `the tape holds the four doors' calls: ${JSON.stringify(n.byDoor)}`);
  const flushes = tape.top.filter((e) => e.w === 'log.flush');
  assert.equal(flushes.length, 2);
  assert.ok(flushes.every((e) => e.r && e.r.episodeId && Number.isFinite(e.r.skips) && e.r.device && Array.isArray(e.r.skipEvents)), 'two episodes, each whole on the tape');
  const all = [...T.entriesOf(tape.top)].map(([, e]) => e);
  assert.ok(all.some((e) => e.k === 'in' && e.f !== undefined && /setTimeout/.test(tape.foot.fnNames[e.f])), 'a timer of the logger fired, as an entry of its own');
  assert.ok(all.some((e) => e.k === 'out' && /getView/.test((tape.foot.names[e.i] || {}).as || '')), 'the logger asked the page what it shows');
  assert.equal(tape.foot.open, 0); assert.equal(tape.foot.orphans, 0);
});

test('a scripted host replays with no difference: every answer, question, callback, timer and episode', async (t) => {
  const { tape } = await clean(t);
  const r = await T.replay(tape, SRC);
  assert.equal(r.first, null, `the first difference: ${JSON.stringify(r.first)}`);
  assert.equal(r.done, r.top);
  assert.ok(r.compared > 4000, `${r.compared} answers and arguments compared`);
  assert.ok(r.end.skips > 0 && r.end.pops > 0 && r.end.ghostFrames > 0, `the replayed meters counted skips, pops and ghosts: ${JSON.stringify(r.end)}`);
});

test('two recordings of one build are one tape, byte for byte', async (t) => {
  const one = await clean(t), two = await recorded(t);
  assert.ok(fs.readFileSync(one.file).equals(fs.readFileSync(two.file)), 'the two files are one');
  assert.equal(T.compareTapes(one.tape, two.tape), null, 'and entry for entry');
});

test('a spoiling of the WebKit rule is not seen by the browser\'s replay, and is by a replay as WebKit through both trees', async (t) => {
  const { tape } = await clean(t);
  const spoil = { file: 'rhythm.js', was: 'const FOLLOW = 0.02;', is: 'const FOLLOW = 0.03;' };
  const src = path.join(copyOf(t, spoil), 'src');
  const strict = await T.replay(tape, src);
  assert.equal(strict.first, null, 'the stepped clock gives every beat on its refresh, as Chrome does: FOLLOW is not reached by its rule');
  const a = await T.replay(tape, SRC, { webkit: true }), again = await T.replay(tape, SRC, { webkit: true }), b = await T.replay(tape, src, { webkit: true });
  assert.ok(a.first === null && b.first === null && a.otherAnswers > 0, `as WebKit, answers that are not the browser's: ${a.otherAnswers}`);
  assert.equal(T.compareLogs(a.log, again.log), null, 'one tree twice as WebKit: one log');
  const d = T.compareLogs(a.log, b.log);
  assert.ok(d, 'the tree and the spoiled rule as WebKit: two logs');
  assert.match(d.was, /^≠ sync\./, `the first line that parts is an answer of the sync monitor: ${d.was}`);
});

const SPOILINGS = [
  { name: 'a late handover\'s share of a frame (src/vsync.js, LATE_SHARE 0.32 into 0.6)', file: 'vsync.js', was: 'const LATE_SHARE = 0.32;', is: 'const LATE_SHARE = 0.6;' },
  { name: 'the ghosting\'s mild grade (src/fidelity.js, 0.15 into 0.25)', file: 'fidelity.js', was: "score >= 0.15 ? 'mild' : 'none'", is: "score >= 0.25 ? 'mild' : 'none'" },
  { name: 'the episode\'s rounding to a tenth (src/skip-log-format.js, round1 to hundredths)', file: 'skip-log-format.js', was: 'export const round1 = (v) => (Number.isFinite(v) ? +v.toFixed(1) : 0);', is: 'export const round1 = (v) => (Number.isFinite(v) ? +v.toFixed(2) : 0);' },
];

for (const spoil of SPOILINGS) {
  test(`a spoiled replay is named at its first call: ${spoil.name}`, async (t) => {
    const { tape } = await clean(t);
    const r = await T.replay(tape, path.join(copyOf(t, spoil), 'src'));
    assert.ok(r.first, 'the replay through the spoiled meters finds a difference');
    // (where the spoiled tree itself, recorded, first parts from the tape: the call the replay must name)
    const spoiled = await recorded(t, spoil);
    const d = T.compareTapes(tape, spoiled.tape, { heads: false });
    assert.ok(d && Array.isArray(d.at), `the spoiled tree's own recording parts from the tape: ${JSON.stringify(d)}`);
    assert.equal(r.first.at[0], d.at[0], `the replay names the entry of the top at which the recordings part (${d.entry}: ${d.what}); it named ${r.first.entry}: ${r.first.what}`);
    assert.equal(r.first.path[0], T.describe(tape.top[d.at[0]], tape.foot));
  });
}

test('--spoil: each spoiling replayed against the tapes that run its code, and those no tape runs named so', async (t) => {
  const { spawnSync } = await import('node:child_process');
  const { tape } = await clean(t);
  const dir = T.tmpDir('test-spoil');
  made.push(dir);
  T.writeTape(path.join(dir, 'scripted.tape.gz'), { head: tape.head, lines: tape.lines, foot: tape.foot });
  const out = path.join(dir, 'verdicts.json'), env = { ...process.env };
  delete env.NODE_TEST_CONTEXT;
  const r = spawnSync(process.execPath, [path.join(ROOT, 'tools', 'meter-tape.mjs'), '--spoil', dir, '--src', ROOT, '--files', 'skip-log-format.js',
    '--only', 'classifyHost: === -> !== #1', '--only', "classifyHost: 'github-pages' -> 'github-pages~' #1", '--only', 'round1: 1 -> 2 #1', '--jobs', '1', '--out', out], { env, encoding: 'utf8', timeout: 600000 });
  assert.equal(r.status, 0, `${r.stdout}\n${r.stderr}`);
  const v = JSON.parse(fs.readFileSync(out, 'utf8')).verdicts, by = Object.fromEntries(v.map((x) => [x.id, x]));
  assert.equal(v.length, 3);
  assert.equal(by['round1: 1 -> 2 #1'].result, 'caught', 'the episode\'s tenths as hundredths: the tape tells it');
  assert.equal(by['round1: 1 -> 2 #1'].entry, 'log.flush(…)', 'at the first episode');
  assert.equal(by["classifyHost: 'github-pages' -> 'github-pages~' #1"].result, 'never run', 'the host is no GitHub page in Node: no tape runs that line');
  assert.ok(['caught', 'lived'].includes(by['classifyHost: === -> !== #1'].result) && by['classifyHost: === -> !== #1'].runs === 1, 'the host\'s test is run, by the one tape');
  assert.match(r.stdout, /3 spoilings, \d+ caught/);
  const lines = fs.readFileSync(`${out}.lines`, 'utf8').trim().split('\n').map((l) => JSON.parse(l));
  assert.deepEqual(lines.map((l) => `${l.file} ${l.id} ${l.result}`).sort(), v.filter((x) => x.result !== 'never run').map((x) => `${x.file} ${x.id} ${x.result}`).sort(), 'each verdict given is on the lines, with its file and id');
  // (an earlier run's lines: what they give is taken, and nothing is replayed again)
  const out2 = path.join(dir, 'again.json');
  const r2 = spawnSync(process.execPath, [path.join(ROOT, 'tools', 'meter-tape.mjs'), '--spoil', dir, '--src', ROOT, '--files', 'skip-log-format.js',
    '--only', 'classifyHost: === -> !== #1', '--only', "classifyHost: 'github-pages' -> 'github-pages~' #1", '--only', 'round1: 1 -> 2 #1', '--jobs', '1', '--out', out2, '--resume', `${out}.lines`], { env, encoding: 'utf8', timeout: 600000 });
  assert.equal(r2.status, 0, `${r2.stdout}\n${r2.stderr}`);
  assert.match(r2.stdout, /2 given in .*; 0 to replay/);
  assert.deepEqual(JSON.parse(fs.readFileSync(out2, 'utf8')).verdicts, v, 'the same verdicts');
  assert.equal(fs.existsSync(`${out2}.lines`), false, 'no replay, no new line');
});

/** --spoil by its command, against the scripted tape, the meters of the tree at `root`: { r: the process, out }. */
async function spoilRun(t, root, only, ms) {
  const { spawnSync } = await import('node:child_process');
  const { tape } = await clean(t);
  const dir = T.tmpDir('test-spoil');
  made.push(dir);
  T.writeTape(path.join(dir, 'scripted.tape.gz'), { head: tape.head, lines: tape.lines, foot: tape.foot });
  const out = path.join(dir, 'verdicts.json'), env = { ...process.env };
  delete env.NODE_TEST_CONTEXT;
  const r = spawnSync(process.execPath, [path.join(ROOT, 'tools', 'meter-tape.mjs'), '--spoil', dir, '--src', root, '--files', 'skip-log-format.js',
    ...only.flatMap((w) => ['--only', w]), '--jobs', '1', '--out', out], { env, encoding: 'utf8', timeout: ms });
  return { r, out };
}

const TWO = ['round1: 1 -> 2 #1', 'classifyHost: === -> !== #1'];

test('--spoil: a process that ends in a replay gives that spoiling its verdict, crashed, and the rest go on', async (t) => {
  // (meters that end the process replaying them, when it is one of --spoil's: the clean replays, in the command's own, run)
  const root = copyOf(t);
  fs.appendFileSync(path.join(root, 'src', 'vsync.js'), "\nif (globalThis.process && process.argv.includes('--spoil-worker')) { process.stderr.write(`given ${process.execArgv.join(' ')}\\n`); process.exit(7); }\n");
  const { r, out } = await spoilRun(t, root, TWO, 150000);
  assert.equal(r.status, 0, `${r.error || ''}\n${r.stdout}\n${r.stderr}`);
  const v = JSON.parse(fs.readFileSync(out, 'utf8')).verdicts;
  assert.deepEqual(v.map((x) => x.result), ['crashed', 'crashed'], 'each spoiling its verdict once, and not given again to a process that ends the same way');
  assert.match(v[0].what, /exit 7\): given --max-old-space-size=\d+/, 'with the process\'s last word: it was given a limit of its heap (a spoiling that runs away with memory ends it there, not the run)');
  assert.equal(fs.readFileSync(`${out}.lines`, 'utf8').trim().split('\n').length, 2, 'each verdict on the lines as it came');
  assert.match(r.stdout, /2 crashed \(told, as the caught are\)/);
});

test('--spoil: processes that end before their first replay, three running, stop the run (the machine, not a spoiling)', async (t) => {
  if (process.getuid && process.getuid() === 0) { t.skip('root reads a file of mode 000'); return; }
  const root = copyOf(t), locked = path.join(root, 'src', 'zz-locked.txt');   // (a tree no process of --spoil's can copy)
  fs.writeFileSync(locked, 'x');
  fs.chmodSync(locked, 0o000);
  const { r } = await spoilRun(t, root, TWO, 150000);
  assert.equal(r.status, 2, `${r.error || ''}\n${r.stdout}\n${r.stderr}`);
  assert.match(r.stderr, /--spoil stopped: three processes running ended before their first replay/);
});

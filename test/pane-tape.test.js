// The pane's tape: the recorder (tools/lib/pane-tape.mjs) and its script (tools/lib/pane-cells.mjs). The recorder's
// canonical form; a short script of its own, played twice in two threads to one tape, that passes every setVisible of
// D.draw, each of which turned round it sees; the script's steps the same for a seed; two recordings of the quick
// runs one tape. Node only, each recording in a thread of its own; a few seconds.

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { Worker } from 'node:worker_threads';
import { fileURLToPath } from 'node:url';

import { feed, createHasher, digestOf, textOf, label } from '../tools/lib/pane-tape.mjs';
import { paneScript, RUNS, QUICK, PANES } from '../tools/lib/pane-cells.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const LIB = path.join(ROOT, 'tools', 'lib', 'pane-tape.mjs');
const DISC = fs.readFileSync(path.join(ROOT, 'src', 'disc.js'), 'utf8');

// ---------------------------------------------------------------------------------------------------- the recorder

/** One recording in a thread of its own (the recorder's worker body): { ok, lines, throws, seen, error }. */
function play(job) {
  return new Promise((resolve) => {
    const w = new Worker(LIB, { workerData: { paneTape: job } });
    w.once('message', (m) => { w.terminate(); resolve(m); });
    w.once('error', (e) => resolve({ ok: false, error: String((e && e.stack) || e) }));
  });
}

test('the canonical form: keys sorted, numbers exact, -0 kept, an object met again by where it was first met, labels', () => {
  const h = (v) => { const x = createHasher(); feed(x, v); return x.hex(); };
  assert.equal(h({ a: 1, b: 2 }), h({ b: 2, a: 1 }));
  assert.notEqual(h({ a: 0 }), h({ a: -0 }));
  assert.notEqual(h(0.1 + 0.2), h(0.3));
  assert.notEqual(h([1, 2]), h([2, 1]));
  const strands = Object.assign([[0, 0, 1]], { look: 'mail' }), other = Object.assign([[0, 0, 1]], { look: 'fill' });
  assert.notEqual(h(strands), h(other), 'an array\'s other keys are part of it');
  const loop = { x: 1 }; loop.self = loop;
  assert.match(digestOf(loop), /^#[0-9a-f]{16}$/);
  const shared = { p: [1, 2] };
  assert.notEqual(h({ a: shared, b: shared }), h({ a: shared, b: { p: [1, 2] } }), 'the same object twice is told from two alike');
  const named = label({ big: new Array(1000).fill(0) }, 'model:x');
  assert.equal(textOf({ m: named }), '{m:@model:x}');
  assert.equal(textOf(new Set([1])), digestOf(new Set([1])));
  assert.notEqual(digestOf(new Set([1, 2])), digestOf(new Set([2, 1])), 'a Set in its order');
  assert.notEqual(digestOf(new Float64Array([0.1])), digestOf(new Float64Array([0.1 + 1e-16])));
  assert.equal(textOf({ b: [1, 'x', null, undefined, true], a: -0 }), '{a:-0,b:[1,"x",null,undefined,true]}');
});

// A script of the recorder's own: each world of D.draw and each painter's answer in turn, so that every setVisible
// of D.draw is passed (lines of 791c7f8: 550 the bad orbifold, 615 the globe in 2D, 646 the Fluid, 715 the projected
// chart folded, 762 the ring's shutter, 768 the ring's refused shutter with a print under it, 775 the projected chart
// in 2D, 818 the plane folded, 1023 the plane in 2D, 1058 the plane's refused shutter).
const OK = { ready: true, strands: { draw: true, anchor: true, cones: true, lines: true, segs: true, ideal: true }, blur: { reach: true, draw: true }, mesh: { reach: true, draw: true, marks: {} }, sphere: { draw: true }, reproj: { draw: true }, pass: { ready: true, can: true, draw: true, info: { cones: true, lines: true, segs: true } }, clocks: {} };
const NO = { ready: true, strands: { draw: false }, blur: { reach: true, draw: false }, mesh: { reach: true, draw: false }, sphere: { draw: false }, reproj: { draw: false }, pass: { ready: true, can: false, draw: false, reason: 'bake-failed' }, clocks: {} };
const step = (op, v, a, dt = 16.667) => ({ op, v, a, dt, label: `${op} ${v.sig} ${v.chart}`, readMarks: true });
export const RECORDER_SCRIPT = Object.freeze({
  seed: 7,
  pane: { W: 900, H: 700, dpr: 2, screen: [1440, 900], inner: [1440, 860], coarse: false },
  steps: [
    step('load', { sig: '3333', chart: 'disc' }, OK, 300),
    step('draw', { sig: '3333', chart: 'disc', print: 'chain', marks: true }, OK),
    step('draw', { sig: '3333', chart: 'disc', print: 'chain', marks: true }, OK),
    step('reproject', { sig: '3333', chart: 'disc', motion: 'none' }, OK),
    step('draw', { sig: '3333', chart: 'disc', print: 'chain', marks: true, motion: 'big' }, { ...OK, pass: NO.pass }),
    step('draw', { sig: '3333', chart: 'disc', print: 'odd', marks: true, motion: 'big' }, NO),
    step('draw', { sig: '3333', chart: 'disc', print: 'chain', marks: true }, { ...NO, ready: false }),
    step('draw', { sig: '3333', chart: 'uhp', print: 'chain', fluid: true }, OK),
    step('load', { sig: '532', chart: 'globe' }, OK, 300),
    step('draw', { sig: '532', chart: 'globe', canon: true, marks: false }, OK),
    step('draw', { sig: '532', chart: 'globe', canon: true }, NO),
    step('load', { sig: '*632', chart: 'proj' }, OK, 300),
    step('draw', { sig: '*632', chart: 'proj', print: 'none', marks: true }, OK),
    step('draw', { sig: '*632', chart: 'proj', print: 'none' }, NO),
    step('load', { sig: '*22∞', chart: 'ring' }, OK, 300),
    step('draw', { sig: '*22∞', chart: 'ring', print: 'none', motion: 'turn' }, { ...OK, pass: NO.pass }),
    step('draw', { sig: '*22∞', chart: 'ring', fluid: true, under: 'paint', motion: 'turn' }, NO),
    step('load', { sig: '23', chart: 'disc' }, OK, 300),
    step('draw', { sig: '23', chart: 'disc' }, OK),
  ],
});

test('the recorder: its own script played twice in two threads is one tape, and it writes the tries, the clears and the readers', async () => {
  const one = await play({ root: ROOT, script: RECORDER_SCRIPT });
  const two = await play({ root: ROOT, script: RECORDER_SCRIPT });
  assert.ok(one.ok, one.error);
  assert.equal(one.throws, 0, 'a step threw on the unspoiled tree');
  assert.deepEqual(two.lines, one.lines);
  const has = (re) => one.lines.some((l) => re.test(l));
  for (const re of [/^try folding #/, /^try strands-gl #/, /^try 2d-blur #/, /^try sphere-gl #/, /^try reproj #/, /^-> drew$/, /^-> no/, /^make folding pass$/,
    /^vis 0$/, /^vis 1$/, /^anchor drop$/, /^clear c2 /, /^clear pool\d /, /^image pool\d -> c2 /, /^under paint ctx:pool0$/, /^now$/, /^read path /, /^read marks #/]) assert.ok(has(re), `no line ${re}`);
});

/** D.draw's text in disc.js, by its first and last lines (the command finds it by its braces: drawSpanOf). */
function drawSpanOfText(text) {
  const from = text.indexOf('\n  D.draw = (o) => {\n') + 1, to = text.indexOf('\n  };\n', from) + 5;
  return { from, to };
}

test('the recorder sees each setVisible of D.draw turned round, on its own script', async () => {
  const clean = (await play({ root: ROOT, script: RECORDER_SCRIPT })).lines;
  const span = drawSpanOfText(DISC);
  const sites = [...DISC.slice(span.from, span.to).matchAll(/setVisible\((true|false)\)/g)].map((m) => span.from + m.index);
  assert.equal(sites.length, 10, `${sites.length} setVisible in D.draw`);
  const res = await Promise.all(sites.map((at) => {
    const was = /setVisible\((true|false)\)/.exec(DISC.slice(at))[1];
    return play({ root: ROOT, script: RECORDER_SCRIPT, discText: DISC.slice(0, at) + `setVisible(${was === 'true' ? 'false' : 'true'})` + DISC.slice(at + `setVisible(${was})`.length), against: clean });
  }));
  res.forEach((r, i) => assert.ok(r.seen, `setVisible at line ${DISC.slice(0, sites[i]).split('\n').length} turned round: the tape did not see it (${r.error || 'the same tape'})`));
});

// ---------------------------------------------------------------------------------------------------- the script

test('the script: the same steps for a seed, on every tree; the runs and the panes', () => {
  const a = paneScript(QUICK[0]), b = paneScript(QUICK[0]);
  assert.deepEqual(a, b);
  assert.equal(a.steps.length, QUICK[0].steps);
  assert.notDeepEqual(paneScript({ ...QUICK[0], seed: QUICK[0].seed + 1 }).steps, a.steps);
  for (const r of [...RUNS, ...QUICK]) assert.ok(PANES[r.pane], r.id);
  assert.equal(new Set([...RUNS, ...QUICK].map((r) => r.id)).size, RUNS.length + QUICK.length);
  // (every kind of step, the surfaces the spec names, and the screen both ways, in the whole script)
  const all = RUNS.flatMap((r) => paneScript(r).steps);
  const ops = new Set(all.map((s) => s.op));
  for (const op of ['load', 'draw', 'chart', 'redraw', 'reproject', 'pass', 'env', 'resize', 'restored', 'flags', 'warm', 'drop', 'names']) assert.ok(ops.has(op), op);
  const sigs = new Set(all.filter((s) => s.v && s.v.sig).map((s) => s.v.sig));
  for (const sig of ['3333', '*632', '2222', '*22∞', '532']) assert.ok(sigs.has(sig), sig);
  const envs = all.filter((s) => s.op === 'env');
  assert.ok(envs.some((s) => Math.min(...s.screen) <= 500) && envs.some((s) => Math.min(...s.screen) > 500), 'the screen both ways');
  assert.ok(envs.some((s) => s.coarse) && envs.some((s) => !s.coarse), 'matchMedia both ways');
  assert.ok(all.some((s) => s.op === 'draw' && s.v.fallback), 'draw2\'s second draw');
});

test('two recordings of the quick runs are one tape, each run in a thread of its own', async () => {
  for (const run of QUICK) {
    const [one, two] = await Promise.all([play({ root: ROOT, run }), play({ root: ROOT, run })]);
    assert.ok(one.ok, `${run.id}: ${one.error}`);
    assert.equal(one.throws, 0, `${run.id}: a step threw`);
    assert.deepEqual(two.lines, one.lines, run.id);
  }
});

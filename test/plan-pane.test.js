// The plan of the pane's picture (src/plan-pane.js), set against the old lines of src/disc.js it was made from: the
// twin of the painters' lane P2 (docs/reports/refactor/design/spec-painters.md, section 3: "twin, tools/lib/plan-proof.mjs
// against the old lines cut from git, every value ===, the questions in order").
//
// The old lines are in test/legacy/pane-walk.mjs, cut from git at BASE and held to git's text here, block for block.
// Each is run beside the plan on every cell of a grid of what it reads (the kinds and charts of a frame, the facts of
// the fluid and of chain-gl, the names, the marks, chain-gl's answers), and the two are held to the same value. The
// old lines read the page's own objects (the options, chain-gl); the plan reads plain facts, made from those objects
// as D.draw makes them (`viewOf` below is D.draw's head, src/disc.js, `view`): that D.draw makes them so is the pane
// tape's proof (tools/pane-tape.mjs --base), not this file's.
//
// CHANGES_NOTHING: the spoilings of src/plan-pane.js (node tools/plan-mutate.mjs src/plan-pane.js) that this file
// passes on, each with the reason it changes nothing. None so far.

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

import * as plan from '../src/plan-pane.js';
import * as legacy from './legacy/pane-walk.mjs';
import { cutFaults, repoOf, sameValue, show } from '../tools/lib/plan-proof.mjs';

export const CHANGES_NOTHING = {};

const LEGACY_FILE = fileURLToPath(new URL('./legacy/pane-walk.mjs', import.meta.url));

/** What D.draw tells the plan of a frame, made as D.draw's head makes it from the options and chain-gl (src/disc.js). */
function viewOf(c = {}) {
  // (a name the cell does not give takes the frame's usual value; one it gives as undefined stays undefined)
  const kind = 'kind' in c ? c.kind : 'S', euclidChart = 'euclidChart' in c ? c.euclidChart : 'plane';
  const isFluid = !!c.isFluid, o = c.o || {}, chainGL = c.chainGL || null;
  return {
    kind, euclidChart, isFluid, sphereCanonScene: !!o.sphereCanonScene,
    chainReady: !!(chainGL && chainGL.isReady()), rendersSphere: !!(chainGL && typeof chainGL.renderSphere === 'function'),
  };
}
/** Every combination of the lists' values: [{ name: value }]. */
function grid(dims) {
  let out = [{}];
  for (const [k, vals] of Object.entries(dims)) out = out.flatMap((c) => vals.map((v) => ({ ...c, [k]: v })));
  return out;
}

test('the old lines are git\'s lines of BASE, block for block, and BASE is the plan\'s', (t) => {
  assert.equal(legacy.BASE, plan.BASE);
  const r = cutFaults({ legacyText: fs.readFileSync(LEGACY_FILE, 'utf8'), levers: legacy.CUTS, base: legacy.BASE, repo: repoOf(LEGACY_FILE) });
  assert.deepEqual(r.faults, []);
  if (r.skipped) t.skip(`not set against git: ${r.skipped}`);
  else assert.equal(r.compared, Object.values(legacy.CUTS).reduce((n, c) => n + c.from.split(',').length, 0));
});

test('ROWS: each painter once, with the path the telemetry keeps for it and the canvas it draws on', () => {
  const want = {
    bad: ['2d', 'c2'], 'sphere-2d': ['2d', 'c2'], '2d': ['2d', 'c2'], 'flat-2d': ['2d', 'c2'], pool: ['2d', 'c2'],
    'sphere-gl': ['sphere-gl', 'gl'], folding: ['domain-gl', 'gl'], 'strands-gl': ['chain-gl', 'gl'], mesh: ['2d-blur', 'gl'],
    '2d-blur': ['2d-blur', 'gl'], reproject: ['reproj', 'gl'],
  };
  assert.deepEqual(Object.keys(plan.ROWS), Object.keys(want));
  for (const [name, [path, layer]] of Object.entries(want)) assert.deepEqual(plan.ROWS[name], { name, path, layer }, name);
  assert.ok(Object.isFrozen(plan.ROWS) && Object.values(plan.ROWS).every(Object.isFrozen));
});

test('which world draws: planPane against D.draw\'s dispatch, over every kind and flat chart', () => {
  const cells = grid({ kind: ['B', 'S', 'E', 'H', 'X', '', undefined], euclidChart: ['plane', 'proj', 'ring', 'riemann', 'logpolar', 'disc', 'plane~', '', undefined] });
  const seen = new Set();
  for (const c of cells) {
    const old = legacy.worldOld({ o: { kind: c.kind }, D: { euclidChart: c.euclidChart }, f: {}, drawBad: () => 'bad', drawSphere: () => 'sphere', drawProjected: () => 'projected', drawPlane: () => 'plane' });
    const p = plan.planPane(viewOf(c));
    assert.equal(p.world, old, show(c));
    seen.add(old);
  }
  assert.deepEqual([...seen].sort(), ['bad', 'plane', 'projected', 'sphere'], 'every world reached');
});

test('the sphere\'s rows in turn: planPane against the old condition, over the fluid, the scene and chain-gl', () => {
  const chains = [null, undefined,
    { isReady: () => false, renderSphere() {} }, { isReady: () => true, renderSphere() {} },
    { isReady: () => true }, { isReady: () => true, renderSphere: 1 }, { isReady: () => false }];
  const cells = grid({ isFluid: [false, true], canon: [null, undefined, 0, {}, { cones: [] }], chainGL: chains });
  const seen = new Set();
  for (const c of cells) {
    const o = { kind: 'S', sphereCanonScene: c.canon };
    const old = legacy.sphereTriesOld({ isFluid: c.isFluid, o, chainGL: c.chainGL });
    const p = plan.planPane(viewOf({ kind: 'S', isFluid: c.isFluid, o, chainGL: c.chainGL }));
    assert.equal(p.world, 'sphere');
    assert.ok(sameValue(p.tries, old.tries), `${show(c)}: ${show(p.tries)} against ${show(old.tries)}`);
    assert.equal(p.last, old.last);
    assert.equal(p.under, null);
    seen.add(p.tries.join());
  }
  assert.deepEqual([...seen].sort(), ['', 'sphere-gl'], 'both: the sphere tried in GL, and not');
});

test('the bad orbifold has its one row, and the two planes are planned once their scene is shown', () => {
  assert.deepEqual(plan.planPane(viewOf({ kind: 'B' })), { world: 'bad', tries: [], last: 'bad', under: null });
  for (const [kind, euclidChart, world] of [['E', 'proj', 'projected'], ['E', 'plane', 'plane'], ['H', 'plane', 'plane']]) {
    assert.deepEqual(plan.planPane(viewOf({ kind, euclidChart })), { world, tries: null, last: null, under: null });
  }
  for (const kind of ['B', 'S', 'E', 'H']) {
    const p = plan.planPane(viewOf({ kind, chainGL: { isReady: () => true, renderSphere() {} }, o: { sphereCanonScene: {} } }));
    assert.ok(Object.isFrozen(p) && (!p.tries || Object.isFrozen(p.tries)), 'a plan is frozen');
    for (const name of [...(p.tries || []), ...(p.last ? [p.last] : [])]) assert.ok(name in plan.ROWS, `${name} is a row`);
  }
});

test('what #c2 keeps over the sphere chain-gl drew: planOverlay against the old condition, over the names, the marks and chain-gl\'s answers', () => {
  const infos = ['no member', null, undefined, {}, { blurActive: false }, { blurActive: true }, { blurActive: true, marksInTex: false },
    { blurActive: true, marksInTex: true }, { blurActive: false, marksInTex: false }, { blurActive: 1, marksInTex: undefined }];
  const cells = grid({ names: [null, undefined, [], [null], ['P₂'], [null, 'Q'], [''], [0, '']], marksOff: [false, true], info: infos });
  const seen = new Set();
  for (const c of cells) {
    const chainGL = c.info === 'no member' ? {} : { blurInfo: () => c.info };
    const old = legacy.sphereKeepsOld({ o: { names: c.names }, marksOff: c.marksOff, chainGL, drew: {} });
    // (the row makes skipMarksDraw and hasNamesS by these very lines, moved word for word: src/disc.js, rowSphereGL)
    assert.equal(plan.planOverlay('sphere', { skipMarksDraw: old.skipMarksDraw, hasNamesS: old.hasNamesS }), old.keeps, show(c));
    seen.add(old.keeps);
  }
  assert.deepEqual([...seen].sort(), ['full', 'rim']);
  assert.throws(() => plan.planOverlay('nowhere', {}), /no overlay is planned for the world nowhere/);
});

test('planPane reads the facts it is said to read, and no others; it writes none', () => {
  const read = new Set();
  const watch = (v) => new Proxy(v, {
    get(t, k) { read.add(k); return t[k]; },
    set() { throw new Error('the plan wrote a fact'); },
  });
  for (const kind of ['B', 'S', 'E', 'H']) for (const euclidChart of ['plane', 'proj']) for (const isFluid of [false, true]) {
    plan.planPane(watch(viewOf({ kind, euclidChart, isFluid, o: { sphereCanonScene: {} }, chainGL: { isReady: () => true, renderSphere() {} } })));
  }
  assert.deepEqual([...read].sort(), ['chainReady', 'euclidChart', 'isFluid', 'kind', 'rendersSphere', 'sphereCanonScene']);
});

// ---------------------------------------------------------------------------------------------- the projected charts

// (the questions with an effect, or on the tape, whose order is held: the collar walked, the folding pass made. The
// others are reads with no effect, asked where the plan needs them: whether the pass can be asked, the ring's radius)
const IN_ORDER = new Set(['collarGL', 'folding.pass']);
const COLLAR = [Object.assign([Object.assign([], { look: 'mail' })], { strands: true })];
/** The projected world's facts, as drawProjected makes them (src/disc.js): the folding pass's and the ring's. */
function flatViewOf(c) {
  const o = c.o || {};
  return {
    ...viewOf({ kind: 'E', euclidChart: c.euclidChart, isFluid: c.isFluid, chainGL: c.chainGL }),
    over: !!c.over, hasAnyWeaveE: !!c.hasAnyWeaveE, hasAnyCollarE: !!c.hasAnyCollarE, useDomainGL: o.useDomainGL,
    underPaint: !!c.underPaint, underMesh: !!o.underMesh, motion: o.motion, marksOff: !!c.marksOff, chosen: !!c.chosen,
    preview: !!o.preview, hasNames: !!o.names?.some(Boolean),
  };
}

test('the projected chart\'s folding pass: planFlat against the old GL try, over its facts, the collar\'s answer and the pass, the questions in order', () => {
  const passes = [null, {}, { canRender() {} }, { render() {} }, { canRender() {}, render() {} }];
  const cells = grid({ isFluid: [false, true], over: [false, true], hasAnyWeaveE: [false, true], hasAnyCollarE: [false, true],
    collarGL: [false, true], useDomainGL: [undefined, true, false, 0, null, 'no'], pass: passes });
  const seen = new Set();
  for (const c of cells) {
    const asked = [];
    const o = { useDomainGL: c.useDomainGL, collar: COLLAR };
    const tried = legacy.flatFoldingOld({
      isFluid: c.isFluid, over: c.over, hasAnyWeaveE: c.hasAnyWeaveE, hasAnyCollarE: c.hasAnyCollarE, o,
      canUseChainGL: (collar) => { assert.equal(collar, COLLAR); asked.push('collarGL'); return c.collarGL; },
      makePass: () => { asked.push('folding.pass'); return c.pass; },
    });
    const heard = [];
    const v = flatViewOf({ ...c, euclidChart: 'proj', o });
    const p = plan.settle(plan.planFlat(v), { collarGL: c.collarGL, 'folding.pass': undefined, 'folding.asks': !!(c.pass && c.pass.canRender && c.pass.render), ringOuter: 0 }, (q) => heard.push(q));
    assert.equal(p.folding, tried, show(c));
    assert.deepEqual(heard.filter((q) => IN_ORDER.has(q)), asked, `${show(c)}: the questions`);
    assert.equal(p.ring, false);
    assert.equal(p.last, 'flat-2d');
    seen.add(`${tried} ${asked.join(',')}`);
  }
  assert.deepEqual([...seen].sort(), ['false ', 'false collarGL', 'false collarGL,folding.pass', 'false folding.pass', 'true collarGL,folding.pass', 'true folding.pass']);
});

test('the ring\'s rows in turn where the folding pass did not draw: planFlat against the old lines, over the chart, the fluid, the print under the pane, the motion, chain-gl and the marks', () => {
  const chains = [null, { isReady: () => false }, { isReady: () => true }];
  const motions = [null, { open: 0, X: { k: 1 } }, { open: 1 / 30, X: { k: 0 } }, { open: 1 / 30, X: { k: 0.5 } }, { open: 1 / 30, X: { k: -0.5 } }, { open: 1 / 30, X: { k: 2 } }];
  // (a ring 45 px out, turned 0.5 at an exposure of 1/30, travels 1.5 px: the onset, and a hair either side of it)
  const cells = grid({ euclidChart: ['ring', 'proj', 'riemann'], isFluid: [false, true], underPaint: [false, true], over: [false, true],
    motion: motions, chainGL: chains, outer: [0, 44.99, 45, 45.01, 400], underMesh: [false, true], marksOff: [false, true],
    chosen: [false, true], preview: [null, {}], names: [null, [null], ['P₂']] });
  const seen = new Set();
  for (const c of cells) {
    const o = { motion: c.motion, underMesh: c.underMesh ? () => true : null, preview: c.preview, names: c.names, useDomainGL: false };
    const radii = [];
    const old = legacy.flatRingOld({
      D: { euclidChart: c.euclidChart }, isFluid: c.isFluid, underPaint: c.underPaint ? () => {} : null, over: c.over, o, chainGL: c.chainGL,
      marksOff: c.marksOff, f: { chosen: c.chosen }, ringOuterPx: (G, y) => { radii.push(y); return c.outer; }, Ge: {}, viewE: null,
    });
    const heard = [];
    const p = plan.settle(plan.planFlat(flatViewOf({ ...c, o })), { ringOuter: c.outer }, (q) => heard.push(q));
    const tries = [...(p.ring && p.mesh ? ['mesh'] : []), ...(p.ring ? ['2d-blur'] : [])];
    assert.ok(sameValue(tries, old.tries), `${show(c)}: ${show(tries)} against ${show(old.tries)}`);
    assert.equal(p.last, old.last, show(c));
    assert.ok(Object.is(p.ringTravel, old.ringTravel), `${show(c)}: travel ${p.ringTravel} against ${old.ringTravel}`);
    assert.equal(p.folding, false);
    assert.deepEqual(heard, radii.map(() => 'ringOuter'), 'the radius asked where the old lines asked it');
    seen.add(`${old.tries.join('+') || '-'} ${old.last}`);
  }
  assert.deepEqual([...seen].sort(), ['- flat-2d', '2d-blur flat-2d', '2d-blur pool', 'mesh+2d-blur pool']);
});

test('what #c2 keeps over the flat chart the folding pass drew: planOverlay against the old condition, over all of its facts', () => {
  const names = ['glCones', 'glLines', 'glSegs', 'hasNames', 'hasPreview', 'hasRing', 'hasSelOverlay', 'marksOff', 'chosen'];
  const seen = new Set();
  for (let bits = 0; bits < 1 << names.length; bits++) {
    const d = Object.fromEntries(names.map((k, i) => [k, !!(bits & (1 << i))]));
    const old = legacy.flatKeepsOld(d);
    assert.equal(plan.planOverlay('projected', d), old, show(d));
    seen.add(old);
  }
  assert.deepEqual([...seen].sort(), ['full', 'rim']);
});

test('planFlat reads the facts it is said to read, and no others; it writes none', () => {
  const read = new Set();
  const watch = (v) => new Proxy(v, { get(t, k) { read.add(k); return t[k]; }, set() { throw new Error('the plan wrote a fact'); } });
  for (const c of grid({ euclidChart: ['ring', 'proj'], isFluid: [false, true], underPaint: [false, true], hasAnyCollarE: [false, true], marksOff: [false, true] })) {
    const o = { motion: { open: 1 / 30, X: { k: 2 } }, underMesh: () => true, useDomainGL: true };
    plan.settle(plan.planFlat(watch(flatViewOf({ ...c, o, chainGL: { isReady: () => true } }))), { collarGL: true, 'folding.pass': undefined, 'folding.asks': true, ringOuter: 400 });
  }
  assert.deepEqual([...read].sort(), ['chainReady', 'chosen', 'euclidChart', 'hasAnyCollarE', 'hasAnyWeaveE', 'hasNames', 'isFluid', 'marksOff', 'motion', 'over', 'preview', 'underMesh', 'underPaint', 'useDomainGL']);
  assert.deepEqual([...plan.planFlat.asks], ['collarGL', 'folding.pass', 'folding.asks', 'ringOuter']);
});

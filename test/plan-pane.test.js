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

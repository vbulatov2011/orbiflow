import test from 'node:test';
import assert from 'node:assert/strict';
import { makeModel, parseSignature, shift, fence, settle, featuresOf } from '../src/model.js';
import { tilesWithin, tilesNear, tilesAroundPoint, createIncrementalTiler, tileHere } from '../src/tree.js';
import { scene, playableNearH, setUhpViewport, setUhpCollarForTiles, rims, protoStats } from '../src/pattern.js';
import { chartGeom, defaultUhpAngle, viewRadius, uhpBorelMotion, projectInto, projectIdeal } from '../src/chart.js';
import { tx, rot, mul, apply, mdot, dist, horoDist } from '../src/hyp.js';
import { flag, setFlags } from '../src/flags.js';
import { frameReach, rimsMapToCollar } from '../src/page-scene.js';
import { pick } from '../tools/lib/devices.mjs';

function tileKey(t) {
  const cx = t.Mc ? t.Mc[2] : (t.cx || 0);
  const cy = t.Mc ? t.Mc[5] : (t.cy || 0);
  const cz = t.Mc ? t.Mc[8] : (t.cz || 1);
  return `${t.y}:${t.par}:${Math.round(cx * 1e3)}:${Math.round(cy * 1e3)}:${Math.round(cz * 1e3)}`;
}

test('uhp.frustumPrune flag defaults true and scene() without UHP options is unchanged', () => {
  assert.equal(flag('uhp.frustumPrune'), true);
  setUhpViewport(null);

  const m1 = makeModel(parseSignature('23i'));
  const scDefault = scene(m1, 4.2);
  const scUncached = scene(m1, 4.2, { cache: false });

  setFlags({ 'uhp.frustumPrune': false });
  try {
    const m2 = makeModel(parseSignature('23i'));
    const scOff = scene(m2, 4.2);
    assert.equal(scDefault.cones.length, scOff.cones.length);
    assert.equal(scDefault.cusps.length, scOff.cusps.length);
    assert.equal(scDefault.ideal.length, scOff.ideal.length);
    assert.equal(scDefault.tiles.length, scOff.tiles.length);
    assert.equal(scDefault.cones.length, scUncached.cones.length);
    assert.equal(scDefault.cusps.length, scUncached.cusps.length);
  } finally {
    setFlags({ 'uhp.frustumPrune': true });
  }
});

test('tilesWithin and tilesNear prune off-screen UHP subtrees while keeping all visible tiles', () => {
  const m = makeModel(parseSignature('23i'));
  const G = chartGeom('uhp', 800, 780, defaultUhpAngle(m));
  const R = viewRadius(G);
  const zmax = Math.cosh(R);
  const xMin = -(G.cx + 36) / G.S;
  const xMax = (G.W - G.cx + 36) / G.S;
  const uf = {
    cosA: G.cosA,
    sinA: G.sinA,
    xMin,
    xMax,
    maxDen: (G.S / 1.01) * Math.exp(1.2),
    sh: Math.sinh(1.2),
  };

  const fullNear = tilesNear(m.geo, R, { from: tileHere(m.geo) });
  const prunedNear = tilesNear(m.geo, R, { from: tileHere(m.geo), uhpFrustum: uf });
  assert.ok(prunedNear.length < fullNear.length * 0.75, `expected substantial UHP tile pruning (${prunedNear.length} vs ${fullNear.length})`);
  assert.ok(prunedNear.length > 400, `expected non-trivial tile set (${prunedNear.length})`);

  // Every tile from fullNear whose center lies strictly inside the viewport (with margin) must appear in prunedNear
  const prunedSet = new Set(prunedNear.map(tileKey));
  const innerXMin = -G.cx / G.S, innerXMax = (G.W - G.cx) / G.S, innerMaxDen = G.S / 1.2;
  let checked = 0;
  for (const t of fullNear) {
    const cx = t.Mc[2], cy = t.Mc[5], cz = t.Mc[8];
    const rx = G.cosA * cx - G.sinA * cy;
    const ry = G.sinA * cx + G.cosA * cy;
    const den = cz - ry;
    if (den <= innerMaxDen && rx >= innerXMin * den && rx <= innerXMax * den) {
      checked++;
      assert.ok(prunedSet.has(tileKey(t)), `visible tile missing from pruned tilesNear at den=${den.toFixed(1)}, u=${(rx / den).toFixed(2)}`);
    }
  }
  assert.ok(checked > 300);

  // Also test tilesWithin with array [xMin, xMax, yMin, yMax]
  const fullWithin = tilesWithin(m.geo, Math.min(zmax, 80));
  const prunedWithin = tilesWithin(m.geo, Math.min(zmax, 80), { uhpFrustum: [xMin, xMax, 1 / (G.S * 1.5), G.y0 / G.S] });
  assert.ok(prunedWithin.length < fullWithin.length, `expected tilesWithin pruning (${prunedWithin.length} vs ${fullWithin.length})`);
});

test('createIncrementalTiler UHP frustum keeps full parity across Borel pan, geodesic slide, and pure rotation', () => {
  const m = makeModel(parseSignature('23i'));
  const G = chartGeom('uhp', 780, 760, defaultUhpAngle(m));
  const R = 5.0;
  const uf = {
    cosA: G.cosA,
    sinA: G.sinA,
    xMin: -(G.cx + 36) / G.S,
    xMax: (G.W - G.cx + 36) / G.S,
    maxDen: (G.S / 1.0) * Math.exp(1.15),
    sh: Math.sinh(1.15),
  };
  const tiler = createIncrementalTiler();
  const borelStep = uhpBorelMotion(G.uhpAngle, [0, 1], [0.06, 1.02]).S;
  const steps = [
    ...Array.from({ length: 12 }, () => borelStep),
    ...Array.from({ length: 10 }, () => tx(0.05)),
    ...Array.from({ length: 8 }, () => rot(0.08)),
  ];

  // Initial build
  tiler.update(m.geo, R, null, null, { uhpFrustum: uf });

  const innerXMin = -G.cx / G.S, innerXMax = (G.W - G.cx) / G.S, innerMaxDen = G.S / 1.3;
  for (let i = 0; i < steps.length; i++) {
    shift(m, steps[i]);
    fence(m);
    const res = tiler.update(m.geo, R, null, null, { uhpFrustum: uf });
    if (i === 5 || i === 11 || i === 16 || i === 21 || i === 25 || i === 29) {
      const fresh = tilesNear(m.geo, R, { from: tileHere(m.geo), uhpFrustum: uf });
      const incKeys = new Set(res.tiles.map(tileKey));
      for (const f of fresh) {
        const cx = f.Mc[2], cy = f.Mc[5], cz = f.Mc[8];
        const rx = G.cosA * cx - G.sinA * cy;
        const ry = G.sinA * cx + G.cosA * cy;
        const den = cz - ry;
        if (cz < Math.cosh(R - 0.15) && den <= innerMaxDen && rx >= innerXMin * den && rx <= innerXMax * den) {
          assert.ok(incKeys.has(tileKey(f)), `incremental UHP tiler missing interior tile at step ${i}`);
        }
      }
    }
  }
});

test('scene() with UHP viewport / collar radii prunes off-screen elements without dropping any on-screen collar or ideal', () => {
  for (const sig of ['23i', '22*i', '3333']) {
    const m = makeModel(parseSignature(sig));
    const G = chartGeom('uhp', 798, 785, defaultUhpAngle(m));
    const R = viewRadius(G);
    const rm = rims(m);
    const er = Math.exp(1.6 + 0.6);
    const uhpCull = {
      cosA: G.cosA,
      sinA: G.sinA,
      maxDen: Math.max(10, G.S * er),
      uMax: G.W / (2 * G.S) + er * 0.65 + 1.5,
    };

    // Unpruned reference
    setUhpViewport(null);
    const mRef = makeModel(parseSignature(sig));
    const scRef = scene(mRef, R, { cache: false });

    // Pruned with viewport + measured collar radii
    setUhpViewport({
      W: G.W, H: G.H, cx: G.cx, y0: G.y0, S: G.S, cosA: G.cosA, sinA: G.sinA,
      xMin: -G.cx / G.S, xMax: (G.W - G.cx) / G.S, yMin: 0, yMax: G.y0 / G.S,
    });
    const sc0 = scene(m, R, { uhpCull });
    // Compute exact per-feature radii as disc.js does
    const keys = Object.keys(rm);
    const coneR = new Float64Array(keys.length);
    const originR = new Float64Array(keys.length);
    let maxR = 0.4;
    for (let f = 0; f < keys.length; f++) {
      const val = rm[keys[f]];
      const poly = Array.isArray(val) ? val : (val && (val.pts || val.poly || val.rim));
      if (!Array.isArray(poly)) continue;
      let maxZ = 1, maxChP = 1;
      const sample = sc0.cones.find((c) => c.f === f) || sc0.cusps.find((c) => c.f === f);
      const T = sample && (sample.T || sample.F);
      for (const q of poly) {
        if (q[2] > maxZ) maxZ = q[2];
        if (T && sample.p) {
          const w = apply(T, q);
          const ch = -mdot(w, sample.p);
          if (ch > maxChP) maxChP = ch;
        }
      }
      originR[f] = Math.acosh(Math.max(1, maxZ));
      coneR[f] = sample ? Math.acosh(Math.max(1, maxChP)) : originR[f] + 1;
      const rUsed = sc0.cones.some((c) => c.f === f) ? coneR[f] : Math.max(coneR[f], originR[f]);
      if (rUsed > maxR) maxR = rUsed;
    }
    setUhpCollarForTiles(sc0.tiles, { maxR, coneR, originR, is2D: false, hasWeave: false });
    const sc1 = scene(m, R, { uhpCull });

    assert.ok(sc1.tiles.length < scRef.tiles.length * 0.78, `${sig}: expected tile reduction (${sc1.tiles.length} vs ${scRef.tiles.length})`);
    assert.ok(sc1.cones.length + sc1.cusps.length < (scRef.cones.length + scRef.cusps.length) * 0.78, `${sig}: expected cone+cusp reduction (${sc1.cones.length + sc1.cusps.length} vs ${scRef.cones.length + scRef.cusps.length})`);

    // Verify ZERO visible cones, cusps, or ideal dots from scRef were dropped!
    const p3 = [0, 0, 0];
    const hasPoint = (arr, f, p) => arr.some((x) => x.f === f && Math.hypot(x.p[0] - p[0], x.p[1] - p[1], x.p[2] - p[2]) < 1e-4 * Math.max(1, p[2]));
    for (const c of scRef.cones) {
      projectInto(G, c.p, p3);
      const r = coneR[c.f] || maxR;
      if (p3[2] * Math.exp(r) > 1.05 && p3[0] + p3[2] * Math.sinh(r) + 20 >= 0 && p3[0] - p3[2] * Math.sinh(r) - 20 <= G.W) {
        assert.ok(hasPoint(sc1.cones, c.f, c.p), `${sig}: visible cone f=${c.f} at sx=${p3[0].toFixed(1)}, k=${p3[2].toFixed(2)} missing`);
      }
    }
    for (const c of scRef.cusps) {
      projectInto(G, c.p, p3);
      const r = originR[c.f] || maxR;
      if (p3[2] * Math.exp(r) > 1.05 && p3[0] + p3[2] * Math.sinh(r) + 20 >= 0 && p3[0] - p3[2] * Math.sinh(r) - 20 <= G.W) {
        assert.ok(hasPoint(sc1.cusps, c.f, c.p), `${sig}: visible cusp f=${c.f} at sx=${p3[0].toFixed(1)}, k=${p3[2].toFixed(2)} missing`);
      }
    }
    for (const id of scRef.ideal) {
      const pt = projectIdeal(G, id.X);
      if (pt.atInf || (pt.rad >= 2.5 && pt.x >= -10 && pt.x <= G.W + 10)) {
        const found = sc1.ideal.some((x) => x.f === id.f && Math.abs(x.X[0] / x.X[2] - id.X[0] / id.X[2]) + Math.abs(x.X[1] / x.X[2] - id.X[1] / id.X[2]) < 1e-4);
        assert.ok(found, `${sig}: visible ideal f=${id.f} (atInf=${pt.atInf}, rad=${pt.rad}) missing`);
      }
    }

    // Explicit uhpViewport array API test
    setUhpViewport(null);
    const scExplicit = scene(makeModel(parseSignature(sig)), R, {
      uhpViewport: [-1.2, 1.2, 1 / G.S, G.y0 / G.S],
    });
    assert.ok(scExplicit.tiles.length < scRef.tiles.length, `${sig}: explicit uhpViewport should prune tiles`);
  }
  setUhpViewport(null);
});

test('the first still picture of the half-plane has every band that comes into it, however far its bands reach', () => {
  // (the first scene of a surface is walked before anything was measured on the screen: what it lacks stays away until
  // the next one. ooooooo has the farthest bands of the gallery, 3.2. A band is in the picture where a point of it is in
  // the pane and the plane has it 3 px wide there)
  const { viewport } = pick('ipad-chrome')[0], at = [0, 0, 0];
  for (const sig of ['ooooooo', 'oooo', '3333']) {
    const missing = []; let seen = 0, reach = 0;
    for (let k = 0; k < 8; k++) {
      const there = () => { const m = makeModel(parseSignature(sig)); shift(m, mul(rot(0.7 * k), tx(0.35 * k))); fence(m); return m; };
      const m = there(), feats = featuresOf(m), collar = rimsMapToCollar(rims(m, Object.fromEntries(feats.map((f) => [f.key, 0]))), feats), of = new Map(feats.map((f, i) => [f.key, i]));
      const G = chartGeom('uhp', viewport.width / 2, viewport.height, defaultUhpAngle(m)), R = viewRadius(G); reach = Math.max(...collar.map((c) => (c && c.reach) || 0)); const er = Math.exp(reach + 0.6);
      const copies = (sc) => [...sc.cones.map((c) => [c.f, c.T]), ...sc.rows.map((r) => [of.get('c' + r.c + (r.s === 0 ? '-' : r.s === 1 ? '+' : '')), r.F])].filter(([f, T]) => T && collar[f]), key = ([f, T]) => f + '|' + T.map((v) => Math.round(v * 100)).join();
      const shows = ([f, T]) => collar[f].some((q, i) => { if (i % 2) return false; projectInto(G, apply(T, q), at); return at[0] > 4 && at[0] < G.W - 4 && at[1] > 4 && at[1] < G.y0 - 4 && 2 * (collar[f].rib || 0.075) * at[2] >= 3; });
      setUhpViewport(null);
      const inIt = copies(scene(there(), Math.min(R, 5.5), { cache: false })).filter(shows);
      setUhpViewport({ W: G.W, H: G.H, cx: G.cx, y0: G.y0, S: G.S, cosA: G.cosA, sinA: G.sinA });
      try {
        const have = new Set(copies(scene(m, R, { uhpCull: { cosA: G.cosA, sinA: G.sinA, maxDen: Math.max(10, G.S * er), uMax: G.W / (2 * G.S) + er * 0.65 + 1.5 } })).map(key));
        seen += inIt.length; for (const c of inIt) if (!have.has(key(c))) missing.push(k);
      } finally { setUhpViewport(null); }
    }
    assert.ok(seen > 150, `${sig}: ${seen} bands in eight views`);
    assert.equal(missing.length, 0, `${sig}, whose bands reach ${reach.toFixed(1)}: ${missing.length} of the ${seen} bands in eight views are not in the scene (views ${missing.join(', ')})`);
  }
});

test('in every frame of a zoom the half-plane\'s walk has every band that stands in the picture, whatever the zoom went by in one frame', () => {
  // (what the pane measured of each band's reach was set aside in a frame that zoomed in by more than a hundredth, and the
  // estimate in its place, read off the least scale asked for, came out 0.8 short in a moving picture. So a copy whose
  // middle stood a hundred pixels out of the picture, with a band in it, went for that frame and came back: 16 % of white
  // on oo at his own view of Fri 11 Dec 2026, 22:04. The sweep of the zoom in tools/check.mjs found it)
  const { viewport: { width: W } } = pick('pixel-10')[0], at = [0, 0, 0];
  for (const sig of ['oo', 'ooo', 'oof', '3333']) {
    let seen = 0; const missing = [];
    for (let k = 0; k < 12; k++) {
      const there = () => { const m = makeModel(parseSignature(sig)); shift(m, mul(rot(0.7 * k), tx(0.22 * (k % 7)))); fence(m); return m; };
      const m = there(), feats = featuresOf(m), collar = rimsMapToCollar(rims(m, Object.fromEntries(feats.map((f) => [f.key, 0]))), feats), of = new Map(feats.map((f, i) => [f.key, i]));
      const reach = Math.max(...collar.map((c) => (c && c.reach) || 0)), from = Math.max(reach, ...collar.map((c) => (c ? frameReach(c) : 0))), er = Math.exp(reach + 0.6);
      const copies = (sc) => [...sc.cones.map((c) => [c.f, c.T]), ...sc.rows.map((r) => [of.get('c' + r.c + (r.s === 0 ? '-' : r.s === 1 ? '+' : '')), r.F])].filter(([f, T]) => T && collar[f]), key = ([f, T]) => f + '|' + T.map((v) => Math.round(v * 100)).join();
      for (const zoom of [1, 1.004, 1.02, 1.1, 1.3]) {
        const G = chartGeom('uhp', W, W, defaultUhpAngle(m), zoom), R = Math.min(7.4, viewRadius(G) + Math.max(0, reach - 0.65));
        const shows = ([f, T]) => collar[f].some((q, i) => { if (i % 2) return false; projectInto(G, apply(T, q), at); return at[0] > 4 && at[0] < G.W - 4 && at[1] > 4 && at[1] < Math.min(G.H, G.y0) - 4 && 2 * (collar[f].rib || 0.075) * at[2] >= 3; });
        setUhpViewport(null);
        const inIt = copies(scene(there(), R, { cache: false })).filter(shows);
        setUhpViewport({ W: G.W, H: G.H, cx: G.cx, y0: G.y0, S: G.S, cosA: G.cosA, sinA: G.sinA });
        try {
          // (as the page asks while the picture moves: page-scene.js)
          const sc = scene(m, R, { uhpCull: { cosA: G.cosA, sinA: G.sinA, maxDen: Math.max(10, (G.S * er) / 2.5), uMax: G.W / (2 * G.S) + er * 0.65 + 1.5, reach: from } }), have = new Set(copies(sc).map(key));
          seen += inIt.length; for (const c of inIt) if (!have.has(key(c))) missing.push(`${k} at ${zoom}`);
          const r = new Float64Array(feats.length).fill(from); setUhpCollarForTiles(sc.tiles, { maxR: from, coneR: r, originR: r, is2D: false });
        } finally { setUhpViewport(null); }
      }
    }
    assert.ok(seen > 300, `${sig}: ${seen} bands in sixty views`);
    assert.equal(missing.length, 0, `${sig}: ${missing.length} of the ${seen} bands in sight are not in the scene (views ${missing.slice(0, 6).join(', ')})`);
  }
});

// (Found on Sun 13 Dec 2026 in the sweep for his note of Fri 11 Dec, 22:04: 3333 in the Scrolls at zoom 2.5. The still painter
// left a figure out by its middle, 320 px outside the picture at most: a scroll that stood in the corner while the hand moved
// the picture was gone when it stopped.)
test('every figure that comes into the half-plane\'s still picture is drawn, at every zoom, however far outside its middle lies', async () => {
  const { uhpReachSeen } = await import('../src/chart.js'), { figuresFor, sizesFor } = await import('../src/commas.js');
  const { viewport } = pick('ipad-chrome')[0], at = [0, 0, 0]; let far = 0, seen = 0;
  for (const sig of ['3333', 'oo', '22222']) for (let k = 0; k < 4; k++) {
    const m = makeModel(parseSignature(sig)); shift(m, mul(rot(0.9 * k), tx(0.3 * k))); fence(m);
    const sc = scene(m, 4.2, { cache: false });
    for (const style of ['scrolls', 'drops']) {
      const figures = figuresFor(m, sizesFor(m, style), style).polys;
      for (const zoom of [1, 2.5, 4]) {
        const G = chartGeom('uhp', viewport.width / 2, viewport.height, defaultUhpAngle(m), zoom);
        for (const c of sc.cones) {
          const polys = figures[c.f]; if (!polys || !c.T) continue;
          if (!polys.some((poly) => poly.some((q) => { projectInto(G, apply(c.T, q), at); return at[0] > 2 && at[0] < G.W - 2 && at[1] > 2 && at[1] < G.y0 - 2; }))) continue;
          seen++; projectInto(G, apply(c.T, [0, 0, 1]), at); if (at[0] < -320 || at[0] > G.W + 320 || at[1] < -320) far++;
          assert.ok(uhpReachSeen(G, at[0], at[2], Math.acosh(Math.max(1, ...polys.flat().map((q) => q[2])))), `${sig}, ${style}, zoom ${zoom}: a figure whose middle is at (${at[0].toFixed(0)}, ${at[1].toFixed(0)})`);
        }
      }
    }
  }
  assert.ok(seen > 300 && far > 10, `${far} of the ${seen} figures in sight have their middle more than 320 px outside`);
  // (the painter of the still picture itself, with one figure that reaches 0.7: how many copies it draws)
  const { renderSceneContent } = await import('../src/chain-gl-layers.js'), { buildCommaMeshData } = await import('../src/chain-gl-geom.js'), { lone, lift } = await import('../src/motifs.js');
  assert.ok(buildCommaMeshData);
  const G = chartGeom('uhp', 900, 900, 0, 2.5), polys = lone('scrolls', 0.7).fill.map((poly) => lift(poly, 'H')), reach = Math.acosh(Math.max(...polys.flat().map((q) => q[2])));
  const drawn = (x, up) => {
    // (the copy whose middle stands at x px across and `up` px over the rim)
    const u = (x - G.cx) / G.S, v = up / G.S, r2 = u * u + v * v, p = [u / v, (r2 - 1) / (2 * v), (r2 + 1) / (2 * v)], d = Math.hypot(p[0], p[1]), a = Math.atan2(p[1], p[0]), T = mul(rot(a), tx(Math.asinh(d)));
    projectInto(G, apply(T, [0, 0, 1]), at); assert.ok(Math.abs(at[0] - x) < 0.1 && Math.abs(at[2] - up) < 0.1);
    let n = 0; const gl = new Proxy({}, { get: (_t, k) => (k === 'drawArraysInstanced' ? (_m, _f, _c, count) => { n += count; } : typeof k === 'string' && /^[A-Z_0-9]+$/.test(k) ? 1 : () => {}) });
    renderSceneContent({ gl, _frame: {}, _sceneRes: {}, _rimByF: [], _p3: [0, 0, 0], instVbo: {}, loInstVbo: {}, instBuf: new Float32Array(90), loInstBuf: new Float32Array(90), ensureInstCap() {}, setChartUniforms() {}, bindCommaInstAttrib() {}, commaP: { prog: {}, u: {} }, getCommaEntry: () => ({ hi: { vertCount: 3 }, lo: null, maxR: reach }) },
      { W: 900, H: 900, targetW: 900, targetH: 900, fboDpr: 1, G, isEuclid: false, ground: '#172220', edge: '#0c1211', dark: true, collar: [], byF: [[{ f: 0, T, p: apply(T, [0, 0, 1]) }]], colors: ['#0072b2'], selC: new Set(), n: 1, commas: { polys: [polys], frames: [[1, 0, 0, 0, 1, 0, 0, 0, 1]], size: [0.7] }, drawGround: false, drawCones: false, drawLines: false });
    return n;
  };
  const side = 850 * Math.sinh(reach);
  assert.deepEqual([drawn(-0.95 * side, 850), drawn(-1.05 * side, 850), drawn(400, 0.9 * G.y0 * Math.exp(reach)), drawn(400, 1.1 * G.y0 * Math.exp(reach))], [1, 0, 1, 0], `to ${side.toFixed(0)} px beside the picture, and as far over it as its foot still comes in`);
});

// (Found on Sun 13 Dec 2026, the zoom sweep with Decompose on: a band of oo ended in the middle of the picture, 16 % of white
// in a square, as a pinch came to 1.105, and was whole again at rest. A moving picture leaves out copies two and a half times
// as large as a still one does, and the reach of the bands was worked out of that limit.)
test('the half-plane\'s moving scene has every band in sight, as the still one has: the reach the page names is the reach it goes by', () => {
  const { viewport } = pick('ipad-chrome')[0], at = [0, 0, 0];
  for (const sig of ['oo', 'ooo', '3333']) {
    const missing = []; let seen = 0, lost = 0;
    for (let k = 0; k < 6; k++) for (const zoom of [1, 1.4]) {
      const m = makeModel(parseSignature(sig)); shift(m, mul(rot(0.7 * k), tx(0.35 * k))); fence(m);
      const feats = featuresOf(m), collar = rimsMapToCollar(rims(m, Object.fromEntries(feats.map((f) => [f.key, 0]))), feats), of = new Map(feats.map((f, i) => [f.key, i]));
      const G = chartGeom('uhp', viewport.width / 2, viewport.height, defaultUhpAngle(m), zoom), R = viewRadius(G), reach = Math.max(...collar.map((c) => (c && c.reach) || 0)), er = Math.exp(reach + 0.6);
      const copies = (sc) => [...sc.cones.map((c) => [c.f, c.T]), ...sc.rows.map((r) => [of.get('c' + r.c + (r.s === 0 ? '-' : r.s === 1 ? '+' : '')), r.F])].filter(([f, T]) => T && collar[f]), key = ([f, T]) => f + '|' + T.map((v) => Math.round(v * 100)).join();
      const shows = ([f, T]) => collar[f].some((q, i) => { if (i % 2) return false; projectInto(G, apply(T, q), at); return at[0] > 4 && at[0] < G.W - 4 && at[1] > 4 && at[1] < G.y0 - 4 && 2 * (collar[f].rib || 0.075) * at[2] >= 3; });
      const walk = (more) => new Set(copies(scene(m, R, { cache: false, uhpCull: { cosA: G.cosA, sinA: G.sinA, maxDen: Math.max(10, (G.S * er) / 2.5), uMax: G.W / (2 * G.S) + er * 0.65 + 1.5, ...more } })).map(key));
      setUhpViewport(null); const inIt = copies(scene(m, Math.min(R, 4.8), { cache: false })).filter(shows);
      setUhpViewport({ W: G.W, H: G.H, cx: G.cx, y0: G.y0, S: G.S, cosA: G.cosA, sinA: G.sinA });
      try { const told = walk({ reach }), untold = walk({}); for (const c of inIt) { seen++; if (!told.has(key(c))) missing.push(`view ${k}, zoom ${zoom}`); if (!untold.has(key(c))) lost++; } } finally { setUhpViewport(null); }
    }
    assert.ok(seen > 60, `${sig}: ${seen} bands in twelve views`);
    assert.equal(missing.length, 0, `${sig}: ${missing.length} of the ${seen} bands in sight are not in the moving scene (${missing.slice(0, 4).join('; ')})`);
    if (sig === 'oo') assert.ok(lost > 0, 'worked out of the limit of size, some were left out');
  }
});

test('UHP frustum pruning preserves the full central core (r < 2.6) under 30° rotation on 23i', () => {
  const m = makeModel(parseSignature('23i'));
  const G = chartGeom('uhp', 798, 725, defaultUhpAngle(m));
  const R = viewRadius(G);
  const er = Math.exp(1.6 + 0.6);
  const uhpCull = {
    cosA: G.cosA,
    sinA: G.sinA,
    maxDen: Math.max(10, G.S * er),
    uMax: G.W / (2 * G.S) + er * 0.65 + 1.5,
  };
  setUhpViewport({
    W: G.W, H: G.H, cx: G.cx, y0: G.y0, S: G.S, cosA: G.cosA, sinA: G.sinA,
    xMin: -G.cx / G.S, xMax: (G.W - G.cx) / G.S, yMin: 0, yMax: G.y0 / G.S,
  });
  try {
    const sc0 = scene(m, R, { uhpCull });
    const A = Math.PI / 6;
    for (let i = 0; i < 10; i++) {
      shift(m, rot(A / 10));
      fence(m);
      scene(m, R, { uhpCull });
    }
    const sc1 = scene(m, R, { uhpCull });
    const cA = Math.cos(A), sA = Math.sin(A);
    const near0 = sc0.cones.filter((c) => c.p[2] < Math.cosh(2.6));
    assert.ok(near0.length >= 20, `expected >=20 central cones, got ${near0.length}`);
    let worst = 0;
    for (const c of near0) {
      const want = [c.p[0] * cA - c.p[1] * sA, c.p[0] * sA + c.p[1] * cA, c.p[2]];
      let best = Infinity;
      for (const q of sc1.cones) {
        if (q.f !== c.f) continue;
        const d = Math.acosh(Math.max(1, q.p[2] * want[2] - q.p[0] * want[0] - q.p[1] * want[1]));
        if (d < best) best = d;
      }
      if (best > worst) worst = best;
    }
    assert.ok(worst < 1e-6, `expected all central cones (r<2.6) to match after 30° turn, worst=${worst}`);
  } finally {
    setUhpViewport(null);
  }
});

test('uhpCull.marksOnly prunes sub-pixel UHP dust on *642 while keeping all visible marks (even with cached collarR)', () => {
  const m = makeModel(parseSignature('*642'));
  const G = chartGeom('uhp', 1280, 800, defaultUhpAngle(m));
  const R = viewRadius(G);
  setUhpViewport({
    W: G.W, H: G.H, cx: G.cx, y0: G.y0, S: G.S, cosA: G.cosA, sinA: G.sinA,
    xMin: -G.cx / G.S, xMax: (G.W - G.cx) / G.S, yMin: 0, yMax: G.y0 / G.S,
  });
  try {
    const erFull = Math.exp(1.6 + 0.6);
    const fullCull = { cosA: G.cosA, sinA: G.sinA, maxDen: Math.max(10, G.S * erFull), uMax: G.W / (2 * G.S) + erFull * 0.65 + 1.5 };
    const scFull = scene(m, R, { uhpCull: fullCull });
    // Simulate a previously cached Voronoi collar radius on geo to verify marksOnly still takes precedence
    setUhpCollarForTiles(scFull.tiles, { maxR: 1.4, coneR: new Float64Array(0), originR: new Float64Array(0), is2D: false, hasWeave: false });

    const erMarks = Math.exp(0.12 + 0.15);
    const marksCull = { cosA: G.cosA, sinA: G.sinA, maxDen: Math.max(10, (G.S * erMarks) / 6.5), uMax: G.W / (2 * G.S) + erMarks * 0.65 + 1.5, marksOnly: true };
    const scMarks = scene(m, R, { uhpCull: marksCull });

    assert.ok(scMarks.tiles.length < scFull.tiles.length * 0.35, `expected major tile cut (${scMarks.tiles.length} vs ${scFull.tiles.length})`);
    assert.ok(scMarks.corners.length < scFull.corners.length * 0.25, `expected major corner cut (${scMarks.corners.length} vs ${scFull.corners.length})`);
    assert.ok(scMarks.corners.length >= 20, `expected visible corners preserved, got ${scMarks.corners.length}`);

    // Every visible mark (k >= 11.25 px, inside viewport) from scFull must appear in scMarks
    const p3 = [0, 0, 0];
    let checked = 0;
    for (const c of scFull.corners) {
      projectInto(G, c.p, p3);
      if (p3[2] >= 11.25 && p3[0] >= 0 && p3[0] <= G.W && p3[1] >= 0 && p3[1] <= G.y0) {
        checked++;
        const found = scMarks.corners.some((q) => q.k === c.k && dist(q.p, c.p) < 1e-4);
        assert.ok(found, `visible *642 corner k=${c.k} at sx=${p3[0].toFixed(1)}, k=${p3[2].toFixed(1)} missing under marksOnly`);
      }
    }
    assert.ok(checked >= 15, `expected >=15 visible corners checked, got ${checked}`);
  } finally {
    setUhpViewport(null);
  }
});

test('a walk for the marks alone, over another painter\'s moving half-plane, has every mark that shows and throws out none of the whole picture\'s copies', () => {
  // (page-scene.js, marksAlone: without a set of its own the first frame of a drag over 237 threw out thousands of copies
  // one by one, and the picture that stood when the hand let go walked them all again)
  const { viewport } = pick('ipad-chrome')[0], at = [0, 0, 0];
  for (const sig of ['237', '*237', '3333', '23i']) {
    const m = makeModel(parseSignature(sig)), G = chartGeom('uhp', viewport.width / 2, viewport.height, defaultUhpAngle(m)), R = viewRadius(G);
    const cull = (reach, over, more) => { const er = Math.exp(reach); return { uhpCull: { cosA: G.cosA, sinA: G.sinA, maxDen: Math.max(10, (G.S * er) / over), uMax: G.W / (2 * G.S) + er * 0.65 + 1.5, ...more } }; };
    const whole = () => scene(m, R, cull(2.2, 1)), marks = () => scene(m, R, cull(0.27, 8, { marksOnly: true, apart: true })), spent = (f) => { const was = { ...protoStats }, sc = f(); return { sc, out: protoStats.evictedTiles - was.evictedTiles, again: protoStats.reusedTiles - was.reusedTiles, anew: protoStats.fullRebuilds - was.fullRebuilds }; };
    setUhpViewport({ W: G.W, H: G.H, cx: G.cx, y0: G.y0, S: G.S, cosA: G.cosA, sinA: G.sinA });
    try {
      const all = whole().tiles.length, first = spent(marks);
      assert.equal(first.out, 0, `${sig}: ${first.out} of ${all} copies thrown out by the first walk for the marks`);
      assert.ok(first.sc.tiles.length < all * 0.5, `${sig}: ${first.sc.tiles.length} copies walked for the marks, ${all} for the picture`);
      for (let i = 0; i < 10; i++) { shift(m, tx(0.02)); const step = spent(marks); assert.equal(step.anew, 0, `${sig}: frame ${i} walks them afresh`); }
      const got = marks(), back = spent(whole);
      assert.equal(back.anew, 0, `${sig}: the picture that stands again is walked from nothing`);
      assert.ok(back.again > all * 0.6, `${sig}: ${back.again} of its ${all} copies were still there`);
      let seen = 0;
      for (const [name, same] of [['cones', (a, b) => a.f === b.f], ['corners', (a, b) => a.k === b.k]]) for (const c of back.sc[name]) {
        projectInto(G, c.p, at);
        if (!(at[2] >= 11.25 && at[0] >= 0 && at[0] <= G.W && at[1] >= 0 && at[1] <= G.y0)) continue;
        seen++; assert.ok(got[name].some((q) => same(q, c) && dist(q.p, c.p) < 1e-4), `${sig}: a mark at (${at[0].toFixed(0)}, ${at[1].toFixed(0)}) is missing`);
      }
      assert.ok(seen >= 20, `${sig}: ${seen} marks in sight`);
    } finally { setUhpViewport(null); }
  }
});

test('tilesAroundPoint and playableNearH match full scene() locally in < 180 tiles across *642, 3333, 23i, 3*4', () => {
  for (const sig of ['*642', '3333', '23i', '3*4']) {
    const m = makeModel(parseSignature(sig));
    const scRef = scene(m, 3.6, { cache: false });
    const probes = [
      [0, 0, 1],
      apply(tx(1.1), [0, 0, 1]),
      apply(mul(rot(1.2), tx(1.8)), [0, 0, 1]),
    ];
    for (const pt of probes) {
      const reach = 0.45;
      const localTiles = tilesAroundPoint(m.geo, pt, reach + 0.35, 320);
      assert.ok(Array.isArray(localTiles) && localTiles.length > 0 && localTiles.length < 180, `${sig}: unexpected local tile count ${localTiles && localTiles.length}`);
      const loc = playableNearH(m, pt, reach);
      assert.ok(loc, `${sig}: playableNearH returned null`);

      for (const c of scRef.cones) {
        if (dist(c.p, pt) < reach - 1e-3) {
          assert.ok(loc.cones.some((q) => q.f === c.f && dist(q.p, c.p) < 1e-4), `${sig}: missing local cone f=${c.f}`);
        }
      }
      for (const c of scRef.corners) {
        if (!c.ideal && dist(c.p, pt) < reach - 1e-3) {
          assert.ok(loc.corners.some((q) => q.k === c.k && dist(q.p, c.p) < 1e-4), `${sig}: missing local corner k=${c.k}`);
        }
      }
      for (const id of scRef.ideal) {
        if (horoDist(pt, id.X) < reach - 0.05) {
          assert.ok(
            loc.ideal.some((q) => q.f === id.f && Math.abs(q.X[0] / q.X[2] - id.X[0] / id.X[2]) + Math.abs(q.X[1] / q.X[2] - id.X[1] / id.X[2]) < 1e-4),
            `${sig}: missing local cusp ideal f=${id.f}`,
          );
        }
      }
    }
  }
});

test('scaleCull prunes sub-pixel tiles/edges/cones early on *238, 237, *23i without dropping visible features', () => {
  const scaleCull = { Rpx: 260, kMin: 1.5, segKMin: 1.0 };
  const R = 7.4;
  for (const sig of ['*238', '237', '*23i']) {
    for (const cache of [false, true]) {
      const mFull = makeModel(parseSignature(sig));
      const mCull = makeModel(parseSignature(sig));
      const scFull = scene(mFull, R, { cache });
      const scCull = scene(mCull, R, { cache, scaleCull });

      assert.ok(
        scCull.tiles.length < scFull.tiles.length * 0.65,
        `${sig} (cache=${cache}): expected major tile reduction (${scCull.tiles.length} vs ${scFull.tiles.length})`,
      );
      assert.ok(
        scCull.segs.length <= scFull.segs.length * 0.65,
        `${sig} (cache=${cache}): expected major seg reduction (${scCull.segs.length} vs ${scFull.segs.length})`,
      );

      for (const c of scFull.cones) {
        if (scaleCull.Rpx / (1 + c.p[2]) >= scaleCull.kMin + 0.05) {
          assert.ok(
            scCull.cones.some((q) => q.f === c.f && dist(q.p, c.p) < 1e-6),
            `${sig} (cache=${cache}): missing visible cone f=${c.f} at z=${c.p[2].toFixed(2)}`,
          );
        }
      }
      for (const c of scFull.corners) {
        if (!c.ideal && scaleCull.Rpx / (1 + c.p[2]) >= scaleCull.kMin + 0.05) {
          assert.ok(
            scCull.corners.some((q) => q.k === c.k && dist(q.p, c.p) < 1e-6),
            `${sig} (cache=${cache}): missing visible corner k=${c.k} at z=${c.p[2].toFixed(2)}`,
          );
        }
      }
      for (const s of scFull.segs) {
        const kMax = Math.max(scaleCull.Rpx / (1 + s[0][2]), scaleCull.Rpx / (1 + s[1][2]));
        if (kMax >= scaleCull.segKMin + 0.05) {
          assert.ok(
            scCull.segs.some((q) => dist(q[0], s[0]) + dist(q[1], s[1]) < 1e-6),
            `${sig} (cache=${cache}): missing visible seg (kMax=${kMax.toFixed(2)})`,
          );
        }
      }
    }
  }
});

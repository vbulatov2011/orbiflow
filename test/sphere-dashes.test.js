import test from 'node:test';
import assert from 'node:assert/strict';
import { defaultSphere, sceneSphere } from '../src/sphere.js';
import { I3, mul, apply } from '../src/vendor/sym/geom.js';
import {
  SPHERE_CHARTS,
  sphereChartGeom,
  peirceLiftCurve,
  peirceToS2,
  peirceVisibleTiles,
  projectSphereInto,
  unprojectSphere,
} from '../src/sphere-chart.js';
import {
  sphereDashBucket,
  sphereDashSpec,
  buildCircleDashArcs,
  sliceLiftedPeirceDashes,
} from '../src/sphere-dashes.js';
import { createSpherePainter } from '../src/disc-paint-sphere.js';

const rotX = (a) => { const c = Math.cos(a), s = Math.sin(a); return [1, 0, 0, 0, c, -s, 0, s, c]; };
const rotY = (a) => { const c = Math.cos(a), s = Math.sin(a); return [c, 0, s, 0, 1, 0, -s, 0, c]; };
const rotZ = (a) => { const c = Math.cos(a), s = Math.sin(a); return [c, -s, 0, s, c, 0, 0, 0, 1]; };

const ROTATIONS = [
  mul(rotX(0.73), rotY(-0.51)),
  mul(rotZ(1.19), rotX(0.42)),
  mul(rotY(1.48), rotZ(-0.85)),
  mul(rotX(-0.98), mul(rotY(0.61), rotZ(2.14))),
  mul(rotZ(-2.37), rotX(1.57)), // pushes normals near |n_z| = 0.9
];

const SPHERE_MIRROR_AND_GLIDE_SIGS = [
  '*532', '*432', '*332', '3*2',
  '*', '*22', '*55', '2*', '3*', '*222', '*225', '2*2', '2*3',
  'x', '2x', '3x',
];

const dist3 = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const transp3 = (M) => [M[0], M[3], M[6], M[1], M[4], M[7], M[2], M[5], M[8]];

test('sceneSphere mirror and glide great-circle bases & samples transform rigidly under SO(3)', () => {
  for (const sig of SPHERE_MIRROR_AND_GLIDE_SIGS) {
    const st0 = defaultSphere(sig);
    st0.view = I3.slice();
    const canon = sceneSphere(st0);
    assert.ok(canon.mirrors.length + canon.glides.length > 0, `${sig} has mirrors or glides`);

    for (let ri = 0; ri < ROTATIONS.length; ri++) {
      const V = ROTATIONS[ri];
      const stR = defaultSphere(sig);
      stR.view = V.slice();
      const rot = sceneSphere(stR);
      assert.equal(rot.mirrors.length, canon.mirrors.length, `${sig} mirror count`);
      assert.equal(rot.glides.length, canon.glides.length, `${sig} glide count`);

      for (const [listA, listB, label] of [
        [canon.mirrors, rot.mirrors, 'mirror'],
        [canon.glides, rot.glides, 'glide'],
      ]) {
        for (let i = 0; i < listA.length; i++) {
          const a = listA[i], b = listB[i];
          assert.ok(dist3(apply(V, a.n), b.n) < 1e-12, `${sig} ${label}[${i}] normal rigid at rot ${ri}`);
          assert.ok(dist3(apply(V, a.e1), b.e1) < 1e-12, `${sig} ${label}[${i}] e1 rigid at rot ${ri}`);
          assert.ok(dist3(apply(V, a.e2), b.e2) < 1e-12, `${sig} ${label}[${i}] e2 rigid at rot ${ri}`);
          assert.equal(b.pts.length, a.pts.length);
          for (let k = 0; k < a.pts.length; k++) {
            assert.ok(dist3(apply(V, a.pts[k]), b.pts[k]) < 1e-12, `${sig} ${label}[${i}].pts[${k}] rigid at rot ${ri}`);
          }
        }
      }
    }
  }
});

test('sphereDashSpec & buildCircleDashArcs: antipodal symmetry, rotation invariance, zoom invariance, and globe foreshortening', () => {
  for (const rpx of [180, 208, 420, 508]) {
    for (const kind of ['mirror', 'glide']) {
      const spec = sphereDashSpec(rpx, kind);
      assert.equal(spec.count % 4, 0, `rpx=${rpx} ${kind} count=${spec.count} is a multiple of 4`);
      assert.ok(Math.abs(spec.count * spec.period - 2 * Math.PI) < 1e-12);
    }
  }

  // Exact antipodal symmetry: -p has a matching dash endpoint pair
  const st0 = defaultSphere('*532');
  st0.view = I3.slice();
  const canon = sceneSphere(st0);
  const spec = sphereDashSpec(420, 'mirror');
  const arcs0 = buildCircleDashArcs(canon.mirrors[0], spec);
  assert.equal(arcs0.length, spec.count);
  const half = spec.count / 2;
  for (let i = 0; i < half; i++) {
    const [a0, b0] = arcs0[i];
    const [a1, b1] = arcs0[i + half];
    assert.ok(dist3([-a0[0], -a0[1], -a0[2]], a1) < 1e-12);
    assert.ok(dist3([-b0[0], -b0[1], -b0[2]], b1) < 1e-12);
  }

  // Rotation invariance: rotating the circle rotates every dash endpoint rigidly
  const V = ROTATIONS[0];
  const stR = defaultSphere('*532');
  stR.view = V.slice();
  const rot = sceneSphere(stR);
  const arcsR = buildCircleDashArcs(rot.mirrors[0], spec);
  for (let i = 0; i < arcs0.length; i++) {
    assert.ok(dist3(apply(V, arcs0[i][0]), arcsR[i][0]) < 1e-12);
    assert.ok(dist3(apply(V, arcs0[i][1]), arcsR[i][1]) < 1e-12);
  }

  // Zoom invariance: zoom 0.7 vs zoom 4.0 keeps exact same RpxBase and dash bucket
  const g07 = sphereChartGeom('globe', 1376, 894, null, 0.7);
  const g40 = sphereChartGeom('globe', 1376, 894, null, 4.0);
  assert.equal(sphereDashBucket(g07.RpxBase), sphereDashBucket(g40.RpxBase));
  assert.equal(sphereDashSpec(g07.RpxBase, 'mirror'), sphereDashSpec(g40.RpxBase, 'mirror'));

  // Globe foreshortening: equatorial dash rotated from front center (z=1) to 60 deg tilt (z=0.5) foreshortens by cos(60)=0.5
  const eqCircle = { n: [0, 1, 0], e1: [0, 0, 1], e2: [1, 0, 0] };
  const eqSpec = sphereDashSpec(420, 'mirror');
  const eqArcs = buildCircleDashArcs(eqCircle, eqSpec);
  const [pA, pB] = eqArcs[0]; // centered at (0, 0, 1)
  const frontLen = Math.hypot(pB[0] - pA[0], pB[1] - pA[1]);
  const R60 = rotY(Math.PI / 3);
  const qA = apply(R60, pA), qB = apply(R60, pB);
  const tiltLen = Math.hypot(qB[0] - qA[0], qB[1] - qA[1]);
  const ratio = tiltLen / frontLen;
  assert.ok(Math.abs(ratio - 0.5) < 0.02, `expected foreshortening ratio ~0.5, got ${ratio}`);
});

test('sliceLiftedPeirceDashes recovers identical canonical S^2 dash endpoints across rotations', () => {
  const spec = sphereDashSpec(420, 'mirror');
  const gSpec = sphereDashSpec(420, 'glide');
  for (const sig of ['*532', '*432', '*222', '*', 'x']) {
    const st1 = defaultSphere(sig);
    st1.view = ROTATIONS[0].slice();
    const sc1 = sceneSphere(st1);
    const st2 = defaultSphere(sig);
    st2.view = ROTATIONS[3].slice();
    const sc2 = sceneSphere(st2);

    const isGlide = sig === 'x';
    const c1 = isGlide ? sc1.glides[0] : sc1.mirrors[0];
    const c2 = isGlide ? sc2.glides[0] : sc2.mirrors[0];
    const sp = isGlide ? gSpec : spec;
    const l1 = peirceLiftCurve(c1.pts, true, false);
    const l2 = peirceLiftCurve(c2.pts, true, false);
    const d1 = sliceLiftedPeirceDashes(l1, c1, sp);
    const d2 = sliceLiftedPeirceDashes(l2, c2, sp);
    assert.ok(d1 && d1.polylines.length >= sp.count * 0.5, `${sig} Peirce dashes emitted`);
    assert.ok(d2 && d2.polylines.length >= sp.count * 0.5, `${sig} rotated Peirce dashes emitted`);

    // Unproject true dash endpoints (excluding open wave tile-cut start/end vertices) back to canonical body space
    const Vt1 = transp3(st1.view), Vt2 = transp3(st2.view);
    const nearCut = (u, v, l) => l.kind === 'wave' && (
      Math.hypot(u - l.pts[0][0], v - l.pts[0][1]) < 1e-6
      || Math.hypot(u - l.pts[l.pts.length - 1][0], v - l.pts[l.pts.length - 1][1]) < 1e-6
    );
    const bodyPts = (polylines, l, Vt) => {
      const out = [];
      for (const poly of polylines) {
        for (const idx of [0, poly.length - 2]) {
          if (nearCut(poly[idx], poly[idx + 1], l)) continue;
          out.push(apply(Vt, peirceToS2(poly[idx], poly[idx + 1])));
        }
      }
      return out;
    };
    const b1 = bodyPts(d1.polylines, l1, Vt1);
    const b2 = bodyPts(d2.polylines, l2, Vt2);
    let maxNearest = 0;
    for (const p of b1) {
      let best = Infinity;
      for (const q of b2) {
        const d = dist3(p, q);
        if (d < best) best = d;
      }
      if (best > maxNearest) maxNearest = best;
    }
    assert.ok(maxNearest < 1e-4, `${sig} Peirce dash endpoints agree in body space across rotations (maxDist=${maxNearest.toFixed(7)})`);
  }
});

test('2D sphere painters stroke body-fixed dashes with empty setLineDash across all 5 charts and all spherical prints', () => {
  const PrevPath2D = globalThis.Path2D;
  const strokedPaths = [];
  class MockPath2D {
    constructor() { this.subs = []; this._cur = null; }
    moveTo(x, y) { this._cur = [[x, y]]; this.subs.push(this._cur); }
    lineTo(x, y) { if (!this._cur) { this._cur = [[x, y]]; this.subs.push(this._cur); } else this._cur.push([x, y]); }
    arc() {}
    rect() {}
    closePath() { this._cur = null; }
  }
  globalThis.Path2D = MockPath2D;

  try {
    const painter = createSpherePainter();
    const makeCtx = () => {
      const nonEmptyDashes = [];
      let curDash = [];
      const strokes = [];
      const ctx = {
        lineWidth: 1,
        lineJoin: 'miter',
        lineCap: 'butt',
        strokeStyle: '',
        fillStyle: '',
        globalAlpha: 1,
        font: '',
        textAlign: 'center',
        textBaseline: 'middle',
        _stack: [],
        save() { this._stack.push({ dash: curDash.slice(), cap: this.lineCap }); },
        restore() { const s = this._stack.pop(); if (s) { curDash = s.dash; this.lineCap = s.cap; } },
        setLineDash(arr) { curDash = Array.from(arr || []); if (curDash.length > 0) nonEmptyDashes.push(curDash.slice()); },
        getLineDash() { return curDash.slice(); },
        setTransform() {},
        beginPath() {},
        moveTo() {},
        lineTo() {},
        quadraticCurveTo() {},
        bezierCurveTo() {},
        arc() {},
        rect() {},
        closePath() {},
        clip() {},
        clearRect() {},
        fillRect() {},
        fill() {},
        fillText() {},
        measureText(t) { return { width: String(t || '').length * 7 }; },
        createRadialGradient() { return { addColorStop() {} }; },
        stroke(p) { if (p && p.subs) strokes.push({ subs: p.subs, dash: curDash.slice(), cap: this.lineCap }); },
      };
      return { ctx, nonEmptyDashes, strokes };
    };

    const W = 1376, H = 894, cx = W / 2, cy = H / 2;
    const baseOpts = {
      ground: '#172220', edge: '#070b0b', ink: '#eef7f4', dark: true,
      isFluid: true, marksOff: false, commaStats: { round: 0, plain: 0, maxSpanFrac: 0 },
      markStats: { n: {}, big: {}, dots: 0 },
    };

    for (const sig of ['*532', 'x']) {
      const st = defaultSphere(sig);
      const scS = sceneSphere(st);
      const canon = sceneSphere({ ...st, view: I3.slice() });
      const o = {
        kind: 'S', scene: scS, sphereView: st.view, colors: ['#0072B2'],
        names: [], collar: [], sel: { cones: new Set() }, zoom: 1,
      };

      // 1. 2D Globe
      {
        const { ctx, nonEmptyDashes, strokes } = makeCtx();
        const G = sphereChartGeom('globe', W, H, null, 1);
        painter.paintSphereGlobe(ctx, { o, scS, viewS: st.view, nS: 1, W, H, cx, cy, Rpx: G.Rpx, collarWmax: () => 12, ...baseOpts });
        assert.equal(nonEmptyDashes.length, 0, `${sig} globe 2D never uses setLineDash`);
        assert.ok(strokes.some((s) => s.subs.length > 8 && s.cap === 'butt'), `${sig} globe 2D emits dashed subpaths`);
      }

      // 2. GL Overlay on Globe
      {
        const { ctx, nonEmptyDashes, strokes } = makeCtx();
        const G = sphereChartGeom('globe', W, H, null, 1);
        painter.paintSphereGLOverlay(ctx, {
          o, refSc: canon, useViewOnRef: true, viewS: st.view, nS: 1, sphereChart: 'globe', G: null,
          W, H, cx, cy, Rpx: G.Rpx, dark: true, ground: baseOpts.ground, edge: baseOpts.edge, ink: baseOpts.ink,
          skipMarksDraw: false, hasNamesS: false, commaStats: baseOpts.commaStats, markStats: baseOpts.markStats,
        });
        assert.equal(nonEmptyDashes.length, 0, `${sig} globe GL overlay never uses setLineDash`);
        assert.ok(strokes.some((s) => s.subs.length > 8 && s.cap === 'butt'), `${sig} globe GL overlay emits dashed subpaths`);
      }

      // 3. Projected charts: stereo, peirce, projdisc, lambert
      for (const chart of SPHERE_CHARTS) {
        if (chart === 'globe') continue;
        const { ctx, nonEmptyDashes, strokes } = makeCtx();
        const G = sphereChartGeom(chart, W, H, null, 1);
        painter.paintSphereProjected(ctx, G, o, baseOpts);
        assert.equal(nonEmptyDashes.length, 0, `${sig} ${chart} never uses setLineDash`);
        assert.ok(strokes.some((s) => s.subs.length > 8 && s.cap === 'butt'), `${sig} ${chart} emits dashed subpaths`);
        strokedPaths.push(`${sig}/${chart}:${strokes.reduce((n, s) => n + s.subs.length, 0)}`);
      }
    }
    assert.ok(strokedPaths.length >= 8);
  } finally {
    globalThis.Path2D = PrevPath2D;
  }
});

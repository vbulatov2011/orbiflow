// Cut label class (n-1214-131724): every chart that chooses a fresh copy
// of a name on each draw. Five spherical charts, both rendering paths,
// and all four projected Euclidean charts. The plane and H carry tags
// with the camera instead. Exercise marks off, as in the laptop report.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createFeatureLabelTracker } from '../src/feature-label-jump.js';
import { createSpherePainter } from '../src/disc-paint-sphere.js';
import { createEuclidDrawer } from '../src/euclid-draw.js';
import { computeCameraFidelityMotion } from '../src/fidelity-math.js';
import { makeModel, parseSignature, applyView } from '../src/model.js';
import { sceneSphere } from '../src/sphere.js';
import { I3, mul } from '../src/vendor/sym/geom.js';
import { SPHERE_CHARTS, sphereChartGeom } from '../src/sphere-chart.js';
import { EUCLID_CHARTS, euclidChartGeom } from '../src/euclid-chart.js';
import { pick } from '../tools/lib/devices.mjs';

const { width: W, height: H } = pick('laptop')[0].viewport;

function canvas() {
  const painted = new Map();
  const noop = () => {};
  const ctx = new Proxy({
    measureText: () => ({ width: 24 }),
    fillText: (text, x, y) => painted.set(text, [x, y - 0.5]),
    createRadialGradient: () => ({ addColorStop: noop }),
  }, { get: (o, k) => o[k] ?? noop });
  return { ctx, painted };
}

test('432 slow turn from the reported pose: the meter sees the jump in the actual text coordinates', () => {
  const model = makeModel(parseSignature('432'));
  assert.ok(applyView(model, '0.599012_0.0165432_0.3628138_0.7136365'));
  const names = ['A', 'B', 'C'], colors = ['#123', '#456', '#789'];
  const refSc = sceneSphere({ ...model.st, view: I3 });
  for (const chart of SPHERE_CHARTS) for (const gl of [true, false]) {
    const tracker = createFeatureLabelTracker(), painter = createSpherePainter(tracker);
    const G = sphereChartGeom(chart, W, H);
    const { ctx, painted } = canvas();
    let before = new Map(), prev = model.st.view, count = 0;
    for (let i = 0; i <= 80; i++) {
      const s = Math.sin(i * 0.02), c = Math.cos(i * 0.02);
      const view = mul([c, 0, s, 0, 1, 0, -s, 0, c], model.st.view);
      const scene = sceneSphere({ ...model.st, view });
      const o = { scene, sphereView: view, names, colors, collar: [], marks: false };
      const opts = { o, W, H, cx: G.cx, cy: G.cy, Rpx: G.Rpx, nS: names.length, viewS: view, isFluid: true, marksOff: true };
      tracker.begin('S', chart, W, H);
      painted.clear();
      if (gl) painter.paintSphereGLOverlay(ctx, { ...opts, sphereChart: chart, G, refSc, useViewOnRef: true, skipMarksDraw: true, hasNamesS: true });
      else if (chart === 'globe') painter.paintSphereGlobe(ctx, { ...opts, scS: scene });
      else painter.paintSphereProjected(ctx, G, o, opts);
      const { speedPx } = computeCameraFidelityMotion({ kind: 'S', chart, W, H, sphereView: view, prevSphereView: prev });
      const event = tracker.take(speedPx);
      let max = 0;
      for (const [name, [x, y]] of painted) {
        const old = before.get(name);
        if (old) max = Math.max(max, Math.hypot(x - old[0], y - old[1]));
      }
      if (max > 100) {
        assert.ok(event, chart + ' / ' + (gl ? 'GL' : '2D') + ' / ' + i + ' moved ' + max);
        assert.equal(event.px, max);
        assert.ok(event.meanStepPx < 30);
        count++;
      } else assert.equal(event, null);
      prev = view;
      before = new Map(painted);
    }
    assert.ok(count > 0, chart + ' / ' + (gl ? 'GL' : '2D'));
  }
});

test('all projected Euclidean charts expose a switch between nearly tied copies', t => {
  if (!globalThis.Path2D) {
    globalThis.Path2D = class {};
    t.after(() => { delete globalThis.Path2D; });
  }
  for (const chart of EUCLID_CHARTS.filter(c => c !== 'plane')) {
    const tracker = createFeatureLabelTracker(), draw = createEuclidDrawer(tracker);
    const { ctx, painted } = canvas();
    const subtype = chart === 'ring' ? 'frieze' : chart === 'logpolar' ? 'rosette' : 'wallpaper';
    const G = euclidChartGeom(chart, W, H, { subtype, riemannView: I3 });
    assert.equal(G.chart, chart);
    let before;
    for (const d of [-0.005, 0.005]) {
      const cones = [-1, 1].map(sign => ({
        f: 0, p: chart === 'ring' ? [sign * 0.3, sign * d, 1] : [sign * 0.5 + d, chart === 'logpolar' ? 1 : 0, 1],
      }));
      tracker.begin('E', chart, W, H);
      draw(ctx, { euclidGeom: G, marksOff: true, isFluid: true, scene: { cones, rosette: { at: [0, 0] } }, names: ['A'], colors: ['#123'] });
      const now = painted.get('A');
      assert.ok(now, chart);
      const event = tracker.take(6);
      if (before) {
        assert.ok(event, chart);
        assert.equal(event.px, Math.hypot(now[0] - before[0], now[1] - before[1]));
      } else assert.equal(event, null);
      before = now;
    }
  }
});

test('consecutive visible placements only, one event for the largest jump, no raw names', () => {
  function pair({ first = 80, second = 280, near = 84, step = 4, text = 'private', chart = 'globe', w = W, gap = false, reset = false } = {}) {
    const tracker = createFeatureLabelTracker();
    tracker.begin('S', 'globe', W, H);
    tracker.place(0, 'private', first, 75);
    if (gap) tracker.begin('S', 'globe', W, H);
    if (reset) tracker.reset();
    tracker.begin('S', chart, w, H);
    tracker.candidate(0, near, 75);
    tracker.candidate(0, second, 75);
    tracker.place(0, text, second, 75);
    const event = tracker.take(step);
    assert.equal(tracker.take(1), null);
    return event;
  }
  for (const opts of [{ first: -1 }, { second: W }, { near: -2 }, { near: 270 }, { text: 'changed' },
    { second: 98 }, { step: 70 }, { step: 0 }, { step: NaN }, { gap: true }, { reset: true },
    { chart: 'stereo' }, { w: pick('laptop-frame')[0].viewport.width }]) assert.equal(pair(opts), null);
  const event = pair();
  assert.equal(event.kind, 'feature-label-jump');
  assert.equal(event.score, 200);
  assert.ok(!JSON.stringify(event).includes('private'));
  const tracker = createFeatureLabelTracker();
  tracker.begin('S', 'globe', W, H);
  for (const f of [1, 3]) tracker.place(f, 'A', 50, f * 50);
  tracker.begin('S', 'globe', W, H);
  for (const f of [1, 3]) {
    tracker.candidate(f, 50 + f, f * 50);
    tracker.candidate(f, 50 + f * 80, f * 50);
    tracker.place(f, 'A', 50 + f * 80, f * 50);
  }
  const result = tracker.take(5);
  assert.equal(result.copies, 2);
  assert.equal(result.meanStepPx, 2);
  assert.equal(result.px, 240);
});

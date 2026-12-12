// The pattern's last step, out to the rim (src/vendor/folding/hyperbolic/tiling.js: RIM_RING, drawOut).
//
// His note of Fri 11 Dec 2026, 20:44, on ∗642: "For the hyperbolic ones like star 642 I really like the fractal
// tiling. And I think maybe add the very last point, which fills in the jagged edge completely. So add a little
// bit, add an additional special thing where you go to the pattern, and it ... fills like a bleed circle."
// The copies of a tile end where their middles pass 0.99 of the disc's radius, and the end of the pattern is
// jagged, a tile deep. The class: every unfolding on the hyperbolic plane. What is checked here, with no GPU: the
// pattern's mesh itself, by which points of the disc lie in one of its triangles.
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildUnfold, tilingOf, mapTiling, wordsAt } from '../src/unfold.js';
import { layoutOf } from '../src/unfold.js';
import { drawOut, RIM_RING, RIM_SHARE, TIMING } from '../src/vendor/folding/hyperbolic/tiling.js';

/** Of n points on each circle of these radii, how many lie in no triangle of the pattern's mesh as it stands. */
function bare(T, radii, n = 360) {
  const pos = T.pos, tri = T.tri, m = tri.length / 3, G = 128, cells = Array.from({ length: G * G }, () => []);
  const cellOf = (v) => Math.max(0, Math.min(G - 1, Math.floor(((v + 1) / 2) * G)));
  for (let t = 0; t < m; t++) {
    const a = 3 * tri[3 * t], b = 3 * tri[3 * t + 1], c = 3 * tri[3 * t + 2];
    const x0 = Math.min(pos[a], pos[b], pos[c]), x1 = Math.max(pos[a], pos[b], pos[c]), y0 = Math.min(pos[a + 1], pos[b + 1], pos[c + 1]), y1 = Math.max(pos[a + 1], pos[b + 1], pos[c + 1]);
    if (!Number.isFinite(x0 + x1 + y0 + y1)) continue;
    for (let i = cellOf(x0); i <= cellOf(x1); i++) for (let j = cellOf(y0); j <= cellOf(y1); j++) cells[j * G + i].push(t);
  }
  const inTri = (px, py, t) => {
    const a = 3 * tri[3 * t], b = 3 * tri[3 * t + 1], c = 3 * tri[3 * t + 2];
    const d1 = (px - pos[b]) * (pos[a + 1] - pos[b + 1]) - (pos[a] - pos[b]) * (py - pos[b + 1]);
    const d2 = (px - pos[c]) * (pos[b + 1] - pos[c + 1]) - (pos[b] - pos[c]) * (py - pos[c + 1]);
    const d3 = (px - pos[a]) * (pos[c + 1] - pos[a + 1]) - (pos[c] - pos[a]) * (py - pos[a + 1]);
    return !((d1 < -1e-12 || d2 < -1e-12 || d3 < -1e-12) && (d1 > 1e-12 || d2 > 1e-12 || d3 > 1e-12));
  };
  return radii.map((r) => {
    let miss = 0;
    for (let k = 0; k < n; k++) {
      const th = ((k + 0.37) * 2 * Math.PI) / n, px = r * Math.cos(th), py = r * Math.sin(th);
      if (!cells[cellOf(py) * G + cellOf(px)].some((t) => inTri(px, py, t))) miss++;
    }
    return miss;
  });
}
const sum = (a) => a.reduce((x, y) => x + y, 0);
// (closed tiles: a kaleidoscope of the smallest triangles and his own, cone points alone, a cone point and
//  mirrors, four and six corners)
const CLOSED = ['h:*6.4.2', 'h:*2.3.7', 'h:6.4.2', 'h:2.2.2.3', 'h:3.3.3.3', 'h:2*3.2', 'h:*2.2.2.2.2', 'h:2.2.2.2.2.2'];

test('a closed tile\'s pattern ends as a whole disc: before the last step its end is jagged, after it every point up to the circle is in a copy', () => {
  for (const key of CLOSED) {
    const scene = buildUnfold(key), T = tilingOf(scene), plan = T.plan, f = plan.fill;
    assert.ok(f && f.r0 > 0.5 && f.r0 < f.r1 && f.r1 < 0.99 && f.t1 > f.t0, `${key}: the plan has the step (${JSON.stringify(f)})`);
    const last = plan.phases[plan.phases.length - 1];
    const took = last.t1 - last.t0;
    assert.ok(last.key === 'rim' && last.copies.length === 0 && Math.abs(last.t1 - plan.T) < 1e-9 && took >= TIMING.rim - 1e-9 && took / plan.T >= RIM_SHARE - 1e-9 && took < 2.5,
      `${key}: it is the pattern's last ${took.toFixed(2)} s of ${plan.T.toFixed(2)}`);
    assert.ok(Math.abs(plan.stops[plan.stops.length - 1].t - f.t0 / plan.T) < 1e-9, `${key}: and has a stop of its own where it begins`);
    // ("the very last point": on the slider too, where a stop too near the next is left out)
    // (with the page's figure before the fold, as the page opens it, and without)
    for (const lead of [0, 1.5]) {
      const L = layoutOf(scene, lead), ticks = L.stops.map((x) => x.t).sort((a, b) => a - b), want = L.lay.a + (1 - L.lay.a) * (f.t0 / plan.T);
      assert.ok(ticks.some((x) => Math.abs(x - want) < 1e-6), `${key}, lead ${lead}: the slider has the stop at ${want.toFixed(3)} (its stops: ${ticks.map((x) => x.toFixed(3)).join(' ')})`);
      assert.ok(1 - want >= 0.06 - 1e-9, `${key}, lead ${lead}: and the thumb can tell it from the end (${(1 - want).toFixed(3)} of the slider before it)`);
      for (let i = 1; i < ticks.length; i++) assert.ok(ticks[i] - ticks[i - 1] >= 0.06 - 1e-9, `${key}, lead ${lead}: two stops ${(ticks[i] - ticks[i - 1]).toFixed(3)} apart`);
    }
    // (the ring: three times as wide as what is left beyond r1; everything nearer the middle than r1 is covered)
    assert.ok(Math.abs((f.r1 - f.r0) - RIM_RING * (1 - f.r1)) < 1e-9 || Math.abs(f.r0 - 0.5 * f.r1) < 1e-9, `${key}: the ring`);
    const inner = [0.5 * f.r0, f.r0, 0.5 * (f.r0 + f.r1), f.r1 - 0.004], outer = [0.99, 0.995, 0.998];
    mapTiling(scene, f.t0 / plan.T);
    const before = new Float32Array(T.pos);
    assert.equal(sum(bare(T, inner)), 0, `${key}: before the step the disc is covered as far as r1`);
    assert.ok(sum(bare(T, outer)) > 300, `${key}: and jagged beyond (${bare(T, outer)} of 360 bare at 0.99, 0.995, 0.998)`);
    mapTiling(scene, 1);
    assert.equal(sum(bare(T, [...inner, ...outer])), 0, `${key}: after it every point is in a copy, up to 0.998 of the radius (${bare(T, [...inner, ...outer])})`);
    let far = 0, moved = 0;
    for (let i = 0; i < T.pos.length; i += 3) {
      const r = Math.hypot(T.pos[i], T.pos[i + 1]), r0 = Math.hypot(before[i], before[i + 1]);
      far = Math.max(far, r);
      if (r0 <= f.r0 && (T.pos[i] !== before[i] || T.pos[i + 1] !== before[i + 1])) moved++;
      assert.ok(r >= r0 - 1e-6, `${key}: no point goes inward`);
    }
    assert.ok(far <= 1 + 1e-6 && far > 0.9999, `${key}: the farthest point is on the circle (${far})`);
    assert.equal(moved, 0, `${key}: nothing nearer the middle than the ring is moved`);
    // half-way it is on its way, and taken back it is as it was
    mapTiling(scene, (f.t0 + 0.5 * (f.t1 - f.t0)) / plan.T);
    const half = sum(bare(T, outer));
    assert.ok(half > 0 && half < sum(bare({ pos: before, tri: T.tri }, outer)), `${key}: half-way some of the jags are closed (${half})`);
    mapTiling(scene, f.t0 / plan.T);
    assert.deepEqual(Array.from(T.pos), Array.from(before), `${key}: taken back, the pattern is as it was`);
    assert.equal(wordsAt(scene, { t: 0, tile: (f.t0 + 0.5 * (f.t1 - f.t0)) / plan.T }), 'out to the rim', `${key}: and the words say what the step is`);
  }
});

test('no such step where the pattern has an end of its own: a tile that reaches the rim, an open edge, a tile with handles', () => {
  for (const key of ['h:2.3.i', 'h:*i.i.i', 'h:oo', 'h:o2', 'h:ooo']) {
    const scene = buildUnfold(key);
    if (!scene) continue;                                   // (a key this tree does not unfold)
    const plan = tilingOf(scene).plan;
    assert.equal(plan.fill || null, null, `${key}: no last step`);
    assert.ok(!plan.phases.some((p) => p.key === 'rim'), `${key}: no phase for it`);
  }
});

test('the step itself: the ring from r0 to r1 goes onto the ring from r0 to the circle, what is beyond r1 onto the circle, the rest stays', () => {
  const f = { r0: 0.9, r1: 0.96 }, pts = [[0.5, 0], [0, 0.9], [0.93, 0], [0, -0.96], [0.7, 0.7], [-0.99, 0.05]];
  const a = Float32Array.from(pts.flatMap(([x, y]) => [x, y, 0.25]));
  drawOut(a, 0, pts.length, f, 1);
  const r = (i) => Math.hypot(a[3 * i], a[3 * i + 1]);
  assert.ok(Math.abs(r(0) - 0.5) < 1e-6 && Math.abs(r(1) - 0.9) < 1e-6, 'inside r0: where it was');
  assert.ok(Math.abs(r(2) - 0.95) < 1e-6, 'half-way through the ring: half-way to the circle');
  assert.ok(Math.abs(r(3) - 1) < 1e-6 && Math.abs(r(4) - 1) < 1e-6 && Math.abs(r(5) - 1) < 1e-6, 'at r1 and beyond: on the circle');
  // (straight out: the direction is kept, and the height)
  pts.forEach(([x, y], i) => { assert.ok(Math.abs(Math.atan2(a[3 * i + 1], a[3 * i]) - Math.atan2(y, x)) < 1e-6); assert.equal(a[3 * i + 2], 0.25); });
  const b = Float32Array.from([0.93, 0, 0, 0.98, 0, 0]);
  drawOut(b, 0, 2, f, 0.5);
  assert.ok(Math.abs(b[0] - 0.94) < 1e-6 && Math.abs(b[3] - 0.99) < 1e-6, 'at half its way: half as far');
  drawOut(b, 0, 2, f, 0);
  assert.ok(Math.abs(b[0] - 0.94) < 1e-6, 'at none: nothing');
});

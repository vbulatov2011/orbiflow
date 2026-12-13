// clocks-ball.test.js — the Clocks of a flat surface on Riemann's sphere, worked out at every pixel (src/clocks-ball-gl.js).
//
// His notes of Sat 12 Dec 2026 on ∗2222, from the iPad: 21:57, "I just zoomed in on Riemann sphere and, the rendering quality
// is quite bad around the edges, so maybe I need a custom solution"; 21:59, "zooming out, it just disappears sometimes, so the
// whole Riemann sphere is rendered completely dark". What the pixel reads, a cell of the plane with its scrolls in it, is held
// here to the print's own law at any place of the plane (clocks.js, clockAt), without a screen; the pixels themselves are read
// in tools/check.mjs.
import test from 'node:test';
import assert from 'node:assert/strict';
import { makeModel, decode } from '../src/model.js';
import { baseFluidDomain, tcPlanOn, tcSigOf, tcSetRetryMs } from '../src/fluid-domain.js';
import { EUCLID_WALLPAPERS } from '../src/euclidean.js';
import { tcSet, tcClear, tcParse, tcInfo } from '../src/tc-store.js';
import { tcGroup, tcLocate } from '../src/tc-kernel.js';
import { SCROLL, buildClocks, clockAt, inScroll, alongScroll, frameAt } from '../src/clocks.js';
import { bakeScroll, edgeAt, flatCell, cellAt, frontAt, momentsOf, scaleOf, BAKE_HALF, createBallPainter } from '../src/clocks-ball-gl.js';
import { softEnd, exposureSteps } from '../src/exposure.js';

tcSetRetryMs(0);
function lay(model, text) {
  const m = typeof model === 'string' ? makeModel(model) : model;
  tcClear();
  if (text) tcSet({ ...tcParse(text), sig: tcSigOf(m) });
  const base = baseFluidDomain(m), grp = tcGroup(base), plan = text ? tcPlanOn(m, base) : null;
  if (text) assert.ok(plan && plan.tc, `${text}: ${tcInfo().problem}`);
  const flat = base.kind === 'E' && !base.rosette ? { e1: base.e1, e2: base.e2, inv: base.inv, frieze: !!base.frieze, stripHalf: base.stripHalf || 0 } : null;
  return buildClocks(grp, plan ? plan.tc : null, flat, !!(base.rosette || base.hasFunnel));
}
/** Places all over the plane, and some far out on it: the same on every run. */
const places = (n, far, at = [0, 0]) => Array.from({ length: n }, (_, i) => { const r = far * Math.sqrt(((i * 0.7548776662466927) % 1)), a = 2 * Math.PI * ((i * 0.5698402909980532) % 1); return [at[0] + r * Math.cos(a), at[1] + r * Math.sin(a), 1]; });

test('the scroll is baked as it is: what is inside it, how far along its band a place lies, and the cuts its fronts make', () => {
  const B = bakeScroll(), off = [];
  assert.equal(bakeScroll(), B, 'once');
  for (let i = 0; i < 4000; i++) {
    const x = -1.05 + 2.1 * ((i * 0.618034) % 1), y = -1.05 + 2.1 * ((i * 0.381966 + 0.11) % 1), d = edgeAt(x, y);
    if (Math.abs(d) > 0.004 && (d < 0) !== inScroll(x, y)) off.push([x, y, d]);
  }
  assert.deepEqual(off, [], 'inside where the outline says so, to 1/250 of its reach');
  // (a place of the bake: its own distance, and the part of the band; and the way across it, at twice its angle and as long
  // as the band is wide from its middle line: from the place by so much one way stands the edge, and back over the middle line the other edge)
  for (let k = 0; k < B.n * B.n; k += 97) {
    const x = BAKE_HALF * ((2 * ((k % B.n) + 0.5)) / B.n - 1), y = BAKE_HALF * ((2 * (Math.floor(k / B.n) + 0.5)) / B.n - 1), [d, s, nx, ny] = B.px.subarray(4 * k, 4 * k + 4);
    if (d < 0 && d > -0.1) assert.ok(Math.abs(s - alongScroll(x, y)) < 0.006, `at ${x} ${y}: ${s}`);
    const h = Math.hypot(nx, ny), w = Math.atan2(ny, nx) / 2, way = [Math.cos(w), Math.sin(w)], off = (t) => edgeAt(x + t * way[0], y + t * way[1]);
    if (d < -0.02 && d > -0.1 && s > 0.1 && s < 0.9) assert.ok(h > 0.1 && h < 0.2 && Math.min(Math.abs(off(-d)), Math.abs(off(d))) < 0.006 && Math.min(Math.abs(off(2 * h + d)), Math.abs(off(-2 * h - d))) < 0.02, `at ${x} ${y}: ${h} from the middle line to the edge`);
  }
  // a front is a cut across the band at its place: the band's middle is on it, and what is farther along is before it
  for (const s of [0.1, 0.35, 0.6, 0.9]) {
    const [x, y, dx, dy] = frontAt(s);
    assert.ok(Math.abs(alongScroll(x, y) - s) < 2e-3 && edgeAt(x, y) < -0.09 && Math.abs(Math.hypot(dx, dy) - 1) < 1e-9, `the front at ${s}`);
    assert.ok(alongScroll(x + 0.03 * dx, y + 0.03 * dy) > s && alongScroll(x - 0.03 * dx, y - 0.03 * dy) < s);
  }
});

test('the cell says of every place of the plane what the print\'s law says of it: all seventeen wallpapers, with and without an assignment', () => {
  const cases = ['2222', ...EUCLID_WALLPAPERS].map((sig) => [sig, '']).concat([
    ['*2222', 'c2.1.0.0.0'], ['*2222', 't2.1.0.0.1'], ['*632', 'c2.0.1.0_t2.1.0.1'], ['*442', 't2.0.0.1'], ['o', 't2.1.0'], ['o', 't3.1.2'], ['333', 'c3.1.2'], ['333', 't3.1.2'], ['632', 'c2.1.0_t2.1.0'],
  ]);
  for (const [sig, text] of cases) {
    const set = lay(sig, text), cell = flatCell(set), name = `${sig} ${text}`;
    assert.ok(cell && cell.periodic && cell.crowd === 0, `${name}: a cell, and no place of it with more scrolls near than it has room to tell (${cell && cell.crowd})`);
    // (as many scrolls stand in it as pieces of the surface do)
    const size = Math.abs(cell.a[0] * cell.b[1] - cell.a[1] * cell.b[0]); let inside = 0; const wrong = [];
    for (const far of [4, 60, 2000]) for (const x of places(700, far * set.scale)) {
      const law = clockAt(set, tcLocate, x, 1.1), got = cellAt(cell, x);
      if (law.inside) inside++;
      if (got && Math.abs(got.d) < 0.01) continue;                                  // (on the edge itself)
      if (!!(got && got.inside) !== law.inside || (law.inside && got.vi !== law.vi)) wrong.push([x, law, got]);
    }
    assert.deepEqual(wrong.slice(0, 1), [], `${name}: ${wrong.length} places of 2100 are wrong`);
    assert.ok(inside > 200, name);
    assert.ok(cell.copies % set.N === 0 && cell.copies >= set.N && size > 0, `${name}: ${cell.copies} scrolls of ${set.N} kinds`);
  }
  tcClear();
});

test('the cell of a surface that has been stretched, and of a rosette, whose scrolls stand once', () => {
  for (const hash of ['k=*2222&e=3', 'k=*2222&e=0.4']) {
    const set = lay(decode(hash)), cell = flatCell(set), wrong = [];
    for (const x of places(1500, 40)) { const law = clockAt(set, tcLocate, x, 1.1), got = cellAt(cell, x); if (!(got && Math.abs(got.d) < 0.01) && !!(got && got.inside) !== law.inside) wrong.push(x); }
    assert.ok(cell.crowd === 0 && wrong.length === 0, `${hash}: ${wrong.length} places wrong, ${cell.crowd} crowded`);
  }
  for (const sig of ['5.', '*5.', '4.', '2.', '*3.', '.']) {
    const set = lay(sig), cell = flatCell(set), wrong = [];
    assert.ok(cell && !cell.periodic && cell.copies === (sig === '.' ? 1 : sig.startsWith('*') ? 2 * Number(sig[1]) : Number(sig[0])), `${sig}: ${cell && cell.copies} scrolls`);
    for (const x of places(2500, 4 * (Math.hypot(set.q[0], set.q[1]) + set.r))) { const law = clockAt(set, tcLocate, x, 1.1), got = cellAt(cell, x); if (!(got && Math.abs(got.d) < 0.01) && !!(got && got.inside) !== law.inside) wrong.push(x); }
    assert.deepEqual(wrong, [], sig);
  }
  // no cell where there is none: the sphere, the hyperbolic plane, a frieze (it has no such chart)
  for (const sig of ['532', '3333', '22i']) assert.equal(flatCell(lay(sig)), null, sig);
});

test('a moving picture is exposed as the rule says: the moments are its way, whole, with the soft end from the step of Play x4', () => {
  const sinc = (x) => (Math.abs(x) < 1e-9 ? 1 : Math.sin(Math.PI * x) / (Math.PI * x));
  // (what the moments leave of a wave of the picture that goes by `turns` of its own lengths in a step)
  const keeps = ({ at, light }, turns) => { let re = 0, im = 0; light.forEach((l, j) => { const k = l * sinc(turns * (at[j] - at[j + 1])), a = Math.PI * turns * (at[j] + at[j + 1]); re += k * Math.cos(a); im += k * Math.sin(a); }); return Math.hypot(re, im); };
  for (const span of [375, 864, 1300]) for (const before of [Infinity, 12, 0]) for (let far = 3; far < 160; far *= 1.13) {
    const soft = softEnd(far, 2, before, span), cut = momentsOf(far, 1, soft), what = `${far.toFixed(1)} px a step, ${before} the step before, a picture of ${span}`, n = cut.light.length;
    assert.ok(n >= 1 && n <= 7 && cut.at.length === n + 1, `${what}: ${n} moments`);
    assert.ok(Math.abs(cut.light.reduce((a, b) => a + b, 0) - 1) < 1e-12 && cut.light.every((l) => l > 0), `${what}: all of the light`);
    for (let j = 0; j < n; j++) assert.ok(cut.at[j] > cut.at[j + 1], `${what}: one after another`);
    // (behind the frame's own time, never ahead of it, and no further back than the exposure is long)
    assert.ok(cut.at[n] >= 0 && cut.at[0] <= exposureSteps(far, 2, before, span) + 1e-12, `${what}: from ${cut.at[0]} steps back to ${cut.at[n]}`);
    assert.ok(Math.max(...cut.light.map((_, j) => far * (cut.at[j] - cut.at[j + 1]))) < Math.max(6.2, 0.35 * far), `${what}: no moment is long`);
    // (nothing is left of the copies a resting eye would see standing a step apart; and of what stands between them no more than the exact exposure leaves, near enough)
    for (const turns of [1, 2, 3, 4]) assert.ok(keeps(cut, turns) < 1e-9, `${what}: ${keeps(cut, turns)} of the wave of ${turns}`);
    for (const turns of [0.25, 0.5, 1.5, 2.5]) assert.ok(Math.abs(keeps(cut, turns) - Math.abs(sinc(turns) * sinc(turns * soft))) < 0.02, `${what}: ${keeps(cut, turns)} of the wave of ${turns}, and ${Math.abs(sinc(turns) * sinc(turns * soft))} of it under the rule`);
  }
  // and what it costs is bounded: from three moments on a large picture is drawn smaller, never under a pixel to the css pixel, less where frames come late; a phone's never
  for (const [w, h, dpr] of [[2752, 1788, 2], [3410, 2000, 2], [896, 1750, 2], [1376, 894, 1]]) for (const tier of [0, 1, 2]) for (let n = 1; n <= 7; n++) {
    const part = scaleOf(w, h, n, dpr, tier), what = `${w} by ${h}, ${n} moments, quality ${tier}: ${part}`;
    assert.ok(part <= 1 && part >= 1 / dpr - 1e-12 && (part === 1 || part <= 0.82), what);
    assert.ok(part === 1 / dpr || n * w * h * part * part <= 16.01e6, what);
    if (tier) assert.ok(part <= scaleOf(w, h, n, dpr, tier - 1), what);
    if ((n < 3 && !tier && w < 3000) || dpr === 1 || (w < 1000 && !tier)) assert.equal(part, 1, what);
  }
  // a short shutter is a short exposure of the way's end
  const short = momentsOf(10, 0.5, 0);
  assert.deepEqual([short.at[0], short.at.at(-1)], [0.5, 0]);
});

test('with no page there is no painter, and the Clocks are drawn as they were', () => {
  const ball = createBallPainter(null);
  assert.equal(ball.draw({ W: 400, H: 300, dpr: 2 }), false);
  assert.equal(ball.isShown(), false);
  assert.deepEqual([ball.taps(), ball.steps()], [0, 0]);
  ball.hide(); ball.forget();
  assert.ok(SCROLL.total > 3 && frameAt('E', [0, 0, 1]).length === 2);
});

test('where there is no WebGL2 the old painter draws the ball, and it is not dark with the far point in the middle of the picture', async (t) => {
  const { createClocksView } = await import('../src/clocks-view.js');
  const { euclidChartGeom, unprojectEuclid, projectEuclid } = await import('../src/euclid-chart.js');
  for (const [key, value] of Object.entries({ requestAnimationFrame: () => 1, cancelAnimationFrame: () => {} })) {
    const old = globalThis[key];
    t.after(() => { if (old === undefined) delete globalThis[key]; else globalThis[key] = old; });
    globalThis[key] = value;
  }
  const m = decode('k=*2222'), base = baseFluidDomain(m), none = () => {};
  const ctx = new Proxy({}, { get: (o, k) => (k in o ? o[k] : none), set: (o, k, v) => { o[k] = v; return true; } });
  // (how far from the middle of the picture the far point stands, as an angle of the ball: at it, close by, farther, on the limb, behind)
  for (const z of [0.35, 1, 2, 8]) for (const off of [0, 0.004, 0.03, 0.07, 0.4, Math.PI / 2, Math.PI]) {
    const a = Math.PI - off, R = [1, 0, 0, 0, Math.cos(a), -Math.sin(a), 0, Math.sin(a), Math.cos(a)];
    const G = euclidChartGeom('riemann', 936, 864, { subtype: 'wallpaper', zoom: z, riemannView: R });
    const disc = { euclidChart: 'riemann', zoom: z, riemannView: R, euclidGeom: () => G, rect: () => ({ width: 936, height: 864 }), toPoint: (x, y) => unprojectEuclid(G, x, y), toScreen: (p) => projectEuclid(G, p) };
    const view = createClocksView({ canvas: { getContext: () => ctx }, getModel: () => m, getBase: () => base, getPlan: () => null, getDisc: () => disc });
    view.setOn(true); view.sync();
    const s = view.state();
    assert.ok(!s.ball && s.drawn + s.dots > 4, `zoom ${z}, the far point ${off.toFixed(3)} from the middle: ${s.drawn} scrolls and ${s.dots} dots of ${s.copies} copies`);
    view.setOn(false);
  }
});

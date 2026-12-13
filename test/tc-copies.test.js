// "Time + Color", the generator under the pointer: it is in the picture on every surface, and so are its copies
// (tc-copies.js, tc-over.js). His notes of Sat 12 Dec 2026: 21:50, on 332, "I also want to highlight all the copies of
// the generators"; 21:55, on ∗3•, "when I'm hovering over ... the mirror generators, there's no mirrors being
// highlighted."
import test from 'node:test';
import assert from 'node:assert/strict';

import { createTcOverlay } from '../src/tc-over.js';
import { walkOf, fewCopies, copiesInView, figureOf, figureCopies, flatCopies, lineCurve, horoCurve, traceCurve } from '../src/tc-copies.js';
import { tcGenShapes } from '../src/tc-over.js';
import { apply3, invIso, mul3 } from '../src/tc-group.js';
import { tcGroup, tcGenSets, tcLocate } from '../src/tc-kernel.js';
import { baseFluidDomain, picToDomMatrix } from '../src/fluid-domain.js';
import { makeModel } from '../src/model.js';

const W = 800, H = 640;
const onH = (q) => [q[0], q[1], Math.hypot(1, q[0], q[1])];
/** A pane of each geometry as the page's is (disc.js): the flat plane, the globe, Poincaré's disc; `zoom` 1. */
function paneOf(kind, { scale = 160 } = {}) {
  const cx = W / 2, cy = H / 2, R = 0.47 * Math.min(W, H);
  if (kind === 'E') return { kind, euclidChart: 'plane', toPoint: (x, y) => ({ p: [(x - cx) / scale, -(y - cy) / scale, 1] }), toScreen: (p) => [cx + scale * p[0], cy - scale * p[1]], radius: () => Math.hypot(W, H) / (2 * scale) + 0.5, unitAt: () => 1 / scale };
  if (kind === 'S') {
    return { kind, sphereChart: 'globe', toScreen: (p) => (p[2] < 0 ? null : [cx + R * p[0], cy - R * p[1]]), radius: () => 2, unitAt: () => 1 / R,
      toPoint: (x, y) => { const u = (x - cx) / R, v = -(y - cy) / R, r2 = u * u + v * v; return r2 < 1 ? { p: [u, v, Math.sqrt(1 - r2)] } : null; } };
  }
  return { kind, chart: 'disc', radius: () => 6.1, unitAt: (p) => (1 + p[2]) / R,
    toPoint: (x, y) => { const u = (x - cx) / R, v = -(y - cy) / R, r2 = u * u + v * v; if (!(r2 < 0.99998)) return null; const k = 2 / (1 - r2); return { p: [k * u, k * v, (1 + r2) / (1 - r2)] }; },
    toScreen: (p) => [cx + (R * p[0]) / (1 + p[2]), cy - (R * p[1]) / (1 + p[2])] };
}

/** The overlay over a still picture of the surface, and a way to draw a frame of it. `calls`: what the canvas was asked. */
function overlayOf(model, base, pane) {
  let cb = null;
  globalThis.window = { devicePixelRatio: 1 };
  globalThis.requestAnimationFrame = (f) => { cb = f; return 1; };
  globalThis.cancelAnimationFrame = () => { cb = null; };
  const calls = { clear: 0, fill: 0, stroke: 0, lineTo: 0 };
  const ctx = new Proxy({}, {
    get: (t, k) => (k in t ? t[k] : k === 'clearRect' ? () => { calls.clear++; } : k in calls ? () => { calls[k]++; } : () => {}),
    set: (t, k, v) => { t[k] = v; return true; },
  });
  const over = createTcOverlay({
    canvas: { getContext: () => ctx, clientWidth: W, clientHeight: H, width: W, height: H, hidden: true },
    getModel: () => model, getDomain: () => base, getGroup: () => tcGroup(base), getDisc: () => pane,
    picToDom: picToDomMatrix,
  });
  return { over, calls, frame: () => { const f = cb; cb = null; if (f) f(performance.now()); } };
}

const FLAT = ['o', '2222', '333', '442', '632', '*632', '*442', '*333', '*2222', '2*22', '4*2', '3*3', '22*', '22x', '**', '*x', 'xx'];
const FRIEZE = ['ii', '*ii', 'i*', 'ix', '22i', '2*i', '*22i'];
// (a rosette of more than twelve symmetries, such as ∗(12)•, takes neither the Jets nor the Clocks: page.js, noPrintOn)
const ROSETTE = ['2.', '3.', '4.', '5.', '6.', '(12).', '*.', '*2.', '*3.', '*4.', '*5.', '*6.'];
const ROUND = ['332', '432', '532', '*332', '*432', '*532', '3*2', '225', '226', '*225', '*226', '2*3', '2*4', '55', '*55', '5*', '5x', 'x', '*'];
const HYP = ['237', '*237', '2223', '*2223', '3333', '*3333', '4*3', '3*4', '222x', '22o', 'o2', 'oo', '*642', '24i', '23i', '*23i', 'iii', '3*i', '23f'];

/** Each surface of the list as [sig, kind, base, grp, its generators of every set]. */
function* surfaces(list) {
  for (const sig of list) {
    const m = makeModel(sig), base = baseFluidDomain(m), grp = base && tcGroup(base);
    assert.ok(grp, `${sig}: a group`);
    yield { sig, m, kind: grp.kind, base, grp, gens: tcGenSets(base).flat() };
  }
}
const scaleFor = (grp) => (grp.kind === 'E' ? 160 / (grp.els.length < 30 ? Math.max(0.4, grp.scale) : grp.scale) : 160);

test('the generator under the pointer is in the picture on every class of surface: its own line, its own centre, or the step it takes', () => {
  let n = 0;
  for (const s of surfaces([...FLAT, ...FRIEZE, ...ROSETTE, ...ROUND, ...HYP])) {
    const pane = paneOf(s.kind, { scale: scaleFor(s.grp) }), { over, frame } = overlayOf(s.m, s.base, pane);
    for (const g of s.gens) {
      over.show(g.M); frame();
      const st = over.state(), label = `${s.sig}, ${g.name}, a ${g.what.type}`;
      assert.equal(st.type, g.what.type, label);
      if (g.what.type === 'turn') assert.ok(st.mark && st.mark.order === (g.what.order || 0), `${label}: its centre is marked`);
      else assert.ok(st.long > 60, `${label}: ${st.long.toFixed(0)} px of it in the picture`);
      over.hide(); n++;
    }
  }
  assert.ok(n > 170, `${n} generators`);
});

/** The reflection in a line of the model, as a function of points. */
const across = (kind, l) => {
  if (kind === 'E') return (x) => { const k = 2 * (l.n[0] * x[0] + l.n[1] * x[1] - l.c); return [x[0] - k * l.n[0], x[1] - k * l.n[1], 1]; };
  const s = kind === 'H' ? -1 : 1;
  return (x) => { const k = 2 * (l[0] * x[0] + l[1] * x[1] + s * l[2] * x[2]); return [x[0] - k * l[0], x[1] - k * l[1], x[2] - k * l[2]]; };
};
const gap = (kind, a, b) => (kind === 'H' ? Math.sqrt(Math.max(0, 2 * (a[2] * b[2] - a[0] * b[0] - a[1] * b[1] - 1))) : Math.hypot(a[0] - b[0], a[1] - b[1], kind === 'S' ? a[2] - b[2] : 0));

test('every copy of a mirror is a mirror of the surface, and every copy of a centre a centre: found again by walking home', () => {
  let lines = 0, marks = 0;
  for (const s of surfaces([...FLAT, ...FRIEZE, ...ROSETTE, ...ROUND, ...HYP])) {
    const { kind, grp } = s, set = walkOf(grp), pane = paneOf(kind, { scale: scaleFor(grp) }), at = (x) => pane.toScreen(kind === 'H' ? onH(x) : x);
    const list = copiesInView(grp, at, W, H, kind === 'S' ? null : [0, 0, 1]);
    /** Whether the point x is a copy of the piece's own point: the walk home ends on that point. */
    // (far out on the hyperbolic plane rounding alone carries the point off the hyperboloid: it is put back on it)
    const onto = kind === 'H' ? onH : (x) => x;
    // (and what is left of that rounding grows as its coordinates do: 0.002 at a point 14.8 out, whose are 1.3 million)
    const isCopy = (x) => gap(kind, onto(apply3(tcLocate(set, x).f, onto(x))), onto(set.p0)) < (kind === 'E' ? 1e-6 * set.scale : kind === 'S' ? 1e-4 : 1e-4 + 1e-8 * onto(x)[2]);
    for (const g of s.gens) {
      const sh = tcGenShapes(kind, grp.p0, grp.faces, g.M), fig = figureOf(kind, grp.p0, g.M, sh), c = figureCopies(grp, fig, list), label = `${s.sig}, ${g.name}`;
      if (g.what.type === 'mirror') {
        const all = kind === 'E' ? flatCopies(grp, fig.line, [0, 0, 1], pane.radius()) : c.lines;
        for (const l of all.slice(0, 60)) { assert.ok(isCopy(across(kind, l)(set.p0)), `${label}: a copy of the mirror is no mirror of the surface`); lines++; }
      }
      if (g.what.type === 'turn') {
        for (const k of c.marks.slice(0, 60)) {
          // (the turn about the copy's centre, the way round that its two near points go)
          const [a, b] = k.near, q = turnBy(kind, k.centre, a, b);
          assert.ok(Math.abs(gap(kind, a, k.centre) - gap(kind, b, k.centre)) < 1e-5 * (kind === 'E' ? set.scale : 1) + 1e-5, `${label}: the two points beside a copy's centre are as far from it`);
          assert.ok(isCopy(q(set.p0, g.what.angle)), `${label}: the copy of the turn is no turn of the surface`);
          marks++;
        }
      }
    }
  }
  assert.ok(lines > 900 && marks > 900, `${lines} lines, ${marks} centres`);
});

/** The turns about c, the way that goes from a towards b: (x, angle) → the point x turned by that much. */
function turnBy(kind, c, a, b) {
  const C0 = kind === 'E' ? [c[0], c[1], 1] : c;
  // (the sense: +1 where a → b is the positive way round as the generator's own points go)
  const rot = (x, t) => {
    const cs = Math.cos(t), sn = Math.sin(t);
    if (kind === 'E') { const dx = x[0] - C0[0], dy = x[1] - C0[1]; return [C0[0] + cs * dx - sn * dy, C0[1] + sn * dx + cs * dy, 1]; }
    if (kind === 'S') { const k = (C0[0] * x[0] + C0[1] * x[1] + C0[2] * x[2]) * (1 - cs), w = [C0[1] * x[2] - C0[2] * x[1], C0[2] * x[0] - C0[0] * x[2], C0[0] * x[1] - C0[1] * x[0]]; return [0, 1, 2].map((i) => cs * x[i] + sn * w[i] + k * C0[i]); }
    const r = Math.hypot(C0[0], C0[1]), th = Math.atan2(C0[1], C0[0]), ch = C0[2], sh = r, c1 = Math.cos(th), s1 = Math.sin(th);
    const T = mul3([ch, 0, -sh, 0, 1, 0, -sh, 0, ch], [c1, s1, 0, -s1, c1, 0, 0, 0, 1]);
    return onH(apply3(mul3(mul3(invIso('H', T), [cs, -sn, 0, sn, cs, 0, 0, 0, 1]), T), x));
  };
  const way = gap(kind, rot(a, 0.4), b) < gap(kind, rot(a, -0.4), b) ? 1 : -1;
  return (x, angle) => rot(x, way * Math.abs(angle));
}

test('none is left out: on a sphere and on a rosette as many mirrors and centres as the whole group makes of one', () => {
  for (const s of surfaces([...ROSETTE, ...ROUND])) {
    const { kind, grp } = s;
    assert.ok(fewCopies(grp), `${s.sig}: finitely many copies`);
    const list = copiesInView(grp, () => null, W, H, null);
    assert.equal(list.length, grp.els.length, `${s.sig}: the walk meets every symmetry once`);
    for (const g of s.gens) {
      const fig = figureOf(kind, grp.p0, g.M, tcGenShapes(kind, grp.p0, grp.faces, g.M)), c = figureCopies(grp, fig, list), label = `${s.sig}, ${g.name}, a ${g.what.type}`;
      // (counted another way: the images of the line or the centre under every element, those that fall together being one)
      const far = (a, b) => Math.hypot(...a.map((x, i) => x - b[i]));
      const distinct = (pts, twin) => { const out = []; for (const p of pts) if (!out.some((q) => far(p, q) < 1e-6 || (twin && far(p, q.map((x) => -x)) < 1e-6))) out.push(p); return out.length; };
      if (fig.line && kind === 'S') assert.equal(c.lines.length + 1, distinct(grp.els.map((M) => apply3(M, fig.line)), true), `${label}: every line`);
      if (fig.line && kind === 'E') {
        const n = flatCopies(grp, fig.line, [0, 0, 1], 1e3).length;
        assert.equal(n, distinct(grp.els.map((M) => [M[0] * fig.line.n[0] + M[1] * fig.line.n[1], M[3] * fig.line.n[0] + M[4] * fig.line.n[1]]), true), `${label}: every line`);
      }
      if (fig.centre) assert.equal(c.marks.length + 1, distinct(grp.els.map((M) => apply3(M, fig.centre)), false), `${label}: every centre`);
    }
  }
});

test('on the plane the mirrors stand where the lattice puts them: ∗442 at the default size, and ∗∞∞ along its strip', () => {
  const one = (sig) => [...surfaces([sig])][0];
  // ∗442: mirrors along the square's sides and its middle lines, half a side apart in each class, and the diagonals
  const a = one('*442'), L = Math.hypot(a.base.e1[0], a.base.e1[1]);
  for (const g of a.gens.filter((x) => x.what.type === 'mirror')) {
    const fig = figureOf('E', a.grp.p0, g.M, tcGenShapes('E', a.grp.p0, a.grp.faces, g.M)), all = flatCopies(a.grp, fig.line, [0, 0, 1], 5 * L);
    const dirs = new Set(all.map((l) => Math.round((Math.atan2(l.n[1], l.n[0]) * 180) / Math.PI)));
    assert.equal(dirs.size, 2, `${g.name}: two ways across`);
    for (const l of all) { const r = l.gap / L; assert.ok(Math.abs(r - 1) < 1e-6 || Math.abs(r - Math.SQRT1_2) < 1e-6 || Math.abs(r - 0.5) < 1e-6, `${g.name}: ${r} of a side to the next`); }
  }
  // ∗∞∞: each of its two mirrors comes again after a whole step of the strip, two of the piece's widths
  const b = one('*ii'), T = Math.hypot(b.base.e1[0], b.base.e1[1]);
  assert.equal(b.gens.length >= 2, true);
  for (const g of b.gens) {
    const fig = figureOf('E', b.grp.p0, g.M, tcGenShapes('E', b.grp.p0, b.grp.faces, g.M)), all = flatCopies(b.grp, fig.line, [0, 0, 1], 4.4 * T);
    assert.ok(all.length >= 8 && all.length <= 9, `${all.length} of them within 4.4 steps either way`);
    assert.ok(all.every((l) => Math.abs(l.gap - T) < 1e-9));
  }
});

test('the drawing stands still with the picture: a frame of the same view draws nothing, a moved one draws again', () => {
  const s = [...surfaces(['332'])][0], { over, calls, frame } = overlayOf(s.m, s.base, paneOf('S'));
  over.show(s.gens[0].M); frame();
  const was = calls.clear, st = over.state();
  assert.ok(was === 1 && st.copies.marks >= 1, `${st.copies.marks} copies on the near side`);
  frame(); frame();
  assert.equal(calls.clear, was, 'nothing is drawn again');
  assert.deepEqual(over.state().mark, st.mark, 'and what was drawn is still said');
  over.show(s.gens[1].M); frame();
  assert.equal(calls.clear, was + 1, 'another generator is drawn');
});

test('a curve is followed as the chart has it: cut at the limb, whole to the rim, and not across a tear', () => {
  const globe = paneOf('S'), at = (x) => globe.toScreen(x);
  // the great circle across the x axis, tilted: half of it faces the eye
  const t = traceCurve(lineCurve('S', [Math.cos(0.5), 0, Math.sin(0.5)], [0, 0, 1], 2), at, W, H), R = 0.47 * H;
  assert.equal(t.rows.length <= 2, true, `${t.rows.length} rows`);
  const ends = t.rows.flatMap((r) => [r[0], r[r.length - 1]]).map(([x, y]) => Math.hypot(x - W / 2, y - H / 2) / R);
  assert.ok(ends.filter((r) => r > 0.999).length >= 2, `it ends on the limb (${ends.map((r) => r.toFixed(4)).join(', ')})`);
  // a line of the hyperbolic plane through the middle: to within a pixel of the rim both ways
  const disc = paneOf('H'), h = traceCurve(lineCurve('H', [0, 1, 0], [0, 0, 1], 7.6), (x) => disc.toScreen(x), W, H);
  assert.ok(h.rows.length === 1 && Math.abs(h.long - 2 * R) < 1.5, `${h.long.toFixed(1)} of ${(2 * R).toFixed(1)} px`);
  // a chart that tears: x jumps by 300 px at 0
  const torn = traceCurve({ f: (u) => [u, 0, 1], ts: [-1, -0.4, 0.4, 1] }, (x) => [x[0] < 0 ? 200 + 100 * x[0] : 500 + 100 * x[0], 100], W, H);
  assert.equal(torn.rows.length, 2, 'two rows, and no stroke between them');
  assert.ok(Math.abs(torn.long - 200) < 2, `${torn.long.toFixed(1)} px`);
});

test('a turn about a point at infinity is drawn by the curve it moves the surface along: that curve is kept by it, and passes through the piece\'s point and its copy', () => {
  let n = 0;
  for (const s of surfaces(['iii', '23i', '24i'])) {
    for (const g of s.gens.filter((x) => x.what.type === 'limit')) {
      const { grp } = s, fig = figureOf('H', grp.p0, g.M, tcGenShapes('H', grp.p0, grp.faces, g.M)), { f, ts } = horoCurve(fig.horo);
      assert.ok(gap('H', f(0), grp.p0) < 1e-6 && gap('H', f(1), onH(apply3(g.M, grp.p0))) < 1e-5, `${s.sig}: from the piece's point to its copy`);
      for (const u of ts.filter((x) => Math.abs(x) < 30)) assert.ok(gap('H', onH(apply3(g.M, f(u))), f(u + 1)) < 1e-4 * (1 + u * u), `${s.sig}: carried along itself`);
      n++;
    }
  }
  assert.ok(n >= 2, `${n} of them`);
});

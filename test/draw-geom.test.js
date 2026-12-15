// The Draw print's geometry (src/draw-geom.js): straight lines on the three surfaces, and how a line, or a stroke,
// is folded back into the surface's own piece. Checked without a screen, on every kind of surface the page has.
//
// His words (Sat 12 Dec 2026, 19:51): "I want another layer in the patterns view called Draw … just draw on the
// [Orbiflow] directly." And typed that night: "cannons which shoot balls in some directions".
import test from 'node:test';
import assert from 'node:assert/strict';

import { apply3, mul3 } from '../src/tc-group.js';
import {
  mink, dot3, fixPoint, fixDir, dist, step, heading, toward, left, turned, angleTo, someDir, inPiece, flight, alongFlight, foldLine, runLength, distToStretch,
  beginLine, extendLine,
} from '../src/draw-geom.js';
import { lay, SURFACES, rnd } from './_draw-helpers.js';

const close = (a, b, tol, what) => assert.ok(Math.abs(a - b) <= tol, `${what}: ${a} against ${b}`);
const near = (kind, a, b, tol, what) => { const d = kind === 'H' ? Math.acosh(Math.max(1, -mink(a, b))) : dist(kind, a, b); assert.ok(d <= tol, `${what}: ${d} apart`); };

test('a straight line: a step and back, the heading carried along, and left is a quarter turn anticlockwise', () => {
  for (const kind of ['H', 'S', 'E']) {
    const r = rnd(7);
    for (let i = 0; i < 40; i++) {
      const p = fixPoint(kind, kind === 'S' ? [r() - 0.5, r() - 0.5, r() - 0.5] : [2 * r() - 1, 2 * r() - 1, 1]);
      const d = turned(kind, p, someDir(kind, p), 6.3 * r()), s = 0.05 + 1.5 * r();
      const ip = kind === 'H' ? mink : dot3;
      if (kind !== 'E') { close(ip(d, p), 0, 1e-9, `${kind}: a heading lies along the surface`); close(ip(d, d), 1, 1e-9, `${kind}: and has the length 1`); }
      const q = step(kind, p, d, s), e = heading(kind, p, d, s);
      close(dist(kind, p, q), s, 1e-9, `${kind}: a step of ${s} is that far`);
      if (kind !== 'E') { close(ip(e, q), 0, 1e-8, `${kind}: the heading there lies along the surface`); close(ip(e, e), 1, 1e-8, `${kind}: with the length 1`); }
      // and back again along the same line
      near(kind, step(kind, q, e.map((x) => -x), s), p, 1e-6, `${kind}: back along the line`);
      const to = toward(kind, p, q);
      close(to.s, s, 1e-9, `${kind}: towards the point, as far`);
      close(angleTo(kind, p, d, to.d), 0, 1e-7, `${kind}: and along the heading it was reached by`);
      // left of the heading: at right angles, and a quarter turn anticlockwise
      const n = left(kind, p, d);
      close(kind === 'E' ? n[0] * d[0] + n[1] * d[1] : ip(n, d), 0, 1e-9, `${kind}: left is at right angles`);
      close(angleTo(kind, p, d, n), Math.PI / 2, 1e-9, `${kind}: a quarter turn`);
      close(angleTo(kind, p, d, turned(kind, p, d, 0.7)), 0.7, 1e-9, `${kind}: turned by 0.7`);
    }
  }
  // (anticlockwise as the model's own x and y turn: at the middle, left of x is y)
  assert.deepEqual(left('H', [0, 0, 1], [1, 0, 0]).map((x) => Math.round(x * 1e9) / 1e9 + 0), [0, 1, 0]);
  assert.deepEqual(left('S', [0, 0, 1], [1, 0, 0]).map((x) => Math.round(x * 1e9) / 1e9 + 0), [0, 1, 0]);
  assert.deepEqual(left('E', [0, 0, 1], [1, 0, 0]).map((x) => x + 0), [0, 1, 0]);
});

test('how far: right for two points a millionth of a millionth apart, far out, and at a half turn', () => {
  const r = rnd(19);
  for (const kind of ['H', 'S', 'E']) {
    for (const out of kind === 'H' ? [0, 2, 5, 8] : [0, 1, 2.5]) {
      for (let i = 0; i < 12; i++) {
        const o = fixPoint(kind, [0, 0, 1]), p = fixPoint(kind, step(kind, o, turned(kind, o, someDir(kind, o), 6.3 * r()), out));
        const d = turned(kind, p, someDir(kind, p), 6.3 * r());
        for (const s of [1e-12, 1e-9, 1e-6, 1e-3, 0.5]) {
          // (far out the coordinates themselves hold a step of 10⁻¹² to a few digits only: e²ᴿ parts in 10¹⁶)
          const floor = kind === 'H' ? 4e-16 * Math.cosh(out) ** 2 : 4e-16;
          close(dist(kind, p, fixPoint(kind, step(kind, p, d, s))), s, 1e-9 * s + 40 * floor, `${kind}: a step of ${s}, ${out} out`);
        }
      }
    }
  }
  // (the arc cosine of a product would say 0 for the first of these and 1.5·10⁻⁸ for the second)
  const p = [0, 0, 1];
  close(dist('S', p, fixPoint('S', [1e-12, 0, 1])), 1e-12, 1e-24, 'on the sphere, 10⁻¹² apart');
  close(dist('H', p, fixPoint('H', [1e-12, 0, 1])), 1e-12, 1e-24, 'on the hyperbolic plane, 10⁻¹² apart');
  close(dist('S', p, [0, 0, -1]), Math.PI, 1e-15, 'a half turn round the sphere');
  close(dist('S', p, fixPoint('S', [1e-9, 0, -1])), Math.PI - 1e-9, 1e-15, 'and a hair short of it');
  assert.equal(dist('H', p, p), 0);
  assert.equal(dist('S', p, p), 0);
});

/** The corners of the piece: where two of its walls meet, on the piece. */
function cornersOf(set) {
  const kind = set.kind, p0 = set.p0, out = [];
  const nOf = (w) => [w[0] - p0[0], w[1] - p0[1], w[2] - p0[2]];
  for (let i = 0; i < set.walls.length; i++) for (let j = i + 1; j < set.walls.length; j++) {
    const a = nOf(set.walls[i].w), b = nOf(set.walls[j].w);
    let x = null;
    if (kind === 'E') {
      // |x − p0|² = |x − w|² for both walls: two lines
      const ca = (set.walls[i].w[0] ** 2 + set.walls[i].w[1] ** 2 - p0[0] ** 2 - p0[1] ** 2) / 2, cb = (set.walls[j].w[0] ** 2 + set.walls[j].w[1] ** 2 - p0[0] ** 2 - p0[1] ** 2) / 2;
      const det = a[0] * b[1] - a[1] * b[0];
      if (Math.abs(det) > 1e-9 * Math.hypot(a[0], a[1]) * Math.hypot(b[0], b[1])) x = [(ca * b[1] - cb * a[1]) / det, (a[0] * cb - b[0] * ca) / det, 1];
    } else {
      // <x, a> = 0 = <x, b>: the line both planes share (on the hyperboloid the third coordinate counts with a minus)
      const k = kind === 'H' ? -1 : 1, A = [a[0], a[1], k * a[2]], B = [b[0], b[1], k * b[2]];
      const c = [A[1] * B[2] - A[2] * B[1], A[2] * B[0] - A[0] * B[2], A[0] * B[1] - A[1] * B[0]];
      if (kind === 'S') { const l = Math.hypot(c[0], c[1], c[2]); if (l > 1e-9) for (const sg of [1, -1]) { const y = [sg * c[0] / l, sg * c[1] / l, sg * c[2] / l]; if (inPiece(set, y, 1e-9)) x = y; } }
      else if (c[2] * c[2] - c[0] * c[0] - c[1] * c[1] > 1e-12) { const l = Math.sqrt(c[2] * c[2] - c[0] * c[0] - c[1] * c[1]) * Math.sign(c[2]); x = [c[0] / l, c[1] / l, c[2] / l]; }
    }
    if (x && inPiece(set, x, 1e-9)) out.push(x);
  }
  return out;
}

test('a line through a corner of the piece: folded all the same, every leg in the piece and carried onto the line', () => {
  // The closed ways of a sphere with mirrors go through its corners (the way round at right angles to a turn's axis
  // passes the half turns' own points), and so do many a hand draws. On the sphere a wall met within 10⁻¹¹ of the
  // one before was put off by a whole turn until Sun 13 Dec 2026, and the way went on outside the piece.
  let tried = 0;
  const kinds = new Set();
  for (const sig of [...SURFACES, '*432', '*332', '*222', '432', '*632', '*333', '*2222', '22x', '*3333', '2223']) {
    const { set } = lay(sig), kind = set.kind, unit = kind === 'E' ? (set.scale || 1) : 1, r = rnd(sig.length * 53 + 1);
    const corners = cornersOf(set);
    for (const corner of corners.slice(0, 6)) {
      for (let trial = 0; trial < 3; trial++) {
        const x = fixPoint(kind, step(kind, set.p0, turned(kind, set.p0, someDir(kind, set.p0), 6.3 * r()), 0.3 * (set.room || 0.3) * r()));
        const to = toward(kind, x, corner);
        if (!to.d) continue;
        const L = to.s + unit * (0.3 + 0.9 * r()), legs = flight(set, x, to.d, L);
        tried++; kinds.add(kind);
        assert.ok(!legs.cut, `${sig}: the line through the corner is folded to its end (${legs.length} legs)`);
        assert.ok(legs.length >= 2, `${sig}: it leaves the piece at the corner (${legs.length} legs)`);
        close(legs[legs.length - 1].s1, L, 0, 'the last leg ends at the end');
        for (let k = 0; k < legs.length; k++) {
          const leg = legs[k];
          if (!(leg.s1 - leg.s0 > 1e-9 * unit)) continue;     // (at the corner itself a leg has no length)
          for (const f of [0.03, 0.5, 0.97]) {
            const s = leg.s0 + f * (leg.s1 - leg.s0), here = fixPoint(kind, step(kind, leg.x, leg.d, s - leg.s0));
            assert.ok(inPiece(set, here, 1e-7 * unit), `${sig}: leg ${k} of ${legs.length} lies in the piece, ${(s - to.s).toFixed(4)} past the corner`);
            near(kind, fixPoint(kind, apply3(leg.h, here)), fixPoint(kind, step(kind, x, to.d, s)), (kind === 'H' ? 1e-5 : 1e-7) * unit, `${sig}: leg ${k} carried onto the line at ${s.toFixed(4)}`);
          }
        }
      }
    }
  }
  assert.ok(tried > 100 && kinds.has('S') && kinds.has('E') && kinds.has('H'), `lines through corners on every kind of surface (${tried})`);
});

test('a line through the piece: every leg lies in the piece, and each leg\'s symmetry carries it onto the line itself', () => {
  for (const sig of SURFACES) {
    const { set, locate } = lay(sig), kind = set.kind, r = rnd(sig.length * 131 + 5);
    for (let trial = 0; trial < 6; trial++) {
      // from a point of the piece near its own point, in some direction, a few pieces far
      const x = fixPoint(kind, step(kind, set.p0, turned(kind, set.p0, someDir(kind, set.p0), 6.3 * r()), 0.2 * (set.room || 0.3) * r()));
      assert.ok(inPiece(set, x, 1e-9), `${sig}: the line begins in the piece`);
      const d = turned(kind, x, someDir(kind, x), 6.3 * r()), L = (kind === 'S' ? 5 : kind === 'H' ? 5 : 6 * (set.scale || 1)) * (0.4 + r());
      const legs = flight(set, x, d, L);
      assert.ok(!legs.cut, `${sig}: the line is folded to its end (${legs.length} legs)`);
      close(legs[0].s0, 0, 0, 'the first leg begins at the beginning');
      close(legs[legs.length - 1].s1, L, 0, 'the last leg ends at the end');
      for (let k = 0; k < legs.length; k++) {
        const leg = legs[k];
        if (k) close(leg.s0, legs[k - 1].s1, 0, 'a leg begins where the one before ended');
        assert.ok(leg.s1 >= leg.s0, 'a leg has a length');
        for (const f of [0.02, 0.5, 0.98]) {
          const s = leg.s0 + f * (leg.s1 - leg.s0), here = step(kind, leg.x, leg.d, s - leg.s0);
          assert.ok(inPiece(set, fixPoint(kind, here), 1e-7), `${sig}: leg ${k} of ${legs.length} lies in the piece`);
          // the line itself, unfolded: its point at s, against the leg's point carried by the leg's symmetry
          near(kind, fixPoint(kind, apply3(leg.h, here)), fixPoint(kind, step(kind, x, d, s)), kind === 'H' ? 1e-5 : 1e-7, `${sig}: leg ${k} carried onto the line at ${s.toFixed(3)}`);
        }
        // and the symmetry's value is the value of the copy it carries the piece into
        assert.equal(leg.hv, locate(fixPoint(kind, apply3(leg.h, set.p0))).vi, `${sig}: leg ${k}'s value`);
      }
      const mid = alongFlight(kind, legs, 0.37 * L);
      near(kind, fixPoint(kind, apply3(legs[mid.leg].h, mid.x)), fixPoint(kind, step(kind, x, d, 0.37 * L)), kind === 'H' ? 1e-5 : 1e-7, `${sig}: a place along the way`);
    }
  }
});

test('a line through the piece under an assignment: the legs\' values are the copies\' values', () => {
  for (const [sig, text] of [['*442', 'c2.1.0.0'], ['2222', 't2.1.0.0'], ['*532', 'c2.1.1.1'], ['433', 't3.0.1'], ['*237', 'c2.1.1.1'], ['333', 'c3.1.1_t3.1.2']]) {
    const { set, locate } = lay(sig, text), kind = set.kind, r = rnd(11);
    assert.ok(set.N > 1, `${sig} ${text}: more than one value (${set.N})`);
    const x = fixPoint(kind, set.p0), d = turned(kind, x, someDir(kind, x), 1.234), L = kind === 'E' ? 5 * (set.scale || 1) : 4;
    const legs = flight(set, x, d, L);
    const seen = new Set();
    for (const leg of legs) { assert.equal(leg.hv, locate(fixPoint(kind, apply3(leg.h, set.p0))).vi, `${sig} ${text}: a leg's value`); seen.add(leg.hv); }
    assert.ok(seen.size > 1, `${sig} ${text}: the line passes through copies of more than one value`);
    void r;
  }
});

test('a stroke folded: its parts lie in the piece, carry back onto the stroke, and meet at the walls', () => {
  for (const sig of SURFACES) {
    const { set, locate } = lay(sig), kind = set.kind, r = rnd(sig.length * 17 + 3);
    // a wavy stroke from near the piece's point, a few pieces long, drawn as a hand draws: many short stretches
    const c = fixPoint(kind, set.p0), d0 = someDir(kind, c), pts = [];
    const span = kind === 'E' ? 3 * (set.scale || 1) : kind === 'S' ? 2.5 : 3;
    let p = c, d = turned(kind, c, d0, 6.3 * r());
    for (let i = 0; i < 160; i++) {
      pts.push(p[0], p[1], p[2]);
      const ds = span / 160, a = 0.12 * Math.sin(i / 9);
      const q = fixPoint(kind, step(kind, p, d, ds));
      d = turned(kind, q, fixDir(kind, q, heading(kind, p, d, ds)), a);
      p = q;
    }
    const parts = foldLine(set, locate, pts);
    assert.ok(parts.length >= 1, `${sig}: the stroke has parts`);
    let total = 0;
    for (let k = 0; k < parts.length; k++) {
      const part = parts[k];
      assert.ok(part.pts.length >= 6 && part.pts.length % 3 === 0, `${sig}: part ${k} is a run of points`);
      for (let i = 0; i < part.pts.length; i += 3) assert.ok(inPiece(set, [part.pts[i], part.pts[i + 1], part.pts[i + 2]], 1e-7), `${sig}: part ${k} lies in the piece`);
      assert.equal(part.hv, locate(fixPoint(kind, apply3(part.h, set.p0))).vi, `${sig}: part ${k}'s value`);
      total += runLength(kind, part.pts);
      if (k) {
        // where one part ends the next begins, as the plane has them
        const a = parts[k - 1], ea = fixPoint(kind, apply3(a.h, a.pts.slice(-3))), sb = fixPoint(kind, apply3(part.h, part.pts.slice(0, 3)));
        near(kind, ea, sb, kind === 'H' ? 1e-5 : 1e-7, `${sig}: parts ${k - 1} and ${k} meet`);
      }
    }
    close(total, runLength(kind, pts), 1e-6 * Math.max(1, span), `${sig}: folded, the stroke is as long as it was drawn`);
    // every point he drew is a point of some part, carried back
    let worst = 0;
    for (let i = 0; i < pts.length; i += 15) {
      const P = [pts[i], pts[i + 1], pts[i + 2]];
      let best = Infinity;
      for (const part of parts) for (let j = 3; j < part.pts.length; j += 3) {
        const a = fixPoint(kind, apply3(part.h, part.pts.slice(j - 3, j))), b = fixPoint(kind, apply3(part.h, part.pts.slice(j, j + 3)));
        best = Math.min(best, distToStretch(kind, P, a, b));
      }
      worst = Math.max(worst, best);
    }
    assert.ok(worst < 1e-5, `${sig}: the folded stroke, carried back, is the stroke (${worst} off)`);
  }
});

test('a stroke begun far from the piece is folded all the same', () => {
  for (const sig of ['*442', '*237', '433', 'oo']) {
    const { set, locate } = lay(sig), kind = set.kind;
    const far = step(kind, set.p0, someDir(kind, set.p0), kind === 'E' ? 7.3 * (set.scale || 1) : 6.1);
    const d = turned(kind, far, someDir(kind, far), 0.4), pts = [];
    for (let i = 0; i < 30; i++) { const p = step(kind, far, d, 0.02 * i); pts.push(p[0], p[1], p[2]); }
    const parts = foldLine(set, locate, pts);
    for (const part of parts) for (let i = 0; i < part.pts.length; i += 3) assert.ok(inPiece(set, [part.pts[i], part.pts[i + 1], part.pts[i + 2]], 1e-6), `${sig}: in the piece`);
    near(kind, fixPoint(kind, apply3(parts[0].h, parts[0].pts.slice(0, 3))), fixPoint(kind, far), 1e-5, `${sig}: its first point, carried back`);
  }
});

/** A wavy way from near the piece's point, `span` long, in n steps: [x, y, z, …]. */
function wavy(set, r, span, n) {
  const kind = set.kind, c = fixPoint(kind, set.p0), pts = [];
  let p = c, d = turned(kind, c, someDir(kind, c), 6.3 * r());
  for (let i = 0; i <= n; i++) {
    pts.push(p[0], p[1], p[2]);
    const ds = span / n, q = fixPoint(kind, step(kind, p, d, ds));
    d = turned(kind, q, fixDir(kind, q, heading(kind, p, d, ds)), 0.12 * Math.sin(i / 9));
    p = q;
  }
  return pts;
}

test('a stroke as the hand draws it: what is shown under the hand is what the kept line folds to', () => {
  for (const sig of SURFACES) {
    const { set, locate } = lay(sig), kind = set.kind, r = rnd(sig.length * 29 + 1);
    const span = kind === 'E' ? 3 * (set.scale || 1) : kind === 'S' ? 2.5 : 3, n = 160, pts = wavy(set, r, span, n);
    const line = beginLine(set, locate, pts.slice(0, 3));
    for (let i = 1; i <= n; i++) assert.ok(extendLine(line, pts.slice(3 * i, 3 * i + 3), span / n), `${sig}: point ${i} is taken`);
    // what the drawing keeps is the line as he drew it, not folded
    assert.equal(line.raw.length, pts.length, `${sig}: every point is kept`);
    for (let i = 0; i < pts.length; i += 3) near(kind, line.raw.slice(i, i + 3), pts.slice(i, i + 3), kind === 'E' ? 1e-8 : 1e-6, `${sig}: point ${i / 3} is kept where he drew it`);
    close(line.len, runLength(kind, pts), 1e-6 * Math.max(1, span), `${sig}: the line is as long as the hand's way`);
    // what is shown meanwhile: parts of the piece, with the symmetries that carry them back
    let total = 0;
    for (let k = 0; k < line.parts.length; k++) {
      const part = line.parts[k];
      for (let i = 0; i < part.pts.length; i += 3) assert.ok(inPiece(set, part.pts.slice(i, i + 3), 1e-7), `${sig}: part ${k} lies in the piece`);
      assert.equal(part.hv, locate(fixPoint(kind, apply3(part.h, set.p0))).vi, `${sig}: part ${k}'s value`);
      total += runLength(kind, part.pts);
    }
    close(total, runLength(kind, pts), 1e-6 * Math.max(1, span), `${sig}: the parts together are as long`);
    // and the kept line, folded, is those parts
    const again = foldLine(set, locate, line.raw);
    assert.equal(again.length, line.parts.length, `${sig}: as many parts when the kept line is folded (${again.length} against ${line.parts.length})`);
    for (let k = 0; k < again.length; k++) {
      assert.equal(again[k].hv, line.parts[k].hv, `${sig}: part ${k} has the same value`);
      near(kind, again[k].pts.slice(0, 3), line.parts[k].pts.slice(0, 3), 1e-6, `${sig}: part ${k} begins at the same place`);
      near(kind, again[k].pts.slice(-3), line.parts[k].pts.slice(-3), 1e-6, `${sig}: and ends at the same place`);
    }
  }
});

test('a stroke as the hand draws it: one move across several copies is one straight stretch, and a picture stood on another copy under the hand does not break the line', () => {
  for (const sig of ['*442', '2222', '*237', '433', '3333', 'oo', '*532']) {
    const { set, locate } = lay(sig), kind = set.kind;
    const c = fixPoint(kind, set.p0), d = turned(kind, c, someDir(kind, c), 0.77);
    // -- one move, several pieces long: the hand's way says which copy of the point is meant
    const far = kind === 'E' ? 4.3 * (set.scale || 1) : kind === 'S' ? 2.1 : 3.4, P = fixPoint(kind, step(kind, c, d, far));
    const long = beginLine(set, locate, c);
    assert.ok(extendLine(long, P, far), `${sig}: a long move is taken`);
    close(long.len, far, 1e-7 * Math.max(1, far), `${sig}: as long as the hand's way, not as far as the nearest copy of its end`);
    assert.ok(long.parts.length >= 2, `${sig}: it crosses a wall (${long.parts.length} parts)`);
    near(kind, long.raw.slice(-3), P, kind === 'E' ? 1e-8 : 1e-6, `${sig}: and ends where the hand ended`);
    // (with nothing said of the hand's way, the nearest copy of the point is taken: a shorter line)
    const near1 = beginLine(set, locate, c);
    extendLine(near1, P);
    assert.ok(near1.len <= far + 1e-9, `${sig}: the nearest copy is no farther`);
    // -- the picture stood on another copy half way: the hand's points come carried by a symmetry from then on
    if (set.walls.length < 2) continue;
    const G = mul3(set.walls[0].g, set.walls[1].g), n = 80, ds = far / (4 * n), line = beginLine(set, locate, c);
    const plain = beginLine(set, locate, c);
    for (let i = 1; i <= n; i++) {
      const Q = fixPoint(kind, step(kind, c, d, i * ds));
      assert.ok(extendLine(plain, Q, ds));
      assert.ok(extendLine(line, i > n / 2 ? fixPoint(kind, apply3(G, Q)) : Q, ds), `${sig}: point ${i} is taken`);
    }
    close(line.len, plain.len, 1e-6, `${sig}: the line is as long as if the picture had stood still (${line.len} against ${plain.len})`);
    assert.equal(line.parts.length, plain.parts.length, `${sig}: with as many parts`);
    for (let i = 3; i < line.raw.length; i += 3) assert.ok(dist(kind, line.raw.slice(i - 3, i), line.raw.slice(i, i + 3)) < 1.5 * ds + 1e-9, `${sig}: no stretch of the kept line is a copy long`);
    for (let k = 0; k < line.parts.length; k++) assert.equal(line.parts[k].hv, plain.parts[k].hv, `${sig}: part ${k} has the same value`);
  }
});

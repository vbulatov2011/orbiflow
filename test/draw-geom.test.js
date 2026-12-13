// The Draw print's geometry (src/draw-geom.js): straight lines on the three surfaces, and how a line, or a stroke,
// is folded back into the surface's own piece. Checked without a screen, on every kind of surface the page has.
//
// His words (Sat 12 Dec 2026, 19:51): "I want another layer in the patterns view called Draw … just draw on the
// [Orbiflow] directly." And typed that night: "cannons which shoot balls in some directions".
import test from 'node:test';
import assert from 'node:assert/strict';

import { apply3 } from '../src/tc-group.js';
import {
  mink, dot3, fixPoint, fixDir, dist, step, heading, toward, left, turned, angleTo, someDir, inPiece, flight, alongFlight, foldLine, runLength, distToStretch,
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

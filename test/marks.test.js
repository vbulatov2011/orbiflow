// The crystallographers' marks (src/marks.js): his note of Thu 3 Dec 2026, "use crystallographic symbols like in
// https://spacesheep.dev/@yaroslavvb/classification-of-surfaces to mark the location of those features".
import test from 'node:test';
import assert from 'node:assert/strict';
import { MARK_MAX, MARK_UNIT, MARK_UNIT_MIN, MARK_ROOM, MARK_FADE, markRadius, markUnits, marked, cornerRadius, markShape, markAngle, markPath, LENS_LONG, LENS_WIDE, turnTails, tailLong, TAIL_WIDE } from '../src/marks.js';
import { mul, tx, rot, apply, ORIGIN } from '../src/hyp.js';

/** A path that writes down what is drawn into it. */
const pen = () => { const ops = []; return { ops, moveTo: (x, y) => ops.push(['M', x, y]), lineTo: (x, y) => ops.push(['L', x, y]), quadraticCurveTo: (a, b, x, y) => ops.push(['Q', a, b, x, y]), closePath: () => ops.push(['Z']) }; };

test('which orders have a mark: 2, 3, 4, ... and nothing without a finite order', () => {
  for (const n of [2, 3, 4, 5, 6, 7, 12]) assert.equal(marked(n), true, String(n));
  for (const n of [0, 1, Infinity, NaN, undefined, null]) assert.equal(marked(n), false, String(n));
});

test('a mark is 0.08 of a unit of length in radius, and never more than 5 px (smaller since his note that they were too prominent)', () => {
  assert.equal(MARK_MAX, 5);
  assert.equal(MARK_UNIT, 0.08);
  assert.equal(markRadius(1000), 5);
  assert.equal(markRadius(65), 5);
  assert.ok(Math.abs(markRadius(40) - 3.2) < 1e-12);
  assert.equal(markRadius(1), 0.7);
  // (a point with little room has a smaller one)
  assert.ok(Math.abs(markRadius(40, 0.05) - 2) < 1e-12);
  assert.ok(MARK_FADE > 0.3 && MARK_FADE < 0.7);
  // (it grows with the picture's scale and never falls)
  let last = 0;
  for (let k = 0; k < 200; k += 3) { const r = markRadius(k); assert.ok(r >= last); last = r; }
});

test('a point of order n is a regular n-gon with a corner along the mark\'s angle; a triangle is drawn a little larger', () => {
  for (const n of [3, 4, 5, 6, 7]) {
    const p = pen(), ang = 0.37, r = 5;
    markShape(p, n, 100, 50, r, ang);
    assert.equal(p.ops.length, n + 1);
    assert.equal(p.ops[0][0], 'M');
    assert.equal(p.ops[n][0], 'Z');
    const rr = cornerRadius(n, r);
    assert.ok(Math.abs(rr - r * (n === 3 ? 1.25 : 1.08)) < 1e-12);
    p.ops.slice(0, n).forEach((o, k) => {
      const a = ang + (2 * Math.PI * k) / n;
      assert.ok(Math.abs(o[1] - (100 + rr * Math.cos(a))) < 1e-9 && Math.abs(o[2] - (50 + rr * Math.sin(a))) < 1e-9, `corner ${k} of ${n}`);
    });
  }
});

test('a point of order 2 is a lens, its long axis along the mark\'s angle', () => {
  const p = pen(), ang = Math.PI / 2, r = 4;
  markShape(p, 2, 10, 20, r, ang);
  assert.deepEqual(p.ops.map((o) => o[0]), ['M', 'Q', 'Q', 'Z']);
  // (its two tips, LENS_LONG radii from the middle along the angle: straight down and straight up here)
  assert.ok(Math.abs(p.ops[0][1] - 10) < 1e-9 && Math.abs(p.ops[0][2] - (20 + LENS_LONG * r)) < 1e-9);
  assert.ok(Math.abs(p.ops[1][3] - 10) < 1e-9 && Math.abs(p.ops[1][4] - (20 - LENS_LONG * r)) < 1e-9);
  // (its two sides bulge across the angle, by the control points LENS_WIDE radii off)
  assert.ok(Math.abs(Math.abs(p.ops[1][1] - 10) - LENS_WIDE * r) < 1e-9 && Math.abs(p.ops[1][2] - 20) < 1e-9);
  assert.ok(Math.abs(p.ops[1][1] + p.ops[2][1] - 20) < 1e-9);
});

test('the same shapes as a path for the figure\'s tips: a lens on its side, an odd polygon corner up, an even one on a side', () => {
  assert.match(markPath(2, 6), /^M7\.5 0Q0 5\.7 -7\.5 0Q0 -5\.7 7\.5 0Z$/);
  for (const n of [3, 4, 5, 6]) {
    const d = markPath(n, 6), pts = d.slice(1, -1).split('L').map((t) => t.split(' ').map(Number));
    assert.equal(pts.length, n);
    const top = Math.min(...pts.map((q) => q[1])), atTop = pts.filter((q) => q[1] < top + 0.02);
    assert.equal(atTop.length, n % 2 ? 1 : 2, n % 2 ? 'one corner is straight up' : 'a side is on top');
    assert.ok(Math.abs(atTop.reduce((s, q) => s + q[0], 0)) < 0.02);
    for (const q of pts) assert.ok(Math.abs(Math.hypot(q[0], q[1]) - cornerRadius(n, 6)) < 0.02);
  }
});

test('in the plane a mark is turned as its frame is', () => {
  for (const a of [0, 0.3, 1.2, -2.5]) {
    const T = rot(a);
    // (the screen's y runs down: a frame turned by a, anticlockwise on the page, has the screen angle -a)
    let d = markAngle(false, T, null, [0, 0, 1]) + a; d -= 2 * Math.PI * Math.round(d / (2 * Math.PI));
    assert.ok(Math.abs(d) < 1e-12);
    // (and a point's own frame C turns it further)
    let e = markAngle(false, T, rot(0.4), [0, 0, 1]) + a + 0.4; e -= 2 * Math.PI * Math.round(e / (2 * Math.PI));
    assert.ok(Math.abs(e) < 1e-12);
  }
});

test('in the disc a mark is turned as the disc shows its frame there: the heading, seen through the disc\'s map', () => {
  // a copy at T = (a turn)(a slide)(a turn): its heading is the first column of T, a tangent vector at T's origin.
  // The disc's picture of it, measured by a small step along the heading:
  const disc = (p) => [p[0] / (1 + p[2]), p[1] / (1 + p[2])];
  for (const [a, s, b] of [[0, 0, 0], [0.4, 0.9, 1.1], [2.2, 1.7, -0.6], [-1.3, 2.4, 2.9]]) {
    const T = mul(mul(rot(a), tx(s)), rot(b)), p = apply(T, ORIGIN), e = 1e-6;
    const q = apply(T, [Math.sinh(e), 0, Math.cosh(e)]), z0 = disc(p), z1 = disc(q);
    const want = Math.atan2(-(z1[1] - z0[1]), z1[0] - z0[0]);
    let d = markAngle(true, T, null, p) - want; d -= 2 * Math.PI * Math.round(d / (2 * Math.PI));
    assert.ok(Math.abs(d) < 1e-5, `${a} ${s} ${b}: ${d}`);
    // (with the point's own frame C the heading is that of T C)
    const C = rot(0.7), TC = mul(T, C), q2 = apply(TC, [Math.sinh(e), 0, Math.cosh(e)]), z2 = disc(q2);
    let d2 = markAngle(true, T, C, p) - Math.atan2(-(z2[1] - z0[1]), z2[0] - z0[0]); d2 -= 2 * Math.PI * Math.round(d2 / (2 * Math.PI));
    assert.ok(Math.abs(d2) < 1e-5);
  }
});

test('the marks have the pattern\'s symmetry: a turn of the point\'s frame by 2 pi / n turns an n-gon onto itself', () => {
  const T = mul(rot(0.3), tx(1.1)), p = apply(T, ORIGIN);
  for (const n of [2, 3, 4, 5, 7]) {
    const a0 = markAngle(true, T, rot(0.2), p), a1 = markAngle(true, T, rot(0.2 + (2 * Math.PI) / n), p);
    let d = (a1 - a0) / ((2 * Math.PI) / n); d -= Math.round(d);
    assert.ok(Math.abs(d) < 1e-9, String(n));
  }
});

test('a mark has no more than its point\'s room: a share of the way to the nearest wall of its cell', () => {
  const at = (d, a = 0) => apply(mul(rot(a), tx(d)), ORIGIN);
  // two points 1 apart, and a third far off: room for the full mark
  let u = markUnits([{ f: 0, p: at(0) }, { f: 1, p: at(1) }, { f: 2, p: at(3, 2) }], 3, true);
  assert.deepEqual(u, [MARK_UNIT, MARK_UNIT, MARK_UNIT]);
  // 0.4 apart: MARK_ROOM of half of that
  u = markUnits([{ f: 0, p: at(0) }, { f: 1, p: at(0.4) }], 2, true);
  assert.ok(Math.abs(u[0] - (MARK_ROOM * 0.4) / 2) < 1e-9 && Math.abs(u[1] - u[0]) < 1e-12);
  // very near: no less than the least
  u = markUnits([{ f: 0, p: at(0) }, { f: 1, p: at(0.05) }], 2, true);
  assert.deepEqual(u, [MARK_UNIT_MIN, MARK_UNIT_MIN]);
  // a copy of itself counts; a place on a handle's waist or a cusp's horocycle does not (and has no mark of its own);
  // a mirror's corner does
  u = markUnits([{ f: 0, p: at(0) }, { f: 0, p: at(0.3) }, { f: 1, p: at(0.2, 2), port: true }], 2, true);
  assert.ok(Math.abs(u[0] - (MARK_ROOM * 0.3) / 2) < 1e-9);
  assert.equal(u[1], MARK_UNIT);
  u = markUnits([{ f: 0, p: at(0) }, { f: 1, p: at(0.2, 2), port: true, corner: true }], 2, true);
  assert.ok(Math.abs(u[0] - (MARK_ROOM * 0.2) / 2) < 1e-9 && Math.abs(u[1] - u[0]) < 1e-12);
  // every copy has the same answer: the list moved by an isometry
  const M = mul(rot(0.7), tx(1.3)), list = [{ f: 0, p: at(0) }, { f: 1, p: at(0.37, 1) }, { f: 2, p: at(0.5, 4) }];
  const a = markUnits(list, 3, true), b = markUnits(list.map((c) => ({ ...c, p: apply(M, c.p) })), 3, true);
  for (let f = 0; f < 3; f++) assert.ok(Math.abs(a[f] - b[f]) < 1e-9);
  // the plane
  u = markUnits([{ f: 0, p: [0, 0, 1] }, { f: 1, p: [0.3, 0.4, 1] }], 2, false);
  assert.ok(Math.abs(u[0] - (MARK_ROOM * 0.5) / 2) < 1e-12);
  // nothing in sight: the full mark
  assert.deepEqual(markUnits([], 2, true), [MARK_UNIT, MARK_UNIT]);
});

test('a turn\'s mark has tails that point the way it turns: at every corner a bar that prolongs the side arriving there, as the Tables draw a screw axis', () => {
  // (his notes of Fri 11 Dec 2026, 15:37 and 18:26: "use the crystallographic symbol which shows the direction of
  // rotation because I'm doing everything cyclically ... look at my polar groups catalog"; "the symbols should
  // indicate direction". The catalogue's marks: enumerate/correspondence_symbols.py of the Animated Groups site.)
  const TAU = 2 * Math.PI, x = 40, y = 30, r = 10, ang = -Math.PI / 2;
  for (const n of [3, 4, 5, 6, 7, 8, 9]) {
    const rr = cornerRadius(n, r), corner = (k) => [x + rr * Math.cos(ang + (TAU * k) / n), y + rr * Math.sin(ang + (TAU * k) / n)];
    for (const sense of [1, -1]) {
      const tails = turnTails(n, x, y, r, ang, sense);
      assert.equal(tails.length, n, `order ${n}: a tail at every corner`);
      tails.forEach((q, k) => {
        const v = corner(k), before = corner(k + sense), dx = q[1][0] - q[0][0], dy = q[1][1] - q[0][1], l = Math.hypot(dx, dy);
        // it lies along the line of the side that arrives at the corner, and goes on past the corner
        const ex = v[0] - before[0], ey = v[1] - before[1], el = Math.hypot(ex, ey);
        assert.ok(Math.abs((dx * ey - dy * ex) / (l * el)) < 1e-9 && dx * ex + dy * ey > 0, `order ${n}: the tail prolongs the side`);
        assert.ok(Math.abs(((q[0][0] - v[0]) * ey - (q[0][1] - v[1]) * ex) / el) < 1e-9, `order ${n}: on the side's own line`);
        assert.ok(Math.hypot(q[1][0] - x, q[1][1] - y) > rr + 0.3 * r, `order ${n}: it ends well outside the core`);
        assert.ok(Math.abs(Math.hypot(q[1][0] - v[0], q[1][1] - v[1]) - Math.min(tailLong(n) * r, 0.9 * el)) < 1e-9, `order ${n}: as long as the Tables make it`);
        // its body hangs on the core's side of that line, and is as wide as the Tables' bar
        assert.ok(Math.abs(Math.hypot(q[2][0] - q[1][0], q[2][1] - q[1][1]) - TAIL_WIDE * r) < 1e-9 && (q[3][0] - q[0][0]) * (x - v[0]) + (q[3][1] - q[0][1]) * (y - v[1]) > 0, `order ${n}: the bar hangs towards the middle`);
        // the way it points round the middle: on a screen (y down) counter-clockwise is a negative cross product
        const z = (v[0] - x) * dy - (v[1] - y) * dx;
        assert.ok(sense > 0 ? z < 0 : z > 0, `order ${n}: the tails point ${sense > 0 ? 'counter-clockwise' : 'clockwise'}`);
      });
      // the mark of the other sense is this one in a mirror
      const other = turnTails(n, x, y, r, ang, -sense), flip = (p) => [2 * x - p[0], p[1]];
      for (const q of tails) assert.ok(other.some((o) => o.every((p, i) => Math.hypot(p[0] - flip(q[i])[0], p[1] - flip(q[i])[1]) < 1e-9)), `order ${n}: the two senses are mirror images`);
    }
    // a turn of the whole mark by one corner is the mark
    const a = turnTails(n, x, y, r, ang, 1), b = turnTails(n, x, y, r, ang + TAU / n, 1);
    for (const q of a) assert.ok(b.some((o) => o.every((p, i) => Math.hypot(p[0] - q[i][0], p[1] - q[i][1]) < 1e-9)), `order ${n}: the mark has the turn's own symmetry`);
  }
  // a half turn goes neither way; no sense, no tails; a ring (ten and more) has six along it
  assert.equal(turnTails(2, x, y, r, ang, 1).length, 0);
  assert.equal(turnTails(4, x, y, r, ang, 0).length, 0);
  const ring = turnTails(12, x, y, r, ang, 1);
  assert.equal(ring.length, 6);
  for (const q of ring) { const v = q[0], dx = q[1][0] - q[0][0], dy = q[1][1] - q[0][1]; assert.ok((v[0] - x) * dy - (v[1] - y) * dx < 0, 'a ring\'s tails go the way of the turn too'); }
});


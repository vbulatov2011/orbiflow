// The drawing a surface comes with stands where the picture shows it (draw-model.js, startPlace).
//
// Found by the browser check of the patterns round one centre, Sun 13 Dec 2026: on 1• the wheel was 500 px wide
// and half of it above the picture's top; on the spheres 22, ∗ and 1 the drawing lay on the limb, edge on. The
// piece's roomiest place, where the Clocks' scroll stands, is the right place while the pieces are small in the
// picture, and the wrong one where a piece is as large as the picture. The rule is swept over the surfaces of
// every kind and over where the middle of the picture may fall in a piece, not pinned to 1•.
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { lay, SURFACES, rnd } from './_draw-helpers.js';
import { startPlace, starterDrawing, reachOf, START_MOST, START_MOST_SPHERE, START_PART, START_STEPS } from '../src/draw-model.js';
import { roomAt } from '../src/clocks.js';
import { dist, step, fixPoint, someDir, turned, toward } from '../src/draw-geom.js';
import { apply3 } from '../src/tc-group.js';

// (the surfaces of the other tests, and the ones whose piece is as large as a picture: a sphere with no symmetry,
// with one mirror, with one turn; the patterns round one centre with no turn, a half turn, a mirror)
const LARGE = ['1', '*', '22', 'x', '1.', '2.', '*.', '4.'];
const ALL = [...SURFACES, ...LARGE];
const room = (L, x) => roomAt(L.set.kind, L.set.p0, L.set.walls, x, L.edge);
const laid = (sig) => {
  const L = lay(sig), b = L.base;
  L.edge = L.set.kind === 'E' && b.frieze && b.stripHalf > 0 ? (x) => b.stripHalf - Math.abs(x[1]) : null;
  return L;
};
/** How far a drawing as it is kept (not folded) reaches from the point c. */
function reachRaw(items, kind, c) {
  let far = 0;
  for (const it of items) {
    if (it.type === 'stroke') { for (let i = 0; i + 2 < it.raw.length; i += 3) far = Math.max(far, dist(kind, c, [it.raw[i], it.raw[i + 1], it.raw[i + 2]]) + it.w / 2); } else far = Math.max(far, dist(kind, c, it.at) + reachOf(it));
  }
  return far;
}
/** Points of the home piece: places some way out from its own point, folded back into it. */
function homes(L, n, seed) {
  const r = rnd(seed), kind = L.set.kind, out = [];
  for (let i = 0; i < n; i++) {
    const far = (kind === 'S' ? 3 : 2.5) * r(), x = fixPoint(kind, step(kind, L.set.p0, turned(kind, L.set.p0, someDir(kind, L.set.p0), 2 * Math.PI * r()), far));
    out.push(fixPoint(kind, apply3(L.locate(x).f, x)));
  }
  return out;
}

test('with no picture to ask, the drawing stands at the piece\'s roomiest place, as the Clocks\' scroll does', () => {
  for (const sig of ALL) {
    const L = laid(sig), at = startPlace(L.set, null, 0, 0, L.edge);
    assert.deepEqual(Array.from(at.c), Array.from(L.set.q), `${sig}: the place`);
    assert.equal(at.r, Math.min(L.set.room, L.set.kind === 'S' ? START_MOST_SPHERE : START_MOST), `${sig}: the room`);
  }
});

test('wherever the middle of the picture falls in the piece, the drawing has the room it asks for, on the straight way from there to the roomiest place, and at the first place of it that has', () => {
  let tried = 0, nearer = 0;
  for (const sig of ALL) {
    const L = laid(sig), kind = L.set.kind, q = L.set.q;
    for (const home of homes(L, 40, 7 + sig.length)) {
      const at = startPlace(L.set, home, 0, 0, L.edge), far = dist(kind, home, q), gone = dist(kind, home, at.c);
      tried++;
      assert.ok(room(L, at.c) >= at.r - 1e-9, `${sig}: the room there, ${room(L, at.c)}, is what the drawing asks for, ${at.r}`);
      assert.ok(gone <= far + 1e-9, `${sig}: no farther from the middle (${gone}) than the roomiest place (${far})`);
      assert.ok(Math.abs(gone + dist(kind, at.c, q) - far) < 1e-6 * (1 + far), `${sig}: on the straight way`);
      // (the first: the place one step nearer the middle has less than the room)
      const one = far / START_STEPS;
      if (gone > 0.5 * one) {
        const way = toward(kind, home, q), before = fixPoint(kind, step(kind, home, way.d, gone - one));
        assert.ok(room(L, before) < at.r, `${sig}: one step nearer the middle there is room ${room(L, before)} of the ${at.r} asked for`);
      }
      if (gone < far - 0.5 * one) nearer++;
    }
  }
  assert.ok(tried >= 40 * ALL.length && nearer > 0, `${tried} middles tried, ${nearer} of them with a place nearer than the roomiest`);
});

test('a piece with no wall (the sphere 1, the pattern 1•) has the drawing at the middle of the picture itself', () => {
  for (const sig of ['1', '1.']) {
    const L = laid(sig);
    assert.equal(L.set.walls.length, 0, `${sig}: no wall`);
    for (const home of homes(L, 12, 3)) {
      const at = startPlace(L.set, home, 0, 0, L.edge);
      assert.ok(dist(L.set.kind, at.c, home) < 1e-12, `${sig}: at the middle`);
    }
  }
});

test('on the sphere 22 a picture that looks down the axis has the drawing well inside the face it shows, not on the limb', () => {
  const L = laid('22'), kind = 'S', q = L.set.q;
  // (a point of the wall: a quarter turn from the roomiest place, which is the middle of the half sphere)
  assert.ok(room(L, q) > 1.5, `the roomiest place is the middle of a half sphere (${room(L, q)})`);
  // (a point of the wall, found from the roomiest place by halving)
  let lo = 0, hi = Math.PI;
  const out = (s) => fixPoint(kind, step(kind, q, someDir(kind, q), s));
  for (let i = 0; i < 60; i++) { const mid = 0.5 * (lo + hi); if (room(L, out(mid)) > 0) lo = mid; else hi = mid; }
  const onWall = out(lo);
  assert.ok(Math.abs(room(L, onWall)) < 1e-9 && lo > 1.4, `a point of the wall, ${lo.toFixed(3)} from the roomiest place`);
  const at = startPlace(L.set, onWall, 0, 0, L.edge), off = dist(kind, onWall, at.c);
  assert.equal(at.r, START_MOST_SPHERE);
  assert.ok(off >= START_MOST_SPHERE - 1e-9 && off < START_MOST_SPHERE + Math.PI / 2 / START_STEPS + 1e-9, `the drawing's middle is ${off.toFixed(3)} from the axis: as near as its room lets it`);
  // (and all of it on the face the picture shows: nothing of it as far as a quarter turn from the axis)
  const dr = starterDrawing(kind, at.c, at.r);
  assert.ok(off + reachRaw(dr.items, kind, at.c) < Math.PI / 2 - 0.2, `it reaches ${(off + reachRaw(dr.items, kind, at.c)).toFixed(3)} from the axis, short of the limb`);
});

test('the drawing asks for no more room than a part of the picture, however much the piece has', () => {
  for (const sig of ['1.', '1', 'ooo', '3333', '*532']) {
    const L = laid(sig), free = startPlace(L.set, L.set.q, 0, 0, L.edge).r;
    // (a picture 400 px on its smaller side that shows a unit as 1000 px: zoomed far in)
    const at = startPlace(L.set, L.set.q, 1000, 400, L.edge);
    assert.ok(Math.abs(at.r - Math.min(free, START_PART * 0.4)) < 1e-12, `${sig}: ${at.r}`);
    const dr = starterDrawing(L.set.kind, at.c, at.r);
    assert.ok(reachRaw(dr.items, L.set.kind, at.c) * 1000 < 0.5 * 400, `${sig}: the drawing reaches ${(reachRaw(dr.items, L.set.kind, at.c) * 1000).toFixed(0)} px from its middle, under half the picture's smaller side`);
  }
});

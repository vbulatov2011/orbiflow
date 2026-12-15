// draw-edit.test.js: a thing that stands, taken in the hand.
//
// His note, Mon 14 Dec 2026, 16:26, at the iPad: "in the draw panel … I need to have editing for the wheels, like
// selecting a wheel. I should be able to … move it around." Until then a thing that stood could be chosen (for its
// counts and its ink) and erased, and a drag that began on it stood another on top of it.
//
// The rules held here, with no browser, over one surface of every kind and over the three things that stand:
//   the slide (draw-geom.js): the symmetry of the whole surface that a hand holding one of its points makes;
//   copyNear: which copy of a point is under the hand, and the pattern's symmetry that shows it there;
//   movedItem: the copy in the hand goes where the hand goes, every other copy with it, and no copy changes its
//     colour or its time;
//   sizedItem: the end goes where the hand puts it, and the middle stays;
//   gripOn: what a press takes a chosen thing by, its middle or its end, on the one copy that shows the two;
//   sameCopy: whether the copy nearest a tap is that copy (the tap lets the thing go) or another (the two places go
//   to it).
// That a hand does this on the page (a mouse, a finger, a pencil; every chart) is the browser's: the section "In Draw
// a thing that is chosen is carried by its middle and sized by its end" (tools/check/draw/).
import test from 'node:test';
import assert from 'node:assert/strict';

import { fixPoint, fixDir, someDir, step, turned, toward, dist, slide, mink, dot3, heading } from '../src/draw-geom.js';
import { makeElement, foldItem, endFar, endOf, copyNear, movedItem, sizedItem, gripOn, sameCopy, kept } from '../src/draw-model.js';
import { CANNON, PULSE } from '../src/draw-motion.js';
import { apply3, mul3, invIso } from '../src/tc-group.js';
import { lay, rnd, SURFACES } from './_draw-helpers.js';

const KINDS = ['E', 'S', 'H'];
const TYPES = ['wheel', 'cannon', 'pulse'];
const ASSIGNED = [['*442', 'c2.1.0.0'], ['2222', 't2.1.0.0'], ['*532', 'c2.1.1.1'], ['433', 't3.0.1'], ['*237', 'c2.1.1.1'], ['333', 'c3.1.1_t3.1.2']];
const I = [1, 0, 0, 0, 1, 0, 0, 0, 1];
const off = (A, B) => { let e = 0; for (let i = 0; i < 9; i++) e = Math.max(e, Math.abs(A[i] - B[i])); return e; };
/** A point some way from the middle of a surface of this kind, and a heading there. */
const somewhere = (kind, r, far) => {
  const o = fixPoint(kind, [0, 0, 1]), p = step(kind, o, turned(kind, o, someDir(kind, o), 6.3 * r()), far * r());
  return { p: fixPoint(kind, p), d: turned(kind, fixPoint(kind, p), someDir(kind, fixPoint(kind, p)), 6.3 * r()) };
};
/** How far apart the surface's unit is on this piece (a flat piece has a size of its own). */
const unitOf = (set) => (set.kind === 'E' ? set.scale || 1 : 1);

test('the slide takes the point the hand holds to where the hand is, and is a symmetry of the whole surface', () => {
  for (const kind of KINDS) {
    const r = rnd(kind.charCodeAt(0)), ip = kind === 'H' ? mink : dot3;
    for (let k = 0; k < 40; k++) {
      const a = somewhere(kind, r, kind === 'S' ? 1.2 : 3), b = somewhere(kind, r, kind === 'S' ? 1.2 : 3), T = slide(kind, a.p, b.p);
      assert.ok(dist(kind, apply3(T, a.p), b.p) < 1e-9, `${kind}: the held point is where the hand is`);
      // (every length stays: two other points are as far apart after as before)
      const x = somewhere(kind, r, 2).p, y = somewhere(kind, r, 2).p;
      assert.ok(Math.abs(dist(kind, apply3(T, x), apply3(T, y)) - dist(kind, x, y)) < 1e-9, `${kind}: a length is kept`);
      // (a slide of the hyperbolic plane has numbers as large as cosh of its length, made from points whose own are
      // as large as cosh of how far out they stand: what is lost is a part in 10¹⁶ of the product of those. Measured,
      // three units out: 2e-8 at the most, where this allows 5e-7; a thing's place is then right to a part in 10⁸)
      const big = T.reduce((m, v) => Math.max(m, Math.abs(v)), 1), z = kind === 'H' ? Math.max(a.p[2], b.p[2]) : 1, tol = 1e-10 * big * z * z;
      assert.ok(off(mul3(invIso(kind, T), T), I) < tol, `${kind}: it is one of the surface's own symmetries (invIso undoes it: ${off(mul3(invIso(kind, T), T), I)})`);
      assert.ok(off(mul3(slide(kind, b.p, a.p), T), I) < tol, `${kind}: the hand brought back brings everything back`);
      // (it slides along the line from the one to the other: the heading towards the hand's place is carried along it)
      const w = toward(kind, a.p, b.p);
      if (w.d) {
        const there = kind === 'E' ? w.d : heading(kind, a.p, w.d, w.s), got = apply3(T, w.d);
        assert.ok(Math.hypot(got[0] - there[0], got[1] - there[1], got[2] - there[2]) < 1e-9, `${kind}: along its own line`);
        if (kind !== 'E') assert.ok(Math.abs(ip(got, apply3(T, a.p))) < 1e-9, `${kind}: a heading stays a heading`);
      }
    }
    const p = somewhere(kind, r, 1).p;
    assert.ok(off(slide(kind, p, p), I) < 1e-12, `${kind}: a hand that has not moved moves nothing`);
  }
});

test('copyNear finds the copy under the hand, with the symmetry of the pattern that shows it there', () => {
  for (const sig of SURFACES) {
    const { set, locate } = lay(sig), kind = set.kind, u = unitOf(set), r = rnd(sig.length * 31 + sig.charCodeAt(0));
    const fold = (x) => { const l = locate(x); return fixPoint(kind, apply3(l.f, x)); };
    for (let k = 0; k < 12; k++) {
      const X = somewhere(kind, r, kind === 'S' ? 1.4 : 2.5 * u).p, Y = somewhere(kind, r, kind === 'S' ? 1.4 : 2.5 * u).p;
      // (a copy of X in the piece Y lies in: by the symmetry that takes X's piece to Y's)
      const G = mul3(Array.from(locate(Y).g), Array.from(locate(X).f)), copy = fixPoint(kind, apply3(G, X));
      const lim = 0.05 * u, P = fixPoint(kind, step(kind, copy, turned(kind, copy, someDir(kind, copy), 6.3 * r()), 0.6 * lim * r()));
      const got = copyNear(set, locate, X, P, lim);
      assert.ok(got, `${sig}: a copy within reach of the hand is found`);
      assert.ok(got.far <= lim + 1e-12 && Math.abs(dist(kind, got.at, P) - got.far) < 1e-7, `${sig}: and it is as near as it says`);
      assert.ok(dist(kind, fixPoint(kind, apply3(got.M, X)), got.at) < 1e-9, `${sig}: M takes the point to that copy`);
      // (M is a symmetry of the pattern: any point and its image are the same point of the piece)
      const Z = somewhere(kind, r, kind === 'S' ? 1.4 : 2 * u).p, MZ = fixPoint(kind, apply3(got.M, Z));
      const a = fold(Z), b = fold(MZ);
      // (a point that folds onto a wall may be kept from either side of it: then a neighbour's copy is the same point)
      const same = dist(kind, a, b) < 1e-6 || set.walls.some((wl) => dist(kind, fixPoint(kind, apply3(wl.g, a)), b) < 1e-6);
      assert.ok(same, `${sig}: M carries the pattern onto itself (${dist(kind, a, b)})`);
      assert.equal(copyNear(set, locate, X, P, 1e-9 * u), null, `${sig}: no copy that near: none`);
    }
  }
});

test('movedItem: the copy in the hand goes where the hand goes, and the hand brought back puts the thing back', () => {
  for (const sig of SURFACES) {
    const { set, locate } = lay(sig), kind = set.kind, u = unitOf(set), r = rnd(sig.length * 17 + 5);
    for (const type of TYPES) for (let k = 0; k < 4; k++) {
      const s = somewhere(kind, r, kind === 'S' ? 1.2 : 2 * u), it = makeElement(kind, type, s.p, s.d, { r: 0.2 * u, speed: type === 'wheel' ? 1 : 0.6 * u });
      assert.ok(it, `${sig} ${type}: stood`);
      // (the hand takes a copy of it some pieces away, a little off its middle)
      const Y = somewhere(kind, r, kind === 'S' ? 1.2 : 2.5 * u).p, G = mul3(Array.from(locate(Y).g), Array.from(locate(it.at).f));
      const c = fixPoint(kind, apply3(G, it.at)), P0 = fixPoint(kind, step(kind, c, turned(kind, c, someDir(kind, c), 6.3 * r()), 0.02 * u));
      const held = copyNear(set, locate, it.at, P0, 0.05 * u);
      assert.ok(held, `${sig} ${type}: held`);
      const P1 = fixPoint(kind, step(kind, P0, turned(kind, P0, someDir(kind, P0), 6.3 * r()), (kind === 'S' ? 0.7 : 1.3 * u) * r()));
      const T = slide(kind, P0, P1), moved = movedItem(kind, it, held.M, T);
      assert.ok(moved, `${sig} ${type}: moved`);
      const was = fixPoint(kind, apply3(held.M, it.at)), is = fixPoint(kind, apply3(held.M, moved.at));
      assert.ok(dist(kind, is, fixPoint(kind, apply3(T, was))) < 1e-8, `${sig} ${type}: the copy in the hand went with the hand`);
      // (the point of it that the hand holds is under the hand: as far from the copy's middle, and the middle as far from where the hand is)
      assert.ok(Math.abs(dist(kind, is, P1) - dist(kind, was, P0)) < 1e-8, `${sig} ${type}: the hand still holds the point it took`);
      const aimWas = apply3(T, apply3(held.M, it.aim)), aimIs = apply3(held.M, moved.aim);
      assert.ok(Math.hypot(aimIs[0] - aimWas[0], aimIs[1] - aimWas[1], aimIs[2] - aimWas[2]) < 1e-7, `${sig} ${type}: and its heading with it`);
      for (const key of ['id', 'type', 'ink', 'w', 'a', 'r', 'n', 'speed', 'life', 'phase']) assert.equal(moved[key], it[key], `${sig} ${type}: its ${key} is as it was`);
      const back = movedItem(kind, moved, held.M, slide(kind, P1, P0));
      assert.ok(back && dist(kind, back.at, it.at) < 1e-8, `${sig} ${type}: the hand brought back puts it back`);
    }
  }
});

test('movedItem: no copy changes its colour or its time, the one in the hand least of all', () => {
  for (const [sig, text] of ASSIGNED) {
    const { set, locate } = lay(sig, text), kind = set.kind, u = unitOf(set), N = set.N, inv = set.tc.inv, r = rnd(sig.length * 13 + text.length);
    assert.ok(N > 1, `${sig} ${text}: more than one value`);
    const srcOf = (vi, hv) => set.mul[vi * N + inv[hv]];
    const seen = new Set();
    for (const type of TYPES) for (let k = 0; k < 10; k++) {
      const s = somewhere(kind, r, kind === 'S' ? 1.2 : 2 * u), it = makeElement(kind, type, s.p, s.d, { r: 0.2 * u, speed: type === 'wheel' ? 1 : 0.6 * u });
      const Y = somewhere(kind, r, kind === 'S' ? 1.2 : 2.5 * u).p, G = mul3(Array.from(locate(Y).g), Array.from(locate(it.at).f));
      const c = fixPoint(kind, apply3(G, it.at)), held = copyNear(set, locate, it.at, c, 0.05 * u);
      assert.ok(held, `${sig} ${type}: held`);
      const P1 = fixPoint(kind, step(kind, c, turned(kind, c, someDir(kind, c), 6.3 * r()), (kind === 'S' ? 0.9 : 1.6 * u) * r()));
      const moved = movedItem(kind, it, held.M, slide(kind, c, P1));
      // (the value a copy is shown with: the copy's own, after the thing's, as the view reads it)
      const shown = (thing, M) => srcOf(locate(fixPoint(kind, apply3(M, thing.at))).vi, foldItem(thing, set, locate).hv);
      const before = shown(it, held.M), after = shown(moved, held.M);
      seen.add(before);
      assert.equal(after, before, `${sig} ${text} ${type}: the copy in the hand is shown with the value it had`);
      assert.equal(shown(moved, I), 0, `${sig} ${text} ${type}: and the one he stood is still shown as he stood it`);
    }
    assert.ok(seen.size > 1, `${sig} ${text}: copies of more than one value were taken`);
  }
});

test('sizedItem: the end goes where the hand puts it, the middle stays, and the least size is kept', () => {
  for (const sig of SURFACES) {
    const { set, locate } = lay(sig), kind = set.kind, u = unitOf(set), r = rnd(sig.length * 7 + 3);
    for (const type of TYPES) for (let k = 0; k < 4; k++) {
      const s = somewhere(kind, r, kind === 'S' ? 1.2 : 2 * u), it = makeElement(kind, type, s.p, s.d, { r: 0.15 * u, w: 0.02 * u, speed: type === 'wheel' ? 1 : 0.6 * u, life: type === 'pulse' ? 2 : 1 });
      // (the end of a copy some pieces away: found by the end itself, as the hand finds it)
      const E = endOf(kind, it), Y = somewhere(kind, r, kind === 'S' ? 1.2 : 2.5 * u).p, G = mul3(Array.from(locate(Y).g), Array.from(locate(E).f));
      const e = fixPoint(kind, apply3(G, E)), held = copyNear(set, locate, E, e, 0.05 * u);
      assert.ok(held, `${sig} ${type}: its end is held`);
      const c = fixPoint(kind, apply3(held.M, it.at));
      assert.ok(Math.abs(dist(kind, c, fixPoint(kind, apply3(held.M, E))) - endFar(it)) < 1e-8, `${sig} ${type}: the end stands endFar from the middle`);
      // (the hand's new place: within what a cannon and a pulse may be, and what a sphere holds)
      const far = (type === 'cannon' ? 0.3 : 0.4) * u * (0.4 + r()), P = fixPoint(kind, step(kind, c, turned(kind, c, someDir(kind, c), 6.3 * r()), far));
      const sized = sizedItem(kind, it, held.M, P, 0.01 * u);
      assert.ok(sized, `${sig} ${type}: sized`);
      assert.ok(dist(kind, sized.at, it.at) < 1e-12, `${sig} ${type}: the middle stays`);
      assert.ok(Math.abs(endFar(sized) - far) < 1e-8 * Math.max(1, far), `${sig} ${type}: it is as large as the hand is far (${endFar(sized)} for ${far})`);
      assert.ok(dist(kind, fixPoint(kind, apply3(held.M, endOf(kind, sized))), P) < 1e-7, `${sig} ${type}: and its end is under the hand`);
      for (const key of ['id', 'type', 'ink', 'a', 'n', 'life', 'phase']) assert.equal(sized[key], it[key], `${sig} ${type}: its ${key} is as it was`);
      if (type === 'wheel') assert.ok(sized.w <= 0.4 * sized.r + 1e-12 && sized.w <= it.w, `${sig}: a small wheel's line is no wider than it bears`);
      // (a hand on the middle itself: the least size, and the heading it had)
      const least = sizedItem(kind, it, held.M, c, 0.01 * u);
      assert.ok(least && Math.abs(endFar(least) - 0.01 * u) < 1e-9 * u, `${sig} ${type}: the least size`);
      assert.deepEqual(least.aim, it.aim, `${sig} ${type}: with the heading it had`);
      assert.equal(sizedItem(kind, { ...it, type: 'stroke' }, held.M, P, 0.01 * u), null, 'a stroke has no end to take');
    }
  }
});

test('sizedItem keeps to what a cannon and a pulse may be, as the store will read them', () => {
  const { set, locate } = lay('*442'), kind = set.kind;
  const can = makeElement(kind, 'cannon', [0.1, 0.2, 1], [1, 0, 0], { speed: 1, n: 2 }), M = copyNear(set, locate, can.at, can.at, 1e-6).M;
  const big = sizedItem(kind, can, M, [1e6, 0.2, 1], 0.001), small = sizedItem(kind, can, M, [0.1, 0.2, 1], 1e-9);
  assert.equal(big.speed, CANNON.speedMost, 'the fastest a cannon may be');
  assert.equal(small.speed, CANNON.speedLeast, 'and the slowest');
  assert.deepEqual(kept(big), big, 'what it gives is what the drawing keeps');
  const pul = makeElement(kind, 'pulse', [0.1, 0.2, 1], [1, 0, 0], { speed: 1, n: 1 });
  assert.equal(sizedItem(kind, pul, M, [1e6, 0.2, 1], 0.001).speed, PULSE.speedMost, 'the fastest a pulse may grow');
});

test('gripOn: a chosen thing is taken by its end where the hand is nearer that, by its middle otherwise, and elsewhere not at all', () => {
  for (const sig of SURFACES) {
    const { set } = lay(sig), kind = set.kind, u = unitOf(set), r = rnd(sig.length * 3 + 11);
    for (const type of TYPES) {
      const s = somewhere(kind, r, kind === 'S' ? 1.0 : 1.5 * u);
      const it = makeElement(kind, type, s.p, s.d, { r: 0.3 * u, speed: type === 'wheel' ? 1 : type === 'cannon' ? 1.2 * u : 0.3 * u }), lim = 0.04 * u;
      const E = endOf(kind, it);
      assert.ok(dist(kind, it.at, E) > 2.5 * lim, `${sig} ${type}: the two are apart`);
      const mid = gripOn(kind, it, null, it.at, lim), end = gripOn(kind, it, null, E, lim);
      assert.ok(mid && mid.what === 'move', `${sig} ${type}: the middle carries`);
      assert.ok(end && end.what === 'size', `${sig} ${type}: the end sizes`);
      assert.ok(off(mid.M, I) === 0 && dist(kind, mid.mid, it.at) < 1e-12, `${sig} ${type}: with no symmetry named it is the copy he made`);
      // (a little off each, still within reach)
      const nearMid = fixPoint(kind, step(kind, it.at, fixDir(kind, it.at, it.aim) || someDir(kind, it.at), 0.5 * lim));
      assert.equal(gripOn(kind, it, null, nearMid, lim).what, 'move', `${sig} ${type}: near the middle`);
      // (half-way between the two, out of reach of both: the hand has taken nothing)
      const between = fixPoint(kind, step(kind, it.at, it.aim, 0.5 * endFar(it)));
      assert.equal(gripOn(kind, it, null, between, lim), null, `${sig} ${type}: between the two it is held by neither`);
      // (a thing so small that the two are one place: the nearer of the two)
      const tiny = sizedItem(kind, it, mid.M, fixPoint(kind, step(kind, it.at, it.aim, 0.5 * lim)), 1e-6 * u);
      const tinyEnd = endOf(kind, tiny);
      assert.equal(gripOn(kind, tiny, null, tinyEnd, lim).what, 'size', `${sig} ${type}: a small thing, at its end`);
      assert.equal(gripOn(kind, tiny, null, tiny.at, lim).what, 'move', `${sig} ${type}: a small thing, at its middle`);
    }
  }
  assert.equal(gripOn('E', { type: 'stroke', raw: [0, 0, 1] }, null, [0, 0, 1], 1), null, 'a stroke is not taken');
  assert.equal(gripOn('E', null, null, [0, 0, 1], 1), null);
});

// The reach is so many pixels, and a pixel is a different length at different places of a chart: at the rim of a disc
// and at a plane's horizon it is a long way. Measured at the press alone, a press at the rim took the chosen thing from
// 560 px away (the section's sweep of the whole picture said so, Mon 14 Dec 2026). The page asks the screen: gripOn
// takes how far the press is from a place, in parts of the reach.
test('gripOn: with the screen\'s word of how far the press is from each place, the nearer within reach takes it, and a place not shown is not taken', () => {
  for (const kind of KINDS) {
    const r = rnd(kind.charCodeAt(0) + 7), s = somewhere(kind, r, kind === 'S' ? 0.5 : 0.8);
    const it = makeElement(kind, 'wheel', s.p, s.d, { r: 0.4, speed: 1 }), E = endOf(kind, it);
    const say = (m, e) => (X) => (dist(kind, X, it.at) < 1e-9 ? m : dist(kind, X, E) < 1e-9 ? e : Infinity);
    const P = fixPoint(kind, step(kind, it.at, it.aim, -1.2));       // (the press: where it is does not matter here)
    assert.equal(gripOn(kind, it, null, P, say(0.5, 3)).what, 'move', `${kind}: the middle within reach`);
    assert.equal(gripOn(kind, it, null, P, say(3, 0.5)).what, 'size', `${kind}: the end within reach`);
    assert.equal(gripOn(kind, it, null, P, say(0.6, 0.4)).what, 'size', `${kind}: both, and the end nearer`);
    assert.equal(gripOn(kind, it, null, P, say(0.4, 0.6)).what, 'move', `${kind}: both, and the middle nearer`);
    assert.equal(gripOn(kind, it, null, P, say(1.5, 2)), null, `${kind}: neither within reach`);
    assert.equal(gripOn(kind, it, null, P, say(Infinity, Infinity)), null, `${kind}: neither shown`);
    assert.equal(gripOn(kind, it, null, P, say(Infinity, 0.9)).what, 'size', `${kind}: the end shown, the middle not`);
    // (by the copy M shows: its places are asked, and not those of the copy he made)
    const M = slide(kind, it.at, fixPoint(kind, step(kind, it.at, it.aim, 2.5))), g = gripOn(kind, it, M, P, (X) => (dist(kind, X, fixPoint(kind, apply3(M, it.at))) < 1e-9 ? 0.2 : Infinity));
    assert.ok(g && g.what === 'move' && dist(kind, g.mid, fixPoint(kind, apply3(M, it.at))) < 1e-9, `${kind}: the copy M shows`);
  }
});

// For some hours of Mon 14 Dec 2026 every copy of the chosen thing showed the two places and was taken by them. On a
// pattern of many copies the places that took the thing lay all over the picture: the pencil's check stood one wheel
// where three were asked (the whole ratchet said so), and on a phone no copy had the room to show them at all.
test('one copy shows the two places: a press on another copy takes nothing, a tap there brings them, and the copy carried is the one that keeps them', () => {
  let others = 0;
  for (const sig of SURFACES) {
    const { set, locate } = lay(sig), kind = set.kind, u = unitOf(set), r = rnd(sig.length * 5 + 3);
    for (const type of TYPES) {
      const s = somewhere(kind, r, kind === 'S' ? 0.7 : 0.9 * u);
      const it = makeElement(kind, type, s.p, s.d, { r: 0.06 * u, speed: type === 'wheel' ? 1 : type === 'cannon' ? 0.24 * u : 0.06 * u }), lim = 0.02 * u, rad = 0.015 * u;
      const E = endOf(kind, it);
      for (const wl of set.walls) {
        // (the copy of the thing that the wall's symmetry shows: next door)
        const W = Array.from(wl.g), at2 = fixPoint(kind, apply3(W, it.at)), end2 = fixPoint(kind, apply3(W, E));
        // (a thing that stands on the wall itself, or whose copy next door reaches back: nothing to tell here)
        if (Math.min(dist(kind, at2, it.at), dist(kind, at2, E), dist(kind, end2, it.at), dist(kind, end2, E)) < 3 * lim) continue;
        others++;
        assert.equal(gripOn(kind, it, null, at2, lim), null, `${sig} ${type}: the middle of the copy next door takes nothing`);
        assert.equal(gripOn(kind, it, null, end2, lim), null, `${sig} ${type}: nor does its end`);
        // (a tap goes to the copy whose middle is nearest it: on the copy he made, that one)
        const home = copyNear(set, locate, it.at, it.at, Infinity), tol = 0.01 * u;
        assert.ok(home && sameCopy(kind, it, home.M, null, tol), `${sig} ${type}: a tap on the copy he made is on the copy that has the two`);
        // (a tap on the copy next door brings the two places to it: copyNear says which copy is under the tap)
        const near = copyNear(set, locate, it.at, at2, Infinity);
        assert.ok(near && dist(kind, fixPoint(kind, apply3(near.M, it.at)), at2) < 1e-7 * u, `${sig} ${type}: the copy under the tap is found`);
        assert.equal(sameCopy(kind, it, near.M, null, tol), false, `${sig} ${type}: and it is not the copy he made`);
        const again = copyNear(set, locate, it.at, fixPoint(kind, step(kind, at2, someDir(kind, at2), 0.3 * rad)), Infinity);
        assert.ok(again && sameCopy(kind, it, again.M, near.M, tol), `${sig} ${type}: once it has the two, a tap on it is on the copy that has them`);
        const g2 = gripOn(kind, it, near.M, at2, lim), e2 = gripOn(kind, it, near.M, end2, lim);
        assert.ok(g2 && g2.what === 'move' && e2 && e2.what === 'size', `${sig} ${type}: and it is taken by its own middle and end`);
        assert.equal(gripOn(kind, it, near.M, it.at, lim), null, `${sig} ${type}: and the copy he made no longer is`);
        // (carried from there, it is still the copy that this symmetry shows: the hand keeps the symmetry and nothing else)
        const to = fixPoint(kind, step(kind, at2, someDir(kind, at2), 0.11 * u)), went = movedItem(kind, it, g2.M, slide(kind, at2, to));
        assert.ok(went && dist(kind, fixPoint(kind, apply3(near.M, went.at)), to) < 1e-7 * u, `${sig} ${type}: the copy carried is where the hand left it, by the same symmetry`);
        assert.equal(gripOn(kind, went, near.M, to, lim).what, 'move', `${sig} ${type}: and is taken there again`);
      }
    }
  }
  assert.ok(others >= 60, `a copy next door was asked (${others})`);
});

test('a folded thing has its end where the thing as drawn has it', () => {
  for (const sig of SURFACES) {
    const { set, locate } = lay(sig), kind = set.kind, u = unitOf(set), r = rnd(sig.length + 91);
    for (const type of TYPES) {
      const s = somewhere(kind, r, kind === 'S' ? 1.2 : 2 * u), it = makeElement(kind, type, s.p, s.d, { r: 0.2 * u, speed: type === 'wheel' ? 1 : 0.5 * u });
      const f = foldItem(it, set, locate);
      assert.ok(dist(kind, fixPoint(kind, apply3(f.h, endOf(kind, f))), endOf(kind, it)) < 1e-8, `${sig} ${type}`);
    }
  }
});

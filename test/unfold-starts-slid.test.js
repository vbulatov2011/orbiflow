// The first leg of Unfold with the Twist and the Length of a cut moved, and the small maps its starts are made of
// (unfold-cell.js): the tests of the sweep of unfold-starts.test.js (his notes on the clunky transitions, 10 Dec 2026;
// Fri 11 Dec 2026, 18:27 on 22×, 20:54 on ∗642) that need no sweep of the whole catalogue: they build the few surfaces
// they turn and no more, in a file of their own so that they run beside it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { cellOf, evenWithin, inNeedle, paperOf, ringOf, shareAt, turnAbout, turnOnto } from '../src/unfold-cell.js';
import { keptSurface, slidTo, plainFade, startOnFigure, wayOf, sub, len, narrowest } from './_unfold-start-helpers.js';

test('with the Twist and the Length of a cut moved: still no plain fade, the sheet on the figure as it stands then, and no end drawn together', () => {
  // (the Twist turns one end of a tube, or a crown, up to half a turn either way: past a third of a turn these began with
  //  a fade of two shapes, or were wrung through themselves)
  for (const s of ['*2*2', '*22*3', '*2i*', '*i*i', '*2i*i', '22*2', '22*i', '22*ii', '2f*i']) for (const [twist, longer] of [[0.12, 0], [0.25, -1.2], [0.37, 1.6], [0.5, 0], [-0.25, 0], [-0.37, 0]]) {
    const o = slidTo(s, twist, longer), name = `${s}, Twist ${twist}${longer ? `, Length ${longer > 0 ? '+' : ''}${longer}` : ''}`;
    assert.ok(!plainFade(o.pl) && o.pl.sets, `${name}: the sheet fades in beside the page's figure`);
    const { off, bare } = startOnFigure(o, 300), w = wayOf(o), thin = narrowest(o);
    assert.ok(off < (o.pl.kind === 'necks' ? 0.05 : 0.02) && bare < 0.04, `${name}: off the figure by ${off.toFixed(4)}, bare by ${bare.toFixed(4)}`);
    assert.ok(w.turned < 0.01, `${name}: ${(100 * w.turned).toFixed(2)} % of the sheet's area turns over on the way`);
    assert.ok(thin > 0.55, `${name}: an end draws together to ${thin.toFixed(2)} of its width`);
  }
});

// ---- what the starts are made of --------------------------------------------------------------------------------------------

test('the inside laid out from a rim: points that stay where they are stay, a ring that bows in too, and nothing is thrown outside', () => {
  // (a ring with a bay: the weight of a place seen from behind is below 0. Held above 0 it threw the points of ∗∞∞∞∞∞∞
  //  outside the figure by half its radius)
  const ring = [];
  for (let i = 0; i < 90; i++) { const a = (2 * Math.PI * i) / 90, r = 0.6 * (1 - 0.35 * Math.exp(-40 * (1 - Math.cos(a)))); ring.push([r * Math.cos(a), r * Math.sin(a), r * Math.cos(a), r * Math.sin(a)]); }
  const at = evenWithin(ring), q = [0, 0];
  for (let i = 0; i < 400; i++) {
    const a = i * 2.4, r = 0.6 * Math.sqrt(i / 400) * 0.97, k = 1 - 0.35 * Math.exp(-40 * (1 - Math.cos(a)));
    if (r > 0.96 * 0.6 * k) continue;
    const x = r * Math.cos(a), y = r * Math.sin(a), w = 1 / Math.sqrt(1 - x * x - y * y);
    at([x * w, y * w, w], q);
    assert.ok(Math.hypot(q[0] - x, q[1] - y) < 1e-9, `(${x}, ${y}) went to (${q})`);
  }
  // a cell's sides carried onto a circle, the mouth of the needle at each corner at infinity to one place of it: every
  // point of the cell lands within it
  const { S } = keptSurface('*iiii'), cell = cellOf(S.hyp), all = cell.sides.length, needles = cell.needlesOn({ side: 0, sides: all }), at1 = { P: [0, 0, 0], Q: [0, 0, 0], f: 0 };
  const round = (x, o) => { const a = (2 * Math.PI * x) / all; o[0] = Math.cos(a); o[1] = Math.sin(a); };
  const even = evenWithin(ringOf(cell.sides, (sd, dth, o) => round(cell.sides.indexOf(sd) + shareAt(sd, dth), o), needles, (nd, w, o) => round(nd.j, o)));
  let far = 0, tried = 0;
  for (let v = 0; v < S.n; v++) {
    paperOf(S.M.xy[2 * v], S.M.xy[2 * v + 1], 0, at1);
    if (needles.some((nd) => inNeedle(nd, at1).t < 1)) continue;              // (within a needle the starts go by the needle)
    even(at1.P, q); far = Math.max(far, Math.hypot(q[0], q[1])); tried++;
  }
  assert.equal(needles.length, 4);
  assert.ok(tried > 1000 && far > 0.8 && far < 1 + 1e-6, `the farthest of ${tried} at ${far}`);
});

test('a point on the paper\'s rim, as a corner at infinity can be to the last digit, has a place: far out that way, and at the end of its needle', () => {
  // (∞5∗23's is 1, 1.1e-15 on the disc: its one point had no number for a start, and two triangles of the needle's tip went with it)
  for (const [x, y] of [[1, 0], [1, 1.1e-15], [-0.6, 0.8], [0, -1.0000000000000002]]) {
    const at = paperOf(x, y, 0, { P: [0, 0, 0], Q: [0, 0, 0], f: 0 }), near = paperOf(x * (1 - 1e-9), y * (1 - 1e-9), 0, { P: [0, 0, 0], Q: [0, 0, 0], f: 0 });
    assert.ok(at.P.every(Number.isFinite) && at.P[2] > 1e7, `${x}, ${y}: ${at.P}`);
    for (const i of [0, 1]) assert.ok(Math.abs(at.P[i] / at.P[2] - near.P[i] / near.P[2]) < 1e-6, `${x}, ${y}: not where its neighbours go`);
    assert.equal(inNeedle({ n1: [0, 1, 0], n2: [0, -1, 0], mouth: 0.6 }, at).t, 0, 'the end of the needle');
  }
});

test('a point turned round an axle: right-handed, the axle itself still, and back again', () => {
  const at = (p, axle, a) => turnAbout(axle, a, p.slice());
  const near3 = (a, b) => assert.ok(len(sub(a, b)) < 1e-12, `${a} is not ${b}`);
  near3(at([1, 0, 0], { o: [0, 0, 0], d: [0, 0, 1] }, Math.PI / 2), [0, 1, 0]);
  near3(at([3, 2, 5], { o: [2, 2, 0], d: [0, 0, 1] }, Math.PI), [1, 2, 5]);
  const axle = { o: [0.3, -1, 2], d: [2 / 3, 1 / 3, 2 / 3] };
  near3(at([0.3 + 2, -1 + 1, 2 + 2], axle, 1.1), [2.3, 0, 4]);
  near3(at(at([1, 2, 3], axle, 0.7), axle, -0.7), [1, 2, 3]);
});

test('the corners of a mirror on the marks of a rim: by their orders, by the least turn, or not at all', () => {
  const mk = (list) => list.map((order, i) => ({ turn: (2 * Math.PI * (i + 0.5)) / list.length, order }));
  assert.equal(turnOnto([], []), 0);
  assert.equal(turnOnto(mk([2]), mk([3])), null);
  assert.equal(turnOnto(mk([2, 3]), mk([2, 3])), 0);
  assert.ok(Math.abs(Math.abs(turnOnto(mk([2, 3]), mk([3, 2]))) - Math.PI) < 1e-12);
  assert.ok(Math.abs(turnOnto(mk([2, 2, 3]), mk([3, 2, 2])) - (2 * Math.PI) / 3) < 1e-12 || Math.abs(turnOnto(mk([2, 2, 3]), mk([3, 2, 2])) + (4 * Math.PI) / 3) < 1e-12);
  assert.equal(turnOnto(mk([2, 3, 4]), mk([2, 4, 3])), null, 'the other way round');
});

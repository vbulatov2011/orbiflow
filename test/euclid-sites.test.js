// A flat surface's pattern is laid by sites: where each feature stands in one cell of the lattice, turned and
// mirrored as its copy there is (euclidean.js, modelOfEuclid: pointSites). A print draws a feature's figure once and
// sets it down at every site of the feature. So two sites of one feature must be copies of each other: the motion
// that takes the one site's frame to the other's has to be a symmetry of the pattern.
//
// His note of Fri 11 Dec 2026, 22:15, from the iPad: "looking at the pebbles view at the star 632, Some of the
// pebbles are overlapping, so that looks like a bug". The second 3-fold corner of ∗632 was set down turned as the
// first is, where it is the first one's mirror image (a sixth of a turn round): its pebble lay over its
// neighbours, and so did every other print's figure there. The class: every feature with more than one site, on
// every wallpaper.
import test from 'node:test';
import assert from 'node:assert/strict';

import { makeModel } from '../src/model.js';
import { modelOfEuclid } from '../src/euclidean.js';

const WALLPAPERS = ['o', '2222', '333', '442', '632', '**', '*x', 'xx', '22*', '22x', '2*22', '*2222', '3*3', '*333', '4*2', '*442', '*632'];
/** A site's frame as a motion of the plane: [a, b, tx, c, d, ty] takes the feature's own figure to its copy there. */
const frame = (s) => { const c = Math.cos(s.ang || 0), n = Math.sin(s.ang || 0); return s.flip ? [c, n, s.x, n, -c, s.y] : [c, -n, s.x, n, c, s.y]; };
const inv = (M) => { const det = M[0] * M[4] - M[1] * M[3], a = M[4] / det, b = -M[1] / det, c = -M[3] / det, d = M[0] / det; return [a, b, -(a * M[2] + b * M[5]), c, d, -(c * M[2] + d * M[5])]; };
const mul = (A, B) => [A[0] * B[0] + A[1] * B[3], A[0] * B[1] + A[1] * B[4], A[0] * B[2] + A[1] * B[5] + A[2], A[3] * B[0] + A[4] * B[3], A[3] * B[1] + A[4] * B[4], A[3] * B[2] + A[4] * B[5] + A[5]];
const at = (M, p) => [M[0] * p[0] + M[1] * p[1] + M[2], M[3] * p[0] + M[4] * p[1] + M[5]];

test('on every wallpaper the sites of one feature are copies of each other: the motion from one site\'s frame to another\'s is a symmetry of the pattern', () => {
  const said = [], wrong = [];
  let pairs = 0;
  for (const sig of WALLPAPERS) {
    const m = makeModel(sig);
    assert.equal(m.kind, 'E', `${sig}: a flat surface`);
    // (the pillow 2222 and the torus are laid by the cuts' own engine, flat.js, and have no list of sites)
    if (!m.euclid) { said.push(`${sig}: laid by its cuts`); continue; }
    const E = modelOfEuclid(m.st), sites = E.pointSites || [];
    // (every site of the pattern near the cell: the cell's own, moved by the lattice)
    const all = [];
    for (let i = -5; i <= 5; i++) for (let j = -5; j <= 5; j++) for (const s of sites) all.push({ f: s.f, x: s.x + i * E.v1[0] + j * E.v2[0], y: s.y + i * E.v1[1] + j * E.v2[1] });
    const size = Math.min(Math.hypot(E.v1[0], E.v1[1]), Math.hypot(E.v2[0], E.v2[1]));
    const isSite = (p, f) => all.some((q) => q.f === f && Math.hypot(q.x - p[0], q.y - p[1]) < 1e-6 * size);
    const byF = new Map();
    for (const s of sites) { if (!byF.has(s.f)) byF.set(s.f, []); byF.get(s.f).push(s); }
    let here = 0;
    for (const [f, list] of byF) {
      for (let k = 1; k < list.length; k++) {
        const T = mul(frame(list[k]), inv(frame(list[0])));
        for (const s of sites) {
          const p = at(T, [s.x, s.y]);
          if (!isSite(p, s.f)) { wrong.push(`${sig}: the motion that takes site 1 of feature ${f} to its site ${k + 1} (turned ${((list[k].ang || 0) * 180 / Math.PI).toFixed(0)}°${list[k].flip ? ', mirrored' : ''}; the first ${((list[0].ang || 0) * 180 / Math.PI).toFixed(0)}°${list[0].flip ? ', mirrored' : ''}) is no symmetry: it takes a site of feature ${s.f} at (${s.x.toFixed(3)}, ${s.y.toFixed(3)}) to (${p[0].toFixed(3)}, ${p[1].toFixed(3)}), where no such site stands`); break; }
        }
        here++; pairs++;
      }
    }
    said.push(`${sig} ${sites.length} sites, ${here} pairs`);
  }
  assert.deepEqual(wrong, [], `${wrong.length} pairs of sites that are no copies of each other`);
  assert.ok(pairs >= 12, `pairs of sites looked at: ${said.join('; ')}`);
  // (his case by name: the two 3-fold corners of ∗632 stand a sixth of a turn apart, as those of 632 do)
  for (const sig of ['*632', '632']) {
    const E = modelOfEuclid(makeModel(sig).st), three = E.pointSites.filter((s) => s.order === 3);
    assert.equal(three.length, 2, sig);
    const d = ((three[1].ang - three[0].ang) * 3) / Math.PI;
    assert.ok(Math.abs(d - Math.round(d)) < 1e-9 && Math.round(d) % 2 !== 0, `${sig}: the second 3-fold point is turned an odd number of sixths of a turn from the first (${d.toFixed(3)})`);
  }
});

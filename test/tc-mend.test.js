// "Time + Color", any permutation: one generator's permutation is set, and the others follow by the least change
// that the group allows, or the change cannot stand (tc-kernel.js, tcMend).
//
// His note of Fri 11 Dec 2026, 21:55, from the iPad, on 22× with three colours: "I selected, an impossible coloring.
// the controls should automatically disallow that. So when I'm selecting colorings which, or color cycles which are
// not possible, it should not allow me to do it ... or it should modify the other permutation to match. Like, do
// the simplest modification of the other permutation so that this first modification makes it possible. So for
// instance, for cyclic coloring, if I select the first generator to advance by some number of colors, sometimes it
// enforces a movement on the second generator. Do the similar thing with the permutations when I'm doing generic
// permutations."
//
// The truth each answer is held to is found by trying everything: every set of permutations of the other
// generators, each checked against the group (tcCheck), and the fewest transpositions among those that fit.
import test from 'node:test';
import assert from 'node:assert/strict';

import { tcGroup, tcGenSets, tcCheck, tcMend } from '../src/tc-kernel.js';
import { tcClear } from '../src/tc-store.js';
import { baseFluidDomain } from '../src/fluid-domain.js';
import { makeModel } from '../src/model.js';
import { permId, permInv, permMul, permCycles, imageOf } from '../src/tc-group.js';

const baseOf = (sig) => { tcClear(); return baseFluidDomain(makeModel(sig)); };
/** Every permutation of n colours. */
const allPerms = (n) => { const out = []; const go = (p, rest) => { if (!rest.length) { out.push(p); return; } rest.forEach((x, i) => go([...p, x], [...rest.slice(0, i), ...rest.slice(i + 1)])); }; go([], permId(n)); return out; };
/** The fewest transpositions that take p to q: the colours less the cycles of p⁻¹ q. */
const apart = (p, q) => { const r = permMul(permInv(p), q), seen = new Array(r.length).fill(false); let cyc = 0; for (let i = 0; i < r.length; i++) { if (seen[i]) continue; cyc++; for (let j = i; !seen[j]; j = r[j]) seen[j] = true; } return r.length - cyc; };
const same = (p, q) => p.length === q.length && p.every((x, i) => x === q[i]);
/** Every set of permutations, one for each of r generators, from the list. */
const tuples = (list, r) => { let out = [[]]; for (let i = 0; i < r; i++) out = out.flatMap((t) => list.map((p) => [...t, p])); return out; };

/**
 * One surface and one set of its generators, from where the permutations `start` stand: every generator set to
 * every permutation in turn, and tcMend's answer held to the truth. Returns counts, for the test's message.
 */
function sweep(sig, set, n, start = null) {
  const base = baseOf(sig), gens = tcGenSets(base)[set], k = gens.length, S = allPerms(n);
  const at = start || Array.from({ length: k }, () => permId(n));
  assert.ok(tcCheck(base, set, at.map((p) => ({ p, t: 0 })), 1).ok, `${sig}, set ${set}: the start fits the group`);
  // (which sets of permutations fit: found once, by trying each)
  const fits = tuples(S, k).filter((t) => tcCheck(base, set, t.map((p) => ({ p, t: 0 })), 1).ok);
  let mended = 0, kept = 0, refused = 0;
  for (let gen = 0; gen < k; gen++) {
    for (const p of S) {
      const images = at.map((q, i) => ({ p: i === gen ? p : q, t: 0 }));
      const with_ = fits.filter((t) => same(t[gen], p));
      const least = with_.length ? Math.min(...with_.map((t) => t.reduce((a, q, i) => a + (i === gen ? 0 : apart(at[i], q)), 0))) : -1;
      const got = tcMend(base, set, images, 1, gen), what = `${sig}, set ${set}, ${gens[gen].name} = ${permCycles(p)} from ${at.map(permCycles).join(' ')}`;
      if (least < 0) {
        assert.deepEqual(got, { ok: false, sure: true }, `${what}: nothing fits, and that is sure`);
        refused++;
        continue;
      }
      assert.equal(got.ok, true, `${what}: ${with_.length} sets fit`);
      assert.ok(same(got.perms[gen], p), `${what}: the one that was set stays as it was set`);
      assert.ok(tcCheck(base, set, got.perms.map((q) => ({ p: q, t: 0 })), 1).ok, `${what}: the answer fits the group`);
      const moved = got.perms.reduce((a, q, i) => a + (i === gen ? 0 : apart(at[i], q)), 0);
      assert.equal(moved, least, `${what}: ${moved} transpositions made, where ${least} are enough`);
      assert.equal(got.moved, least, `${what}: and it says so`);
      // (among the sets that move as few, the coloring with the fewest kinds of copy: the fewest values of the map)
      const kinds = (t) => imageOf(t.map((q) => ({ p: q, t: 0 })), 1, 1000).list.length;
      const fewest = Math.min(...with_.filter((t) => t.reduce((a, q, i) => a + (i === gen ? 0 : apart(at[i], q)), 0) === least).map(kinds));
      assert.equal(kinds(got.perms), fewest, `${what}: ${kinds(got.perms)} kinds of copy, where ${fewest} are enough at ${least} transpositions`);
      assert.deepEqual(got.changed, got.perms.map((q, i) => (i !== gen && !same(q, at[i]) ? i : -1)).filter((i) => i >= 0), `${what}: which generators it changed`);
      if (least) mended++; else kept++;
    }
  }
  return { k, fits: fits.length, mended, kept, refused };
}

test('three colours: on every surface tried, whatever generator is set to whatever permutation, the others follow by the fewest transpositions that fit the group, or nothing fits and the answer says so', () => {
  const said = [];
  for (const [sig, set] of [['22x', 0], ['xx', 0], ['o', 0], ['333', 0], ['*632', 0], ['*632', 1], ['*532', 0], ['*532', 1], ['*2222', 0], ['2223', 0]]) {
    const r = sweep(sig, set, 3);
    said.push(`${sig}${set ? ' (its smaller set)' : ''}: ${r.k} generators, ${r.fits} colorings; ${r.kept} as they are, ${r.mended} mended, ${r.refused} refused`);
    assert.ok(r.mended + r.kept + r.refused === r.k * 6, sig);
  }
  // (his own case: 22× has colorings that ask the other generator to follow, and permutations that no coloring has)
  const his = sweep('22x', 0, 3);
  assert.ok(his.mended > 0 && his.refused > 0, `22×: ${his.mended} mended and ${his.refused} refused (${said[0]})`);
  // (and by name: its glide turned through the three colours takes the half turn along, by one swap; the half turn
  //  itself cannot be a turn of three colours, whatever the glide is)
  const b22 = baseOf('22x'), id3 = permId(3), cyc = [1, 2, 0];
  const glide = tcMend(b22, 0, [id3, cyc].map((p) => ({ p, t: 0 })), 1, 1);
  assert.ok(glide.ok && glide.moved === 1 && glide.changed.join() === '0' && same(glide.perms[1], cyc) && apart(id3, glide.perms[0]) === 1, JSON.stringify(glide));
  assert.deepEqual(tcMend(b22, 0, [cyc, id3].map((p) => ({ p, t: 0 })), 1, 0), { ok: false, sure: true });
  // (∗632: a mirror that swaps two colours is followed by the mirror that must swap the same two: two kinds of copy, not six)
  const m632 = tcMend(baseOf('*632'), 0, [[0, 2, 1], id3, id3].map((p) => ({ p, t: 0 })), 1, 0);
  assert.ok(m632.ok && m632.moved === 1 && m632.perms.filter((p) => same(p, [0, 2, 1])).length === 2 && m632.perms.filter((p) => same(p, id3)).length === 1, JSON.stringify(m632));
});

test('from a coloring that is on, not from nothing: the others move from where they stand, and as little as may be', () => {
  // ∗632 with its three mirrors: a = (1 2), b = (1 2), c = e fits (the mirrors a and b swap two colours, c none)
  const base = baseOf('*632'), S = allPerms(3);
  const fits = tuples(S, 3).filter((t) => tcCheck(base, 0, t.map((p) => ({ p, t: 0 })), 1).ok && !t.every((p) => same(p, permId(3))));
  assert.ok(fits.length > 0, 'a coloring of ∗632 that is not the plain one');
  let n = 0;
  for (const start of fits.slice(0, 6)) { const r = sweep('*632', 0, 3, start); n += r.mended + r.kept + r.refused; }
  assert.ok(n >= 18 * Math.min(6, fits.length), `${n} cases from ${Math.min(6, fits.length)} colorings`);
});

test('four colours, two generators: every case still tried through, and the answer is sure', () => {
  for (const sig of ['22x', 'o']) {
    const r = sweep(sig, 0, 4);
    assert.ok(r.mended + r.kept + r.refused === 2 * 24, `${sig}: ${JSON.stringify(r)}`);
  }
});

test('what the answer may not claim: with too many permutations to try, none found is not "none"', () => {
  // (six colours, three other generators: 720 cubed sets; the search is cut short and says that it is not sure)
  const base = baseOf('*2222'), id = permId(6), threeCycle = [1, 2, 0, 3, 4, 5];
  const got = tcMend(base, 0, [threeCycle, id, id, id].map((p) => ({ p, t: 0 })), 1, 0, { tries: 2000, checks: 20, ms: 40 });
  // (a mirror is its own inverse: no coloring sends it to a turn of three colours. Tried through, that is sure; cut short, it is not.)
  assert.equal(got.ok, false);
  assert.equal(got.sure, false, 'cut short: not sure');
  const small = tcMend(baseOf('*2222'), 0, [[1, 2, 0], permId(3), permId(3), permId(3)].map((p) => ({ p, t: 0 })), 1, 0);
  assert.deepEqual(small, { ok: false, sure: true }, 'with three colours every set is tried: sure');
  // (a set that fits already is given back as it is; a generator that the set has not is no answer)
  const base2 = baseOf('o');
  assert.deepEqual(tcMend(base2, 0, [permId(3), permId(3)].map((p) => ({ p, t: 0 })), 1, 0), { ok: true, perms: [permId(3), permId(3)], moved: 0, changed: [] });
  assert.deepEqual(tcMend(base2, 0, [permId(3), permId(3)].map((p) => ({ p, t: 0 })), 1, 5), { ok: false, sure: false });
});

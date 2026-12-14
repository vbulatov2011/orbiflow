// The pencil under "Time + Color": a stroke's copies wait for their time, and where the assignment has offsets in
// time the stroke comes round every period (his notes of Fri 11 Dec 2026, 23:07 and 23:15; src/stroke-round.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { createStrokeRound, strokePeriod, ECHO_MOST, ROUND_MOST, ECHO_STEP, BRUSH_SLOTS } from '../src/stroke-round.js';
import { JET_LOOKS } from '../src/jets.js';

const STEP = 1 / 60;
/** A splat of the hand's: `tag` says which, for the reading of what was laid. */
const splat = (tag, more = {}) => ({ kind: 'E', uv: [0.1, 0.2], v: [1, 0], color: [0.9, 0.2, 0.1], radius: 0.05, tag, ...more });
/** The plan strokeEchoes would give for these splats: one copy of each in every other kind, after that kind's wait. */
const planFor = (splats, waits, perms = []) => waits.flatMap((wait, k) => splats.map((s) => ({ wait, kind: k + 1, perm: perms[k] || null, s: { ...s, tag: `${s.tag}@${k + 1}` } })))
  .sort((a, b) => a.wait - b.wait);
/** Run the Jets' clock from `from` to `to`, a step at a time: [{ t, tag, s }] of what was laid. */
function run(sr, from, to, out = []) {
  const steps = Math.round((to - from) / STEP);
  for (let i = 1; i <= steps; i++) { const t = from + i * STEP; sr.feed(t, (s) => out.push({ t, tag: s.tag, s })); }
  return out;
}
const timesOf = (laid, tag) => laid.filter((x) => x.tag === tag).map((x) => x.t);
const near = (a, b, tol = 2.5 * STEP) => Math.abs(a - b) <= tol;

test('a stroke under an offset in time comes round every period, in its own copy and in every other', () => {
  // (the list: two, three, four and six kinds of copy; waits as a mirror of half a period, a turn of a third, and mixed)
  const cases = [
    { period: 6, waits: [3] },
    { period: 6, waits: [2, 4] },
    { period: 6, waits: [0, 3, 3] },
    { period: 4.5, waits: [0.75, 1.5, 2.25, 3, 3.75] },
  ];
  for (const { period, waits } of cases) {
    const sr = createStrokeRound(), t0 = 1.234, hand = [splat('a'), splat('b'), splat('c')];
    const n = sr.add(hand, planFor(hand, waits), t0, period, 1, null);
    assert.equal(n, hand.length * (waits.length + 1), 'the stroke itself and each copy are set waiting');
    assert.equal(sr.stats().going, n, 'and all of them go round');
    const laid = run(sr, t0, t0 + 5 * period + 0.5);
    for (const s of hand) {
      const own = timesOf(laid, s.tag);
      assert.equal(own.length, 5, `${s.tag}: the hand's own splat came again five times in five periods (${own.length})`);
      own.forEach((t, k) => assert.ok(near(t, t0 + (k + 1) * period), `${s.tag}: return ${k + 1} at ${t.toFixed(3)}, a period after the last`));
      waits.forEach((w, k) => {
        const copy = timesOf(laid, `${s.tag}@${k + 1}`), want = Math.floor((5 * period + 0.5 - w) / period) + 1;
        assert.equal(copy.length, want, `${s.tag}@${k + 1}: laid ${copy.length} times of ${want}`);
        copy.forEach((t, j) => assert.ok(near(t, t0 + w + j * period), `${s.tag}@${k + 1}: time ${j} at ${t.toFixed(3)}`));
      });
    }
    // (nothing drifts: the hundredth return is a hundred periods on, to the step)
    const far = run(sr, t0 + 5 * period + 0.5, t0 + 100 * period + 0.5);
    const last = timesOf(far, 'a').pop();
    assert.ok(near(last, t0 + 100 * period, 1.5 * STEP), `the hundredth return of a at ${last.toFixed(3)} of ${(t0 + 100 * period).toFixed(3)}`);
    assert.equal(sr.stats().going, n, 'as many go round after a hundred periods as at first');
    // (what the page counts: every laying but a copy's first is a return)
    const st = sr.stats();
    assert.equal(st.laid, laid.length + far.length);
    assert.equal(st.rounds, st.laid - hand.length * waits.length, 'a return is a laying of what was laid there a period before');
  }
});

test('with colours alone nothing comes round: each copy is laid once, as before', () => {
  const sr = createStrokeRound(), hand = [splat('a'), splat('b')];
  sr.add(hand, planFor(hand, [0, 0]), 2, 0, 1, null);
  assert.equal(sr.stats().going, 0);
  assert.equal(sr.stats().waiting, 4);
  const laid = run(sr, 2, 40);
  assert.deepEqual(laid.map((x) => x.tag).sort(), ['a@1', 'a@2', 'b@1', 'b@2']);
  assert.equal(sr.stats().waiting, 0, 'nothing waits when the copies are laid');
  assert.equal(sr.stats().rounds, 0);
});

test('a copy throws the sparks of its stroke, in the colour of its copy, and so does every return', () => {
  const recolour = (rgb, perm) => (perm[0] === 1 ? [rgb[1], rgb[0], rgb[2]] : rgb);
  const sparks = { sparks: 4, sparkFrom: 37, sparkTint: [1, 0.6, 0.5], sparkSize: 0.01, sparkKick: 2, sparkRho: 0.03, sparkSpread: 0.65 };
  const hand = [splat('a'), splat('b', sparks)];
  const sr = createStrokeRound({ slot0: 36 });
  sr.hand(1, sparks.sparkTint, 0);
  sr.add(hand, planFor(hand, [3], [[1, 0]]), 0, 6, 1, recolour);
  const laid = run(sr, 0, 13);
  const copies = laid.filter((x) => x.tag === 'b@1'), own = laid.filter((x) => x.tag === 'b');
  assert.equal(copies.length, 2);
  assert.equal(own.length, 2);
  for (const x of copies) {
    assert.equal(x.s.sparks, 4, 'the copy has the stroke\'s sparks');
    for (const k of ['sparkSize', 'sparkKick', 'sparkRho', 'sparkSpread']) assert.equal(x.s[k], sparks[k], `and its ${k}`);
    assert.deepEqual(x.s.sparkTint, [0.6, 1, 0.5], 'in the tint its colours give');
    assert.deepEqual(x.s.color, [0.2, 0.9, 0.1], 'as its ink is');
    assert.ok(x.s.sparkFrom >= 36 && x.s.sparkFrom < 36 + BRUSH_SLOTS, 'from one of the pencil\'s emitters');
    assert.notEqual(x.s.sparkFrom, 37, 'and not from the one whose sparks have the hand\'s tint');
  }
  for (const x of own) {
    assert.equal(x.s.sparks, 4, 'the return has them');
    assert.deepEqual(x.s.sparkTint, sparks.sparkTint);
    assert.equal(x.s.sparkFrom, 37, 'from the emitter that has that tint');
  }
  assert.equal(sr.stats().sparked, 4 * (copies.length + own.length), 'the page counts the sparks they asked for');
  // (a splat with no sparks gets none)
  for (const x of laid.filter((y) => y.tag === 'a' || y.tag === 'a@1')) assert.equal(x.s.sparks, undefined);
});

test('sparks of one tint share an emitter; another tint takes the one left alone the longest', () => {
  const sr = createStrokeRound({ slot0: 36 });
  const A = [1, 0.5, 0.5], B = [0.5, 1, 0.5], C = [0.5, 0.5, 1], D = [1, 1, 0.5], E = [1, 0.5, 1];
  sr.hand(2, A, 10);
  assert.equal(sr.slotFor(A, 11), 2, 'the hand\'s tint: the hand\'s emitter');
  assert.equal(sr.slotFor([1, 0.505, 0.5], 11.5), 2, 'a tint a hair off is the same tint');
  const b = sr.slotFor(B, 12), c = sr.slotFor(C, 13), d = sr.slotFor(D, 14);
  assert.equal(new Set([2, b, c, d]).size, 4, 'four tints, four emitters');
  assert.equal(sr.slotFor(B, 15), b, 'a tint keeps its emitter');
  // (a fifth: the one whose tint was used longest ago, which is the hand's A, last at 11.5)
  assert.equal(sr.slotFor(E, 16), 2);
  // (and then C's, last at 13)
  assert.equal(sr.slotFor(A, 17), c);
  // (out of range, or no tint: nothing is noted)
  sr.hand(7, A, 18); sr.hand(-1, A, 18); sr.hand(0, null, 18);
  assert.equal(sr.slotFor(B, 19), b);
});

test('more than can go round: the oldest strokes are let go, whole, and never the one under the hand', () => {
  const sr = createStrokeRound({ roundMost: 20 });
  const stroke = (id, k, t) => { const hand = Array.from({ length: k }, (_, i) => splat(`s${id}.${i}`)); return sr.add(hand, planFor(hand, [3]), t, 6, id, null); };
  const ids = () => [...new Set(sr.waiting().map((e) => e.id))].sort((a, b) => a - b);
  stroke(1, 4, 0);
  stroke(2, 4, 0.5);
  assert.deepEqual(ids(), [1, 2]);
  assert.equal(sr.stats().going, 16);
  stroke(3, 4, 1);                                  // (24 would go round: the oldest goes)
  assert.deepEqual(ids(), [2, 3], 'stroke 1 is let go');
  assert.equal(sr.stats().going, 16);
  assert.equal(sr.stats().let, 8, 'whole: its four splats and their four copies');
  // (a piece more of the stroke under the hand: stroke 2 goes, 3 stays though it is over by itself)
  stroke(3, 9, 1.2);
  assert.deepEqual(ids(), [3]);
  assert.equal(sr.stats().going, 26, 'the stroke under the hand is kept whole');
  // (what was let go is not laid again)
  const laid = run(sr, 1.2, 20);
  assert.ok(laid.length > 0 && laid.every((x) => x.tag.startsWith('s3.')), 'only stroke 3 comes round');
  // (colours alone: nothing goes round, so nothing is let go for it)
  const once = createStrokeRound({ roundMost: 4 });
  const hand = Array.from({ length: 30 }, (_, i) => splat(`h${i}`));
  once.add(hand, planFor(hand, [0]), 0, 0, 1, null);
  once.add(hand, planFor(hand, [0]), 0, 0, 2, null);
  assert.equal(once.stats().waiting, 60);
  assert.equal(once.stats().let, 0);
});

test('a crowd that falls due together is laid a few a step, in the order it fell due, and is not late the next time', () => {
  const sr = createStrokeRound(), hand = Array.from({ length: 30 }, (_, i) => splat(`h${i}`));
  sr.add(hand, [], 0, 6, 1, null);
  const laid = run(sr, 0, 6.2), per = new Map();
  for (const x of laid) per.set(x.t, (per.get(x.t) || 0) + 1);
  assert.equal(laid.length, 30);
  assert.ok([...per.values()].every((n) => n <= ECHO_STEP), `at most ${ECHO_STEP} a step (${[...per.values()]})`);
  assert.equal(per.size, 3, 'thirty in three steps');
  assert.deepEqual(laid.map((x) => x.tag), hand.map((s) => s.tag), 'in the order the hand laid them');
  const second = run(sr, 6.2, 12.2);
  assert.equal(second.length, 30);
  assert.ok(near(second[0].t, 12, 1.5 * STEP) && near(second[29].t, 12 + 2 * STEP, 1.5 * STEP), 'the second time they fall due at the period, not later by what they waited');
  // (a hundred times round, the last of the crowd is two steps behind the first, as the first time)
  const far = run(sr, 12.2, 600.2), lastRound = far.slice(-30);
  assert.ok(near(lastRound[0].t, 600, 1.5 * STEP) && near(lastRound[29].t, 600 + 2 * STEP, 1.5 * STEP), `the hundredth time at ${lastRound[0].t.toFixed(3)} to ${lastRound[29].t.toFixed(3)}`);
});

test('too many waiting are refused and counted; a change of the piece lets all go', () => {
  const sr = createStrokeRound({ most: 10, roundMost: 1000 }), hand = Array.from({ length: 4 }, (_, i) => splat(`h${i}`));
  sr.add(hand, planFor(hand, [3]), 0, 6, 1, null);
  sr.add(hand, planFor(hand, [3]), 0, 6, 2, null);
  assert.equal(sr.stats().waiting, 10);
  assert.equal(sr.stats().lost, 6);
  assert.ok(sr.stats().next > 0);
  sr.clear();
  assert.deepEqual({ ...sr.stats(), laid: 0, lost: 0, let: 0, rounds: 0 }, { waiting: 0, going: 0, rounds: 0, laid: 0, sparked: 0, lost: 0, let: 0, next: null });
  assert.equal(run(sr, 0, 20).length, 0);
  assert.ok(ECHO_MOST >= 2 * ROUND_MOST, 'the strokes that go round leave room for copies that wait');
});

test('what the page counts as going round is what waits to come round, whatever is done', () => {
  let seed = 12345;
  const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
  const sr = createStrokeRound({ roundMost: 120, most: 400 });
  let t = 0, id = 0;
  for (let i = 0; i < 400; i++) {
    const r = rnd();
    if (r < 0.35) {
      const hand = Array.from({ length: 1 + Math.floor(6 * rnd()) }, (_, k) => splat(`x${i}.${k}`));
      if (rnd() < 0.5) id++;
      sr.add(hand, planFor(hand, rnd() < 0.5 ? [3] : [0, 2, 4]), t, rnd() < 0.7 ? 6 : 0, Math.max(1, id), null);
    } else if (r < 0.37) sr.clear();
    else { t += STEP * (1 + Math.floor(40 * rnd())); sr.feed(t, () => {}); }
    const q = sr.waiting(), st = sr.stats();
    assert.equal(st.going, q.filter((e) => e.round).length, `step ${i}: going`);
    assert.equal(st.waiting, q.length);
    for (let k = 1; k < q.length; k++) assert.ok(q[k - 1].due <= q[k].due, `step ${i}: in the order they fall due`);
  }
});

test('a stroke comes round by the film\'s period where a symmetry costs a part of it, and not at all where none does', () => {
  assert.equal(strokePeriod({ m: 2, n: 1, period: 6 }), 6);
  assert.equal(strokePeriod({ m: 3, n: 6, period: 4.5 }), 4.5);
  assert.equal(strokePeriod({ m: 1, n: 6, period: 6 }), 0, 'colours alone');
  assert.equal(strokePeriod({ m: 2, n: 1, period: 0 }), 0);
  assert.equal(strokePeriod(null), 0, 'no assignment');
  // (real pieces, with what strokeEchoes plans for them: test/stroke-echo.test.js)
});

test('strokeRound compacts head cursor and drops oldest whole strokes smoothly at full capacity', () => {
  const sr = createStrokeRound({ roundMost: 600, most: 1600 });
  let t = 0;
  for (let frame = 0; frame < 300; frame++) {
    t += STEP;
    const hand = Array.from({ length: 4 }, (_, k) => splat(`f${frame}.${k}`));
    sr.add(hand, planFor(hand, [1.5, 3, 4.5]), t, 6, Math.floor(frame / 5) + 1, null);
    sr.feed(t, () => {});
  }
  const q = sr.waiting();
  const st = sr.stats();
  assert.equal(st.waiting, q.length);
  assert.ok(st.going <= 600 && st.let > 0, `oldest strokes let go above roundMost (going=${st.going}, let=${st.let})`);
  for (let i = 1; i < q.length; i++) assert.ok(q[i - 1].due <= q[i].due, 'queue stays sorted after compaction');
});

// ---- the period kept at every rate of the solver, and the fade only a stroke going round slows (until Sun 13 Dec 2026
// stroke-continuity.test.js)
// The governor can step the simulation every second draw. With 2400 returning
// splats, an unconditional twelve per step loses ground every six-second period.
test('a full period of strokes keeps time at normal, reduced and irregular solver rates', () => {
  for (const count of [ROUND_MOST, ECHO_MOST]) for (const steps of [[1], [2], [3], [1, 2, 3]]) {
    const q = createStrokeRound();
    const period = 6, frames = 60 * period;
    // A single held stroke and its copies. The hand may exceed the ordinary limit.
    for (let i = 0; i < count / 2; i++) {
      const at = i / (count / 2) * period;
      q.add([{ i }], [{ s: { i }, wait: period / 2 }], at, period, 1);
    }
    let tick = 0, late = 0;
    for (let i = 0; tick < 8 * frames; i++) {
      const dt = steps[i % steps.length] / 60;
      tick += steps[i % steps.length];
      q.feed(tick / 60, () => {}, dt);
      late = Math.max(late, tick / 60 - q.stats().next);
    }
    assert.ok(late < 1 / 60, `${count} splats at steps ${steps} fell ${late.toFixed(3)} s behind`);
    assert.equal(q.stats().going, count);
    assert.equal(q.stats().lost, 0);
  }
});

test('only a circulating stroke extends the half-life of fading ink', () => {
  const q = createStrokeRound(), base = JET_LOOKS.glow.dyeFade;
  for (const tc of [null, { m: 1, period: 6 }, { m: 2, period: 6 }, { m: 3, period: 4.5 }]) {
    const period = strokePeriod(tc);
    assert.equal(q.dyeFade(base), base);
    q.add([{}], tc ? [{ s: {}, wait: period / 2 }] : [], 0, period, 1);
    assert.equal(q.dyeFade(JET_LOOKS.fill.dyeFade), 1);
    if (period) {
      assert.ok(Math.abs(q.dyeFade(base) ** (60 * period) - 0.5) < 1e-12);
      assert.equal(q.dyeFade(0.999), 0.999);
    } else assert.equal(q.dyeFade(base), base);
    q.clear();
    assert.equal(q.dyeFade(base), base);
  }
});

test('strokes crossing a period boundary return on the same solver ticks', () => {
  const period = 6;
  for (const hz of [30, 60, 120]) {
    const q = createStrokeRound(), hits = [];
    let clock = period - 1 / hz;
    for (let tick = 0; tick <= 2 * period * hz + 1; tick++) {
      if (tick < 2) q.add([{ tick }], [], clock, period, 1);
      q.feed(clock, s => hits.push(tick - s.tick), 1 / hz);
      clock += 1 / hz;
    }
    assert.deepEqual(hits, [6, 6, 12, 12].map(s => s * hz));
  }
});

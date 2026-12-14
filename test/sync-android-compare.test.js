import test from 'node:test';
import assert from 'node:assert/strict';
import { compare } from '../tools/sync-android.mjs';

// A 60 Hz page on a 120 Hz panel. Browser stamps come 2 ms after
// presentation. Omit selected rows only from the Android timing dumps.
const beat = 1000 / 60;
function run({ events = [], skips, gaps = {}, holes = [], held = [], count = 60 } = {}) {
  const frames = [], rows = ['8333333'];
  let present = 100;
  for (let i = 0; i < count; i++) {
    const t = i * beat;
    present += beat + (gaps[i] ?? 0);
    frames.push([i, t, i ? beat : 0, present + 2]);
    if (!holes.includes(i)) rows.push(`${i + 1} ${Math.round(present * 1e6)} 0`);
  }
  const got = { frames, events, held, clock: frames.map(f => f[1]), sync: { skips } };
  return compare({ got, dumps: [rows.join('\n')], nav: 0 });
}

const event = (i, n, kind = 'held') => ({ at: i * beat, first: i, last: i, kinds: [kind], n });

test('a late picture supports a whole event, whose skip count can be zero or several', () => {
  const r = run({
    gaps: { 8: 2 * beat, 16: beat / 2, 24: beat / 2, 33: -beat },
    events: [event(8, 2), event(16, 1), event(24, 0), event(32, 1, 'lost')],
    skips: 4, held: [[8 * beat, 35]],
  });
  assert.equal(r.ok, true);
  assert.deepEqual([r.late, r.lost, r.counted], [3, 1, 4]);
  assert.deepEqual([r.shownHeld, r.shownLost, r.skips, r.backed], [3, 1, 4, 4]);
  assert.deepEqual([r.skipEvents, r.backedEvents, r.unverifiedEvents], [4, 4, 0]);
  assert.deepEqual(r.skipKinds, { held: 3, lost: 1 });
  assert.deepEqual(r.heldRows[35], { n: 1, late: 1, counted: 1 });
});

test('older event names and one skip per entry remain readable', () => {
  const r = run({ gaps: { 10: beat, 21: -beat }, events: [event(10, undefined, 'shown-held'), event(20, undefined, 'shown-lost')] });
  assert.equal(r.ok, true);
  assert.deepEqual([r.skips, r.backed, r.shownHeld, r.shownLost], [2, 2, 1, 1]);
});

test('a hole in the Android record leaves a counted event unverified, including on either boundary', () => {
  // The original comparison called a held frame in a missing block a false
  // positive, and silently dropped events beyond its first or last comparison.
  for (const [kind, i, holes] of [
    ['held', 16, [15, 16, 17]], ['held', 16, [15]], ['lost', 16, [17]],
    ['held', 5, [0, 1, 2, 3, 4, 5]], ['held', 58, [58, 59]],
  ]) {
    const r = run({ events: [event(i, 1, kind)], holes, skips: 1 });
    assert.equal(r.ok, false);
    assert.deepEqual([r.unmatched, r.unverifiedEvents, r.backed, r.bare[0].unverified], [holes.length, 1, 0, true]);
  }
});

test('a fully observed on-time picture contradicts a reported skip', () => {
  const r = run({ events: [event(10, 1)] });
  assert.equal(r.ok, false);
  assert.deepEqual([r.unverifiedEvents, r.bare[0].unverified, r.backed], [0, false, 0]);
});

test('induced holds cannot override measured timing or incomplete event histories', () => {
  const held = [[10 * beat, 53]];
  const r = run({ held, gaps: { 10: 3 * beat } });
  assert.equal(r.ok, false);
  assert.equal(r.missed.length, 1);
  assert.deepEqual(r.heldRows[53], { n: 1, late: 1, counted: 0 });
  const incomplete = run({ events: [event(10, 3)], gaps: { 10: 3 * beat }, skips: 4, held });
  assert.equal(incomplete.ok, false);
  assert.deepEqual([incomplete.skips, incomplete.loggedSkips, incomplete.backed], [4, 3, 3]);
});

test('the minimum observations and maximum unmatched share stay strict', () => {
  assert.equal(run({ count: 31 }).ok, false);
  assert.equal(run({ count: 32 }).ok, true);
  const holes = Array.from({ length: 12 }, (_, i) => i);
  assert.equal(run({ holes }).ok, true);
  assert.equal(run({ holes: [...holes, 12] }).ok, false);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { runInNewContext } from 'node:vm';
import { compare, inPage } from '../tools/sync-android.mjs';

// A 60 Hz page on a 120 Hz panel. Browser stamps come 2 ms after
// presentation. Omit selected rows only from the Android timing dumps.
const beat = 1000 / 60;
function fixture({ events = [], skips, gaps = {}, holes = [], untimed = [], held = [], count = 60 } = {}) {
  const frames = [], rows = ['8333333'];
  let present = 100;
  for (let i = 0; i < count; i++) {
    const t = i * beat;
    present += beat + (gaps[i] ?? 0);
    frames.push([i, t, i ? beat : 0, untimed.includes(i) ? 0 : present + 2]);
    if (!holes.includes(i)) rows.push(`${i + 1} ${Math.round(present * 1e6)} 0`);
  }
  const got = { frames, events, held, clock: frames.map(f => f[1]), sync: { skips } };
  return { got, rows };
}
function run(opts) {
  const { got, rows } = fixture(opts);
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

test('overlapping SurfaceFlinger dumps retain each observed panel rate through a switch in either direction', () => {
  for (const [old, next, late] of [['8333333', '16666667', 9], ['16666667', '8333333', 42]]) {
    const { got, rows } = fixture({ gaps: { 9: beat / 2, 42: beat / 2 }, events: [event(late, 1)] });
    const dumps = [[old, ...rows.slice(1, 21)], [next, ...rows.slice(5)]].map(d => d.join('\n'));
    const r = compare({ got, dumps, nav: 0 });
    assert.equal(r.ok, true);
    assert.deepEqual([r.late, r.partial, r.counted], [1, 1, 1]);
    assert.ok(r.cadenceByHz[60][1] && r.cadenceByHz[120][2]);
    assert.equal(r.cadenceByHz[60][1] + r.cadenceByHz[120][2], got.clock.length - 1);
  }
});

test('an uncertain refresh boundary cannot decide a pass, a full missed frame still counts', () => {
  for (const gap of [beat / 2, beat]) {
    const { got, rows } = fixture({ gaps: { 20: gap } });
    const dumps = [rows.slice(0, 21).join('\n'), ['16666667', ...rows.slice(8)].join('\n')];
    const r = compare({ got, dumps, nav: 0 });
    assert.equal(r.ok, false);
    assert.equal(r.uncertainChanges, gap === beat ? 0 : 1);
    assert.equal(r.missed.length, gap === beat ? 1 : 0);
  }
});

test('an absent Element Timing report leaves a gap, with Android evidence separate from skip counts', () => {
  for (const [evidence, opts] of [
    ['intervening', {}], ['no-update', { holes: [12] }], ['unknown', { holes: [13] }],
    ['same-present', { gaps: { 12: -beat, 13: -beat } }],
  ]) {
    const r = run({ untimed: [12], ...opts });
    assert.deepEqual([r.ok, r.incomplete, r.gapCount, r.untimed], [false, true, 1, 1]);
    assert.deepEqual([r.gaps[0].first, r.gaps[0].last, r.gaps[0].evidence], [12, 12, evidence]);
    assert.deepEqual([r.lost, r.late, r.skips, r.missed.length], [0, 0, 0, 0]);
  }
  const e = run({ untimed: [12, 13], events: [event(14, 1)] });
  assert.equal(e.unverifiedEvents, 1);
  assert.deepEqual([e.gaps[0].first, e.gaps[0].last], [12, 13]);
  const tail = run({ untimed: [55, 56, 57, 58, 59] });
  assert.deepEqual([tail.ok, tail.gapCount, tail.untimed], [true, 0, 5]);
  assert.equal(run({ untimed: Array.from({ length: 13 }, (_, i) => i + 47) }).ok, false);
});

test('manual flush can contain just the tail of Play, even with holds in earlier automatic reports', () => {
  const report = (episodeStartTs, pairs, held, pending) => ({
    episodeStartTs, stood: { presentation: { pairs, held, pending, maxHeldMs: held ? 25 : 0,
      samples: held ? [{ kind: 'held', tRelMs: 200, dtMs: 25, dueMs: 16.67 }] : [] } },
  });
  const reports = [report(100, 200, 10, 2)];
  const window = { orbiflow: { skipLog: { list: () => reports.slice() }, sync: { reset() {}, frames: () => [] }, latency: { reset() {} } } };
  runInNewContext(inPage(''), { window, setInterval() {}, requestAnimationFrame() {}, addEventListener() {} });
  const S = window.__syncTool;
  assert.equal(S.timing(null), undefined);
  reports.push(report(10000, 410, 1, 3), report(17000, 209, 1, 3), report(20500, 0, 0, 4));
  const p = S.timing(reports.at(-1));
  assert.deepEqual([p.windows, p.pairs, p.held, p.pending, p.maxHeldMs], [3, 619, 2, 10, 25]);
  assert.deepEqual(Array.from(p.samples, s => s.tRelMs), [200, 7200]);
  S.start();
  assert.equal(S.timing(null), undefined);
});

test('a delayed held or lost event can use the pre-reset picture without charging earlier warmup', () => {
  for (const kind of ['held', 'lost']) {
    const { got, rows } = fixture({
      gaps: { 9: beat, [kind === 'held' ? 20 : 21]: kind === 'held' ? beat / 2 : -beat },
      events: [event(20, 1, kind)], skips: 1,
    });
    // Reset with the picture already submitted and its timestamp still pending.
    let trace = got.frames.slice(0, 21).map(row => row[0] === 20 ? [...row.slice(0, 3), 0] : row);
    const sync = { reset() {}, frames: (since = -1) => trace.filter(row => row[0] > since), get: () => got };
    const window = { orbiflow: { sync, latency: { reset() {} } } };
    runInNewContext(inPage(''), { window, setInterval() {}, requestAnimationFrame() {}, addEventListener() {} });
    trace = got.frames;
    const S = window.__syncTool;
    S.pull();
    const captured = { ...got, frames: [...S.frames.values()], events: [...S.events.values()] };
    const dumps = [rows.join('\n')];
    const old = compare({ got: captured, dumps, nav: 0 });
    assert.equal(old.unverifiedEvents, 1);
    const r = compare({ got: { ...captured, before: [...S.before.values()] }, dumps, nav: 0 });
    assert.equal(r.ok, true);
    assert.deepEqual([r.frames, r.beforeResetEvents, r.backed, r.missed.length], [39, 1, 1, 0]);
  }
});

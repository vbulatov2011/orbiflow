// A run is one retained event, not necessarily one skip. Exercise older
// clocks, paced and idle beats, unclassified callbacks and missing data.
import test from 'node:test';
import assert from 'node:assert/strict';
import { throughCollector } from '../../../test/support/visual-report.js';
import { loadConfig } from '../lib/day.mjs';
import { describeClock, frameClockOf, lateStarts } from '../lib/frame-clock.mjs';
import { slim } from '../lib/telemetry.mjs';
import { returnMeasurement } from '../lib/return-reading.mjs';
import { visualAlerts } from '../lib/visual-alerts.mjs';
import { noteEvidence } from '../../lib/notes-telemetry.mjs';

const config = loadConfig(undefined, null);
const ts = Date.parse('2026-12-14T14:32:00-08:00');
const timing = { drawGapMs: 40, beatMs: 16.67, every: 2, tRelMs: 324, callback: 'paced', betweenMs: 8,
  prevWorkMs: 5, startLagMs: 0 };
const event = { tRelMs: 300, n: 2, lost: 1.9, primaryCause: 'clock', clockMs: 32, clockTiming: timing };
const base = { ts, id: 1, sig: '*642', app: 'orbiflow', host: 'github-pages', print: 'jets', chart: 'disc',
  dur: 1000, durationMs: 1000, frames: 40, skips: 3, pops: 0, devKey: 'ipad', act: 'drag', focused: true,
  attended: true, hand: true, build: 'abcdef1', webkitBegunLate: 4 };
const wire = { ...base, skipEvents: [
  { ...event, n: 1, lost: 1, clockMs: 22, clockTiming: { ...timing, callback: 'still', prevWorkMs: 21, startLagMs: 19 } },
  { ...event, cause: 'sensitive', clockTiming: { ...timing, extra: 'sensitive' } },
] };

test('clock peaks stay with their own run from SQLite to daily notes and returns', () => {
  const expected = { runs: 2, timed: 2, skips: 3, peak: { clockMs: 32, n: 2, tRelMs: 300, clockTiming: timing } };
  const full = throughCollector(wire), compact = throughCollector(wire, true);
  assert.equal(compact.skipEvents, undefined);
  assert.doesNotMatch(JSON.stringify(compact.frameClock), /sensitive/);
  for (const r of [wire, full, compact, slim(full, config), slim(compact, config)]) {
    assert.deepEqual(frameClockOf(r), expected);
    assert.deepEqual(noteEvidence(r).frameClock, expected);
  }
  const e = { ...base, frameClock: expected, acts: ['drag', 'wheel'] };
  const first = returnMeasurement({ category: 'visual', symptoms: ['jitter'] }, e, [e]);
  const readings = [first, ...first.also];
  const detail = readings.find(x => x.label === 'frame clock runs').detail;
  assert.match(detail, /2 retained runs covering 3 counted skips.*32 ms ending at \+324 ms.*40 ms between draws.*paced.*previous work 5 ms.*start lag 0 ms/);
  assert.equal(readings.find(x => x.label === 'paired browser timestamps').episodeId, null);
  assert.match(detail, /^Whole recording, multiple actions/);
  assert.ok(readings.some(x => x.detail?.endsWith(lateStarts(e))));
  assert.doesNotMatch(detail, /19 ms|21 ms/);
});

test('legacy 12 runs with 13 skips lose no counts and cannot supply missing timing', () => {
  const skipEvents = Array.from({ length: 12 }, (_, i) => ({ primaryCause: 'clock', clockMs: 30.78 - i, n: i ? 1 : 2, lost: i ? 1 : 2 }));
  const e = { ...base, skips: 13, webkitBegunLate: 21, skipEvents };
  const clock = frameClockOf(e);
  assert.equal(clock.timed, 0);
  assert.equal(clock.skips, 13);
  assert.equal(clock.runs, 12);
  assert.deepEqual(throughCollector(e, true).frameClock, clock);
  assert.match(describeClock(clock), /30.78 ms.*0\/12 with draw timing/);
  assert.doesNotMatch(describeClock(clock), /paced|work|callback|start lag/);
  assert.match(lateStarts(e), /21 late WebKit starts.*overlap/);
  assert.equal(frameClockOf({ ...e, skips: 12 }), undefined);
});

test('the callback is measured from the prior draw and unknowns stay unknown', () => {
  const one = (patch, extra) => frameClockOf({ ...base, skipEvents: [{ ...event, clockTiming: { ...timing, ...patch }, ...extra }] });
  for (const callback of ['paced', 'still', 'undrawn', 'none']) {
    const t = one({ callback, betweenMs: callback === 'none' ? undefined : 9 }).peak.clockTiming;
    assert.equal(t.callback, callback);
  }
  for (const patch of [{ callback: 'other' }, { betweenMs: 50 }, { betweenMs: 0 }, { callback: 'none' }])
    assert.equal(one(patch).peak.clockTiming.callback, undefined);
  for (const patch of [{ drawGapMs: 31 }, { beatMs: 0 }, { every: false }])
    assert.equal(one(patch).timed, 0);
  assert.equal(one({}, { n: undefined }).skips, undefined);
  assert.equal(one({}, { n: 0 }), undefined);
  assert.equal(one({}, { primaryCause: 'cadence', clockTiming: undefined }), undefined);
  assert.equal(frameClockOf({ ...base, frameClock: { ...one({}), runs: 33 } }), undefined);
  assert.equal(frameClockOf({ ...base, frameClock: one({}), skipEvents: [] }), undefined);
});

test('late WebKit starts without skips, timed runs and exits supply context only', () => {
  const sample = patch => visualAlerts('2026-12-14', [{ ...base, skips: 0, ...patch }], config);
  const a = sample({});
  assert.equal(a.timingOnly, 1);
  assert.equal(a.flagged, 0);
  assert.equal(a.groups[0].rows[0].detail, lateStarts(base));
  for (const k of [null, undefined, 0, -1, 0.5, '1']) assert.equal(sample({ webkitBegunLate: k }).timingOnly, 0);
  const withCount = sample(wire).withCounters;
  assert.equal(withCount.groups.length, 2);
  assert.equal(withCount.timingOnly, 1);
  assert.equal(withCount.flagged, 0);
  assert.equal(sample({ hidden: true, reason: 'hidden' }).atExit.timingOnly, 1);
  assert.equal(sample({ focused: false }).timingOnly, 0);
  assert.equal(sample({ producer: 'lab' }).timingOnly, 0);
});

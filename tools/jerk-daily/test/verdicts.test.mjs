// Class: visible faults and explicit negatives across meters, with the
// user's verdict, missing coverage, duplicate rows and different gestures.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { comparePredictions } from '../../verdicts.mjs';
import { dayVerdicts, judgements, updateVerdicts } from '../lib/verdicts.mjs';
import { loadConfig } from '../lib/day.mjs';

const config = loadConfig(undefined, null);
const baseline = JSON.parse(readFileSync(new URL('../../../data/verdicts.json', import.meta.url)));
const cases = [
  ['n-1213-081618', 'I can see ghosting, and it is also reported in the telemetry', 'ghosts', 'hit', 13981],
  ['n-1213-091017', 'There is a lot of skipping. The skip counter is not updated, when I stop it shows one skip. It is undercounting the skips.', 'skips', 'miss', 14115],
  ['n-1213-101140', 'It looks super smooth even though the ghosting thing is going up.', 'ghosts', 'false-alarm', 14308],
];
test('both the note reader and the archived replays retain the three contrasting verdicts', () => {
  for (const [id, text, meter, outcome, episodeId] of cases) {
    const r = baseline.rows.find(r => r.id === id && r.meter === meter);
    assert.deepEqual([r.outcome, r.basis, r.episodeId], [outcome, 'explicit', episodeId]);
    assert.deepEqual(judgements({ text }), [{ meter, expected: r.expected, explicit: r.observed }]);
  }
  assert.equal(baseline.rows.find(r => r.id === 'n-1213-091017').readings.skips, 6);
  assert.equal(new Set(baseline.rows.map(r => r.id + r.meter)).size, baseline.count);
  assert.equal(baseline.count, baseline.groups.reduce((s, g) =>
    s + g.hits + g.misses + (g.overcounts || 0) + g.falseAlarms + g.correctQuiet + g.unknown, 0));
  assert.doesNotMatch(JSON.stringify(baseline), /"text":|https?:|@|sessionId|locat|ipAddress|clipId|\.local\b/i);
});

test('visible and reported negatives are different even within one sentence', () => {
  for (const [text, meter] of [
    ["There are no skips registering, but it's definitely skipping.", 'skips'],
    ["It says no pops, but I can see pops.", 'pops'],
    ["It says it's sharp and the center is actually pixelated.", 'blur'],
  ]) assert.deepEqual(judgements({ text }), [{ meter, expected: true, explicit: false }], text);
  assert.deepEqual(judgements({ text: 'It is counting a lot of skips, but I just do not see them.' }),
    [{ meter: 'skips', expected: false, explicit: true }]);
  for (const text of ['The skip counter is going up.', 'It looks nice.', 'Please add a test for ghosting.',
    'It is showing no skips.', "I see skips. Never mind.", 'That was a sharp turn.']) {
    assert.deepEqual(judgements({ text }), [], text);
  }
});
const date = '2026-12-13';
const n = { id: 'n-1213-112233', ts: 100000, text: 'I see ghosting.', devKey: 'm5', episodeId: 2,
  viewParts: { sig: 'oo', print: 'clocks', chart: 'disc' }, build: 'abcdef1', browser: 'Chrome' };
const e = { ...n.viewParts, id: 2, ts: n.ts, build: n.build, attended: true, devKey: 'm5', frames: 123, ghostFrames: 2,
  ghostSamples: 6, browser: 'Chrome', skips: 4, pops: 0, fidGrade: 'sharp' };
test('an interrupted word during a slow simulation report is not a skip verdict', () => {
  const text = "The jets are very slow. The slowness doesn't seem to be reflected in the telemetry. The skip— the scrolling is fast.";
  assert.deepEqual(judgements({ text }), []);
  assert.deepEqual(judgements({ text: text + ' I also see skips.' }), [{ meter: 'skips', expected: true, explicit: null }]);
});

test('a positive sighting with an explicit overcount is a disagreement even when the episode counted skips', () => {
  const text = "I'm seeing occasional skips. The counter is seeing a lot of skips, but actually I'm only seeing a skip every couple of seconds.";
  const rows = dayVerdicts(date, [{ ...n, text }], [{ ...e, skips: 18 }], config);
  assert.deepEqual(rows.map(r => [r.expected, r.observed, r.outcome, r.basis, r.readings.skips]),
    [[true, true, 'overcount', 'explicit', 18]]);
  assert.equal(comparePredictions({ rows }, [], 'skips').overcounts, 1);
});

test('only the matched measurement compares, even if other alerts fired', () => {
  const row = (text, changes) => dayVerdicts(date, [{ ...n, text }], [{ ...e, ...changes }], config)[0];
  for (const change of [{ devKey: 'ipad' }, { browser: 'Safari' }, { build: '1234567' }, { chart: 'plane' },
    { sig: 'o' }, { print: 'jets' }, { attended: false }, { frames: 0 }, { ts: 20 }, { ghostLostDetail: true },
    { ghostSamples: 0 }, { id: 1 }, { surfaceMixed: true }]) {
    assert.equal(row(n.text, change).outcome, 'unknown', JSON.stringify(change));
  }
  assert.equal(row(n.text).outcome, 'hit');
  assert.equal(row('I see pops.').outcome, 'miss');
  assert.equal(row('It looks sharp.').outcome, 'quiet');
  assert.equal(row('It looks blurry.').outcome, 'miss');
  assert.equal(row('I see no ghosts.').outcome, 'false-alarm');
  assert.equal(row('I see no ghosts.', { ghostSamples: 0 }).outcome, 'unknown');
  const legacy = { ...e, sess: 'fixture', face: '7 ghosts' };
  delete legacy.ghostFrames;
  delete legacy.ghostSamples;
  assert.equal(dayVerdicts(date, [n], [legacy], config)[0].outcome, 'unknown');
  const earlier = { ...legacy, id: 1, ts: 90000, face: '4 ghosts' };
  assert.equal(dayVerdicts(date, [n], [earlier, legacy], config)[0].readings.ghosts, 3);
});

test('daily history replaces the current day and separates missing notes from missing readings', () => {
  const row = { ...baseline.rows[0], date };
  const stats = { from: date, to: date, rows: [row], missingDays: [], missingTelemetryDays: [date] };
  const run = o => updateVerdicts({ date: '2026-12-15', notes: [], episodes: [], config, ...o });
  const today = run({ baseline: stats, previous: stats });
  assert.deepEqual(today.rows, [row]);
  assert.deepEqual(today.missingDays, ['2026-12-14']);
  assert.deepEqual(today.missingTelemetryDays, [date, '2026-12-15']);
  assert.deepEqual(run({ baseline: stats, previous: today }), today);
  assert.equal(run({ baseline: stats, date }).count, 0);
  assert.equal(run({ baseline: stats, date, notes: null }).days, 0);
});

test('proposed predictions cannot trade missed faults for false alarms or lose coverage', () => {
  const refs = [{ id: 'a', expected: true }, { id: 'b', expected: false }];
  const rows = refs.map((r, i) => ({ ...r, episodeId: i + 1, meter: 'ghosts', observed: r.expected, build: n.build }));
  const same = rows.map(r => ({ ...r, predicted: r.expected }));
  const evaluate = predictions => comparePredictions({ rows }, predictions, 'ghosts').accept;
  assert.equal(evaluate(same), true);
  assert.equal(evaluate(same.slice(1)), false);
  const missingBuild = comparePredictions({ rows: [rows[0], { ...rows[1], build: null }] }, same, 'ghosts');
  assert.deepEqual([missingBuild.accept, missingBuild.unlinked, missingBuild.clean], [false, 1, 0]);
  for (const r of same) {
    for (const delta of [{ predicted: !r.predicted }, { episodeId: 0 }, { build: null }])
      assert.equal(evaluate(same.map(p => p === r ? { ...p, ...delta } : p)), false);
  }
  assert.equal(comparePredictions({ rows: rows.slice(1) }, same, 'ghosts').accept, false);
  assert.throws(() => evaluate(same.concat(same)), /Duplicate/);
});

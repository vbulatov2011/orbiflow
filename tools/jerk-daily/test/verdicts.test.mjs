// Class: visible faults and explicit negatives across meters, with the
// user's verdict, missing coverage, duplicate rows and different gestures.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { comparePredictions } from '../../verdicts.mjs';
import { classify, joinNotes, readNotes } from '../lib/notes.mjs';
import { cleanWithReading, dayVerdicts, judgements, observations, pressureCounts, updateVerdicts, verdictSummary } from '../lib/verdicts.mjs';
import { verdictTable } from '../lib/verdict-table.mjs';
import { slim } from '../lib/telemetry.mjs';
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

test('a fuzzy region is a blur sighting even with a sharp region in the same picture', () => {
  for (const source of [{}, { source: 'typed', reportKind: 'visual' }]) {
    for (const text of ['It is sharp at the bottom and fuzzy at the top.',
      'I also observed some of the half-plane things being sharp at the bottom and fuzzy at the top.',
      'The top looks fuzzy but the bottom looks sharp.', 'There is fuzziness in the center.']) {
      const note = { ...n, ...source, text };
      assert.deepEqual(judgements(note), [{ meter: 'blur', expected: true, explicit: null }], text);
      assert.equal(dayVerdicts(date, [note], [], config)[0].outcome, 'unknown');
    }
    assert.deepEqual(judgements({ ...source, text: 'The top half is sharper than the bottom half.' }), []);
  }
});

test('one judgement per clip in the same second, with numeric IDs retained and malformed IDs excluded', async () => {
  const stdout = Array.from({ length: 26 }, (_, i) => JSON.stringify({
    ts: date + 'T11:22:33', stem: 'clip-' + i, text: 'Feedback for Orbiflow. I see ghosting.',
  })).join('\n');
  const clips = await readNotes({ date, config, spawnImpl: () => ({ status: 0, stdout, stderr: '' }) });
  const expected = ['', ...'bcdefghijklmnopqrstuvwxyz'].map(s => n.id + s);
  assert.deepEqual(clips.map(c => c.id), expected);
  const rows = observations(date, clips, [], config);
  assert.deepEqual(rows.map(r => r.id), expected);
  assert.ok(rows.every(r => r.meter === 'ghosts' && r.outcome === 'unknown'));
  const extra = [n.id + '-12', n.id + 'bb', n.id + 'B', n.id + '-2b', [n.id], null];
  assert.deepEqual(dayVerdicts(date, extra.map(id => ({ ...n, id })), [e], config).map(r => r.id), [extra[0]]);
});

// Cover continuous Play, incidental controls and mixed gestures with an
// exact, missing or incomplete split, for both sightings and clean pictures.
const playRow = (changes, text = 'Skips when playing.') => dayVerdicts(date, [{ ...n, text }], [
  { ...e, act: 'play', dur: 15274, skips: 7, ...changes },
], config)[0];
const cleanPlay = 'I see no skips while playing.';
test('Play requires the matching gesture even with an incidental speed change or background animation', () => {
  for (const act of ['play-rate', 'turn', 'pinch', 'wheel']) {
    const changes = { act, playing: true, acts: [act, 'play'], playBoundary: { atMs: 20, before: 1, total: 7 } };
    for (const text of ['Skips when playing.', cleanPlay]) {
      const r = playRow(changes, text);
      assert.deepEqual([r.outcome, r.readings, r.episodeId], ['unknown', null, null], act);
    }
    const explicit = playRow(changes, 'Skips when playing. The counter is not updating.');
    assert.deepEqual([explicit.outcome, explicit.basis, explicit.episodeId], ['miss', 'explicit', null]);
  }
  assert.equal(playRow({}).outcome, 'hit');
  assert.equal(playRow({ act: '', playing: true }).outcome, 'hit');
  assert.equal(playRow({ act: '', playing: false }).outcome, 'unknown');
});

test('Play skips are graded from the recorded start and the episode total stays visible', () => {
  const acts = ['play', 'wheel', 'drag'];
  const row = (before, text) => playRow({ acts, playBoundary: { atMs: 10369, before, total: 7 } }, text);
  const pre = row(7), after = row(6);
  assert.deepEqual([pre.outcome, pre.readings.skips, pre.playSkips.eligible], ['miss', 7, 0]);
  assert.deepEqual([after.outcome, after.readings.skips, after.playSkips.eligible], ['hit', 7, 1]);
  assert.deepEqual(playRow({ acts, playBoundary: { atMs: 10369, before: 6 } }), after);
  assert.equal(row(0).playSkips.eligible, 7);
  assert.equal(row(7, cleanPlay).outcome, 'quiet');
  assert.equal(cleanWithReading(row(7, cleanPlay)), true);
  assert.equal(row(6, cleanPlay).outcome, 'false-alarm');
  assert.equal(row(7, 'I see skips.').outcome, 'hit');
  const explicit = row(6, 'Skips when playing. The meter missed it.');
  assert.deepEqual([explicit.outcome, explicit.basis], ['miss', 'explicit']);
  const html = verdictTable(verdictSummary(date, date, new Map([[date, { telemetry: true, rows: [after, pre] }]])));
  assert.match(html, /Episode · 7 skips · 6 before the first recorded Play start · 1 counted at or after it/);
  assert.match(html, /7 before the first recorded Play start · 0 counted at or after it/);
});

test('unresolved Play skip timing cannot supply agreement or a clean control', () => {
  const acts = ['play', 'drag'];
  const split = { atMs: 10369, before: 6, total: 7 };
  for (const playBoundary of [undefined, { ...split, before: null }, { ...split, total: 8 },
    { ...split, before: 8 }, { ...split, atMs: 16000 }]) {
    const row = playRow({ acts, playBoundary }, cleanPlay);
    assert.deepEqual([row.outcome, row.readings.skips, cleanWithReading(row)], ['unknown', 7, false]);
    assert.equal(playRow({ acts, playBoundary }).outcome, 'unknown');
  }
  assert.equal(playRow({ acts, skips: 0 }, cleanPlay).outcome, 'quiet');
  const excluded = { acts, counted: 6, tailSkips: 1 };
  assert.equal(playRow({ ...excluded, playBoundary: split }).outcome, 'miss');
  assert.equal(playRow({ ...excluded, playBoundary: { ...split, atMs: 15000 } }).outcome, 'unknown');
  const explicit = playRow({ acts }, 'While playing, it is counting a lot of skips, but I just do not see them.');
  assert.deepEqual([explicit.outcome, explicit.basis, cleanWithReading(explicit)], ['false-alarm', 'explicit', false]);
});

test('a Play-only visit with an unknown split cannot credit skips to playback', () => {
  const playBoundary = { atMs: 100, total: 2, before: null };
  for (const saved of [{ playBoundary }, { diagnostics: { playBoundary } }]) {
    const raw = { primaryAction: 'play', actions: ['play'], skips: 2, frames: 60, durationMs: 1000, ...saved };
    const daily = slim(slim(raw, config), config);
    const read = text => playRow({ acts: daily.acts, dur: daily.dur, skips: daily.skips, playBoundary: daily.playBoundary }, text);
    for (const text of ['Skips when playing.', cleanPlay]) {
      const row = read(text);
      assert.deepEqual(row.playSkips, { total: 2, before: null, eligible: null });
      assert.deepEqual([row.outcome, row.basis, cleanWithReading(row)], ['unknown', 'unmeasured', false]);
    }
    const explicit = read('Skips when playing. The counter is not updating.');
    assert.deepEqual([explicit.outcome, explicit.basis], ['miss', 'explicit']);
    assert.equal(read('I see skips.').outcome, 'hit');
  }
});

test('a visible jump and a request to count it identify which meter missed it', () => {
  const text = 'I should fix the telemetry so that as I am scrolling, right now the scrolls are just jumping on the page from small movements, and the telemetry should count these under pops view.';
  for (const [sentence, meter] of [[text, 'pops'], ['The clocks jump as I drag. The counter should count them as pops.', 'pops'],
    ['I see flickering. The meter should also count this in the ghosts.', 'ghosts'],
    ['It stutters. The meter should count that as a skip.', 'skips']]) {
    assert.deepEqual(judgements({ text: sentence }), [{ meter, expected: true, explicit: false }], sentence);
  }
  const [row] = dayVerdicts(date, [{ ...n, text, viewParts: { ...n.viewParts, print: 'scrolls' } }],
    [{ ...e, act: 'drag', print: 'scrolls', pops: 1, popKinds: { 'chroma-pop': 1 } }], config);
  assert.deepEqual([row.episodeId, row.readings.pops, row.outcome, row.basis], [2, 1, 'miss', 'explicit']);
  for (const example of ['If the scrolls jump', 'I see no jumps', 'There might be jumps', 'Please test for jumps',
    'If right now the picture jumps', 'The jumps are gone', 'When I see jumps in the future',
    'I want to avoid jumps', 'The picture is smooth']) {
    const text = example + '. The telemetry should count these under pops.';
    assert.equal(classify(text).meterMissedClaim, false, text);
    assert.deepEqual(judgements({ text }), [], text);
  }
});
test('the overall pop total cannot stand in for a named figure detector', () => {
  for (const print of ['scrolls', 'clocks']) {
    const where = { ...n.viewParts, print };
    const complaint = 'I see pops. The ' + print + ' keep disappearing.';
    const read = (delta, text = complaint) => dayVerdicts(date, [{ ...n, text, viewParts: where }], [
      { ...e, print, act: 'drag', pops: 1, popKinds: { 'chroma-pop': 1 }, ...delta },
    ], config)[0];
    const coverage = { layoutChecks: 2, figureChecks: 13 };
    assert.equal(read({}).outcome, 'unknown');
    assert.equal(read({ copyChecks: 3, unalignedChecks: 3 }).outcome, 'unknown');
    const aligned = { copyChecks: 3, unalignedChecks: 1 };
    assert.equal(read(aligned).outcome, 'unknown');
    assert.equal(read({ ...aligned, visibleCopyChecks: 0 }).outcome, 'unknown');
    assert.equal(read({ ...aligned, visibleCopyChecks: 1 }).outcome, 'miss');
    const negative = patch => cleanWithReading({ ...read(patch), expected: false });
    assert.equal(negative(aligned), false);
    assert.equal(negative({ ...aligned, visibleCopyChecks: 0 }), false);
    assert.equal(negative({ ...aligned, visibleCopyChecks: 1 }), true);
    assert.equal(negative({ ...aligned, visibleCopyChecks: 1, popsOmitted: 1 }), false);
    assert.equal(read({ ...coverage, popsOmitted: 1 }).outcome, 'unknown');
    assert.equal(read({ ...coverage, anomaliesOmitted: 1 }).outcome, 'unknown');
    assert.equal(read({ ...coverage, hidden: true }).outcome, 'unknown');
    assert.equal(read({ ...coverage, popKinds: {} }).outcome, 'unknown');
    const quiet = read(coverage);
    assert.deepEqual([quiet.outcome, quiet.readings.pops, quiet.figure.alerts], ['miss', 1, 0]);
    const hit = read({ anom: ['local-figure-pop'], popKinds: { 'local-figure-pop': 1 }, popsOmitted: 2 });
    assert.deepEqual([hit.outcome, hit.figure.alerts, hit.figure.incomplete], ['hit', 1, true]);
    assert.equal(read({ popKinds: { [print + '-copies']: 1 } }).outcome, 'hit');
    assert.equal(read({ popKinds: { [print === 'scrolls' ? 'clocks-copies' : 'scrolls-copies']: 1 } }).outcome, 'unknown');
    assert.equal(read({}, 'I see pops.').outcome, 'hit');
  }
});

test('pressure comes only from the matched observation, independently of the visual verdict', () => {
  const loadContext = { v: 1, cpuStatus: 'observed', cpuPeak: 'critical', cpuLast: 'nominal', cpuUpdates: 0,
    lagMaxMs: 310, longTaskTotalMs: 222, privateValue: 'discard' };
  const other = { ...e, id: 3, loadContext };
  function row(changes, text = 'I see no ghosts.') {
    return dayVerdicts(date, [{ ...n, text, loadContext }], [other, { ...e, ...changes }], config)[0];
  }
  const rows = ['critical', 'fair', 'serious', 'nominal'].map(cpuPeak => row({ loadContext: { ...loadContext, cpuPeak } }));
  assert.deepEqual(rows.map(r => r.cpuPeak), ['critical', 'fair', 'serious', 'nominal']);
  assert.ok(rows.every(r => r.outcome === 'false-alarm'));
  assert.doesNotMatch(JSON.stringify(rows), /privateValue|discard|lagMaxMs|cpuUpdates/);
  for (const bad of [{ v: 2 }, { cpuStatus: 'stale' }, { cpuStatus: 'blocked' }, { cpuStatus: 'pending' },
    { cpuStatus: 'unsupported' }, { cpuStatus: 'error' }, { cpuPeak: null }, { cpuPeak: 'hot' }]) {
    assert.equal(row({ loadContext: { ...loadContext, ...bad } }).cpuPeak, undefined);
  }
  const missed = row({ loadContext, attended: false }, 'There are no skips registering, but it is definitely skipping.');
  assert.equal(missed.cpuPeak, undefined);
  assert.equal(missed.outcome, 'miss');
  assert.deepEqual(pressureCounts([...rows, row({}), missed]), { pressure: 2, lower: 2, unknown: 2 });
  const stale = { ...rows[0], readings: null };
  const saved = { from: date, to: date, rows: [stale, rows[1]], missingDays: [], missingTelemetryDays: [] };
  const next = updateVerdicts({ date: '2026-12-14', baseline: saved, notes: [], episodes: [], config });
  assert.deepEqual(next.rows.map(r => r.cpuPeak), [undefined, 'fair']);
  assert.equal(stale.cpuPeak, 'critical');
});

test('a clean prediction and an observed low-pressure control are separate evidence', () => {
  const clean = dayVerdicts(date, [{ ...n, text: 'I see no ghosts.' }], [{ ...e, ghostFrames: 0,
    loadContext: { v: 1, cpuStatus: 'observed', cpuPeak: 'fair' } }], config)[0];
  assert.equal(cleanWithReading(clean), true);
  const rows = [clean, { ...clean, cpuPeak: 'serious' }, { ...clean, cpuPeak: undefined },
    { ...clean, readings: { ghosts: null }, basis: 'explicit' }];
  const comparison = comparePredictions({ rows }, [], 'ghosts');
  assert.deepEqual(comparison.byPressure, { lower: 2, pressure: 1, unknown: 1 });
  assert.deepEqual(comparison.cleanWithReadingByPressure, { lower: 1, pressure: 1, unknown: 1 });
  for (const changes of [{ episodeId: 0 }, { build: '' }, { readings: {} }, { readings: { ghosts: false } }])
    assert.equal(cleanWithReading({ ...clean, ...changes }), false);
});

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

test('a nearby replay cannot substitute its own print, signature or chart for a named one', () => {
  const ts = Date.parse('2026-12-13T19:22:33Z');
  const raw = (text, dt = 0) => ({ id: dt ? 'n-1213-112249' : n.id, ts: ts + dt, text: 'Feedback for Orbiflow. ' + text });
  const recording = { ...e, ts, app: 'orbiflow', host: 'github-pages', act: 'drag', dur: 1000, focused: true };
  const report = text => observations(date, [raw(text)], [recording], config)[0];
  for (const text of ['I see ghosting on Jets.', 'I see ghosting on 444.', 'I see ghosting in the half plane.',
    'I see no ghosts on Jets.', 'I see pops on Jets.', 'The Jets look blurry.', 'I see skips on Jets.']) {
    const r = report(text);
    assert.deepEqual([r.outcome, r.episodeId, r.build, r.readings], ['unknown', null, null, null], text);
  }
  const explicit = report('I see ghosting on Jets. The meter missed it.');
  assert.deepEqual([explicit.print, explicit.basis, explicit.outcome, explicit.episodeId, explicit.build],
    ['jets', 'explicit', 'miss', null, null]);
  assert.equal(report('I see ghosting.').episodeId, e.id);
  assert.equal(report('I see ghosting on Clocks.').outcome, 'hit');

  const corrected = observations(date,
    [raw('I see ghosting on the Riemann sphere.'), raw('Scratch that. That was projective disk.', 16000)],
    [{ ...recording, chart: 'riemann' }, { ...recording, id: 3, chart: 'proj', ts: ts - 5000 }], config)[0];
  assert.deepEqual([corrected.outcome, corrected.episodeId], ['hit', 3]);
  const reordered = observations(date, [raw('On my MacBook I see ghosting in star 2-4-3 Jets stereographic.')],
    [{ ...recording, sig: '*432', print: 'jets', chart: 'stereo' }], config)[0];
  assert.deepEqual([reordered.outcome, reordered.episodeId], ['hit', e.id]);
});

test('only a recognized model of the selected attended iPad follows the note', () => {
  const raw = { id: n.id, ts: n.ts, text: 'Feedback for Orbiflow. On my iPad I see ghosting on Clocks.' };
  const ipad = { ...e, devKey: 'ipad', devModel: 'M4' };
  const joined = patch => joinNotes([raw], [{ ...ipad, ...patch }], config, { block: false })[0];
  for (const devModel of ['M1', 'M4']) assert.equal(joined({ devModel }).devModel, devModel);
  for (const patch of [{ devModel: 'split' }, { devModel: 'other' }, { attended: false }, { print: 'jets' }]) {
    assert.equal(joined(patch).devModel, undefined);
  }
  const [r] = dayVerdicts(date, [joined({ devModel: 'M1' })], [ipad], config);
  assert.equal(r.episodeId, null);
});

test('an explicit verdict survives a rejected replay, including a frozen link with no readings', () => {
  const named = { ...n, text: 'I see ghosting while scrolling. The meter missed it.' };
  for (const change of [{ act: 'play' }, { act: 'wheel', ts: n.ts - 30001 }, { act: 'wheel', attended: false }]) {
    const [r] = dayVerdicts(date, [named], [{ ...e, ...change }], config);
    assert.deepEqual([r.basis, r.outcome, r.episodeId, r.build, r.readings], ['explicit', 'miss', null, null, null]);
  }
  const [partial] = dayVerdicts(date, [named], [{ ...e, act: 'wheel', ghostLostDetail: true }], config);
  assert.deepEqual([partial.episodeId, partial.readings.ghosts], [e.id, null]);
  const old = { ...partial, readings: null };
  const saved = { from: date, to: date, rows: [old], missingDays: [], missingTelemetryDays: [] };
  const result = updateVerdicts({ date: '2026-12-14', baseline: saved, notes: [], episodes: [], config });
  assert.deepEqual(result.rows, [{ ...old, episodeId: null, build: null }]);
  assert.equal(old.episodeId, e.id);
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
  const stale = comparePredictions({ rows: [rows[0], { ...rows[1], readings: null }] }, same, 'ghosts');
  assert.deepEqual([stale.accept, stale.unlinked, stale.clean], [false, 1, 0]);
  for (const r of same) {
    for (const delta of [{ predicted: !r.predicted }, { episodeId: 0 }, { build: null }])
      assert.equal(evaluate(same.map(p => p === r ? { ...p, ...delta } : p)), false);
  }
  assert.equal(comparePredictions({ rows: rows.slice(1) }, same, 'ghosts').accept, false);
  assert.throws(() => evaluate(same.concat(same)), /Duplicate/);
});

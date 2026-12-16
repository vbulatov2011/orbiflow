// Cover both camera regions, all measured input sources, quiet and
// missing transitions and mixed prompts that also report motion blur.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { RELEASE_SOURCES, RELEASE_TURN_DEG } from '../../../src/release-turn.js';
import { loadConfig } from '../lib/day.mjs';
import { slim } from '../lib/telemetry.mjs';
import { classify, joinNotes } from '../lib/notes.mjs';
import { reportCoverage } from '../lib/report-coverage.mjs';
import { gestureOf, returnMeasurement } from '../lib/return-reading.mjs';
import { visualAlerts } from '../lib/visual-alerts.mjs';
import { reportsAfterCutoff } from '../lib/recent-reports.mjs';
import { fixQueue } from '../lib/score.mjs';

const config = loadConfig(undefined, null), date = '2026-12-15';
const ts = Date.parse(date + 'T14:12:53-08:00'), id = 'n-1215-141253';
const text = 'Feedback for Orbiflow. When I drag a finger on Star 642 and let go, I expect things to go in the same direction. ' +
  'It feels like the direction is changing. I see the motion blur close to the rim. ' +
  'The inertia with two-finger scrolling on my laptop differs from a finger on my iPad.';
const sample = { v: 1, source: 'wheel', at: 'rim', angleDeg: RELEASE_TURN_DEG, beforePx: 6, afterPx: 5, samples: 2, flagged: 1 };
const quiet = { ...sample, angleDeg: 12, flagged: 0 };
const e = { id: 3, ts, dur: 3000, build: 'abcdef1', app: 'orbiflow', pageKey: 'orbiflow', host: 'github-pages',
  devKey: 'm5', browser: 'Chrome', sig: '*642', print: 'jets', chart: 'disc', zoom: 1, url: 'k=*642&print=jets',
  vp: '1200x860', visiblePanes: 'pattern', act: 'wheel', hand: true, focused: true, attended: true,
  frames: 100, skips: 0, pops: 0, releaseTurn: sample };
const join = (row, words = text) => joinNotes([{ text: words, id, ts }], [row], config, { block: false })[0];
const checks = row => reportCoverage(date, [join(row)], [row], { rows: [] }, config).rows[0].checks;

test('pending reports keep the direction question separate from the blur question', async () => {
  const { rows } = await reportsAfterCutoff({ date: '2026-12-14', now: ts + 1000, config,
    loadVoice: () => [{ text, id, ts }], loadEpisodes: () => [e] });
  assert.deepEqual(rows[0].pendingChecks, ['release direction near the rim', 'ghosting detector']);
  assert.equal(rows[0].reading, undefined);
  const plain = 'Feedback for Orbiflow. It veers off after I let go.';
  const { rows: generic } = await reportsAfterCutoff({ date: '2026-12-14', now: ts + 1000, config,
    loadVoice: () => [{ text: plain, id, ts }] });
  assert.deepEqual(generic[0].pendingChecks, ['release direction']);
  for (const words of ['It reverses when I lift my finger.', 'The drag changes direction after release.',
    'When I stop scrolling it goes sideways.']) assert.ok(classify(words).symptoms.includes('release-turn'), words);
  for (const words of ['The pan changes direction while I hold my finger down.', 'I see motion blur at release.',
    'Play changes direction on release.', 'Please change direction after I let go.', 'It does not reverse on release.'])
    assert.ok(!classify(words).symptoms.includes('release-turn'), words);
});

test('a saved report tagged only for motion blur still records the missing direction measurement', () => {
  const old = { ...e, releaseTurn: undefined, anom: ['severe-ghosting'] };
  const n = { ...join(old), symptoms: ['motion-blur'] };
  const result = reportCoverage(date, [n], [old], { rows: [] }, config).rows[0];
  assert.deepEqual(result.checks[0], { label: 'release direction near the rim', detail: null });
  assert.match(result.checks[1].detail, /severe-ghosting/);
  const follow = returnMeasurement(n, old, [{ ...e, id: 4 }], gestureOf(n, old));
  assert.equal(follow.episodeId, 4);
  assert.match(follow.detail, /Wheel filter tail/);
});

test('a ghost or a skip cannot stand in for the camera direction on the selected episode', () => {
  assert.equal(join(e).caught, 'partly');
  assert.match(checks(e)[0].detail, /Wheel filter tail.*45° near the rim.*Finger lift unknown/);
  const ghost = { ...e, skips: 7, anom: ['severe-ghosting'], releaseTurn: quiet };
  assert.equal(join(ghost).caught, 'no');
  assert.match(checks(ghost)[0].detail, /12°/);
  assert.match(checks(ghost)[1].detail, /severe-ghosting/);
  for (const releaseTurn of [null, { ...sample, at: 'center' }, { ...sample, flagged: 0 }]) {
    const row = { ...ghost, releaseTurn };
    assert.equal(join(row).caught, 'no');
    assert.equal(checks(row)[0].detail, null);
  }
});

test('the queue retains a partial direction reading for review without promoting a partial ghost match', () => {
  const n = join(e);
  const queue = note => fixQueue({ date, devices: {}, notes: { items: [note] } }, config);
  const [task] = queue(n);
  assert.equal(task.kind, 'visual-check');
  assert.match(task.title, /verify release direction/);
  assert.match(task.prompt, /wheel filter tail cannot establish finger lift/);
  assert.match(task.prompt, /Check motion blur separately/);
  assert.deepEqual(queue({ ...n, symptoms: ['motion-blur'] }), []);
});

test('a named device cannot borrow another input or another device’s measurement', () => {
  const words = 'Feedback for Orbiflow. On my iPad the direction changes when I lift my finger.';
  const ipad = { ...e, devKey: 'ipad', act: 'drag', releaseTurn: { ...sample, source: 'touch' } };
  assert.equal(join(ipad, words).caught, 'partly');
  assert.equal(gestureOf(join(ipad, words), ipad).matches(e), false);
  for (const patch of [{ devKey: 'm5' }, { act: 'wheel', releaseTurn: sample }, { visiblePanes: 'surface' },
    { releaseTurn: { ...sample, source: 'mouse' } }, { releaseTurn: { ...sample, source: 'pair' } }])
    assert.notEqual(join({ ...ipad, ...patch }, words).caught, 'partly');
});

test('slimming preserves the measurement and zero-skip alerts require a valid flagged camera transition', () => {
  const alerts = patch => visualAlerts(date, [{ ...e, ...patch }], config);
  for (const source of RELEASE_SOURCES) for (const at of ['center', 'rim']) {
    const releaseTurn = { ...sample, source, at };
    for (const raw of [{ releaseTurn }, { diagnostics: { releaseTurn: { ...releaseTurn, extra: 'discard' } } }])
      assert.deepEqual(slim(slim(raw, config), config).releaseTurn, releaseTurn);
    const summary = alerts({ act: source === 'wheel' ? 'wheel' : 'drag', releaseTurn });
    assert.equal(summary.flagged, 1);
    assert.match(summary.groups[0].label, /Camera direction/);
  }
  for (const patch of [{ frames: 0 }, { releaseTurn: quiet }, { releaseTurn: null }, { visiblePanes: 'mixed' },
    { visiblePanes: 'surface' }, { surfaceMixed: true }, { releaseTurn: { ...sample, beforePx: 0 } }])
    assert.equal(alerts({ anom: ['release-turn'], ...patch }).groups.length, 0);
});

test('returns use the recorded input, pane, view and location even if the old build had no angle', () => {
  for (const first of [e, { ...e, releaseTurn: null }]) {
    const n = join(first);
    assert.equal(n.episodeId, first.id);
    const read = patch => returnMeasurement(n, first, [{ ...e, id: 9, ...patch }], gestureOf(n, first));
    assert.equal(read({ releaseTurn: quiet }).episodeId, 9);
    for (const patch of [{ act: 'drag', releaseTurn: { ...sample, source: 'touch' } }, { chart: 'ring' },
      { sig: '3333' }, { print: 'fluid' }, { visiblePanes: 'mixed' }, { visiblePanes: 'surface' }, { frames: 0 },
      { hidden: true }, { releaseTurn: { ...sample, at: 'center' } }, { releaseTurn: null }])
      assert.equal(read(patch).episodeId, null, JSON.stringify(patch));
  }
});

// Sweep both Pattern wheel routes and Play across a report boundary,
// full and compact input, repeat slimming and all visibility states.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readCameraResponse, playEvidence } from '../lib/camera-response.mjs';
import { loadConfig } from '../lib/day.mjs';
import { slim } from '../lib/telemetry.mjs';
import { visualAlerts } from '../lib/visual-alerts.mjs';
import { gestureOf, returnMeasurement } from '../lib/return-reading.mjs';

const config = loadConfig(undefined, null), date = '2026-12-14';
const archive = e => slim(e, config);
const watch = extras => visualAlerts(date, [{ id: 1, ts: Date.parse(date + 'T18:26:40Z'),
  app: 'orbiflow', pageKey: 'orbiflow', host: 'github-pages', attended: true, focused: true,
  frames: 60, skips: 0, pops: 0, ...extras }], config);
const wheel = { kind: 'wheel-pan', actualMs: 50 };

test('an earlier input survives on its own, without adding a gesture or copying extra fields', () => {
  for (const kind of ['wheel-pan', 'wheel-zoom', 'play']) {
    const cameraResponse = { kind, actualMs: 105, ms: 21, private: 'discard' };
    const expected = { kind, actualMs: 105, ...(kind !== 'play' && { ms: 21 }) };
    for (const source of [{ diagnostics: { cameraResponse }, trace: [] }, { cameraResponse }]) {
      const first = archive({ ...source, durationMs: 30 });
      for (const e of [first, archive(first)]) {
        assert.deepEqual(e.cameraResponse, expected);
        assert.equal(e.wheelTiming, undefined);
        assert.equal(e.dragInputs, undefined);
        assert.equal(e.playSubmitMs, undefined);
        assert.deepEqual(e.acts, []);
        assert.equal(e.act, '');
        assert.equal(e.playing, false);
      }
    }
  }
});

test('only valid timing pairs survive and an explicitly missing reading stays missing', () => {
  const read = cameraResponse => readCameraResponse({ cameraResponse });
  for (const kind of ['wheel', 'drag', 'toString', ['play'], null]) assert.equal(read({ ...wheel, kind }), null);
  for (const bad of [null, -1, '45', Infinity, NaN, 600001, undefined]) {
    assert.equal(read({ ...wheel, actualMs: bad }), null);
    assert.deepEqual(read({ ...wheel, ms: bad }), wheel);
  }
  for (const actualMs of [0, 600000]) {
    const pair = { ...wheel, actualMs, ms: actualMs };
    assert.deepEqual(read(pair), pair);
  }
  assert.deepEqual(read({ ...wheel, ms: 51 }), wheel);
  assert.equal(readCameraResponse({ diagnostics: { cameraResponse: null }, cameraResponse: wheel }), null);
  assert.equal(archive({}).cameraResponse, undefined);
});

test('50 ms triggers review only, with the scope of CPU and pane evidence explicit', () => {
  assert.equal(watch({ cameraResponse: { ...wheel, actualMs: 49.9 } }).timingOnly, 0);
  for (const visiblePanes of ['pattern', 'both', 'mixed', 'surface', 'unknown', 'covered', undefined]) {
    const s = watch({ visiblePanes, cameraResponse: { ...wheel, ms: 10.4 } });
    assert.equal(s.flagged, 0);
    assert.equal(s.timingOnly, 1);
    assert.equal(s.groups.length, 1);
    assert.equal(s.groups[0].timing, true);
    const { detail } = s.groups[0].rows[0];
    assert.match(detail, /Pattern wheel pan started in an earlier episode/);
    assert.match(detail, /10.4 ms to dispatch, 39.6 ms after dispatch/);
    assert.match(detail, /CPU pressure applies only to this episode/);
    assert.equal(detail.includes('visibility unconfirmed'), !['pattern', 'both'].includes(visiblePanes));
    assert.match(detail, /Display time unknown/);
  }
  assert.match(watch({ cameraResponse: wheel }).groups[0].rows[0].detail, /dispatch wait unknown/);
});

test('a new Play start and a response to an earlier Play keep separate clocks in one episode', () => {
  const cameraResponse = { kind: 'play', actualMs: 200 };
  const on = { op: 'play', to: 'on', actualMs: 81 };
  const trace = [on, { ...on, actualMs: 71 }, { ...on, to: 'off', actualMs: 500 },
    { ...on, actualMs: 600001 }, { ...on, actualMs: 96, cancelled: true }];
  const compact = playEvidence({ trace });
  assert.deepEqual(compact, { playSubmitMs: 81 });
  for (const source of [{ trace }, compact]) {
    const e = archive(archive({ ...source, cameraResponse }));
    const s = watch({ cameraResponse: e.cameraResponse, playSubmitMs: e.playSubmitMs });
    assert.equal(s.timingOnly, 1);
    assert.equal(s.flagged, 0);
    const details = s.groups.map(g => g.rows[0].detail).join(' ');
    assert.match(details, /Play started in an earlier episode · 200 ms/);
    assert.match(details, /81 ms from Play/);
    assert.doesNotMatch(details, /dispatch/);
  }
  assert.equal(watch({ playSubmitMs: 49.9 }).timingOnly, 0);
});

test('Play rechecks separate each start, earlier submission and camera hold without turning a wait into an alert', () => {
  const note = { text: 'Play is jerky', hints: { act: 'play' }, category: 'jerk', symptoms: ['jerk'] };
  const visit = { id: 1, act: 'play', attended: true, frames: 50, visiblePanes: 'pattern' };
  const returns = [
    { ...visit, playSubmitMs: 0, cameraResponse: wheel },
    { ...visit, id: 2, trace: [{ op: 'play', to: 'on', actualMs: 81 }, { op: 'play', to: 'off', actualMs: 500 }] },
    { ...visit, id: 3, playSubmitMs: 49.9, playHold: { durationMs: 140 } },
    { ...visit, id: 4, act: 'ambient', frames: 0, cameraResponse: { kind: 'play', actualMs: 200 } },
    { ...visit, id: 5, act: 'wheel', playSubmitMs: 600 },
    { ...visit, id: 6, hidden: true, playSubmitMs: 900, cameraResponse: { kind: 'play', actualMs: 900 } },
  ];
  const first = returnMeasurement(note, visit, returns, gestureOf(note, visit));
  const check = label => [first, ...first.also].find(p => p.label === label);
  const start = check('Play start to camera submission');
  assert.equal(start.episodeId, 1);
  assert.match(start.detail, /^0 ms.*Display time unknown/);
  assert.equal(start.longestWait.episodeId, 2);
  assert.match(start.longestWait.detail, /81 ms/);
  const earlier = check('Play submission across recordings');
  assert.equal(earlier.episodeId, 4);
  assert.match(earlier.detail, /earlier episode.*200 ms.*CPU pressure/);
  assert.equal(check('Play timing').episodeId, 3);
  assert.equal(check('paired browser timestamps').episodeId, null);
});

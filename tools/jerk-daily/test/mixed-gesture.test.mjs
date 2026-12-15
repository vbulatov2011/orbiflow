// Screen motion can involve more than one input before the next flush.
// Sweep both orderings, panes and routes, identified and unknown contacts,
// an old recording, a named gesture and a gesture-free counter complaint.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadConfig } from '../lib/day.mjs';
import { joinNotes } from '../lib/notes.mjs';
import { gestureOf, returnMeasurement } from '../lib/return-reading.mjs';
import { wheelEvidence } from '../lib/wheel.mjs';
import { reportCoverage } from '../lib/report-coverage.mjs';

const pan = (target = 'pattern', routed = 'pan') => wheelEvidence({
  trace: [{ op: 'wheel', target, routed, events: 2, dt: 12, firstEventDrawMs: 7 }],
});
const row = { id: 2, build: '123abcd', mode: 'pan', frames: 90, attended: true, focused: true,
  intMax: 49, presentation: { pairs: 80, held: 1, lost: 0 } };
const scroll = { text: 'Scrolling feels jittery', category: 'jerk', symptoms: ['jitter'], hints: { act: 'scroll' } };
const mouse = { text: "Feedback for Orbiflow. On 642 in Chrome on the iPad moving it with my mouse is obviously slow. It's not showing up in the telemetry.",
  category: 'jerk', symptoms: ['slow'], hints: { act: 'pointer' } };
const mouseMove = { dragInputs: ['mouse'], dragSubmitMs: { mouse: 42 }, dragDispatchMs: { mouse: 8 } };
const mixed = { ...row, acts: ['drag', 'wheel', 'zoom-pinch'], act: 'drag', id: 1, ...pan() };
const readings = (note, original, next, gesture) => {
  const first = returnMeasurement(note, original, [next], gesture);
  return [first, ...(first?.also ?? [])].filter(Boolean);
};

test('generic scrolling keeps actual pan and drag evidence regardless of the last action', () => {
  for (const target of ['pattern', 'surface']) for (const act of ['drag', 'wheel', 'zoom-pinch']) {
    const original = { ...mixed, act, ...pan(target) };
    const g = gestureOf(scroll, original);
    assert.equal(g.action, 'scroll');
    const next = { ...row, act: 'wheel', ...pan(target) };
    assert.equal(g.matches(next), true);
    assert.equal(g.matches({ ...next, act: 'catalog', acts: ['catalog', 'wheel'] }), true);
    assert.equal(g.matches({ act: 'drag' }), true);
    for (const other of [{ act: 'wheel', ...pan(target, 'zoom') }, { act: 'zoom-pinch' },
      { act: 'wheel', ...pan(target === 'pattern' ? 'surface' : 'pattern') },
      { act: 'drag', dragResponseOnlyMs: { mouse: 17 } }, { act: 'play', mode: 'pan' }])
      assert.equal(g.matches(other), false);
    const result = readings(scroll, original, next, g);
    for (const label of ['paired browser timestamps', 'page draw intervals'])
      assert.equal(result.find(x => x.label === label).episodeId, 2);
    assert.equal(result.find(x => x.label.includes('wheel pan')).episodeId, 2);
  }
});

test('wheel, drag, zoom and Play stay distinct and a legacy scroll keeps its original action', () => {
  const named = act => gestureOf({ ...scroll, hints: { act } }, mixed);
  assert.equal(named('wheel').matches({ act: 'drag' }), false);
  assert.equal(named('wheel').matches({ act: 'wheel', ...pan('pattern', 'zoom') }), false);
  const wheelZoom = gestureOf({ ...scroll, hints: { act: 'wheel' } }, { act: 'wheel', ...pan('surface', 'zoom') });
  assert.equal(wheelZoom.matches({ act: 'wheel', ...pan('surface', 'zoom') }), true);
  assert.equal(wheelZoom.matches({ act: 'wheel', ...pan('pattern', 'zoom') }), false);
  assert.equal(wheelZoom.matches({ act: 'wheel', ...pan('surface') }), false);
  assert.equal(named('drag').matches({ act: 'wheel', ...pan() }), false);
  assert.equal(named('play').matches({ ...mixed, acts: ['play', 'drag'] }), false);
  assert.equal(named('zoom').matches({ act: 'wheel', ...pan() }), false);
  assert.equal(named('zoom').matches({ ...mixed, acts: ['drag', 'wheel'] }), false);
  assert.equal(named('zoom').matches(mixed), true);
  assert.equal(named('zoom').matches({ act: 'wheel', ...pan('pattern', 'zoom') }), true);
  const legacy = gestureOf(scroll, { act: 'drag', acts: ['drag', 'wheel'] });
  assert.equal(legacy.action, 'drag');
  assert.equal(legacy.matches({ act: 'wheel' }), false);
  assert.equal(gestureOf(scroll, { act: 'wheel' }).matches({ act: 'wheel' }), true);
});

test('a secondary mouse drag needs both the gesture and its input type', () => {
  const next = { ...row, act: 'wheel', acts: ['wheel', 'drag'], ...pan(), ...mouseMove };
  for (const original of [{ act: 'drag' }, { ...next, id: 1 }]) {
    const g = gestureOf(mouse, original);
    assert.equal(g.action, 'mouse drag');
    assert.equal(g.matches(next), true);
    assert.match(readings(mouse, original, next, g)[0].detail, /42 ms.*8 ms to dispatch, 34 ms after dispatch/);
    for (const other of [{ dragInputs: undefined }, { dragInputs: ['touch'] }, { dragInputs: ['pen'] },
      { acts: ['wheel'] }, { acts: ['surface-drag'] }, { dragInputs: undefined, dragResponseOnlyMs: { mouse: 90 } }])
      assert.equal(g.matches({ ...next, ...other }), false);
  }
});

test('a mixed iPad episode keeps the selected mouse response without changing its meter miss', () => {
  const config = loadConfig(undefined, null), date = '2026-12-14', ts = Date.parse(date + 'T22:32:24Z');
  const note = { id: 'n-1214-143224', ts, text: mouse.text };
  const episode = { ...row, ...pan(), ts, dur: 1500, sig: '642', print: 'jets', chart: 'disc', devKey: 'ipad',
    devModel: 'M4', browser: 'Chrome', app: 'orbiflow', host: 'github-pages', act: 'wheel', acts: ['wheel', 'drag'],
    hand: true, skips: 2, counted: 2, pops: 0, ...mouseMove };
  const [result] = joinNotes([note], [episode], config);
  assert.equal(result.episodeId, episode.id);
  assert.equal(result.caught, 'no');
  assert.match(result.why, /mouse drag response.*8 ms to dispatch, 34 ms after dispatch/);
  const coverage = reportCoverage(date, [result], [episode], { rows: [] }, config);
  assert.match(coverage.rows[0].checks.find(c => c.label === 'mouse drag timing').detail, /42 ms/);
});

test('an unnamed action cannot impose a gesture on a counter report', () => {
  const n = { text: 'I see skips missing from the counter.', category: 'jerk', meterMissedClaim: true,
    symptoms: ['skips'], hints: { act: null } };
  const next = { ...row, act: 'catalog', skipMeter: { mode: 'on', writes: 1, account: 9, canvas: 9, maxWaitMs: 46 } };
  assert.equal(readings(n, mixed, next, null).find(x => x.label === 'visible skip counter').episodeId, 2);
});

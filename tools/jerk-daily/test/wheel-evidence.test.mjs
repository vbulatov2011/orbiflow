// One batch can start late and a later callback can wait for a different
// reason. Check all routes, both panes, all storage forms and mixed gestures.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { wheelEvidence, wheelWait, describeWheel } from '../lib/wheel.mjs';
import { loadConfig } from '../lib/day.mjs';
import { slim } from '../lib/telemetry.mjs';
import { telemetryBlock } from '../lib/notes.mjs';
import { noteEvidence } from '../../lib/notes-telemetry.mjs';
import { reportCoverage } from '../lib/report-coverage.mjs';
import { gestureOf, returnMeasurement } from '../lib/return-reading.mjs';
import { visualAlerts } from '../lib/visual-alerts.mjs';

const config = loadConfig(undefined, null), date = '2026-12-14', ts = Date.parse(date + 'T18:26:40Z');
const step = { op: 'wheel', routed: 'pan', dt: 5063, t: 7701, events: 298, maxGapMs: 60, ms: 52, actualMs: 59,
  firstFrameMs: 7, kind: 'pad', x: 0.243, y: 0.739, dx: 2, dy: 4, wheelPath: [[0,0,1]], private: 'internal' };
const measure = (...trace) => wheelEvidence({ trace }).wheelTiming ?? [];
const timed = { ...step, firstEventDrawMs: 6, firstDrawLastEventMs: 2, lastEventDrawMs: 3, inputToHandoffMs: 11,
  inputToShownMs: 14, gapAtMs: 482, gapEventMs: 12, gapDispatchMs: 53 };
const view = { sig: '2*32', print: 'jets', chart: 'disc' };
const e = { ...view, id: 1, ts, dur: 13000, build: '1234567', pageKey: 'orbiflow', devKey: 'm5', browser: 'Safari',
  app: 'orbiflow', host: 'github-pages', attended: true, focused: true, act: 'drag', acts: ['drag', 'wheel', 'zoom-pinch'],
  frames: 763, skips: 0, pops: 0, ...wheelEvidence({ trace: [step] }) };
const n = { id: 'n-1214-102640', ts, devKey: 'm5', browser: e.browser, viewParts: view, build: e.build, episodeId: e.id,
  episodeTs: ts, category: 'jerk', symptoms: ['jitter', 'skips'], hints: { act: 'scroll' }, caught: 'yes',
  text: 'Feedback for Orbiflow. Scrolling on the disc in Safari looks jittery.' };

test('seven pan batches preserve their own wait, draw and gap clocks under a mixed primary action', () => {
  const trace = [17,21,15,15,15,23].map((events, i) => ({ ...step, events, ms: 3, actualMs: 21, maxGapMs: 49, firstFrameMs: i === 1 ? 20 : 18 }));
  trace.push(step);
  const [r] = measure(...trace);
  assert.equal(r.batches, 7);
  assert.equal(r.events, 404);
  assert.deepEqual(r.start, { batch: 7, actualMs: 59, ms: 52 });
  assert.deepEqual(r.draw, { batch: 2, firstEventDrawMs: 20 });
  assert.deepEqual(r.gap, { batch: 7, maxGapMs: 60 });
  const desc = describeWheel(r);
  assert.match(desc, /52 ms to dispatch and 7 ms after dispatch/);
  assert.match(desc, /60 ms \(batch 7\), event spacing and later dispatch wait unknown/);
  const episode = { ...e, wheelTiming: [r] };
  const block = telemetryBlock(n, [episode, { ...e, id: 3, ts: ts + 100 }], config, 1);
  assert.match(block, /Pattern wheel pan · 7 batches · 404 events/);
  assert.doesNotMatch(block, /Episode 3 · Pattern/);
  const row = reportCoverage(date, [n], [episode], { rows: [] }, config).rows[0];
  assert.equal(row.checks.find(m => m.label === 'Pattern wheel pan timing').detail, desc);
});

test('separate wheel zoom from pan, touch and drag across storage boundaries and both panes', () => {
  const trace = [{ op: 'zoom-pinch', events: 2 }, ...['pattern','surface'].flatMap(target => [
    { ...timed, target }, { ...timed, target, routed: 'zoom' }, { ...timed, target, op: 'zoom', routed: 'zoom' },
  ])];
  const compact = wheelEvidence({ trace });
  assert.equal(compact.wheelTiming.length, 4);
  for (const r of compact.wheelTiming) {
    assert.equal(r.batches, r.route === 'zoom' ? 2 : 1);
    assert.equal(!!r.start, r.target === 'pattern');
    assert.equal(r.draw.firstDrawLastEventMs, 2);
    assert.equal(r.last.lastEventDrawMs, 3);
    assert.equal(r.gap.gapEventMs, 12);
    assert.equal(r.gap.gapDispatchMs, 53);
    assert.match(describeWheel(r), /browser events 12 ms apart, later dispatch wait 53 ms/);
  }
  assert.doesNotMatch(JSON.stringify(compact), /internal|wheelPath|private|0.243|0.739/);
  for (const row of [{ trace }, compact, slim({ trace }, config), slim(compact, config)]) {
    assert.deepEqual(wheelEvidence(row), compact);
    assert.deepEqual(noteEvidence(row).wheelTiming, compact.wheelTiming);
  }
});

test('the longest measured waits remain paired even on a shorter interval or faster camera submission', () => {
  const [r] = measure({ ...timed, ms: 1, actualMs: 100, maxGapMs: 99, gapEventMs: 99, gapDispatchMs: 0 }, timed);
  assert.equal(r.start.ms, 1);
  assert.deepEqual(r.dispatch, { batch: 2, actualMs: 59, ms: 52 });
  assert.equal(r.gap.gapEventMs, 99);
  assert.equal(r.later.gapDispatchMs, 53);
  assert.equal(wheelWait(r), 100);
  assert.deepEqual(wheelEvidence({ wheelTiming: [r] }).wheelTiming, [r]);
  const delayed = measure({ ...step, actualMs: undefined }, step);
  assert.equal(JSON.stringify(delayed), JSON.stringify(wheelEvidence({ wheelTiming: delayed }).wheelTiming));
  assert.match(describeWheel(r), /later dispatch wait 53 ms/);
});

// Sweep both routes and panes, peaks in separate or shared batches, the
// old firstFrameMs clock, missing clocks and corrupt compact summaries.
test('a faster draw can have the longest handoff or presentation wait', () => {
  const trace = ['pattern', 'surface'].flatMap(target => ['pan', 'zoom'].flatMap(routed => {
    const op = routed === 'zoom' ? 'zoom' : 'wheel';
    const batch = { op, target, routed, events: 1 };
    return [
      { ...batch, firstEventDrawMs: 6, inputToHandoffMs: 10, inputToShownMs: 120 },
      { ...batch, firstEventDrawMs: 12, inputToHandoffMs: 13, inputToShownMs: 19 },
      { ...batch, firstEventDrawMs: 8, inputToHandoffMs: 72, inputToShownMs: 90 },
    ];
  }));
  const compact = wheelEvidence({ trace });
  assert.equal(compact.wheelTiming.length, 4);
  for (const r of compact.wheelTiming) {
    assert.deepEqual(r.draw, { batch: 2, firstEventDrawMs: 12, inputToHandoffMs: 13, inputToShownMs: 19 });
    assert.deepEqual(r.handoff, { batch: 3, firstEventDrawMs: 8, inputToHandoffMs: 72 });
    assert.deepEqual(r.shown, { batch: 1, firstEventDrawMs: 6, inputToShownMs: 120 });
    assert.equal(wheelWait(r), 120);
    const text = describeWheel(r);
    assert.match(text, /handoff 72 ms, first handler to draw 8 ms \(batch 3\)/);
    assert.match(text, /presentation timestamp 120 ms, first handler to draw 6 ms \(batch 1\)/);
  }
  for (const row of [{ trace }, compact, slim({ trace }, config), slim(slim(compact, config), config)]) {
    assert.equal(JSON.stringify(wheelEvidence(row)), JSON.stringify(compact));
    assert.deepEqual(noteEvidence(row).wheelTiming, compact.wheelTiming);
  }
  const summary = visualAlerts(date, [{ ...e, ...compact }], config);
  assert.equal(summary.flagged, 0);
  assert.equal(summary.timingOnly, 1);
  assert.equal(summary.groups.filter(g => g.label.includes('wheel')).length, 4);
});

test('a shared peak is described once, including in archived single-draw summaries', () => {
  const slow = { op: 'wheel', routed: 'pan', events: 1, firstFrameMs: 7, inputToHandoffMs: 50, inputToShownMs: 75 };
  const [legacy] = measure(slow);
  assert.equal(legacy.handoff, undefined);
  assert.equal(legacy.shown, undefined);
  assert.equal(wheelWait(legacy), 75);
  assert.equal(wheelWait(measure({ ...slow, inputToShownMs: null })[0]), 50);
  assert.equal(wheelWait(measure({ ...slow, inputToHandoffMs: null })[0]), 75);
  const [r] = measure(slow, { ...slow, firstFrameMs: 12, inputToHandoffMs: null, inputToShownMs: null });
  assert.equal(wheelWait(r), 75);
  assert.equal(r.events, 2);
  assert.equal(r.batches, 2);
  const text = describeWheel(r);
  assert.match(text, /handoff 50 ms, .*timestamp 75 ms, first handler to draw 7 ms \(batch 1\)/);
  assert.equal(text.match(/batch 1/g).length, 1);
  assert.deepEqual(wheelEvidence({ wheelTiming: [r] }).wheelTiming, [r]);
});

test('a stage wait requires its own valid draw and batch', () => {
  const fast = { op: 'wheel', routed: 'zoom', events: 1, firstEventDrawMs: 10 };
  const [base] = measure(fast, fast);
  for (const invalid of [9, -1, 600001, NaN, Infinity, '100', null]) {
    const [r] = measure(fast, { ...fast, inputToHandoffMs: invalid, inputToShownMs: invalid });
    assert.deepEqual(r, base);
  }
  assert.deepEqual(measure({ ...fast, firstEventDrawMs: null, firstFrameMs: 3, inputToShownMs: 78 }), []);
  for (const patch of [{ batch: 0 }, { batch: 3 }, { batch: 1 }, { firstEventDrawMs: 11 }, { firstEventDrawMs: null }]) {
    const shown = { batch: 2, firstEventDrawMs: 5, inputToShownMs: 77, ...patch };
    assert.deepEqual(wheelEvidence({ wheelTiming: [{ ...base, shown }] }).wheelTiming, [base]);
  }
  const handoff = { batch: 2, firstEventDrawMs: 5, inputToHandoffMs: 66 };
  const shown = { batch: 2, firstEventDrawMs: 6, inputToShownMs: 77 };
  assert.deepEqual(wheelEvidence({ wheelTiming: [{ ...base, handoff, shown }] }).wheelTiming, [base]);
});

test('missing, cancelled, impossible, duplicated and private fields cannot turn into timing evidence', () => {
  for (const patch of [{ cancelled: true }, { events: 0 }, { events: 1.5 }, { target: 'menu' },
    { op: 'drag' }, { op: 'zoom' }, { routed: 'private' }]) assert.deepEqual(measure({ ...step, ...patch }), []);
  const [zero] = measure({ ...timed, firstEventDrawMs: 0, ms: 0, actualMs: 0, lastEventDrawMs: 0 });
  assert.equal(zero.draw.firstEventDrawMs, 0);
  assert.match(describeWheel(zero), /older timing origins uncertain/);
  const [invalid] = measure({ ...timed, firstEventDrawMs: null, ms: 88, gapEventMs: 1 });
  assert.equal(invalid.draw, undefined);
  assert.equal(invalid.gap.gapDispatchMs, undefined);
  assert.equal(invalid.start.ms, undefined);
  assert.equal(measure({ ...timed, gapAtMs: step.dt + 1 })[0].gap.gapEventMs, undefined);
  for (const rows of [[zero, zero], [{ ...zero, batches: 129 }], [{ ...zero, events: 0 }], [null]])
    assert.deepEqual(wheelEvidence({ wheelTiming: rows }), {});
  assert.deepEqual(wheelEvidence({ trace: [], wheelTiming: [zero] }), {});
});

test('timing clues require measured waits, stay out of alert counts and keep exit context separate', () => {
  const watch = extras => visualAlerts(date, [{ ...e, ...extras }], config);
  assert.equal(watch({}).timingOnly, 1);
  assert.equal(watch({}).flagged, 0);
  assert.equal(watch({}).groups[0].timing, true);
  assert.equal(watch({ skips: 3 }).withCounters.timingOnly, 1);
  assert.equal(watch({ hand: true, hidden: true, reason: 'hidden' }).atExit.timingOnly, 1);
  for (const change of [{ attended: false }, { focused: false }, { producer: 'lab' }, { host: 'local' }])
    assert.equal(watch(change).timingOnly, 0);
  const steady = { ...timed, ms: 2, actualMs: 20, maxGapMs: 200, gapEventMs: 200, gapDispatchMs: 1 };
  assert.equal(watch(wheelEvidence({ trace: [steady] })).timingOnly, 0);
  assert.equal(watch(wheelEvidence({ trace: [{ ...steady, gapDispatchMs: 50 }] })).timingOnly, 1);
});

test('a camera response from an earlier Pattern wheel batch has its own route, time and load', () => {
  for (const route of ['pan', 'zoom']) {
    const timing = target => wheelEvidence({ trace: [{ ...step, target, routed: route }] });
    const note = { ...n, hints: { act: route === 'pan' ? 'scroll' : 'zoom' } };
    const receipt = { ...e, id: 2, act: 'ambient', acts: [], wheelTiming: undefined, frames: 0,
      cameraResponse: { kind: 'wheel-' + route, actualMs: 97, ms: 12 },
      loadContext: { v: 1, cpuStatus: 'observed', cpuPeak: 'critical' } };
    const read = (change, target = 'pattern') => {
      const source = { ...e, ...timing(target) };
      const gesture = gestureOf(note, source);
      const quiet = { ...source, id: 3, act: 'wheel', acts: ['wheel'] };
      assert.equal(gesture.matches(receipt), false);
      const r = returnMeasurement(note, source, [{ ...receipt, ...change }, quiet], gesture);
      const rows = [r, ...(r?.also ?? [])];
      assert.equal(rows.find(m => m.label.endsWith(route + ' timing')).episodeId, 3);
      return rows.find(m => m.label.endsWith(route + ' submission across recordings'));
    };
    const result = read({});
    assert.equal(result.episodeId, 2);
    assert.equal(result.load, 'pressure');
    assert.match(result.detail, /earlier episode.*97 ms.*12 ms to dispatch, 85 ms after dispatch.*Display time unknown/);
    assert.equal(read({}, 'surface'), undefined);
    for (const patch of [{ hidden: true }, { focused: false }, { attended: false }, { visiblePanes: 'surface' },
      { cameraResponse: { kind: 'play', actualMs: 80 } }, { cameraResponse: { ...receipt.cameraResponse, actualMs: -1 } },
      { cameraResponse: { kind: route === 'pan' ? 'wheel-zoom' : 'wheel-pan', actualMs: 97 } }])
      assert.equal(read(patch), undefined);
  }
});

test('a pinned receipt can time earlier Pattern wheel input without a new gesture or wheel trace', () => {
  for (const route of ['pan', 'zoom']) for (const frames of [0, 40]) {
    const note = route === 'pan' ? n : { ...n, hints: { act: 'zoom' }, text: n.text.replace('Scrolling', 'Zooming') };
    const receipt = { ...e, act: 'ambient', acts: [], frames, visiblePanes: 'pattern', wheelTiming: undefined,
      cameraResponse: { kind: 'wheel-' + route, actualMs: 97, ms: 12 },
      loadContext: { v: 1, cpuStatus: 'observed', cpuPeak: 'critical' } };
    const coverage = (episodes, report = note) => reportCoverage(date, [report], episodes, { rows: [] }, config).rows[0];
    const result = coverage([receipt]);
    assert.equal(result.reason, 'Response timing only. Gesture unconfirmed');
    assert.equal(result.episodeId, undefined);
    assert.equal(result.cpuPeak, undefined);
    const details = result.checks.filter(c => c.detail);
    assert.equal(details.length, 1);
    assert.equal(details[0].label, 'Pattern wheel ' + route + ' submission across recordings');
    assert.match(details[0].detail, /earlier episode.*97 ms.*12 ms to dispatch, 85 ms after dispatch.*Display time unknown/);
    const other = route === 'pan' ? 'zoom' : 'pan';
    for (const patch of [{ id: 2 }, { ts: ts + 1 }, { build: 'abc1234' }, { devKey: 'ipad' }, { browser: 'Chrome' },
      { sig: '3333' }, { focused: false }, { hidden: true }, { attended: false }, { surfaceMixed: true },
      { visiblePanes: 'surface' }, { visiblePanes: 'mixed' }, { visiblePanes: 'unknown' },
      { cameraResponse: { kind: 'play', actualMs: 97 } }, { cameraResponse: { kind: 'wheel-' + other, actualMs: 97 } },
      { cameraResponse: { ...receipt.cameraResponse, actualMs: -1 } },
      wheelEvidence({ trace: [{ ...step, target: 'surface', routed: route }] }),
      wheelEvidence({ trace: [{ ...step, target: 'pattern', routed: other }] })])
      assert.ok(coverage([{ ...receipt, ...patch }]).checks.every(c => !c.detail));
    assert.ok(coverage([receipt, receipt]).checks.every(c => !c.detail));
    assert.ok(coverage([{ ...receipt, devKey: 'other' }], { ...note, inferred: true }).checks.every(c => !c.detail));
    const text = note.text.replace(/Scrolling|Zooming/, route === 'pan' ? 'Dragging' : 'Pinching');
    assert.ok(coverage([receipt], { ...note, text }).checks.every(c => !c.detail));
    const next = returnMeasurement(note, receipt, [{ ...receipt, id: 2 }], gestureOf(note, receipt));
    assert.ok([next, ...(next?.also ?? [])].every(m => !m?.label.includes('submission across recordings')));
  }
});

test('independent wheel measurements require the same pane and route, never a substitute for mouse drag or Play', () => {
  const read = (note, next) => {
    const r = returnMeasurement(note, e, [{ ...e, id: 2, ...next }], gestureOf(note, e));
    return [r, ...(r?.also ?? [])].find(x => x?.label.includes('wheel'));
  };
  assert.equal(read(n, { act: 'wheel', acts: ['wheel'] }).episodeId, 2);
  for (const patch of [{ wheelTiming: undefined }, { attended: false }, { surfaceMixed: true },
    wheelEvidence({ trace: [{ ...timed, routed: 'zoom' }] }), wheelEvidence({ trace: [{ ...timed, target: 'surface' }] })])
    assert.equal(read(n, patch).episodeId, null);
  for (const act of ['play', 'drag', 'pointer', 'zoom'])
    assert.equal(read({ ...n, hints: { act } }, {}), undefined);
});

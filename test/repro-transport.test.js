// Replay evidence across transport budgets, trace support and older app builds.
// Synthetic records only. The app runner uses an in-memory clock.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createReproRunner, visualReadings } from '../src/repro.js';
import { listed } from '../src/surface-views.js';
import { buildTargetUrl, formatReproReport, recordingResult, sanitizeEpisodeFixture } from '../tools/repro-episode.mjs';

const trim = { v: 1, reason: 'request', originalBytes: 79000, traceDropped: 1, swipesDropped: 2,
  anomaliesDropped: 3, popsDropped: 4, skipsDropped: 5 };
const ep = { id: 'fixture', durationMs: 100, frames: 6, skips: 4, trace: [{ op: 'idle', t: 0, dt: 100 }] };
const replay = (episode, options = {}) => {
  let now = 0;
  return createReproRunner({
    now: () => now,
    requestAnimationFrame: cb => cb(now += 16),
    setTimeout: (cb, ms) => { now += ms; cb(); },
  }).run(episode, { mount: false, settleAfterMs: 0, ...options });
};

// Fullscreen is absent from the address. Cover a recording begun inside
// it, both transition directions, and incomplete or blocked controls.
test('fullscreen exit preserves the touch layout and observes the rest of Play', async () => {
  let now = 0, full = false;
  const changes = [], presses = [];
  const runner = createReproRunner({
    now: () => now, requestAnimationFrame: cb => cb(now += 16),
    setTimeout: (cb, ms) => { now += ms; cb(); },
    isFull: () => full,
    setFull(on, opts) { changes.push([now, on, opts.screen]); full = on; },
    getPatternEl: () => ({ dispatchEvent(e) {
      if (e.type === 'pointerdown') presses.push([now, e.pointerType, full]);
    } }),
    getView: () => ({ playing: true }),
    setPlay: () => assert.fail('Play is already running from the address'),
    getFidelity: () => ({ pops: now >= 3500 ? 1 : 0 }),
  });
  const result = await runner.run({ durationMs: 3832, playing: true, mode: 'pattern',
    startUrlHash: 'k=442&print=scrolls&rate=16&dir=270&play=1', trace: [
      { op: 'drag', t: 227, dt: 77, ptr: 'touch' },
      { op: 'drag', t: 983, dt: 31, ptr: 'touch' },
      { op: 'fullscreen', t: 1116, dt: 0, to: 'off' },
    ] }, { mount: false, settleAfterMs: 0 });
  assert.equal(result.status, 'done');
  assert.equal(result.parity, 'partial');
  assert.match(result.partialReason, /native viewport unverified/);
  assert.deepEqual(result.executedActions, ['drag', 'drag', 'fullscreen']);
  const t = result.timeline.originMs;
  assert.deepEqual(presses, [[t + 227, 'touch', true], [t + 983, 'touch', true]]);
  assert.deepEqual(changes, [[0, true, false], [t + 1116, false, false]]);
  assert.equal(result.replayedDurationMs, 3832);
  assert.equal(result.replay.visual.pops, 1);
});

test('fullscreen controls respect native sessions, unavailable layouts and partial recordings', async () => {
  const edge = (to, t = 0) => ({ op: 'fullscreen', to, t, dt: 0 });
  let now = 0, full = false;
  const states = [];
  const run = (trace, extra = {}, data = {}) => createReproRunner({
    now: () => now, requestAnimationFrame: cb => cb(now += 16),
    setTimeout: (cb, ms) => { now += ms; cb(); },
    isFull: () => full, setFull(on, { screen }) { states.push([on, screen]); full = on; },
    ...extra,
  }).run({ ...ep, trace, ...data }, { mount: false, settleAfterMs: 0, maxDurationMs: 90 });
  const capped = await run([edge('on', 10), edge('off', 50)]);
  assert.equal(capped.parity, 'partial');
  assert.match(capped.partialReason, /native viewport unverified.*capped/);
  assert.deepEqual(states, [[true, false], [false, false]]);
  states.length = 0;
  const trimmed = await run([edge('off')], {}, { diagnostics: { transportTrim: trim } });
  assert.match(trimmed.partialReason, /recording trimmed/);
  assert.deepEqual(states, [], 'missing trace steps preclude inferring the starting layout');
  assert.equal((await run([edge('unknown')])).status, 'unsupported');
  assert.equal((await run([edge('on')], { setFull() {} })).status, 'unsupported');
  assert.equal((await replay({ ...ep, trace: [edge('off')] })).status, 'unsupported');
  full = true;
  for (const key of ['fullscreenElement', 'webkitFullscreenElement']) {
    assert.equal((await run([edge('off')], { document: { [key]: {} } })).status, 'unsupported');
  }
  assert.deepEqual(states, []);
});

// Assignment traces include time offsets, cyclic and permuted colours, a
// change of generator set, and a clear. Card clicks share their op name.
test('Time + Color replay applies assignments on the trace clock without restarting a loaded assignment', async () => {
  let now = 0, current = 't2.1';
  const writes = [];
  const runner = createReproRunner({
    now: () => now, requestAnimationFrame: cb => cb(now += 16),
    setTimeout: (cb, ms) => { now += ms; cb(); },
    tc(text) {
      if (text !== undefined) { writes.push([now, text]); current = text; }
      return current;
    },
  });
  const run = trace => runner.run({ ...ep, trace }, { mount: false, settleAfterMs: 0 });
  const change = { op: 'tc', t: 10, from: 't2.1', to: 'c2.1_t2.1' };
  const result = await run([change,
    { op: 'tc', t: 20, from: change.to, to: 'g1_p2.10' },
    { op: 'tc', t: 30, from: 'g1_p2.10', to: '' },
    { op: 'tc', t: 40, to: 't2.1' }, // Older traces omitted empty from.
  ]);
  assert.equal(result.parity, 'full');
  assert.deepEqual(result.executedActions, Array(4).fill('tc'));
  const t = result.timeline.originMs;
  assert.deepEqual(writes, [[t + 10, change.to], [t + 20, 'g1_p2.10'], [t + 30, ''], [t + 40, 't2.1']]);
  current = change.to;
  assert.equal((await run([change])).parity, 'full');
  assert.equal(writes.length, 4);
});

test('Time + Color replay leaves ambiguous, malformed and unavailable assignments unsupported', async () => {
  let now = 0;
  const writes = [];
  const step = { op: 'tc', t: 0, from: 't2.1', to: 'c2.1' };
  const runner = createReproRunner({
    now: () => now, requestAnimationFrame: cb => cb(now += 16),
    setTimeout: (cb, ms) => { now += ms; cb(); },
    tc(text) { if (text !== undefined) writes.push(text); return 't2.1'; },
  });
  const run = patch => runner.run({ ...ep, trace: [{ ...step, ...patch }] }, { mount: false, settleAfterMs: 0 });
  for (const patch of [
    { to: undefined }, { to: null }, { to: 0 }, { to: 'open' }, { from: 'open', to: '' },
    { id: 'print-tc' }, { label: 'Clear' }, { to: 'p2.00' }, { to: 't2.3' }, { to: 't2.0' },
    { from: 't3.1' }, { to: 'c2' + '.1'.repeat(23) },
  ]) assert.equal((await run(patch)).status, 'unsupported', JSON.stringify(patch));
  assert.deepEqual(writes, []);
  assert.equal((await run({})).status, 'unsupported', 'the setter failed to apply the target');
  assert.deepEqual(writes, ['c2.1']);
  assert.equal((await replay({ ...ep, trace: [step] })).status, 'unsupported');
});

test('replay restores the pane, drawing and guest states without rewinding an open guest', async () => {
  let now = 0, tab = 'pattern', drawing = 'figure', decomposing = false;
  const guest = () => {
    let at = 0.63;
    return { isOpen: () => at != null, open: () => { at = 0; }, close: () => { at = null; }, pos: () => at };
  };
  const guests = { zip: guest(), unfold: guest() };
  const ids = listed().map(d => d.id).concat('figure');
  const runner = createReproRunner({
    now: () => now, requestAnimationFrame: cb => cb(now += 16),
    setTimeout: (cb, ms) => { now += ms; cb(); },
    getView: () => ({ decomposing }), setDecompose: on => { decomposing = on; },
    getMainTab: () => tab, setMain: name => { tab = name; }, guests,
    surfaceViews: { front: () => drawing, set: id => ids.includes(id) && (drawing = id) },
  });
  const run = (op, to) => runner.run({ ...ep, trace: [{ op, to, t: 0, dt: 0 }] }, { mount: false, settleAfterMs: 0 });
  for (const op of ['zip', 'unfold']) {
    assert.equal((await run(op, 'open')).parity, 'full');
    assert.equal(guests[op].pos(), 0.63);
    assert.equal((await run(op, 'close')).parity, 'full');
    assert.equal(guests[op].pos(), null);
    assert.equal((await run(op, 'open')).parity, 'full');
    assert.equal(guests[op].pos(), 0);
    await run(op, 'close');
  }
  assert.equal((await run('surface-view', ids[0])).status, 'unsupported');
  assert.equal((await run('tab', 'surface')).parity, 'full');
  for (const id of ids) {
    assert.deepEqual((await run('surface-view', id)).executedActions, ['surface-view']);
    assert.equal(drawing, id);
  }
  for (const to of ['on', 'off']) {
    assert.equal((await run('decompose', to)).parity, 'full');
    assert.equal(decomposing, to === 'on');
  }
  for (const op of ['zip', 'unfold', 'surface-view', 'decompose', 'tab']) {
    assert.equal((await run(op, 'bad')).status, 'unsupported');
    assert.equal((await replay({ ...ep, trace: [{ op, to: 'open' }] })).status, 'unsupported');
  }
});

test('the entry drawing wins over a stale address but the eye and hidden choice survive', () => {
  const at = (overrides = {}) => new URLSearchParams(buildTargetUrl('https://example.test/', {
    startUrlHash: '#k=x&eye=1_2_3&sv=boy', diagnostics: { surfaceView: 'roman' }, ...overrides,
  }).split('#')[1]);
  assert.deepEqual([...at().getAll('sv')], ['roman']);
  assert.equal(at().get('eye'), '1_2_3');
  assert.equal(at().get('tab'), 'surface');
  assert.equal(at({ diagnostics: { surfaceView: 'figure' } }).has('sv'), false);
  for (const state of [{ mode: 'zip' }, { mode: 'unfold' }, { decomposing: true },
    { diagnostics: {} }, { diagnostics: { surfaceView: 'roman&k=bad' } }]) {
    assert.equal(at(state).get('sv'), 'boy');
    assert.equal(at(state).get('tab'), null);
  }
});

test('a drawing choice followed by menu dismissal and a drag uses the visible Surface', async () => {
  let now = 0, drawing = 'boy', shown = true, open = false, toggles = 0, starts = 0;
  const runner = createReproRunner({
    now: () => now, requestAnimationFrame: cb => cb(now += 16),
    setTimeout: (cb, ms) => { now += ms; cb(); }, getMainTab: () => 'pattern', isShown3: () => shown,
    surfaceViews: { front: () => drawing, set: id => (drawing = id) },
    document: { getElementById: id => id === 'sv-key' && {
      getAttribute: () => String(open), click() { open = !open; toggles++; },
    } },
    getSurfaceEl: () => ({ dispatchEvent(e) { if (e.type === 'pointerdown') starts++; } }),
  });
  const drag = { op: 'surface-drag', t: 20, dt: 60 };
  const go = trace => runner.run({ ...ep, diagnostics: { surfaceView: 'roman' }, trace }, { mount: false, settleAfterMs: 0 });
  const choose = { op: 'surface-view', t: 0, dt: 0, to: 'roman' };
  assert.equal((await go([drag])).status, 'unsupported');
  assert.equal((await go([choose, { op: 'surface-views', to: 'close', t: 10, dt: 0 }, drag])).parity, 'full');
  assert.deepEqual([drawing, toggles, open, starts], ['roman', 2, false, 1]);
  shown = false;
  for (const op of ['surface-drag', 'surface-turn', 'wheel', 'zoom-pinch']) {
    assert.equal((await go([{ ...drag, op, target: 'surface' }])).status, 'unsupported');
  }
  assert.equal(starts, 1);
});

test('replay checks each selected end and never invents a cut from an old button press', async () => {
  let now = 0, ends = '', cuts = 0;
  const runner = createReproRunner({
    now: () => now, requestAnimationFrame: cb => cb(now += 16),
    setTimeout: (cb, ms) => { now += ms; cb(); }, getView: () => ({ decomposing: true }),
    cutSelection: () => ends,
    chooseEnd: token => {
      if (token === 'clear') ends = '';
      else if (['a', 'A', '0', '1'].includes(token)) ends = ends.includes(token) ? ends.replace(token, '') : (ends + token).slice(-2);
      else return false;
      return true;
    },
    applyCut() { cuts++; ends = ''; return true; },
  });
  const press = { op: 'cut', label: 'cut' };
  const select = (cutId, to) => ({ op: 'cut-select', cutId, to: 's=' + to });
  const apply = { op: 'cut', label: 'apply', cutId: '01' };
  const startUrlHash = 'k=o**&p=aAd.dbc&c=2_0_1&dec=1';
  const run = (trace, urlHash = startUrlHash + '&s=aA') => runner.run({ ...ep, startUrlHash, urlHash,
    trace: trace.map((step, i) => ({ ...step, t: i * 10, dt: 0 })) }, { mount: false, settleAfterMs: 0 });
  assert.equal((await run([press])).parity, 'partial');
  assert.deepEqual([ends, cuts], ['aA', 0]);
  assert.equal((await run([press], 'k=o**&p=other&s=aA')).status, 'unsupported');
  assert.equal((await run([apply])).status, 'unsupported');
  const exact = await run([select('a', 'A'), select('clear', ''), select('0', '0'), select('1', '01'), apply]);
  assert.equal(exact.parity, 'full');
  assert.deepEqual([ends, cuts], ['', 1]);
  assert.equal((await run([select('x', 'x')])).status, 'unsupported');
  assert.equal((await run([select('1', '0')])).status, 'unsupported');
});

test('late WebKit starts stay on the recording when replayed without a WebKit clock', async () => {
  const record = { ...ep, skips: 0, diagnostics: { webkitBegunLate: 2 } };
  const res = await replay(record);
  assert.equal(res.original.webkitBegunLate, 2);
  assert.equal(res.replay.webkitBegunLate, undefined);
  assert.match(formatReproReport(1, 1, record, { original: { skips: 0 } }), /Late WebKit starts · recorded 2 · replay unknown/);
  assert.doesNotMatch(formatReproReport(1, 1, ep, { original: {} }), /Late WebKit/);
});

test('motion observations cover the trace only and close even after a failed snapshot', async () => {
  let t = 0, paused = false, fail = false;
  const calls = [];
  const observed = { panDrift: { samples: 3 }, jetMotion: { frames: 6 }, sceneAlerts: [] };
  const runner = createReproRunner({
    now: () => t, requestAnimationFrame: cb => cb(t += 16),
    setTimeout: (cb, ms) => { t += ms; cb(); },
    skipLog: { beginReplay() { paused = true; } },
    resetMetrics() { calls.push(['reset', t]); },
    getSync: () => ({ frames: t < 600 ? 6 : 42, skips: 1, stood: { hz: 60, ms: 100, by: [1, 4, 1, 0, 0] } }),
    getLatency: () => ({ n: 5, fps: t < 600 ? 60 : 30, recentFps: 20,
      drawGap: { stream: 'pattern', dt: 44, targetBeatMs: 1000 / 60 } }),
    beginMotionReplay() {
      assert.ok(paused);
      calls.push(['begin', t]);
      return {
        detach() { calls.push(['detach', t]); },
        snapshot() {
          calls.push(['snapshot', t]);
          if (fail) throw new Error('missing context');
          return observed;
        },
        close() { calls.push(['close', t]); },
      };
    },
  });
  const run = () => runner.run(ep, { mount: false, settleAfterMs: 600 });
  const first = await run();
  assert.equal(first.status, 'done');
  assert.deepEqual(calls, [['reset', 32], ['begin', 32], ['detach', t - 600], ['snapshot', t], ['close', t]]);
  assert.ok(calls[2][1] >= 132);
  assert.equal(first.replayedFrames, 6);
  assert.equal(first.replay.drawIntervals, 5);
  assert.equal(first.replay.fps, 60);
  assert.equal(first.replay.fpsMotion, 50);
  assert.deepEqual(first.replay.drawGap, { source: 'pattern', durationMs: 44, thresh: 33.33 });
  const result = recordingResult(ep, { ...first, hostLoad: { highCpu: false, headless: true } });
  assert.deepEqual(result.timingCautions, ['headless-replay']);
  assert.match(formatReproReport(1, 1, ep, result), /Motion rate from picture holds · recorded unknown · replay 50 fps/);
  for (const [name, value] of Object.entries(observed)) {
    assert.deepEqual(first.replay[name], value);
    assert.equal(first.original[name], undefined);
  }
  fail = true;
  assert.equal((await run()).status, 'error');
  assert.deepEqual(calls.slice(5).map(([op]) => op), ['reset', 'begin', 'detach', 'snapshot', 'close']);
  const empty = await replay(ep);
  assert.equal(empty.replay.fps, null);
  assert.match(formatReproReport(1, 1, ep, empty), /Replay:.*unknown fps/);
});

test('zero-skip replay reports visual observations separately from unmeasured or trimmed evidence', async () => {
  let t = 0, n = 0;
  const runner = createReproRunner({
    now: () => t, requestAnimationFrame: cb => cb(t += 16),
    setTimeout: (cb, ms) => { t += ms; cb(); },
    getFidelity: () => (n++ % 2 === 0
      ? { generation: n, readbacks: 18, droppedComparisons: 9, copyChecks: 8, unalignedChecks: 3 }
      : { generation: n === 2 ? 1 : 4, readbacks: 24, droppedComparisons: 11, blankProbes: 1,
        copyChecks: 25, unalignedChecks: 5, pops: 3, events: [{ kind: 'flicker-pop' }, { kind: 'flicker-pop' }], anomalyCount: 0, anomalies: [] }),
  });
  const record = { ...ep, skips: 0, pops: 42, popEvents: [{ kind: 'scrolls-copies' }],
    nearMissPops: [{ kind: 'ignored' }], fidelity: { blankProbes: 0 } };
  const go = () => runner.run(record, { mount: false, settleAfterMs: 0 });
  const first = await go();
  assert.deepEqual(first.original.visual, { pops: 42, popKinds: ['scrolls-copies'], blankProbes: 0 });
  assert.deepEqual(first.replay.visual, { pops: 3, popKinds: ['flicker-pop'], anomalyCount: 0, blankProbes: 1,
    popReadbacks: 6, droppedComparisons: 2, copyChecks: 17, unalignedChecks: 2 });
  assert.equal((await go()).replay.visual.resetDuringRun, true);
  const text = formatReproReport(1, 1, record, first);
  assert.match(text, /Recorded visual checks .*42 pops.*scrolls-copies/);
  assert.ok(text.includes('17 copy comparisons (2 unaligned)'));
  assert.match(text, /Replay visual checks .*3 pops.*2 comparisons dropped.*flicker-pop/);
  assert.doesNotMatch(text, /ignored/);
  const older = formatReproReport(1, 1, record, { status: 'done', replay: { skips: 0 } });
  assert.match(older, /Replay visual checks · unavailable/);
});

test('a recorded entry verifies the loaded view and observes motion after the last input', async () => {
  const view = { sig: 'oooo', print: 'scrolls', chart: 'disc' };
  for (const [op, to] of [['print', view.print], ['chart', view.chart], ['orbifold', view.sig]]) {
    let now = 0;
    const runner = createReproRunner({
      now: () => now, requestAnimationFrame: cb => cb(now += 16),
      setTimeout: (cb, ms) => { now += ms; cb(); }, getView: () => view,
      getFidelity: () => ({ pops: now >= 2000 ? 1 : 0 }),
    });
    const entry = { op, to, t: 0, dt: 0 };
    const run = (step, maxDurationMs) => runner.run({ ...ep, durationMs: 2001, trace: [step,
      { op: 'idle', t: 501, dt: 86 }] }, { mount: false, settleAfterMs: 600, maxDurationMs });
    const full = await run(entry);
    assert.equal(full.replayedDurationMs, 2001);
    assert.equal(full.parity, 'full');
    assert.equal(full.replay.visual.pops, 1);
    now = 0;
    const capped = await run(entry, 1500);
    assert.equal(capped.replayedDurationMs, 1500);
    assert.equal(capped.parity, 'partial');
    assert.equal(capped.replay.visual.pops, 0, 'settling after the run cannot add visual observations');
    assert.equal((await run({ ...entry, t: 1 })).parity, 'full');
    for (const invalid of [{ to: 'other' }, { chart: 'other' }, { t: 300 }]) {
      assert.equal((await run({ ...entry, ...invalid })).status, 'unsupported');
    }
  }
});

test('marks replay sets each state explicitly and reports refused or malformed controls', async () => {
  let t = 0, enabled = false;
  const seen = [];
  const opts = { now: () => t, requestAnimationFrame: cb => cb(t += 16),
    setTimeout: (cb, ms) => { t += ms; cb(); }, marksOn: () => enabled,
    setMarks: on => { enabled = on; seen.push(on); } };
  const run = (deps, values) => createReproRunner(deps).run({ ...ep, skips: 0,
    trace: values.map((to, i) => ({ op: 'marks', t: 10 * i, dt: 0, to })) },
    { mount: false, settleAfterMs: 0 });
  const result = await run(opts, ['off', 'on', 'off']);
  assert.deepEqual(result.executedActions, ['marks', 'marks', 'marks']);
  assert.deepEqual(seen, [false, true, false]);
  for (const change of [{ setMarks: undefined }, { marksOn: undefined }, { setMarks() {} }]) {
    assert.equal((await run({ ...opts, ...change }, ['on'])).missingOp, 'marks');
  }
  assert.equal((await run(opts, ['toggle'])).missingOp, 'marks');
  assert.equal(seen.length, 3);
});

test('replay compares estimated ghosting across all samples without requiring generator marks', async () => {
  let t = 0;
  const runner = createReproRunner({
    now: () => t, requestAnimationFrame: cb => cb(t += 16),
    setTimeout: (cb, ms) => { t += ms; cb(); },
    getFidelity: () => ({ generation: 3, ghost: t === 32 ? { generation: 7, samples: 0 } : {
      generation: 7, samples: 6, ghostFrames: t > 200 ? 2 : 0, maxScore: 0.128, stepPx: 32.5,
      movingFrames: 4, shutterCoveredFrames: 3,
    } }),
  });
  const original = { ghostSamples: 228, ghostFrames: 8, ghostMax: 0.498, ghostStepPx: 457,
    ghostMovingFrames: 228, ghostShutterFrames: 227, shutterCoveredPct: 100, ghostLostDetail: true };
  const record = { ...ep, frames: 228, print: 'jets', fidelity: original };
  const result = await runner.run(record, { mount: false });
  assert.deepEqual(result.original.visual, { ...original, shutterCoveredPct: 99.56 });
  assert.deepEqual(result.replay.visual, { ghostSamples: 6, ghostFrames: 0, ghostMax: 0.128, ghostStepPx: 32.5,
    ghostMovingFrames: 4, ghostShutterFrames: 3, shutterCoveredPct: 75 });
  const text = formatReproReport(1, 1, record, result);
  assert.match(text, /Recorded estimated ghosting · 8 of 228 samples at risk \(partial\).*peak score 0.498.*largest step 457 CSS px.*227\/228/);
  assert.match(text, /Replay estimated ghosting · 0 of 6 samples at risk.*3\/4/);
  assert.doesNotMatch(text, /generator marks/);
});

test('older replay bundles can recover the recorded ghost window without inventing motion coverage', () => {
  const old = { status: 'done', original: { visual: { pops: 2 } }, replay: { skips: 0 } };
  const measured = { ghostSamples: 5, ghostFrames: 0, ghostMax: 0, ghostStepPx: 14, shutterCoveredPct: 100 };
  assert.deepEqual(recordingResult(measured, old).original.visual, { pops: 2, ...measured });
  const text = formatReproReport(1, 1, measured, old);
  assert.match(text, /Recorded estimated ghosting · 0 of 5 samples at risk.*reported shutter coverage 100% \(count unknown\)/);
  assert.match(text, /Replay estimated ghosting · unavailable/);
  const none = { ...measured, ghostSamples: 0 };
  assert.deepEqual(visualReadings(none), { visual: { ghostSamples: 0 } });
  assert.match(formatReproReport(1, 1, none, old), /0 samples · risk unavailable/);
  for (const extra of [{ ghostMovingFrames: 0, ghostShutterFrames: 0 }, { ghostStepPx: 2 }, { ghostStepPx: null }]) {
    assert.equal(visualReadings({ ...measured, ...extra }).visual.shutterCoveredPct, undefined);
  }
  assert.equal(visualReadings({ ...measured, shutterCoveredPct: 0 }).visual.shutterCoveredPct, 0);
});

test('ghost totals require a complete valid window and an uninterrupted replay baseline', () => {
  const counts = { ghostSamples: 10, ghostFrames: 2 };
  for (const change of [{ ghostFrames: -1 }, { ghostFrames: 11 }, { ghostSamples: 3.5 }, { ghostFrames: '0' },
    { ghostSamples: undefined }, { ghostFrames: undefined }, { ghostSamples: 0 }]) {
    assert.deepEqual(visualReadings({ ...counts, ...change }), {});
  }
  assert.deepEqual(visualReadings({ ...counts, ghostLostDetail: 'false', ghostMax: Infinity, ghostStepPx: -2,
    ghostMovingFrames: 7, ghostShutterFrames: 10, shutterCoveredPct: 90 }), { visual: counts });
  const start = { generation: 1, ghost: { generation: 5, samples: 0 } };
  const end = { generation: 1, ghost: { generation: 5, samples: 10, ghostFrames: 2,
    movingFrames: 0, shutterCoveredFrames: 0, shutterCoveredPct: 100 } };
  assert.deepEqual(visualReadings(end), {}, 'a running meter alone supplies no window');
  assert.equal(visualReadings(end, start).visual.shutterCoveredPct, undefined);
  assert.deepEqual(visualReadings(end, { ghost: start.ghost }), {}, 'missing meter generation');
  for (const change of [{ samples: 1 }, { serial: 2 }, { ghostFrames: 1 }, { movingFrames: 1 }, { generation: null }]) {
    assert.deepEqual(visualReadings(end, { ...start, ghost: { ...start.ghost, ...change } }), {});
  }
  const reset = visualReadings({ ...end, ghost: { ...end.ghost, generation: 6 } }, start);
  assert.deepEqual(reset.visual, { ghostResetDuringRun: true });
  assert.match(formatReproReport(1, 1, counts, { replay: reset }), /Replay estimated ghosting · unavailable after meter reset/);
  assert.deepEqual(visualReadings({ ...end, generation: 2 }, start), { visual: { resetDuringRun: true } });
});

test('a marks toggle before flush keeps the original and replay draw windows separate', () => {
  const marks = { samples: 12, drawn: 8, empty: 2, sharp: 6, exposed: 1, ghostFrames: 4 };
  const record = { ui: { marksOn: false }, fidelity: { ghostFrames: 6, ghostSamples: 15, ghostLostDetail: true,
    generatorMarks: { ...marks, extra: 'discard' } } };
  const start = { generation: 1, ghost: { generation: 2, samples: 0 } };
  const live = { ...marks, sharp: 0, exposed: 8, ghostFrames: 0 };
  const end = { generation: 1, ghost: { generation: 2, samples: 13, ghostFrames: 0, generatorMarks: live } };
  const original = visualReadings(record), replay = visualReadings(end, start);
  assert.deepEqual(original.visual.generatorMarks, marks);
  assert.deepEqual(replay.visual.generatorMarks, live);
  assert.equal(visualReadings(end).visual, undefined, 'a legacy running total is not an episode');
  assert.equal(visualReadings(end, end).visual, undefined, 'unreset replay');
  assert.equal(visualReadings({ ...end, generation: 2 }, start).visual.generatorMarks, undefined);
  const text = formatReproReport(1, 1, record, { status: 'done', original, replay });
  assert.match(text, /Recorded generator marks · 12 samples \(partial\).*2 empty · 2 unverified.*6 sharp over blur.*4 at risk/);
  assert.match(text, /Replay generator marks .*0 sharp over blur · 8 exposed · 0 at risk/);
});

test('CPU pressure is a caution about timing, independent of action parity and visual observations', async () => {
  const clean = { status: 'done', parity: 'full', replay: { visual: { pops: 8 } } };
  const pressure = { diagnostics: { loadContext: { v: 1, cpuStatus: 'observed', cpuPeak: 'serious' } } };
  const busy = { ...clean, hostLoad: { highCpu: true } };
  assert.equal(recordingResult({}, clean).timingCautions, undefined);
  assert.deepEqual(recordingResult(pressure, clean).timingCautions, ['recorded-cpu-pressure']);
  assert.deepEqual(recordingResult({}, busy).timingCautions, ['replay-host-busy']);
  const both = recordingResult(pressure, busy);
  assert.deepEqual(both.timingCautions, ['recorded-cpu-pressure', 'replay-host-busy']);
  assert.equal(both.replay.visual.pops, 8);
  assert.equal(both.parity, 'full');
  assert.match(formatReproReport(1, 1, pressure, clean), /Timing uncertain.*recorded-cpu-pressure/);
});

test('finishing all remaining actions cannot make a trimmed recording complete', async () => {
  const original = await replay(ep);
  assert.equal(original.parity, 'full');
  assert.equal(recordingResult(ep, original), original);
  const metadataOnly = { v: 1, reason: 'outbox', originalBytes: 410000, traceDropped: 0, swipesDropped: 0,
    anomaliesDropped: 0, popsDropped: 0, skipsDropped: 0 };
  for (const recording of [{ ...ep, diagnostics: { transportTrim: trim } }, { ...ep, transportTrim: metadataOnly }]) {
    const result = await replay(recording);
    assert.equal(result.status, 'done');
    assert.deepEqual(result.executedActions, original.executedActions);
    assert.equal(result.parity, 'partial');
    assert.equal(result.partial, true);
    assert.match(result.partialReason, /recording trimmed/);
    assert.equal(recordingResult(recording, result).partialReason, result.partialReason);
  }
});

test('transport trimming preserves caps and unsupported inputs', async () => {
  const recording = { ...ep, diagnostics: { transportTrim: trim } };
  const capped = await replay(recording, { maxDurationMs: 25 });
  assert.match(capped.partialReason, /capped at 25 ms.*recording trimmed/);
  const unsupported = await replay({ ...recording, trace: [{ op: 'unknown-input' }] });
  assert.equal(unsupported.parity, 'unsupported');
  assert.equal(unsupported.missingOp, 'unknown-input');
  const report = formatReproReport(1, 1, recording, unsupported);
  assert.match(report, /UNSUPPORTED/);
  assert.match(report, /PARTIAL REPLAY/);
});

test('CLI text, JSON and saved fixtures retain only validated recording omissions even on old bundles', () => {
  const old = { status: 'done', parity: 'full', partial: false };
  for (const reason of ['request', 'outbox']) {
    const transportTrim = { ...trim, reason, extra: 'discard-me' };
    for (const raw of [{ ...ep, diagnostics: { transportTrim } }, { ...ep, transportTrim }]) {
      const fixture = sanitizeEpisodeFixture(raw);
      const json = JSON.stringify(recordingResult(fixture, old));
      const result = JSON.parse(json);
      assert.equal(result.parity, 'partial');
      assert.equal(result.partial, true);
      assert.deepEqual(result.transportTrim, { ...trim, reason });
      const report = formatReproReport(1, 1, raw, old);
      assert.match(report, /done\/partial/);
      assert.match(report, /79000 bytes.*trace 1, swipes 2, anomalies 3, pops 4, skips 5/);
      assert.ok(report.includes('recording trimmed (' + reason + ')'));
      assert.match(report, /does NOT clear device report/);
      assert.doesNotMatch(JSON.stringify(fixture) + report + json, /discard-me/);
    }
  }
  for (const change of [{ reason: 'discard-me' }, { traceDropped: 'discard-me' }, { skipsDropped: -1 }, { v: 2 }]) {
    const malformed = { ...ep, diagnostics: { transportTrim: { ...trim, ...change } } };
    assert.equal(recordingResult(malformed, old), old);
    assert.doesNotMatch(JSON.stringify(sanitizeEpisodeFixture(malformed)), /discard-me/);
  }
});

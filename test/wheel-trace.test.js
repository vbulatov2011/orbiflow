import test from 'node:test';
import assert from 'node:assert/strict';
import { createSkipLogger } from '../src/skip-log.js';
import { createReproRunner } from '../src/repro.js';
import { pick } from '../tools/lib/devices.mjs';

const rect = { left: 0, top: 0, ...pick('laptop')[0].viewport };

function capture(input) {
  let clock = 1000, skips = 0, reads = 0;
  const logger = createSkipLogger({
    attachLifecycle: false, storage: null, now: () => clock, perfNow: () => clock,
    getSync: () => ({ skips, frames: 300, clockHz: 60, events: [] }),
    getView: () => ({ sig: '*732', kind: 'H', print: 'jets', chart: 'disc', zoom: 1.07 }),
  });
  const pane = () => ({
    getBoundingClientRect() { reads++; return rect; },
    addEventListener(type, fn) { if (type === 'wheel') this.fire = fn; },
    removeEventListener() {},
  });
  const patternEl = pane(), surfaceEl = pane();
  logger.attachGestureCapture({ patternEl, surfaceEl });
  logger.onViewChange('init');
  try {
    for (const [ms, deltaX, deltaY, deltaMode = 0, ctrlKey = false, target = 'pattern', timeStamp] of input) {
      clock = 1000 + ms;
      (target === 'surface' ? surfaceEl : patternEl).fire({
        deltaX, deltaY, deltaMode, ctrlKey, timeStamp, clientX: rect.width / 4, clientY: rect.height / 2,
      });
    }
    skips++;
    return { ...logger.flush('marker'), reads };
  } finally { logger.close(); }
}

async function replay(trace, opts = {}) {
  let t = 0;
  const sent = [];
  const pane = target => ({
    getBoundingClientRect: () => rect,
    dispatchEvent(e) { sent.push([t, e.deltaX, e.deltaY, e.deltaMode, e.ctrlKey, target, e.clientX, e.clientY]); },
  });
  const runner = createReproRunner({
    now: () => t, requestAnimationFrame: fn => fn(t),
    setTimeout(fn, ms) { t += ms; fn(); }, clearTimeout() {},
    getPatternEl: () => pane('pattern'), getSurfaceEl: () => pane('surface'),
  });
  const result = await runner.run({ trace }, { mount: false, settleAfterMs: 0, ...opts });
  assert.equal(result.status, 'done', result.error);
  return { ...result, sent };
}

test('15612: preserve the two browser event times behind the longest dispatch gap even when the wheel path is merged', () => {
  for (const target of ['pattern', 'surface']) for (const ctrl of [false, true]) {
    const events = Array.from({ length: 298 }, (_, i) => {
      const t = 16 * i + (i >= 150 ? 44 : 0);
      const wait = i === 150 ? 45 : i === 10 ? 8 : 1;
      return [t, 0, -2, 0, ctrl, target, 1000 + t - wait];
    });
    const [step] = capture(events).trace;
    assert.equal(step.wheelTruncated, true);
    assert.equal(step.events, 298);
    assert.equal(step.maxGapMs, 60);
    assert.equal(step.gapAtMs, 2444);
    assert.equal(step.gapEventMs, 16);
    assert.equal(step.gapDispatchMs, 45);
    assert.equal(step.lastStamp, undefined);
  }
});

test('a long interval in the event timestamps differs from a long wait, and clocks must agree', () => {
  const events = last => capture([999, 1006, last].map((stamp, i) =>
    [[0, 12, 72][i], 0, 3, 0, false, 'pattern', stamp])).trace[0];
  const onTime = events(1072);
  assert.equal(onTime.gapEventMs, 66);
  assert.equal(onTime.gapDispatchMs, 0);
  for (const stamp of [0, null, undefined, 1073, 990, 1797287740000, NaN]) {
    const step = events(stamp);
    assert.equal(step.maxGapMs, 60);
    assert.equal(step.gapAtMs, 72);
    assert.equal(step.gapEventMs, undefined);
    assert.equal(step.gapDispatchMs, undefined);
  }
});

test('closed wheel paths retain opposing deltas, same-tick dispatches and pauses in both panes', async () => {
  const path = [[0, 0, -3.5], [4, 18.25, 0], [4, -18.25, 0], [61, 0, 3.5]];
  for (const target of ['pattern', 'surface']) for (const ctrl of [false, true]) for (const mode of [0, 1, 2]) {
    const ep = capture(path.map(([ms, x, y]) => [ms + 7, x, y, mode, ctrl, target]));
    assert.equal(ep.reads, 1);
    assert.equal(ep.trace.length, 1);
    const [step] = ep.trace;
    assert.equal(step.op, ctrl ? 'zoom' : 'wheel');
    assert.deepEqual([step.dx, step.dy, step.dt, step.events, step.maxGapMs], [0, 0, 61, 4, 57]);
    assert.deepEqual(step.wheelPath, path);
    assert.ok(ep.swipes[0].pathLen > 0);
    assert.equal(ep.swipes[0].straightness, 0);
    assert.equal(ep.swipes[0].vPeakPx, 713.1); // 43.5 units over 61 ms, despite zero net motion
    const out = await replay(ep.trace);
    assert.equal(out.parity, 'full');
    assert.deepEqual(out.sent, path.map(([ms, x, y]) => [ms + step.t, x, y, mode, ctrl, target, rect.width / 4, rect.height / 2]));
  }
});

test('batches split on units, gesture, pane or rest and omit runs of zeros and invalid events', () => {
  const { trace } = capture([
    [0, 0, 0], [2, Infinity, 5], [4, 0, 0], [305, 0.25, 0], [310, 0, 1, 1],
    [315, 0, 2, 1, true], [320, 0, 3, 1, true, 'surface'], [600, 0, 4, 1, true, 'surface'],
  ]);
  assert.deepEqual(trace.map(s => [s.op, s.dx, s.dy]), [
    ['wheel', 0.25, 0], ['wheel', 0, 1], ['zoom', 0, 2], ['zoom', 0, 3], ['zoom', 0, 4],
  ]);
  assert.ok(trace.every(s => s.events === 1 && !s.wheelPath && !s.wheelTruncated));
});

test('the three bursts of 18659 fit a single episode with no combined dispatches', async () => {
  for (const [target, zoom] of [['pattern', false], ['surface', true]]) {
    const input = [134, 27, 22].flatMap((n, k) => Array.from({ length: n }, (_, i) =>
      [3000 * k + Math.round(i * 1000 / 60), k ? -1 : 1, i % 2 ? -2 : 4, 0, zoom, target]));
    const { trace } = capture(input);
    assert.deepEqual(trace.map(s => s.wheelPath.length), [134, 27, 22]);
    const result = await replay(trace);
    assert.equal(result.parity, 'full');
    assert.deepEqual(result.sent.map(s => s.slice(0, 6)), input);
  }
});

test('coalescing holds both ends, direction changes and totals while reporting partial replay', async () => {
  const input = Array.from({ length: 500 }, (_, i) => [i * 3, i < 250 ? 4.25 : -4.25, 0.125]);
  const { trace } = capture(input);
  const [step] = trace;
  assert.equal(step.wheelPath.length, 224);
  assert.equal(step.wheelTruncated, true);
  assert.equal(step.events, input.length);
  assert.deepEqual([step.dx, step.dy], [0, 62.5]);
  assert.deepEqual(step.wheelPath[0], [0, 4.25, 0.13]);
  assert.deepEqual(step.wheelPath.at(-1), [1497, -4.25, 0.12]);
  const out = await replay(trace);
  assert.equal(out.parity, 'partial');
  assert.match(out.partialReason, /coalesced/);
  assert.deepEqual(out.sent.map(([ms, x, y]) => [ms - step.t, x, y]), step.wheelPath);
  assert.equal(out.sent.reduce((s, row) => s + Math.abs(row[1]), 0), 500 * 4.25);
  assert.ok(Math.abs(out.sent.reduce((s, row) => s + row[2], 0) - 62.5) < 1e-6);
});

test('episode budget leaves 48 short paths intact and limits a full trace of longer gestures', () => {
  for (const n of [2, 64]) {
    const input = Array.from({ length: 48 * n }, (_, i) => [Math.floor(i / n) * 600 + (i % n) * 4, 1, -1]);
    const { trace } = capture(input);
    assert.equal(trace.length, 48);
    assert.ok(trace.reduce((count, step) => count + step.wheelPath.length, 0) <= 224);
    for (const { wheelPath, wheelTruncated } of trace) {
      assert.equal(!!wheelTruncated, n > 2);
      assert.deepEqual(wheelPath[0], [0, 1, -1]);
      assert.deepEqual(wheelPath.at(-1), [(n - 1) * 4, 1, -1]);
      assert.equal(wheelPath.reduce((sum, row) => sum + row[1], 0), n);
    }
  }
});

test('legacy pan and zoom totals replay as partial in either pane, single ticks and scripted controls stay exact', async () => {
  for (const op of ['wheel', 'zoom']) for (const target of ['pattern', 'surface']) {
    const step = { op, target, t: 0, dt: 12, dx: 6, dy: 0 };
    const out = await replay([{ ...step, events: 3 }]);
    assert.equal(out.parity, 'partial');
    assert.match(out.partialReason, /wheel path unavailable/);
    assert.deepEqual(out.sent.map(([t, x]) => [t, x]), [[4, 2], [8, 2], [12, 2]]);
    assert.equal((await replay([{ ...step, dt: 0, events: 1 }])).parity, 'full');
    assert.equal((await replay([step])).parity, 'full');
  }
});

test('malformed or dropped paths use legacy totals and report partial replay', async () => {
  const step = { op: 'wheel', t: 0, dt: 12, dx: 6, dy: 0, events: 3 };
  const legacy = await replay([step]);
  assert.deepEqual(legacy.sent.map(([t, x]) => [t, x]), [[4, 2], [8, 2], [12, 2]]);
  for (const invalid of [
    { wheelTruncated: true }, { wheelPath: [] }, { wheelPath: [[0, 1, 0], [12, 5, 0]] },
    { wheelPath: [[0, 1, 0], [13, 2, 0], [12, 3, 0]] },
    { wheelPath: [[0, 1, 0], [2, '2', 0], [12, 3, 0]] },
    { wheelPath: [[0, 1, 0], [2, NaN, 0], [12, 3, 0]] },
    { wheelPath: [[0, 1, 0], [2, 2, 0], [12, -3, 0]] },
  ]) {
    const out = await replay([{ ...step, ...invalid }]);
    assert.equal(out.parity, 'partial');
    assert.deepEqual(out.sent, legacy.sent);
  }
  const capped = await replay([{ ...step, wheelPath: [[0, 1, 0], [2, 2, 0], [12, 3, 0]] }], { maxDurationMs: 5 });
  assert.equal(capped.parity, 'partial');
  assert.deepEqual(capped.sent.map(([t, x]) => [t, x]), [[0, 1], [2, 2]]);
  assert.equal(capped.replayedDurationMs, 5);
});

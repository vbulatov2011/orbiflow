import assert from 'node:assert/strict';
import test from 'node:test';
import { createPageMeter } from '../src/page-meter.js';
import { loop } from '../src/loop.js';
import { formatSkipEventsBatch } from '../src/skip-log-format.js';
import { createGpuFrameMonitor } from '../src/gpu-monitor.js';

// A query and a fence have independent lifetimes on each painter. The
// monitor's own cooldown can hide duplicates, so count what reaches it.
function pageMeter() {
  return createPageMeter({
    rootEl: { classList: { toggle() {}, add() {} } },
    getPrint: () => ({ kind: 'jets' }), getMotionPacer: () => null,
    getFrameDrawCount: () => 0, getSkipLog: () => null,
  });
}

function readings(t) {
  const meter = pageMeter(), timers = [], queues = [];
  t.mock.method(meter.syncMon, 'noteGpuOverrun', (now, ms) => { timers.push(ms); return false; });
  t.mock.method(meter.syncMon, 'noteGpuQueue', (now, n, ms) => { queues.push(ms); return false; });
  const send = (source, fields = {}) => meter.noteGpuMetrics({
    source, gpuMs: 28, gpuInFlight: 2, gpuQueueMs: 35, gpuGeneration: 1, gpuSampleSeq: 3,
    gpuFenceGen: 1, gpuFenceSeq: 5, ...fields,
  }, 1000);
  return { timers, queues, send };
}

test('a GPU wait adds one skip across a round trip and a fresh wait still counts', t => {
  t.mock.method(loop, 'later', () => {});
  t.mock.method(globalThis, 'setTimeout', () => 0);
  const m = pageMeter(), sync = m.syncMon;
  let now = 1000;
  function draw(n) {
    for (let i = 0; i < n; i++) {
      now += 1000 / 60;
      sync.clock(now);
      sync.handed(now, 0.4);
      sync.frame('pattern', now, 60, 1);
    }
  }
  const wait = { source: 'gl3', gpuInFlight: 2, gpuQueueMs: 43, gpuFenceGen: 1, gpuFenceSeq: 22 };
  draw(60);
  assert.equal(sync.skips(), 0);
  m.noteGpuMetrics(wait, now);
  assert.equal(sync.skips(), 1);
  draw(5);
  m.noteGpuMetrics({ source: 'chain-gl', gpuSampleSeq: 1, gpuMs: 4 }, now);
  draw(5);
  m.noteGpuMetrics(wait, now);
  assert.equal(sync.skips(), 1, 'the old wait is still the last one known');
  draw(5);
  m.noteGpuMetrics({ ...wait, gpuFenceSeq: 23, gpuQueueMs: 45 }, now);
  assert.equal(sync.skips(), 2);
  assert.deepEqual(sync.stats().events.map(e => e.gpuQueueMs), [43, 45]);
});

test('one pending wait across ten more submissions is one estimate, even beyond the merge window', t => {
  t.mock.method(loop, 'later', () => {});
  t.mock.method(globalThis, 'setTimeout', () => 0);
  for (const hz of [60, 120]) {
    let now = 1000, issued = 0, retired = 0;
    const gl = {
      SYNC_GPU_COMMANDS_COMPLETE: 1, WAIT_FAILED: 2, ALREADY_SIGNALED: 3, TIMEOUT_EXPIRED: 4,
      fenceSync: () => ++issued, deleteSync() {},
      clientWaitSync: id => id <= retired ? gl.ALREADY_SIGNALED : gl.TIMEOUT_EXPIRED,
    };
    const gpu = createGpuFrameMonitor(gl, { now: () => now, installGlHooks: false });
    const m = pageMeter(), sync = m.syncMon;
    function tick(clear = false, gap = 1) {
      now += gap * 1000 / 60;
      sync.clock(now);
      sync.handed(now, 0.4);
      sync.frame('pattern', now, hz, hz / 60);
      if (clear) retired = issued;
      gpu.beginFrame(true);
      m.noteGpuMetrics(gpu.endFrame(true), now);
    }
    for (let i = 0; i < 60; i++) tick(true);
    tick();
    assert.equal(sync.skips(), 0, 'the first poll is within budget');
    for (let i = 1; i < 10; i++) tick();
    assert.equal(sync.skips(), 1);
    const first = sync.stats();
    assert.deepEqual(first.events.map(e => [e.n, e.lost]), [[1, 1]]);
    assert.equal(first.lostRefreshes, hz / 60);
    assert.ok(gpu.getMetrics().gpuQueueMsMax >= 166, 'peak age survives');
    for (let i = 0; i < 8; i++) tick(true);
    tick(); tick();
    assert.equal(sync.skips(), 2, 'the next independent wait counts');
    for (let i = 0; i < 8; i++) tick(true);
    tick(false, 5);
    assert.ok(sync.skips() >= 6, 'a measured four-picture hold still counts in full');
    const held = sync.skips();
    for (let i = 0; i < 8; i++) tick();
    assert.equal(sync.skips(), held, 'the same wait cannot charge the measured hold again');
    gpu.dispose();
  }
});

test('oldest fence numbers are local to the painter and generation', t => {
  t.mock.method(loop, 'later', () => {});
  t.mock.method(globalThis, 'setTimeout', () => 0);
  const m = pageMeter(), sync = m.syncMon;
  let now = 1000;
  function sample(source, gpuFenceGen, gpuFenceSeq) {
    for (let j = 0; j < 12; j++) {
      now += 1000 / 60;
      sync.clock(now); sync.handed(now, 0.4); sync.frame('pattern', now);
    }
    m.noteGpuMetrics({ source, gpuFenceGen, gpuFenceSeq, gpuOldestFenceSeq: 1, gpuInFlight: 2, gpuQueueMs: 43 }, now);
  }
  sample('chain-gl', 1, 2);
  sample('gl3', 1, 2);
  sample('chain-gl', 1, 3);
  assert.equal(sync.skips(), 2);
  sample('chain-gl', 2, 2);
  assert.equal(sync.skips(), 3);
});

test('returning to a painter cannot charge the same timer or fence again', t => {
  const { timers, queues, send } = readings(t);
  send('chain-gl');
  send('gl3', { timerSupported: false, gpuMs: null, gpuSampleSeq: undefined, gpuQueueMs: 6 });
  send('chain-gl');
  send('chain-gl', { gpuSampleSeq: 4, gpuMs: 30 });
  send('chain-gl', { gpuSampleSeq: 4, gpuFenceSeq: 6, gpuQueueMs: 38 });
  assert.deepEqual(timers, [28, 30]);
  assert.deepEqual(queues, [35, 6, 38]);
});

test('each generation can reuse a sequence number without resetting its neighbour', t => {
  const { timers, queues, send } = readings(t);
  send('fluid-gl');
  send('fluid-gl', { gpuGeneration: 2, gpuMs: 32 });
  send('fluid-gl', { gpuGeneration: 2, gpuFenceGen: 2, gpuQueueMs: 40 });
  assert.deepEqual(timers, [28, 32]);
  assert.deepEqual(queues, [35, 40]);
});

test('a fallback cannot reset a cursor, a newly created painter can', t => {
  const { timers, queues, send } = readings(t);
  send('chain-gl', { gpuFrameSeq: 120 });
  send('chain-gl', { gpuGeneration: undefined, gpuFenceGen: undefined, gpuSampleSeq: undefined, gpuFenceSeq: undefined });
  send('chain-gl', { gpuFrameSeq: 121 });
  send('chain-gl', { gpuFrameSeq: 5, gpuMs: 4, gpuQueueMs: 5 });
  assert.deepEqual(timers, [28, 4]);
  assert.deepEqual(queues, [35, 5]);
});

test('foreign and unavailable timer results leave valid queue readings intact', t => {
  const { timers, queues, send } = readings(t);
  send('chain-gl', { gpuSampleSource: 'fluid-gl' });
  send('chain-gl', { gpuSampleSeq: 4, timerSupported: false });
  send('chain-gl', { gpuSampleSeq: 5, gpuSampleSource: 'chain-gl', gpuMs: 3 });
  assert.deepEqual(timers, [3]);
  assert.deepEqual(queues, [35]);
});

test('a stale sample cannot rewind a generation, but a legacy monitor can restart', t => {
  const { timers, queues, send } = readings(t);
  send('chain-gl');
  send('chain-gl', { gpuSampleSeq: 1, gpuFenceSeq: 2 });
  send('chain-gl');
  const legacy = { gpuGeneration: undefined, gpuFenceGen: undefined };
  send('legacy', legacy);
  send('legacy', { ...legacy, gpuSampleSeq: 1, gpuFenceSeq: 2, gpuMs: 2, gpuQueueMs: 3 });
  assert.deepEqual(timers, [28, 28, 2]);
  assert.deepEqual(queues, [35, 35, 3]);
});

function batch(events, contexts, fallbackGpu) {
  const skipContextMap = new Map(contexts.map((c, i) => ['id:' + (i + 1), c]));
  return formatSkipEventsBatch(events.map((ev, i) => ({ id: i + 1, at: 100 + 40 * i,
    kinds: ['gpu'], ...ev })), [], 'handover', 0, 0, () => {}, { skipContextMap, fallbackGpu });
}

test('the event timer wins, queue age is separate, a later sample cannot explain an old delay', () => {
  const { skipEvents: [timer, queue, frame, later], skipBreakdown } = batch([
    { gpuMs: 26.789, gpuQueueMs: 32.461 },
    { gpuQueueMs: 41.301 },
    {},
    { kinds: ['held'], shownMs: 21, jsMs: 2 },
  ], [{ gpuMs: 4 }, { gpuMs: null }, { gpuMs: 5 }], { gpuMs: 6 });
  assert.equal(timer.gpuMs, 26.79);
  assert.equal(timer.gpuMsSource, 'event');
  assert.equal(timer.gpuQueueMs, 32.46);
  assert.equal(queue.gpuQueueMs, 41.3);
  assert.equal(queue.gpuMs, undefined);
  assert.equal(queue.gpuMsSource, undefined);
  assert.equal(frame.gpuMs, 5);
  assert.equal(frame.gpuMsSource, 'frame');
  assert.equal(later.gpuMs, 6);
  assert.equal(later.gpuMsSource, 'snapshot');
  assert.equal(skipBreakdown.unknown, 1);
});

test('a resize, later work and episode totals cannot identify what stalled a frame', () => {
  const closing = { compilesInEpisode: 3, fboAllocsInEpisode: 2, fallbackTier: 2,
    fallbackPhase: { phase: 'play', stage: 'simulation', jsMs: 30, resChanged: true },
    fallbackGpu: { compiledThisFrame: true, fboAllocThisFrame: true, fboPasses: 18 } };
  const rows = [{}, { resChanged: true }, { fboAlloc: true }, { compiled: true }, { jsMs: 18 }];
  const { skipBreakdown: b, skipEvents: events } = formatSkipEventsBatch(
    rows.map((e, i) => ({ ...e, at: i * 100, kinds: ['held'], shownMs: 24 })),
    [], 'shown', 0, 0, () => {}, closing);
  assert.deepEqual([b.unknown, b.fboAlloc, b.shaderCompile, b.cpuJs], [2, 1, 1, 1]);
  for (const key of ['tier', 'phase', 'jsMs', 'stage', 'resChanged', 'compiled', 'fboAlloc', 'fboPasses'])
    assert.equal(events[0][key], undefined, key);
  assert.equal(events[1].resChanged, true);
  assert.equal(events[2].fboAlloc, true);
});

test('unsupported and unstarted GPU timers remain missing while measured zero survives', () => {
  for (const sample of [{ gpuMs: null }, { gpuMs: 0, gpuSampleSeq: 0 }, { gpuMs: 0, timerSupported: false },
    { gpuMs: 8, source: 'gl3', gpuSampleSource: 'chain-gl' }]) {
    const [ev] = batch([{ gpuQueueMs: 40 }], [], sample).skipEvents;
    assert.equal(ev.gpuMs, undefined);
    assert.equal(ev.gpuMsSource, undefined);
  }
  assert.equal(batch([{}], [], { gpuSampleSeq: 1, gpuMs: 0 }).skipEvents[0].gpuMs, 0);
});

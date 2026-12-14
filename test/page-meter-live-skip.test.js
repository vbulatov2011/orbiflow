// n-1214-125927. Read the canvas, not sync.get().mark.face, which reports the
// current account even when the last paint still shows an older count.
import test from 'node:test';
import assert from 'node:assert/strict';
import { loop } from '../src/loop.js';
import { createPageMeter } from '../src/page-meter.js';

function play(t, hz, stream) {
  const pace = { hz, div: hz / 60 }, pacer = { hz: () => hz, div: () => pace.div };
  let now = 1000, at = now, tick, handover, finish, keepGoing = true, notices = 0;
  const after = [], paints = [];
  t.mock.method(performance, 'now', () => now);
  t.mock.method(globalThis, 'setTimeout', () => 0); // no later fade can rescue the mark
  loop.configure({
    pacer, now: () => now,
    requestFrame(cb) { tick = cb; return 1; }, cancelFrame() {},
    onClock() {}, onHandover(cb) { handover = cb; },
    beforeFrame: () => ({ run: true, keepGoing, pace }),
    createFrameEndClock: ended => ({
      arm(n) { finish = () => ended(n, now); },
      after(fn) { after.push(fn); },
      close() {},
    }),
  });
  const ink = {
    setTransform() {}, beginPath() {}, arc() {}, stroke() {}, fill() {},
    measureText: s => ({ width: s.length * 6 }),
    clearRect() { paints.push(''); },
    fillText(s) { paints[paints.length - 1] += s; },
  };
  const meter = createPageMeter({
    host: 'localhost', fpsCanvas: { getContext: () => ink, get clientWidth() { assert.fail('layout read'); } },
    getMotionPacer: () => pacer, isDark: () => false, getTimes: () => null,
    getSkipLog: () => ({ onSkipsChanged() { notices++; } }),
  });
  meter.syncMon.setTargetHz(60);
  const unregister = loop.registerStage('meter', ({ t }) => meter.recordFrame(stream, t, pace));
  t.after(() => { unregister(); loop.close(); meter.fidelity.dispose(); });
  loop.request('play');
  function frame({ beats = 1, late = 0, last = false } = {}) {
    keepGoing = !last;
    if (late) {
      const due = at + 1000 / hz;
      now = due + late;
      handover(due, late);
    }
    at += beats * (1000 / 60);
    now = Math.max(now, at);
    tick(at);
    now += 1;
    finish();
    while (after.length) after.shift()();
  }
  function expectOneMore(opts) {
    meter.paintLatency(true); // routine refresh moments before the skip
    const n = meter.syncMon.skips(), sent = notices, before = paints.length;
    frame(opts);
    assert.equal(meter.syncMon.skips(), n + 1);
    assert.equal(notices, sent + 1);
    assert.equal(loop.isActive(), !opts.last);
    assert.match(paints.at(-1), new RegExp(' · ' + (n + 1) + ' skips? '));
    assert.equal(paints.length, before + 1, 'one update by the end of the measured frame');
  }
  return { meter, frame, expectOneMore, paints };
}

for (const hz of [60, 120]) {
  test(`${hz} Hz · a second, smaller gap updates the line even after a routine paint`, t => {
    const { frame, expectOneMore } = play(t, hz, 'pattern');
    for (let i = 0; i < 20; i++) frame();
    frame({ beats: 3 }); // a new worst always forces the mark, masking the stale count
    for (let i = 0; i < 20; i++) frame();
    expectOneMore({ beats: 2 });
  });

  test(`${hz} Hz · the first late handover after reset appears on the final frame`, t => {
    const { meter, frame, expectOneMore } = play(t, hz, 'surface');
    for (let i = 0; i < 20; i++) frame();
    meter.resetReproMetrics();
    for (let i = 0; i < 6; i++) frame();
    expectOneMore({ late: 7, last: true });
  });

  test(`${hz} Hz · repeated losses share refreshes, including the last count at rest`, t => {
    const { frame, meter, paints } = play(t, hz, 'pattern');
    for (let i = 0; i < 20; i++) frame();
    const before = paints.length;
    for (let i = 0; i < 21; i++) frame({ beats: 2 });
    assert.equal(meter.syncMon.skips(), 21);
    assert.ok(paints.length - before <= 6, 'no per-skip painting');
    frame({ beats: 2, last: true });
    assert.equal(meter.syncMon.skips(), 22);
    assert.match(paints.at(-1), / · 22 skips /);
  });
}

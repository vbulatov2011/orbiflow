import test from 'node:test';
import assert from 'node:assert/strict';
import { createPageMeter } from '../src/page-meter.js';
import { loop } from '../src/loop.js';

// Drive the actual Element Timing observer and the handover hook independently.
// A split frame has just one tag, even when each pane draws at a different time.
function frames(t, supportsTiming = true) {
  const tags = [], shown = [], handed = [];
  let now = 1000, observer, handover, end, visibility;
  for (const key of ['document', 'PerformanceObserver']) {
    const old = Object.getOwnPropertyDescriptor(globalThis, key);
    t.after(() => { if (old) Object.defineProperty(globalThis, key, old); else delete globalThis[key]; });
  }
  globalThis.document = {
    body: { appendChild() {} },
    createElement: () => ({
      style: {}, appendChild() {}, remove() {},
      setAttribute(k, v) { if (k === 'elementtiming') tags.push(v); },
    }),
    addEventListener(k, cb) { if (k === 'visibilitychange') visibility = cb; },
  };
  globalThis.PerformanceObserver = class {
    static supportedEntryTypes = supportsTiming ? ['element'] : [];
    constructor(cb) { observer = cb; }
    observe() {}
  };
  t.mock.method(performance, 'now', () => now);
  t.mock.method(globalThis, 'setTimeout', () => 0);
  t.mock.method(loop, 'configure', cfg => { handover = cfg.onHandoverEvent; end = cfg.onFrameEnd; });
  t.mock.method(loop, 'armFrameEnd', () => {});
  t.mock.method(loop, 'later', () => {});
  const log = {
    noteFrameShown: e => shown.push(e), noteFrameHanded: e => handed.push(e),
    onSyncReset() {}, onSkipsChanged() {},
  };
  const meter = createPageMeter({
    getPrint: () => null, getTimes: () => null, getSkipLog: () => log, getMotionPacer: () => null, looker: {},
  });
  t.after(() => meter.fidelity.dispose());
  const sync = meter.syncApi();
  sync.set({ probe: true });
  return {
    shown, handed, tags, sync, handover, end, syncMon: meter.syncMon, stats: meter.syncStats, hide: () => visibility(),
    draw(pane, beat, at = beat + 1) {
      now = at;
      meter.recordFrame(pane, beat, { hz: 60, div: 1 });
    },
    present(index, at) {
      observer({ getEntries: () => [{ identifier: tags[index], presentationTime: at }] });
    },
  };
}

for (const [a, b] of [['pattern', 'surface'], ['surface', 'pattern']]) {
  test(`presentation follows the frame tag across ${a} then ${b} in reverse delivery order`, t => {
    const f = frames(t);
    f.handover(1000, 1); // nothing drawn yet
    f.draw(a, 1000);
    f.draw(b, 0, 1003); // an invalid beat must not attach b to a's tag
    f.handover(1017, 1);
    f.draw(b, 1017);
    f.handover(1017, 8); // old beat reported after the new draw
    f.handover(1033, 2);
    f.handover(1050, 1); // no new draw
    f.present(1, 1040);
    f.present(0, 1024);
    f.present(0, 1024);
    assert.deepEqual(f.handed, [
      { pane: a, frameDrawnPerfT: 1001, handoffPerfT: 1018 },
      { pane: b, frameDrawnPerfT: 1018, handoffPerfT: 1035 },
    ]);
    assert.deepEqual(f.shown, [
      { pane: b, frameDrawnPerfT: 1018, shownPerfT: 1040 },
      { pane: a, frameDrawnPerfT: 1001, shownPerfT: 1024 },
    ]);
  });

  test(`one tag records both panes once, ${a} first`, t => {
    const f = frames(t);
    f.draw(a, 1000);
    f.draw(b, 1000, 1004);
    f.draw(b, 1000, 1005);
    assert.equal(f.tags.length, 1);
    f.present(0, 999); // impossible timestamp must not consume the real receipt
    f.present(0, 1020);
    f.handover(1017, 1);
    assert.equal(f.shown.length, 2);
    assert.equal(f.handed.length, 2);
    for (const [pane, frameDrawnPerfT] of [[a, 1001], [b, 1004]]) {
      assert.deepEqual(f.shown.find(e => e.pane === pane), { pane, frameDrawnPerfT, shownPerfT: 1020 });
      assert.deepEqual(f.handed.find(e => e.pane === pane), { pane, frameDrawnPerfT, handoffPerfT: 1018 });
    }
    assert.equal(f.sync.frames().length, 1);
  });
}

test('expired presentation tags never borrow a replacement pane or become pane-less', t => {
  const f = frames(t);
  f.draw('pattern', 1000);
  for (let i = 1; i <= 64; i++) f.draw('surface', 1000 + 16 * i);
  f.present(0, 2030);
  f.present(64, 2040);
  assert.deepEqual(f.shown, [{ pane: 'surface', frameDrawnPerfT: 2025, shownPerfT: 2040 }]);
  assert.equal(f.sync.frames()[0][3], 2030, 'frame timing still reaches the independent sync monitor');
});

test('reset, probe changes and visibility boundaries retire pending pane receipts', t => {
  const f = frames(t);
  for (const [i, boundary] of [f.sync.reset, () => f.sync.set({ probe: true }), f.hide].entries()) {
    const beat = 1000 + i * 16;
    f.draw('pattern', beat);
    boundary();
    f.handover(beat + 16, 1);
    f.present(i, beat + 20);
  }
  assert.deepEqual(f.handed, []);
  assert.deepEqual(f.shown, []);
  f.draw('surface', 1048);
  f.handover(1064, 1);
  f.present(3, 1068);
  assert.equal(f.shown.length, 1);
  assert.equal(f.handed.length, 1);
});

test('the clock distinguishes a disabled, diagnostic and counted browser probe at flush', t => {
  const f = frames(t);
  for (const [probe, trust, mode] of [[false, true, 'off'], [true, false, 'diagnostic'], [true, true, 'counted']]) {
    f.sync.set({ probe, trust });
    assert.equal(f.stats().stood.probe, mode);
    assert.equal(f.stats().shown, 0);
  }
});

test('requesting timing cannot substitute for a browser without Element Timing', t => {
  const f = frames(t, false);
  f.sync.set({ probe: true, trust: true });
  assert.equal(f.stats().stood.probe, 'unavailable');
  assert.equal(f.stats().shown, 0);
});

test('slow-frame note keeps the overlap for the drawn beat even if the next handover arrives first', t => {
  const f = frames(t);
  const notes = [];
  t.mock.method(f.syncMon, 'ended', (n, at, note) => { notes.push(note()); return false; });
  f.handover(1000, 15, 14, 3, 2);
  f.draw('pattern', 1000, 1015);
  f.handover(1008, 8, 7, 0, 1);
  f.end(1, 1017);
  f.handover(1033, 0.5, 0.1);
  f.draw('surface', 1033);
  f.end(2, 1035);
  assert.match(notes[0], /overlap with prior draw 3.0 ms, queue 2.0 ms/);
  assert.doesNotMatch(notes[1], /overlap/);
});

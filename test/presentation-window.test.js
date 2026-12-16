import test from 'node:test';
import assert from 'node:assert/strict';
import { dailyReport, visit } from './support/visual-report.js';
import { createSyncMonitor } from '../src/vsync.js';
import { createSkipLogger } from '../src/skip-log.js';
import { compactReportForStorage, summarizeSkipReports } from '../src/skip-log-format.js';

// n-1214-204726, episode 17894. Play at ×16, a 60 fps target and
// durations in steps of 1/120 s. Check both clocks and both sides of a
// change, including a burst in which the second half starts no new skip.
function run({ trust = true, ring = 32, targetHz = 60, ...rest } = {}) {
  const mon = createSyncMonitor({ trust, targetHz, ring, ...rest });
  const step = 1000 / 120;
  let t = 1000, p = 1053;
  function draw(steps = 2, hz = 60, report = true, tick = 2) {
    t += tick * step;
    p += steps * step;
    const s = mon.frame('pattern', t, hz, targetHz && hz === 120 ? 2 : 1);
    if (report) mon.presented(s, p);
    const timestamp = p; // A late callback carries the time of its own draw.
    return () => mon.presented(s, timestamp);
  }
  for (let i = 0; i < 10; i++) draw();
  mon.resetPresentation();
  return { mon, draw, time: () => t, shown: () => p };
}

for (const [before, after] of [[60, 60], [120, 120], [60, 120], [120, 60]]) {
  test('Pixel 10 Scrolls Play: preserve separate holds on ' + before + ' → ' + after + ' while counting one skip', () => {
    const { mon, draw, time } = run();
    const sent = [];
    const log = createSkipLogger({
      now: () => 100000 + time(), perfNow: time, flushDelayMs: 0, attachLifecycle: false,
      getSync: mon.stats, getPresentation: mon.getPresentation, resetPresentation: mon.resetPresentation,
      getView: () => ({ sig: '442', kind: 'E', print: 'scrolls', chart: 'plane', playing: true, url: '#k=442&print=scrolls&rate=16&dir=270&play=1' }),
      search: '?skiplog=https://collector.test/ingest', send: (_, body) => sent.push(JSON.parse(body)),
    });
    try {
      log.onViewChange('init');
      for (let i = 1; i <= 72; i++) draw(i === 10 || i === 58 ? 3 : i === 11 || i === 59 ? 1 : 2, i <= 36 ? before : after);
      const a = log.flush('manual'), window = a.stood.presentation;
      assert.equal(a.skips, 1);
      assert.equal(a.lostPictures, 1);
      assert.deepEqual(window, {
        pairs: 72, ms: 1200, held: 2, lost: 0, gaps: 0, pending: 0, missing: 0, maxHeldMs: 25,
        latency: { samples: 64, medianMs: 53 },
        spacing: { intervals: 1, within1s: 1, maxMs: 800 },
        samples: [167, 967].map(tRelMs => ({ tRelMs, kind: 'held', dtMs: 25, dueMs: 16.67 })),
      });
      assert.equal(a.shownLatencyMs, 53);
      assert.deepEqual(sent.at(-1).stood.presentation, window);
      assert.deepEqual(compactReportForStorage(a).stood.presentation, window);
      for (let i = 0; i < 20; i++) draw(2, after);
      const next = log.flush('manual').stood.presentation;
      assert.deepEqual([next.pairs, next.held, next.samples.length, next.maxHeldMs], [20, 0, 0, 0]);
    } finally { log.close(); }
  });
}

test('a visible monitor median cannot supply the next episode with missing browser times', () => {
  const mon = createSyncMonitor({ trust: true, targetHz: 60 });
  let t = 1000;
  const { logger, sent } = visit({}, {
    now: () => 100000 + t, perfNow: () => t,
    getSync: mon.stats, getPresentation: mon.getPresentation, resetPresentation: mon.resetPresentation,
  });
  const draw = delay => {
    const s = mon.frame('pattern', t += 1000 / 60, 60, 1);
    if (delay != null) mon.presented(s, t + delay);
  };
  try {
    for (let i = 0; i < 15; i++) draw(100);
    logger.flush('marker');
    assert.equal(sent[0].shownLatencyMs, 100);
    assert.deepEqual(sent[0].stood.presentation.latency, { samples: 11, medianMs: 100 });
    for (let i = 0; i < 60; i++) draw(null);
    logger.flush('marker');
    assert.equal(mon.stats().latencyMs, 100);
    assert.equal(sent[1].shownLatencyMs, 0);
    assert.equal(sent[1].stood.presentation.latency, undefined);
    mon.rest();
    for (let i = 0; i < 6; i++) draw(12.347);
    logger.flush('marker');
    assert.equal(sent[2].shownLatencyMs, 12.35);
    assert.deepEqual(sent[2].stood.presentation.latency, { samples: 2, medianMs: 12.35 });
    assert.equal(mon.stats().latencyMs, 100);
  } finally { logger.close(); }
});

test('discarding a few quiet frames after long idle also retires their presentation times', () => {
  const mon = createSyncMonitor({ trust: true, targetHz: 60 });
  let t = 1000;
  const { logger } = visit({}, {
    now: () => 100000 + t, perfNow: () => t, getSync: mon.stats, getSyncCursor: mon.cursor,
    getPresentation: mon.getPresentation, resetPresentation: mon.resetPresentation,
  });
  try {
    for (let i = 0; i < 6; i++) {
      const s = mon.frame('pattern', t += 1000 / 60);
      mon.presented(s, t + 100);
    }
    assert.equal(mon.getPresentation().latency.medianMs, 100);
    t += 62000;
    logger.recordEvent('idle-wake');
    const r = logger.flush('marker');
    assert.equal(r.frames, 0);
    assert.equal(r.shownLatencyMs, 0);
    assert.equal(r.stood.presentation, undefined);
  } finally { logger.close(); }
});

test('latency follows the last 64 timed draws through ring eviction, reverse delivery and repeated reads', () => {
  const { mon } = run({ ring: 12 });
  let t = 1200;
  for (let i = 0; i < 80; i += 4) {
    const batch = [];
    for (let k = 1; k <= 4; k++) {
      const serial = mon.frame('pattern', t += 20, 60, 1);
      batch.push([serial, t + i + k]);
    }
    for (const [s, p] of batch.reverse()) {
      mon.presented(s, p);
      mon.getPresentation(); // A peek may see a hole that closes on the next report.
    }
  }
  const w = mon.getPresentation();
  assert.equal(w.pairs, 80);
  assert.deepEqual(w.latency, { samples: 64, medianMs: 48.5 });
  assert.deepEqual(mon.getPresentation(), w);
  mon.resetPresentation();
  mon.presented(mon.frame('pattern', t += 20, 60, 1), t + 500);
  assert.equal(mon.getPresentation().latency, undefined);
});

for (const end of ['switch', 'wake', 'periodic']) {
  test('a short onset delay below the hitch threshold stays with its own recording on ' + end, async () => {
    const mon = createSyncMonitor();
    let t = 1000, sig = '*532';
    const sent = [], logger = createSkipLogger({
      now: () => 100000 + t, perfNow: () => t, attachLifecycle: end === 'periodic',
      maxEpisodeMs: 20, smoothPeriodicMs: 60000, visitDwellMs: 0, flushDelayMs: 0, idleFlushDelayMs: 0,
      getSync: mon.stats, getSyncCursor: mon.cursor, getSyncWindowMax: mon.windowMax,
      getView: () => ({ sig, kind: 'S', print: 'chain', chart: 'globe', playing: end === 'periodic' }),
      search: '?skiplog=https://collector.test/ingest', send: (_, body) => sent.push(JSON.parse(body)),
    });
    try {
      logger.onViewChange('init');
      mon.frame('pattern', t, 60, 1);
      mon.frame('pattern', t += 30, 60, 1);
      assert.equal(mon.stats().coldStartHitches, 0);
      assert.equal(mon.cursor().onsetSkips, 1);
      if (end === 'switch') { sig = '532'; logger.onViewChange('orbifold'); }
      else if (end === 'periodic') await new Promise(resolve => setTimeout(resolve, 50));
      else { t += 62000; logger.recordEvent('idle-wake'); logger.flush('manual'); }
      assert.deepEqual(sent.map(e => [e.sig, e.frames, e.skips, e.diagnostics.onsetSkips]), [['*532', 1, 0, 1]]);
      assert.equal(logger.flush('marker').diagnostics.onsetSkips, 0);
    } finally { logger.close(); }
  });
}

test('short and long timing gaps, missing tail and a report arriving out of order', () => {
  const gaps = [];
  const { mon, draw, shown } = run({ onShownGap: e => gaps.push(e) });
  draw();
  const s = mon.cursor().serial + 1;
  draw(2, 60, false);
  const stamp = shown();
  assert.equal(mon.getPresentation().pending, 1);
  draw();
  assert.equal(mon.getPresentation().missing, 1);
  mon.presented(s, stamp);
  assert.equal(mon.getPresentation().missing, 0);
  for (const n of [1, 2, 3, 5]) {
    for (let i = 0; i < n; i++) draw(2, 60, false);
    draw();
  }
  draw(2, 60, false);
  const w = mon.getPresentation();
  assert.deepEqual([w.pairs, w.held, w.lost, w.gaps, w.missing, w.pending], [3, 0, 0, 4, 11, 1]);
  assert.deepEqual(gaps.map(e => e.missedFrames), [3, 5]);
  assert.deepEqual(mon.getPresentation(), w);
  mon.reset();
  assert.equal(mon.getPresentation(), null);
});

test('held and co-presented pairs survive ring eviction, samples capped, worst duration from the full window', () => {
  const { mon, draw } = run();
  for (let i = 0; i < 70; i++) draw(i % 2 ? 1 : 3);
  draw(0); draw(4);
  const w = mon.getPresentation();
  assert.deepEqual([w.pairs, w.held, w.lost, w.samples.length, w.maxHeldMs], [72, 36, 1, 12, 33.33]);
  assert.equal(w.samples[0].dtMs, 25);
  assert.equal(w.samples[11].dtMs, 25);
  assert.deepEqual(w.spacing, { intervals: 36, within1s: 36, maxMs: 33.33 });
  for (let i = 0; i < 70; i++) draw();
  draw(3);
  assert.deepEqual(mon.getPresentation().spacing, { intervals: 37, within1s: 36, maxMs: 1191.67 });
});

test('a rest closes missing reports without inventing a hold, and a late report can still fill the hole', () => {
  const { mon, draw, shown } = run();
  draw(3);
  const s = mon.cursor().serial + 1;
  draw(2, 60, false);
  const stamp = shown();
  assert.equal(mon.getPresentation().pending, 1);
  mon.rest();
  draw();
  const gap = mon.getPresentation();
  assert.deepEqual([gap.held, gap.pending, gap.gaps, gap.missing], [1, 0, 1, 1]);
  mon.presented(s, stamp);
  for (let i = 0; i < 10; i++) draw();
  draw(3);
  const w = mon.getPresentation();
  assert.deepEqual([w.held, w.gaps, w.missing, w.spacing], [2, 0, 0, undefined]);
});

test('spacing uses browser times through full coverage only, split on a hole, reversal or freeze', () => {
  for (const steps of [null, -1, 130]) {
    const { mon, draw } = run();
    draw(3);
    for (let i = 0; i < 58; i++) draw();
    draw(4); // exactly 1000 ms on the presentation clock
    draw(steps ?? 2, 60, steps != null);
    draw();
    draw(3);
    draw(0);
    const w = mon.getPresentation();
    assert.deepEqual(w.spacing, { intervals: 2, within1s: 2, maxMs: 1000 });
    assert.deepEqual(mon.getPresentation(), w);
  }
});

// Both receipt paths must agree through warm-up, steady motion, gaps and
// resets. Browser callbacks can arrive in a different order from the draws.
test('invalid and repeated callbacks cannot spend a frame receipt or rewrite a measured pair', () => {
  const start = createSyncMonitor({ trust: true });
  start.presented(start.frame('pattern', 0), 0, () => assert.fail('zero is a missing timestamp'));
  const { mon, draw, shown, time } = run();
  const previous = shown();
  draw(2, 60, false);
  const { serial } = mon.cursor(), receipts = [];
  const accept = (s, t) => receipts.push([s, t]);
  const before = mon.stats();
  for (const t of [null, 0, NaN, Infinity, String(shown()), time() - 1, previous - 1]) {
    assert.equal(mon.presented(serial, t, accept), false);
  }
  for (const s of [serial - 0.5, String(serial), serial + 1]) mon.presented(s, shown(), accept);
  assert.deepEqual(receipts, []);
  assert.deepEqual(mon.stats(), before);
  assert.equal(mon.getPresentation().pending, 1);
  mon.presented(serial, shown(), accept);
  const measured = mon.getPresentation();
  assert.equal(measured.pairs, 1);
  for (const t of [shown(), shown() + 50]) mon.presented(serial, t, accept);
  assert.deepEqual(receipts, [[serial, shown()]]);
  assert.deepEqual(mon.getPresentation(), measured);
  draw();
  assert.equal(mon.stats().skips, 0);
  assert.equal(mon.getPresentation().pairs, 2);
});

test('late reports fit between their neighbours even across holes and a wrapped ring', () => {
  const { mon, draw, shown } = run({ ring: 12 });
  const previous = shown();
  const first = draw(2, 60, false), a = mon.cursor().serial;
  const second = draw(2, 60, false), b = mon.cursor().serial;
  const third = draw(2, 60, false);
  const reject = () => assert.fail('a reversed pair cannot supply a receipt');
  mon.presented(b, previous - 1, reject); // the preceding report is two frames back
  third();
  mon.presented(a, shown() + 1, reject); // the following report is two frames ahead
  assert.equal(mon.getPresentation().missing, 2);
  second();
  first();
  const w = mon.getPresentation();
  assert.deepEqual([w.pairs, w.held, w.lost, w.gaps, w.pending], [3, 0, 0, 0, 0]);
  assert.equal(mon.stats().skips, 0);
  draw(0); // two distinct frames really did share the same timestamp
  assert.equal(mon.getPresentation().lost, 1);
  assert.equal(mon.stats().skips, 1);
});

test('a reversed timestamp during warm-up is not an onset skip, and a reset retires outstanding tags', () => {
  for (const trust of [false, true]) {
    const mon = createSyncMonitor({ trust });
    mon.presented(mon.frame('pattern', 1000), 1050);
    const s = mon.frame('pattern', 1017);
    mon.presented(s, 1049);
    assert.equal(mon.stats().onsetSkips, 0);
    mon.reset();
    mon.presented(s, 1050, () => assert.fail('a previous generation reported after reset'));
    assert.equal(mon.stats().shown, 0);
  }
});

test('a short zero-skip view keeps holds, losses and closed gaps with the outgoing print', () => {
  for (const kind of ['held', 'lost', 'gaps', 'pending', 'smooth']) {
    const sent = [], { mon, draw, time } = run();
    const view = { sig: '442', print: 'scrolls', chart: 'plane', url: '#k=442&print=scrolls' };
    const start = mon.stats().frames;
    const log = createSkipLogger({
      now: () => 100000 + time(), perfNow: time, flushDelayMs: 0, attachLifecycle: false,
      getSync: () => ({ ...mon.stats(), frames: mon.stats().frames - start, skips: 0 }), getPresentation: mon.getPresentation,
      resetPresentation: mon.resetPresentation, getView: () => view,
      search: '?skiplog=https://collector.test/ingest', send: (_, body) => sent.push(JSON.parse(body)),
    });
    try {
      log.onViewChange('init');
      draw(kind === 'held' ? 3 : kind === 'lost' ? 0 : 2, 60, !['gaps', 'pending'].includes(kind));
      if (kind === 'gaps') draw();
      log.onViewChange('print', { ...view, print: 'jets', url: '#k=442&print=jets' });
      if (kind === 'smooth' || kind === 'pending') assert.equal(sent.length, 0, kind);
      else {
        assert.equal(sent.length, 1, kind);
        assert.equal(sent[0].print, 'scrolls');
        assert.equal(sent[0].frames, kind === 'gaps' ? 2 : 1);
        assert.equal(sent[0].skips, 0);
        assert.equal(sent[0].stood.presentation[kind], 1);
        const stored = JSON.parse(JSON.stringify(compactReportForStorage(sent[0])));
        for (const summary of [log.summary(), summarizeSkipReports([stored])]) {
          assert.equal(summary.totalSkips, 0);
          if (kind === 'gaps') assert.deepEqual(summary.byView, []);
          else {
            assert.equal(summary.byView.length, 1, kind);
            const row = summary.byView[0];
            assert.equal(row.print, 'scrolls');
            assert.deepEqual(row.presentation, { pairs: 1, held: +(kind === 'held'), lost: +(kind === 'lost') });
          }
        }
      }
      assert.equal(mon.getPresentation(), null);
    } finally { log.close(); }
  }
});

test('local timing totals use complete pair counts, never samples, gaps or contradictory values', () => {
  const row = presentation => ({ sig: '442', print: 'scrolls', skips: 0, stood: { presentation } });
  const reports = [
    row({ pairs: 1, held: 1, lost: 1 }), row({ pairs: 1, held: '1', lost: 0 }),
    row({ pairs: 0, held: 0, lost: 0, gaps: 2, missing: 4, pending: 1 }),
    row({ pairs: 5, held: 0, lost: 0, samples: [{ kind: 'held' }] }),
    row({ pairs: 3, held: 1, lost: 2 }), row({ pairs: 30, held: 15, lost: 0 }),
  ];
  const summary = summarizeSkipReports(reports);
  assert.equal(summary.byView[0].episodes, 2);
  assert.equal(summary.totalSkips, 0);
  assert.deepEqual(summary.byView[0].presentation, { pairs: 33, held: 16, lost: 2 });
});

test('idle wake keeps the original hold time and Play reports it before the smooth heartbeat', async () => {
  for (const periodic of [true, false]) {
    const { mon, draw, time } = run();
    let idle = 0;
    const start = mon.stats().frames;
    const sent = [], log = createSkipLogger({
      now: () => 100000 + time() + idle, perfNow: () => time() + idle,
      flushDelayMs: 0, maxEpisodeMs: 10, smoothPeriodicMs: 60000, visitDwellMs: 0,
      getSync: () => ({ ...mon.stats(), frames: mon.stats().frames - start, skips: 0 }), getPresentation: mon.getPresentation,
      resetPresentation: mon.resetPresentation,
      getView: () => ({ sig: '442', print: 'scrolls', chart: 'plane', playing: periodic, url: '#k=442&print=scrolls' }),
      search: '?skiplog=https://collector.test/ingest', send: (_, body) => sent.push(JSON.parse(body)),
    });
    try {
      log.onViewChange('init');
      draw(3);
      if (periodic) await new Promise(resolve => setTimeout(resolve, 40));
      else {
        idle = 61000;
        log.recordEvent('idle-wake');
        log.flush('manual');
      }
      assert.equal(sent.length, 1);
      assert.equal(sent[0].reason, periodic ? 'periodic' : 'manual');
      assert.equal(sent[0].stood.presentation.samples[0].tRelMs, 17);
    } finally { log.close(); }
  }
});

test('do not infer losses from rest, untrusted clocks, 120 Hz touch bursts, or a native 120 Hz stream', () => {
  const a = run({ trust: false });
  a.draw(5);
  assert.equal(a.mon.getPresentation(), null);
  const b = run();
  b.draw(0, 120, true, 1);
  b.mon.rest();
  b.draw(120);
  b.draw(30);
  assert.equal(b.mon.getPresentation(), null);
  const c = run({ targetHz: 0 });
  for (let i = 0; i < 12; i++) c.draw(1, 120, true, 1);
  c.draw(0, 120, true, 1);
  const native = c.mon.getPresentation();
  assert.deepEqual([native.pairs, native.held, native.lost, native.samples[0].dueMs], [13, 0, 1, 8.33]);
});

test('browser pairs on 442 Scrolls reach daily timing separately from skips and missing timestamps', () => {
  for (const kind of ['held', 'lost', 'gaps', 'smooth']) {
    const { mon, draw, time } = run();
    const start = mon.stats().frames;
    const v = visit({ sig: '442', kind: 'E', print: 'scrolls', chart: 'plane' }, {
      hostname: 'yaroslavvb.github.io', perfNow: time, now: () => 1797272834000 + time(),
      getSync: () => ({ ...mon.stats(), frames: mon.stats().frames - start, skips: 0 }),
      getPresentation: mon.getPresentation, resetPresentation: mon.resetPresentation,
    });
    try {
      v.logger.recordAction('drag');
      draw(kind === 'held' ? 3 : kind === 'lost' ? 0 : 2, 60, kind !== 'gaps');
      draw();
      v.logger.flush('marker');
      const { full, compact, alerts } = dailyReport(v.sent[0]);
      const expected = +(kind === 'held' || kind === 'lost');
      for (const row of [full, compact]) {
        assert.equal(row.skips, 0);
        if (kind !== 'smooth') assert.equal(row.presentation[kind], 1);
      }
      assert.deepEqual([alerts.checked, alerts.flagged, alerts.timingOnly], [1, 0, expected]);
      if (expected) assert.deepEqual(alerts.groups[0].rows.map(e => e.id), [42]);
    } finally { v.logger.close(); }
  }
});

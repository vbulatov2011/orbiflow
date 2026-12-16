import test from 'node:test';
import assert from 'node:assert/strict';

import {
  createReproRunner, resolveWheelSpec, resolvePlaySpec, DEFAULT_API_ORIGIN, parseReproParams, decodeInlineEpisode, resolveApiOrigin,
} from '../src/repro.js';
import {
  sanitizeEpisodeFixture,
  replayScreen,
  buildTargetUrl,
  computeReplayTimeoutMs,
  formatReproReport,
} from '../tools/repro-episode.mjs';
import { DEVICES } from '../tools/lib/devices.mjs';
import {
  buildAttendedHotspotTraces,
  hotspotExperimentKey,
} from '../tools/perf/traces.mjs';
import {
  liveHotspotsToScenarios,
  createChromeEvalAdapter,
  createSafariEvalAdapter,
  waitForAppReady,
  collectState,
  alignCdpTraceToMark,
  attributeCdpTrace,
  summarizeCdpTrace,
  executeChromeScenario,
  executeSafariScenario,
} from '../tools/perf/eval-fleet.mjs';

test('replay uses recorded CSS size and pixel density for all device profiles and bounds bad fixtures', () => {
  for (const { viewport, dpr } of [...DEVICES, { viewport: { width: 1419, height: 963 }, dpr: 2 }]) {
    const vp = viewport.width + 'x' + viewport.height;
    assert.deepEqual(replayScreen({ vp, dpr }), { viewport, deviceScaleFactor: dpr });
  }
  for (const dpr of [NaN, Infinity, -1, 0, '2', undefined]) {
    assert.deepEqual(replayScreen({ vp: '10x10', dpr }), { viewport: { width: 1280, height: 860 }, deviceScaleFactor: 1 });
  }
  const { viewport, deviceScaleFactor } = replayScreen({ vp: '99999x99999', dpr: 1000 });
  assert.ok(Math.max(viewport.width, viewport.height) * deviceScaleFactor <= 4096);
});

function makeCanvasBox(left = 10, top = 20, width = 400, height = 400, extra = {}) {
  const dispatched = [];
  return {
    dispatched,
    dataset: extra.dataset || {},
    getBoundingClientRect: () => ({ left, top, width, height }),
    dispatchEvent(ev) {
      dispatched.push(ev);
      return true;
    },
  };
}

function makeVirtualClock(rafStepMs = 16.6667) {
  let now = 0;
  return {
    get now() { return now; },
    set now(v) { now = v; },
    clock: () => now,
    raf: (cb) => {
      now += rafStepMs;
      cb(now);
      return 1;
    },
    setTimeout: (cb, ms) => {
      now += Math.max(0, Number(ms) || 0);
      cb();
      return 1;
    },
    clearTimeout: () => {},
  };
}

// ---------------------------------------------------------------------------
// 1. Horizontal wheel fidelity (zero, sign, unit, target, modifiers, anchor, total delta)
// ---------------------------------------------------------------------------
test('R1.1: horizontal wheel dx=-120 dy=0 preserves exact 0, sign, deltaMode, target, modifiers, anchor, and total delta', async () => {
  const patternEl = makeCanvasBox(0, 0, 500, 500);
  const surfaceEl = makeCanvasBox(10, 20, 400, 300);
  const vc = makeVirtualClock(16.6667);

  const runner = createReproRunner({
    now: vc.clock,
    requestAnimationFrame: vc.raf,
    setTimeout: vc.setTimeout,
    clearTimeout: vc.clearTimeout,
    getPatternEl: () => patternEl,
    getSurfaceEl: () => surfaceEl,
  });

  const res = await runner.run({
    id: 'wheel-horiz-1',
    trace: [
      {
        op: 'wheel',
        t: 0,
        dt: 100,
        dx: -120,
        dy: 0,
        deltaMode: 1,
        target: 'surface',
        ctrlKey: false,
        shiftKey: true,
        altKey: true,
        metaKey: true,
        x: 0.25,
        y: 0.75,
      },
    ],
  }, { mount: false, settleAfterMs: 0 });

  assert.equal(res.status, 'done');
  assert.equal(patternEl.dispatched.length, 0, 'wheel targeted at surface must not dispatch to pattern');
  assert.ok(surfaceEl.dispatched.length >= 4, 'dispatches multi-step wheel events');

  const totDx = surfaceEl.dispatched.reduce((s, e) => s + e.deltaX, 0);
  const totDy = surfaceEl.dispatched.reduce((s, e) => s + e.deltaY, 0);
  assert.ok(Math.abs(totDx - (-120)) < 1e-9, `expected exact total deltaX=-120, got ${totDx}`);
  assert.equal(totDy, 0, 'total deltaY must remain exact 0 (never defaulted to +180)');
  assert.ok(surfaceEl.dispatched.every((e) => Object.is(e.deltaY, 0)), 'every event must have exact deltaY === 0');
  assert.ok(surfaceEl.dispatched.every((e) => e.deltaX < 0), 'every event preserves negative horizontal sign');
  assert.ok(surfaceEl.dispatched.every((e) => e.deltaMode === 1), 'preserves deltaMode=1 (line mode, never forced to pixel)');
  assert.ok(surfaceEl.dispatched.every((e) => e.ctrlKey === false && e.shiftKey === true && e.altKey === true && e.metaKey === true), 'preserves all modifier keys');
  assert.ok(surfaceEl.dispatched.every((e) => e.clientX === 10 + 0.25 * 400 && e.clientY === 20 + 0.75 * 300), 'preserves anchor coordinates');

  // Verify resolveWheelSpec defaults ONLY missing (undefined/null/non-finite) values, never 0
  const explicitZeroBoth = resolveWheelSpec({ op: 'wheel', dx: 0, dy: 0, x: 0, y: 0, deltaMode: 2 });
  assert.equal(explicitZeroBoth.dx, 0);
  assert.equal(explicitZeroBoth.dy, 0);
  assert.equal(explicitZeroBoth.clientX, 0);
  assert.equal(explicitZeroBoth.clientY, 0);
  assert.equal(explicitZeroBoth.deltaMode, 2);

  const horizOnlyMissingDy = resolveWheelSpec({ op: 'wheel', dx: -64, dy: undefined });
  assert.equal(horizOnlyMissingDy.dx, -64);
  assert.equal(horizOnlyMissingDy.dy, 0, 'omitted dy alongside explicit dx must stay 0, not add +180');

  const bothMissingWheel = resolveWheelSpec({ op: 'wheel', dx: undefined, dy: null });
  assert.equal(bothMissingWheel.dx, 0);
  assert.equal(bothMissingWheel.dy, 180);

  const bothMissingZoom = resolveWheelSpec({ op: 'zoom', dx: null, dy: undefined });
  assert.equal(bothMissingZoom.dx, 0);
  assert.equal(bothMissingZoom.dy, -120);
  assert.equal(bothMissingZoom.ctrlKey, true);
});

// ---------------------------------------------------------------------------
// 2. Monotonic timeline scheduling, lateness, overlaps, and cancellation
// ---------------------------------------------------------------------------
test('R1.2: monotonic timeline ends two 200 ms gestures at t=0 and t=500 at 700 ms (within 1 tick), tracking lateness/overlaps/cancellation', async () => {
  // (a) Non-overlapping 200ms gestures at t=0 and t=500 -> end at 700ms (not 900ms!)
  {
    const vc = makeVirtualClock(16.6667);
    const events = [];
    const patternEl = {
      getBoundingClientRect: () => ({ left: 0, top: 0, width: 400, height: 400 }),
      dispatchEvent: (ev) => { events.push({ t: vc.now, type: ev.type }); return true; },
    };
    const runner = createReproRunner({
      now: vc.clock,
      requestAnimationFrame: vc.raf,
      setTimeout: vc.setTimeout,
      clearTimeout: vc.clearTimeout,
      getPatternEl: () => patternEl,
    });
    const res = await runner.run({
      id: 'timeline-monotonic',
      trace: [
        { op: 'drag', t: 0, dt: 200, x0: 0.2, y0: 0.5, x1: 0.5, y1: 0.5, flick: false },
        { op: 'drag', t: 500, dt: 200, x0: 0.5, y0: 0.5, x1: 0.8, y1: 0.5, flick: false },
      ],
    }, { mount: false, settleAfterMs: 0 });

    assert.equal(res.status, 'done');
    const downs = events.filter((e) => e.type === 'pointerdown');
    const ups = events.filter((e) => e.type === 'pointerup');
    assert.equal(downs.length, 2);
    assert.equal(ups.length, 2);
    const tOrigin = downs[0].t;
    const g1End = ups[0].t - tOrigin;
    const g2Start = downs[1].t - tOrigin;
    const g2End = ups[1].t - tOrigin;
    assert.ok(Math.abs(g1End - 200) <= 17, `gesture 1 should end at ~200 ms, got ${g1End}`);
    assert.ok(Math.abs(g2Start - 500) <= 17, `gesture 2 should start at ~500 ms, got ${g2Start}`);
    assert.ok(Math.abs(g2End - 700) <= 17, `trace must end at ~700 ms within 1 tick (not 900 ms), got ${g2End}`);
    assert.ok(Math.abs(res.timeline.totalElapsedMs - 700) <= 17);
    assert.equal(res.timeline.overlaps.length, 0);
    assert.ok(res.timeline.maxLatenessMs < 1);
    assert.equal(res.timeline.cancelled, false);
  }

  // (b) Overlapping gestures track overlapMs and latenessMs explicitly
  {
    const vc = makeVirtualClock(16.6667);
    const patternEl = makeCanvasBox();
    const runner = createReproRunner({
      now: vc.clock,
      requestAnimationFrame: vc.raf,
      setTimeout: vc.setTimeout,
      clearTimeout: vc.clearTimeout,
      getPatternEl: () => patternEl,
    });
    const res = await runner.run({
      id: 'timeline-overlap',
      trace: [
        { op: 'drag', t: 0, dt: 200, x0: 0.2, y0: 0.5, x1: 0.5, y1: 0.5, flick: false },
        { op: 'drag', t: 120, dt: 200, x0: 0.5, y0: 0.5, x1: 0.8, y1: 0.5, flick: false },
      ],
    }, { mount: false, settleAfterMs: 0 });

    assert.equal(res.status, 'done');
    assert.equal(res.timeline.overlaps.length, 1);
    assert.equal(res.timeline.overlaps[0].overlapMs, 80);
    assert.equal(res.parity, 'partial');
    assert.match(res.partialReason, /overlapping pointers/);
    assert.ok(res.timeline.maxLatenessMs >= 79 && res.timeline.maxLatenessMs <= 82, `expected ~80 ms lateness, got ${res.timeline.maxLatenessMs}`);
  }

  // (c) Mid-sleep cancellation aborts promptly and records cancelled steps cleanly
  {
    const patternEl = makeCanvasBox();
    let timerCallback = null;
    const timers = new Map();
    let nextId = 1;
    let fakeNow = 0;
    const runner = createReproRunner({
      now: () => fakeNow,
      requestAnimationFrame: (cb) => {
        const id = nextId++;
        queueMicrotask(() => { fakeNow += 16.6667; cb(fakeNow); });
        return id;
      },
      setTimeout: (cb, ms) => {
        const id = nextId++;
        timers.set(id, { cb, ms });
        timerCallback = { id, cb, ms };
        return id;
      },
      clearTimeout: (id) => { timers.delete(id); },
      getPatternEl: () => patternEl,
    });

    const runPromise = runner.run({
      id: 'timeline-cancel',
      trace: [
        { op: 'drag', t: 0, dt: 60, x0: 0.2, y0: 0.5, x1: 0.5, y1: 0.5, flick: false },
        { op: 'drag', t: 5000, dt: 200, x0: 0.5, y0: 0.5, x1: 0.8, y1: 0.5, flick: false },
      ],
    }, { mount: false, settleAfterMs: 0 });

    // Wait until gesture 1 finishes and runner sleeps waiting for t=5000
    for (let k = 0; k < 40 && !timerCallback; k++) await new Promise((r) => setImmediate(r));
    assert.ok(timerCallback, 'runner should be sleeping before step 2');
    assert.equal(patternEl.dispatched.filter((e) => e.type === 'pointerdown').length, 1);

    // Cancel immediately while sleeping
    runner.stop();
    const res = await runPromise;
    assert.equal(res.status, 'aborted');
    assert.equal(res.cancelled, true);
    assert.equal(res.timeline.cancelled, true);
    assert.equal(patternEl.dispatched.filter((e) => e.type === 'pointerdown').length, 1, 'step 2 must not fire after cancellation');
    assert.equal(res.timeline.steps[1].status, 'cancelled');
  }
});

// ---------------------------------------------------------------------------
// 3. zoom-pinch playback, unsupported target/op reporting, and idle fidelity
// ---------------------------------------------------------------------------
test('R1.3: zoom-pinch plays accurately or reports unsupported, idle preserves duration without Play/pan, unknown ops return explicit unsupported', async () => {
  // (a) Real two-finger zoom-pinch playback preserving center, scale/spread, duration, target
  {
    const vc = makeVirtualClock(16.6667);
    const patternEl = makeCanvasBox(20, 40, 400, 400);
    const runner = createReproRunner({
      now: vc.clock,
      requestAnimationFrame: vc.raf,
      setTimeout: vc.setTimeout,
      clearTimeout: vc.clearTimeout,
      getPatternEl: () => patternEl,
    });
    const res = await runner.run({
      id: 'pinch-ok',
      trace: [{ op: 'zoom-pinch', t: 0, dt: 200, from: 1.0, to: 2.4, x: 0.4, y: 0.6, target: 'pattern' }],
    }, { mount: false, settleAfterMs: 0 });

    assert.equal(res.status, 'done');
    assert.deepEqual(res.expectedActions, ['zoom-pinch']);
    assert.deepEqual(res.executedActions, ['zoom-pinch']);
    const downs = patternEl.dispatched.filter((e) => e.type === 'pointerdown');
    const ups = patternEl.dispatched.filter((e) => e.type === 'pointerup');
    assert.equal(downs.length, 2, 'two touch fingers go down');
    assert.equal(ups.length, 2, 'two touch fingers lift up');
    assert.ok(downs.every((e) => e.pointerType === 'touch'));
    assert.notEqual(downs[0].pointerId, downs[1].pointerId);

    const expectedCx = 20 + 0.4 * 400;
    const expectedCy = 40 + 0.6 * 400;
    const midDownX = 0.5 * (downs[0].clientX + downs[1].clientX);
    const midDownY = 0.5 * (downs[0].clientY + downs[1].clientY);
    const midUpX = 0.5 * (ups[0].clientX + ups[1].clientX);
    const midUpY = 0.5 * (ups[0].clientY + ups[1].clientY);
    assert.ok(Math.abs(midDownX - expectedCx) < 1e-6 && Math.abs(midDownY - expectedCy) < 1e-6, 'initial center matches anchor');
    assert.ok(Math.abs(midUpX - expectedCx) < 1e-6 && Math.abs(midUpY - expectedCy) < 1e-6, 'final center preserved');

    const d0 = Math.hypot(downs[1].clientX - downs[0].clientX, downs[1].clientY - downs[0].clientY);
    const d1 = Math.hypot(ups[1].clientX - ups[0].clientX, ups[1].clientY - ups[0].clientY);
    assert.ok(d0 > 24, 'initial spread exceeds pattern-gestures twinZoom threshold');
    assert.ok(Math.abs(d1 / d0 - 2.4) < 1e-3, `expected scale ratio 2.4, got ${d1 / d0}`);
    assert.ok(Math.abs(res.timeline.totalElapsedMs - 200) <= 17);
  }

  // (b) zoom-pinch on target lacking pinch support returns explicit unsupported
  {
    const vc = makeVirtualClock(16.6667);
    const unsupportedEl = makeCanvasBox(0, 0, 400, 400, { dataset: { pinchSupported: 'false' } });
    const runner = createReproRunner({
      now: vc.clock,
      requestAnimationFrame: vc.raf,
      setTimeout: vc.setTimeout,
      clearTimeout: vc.clearTimeout,
      getPatternEl: () => unsupportedEl,
    });
    const res = await runner.run({
      id: 'pinch-unsupported',
      trace: [{ op: 'zoom-pinch', t: 0, dt: 200, from: 1, to: 2 }],
    }, { mount: false, settleAfterMs: 0 });
    assert.equal(res.status, 'unsupported');
    assert.equal(res.missingOp, 'zoom-pinch');
    assert.deepEqual(res.unsupportedOps, ['zoom-pinch']);
    assert.equal(res.parity, 'unsupported');
    assert.deepEqual(res.executedActions, []);
    assert.equal(unsupportedEl.dispatched.length, 0);
  }

  // (c) Trace-free idle / ambient preserves duration without falling back to Play or Pattern pan
  {
    const vc = makeVirtualClock(16.6667);
    const patternEl = makeCanvasBox();
    let playCalls = 0;
    const runner = createReproRunner({
      now: vc.clock,
      requestAnimationFrame: vc.raf,
      setTimeout: vc.setTimeout,
      clearTimeout: vc.clearTimeout,
      getPatternEl: () => patternEl,
      setPlay: () => { playCalls++; },
    });
    const resIdle = await runner.run({
      id: 'idle-ambient-ipad',
      sig: '*532',
      print: 'jets',
      chart: 'globe',
      primaryAction: 'ambient',
      actions: ['ambient'],
      playing: false,
      durationMs: 750,
    }, { mount: false, settleAfterMs: 0 });

    assert.equal(resIdle.status, 'done');
    assert.equal(playCalls, 0, 'idle/ambient must NEVER trigger Play');
    assert.equal(patternEl.dispatched.length, 0, 'idle/ambient must NEVER dispatch synthetic motion');
    assert.equal(resIdle.replayedDurationMs, 750);
    assert.deepEqual(resIdle.expectedActions, ['ambient']);
    assert.deepEqual(resIdle.executedActions, ['ambient']);
  }

  // (d) Unknown op (both in trace and trace-free) returns explicit unsupported with missingOp
  {
    const vc = makeVirtualClock(16.6667);
    const patternEl = makeCanvasBox();
    let playCalls = 0;
    const runner = createReproRunner({
      now: vc.clock,
      requestAnimationFrame: vc.raf,
      setTimeout: vc.setTimeout,
      clearTimeout: vc.clearTimeout,
      getPatternEl: () => patternEl,
      setPlay: () => { playCalls++; },
    });

    const resTraced = await runner.run({
      id: 'unknown-traced',
      trace: [{ op: 'unfold-scrub', t: 0, dt: 120 }],
    }, { mount: false, settleAfterMs: 0 });
    assert.equal(resTraced.status, 'unsupported');
    assert.equal(resTraced.missingOp, 'unfold-scrub');
    assert.deepEqual(resTraced.unsupportedOps, ['unfold-scrub']);
    assert.equal(playCalls, 0);
    assert.equal(patternEl.dispatched.length, 0);

    const resTraceFree = await runner.run({
      id: 'unknown-trace-free',
      primaryAction: 'catalog-swipe',
      actions: ['catalog-swipe'],
      playing: false,
    }, { mount: false, settleAfterMs: 0 });
    assert.equal(resTraceFree.status, 'unsupported');
    assert.equal(resTraceFree.missingOp, 'catalog-swipe');
    assert.deepEqual(resTraceFree.expectedActions, ['catalog-swipe']);
    assert.deepEqual(resTraceFree.executedActions, []);
    assert.equal(playCalls, 0);
  }
});

// ---------------------------------------------------------------------------
// 4. Multi-action hotspot deduplication & faithful action emission
// ---------------------------------------------------------------------------
test('R1.4: same hash with pan, wheel, Surface drag, and idle yields 4 separate traces preserving target/deviceClass/motionSettings and expected vs executed actions', () => {
  const hash = 'k=3333&print=jets&z=1.5';
  const episodes = [
    {
      id: 201, page: 'orbiflow', sig: '3333', chart: 'disc', print: 'jets',
      skips: 12, primaryAction: 'drag', actions: ['drag'], urlHash: hash,
      device: { deviceClass: 'tablet' },
    },
    {
      id: 202, page: 'orbiflow', sig: '3333', chart: 'disc', print: 'jets',
      skips: 11, primaryAction: 'wheel', actions: ['wheel'], urlHash: hash,
      device: { deviceClass: 'desktop' },
      trace: [{ op: 'wheel', t: 0, dt: 120, dx: -120, dy: 0, deltaMode: 1, shiftKey: true, x: 0.3, y: 0.4 }],
    },
    {
      id: 203, page: 'orbiflow', sig: '3333', chart: 'disc', print: 'jets',
      skips: 10, primaryAction: 'surface-drag', actions: ['surface-drag'], urlHash: hash,
      device: { deviceClass: 'tablet' },
    },
    {
      id: 204, page: 'orbiflow', sig: '3333', chart: 'disc', print: 'jets',
      skips: 9, primaryAction: 'idle', actions: ['idle'], urlHash: hash,
      device: { deviceClass: 'tablet' }, durationMs: 4000, frames: 240,
    },
    // Same hash + same action ('drag') + DIFFERENT deviceClass ('phone') -> distinct experiment
    {
      id: 205, page: 'orbiflow', sig: '3333', chart: 'disc', print: 'jets',
      skips: 8, primaryAction: 'drag', actions: ['drag'], urlHash: hash,
      device: { deviceClass: 'phone' },
    },
    // Same hash + same action ('drag') + same deviceClass ('tablet') + DIFFERENT motion setting (blur=0) -> distinct experiment
    {
      id: 206, page: 'orbiflow', sig: '3333', chart: 'disc', print: 'jets',
      skips: 7, primaryAction: 'drag', actions: ['drag'], urlHash: hash,
      device: { deviceClass: 'tablet' }, blur: '0',
    },
    // True duplicate of #201 (same hash, action, target, deviceClass, motionSettings) with lower score -> deduplicated
    {
      id: 207, page: 'orbiflow', sig: '3333', chart: 'disc', print: 'jets',
      skips: 2, primaryAction: 'drag', actions: ['drag'], urlHash: hash,
      device: { deviceClass: 'tablet' },
    },
    // Ambient iPad Jets *532 globe (like the 26 field episodes) -> included as idle with zero added motion
    {
      id: 208, page: 'orbiflow', sig: '*532', chart: 'globe', print: 'jets',
      skips: 15, primaryAction: 'ambient', urlHash: 'k=*532&chart=globe&print=jets',
      device: { deviceClass: 'tablet' }, durationMs: 10000, frames: 600,
    },
    // Unsupported action -> marked unsupported instead of substituted with Pattern pan
    {
      id: 209, page: 'orbiflow', sig: '3333', chart: 'disc', print: 'jets',
      skips: 6, primaryAction: 'unfold-scrub', actions: ['unfold-scrub'], urlHash: hash,
      device: { deviceClass: 'tablet' },
    },
  ];

  // First check the core 4 experiments on the same hash
  const four = buildAttendedHotspotTraces(episodes.slice(0, 4), { limit: 10 });
  assert.equal(four.length, 4, 'pan, wheel, surface-drag, and idle on same hash must stay 4 separate traces');
  assert.deepEqual(four.map((t) => t.episodeId), [201, 202, 203, 204]);

  const byId = new Map(four.map((t) => [t.episodeId, t]));
  assert.equal(byId.get(201).actions[0].kind, 'pointer');
  assert.equal(byId.get(201).actions[0].target, 'pattern');
  assert.deepEqual(byId.get(201).expectedActions, ['drag']);
  assert.deepEqual(byId.get(201).executedActions, ['drag']);

  const wheelTrace = byId.get(202);
  assert.equal(wheelTrace.actions[0].kind, 'wheel');
  assert.equal(wheelTrace.actions[0].dx, -120);
  assert.equal(wheelTrace.actions[0].dy, 0);
  assert.equal(wheelTrace.actions[0].deltaMode, 1);
  assert.equal(wheelTrace.actions[0].shiftKey, true);
  assert.deepEqual(wheelTrace.expectedActions, ['wheel']);
  assert.deepEqual(wheelTrace.executedActions, ['wheel']);

  const surfTrace = byId.get(203);
  assert.equal(surfTrace.tab, 'surface');
  assert.equal(surfTrace.actions[0].kind, 'pointer');
  assert.equal(surfTrace.actions[0].target, 'surface');
  assert.deepEqual(surfTrace.expectedActions, ['surface-drag']);
  assert.deepEqual(surfTrace.executedActions, ['surface-drag']);

  const idleTrace = byId.get(204);
  assert.equal(idleTrace.group, 'idle');
  assert.deepEqual(idleTrace.actions, [], 'idle hotspot must have zero added motion');
  assert.equal(idleTrace.frames, 240);
  assert.deepEqual(idleTrace.expectedActions, ['idle']);
  assert.deepEqual(idleTrace.executedActions, ['idle']);

  // Now check full set: #207 deduplicated, deviceClass/motionSettings kept distinct, ambient & unsupported handled faithfully
  const all = buildAttendedHotspotTraces(episodes, { limit: 20 });
  const allIds = all.map((t) => t.episodeId);
  assert.ok(!allIds.includes(207), 'identical experiment #207 must deduplicate against #201');
  assert.ok(allIds.includes(205), 'distinct deviceClass phone stays separate');
  assert.ok(allIds.includes(206), 'distinct motionSettings blur=0 stays separate');
  assert.ok(allIds.includes(208), 'ambient Jets *532 globe is preserved');
  assert.ok(allIds.includes(209), 'unsupported action is retained as explicit unsupported');

  const ambientTrace = all.find((t) => t.episodeId === 208);
  assert.deepEqual(ambientTrace.actions, []);
  assert.equal(ambientTrace.frames, 600);

  const unsupportedTrace = all.find((t) => t.episodeId === 209);
  assert.equal(unsupportedTrace.status, 'unsupported');
  assert.equal(unsupportedTrace.unsupported, true);
  assert.equal(unsupportedTrace.missingOp, 'unfold-scrub');
  assert.deepEqual(unsupportedTrace.expectedActions, ['unfold-scrub']);
  assert.deepEqual(unsupportedTrace.executedActions, []);
  assert.deepEqual(unsupportedTrace.actions, [], 'must NOT substitute Pattern pan for unsupported op');

  // Verify liveHotspotsToScenarios preserves all 4 distinct actions on a shared hash
  const fleetScenarios = liveHotspotsToScenarios(four, { limit: 10 });
  assert.equal(fleetScenarios.length, 4);
  assert.deepEqual(
    fleetScenarios.map((s) => `${s.act.kind}:${s.act.target || ''}`),
    ['drag:#stage2', 'wheel-exact:#stage2', 'drag:#stage3', 'idle:'],
  );
  assert.notEqual(
    hotspotExperimentKey(episodes[0]),
    hotspotExperimentKey(episodes[4]),
    'deviceClass must differentiate experiment keys',
  );
});

// ---------------------------------------------------------------------------
// 5. 12-second Play episode duration, speed, start phase, partial marking, and CLI report hygiene
// ---------------------------------------------------------------------------
test('R1.5: 12-second Play episode matches duration/speed/startPhase, marks partial when capped, and sanitizes CLI output', async () => {
  const vc = makeVirtualClock(16.6667);
  const pathCalls = [];
  const phaseCalls = [];
  let playStart = null, playEnd = null, playOptsSeen = null;
  let syncFrames = 720;

  const runner = createReproRunner({
    now: vc.clock,
    requestAnimationFrame: vc.raf,
    setTimeout: vc.setTimeout,
    clearTimeout: vc.clearTimeout,
    setPath: (p) => pathCalls.push(p),
    setPlayPhase: (ph) => phaseCalls.push(ph),
    setPlay: (on, opts) => {
      if (on) { playStart = vc.now; playOptsSeen = opts; }
      else playEnd = vc.now;
    },
    getSync: () => ({ skips: 0, frames: syncFrames, clockHz: 60, by: 'handover', events: [] }),
  });

  const ep12s = {
    id: 13144,
    buildId: '18d7f19',
    sig: '*237',
    print: 'chain',
    chart: 'uhp',
    mode: 'pan',
    playing: true,
    primaryAction: 'play',
    actions: ['play'],
    durationMs: 12000,
    frames: 720,
    skips: 71,
    hz: 60,
    urlHash: 'k=*237&chart=uhp&print=chain&play=1&rate=4&dir=135',
    startPhase: 0.42,
    ip: '198.51.100.42',
    geo: { city: 'San Francisco', country: 'US' },
    sessionId: 'secret-session-999',
    deviceId: 'dev_secret_123',
    device: { deviceClass: 'tablet', os: 'iPadOS 18', browser: 'Chrome 159', vp: '1376x894', dpr: 2, autoName: 'Personal iPad' },
  };

  // (a) Full uncapped replay matches recorded 12s duration, rate=4, dir=135, startPhase=0.42
  const resFull = await runner.run(ep12s, { mount: false, settleAfterMs: 0 });
  assert.equal(resFull.status, 'done');
  assert.equal(resFull.partial, false);
  assert.equal(resFull.parity, 'full');
  assert.equal(Math.round(playEnd - playStart), 12000, 'must run full 12s, NOT capped at 3s');
  assert.equal(resFull.recordedDurationMs, 12000);
  assert.equal(resFull.replayedDurationMs, 12000);
  assert.equal(resFull.recordedFrames, 720);
  assert.equal(resFull.replayedFrames, 720);
  assert.deepEqual(pathCalls[0], { rate: 4, dir: 135 });
  assert.equal(phaseCalls[0].startPhase, 0.42);
  assert.equal(playOptsSeen.rate, 4);
  assert.equal(playOptsSeen.dir, 135);
  assert.equal(playOptsSeen.startPhase, 0.42);

  // (b) Explicitly capped replay marks partial=true with recorded vs replayed counts
  syncFrames = 180;
  const resCapped = await runner.run(ep12s, { mount: false, settleAfterMs: 0, maxPlayDurationMs: 3000 });
  assert.equal(resCapped.status, 'done');
  assert.equal(resCapped.partial, true);
  assert.equal(resCapped.parity, 'partial');
  assert.equal(Math.round(playEnd - playStart), 3000);
  assert.equal(resCapped.recordedDurationMs, 12000);
  assert.equal(resCapped.replayedDurationMs, 3000);
  assert.equal(resCapped.recordedFrames, 720);
  assert.equal(resCapped.replayedFrames, 180);
  assert.match(resCapped.partialReason, /capped at 3000 ms.*12000 ms/);

  // (c) Hotspot trace preserves 720 frames uncapped and marks partial when capped
  const fullTraces = buildAttendedHotspotTraces([{ ...ep12s, page: 'orbiflow' }], { limit: 4 });
  assert.equal(fullTraces[0].frames, 720);
  assert.equal(fullTraces[0].partial, false);
  assert.equal(fullTraces[0].actions[0].rate, 4);
  assert.equal(fullTraces[0].actions[0].dir, 135);
  assert.equal(fullTraces[0].actions[0].startPhase, 0.42);

  const capTraces = buildAttendedHotspotTraces([{ ...ep12s, page: 'orbiflow' }], { limit: 4, maxFrames: 180 });
  assert.equal(capTraces[0].frames, 180);
  assert.equal(capTraces[0].partial, true);
  assert.equal(capTraces[0].recordedFrames, 720);
  assert.equal(capTraces[0].replayedFrames, 180);

  // (d) tools/repro-episode.mjs sanitization, timeout scaling, URL building, and formatted output
  const cleanEp = sanitizeEpisodeFixture(ep12s);
  assert.equal(cleanEp.ip, undefined);
  assert.equal(cleanEp.geo, undefined);
  assert.equal(cleanEp.sessionId, undefined);
  assert.equal(cleanEp.deviceId, undefined);
  assert.equal(cleanEp.device.autoName, undefined);
  assert.equal(cleanEp.device.deviceClass, 'tablet');

  assert.ok(computeReplayTimeoutMs({ durationMs: 60000 }) >= 90000, 'timeout must scale for 60s episode');
  const url = buildTargetUrl('http://127.0.0.1:8080/index.html', cleanEp, '13144', 'https://api.example');
  assert.match(url, /rate=4/);
  assert.match(url, /dir=135/);

  const report = formatReproReport(1, 1, cleanEp, resCapped, { replayBuildId: 'da31302' });
  assert.match(report, /Build:\s+orig=18d7f19 · replay=da31302.*BUILD MISMATCH/);
  assert.match(report, /View:\s+\*237 · chain · uhp/);
  assert.match(report, /Action:\s+primary=play · expected=\[play\] · executed=\[play\]/);
  assert.match(report, /Original:.*720 frames.*12000 ms/);
  assert.match(report, /Replay:.*180 frames.*3000 ms/);
  assert.match(report, /PARTIAL REPLAY/);
  assert.doesNotMatch(report, /198\.51\.100\.42|San Francisco|secret-session|dev_secret|Personal iPad/);

  // resolvePlaySpec parses hash params directly
  const pSpec = resolvePlaySpec({ urlHash: 'k=3333&rate=8&dir=270&phase=0.25', durationMs: 12000 });
  assert.equal(pSpec.rate, 8);
  assert.equal(pSpec.dir, 270);
  assert.equal(pSpec.startPhase, 0.25);
  assert.equal(pSpec.durationMs, 12000);
});

// ---------------------------------------------------------------------------
// 6. eval-fleet.mjs cold flag forwarding across Chrome, Safari, and trace paths
// ---------------------------------------------------------------------------
function makeFakeBrowserPage({ bootHitchesBeforeReset = 1, bootHitchesDuringSettle = 1, skipEvents = [], traceSkips = 0 } = {}) {
  let resetCalls = 0;
  let coldArgsSeen = [];
  let stateObj = null;

  const makeWindow = () => {
    let anomalies = Array.from({ length: bootHitchesBeforeReset }, () => ({ kind: 'cold-start-hitch' }));
    let currentSkipEvents = skipEvents.slice();
    const w = {
      __evalObs: { longTasks: [], errors: [], gls: [], bootColdStartHitches: 0 },
      performance: {
        timeOrigin: 1000000,
        now: () => 1000,
        mark: () => {},
      },
      orbiflow: {
        state: () => ({ print: 'jets', main: 'pattern', chainGL: true, fluidActive: true, quality: 'high' }),
        fluid: () => ({ dyeRes: 512 }),
        sync: {
          reset: () => {
            resetCalls++;
            if (resetCalls === 1) {
              // Simulate a second boot hitch arriving during the cold settle window before reset #2
              anomalies = Array.from({ length: bootHitchesDuringSettle }, () => ({ kind: 'cold-start-hitch' }));
            } else {
              anomalies = [];
            }
          },
          get: () => ({
            skips: traceSkips || currentSkipEvents.length,
            frames: 120,
            handoverMs: { usual: 1.2, worst: 18.5 },
            clockHz: 60,
            by: 'handover',
            slowFrames: [],
            events: currentSkipEvents,
          }),
        },
        fidelity: {
          reset: () => { /* anomalies cleared by sync.reset simulation above */ },
          get: () => ({
            pops: 0,
            events: [],
            anomalies: anomalies.slice(),
            ghost: { ghostFrames: 0, maxScore: 0, grade: 'none' },
            gpuReady: true,
            grade: 'sharp',
            ppt: 1.0,
            worstPpt: 1.0,
            dyeRes: 512,
          }),
        },
        perf: {
          reset: () => {},
          tier: () => ({ tier: 0, reason: '' }),
          summary: () => ({ stages: {}, counts: {} }),
        },
        skipLog: {
          setPaused: () => {},
          flush: () => null,
        },
      },
    };
    return w;
  };

  stateObj = makeWindow();

  const runInWindow = (fnOrStr, ...args) => {
    const prevWin = globalThis.window;
    const prevPerf = globalThis.performance;
    globalThis.window = stateObj;
    globalThis.performance = stateObj.performance;
    try {
      const fn = typeof fnOrStr === 'function' ? fnOrStr : eval(`(${fnOrStr})`);
      if (args.length && typeof args[0] === 'object' && args[0] !== null && 'cold' in args[0]) {
        coldArgsSeen.push(args[0].cold);
      }
      return fn(...args);
    } finally {
      if (prevWin === undefined) delete globalThis.window;
      else globalThis.window = prevWin;
      globalThis.performance = prevPerf;
    }
  };

  const resetForNavigation = (opts = {}) => {
    resetCalls = 0;
    const prevHitches = stateObj.__evalObs.bootColdStartHitches;
    stateObj = makeWindow();
    if (opts.carryStaleHitches) {
      // Simulate stale __evalObs value to confirm warm run clears it to 0
      stateObj.__evalObs.bootColdStartHitches = prevHitches;
    }
  };

  return {
    get window() { return stateObj; },
    get coldArgsSeen() { return coldArgsSeen; },
    resetForNavigation,
    page: {
      goto: async () => { resetForNavigation(); },
      evaluate: async (fn, arg) => (arg === undefined ? runInWindow(fn) : runInWindow(fn, arg)),
    },
    safari: {
      goto: async () => { resetForNavigation(); },
      evalSync: async (fnOrStr, ...args) => runInWindow(fnOrStr, ...args),
    },
  };
}

test('R1.6: eval-fleet forwards cold flag through Chrome, Safari, and trace paths (2 boot hitches preserved in cold, 0 in warm)', async () => {
  // (a) Chrome adapter: cold preserves 2 injected boot hitches; warm run inherits 0
  {
    const fake = makeFakeBrowserPage({ bootHitchesBeforeReset: 1, bootHitchesDuringSettle: 1 });
    const chromeEval = createChromeEvalAdapter(fake.page);
    await waitForAppReady(chromeEval, { cold: true, settleColdMs: 0, settleWarmMs: 0 });
    const coldState = await collectState(chromeEval);
    assert.equal(coldState.coldStartHitches, 2, 'cold Chrome run must preserve 2 injected boot hitches');
    assert.equal(coldState.anomaliesByKind['cold-start-hitch'], 2);

    // Follow with a clean warm run even if previous hitches existed -> must inherit 0
    fake.resetForNavigation({ carryStaleHitches: true });
    await waitForAppReady(chromeEval, { cold: false, settleColdMs: 0, settleWarmMs: 0 });
    const warmState = await collectState(chromeEval);
    assert.equal(warmState.coldStartHitches, 0, 'clean warm Chrome run must inherit 0 boot hitches');
  }

  // (b) Safari adapter via executeSafariScenario: cold preserves 2, warm inherits 0
  {
    const fake = makeFakeBrowserPage({ bootHitchesBeforeReset: 1, bootHitchesDuringSettle: 1 });
    const coldRes = await executeSafariScenario({
      safari: fake.safari,
      sc: { id: 'tel-3333-uhp-cold', suite: 'telemetry', part: 'Test', label: 'Cold', hash: 'k=3333&chart=uhp&print=jets', cold: true, act: { kind: 'idle', ms: 0 } },
      readyOpts: { settleColdMs: 0, settleWarmMs: 0 },
      performAction: async () => {},
    });
    assert.equal(coldRes.coldStartHitches, 2, 'cold Safari run must preserve 2 injected boot hitches');

    const warmRes = await executeSafariScenario({
      safari: fake.safari,
      sc: { id: 'tel-3333-uhp-warm', suite: 'telemetry', part: 'Test', label: 'Warm', hash: 'k=3333&chart=uhp&print=jets', cold: false, act: { kind: 'idle', ms: 0 } },
      readyOpts: { settleColdMs: 0, settleWarmMs: 0 },
      performAction: async () => {},
    });
    assert.equal(warmRes.coldStartHitches, 0, 'clean warm Safari run must inherit 0 boot hitches');
  }

  // (c) Chrome trace rerun path ALSO forwards cold=true on BOTH evaluated pass and trace pass!
  {
    const fake = makeFakeBrowserPage({
      bootHitchesBeforeReset: 1,
      bootHitchesDuringSettle: 1,
      skipEvents: [{ at: 1200, handedMs: 24, kinds: ['late'] }],
    });
    const listeners = new Map();
    const cdp = {
      on: (ev, fn) => { listeners.set(ev, fn); },
      off: (ev) => { listeners.delete(ev); },
      once: (ev, fn) => { listeners.set(`once:${ev}`, fn); },
      send: async (cmd) => {
        if (cmd === 'Page.getFrameTree') return { frameTree: { frame: { id: 'F-1' } } };
        if (cmd === 'Tracing.end') {
          const onComplete = listeners.get('once:Tracing.tracingComplete');
          listeners.delete('once:Tracing.tracingComplete');
          onComplete?.();
        }
        return {};
      },
    };
    const res = await executeChromeScenario({
      page: fake.page,
      cdp,
      ctx: { newPage: async () => { throw new Error('unexpected'); } },
      sc: { id: 'cold-trace-rerun', suite: 'telemetry', part: 'Test', label: 'Cold trace', hash: 'k=3333&chart=uhp&print=jets', cold: true, act: { kind: 'idle', ms: 0 } },
      cdpTraceDir: '/tmp/unused',
      traceRerun: true,
      readyOpts: { settleColdMs: 0, settleWarmMs: 0 },
      performAction: async () => {},
      writeTraceFile: () => {},
    });
    assert.equal(res.coldStartHitches, 2, 'cold Chrome scenario with trace rerun preserves 2 boot hitches');
    // 2 calls per waitForAppReady x 2 passes (evaluated + trace rerun) = 4 calls, ALL with cold === true!
    assert.equal(fake.coldArgsSeen.length, 4);
    assert.ok(fake.coldArgsSeen.every((c) => c === true), 'cold=true must be forwarded on both evaluated and trace paths');
    assert.equal(createSafariEvalAdapter(fake.safari) instanceof Function, true);
  }
});

// ---------------------------------------------------------------------------
// 7. eval-fleet.mjs skip-aligned trace attribution, companion workload retention, and rerun labeling
// ---------------------------------------------------------------------------
test('R1.7: eval-fleet trace attribution returns ONLY skip-overlapping slice on aligned clock/thread, retains companion workload, and labels reruns explicitly', async () => {
  // (a) Direct alignment & overlap attribution: short overlapping task returned, longer unrelated & foreign-process tasks excluded
  const markName = 'orbiflow:eval-align:run-abc:nav-1';
  const markPerfMs = 1000;
  const markTraceUs = 50_000_000; // 50,000 ms on Chromium monotonic trace clock
  const traceObj = {
    alignment: {
      runId: 'run-abc',
      navigationId: 'nav-1',
      markName,
      markPerfMs,
      frameId: 'FRAME-MAIN',
      rerun: false,
      companionActive: true,
    },
    traceEvents: [
      // Shared performance.mark event establishing offset, pid=100, tid=1, frameId='FRAME-MAIN'
      { name: markName, cat: 'blink.user_timing', ph: 'R', ts: markTraceUs, pid: 100, tid: 1, args: { data: { frame: 'FRAME-MAIN', navigationId: 'nav-1' } } },
      // Short task (6 ms) overlapping skip at perfNow=1200..1224 -> [1204, 1210] ms
      { name: 'ShortSkipTask', cat: 'devtools.timeline', ph: 'X', ts: markTraceUs + 204_000, dur: 6_000, pid: 100, tid: 1, args: { data: { frame: 'FRAME-MAIN' } } },
      // Much longer UNRELATED task (95 ms) at [1800, 1895] ms (nowhere near skip!) -> MUST NOT be offered
      { name: 'LongUnrelatedTask', cat: 'devtools.timeline', ph: 'X', ts: markTraceUs + 800_000, dur: 95_000, pid: 100, tid: 1, args: { data: { frame: 'FRAME-MAIN' } } },
      // Longer task at exact skip time, but on a DIFFERENT process/thread (companion tab) -> MUST NOT be attributed
      { name: 'CompanionTabTask', cat: 'devtools.timeline', ph: 'X', ts: markTraceUs + 202_000, dur: 40_000, pid: 200, tid: 9, args: { data: { frame: 'FRAME-COMPANION' } } },
    ],
  };

  const skipEvents = [{ at: 1200, handedMs: 24, kinds: ['late'] }];
  const align = alignCdpTraceToMark(traceObj);
  assert.equal(align.aligned, true);
  assert.equal(align.processId, 100);
  assert.equal(align.threadId, 1);
  assert.equal(align.frameId, 'FRAME-MAIN');
  assert.equal(align.runId, 'run-abc');
  assert.equal(align.navigationId, 'nav-1');

  const attr = attributeCdpTrace(traceObj, skipEvents);
  assert.equal(attr.aligned, true);
  assert.equal(attr.rerun, false);
  assert.equal(attr.capturedOnEvaluatedPass, true);
  assert.equal(attr.companionActive, true);
  assert.equal(attr.candidates.length, 1, 'ONLY the overlapping task may be returned as a candidate');
  assert.equal(attr.candidates[0].name, 'ShortSkipTask');
  assert.equal(attr.candidates[0].durMs, 6);
  assert.equal(attr.candidates[0].overlapMs, 6);
  assert.equal(attr.candidates[0].alignedStartMs, 1204);
  assert.equal(attr.candidates[0].alignedEndMs, 1210);
  assert.equal(attr.candidates[0].processId, 100);
  assert.equal(attr.candidates[0].threadId, 1);
  assert.equal(attr.candidates[0].frameId, 'FRAME-MAIN');
  assert.equal(attr.candidates[0].runId, 'run-abc');
  assert.equal(attr.candidates[0].navigationId, 'nav-1');

  // summarizeCdpTrace delegates to the same skip-aligned logic
  const summarized = summarizeCdpTrace(traceObj, skipEvents);
  assert.deepEqual(summarized.map((c) => c.name), ['ShortSkipTask']);

  // Empty skips or missing alignment mark must return [] (never unaligned top-10 longest slices)
  assert.deepEqual(summarizeCdpTrace(traceObj, []), []);
  assert.deepEqual(summarizeCdpTrace({ traceEvents: traceObj.traceEvents.slice(1) }, skipEvents), []);

  // (b) End-to-end executeChromeScenario with twoWindows=true:
  //     Verify companion workload stays active during tracing on BOTH evaluated-pass and explicit-rerun modes!
  const runScenarioWithMockCdp = async (traceRerun) => {
    const fake = makeFakeBrowserPage({
      bootHitchesBeforeReset: 0,
      bootHitchesDuringSettle: 0,
      skipEvents: [{ at: 1200, handedMs: 24, kinds: ['late'] }],
    });
    let lastMarkName = null;
    fake.window.performance.mark = (name) => { lastMarkName = name; };
    const origGoto = fake.page.goto;
    fake.page.goto = async (...a) => {
      await origGoto(...a);
      fake.window.performance.mark = (name) => { lastMarkName = name; };
    };

    let companionClosed = false;
    let companionWasClosedAtTraceStart = null;
    const companionPage = {
      isClosed: () => companionClosed,
      goto: async () => {},
      evaluate: async () => {},
      close: async () => { companionClosed = true; },
    };

    const listeners = new Map();
    const cdp = {
      on: (ev, fn) => { listeners.set(ev, fn); },
      off: (ev) => { listeners.delete(ev); },
      once: (ev, fn) => { listeners.set(`once:${ev}`, fn); },
      send: async (cmd) => {
        if (cmd === 'Page.getFrameTree') return { frameTree: { frame: { id: 'FRAME-EVAL' } } };
        if (cmd === 'Tracing.start') {
          companionWasClosedAtTraceStart = companionClosed;
        }
        if (cmd === 'Tracing.end') {
          const onData = listeners.get('Tracing.dataCollected');
          onData?.({
            value: [
              { name: lastMarkName, cat: 'blink.user_timing', ph: 'R', ts: 80_000_000, pid: 77, tid: 3, args: { data: { frame: 'FRAME-EVAL' } } },
              { name: 'ShortSkipTask', cat: 'devtools.timeline', ph: 'X', ts: 80_205_000, dur: 5_000, pid: 77, tid: 3, args: { data: { frame: 'FRAME-EVAL' } } },
              { name: 'LongUnrelatedTask', cat: 'devtools.timeline', ph: 'X', ts: 81_500_000, dur: 110_000, pid: 77, tid: 3, args: { data: { frame: 'FRAME-EVAL' } } },
            ],
          });
          const onDone = listeners.get('once:Tracing.tracingComplete');
          listeners.delete('once:Tracing.tracingComplete');
          onDone?.();
        }
        return {};
      },
    };

    let savedTrace = null;
    const res = await executeChromeScenario({
      page: fake.page,
      cdp,
      ctx: { newPage: async () => companionPage },
      sc: {
        id: 'two-win-fluid',
        suite: 'overnight',
        part: 'Two Windows',
        label: 'Two Windows Test',
        hash: 'k=3333&print=fluid',
        twoWindows: true,
        twoWindowsHash: 'k=*532&chart=globe&print=waves&rate=4',
        act: { kind: 'idle', ms: 0 },
      },
      cdpTraceDir: '/tmp/unused',
      traceRerun,
      readyOpts: { settleColdMs: 0, settleWarmMs: 0 },
      runId: 'run-two-win',
      performAction: async () => {},
      writeTraceFile: (_dir, _id, obj) => { savedTrace = obj; },
    });

    return { res, companionClosed, companionWasClosedAtTraceStart, savedTrace };
  };

  // Evaluated pass tracing (default)
  const evalPass = await runScenarioWithMockCdp(false);
  assert.equal(evalPass.companionWasClosedAtTraceStart, false, 'companion tab MUST remain open during evaluated-pass tracing');
  assert.equal(evalPass.companionClosed, true, 'companion tab closes cleanly in finally after tracing');
  assert.equal(evalPass.res.cdpTraceMeta.rerun, false);
  assert.equal(evalPass.res.cdpTraceMeta.capturedOnEvaluatedPass, true);
  assert.equal(evalPass.res.cdpTraceMeta.companionActive, true);
  assert.equal(evalPass.res.cdpTraceMeta.runId, 'run-two-win');
  assert.equal(evalPass.res.cdpTraceMeta.processId, 77);
  assert.equal(evalPass.res.cdpTraceMeta.threadId, 3);
  assert.equal(evalPass.res.cdpTraceMeta.frameId, 'FRAME-EVAL');
  assert.deepEqual(evalPass.res.topCdpSlices.map((s) => s.name), ['ShortSkipTask']);
  assert.equal(evalPass.savedTrace.alignment.rerun, false);

  // Explicit rerun tracing (--trace-rerun)
  const rerunPass = await runScenarioWithMockCdp(true);
  assert.equal(rerunPass.companionWasClosedAtTraceStart, false, 'companion tab MUST remain open during tracing rerun');
  assert.equal(rerunPass.companionClosed, true, 'companion tab closes cleanly after rerun finishes');
  assert.equal(rerunPass.res.cdpTraceMeta.rerun, true, 'rerun trace must be explicitly labeled rerun: true');
  assert.equal(rerunPass.res.cdpTraceMeta.capturedOnEvaluatedPass, false);
  assert.equal(rerunPass.res.cdpTraceMeta.companionActive, true);
  assert.notEqual(rerunPass.res.cdpTraceMeta.navigationId, rerunPass.res.cdpTraceMeta.evaluatedNavigationId);
  assert.deepEqual(rerunPass.res.topCdpSlices.map((s) => s.name), ['ShortSkipTask']);
  assert.equal(rerunPass.savedTrace.alignment.rerun, true);
});

// ---------------------------------------------------------------------------
// The runner on real timers: its address (?repro= / #repro=), dormant with none, a fetched episode and an inline
// one (until Sun 13 Dec 2026 repro.test.js)
// ---------------------------------------------------------------------------
function makeFakeElement(tag = 'div') {
  const listeners = new Map();
  const children = [];
  const attrs = new Map();
  const classes = new Set();
  const el = {
    tagName: tag.toUpperCase(),
    children,
    className: '',
    textContent: '',
    disabled: false,
    type: '',
    value: '1.5',
    min: '0.2',
    max: '6.0',
    dispatched: [],
    classList: {
      toggle(cls, on) {
        if (on) classes.add(cls);
        else classes.delete(cls);
      },
      contains(cls) { return classes.has(cls); },
    },
    setAttribute(k, v) { attrs.set(k, String(v)); },
    getAttribute(k) { return attrs.get(k) ?? null; },
    appendChild(child) {
      child.parentElement = el;
      children.push(child);
      return child;
    },
    remove() {
      if (el.parentElement) {
        const idx = el.parentElement.children.indexOf(el);
        if (idx >= 0) el.parentElement.children.splice(idx, 1);
        el.parentElement = null;
      }
    },
    getBoundingClientRect() {
      return { left: 10, top: 20, width: 200, height: 200 };
    },
    addEventListener(type, fn) {
      if (!listeners.has(type)) listeners.set(type, []);
      listeners.get(type).push(fn);
    },
    dispatchEvent(ev) {
      el.dispatched.push(ev);
      for (const fn of (listeners.get(ev.type) || []).slice()) fn(ev);
      return true;
    },
    click() {
      el.dispatched.push({ type: 'click' });
    },
    querySelector(sel) {
      if (sel.includes('len2') || sel.includes('input[type="range"]')) return sliderEl;
      return null;
    },
  };
  return el;
}

let sliderEl = null;

function makeFakeDocument() {
  const body = makeFakeElement('body');
  return {
    body,
    createElement(tag) {
      return makeFakeElement(tag);
    },
  };
}

test('repro: parses ?repro= / #repro= params, resolves API origin, and decodes inline episodes', () => {
  const p1 = parseReproParams('?repro=42&api=https://custom.workers.dev/path', '');
  assert.equal(p1.repro, '42');
  assert.equal(p1.api, 'https://custom.workers.dev/path');
  assert.equal(p1.reproAuto, true);
  assert.equal(resolveApiOrigin(p1), 'https://custom.workers.dev');

  const p2 = parseReproParams('', '#k=%2A432&print=jets&repro=99&reproAuto=0&skiplog=http://m5:31089/log');
  assert.equal(p2.repro, '99');
  assert.equal(p2.reproAuto, false);
  assert.equal(resolveApiOrigin(p2), 'http://m5:31089');

  const p3 = parseReproParams('', '#k=3333');
  assert.equal(p3.repro, null);
  assert.equal(resolveApiOrigin(p3), DEFAULT_API_ORIGIN);

  const sample = { id: 7, sig: '*432', print: 'jets', skips: 3, trace: [{ op: 'drag', x0: 0.2, y0: 0.5, x1: 0.8, y1: 0.5 }] };
  const b64url = Buffer.from(JSON.stringify(sample), 'utf8').toString('base64url');
  assert.deepEqual(decodeInlineEpisode(`inline:${b64url}`), sample);
  assert.equal(decodeInlineEpisode('inline:not-valid-base64!!!'), null);
});

test('repro: stays completely dormant when no repro= param is present', () => {
  const doc = makeFakeDocument();
  let fetchCalled = 0;
  let paused = false;
  const runner = createReproRunner({
    location: { search: '', hash: '#k=3333&print=jets' },
    document: doc,
    fetch: async () => { fetchCalled++; return { ok: true, json: async () => ({}) }; },
    skipLog: { setPaused: (v) => { paused = v; } },
  });

  assert.equal(runner.init(), false);
  assert.equal(doc.body.children.length, 0);
  assert.equal(fetchCalled, 0);
  assert.equal(paused, false);
  assert.equal(runner.state().active, false);
});

test('repro: fetches episode, pauses skipLog, mounts .repro-bar, replays trace, and exposes lastResult', async () => {
  const doc = makeFakeDocument();
  const patternEl = makeFakeElement('canvas');
  const surfaceEl = makeFakeElement('canvas');
  const cardsEl = makeFakeElement('section');
  sliderEl = makeFakeElement('input');
  sliderEl.id = 'len2';
  sliderEl.value = '1.5';

  let paused = false;
  let resets = 0;
  let decomposeSet = false;
  const fetchUrls = [];

  const episode = {
    id: 42,
    sig: '*432',
    print: 'jets',
    chart: 'globe',
    skips: 5,
    frames: 120,
    fps: 55,
    hz: 60,
    handoverMaxMs: 18.4,
    device: { autoName: 'Pixel 9 Pro XL · Chrome 158' },
    trace: [
      { op: 'drag', t: 0, dt: 120, x0: 0.2, y0: 0.5, x1: 0.7, y1: 0.4, flick: false, ptr: 'mouse' },
      { op: 'wheel', t: 100, dt: 80, dx: 0, dy: 120, x: 0.5, y: 0.5 },
      { op: 'slide', t: 150, dt: 150, cutId: '2', param: 'len', from: 1.5, to: 2.3 },
    ],
  };

  const runner = createReproRunner({
    location: { search: '', hash: '#k=*432&print=jets&repro=42&reproAuto=0' },
    document: doc,
    requestAnimationFrame: (cb) => setTimeout(() => cb(Date.now()), 2),
    fetch: async (url) => {
      fetchUrls.push(url);
      return { ok: true, status: 200, json: async () => episode };
    },
    skipLog: {
      setPaused: (v) => { paused = v; },
      isPaused: () => paused,
    },
    resetMetrics: () => { resets++; },
    setDecompose: (on) => { decomposeSet = on; },
    getPatternEl: () => patternEl,
    getSurfaceEl: () => surfaceEl,
    getCardsEl: () => cardsEl,
    getSync: () => ({
      skips: 1,
      frames: 90,
      clockHz: 60,
      by: 'handover',
      handoverMs: { usual: 0.8, worst: 6.4 },
      usualMs: 1.5,
      worstMs: 7.2,
      slowFrames: [{ frame: 10, ms: 7.2 }],
      events: [{ handedMs: 6.4 }],
    }),
    getLatency: () => ({ recentFps: 59.3, p95Ms: 16.7, worstMs: 24.9 }),
    getPerfSummary: () => ({
      stages: {
        'fluid.render': { mean: 2.1, p95: 5.5, max: 7.2 },
        'disc.draw': { mean: 0.04, p95: 0.05, max: 0.08 },
      },
    }),
  });

  assert.equal(runner.init(), true);
  assert.equal(paused, true);
  assert.equal(doc.body.children.length, 1);
  assert.equal(doc.body.children[0].className, 'repro-bar');

  // Wait for fetch to settle
  await new Promise((r) => setTimeout(r, 20));
  assert.equal(fetchUrls[0], `${DEFAULT_API_ORIGIN}/api/episodes/42`);
  assert.equal(runner.state().hasEpisode, true);

  const res = await runner.run(episode, { settleAfterMs: 10 });
  assert.equal(res.status, 'done');
  assert.equal(res.id, '42');
  assert.equal(resets, 1);
  assert.equal(decomposeSet, true);
  assert.equal(res.original.skips, 5);
  assert.equal(res.replay.skips, 1);
  assert.equal(res.replay.handoverMaxMs, 6.4);
  assert.deepEqual(res.replay.topStages.map((s) => s.name), ['fluid.render']);
  assert.equal(runner.lastResult(), res);

  // Verify synthetic events were dispatched to pattern & slider
  assert.ok(patternEl.dispatched.some((e) => e.type === 'pointerdown'));
  assert.ok(patternEl.dispatched.some((e) => e.type === 'pointermove'));
  assert.ok(patternEl.dispatched.some((e) => e.type === 'pointerup'));
  assert.ok(patternEl.dispatched.some((e) => e.type === 'wheel'));
  assert.ok(sliderEl.dispatched.some((e) => e.type === 'input'));
  assert.ok(sliderEl.dispatched.some((e) => e.type === 'change'));

  // Close button unmounts .repro-bar
  const closeBtn = doc.body.children[0].children[0].children[1].children[2];
  closeBtn.dispatched.length = 0;
  // Trigger close listener directly via dispatchEvent
  closeBtn.dispatchEvent({ type: 'click' });
  assert.equal(doc.body.children.length, 0);
  assert.equal(runner.state().active, false);
});

test('repro: supports inline episode replay and empty-trace playing fallback', async () => {
  const doc = makeFakeDocument();
  const playBtn = makeFakeElement('button');
  const ep = {
    sig: 'o33',
    print: 'weave',
    chart: 'disc',
    skips: 2,
    playing: true,
    actions: ['play'],
    durationMs: 350,
  };
  const b64url = Buffer.from(JSON.stringify(ep), 'utf8').toString('base64url');
  let playState = false;

  const runner = createReproRunner({
    location: { search: '', hash: `#repro=inline:${b64url}` },
    document: doc,
    autoDelayMs: 10,
    getPlayBtn: () => playBtn,
    getView: () => ({ playing: playState }),
    setPlay: (on) => { playState = !!on; },
    getSync: () => ({ skips: 0, frames: 30, clockHz: 60, by: 'handover', events: [] }),
    getLatency: () => ({ recentFps: 60, p95Ms: 16.7, worstMs: 16.8 }),
    getPerfSummary: () => ({ stages: {} }),
  });

  assert.equal(runner.init(), true);
  // Wait for auto-replay + settle
  const deadline = Date.now() + 3000;
  while (Date.now() < deadline && (!runner.lastResult() || runner.lastResult().status !== 'done')) {
    await new Promise((r) => setTimeout(r, 30));
  }
  const res = runner.lastResult();
  assert.ok(res);
  assert.equal(res.status, 'done');
  assert.equal(res.id, 'inline');
  assert.equal(res.replay.skips, 0);
  assert.ok(playBtn.dispatched.some((e) => e.type === 'click'));
  assert.equal(playState, false);
});

// Control traces include observations of motion, zero-duration starts and stops,
// restarts, menus during motion and unrelated gestures. Exercise each with and
// without a real target, and cover shortened runs as well as whole episodes.
async function runPlayTrace(ep, opts = {}, extra = {}) {
  const vc = makeVirtualClock(10);
  const events = [];
  const buttons = {};
  for (const id of ['views-key', 'print-pick']) {
    let open = false;
    buttons[id] = {
      getAttribute: k => k === 'aria-expanded' ? String(open) : null,
      click() { open = !open; events.push([id, open, vc.now - 20]); },
    };
  }
  let playing = false;
  const runner = createReproRunner({
    now: vc.clock, requestAnimationFrame: vc.raf, setTimeout: vc.setTimeout, clearTimeout: vc.clearTimeout,
    document: { getElementById: id => buttons[id] },
    getPatternEl: () => makeCanvasBox(),
    setPlay(on, conf) { playing = on; events.push(['play', on, vc.now - 20, on ? conf.speed : null]); },
    getView: () => ({ playing }),
    ...extra,
  });
  const result = await runner.run(ep, { mount: false, settleAfterMs: 0, ...opts });
  return { result, events };
}

test('a partial contact alone never supplies a drag, Play or idle interval', async () => {
  for (const [kind, ptr] of [['drag', 'mouse'], ['paint', 'pen'], ['surface-drag', 'touch'], ['drag']]) {
    const canvas = makeCanvasBox();
    const contact = { op: 'pointer-motion', kind, ptr, t: 40, dt: 5200, events: 45, ms: 2, actualMs: 13 };
    for (const hints of [{}, { primaryAction: kind, actions: [kind] }, { playing: true }]) {
      const { result, events } = await runPlayTrace({ ...hints, durationMs: 5250, trace: [contact] }, {}, {
        getPatternEl: () => canvas, getSurfaceEl: () => canvas,
      });
      assert.equal(result.status, 'done');
      assert.equal(result.parity, 'partial');
      assert.match(result.partialReason, /incomplete pointer motion/);
      assert.match(formatReproReport(1, 1, hints, result), /expected=\[\(none\)\] · executed=\[\(none\)\]/);
      assert.deepEqual(result.expectedActions, []);
      assert.deepEqual(result.executedActions, []);
      assert.deepEqual(result.timeline.steps, []);
      assert.equal(result.replayedDurationMs, 0);
      assert.deepEqual(events, []);
      assert.deepEqual(canvas.dispatched, []);
    }
  }
});

test('incomplete contacts leave real actions at their original times and indexes', async () => {
  const motion = { op: 'pointer-motion', kind: 'drag', t: 0, dt: 900, events: 14 };
  const ep = { durationMs: 1000, trace: [
    motion, { op: 'play', t: 50, to: 'on', v: 1 },
    { ...motion, t: 100 }, { op: 'drag', t: 200, dt: 80, ptr: 'pen', x0: 0.2, y0: 0.5, x1: 0.5, y1: 0.4 },
    { op: 'play', t: 450, to: 'off' },
  ] };
  const canvas = makeCanvasBox();
  const { result, events } = await runPlayTrace(ep, {}, { getPatternEl: () => canvas });
  assert.equal(result.parity, 'partial');
  assert.match(result.partialReason, /incomplete pointer motion/);
  assert.deepEqual(result.expectedActions, ['play', 'drag', 'play']);
  assert.deepEqual(result.executedActions, result.expectedActions);
  assert.deepEqual(result.timeline.steps.map(s => [s.index, s.actualStartMs]), [[1, 50], [3, 200], [4, 450]]);
  assert.deepEqual(result.timeline.overlaps, []);
  assert.deepEqual(events, [['play', true, 50, 1], ['play', false, 450, null]]);
  assert.deepEqual(canvas.dispatched.filter(e => e.type === 'pointerdown').map(e => e.pointerType), ['pen']);
  const short = await runPlayTrace(ep, { maxDurationMs: 150 });
  assert.match(short.result.partialReason, /incomplete pointer motion.*cap/);
});

test('legacy gesture approximations remain available and explicitly synthetic', async () => {
  for (const op of ['drag', 'paint', 'surface-drag', 'surface-turn', 'wheel', 'zoom', 'zoom-pinch', 'slide']) {
    const canvas = makeCanvasBox();
    const slider = { ...makeCanvasBox(), min: 0, max: 5, value: 1 };
    const { result } = await runPlayTrace({ durationMs: 24000, primaryAction: op, trace: [] }, {}, {
      getPatternEl: () => canvas, getSurfaceEl: () => canvas, getCardsEl: () => ({ querySelector: () => slider }),
    });
    assert.equal(result.status, 'done', op);
    assert.equal(result.parity, 'partial', op);
    assert.match(result.partialReason, /synthetic .* gesture, no input trace/);
    assert.deepEqual(result.executedActions, [op]);
    assert.ok((op === 'slide' ? slider : canvas).dispatched.length > 0);
  }
  for (const op of ['play', 'idle', 'ambient']) {
    const { result } = await runPlayTrace({ durationMs: 300, primaryAction: op });
    assert.equal(result.parity, 'full', op);
    assert.equal(result.replayedDurationMs, 300);
  }
});

test('Play after a wheel starts at its control edge and finishes at the end of the episode', async () => {
  const ep = { durationMs: 15274, playing: true, primaryAction: 'play', trace: [
    { op: 'wheel', t: 866, dt: 521, dy: 100 },
    { op: 'play', to: 'on', v: 0.45, t: 10369, dt: 0 },
    { op: 'play-motion', t: 10863, kind: 'start', dt: 500 },
  ] };
  const { result, events } = await runPlayTrace(ep);
  assert.equal(result.parity, 'full');
  assert.deepEqual(result.expectedActions, ['wheel', 'play']);
  assert.deepEqual(result.executedActions, result.expectedActions);
  assert.deepEqual(events, [['play', true, 10369, 0.45], ['play', false, 15274, null]]);
  assert.equal(result.replayedDurationMs, 15274);
  assert.equal(result.play.recordedDurationMs, 4905);
  for (const opts of [{ maxDurationMs: 11000 }, { maxPlayDurationMs: 631 }]) {
    const short = await runPlayTrace(ep, opts);
    assert.equal(short.result.parity, 'partial');
    assert.match(short.result.partialReason, /cap/);
    assert.equal(short.result.replayedDurationMs, 11000);
    assert.equal(short.events.at(-1)[1], false);
  }
});

test('Views, Print menu and Play restarts share the recording timeline without replaying diagnostics', async () => {
  const { result, events } = await runPlayTrace({ durationMs: 10288, playing: true, trace: [
    { op: 'views-note', t: 2637, to: 'close' },
    { op: 'play', t: 2637, to: 'on', v: 0.203, dt: 0 },
    { op: 'play-motion', t: 3516, dt: 883 },
    { op: 'print-menu', t: 6224, to: 'open' },
    { op: 'print-menu', t: 7403, to: 'close' },
    { op: 'views-note', t: 7486, to: 'open' },
    { op: 'play-dir-flip', t: 8393 },
    { op: 'play', t: 8393, to: 'on', v: 0.45, dt: 0 },
    { op: 'play', t: 9623, to: 'on', v: 0.45, dt: 0 },
    { op: 'play-motion', t: 10116, dt: 500 },
  ] });
  assert.equal(result.parity, 'full');
  assert.equal(result.replayedDurationMs, 10288);
  assert.equal(result.timeline.maxLatenessMs, 0);
  assert.deepEqual(result.timeline.overlaps, []);
  assert.deepEqual(result.executedActions, ['views-note', 'play', 'print-menu', 'print-menu', 'views-note', 'play', 'play']);
  assert.deepEqual(events, [
    ['views-key', true, 0], ['views-key', false, 2637], ['play', true, 2637, 0.203],
    ['print-pick', true, 6224], ['print-pick', false, 7403], ['views-key', true, 7486],
    ['play', true, 8393, 0.45], ['play', true, 9623, 0.45], ['play', false, 10288, null],
  ]);
});

test('Play off is a stop, a lone motion sample uses episode intent, and real gaps stay visible', async () => {
  const sample = { op: 'play-motion', t: 500, dt: 500 };
  const ep = { durationMs: 1500, trace: [
    { op: 'play', to: 'on', t: 80, v: 1 }, sample, { op: 'play', to: 'off', t: 320 },
  ] };
  const { result, events } = await runPlayTrace(ep);
  assert.equal(result.parity, 'full');
  assert.equal(result.replayedDurationMs, 1500);
  assert.deepEqual(events, [['play', true, 80, 1], ['play', false, 320, null]]);
  for (const playing of [true, false]) {
    const lone = await runPlayTrace({ durationMs: 1500, playing, trace: [sample] });
    assert.deepEqual(lone.result.expectedActions, [playing ? 'play' : 'idle']);
    assert.equal(lone.result.replayedDurationMs, 1500);
    assert.equal(lone.events.length, playing ? 2 : 0);
  }
  const missing = await runPlayTrace({ durationMs: 500, trace: [
    ...ep.trace, { op: 'print-menu', t: 340, to: 'open' }, { op: 'views-note', t: 360, to: 'open' },
    { op: 'print-pause', t: 380, to: 'on' }, { op: 'play', t: 400, to: 'unknown' },
  ] }, {}, { document: null });
  assert.equal(missing.result.status, 'unsupported');
  assert.deepEqual(missing.result.unsupportedOps, ['print-menu', 'views-note', 'print-pause', 'play']);
  assert.deepEqual(missing.result.executedActions, ['play', 'play']);
  assert.deepEqual(missing.result.unsupportedDetails.map(d => d.index), [3, 4, 5, 6]);
  const absent = await runPlayTrace(ep, {}, { setPlay: null });
  assert.equal(absent.result.status, 'unsupported');
});

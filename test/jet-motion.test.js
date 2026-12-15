import test from 'node:test';
import assert from 'node:assert/strict';
import { createJetMotion, dyeShift, LOOK_BYTES, SIDE, PATCH_COUNT, PICTURE_BYTES, PICTURE_COUNT } from '../src/jet-motion.js';
import { reportDetector } from './support/visual-report.js';
import { returnMeasurement } from '../tools/jerk-daily/lib/return-reading.mjs';
import { sanitizeJetMotion } from '../collector/src/jet-motion.js';
import { hasVisualWarning } from '../src/skip-log-history.js';

// All nine samples must show the same eligible pane. Exercise a clean
// ground, a clear screen, bright ink on haze, and mixed coverage.
test('Glow measures the disc interior during movement and at rest using existing pictures', () => {
  const events = [], m = createJetMotion({ emit: (kind, detail) => events.push({ kind, ...detail }) });
  let time = 0;
  function send(tone, { moving = false, incomplete = false, bright = true, count = 9 } = {}) {
    const bytes = new Uint8Array(PICTURE_COUNT * PICTURE_BYTES);
    let pic;
    for (let i = 0; i < PICTURE_COUNT; i++) {
      const t = time + i * 16;
      m.frame(t, 'hyperbolic', !moving, 800, 600, true);
      pic = m.picture(t, !moving, 800, 600, false, incomplete && i === 1 ? null : moving ? 'moving' : 'still');
      for (let j = 0; j < 256; j++) {
        const x = j % 16 - 7.5, y = Math.floor(j / 16) - 7.5;
        const l = x * x + y * y > 39 ? 0 : bright && Math.abs(y) < 1 ? 160 : i < count ? tone : 13;
        const k = i * PICTURE_BYTES + j * 4;
        bytes.fill(l, k, k + 3);
      }
    }
    time += 1100;
    pic.receive(bytes);
  }
  send(40, { incomplete: true });
  assert.equal(m.snapshot().ground, undefined);
  send(13);
  send(21, { moving: true });
  send(24, { count: 7 });
  send(26, { bright: false });
  send(22, { moving: true, count: 8 });
  const first = m.snapshot();
  assert.deepEqual(first.ground, { bursts: 5, raised: 1, moving: 2, raisedMoving: 1, peak: 26 });
  assert.equal(hasVisualWarning({ frames: 45, jetMotion: first }), false);
  send(32);
  send(28, { moving: true });
  const next = m.snapshot();
  assert.deepEqual(next.ground, { bursts: 7, raised: 3, moving: 3, raisedMoving: 2, peak: 32 });
  assert.equal(hasVisualWarning({ frames: 63, jetMotion: next }), true);
  assert.equal(first.ground.raised, 1);
  assert.equal(events.filter(e => e.kind === 'sampled-scene-raised-ground' && e.score === 2).length, 1);
  assert.deepEqual(sanitizeJetMotion(next).ground, next.ground);
  m.reset();
  assert.equal(m.snapshot(), null);
});

function burst(m, { start = 0, stride = 1, skip = -1, change = -1, solver = 'sphere', moving = 0 } = {}) {
  const bytes = new Uint8Array(PICTURE_BYTES * PICTURE_COUNT);
  let last;
  for (let i = 0; i < PICTURE_COUNT; i++) {
    const t = start + i * 1000 / 60, fixed = i >= moving, width = i === change ? 810 : 800;
    m.frame(t, solver, fixed, width, 500, true);
    if (i === skip) continue;
    last = m.picture(t, fixed, width, 500);
    if (!last) continue;
    assert.equal(last.index, i);
    // Colour changes without a luminance ramp. Alpha varies every draw.
    const k = i * PICTURE_BYTES;
    if (stride) bytes[k + 5] = 80 + Math.floor(i / stride);
    bytes[k + 3] = i;
  }
  return () => { if (last?.index === PICTURE_COUNT - 1) last.receive(bytes); };
}

test('a zoomed burst uses alpha for ridge evidence without changing motion or retaining tiles', () => {
  for (const zoom of ['steady', 'crossed', 'ordinary']) {
    const events = [], m = createJetMotion({ emit: (kind, detail) => events.push({ kind, ...detail }) });
    for (let j = 0; j < 2; j++) {
      const bytes = new Uint8Array(PICTURE_COUNT * PICTURE_BYTES);
      for (let i = 0; i < PICTURE_COUNT; i++) {
        const t = j * 1100 + i * 16;
        m.frame(t, 'flat', true, 800, 600, true);
        const enabled = zoom === 'steady' || (zoom === 'crossed' && i !== 1);
        const pic = m.picture(t, true, 800, 600, enabled);
        assert.equal(pic.tile > 0, enabled);
        bytes[i * PICTURE_BYTES + 5] = 80 + i;
        if (!i) bytes[3] = j ? 22 : 16;
        if (i === PICTURE_COUNT - 1) pic.receive(bytes);
      }
    }
    const s = m.snapshot();
    assert.equal(s.picturePairs, 16);
    assert.equal(s.pictureHeld, 0);
    assert.deepEqual(s.fringe, zoom === 'steady' ? { patches: 4608, ridges: 2, peak: 22 } : undefined);
    assert.deepEqual(events.map(e => [e.kind, e.score]), zoom === 'steady' ? [['sampled-scene-fringe', 22]] : []);
  }
});

test('adjacent scene samples distinguish 60, 30 and 15 changes/s, a still picture and a blank one', () => {
  for (const solver of ['sphere', 'flat', 'hyperbolic']) {
    for (const [stride, held, streak, hz] of [[1, 0, 0, 60], [2, 4, 1, 30], [4, 6, 3, 15], [99, 8, 8, 0]]) {
      const m = createJetMotion();
      burst(m, { stride, solver, moving: 4 })();
      const r = m.snapshot();
      assert.equal(r.picturePairs, 8);
      assert.equal(r.pictureHeld, held);
      assert.equal(r.pictureMaxRun, streak);
      assert.equal(r.pictureFixedPairs, 4);
      assert.equal(r.pictureFixedHeld, held / 2);
      assert.equal(r.pictureUnclear, 0);
      assert.equal(Math.round(1000 * (r.picturePairs - held) / r.pictureMs), hz);
      assert.deepEqual(sanitizeJetMotion(r), r);
    }
  }
  const m = createJetMotion();
  burst(m, { stride: 0 })();
  assert.equal(m.snapshot().pictureUnclear, 8);
  assert.equal(m.snapshot().picturePairs, 0);
  assert.equal(m.snapshot().pictureHeld, 0);
});

test('incomplete runs, late reads and resizes never bridge a gap or spend a second burst in one second', () => {
  for (const options of [{ skip: 3 }, { change: 2 }]) {
    const m = createJetMotion();
    burst(m, options)();
    burst(m, { start: 200 })();
    assert.equal(m.snapshot().picturePairs, undefined);
    const old = burst(m, { start: 1100, stride: 2 });
    m.reset();
    burst(m, { start: 1300 })();
    old();
    assert.equal(m.snapshot().picturePairs, undefined);
    burst(m, { start: 2200, stride: 4 })();
    burst(m, { start: 3300, stride: 2 })();
    const r = m.snapshot();
    assert.equal(r.picturePairs, 16);
    assert.equal(r.pictureHeld, 10);
    assert.equal(r.pictureMaxRun, 3);
    assert.equal(r.pictureFixedMs, r.pictureMs);
    assert.equal(r.pictureMs, 266.667);
  }
});

test('scene repeats reach the anomaly stream once per episode, independent of the skip count', () => {
  const events = [];
  const m = createJetMotion({ emit: (kind, detail) => events.push({ kind, ...detail }) });
  burst(m, { stride: 0 })();
  burst(m, { start: 1100, stride: 1 })();
  burst(m, { start: 2200, stride: 99 })();
  assert.equal(events.length, 0);
  burst(m, { start: 3300, stride: 4 })();
  burst(m, { start: 4400, stride: 4 })();
  assert.deepEqual(events, [{ kind: 'sampled-scene-repeat', severity: 'low', source: 'scene',
    t: 3300 + 8000 / 60, zeroFrac: 0.75, streak: 3 }]);
  m.reset();
  burst(m, { start: 5500, stride: 2 })();
  assert.equal(events.length, 2);
  assert.equal(events[1].zeroFrac, 0.5);
});

test('a large sixth change among even draws is distinct from a camera move, a long frame or weak noise', () => {
  for (const mode of ['pulse', 'even', 'camera', 'slow frame', 'noise']) {
    const events = [];
    const m = createJetMotion({ emit: (kind, detail) => events.push({ kind, ...detail }) });
    for (const start of [0, 1100]) {
      const pixels = new Uint8Array(PICTURE_COUNT * PICTURE_BYTES);
      for (let i = 0; i < PICTURE_COUNT; i++) {
        const t = start + i * 16 + (mode === 'slow frame' && i >= 6 ? 32 : 0);
        const fixed = mode !== 'camera' || i !== 6;
        m.frame(t, 'sphere', fixed, 800, 600, true);
        const request = m.picture(t, fixed, 800, 600);
        const value = i + (i >= 6 && mode !== 'even' ? 9 : 0);
        const offset = i * PICTURE_BYTES;
        for (let k = 0; k < PICTURE_BYTES; k += 4) {
          const rgb = (k % 8 ? 100 : 20) + (mode === 'noise' && k > 0 ? 0 : value);
          pixels.fill(rgb, offset + k, offset + k + 3);
        }
        if (i === PICTURE_COUNT - 1) request.receive(pixels);
      }
    }
    const r = m.snapshot();
    assert.equal(r.pictureHeld, 0);
    assert.equal(r.picturePairs, 16);
    assert.equal(events.length, mode === 'pulse' ? 1 : 0, mode);
    if (mode === 'pulse') {
      assert.equal(events[0].kind, 'sampled-scene-pulse');
      assert.equal(events[0].score, 10);
      assert.equal(r.pictureDeltaRuns, 2);
      assert.equal(r.pictureDeltaMedian, 1);
      assert.equal(r.pictureDeltaPeak, 10);
    }
    if (mode === 'camera' || mode === 'slow frame') assert.equal(r.pictureDeltaRuns, undefined);
    assert.deepEqual(sanitizeJetMotion(r), r);
  }
});

test('the summary keeps the burst behind the first pulse alert, regardless of larger absolute changes', () => {
  for (const first of [true, false]) {
    const events = [];
    const m = createJetMotion({ emit: (kind, detail) => events.push([kind, detail.score]) });
    const runs = first ? [[1, 4], [5, 10], [1, 8]] : [[5, 10], [1, 4], [1, 8]];
    for (const [run, [step, peak]] of runs.entries()) {
      const pixels = new Uint8Array(PICTURE_COUNT * PICTURE_BYTES);
      for (let i = 0; i < PICTURE_COUNT; i++) {
        const t = run * 1100 + i * 16;
        m.frame(t, 'sphere', true, 800, 600, true);
        const request = m.picture(t, true, 800, 600);
        const v = i * step + (i >= 6 ? peak - step : 0);
        for (let j = i * PICTURE_BYTES; j < (i + 1) * PICTURE_BYTES; j += 4) {
          pixels.fill(v + (j % 8 ? 100 : 20), j, j + 3);
        }
        if (i === PICTURE_COUNT - 1) request.receive(pixels);
      }
    }
    const r = m.snapshot();
    assert.deepEqual(events, [['sampled-scene-pulse', 4]]);
    assert.deepEqual([r.pictureDeltaRuns, r.pictureDeltaMedian, r.pictureDeltaPeak], [3, 1, 4]);
  }
});

// A known translation of a two-dimensional luminance field. No motion
// vectors from the renderer or solver enter the measurement.
function samples(dx = 0, dy = 0, brightness = 0, count = PATCH_COUNT) {
  return Uint8Array.from({ length: LOOK_BYTES }, (_, i) => {
    const k = Math.floor(i / (SIDE * SIDE));
    if (k >= count) return 0;
    const x = i % SIDE - dx, y = Math.floor(i / SIDE) % SIDE - dy;
    return Math.round(125 + brightness + 45 * Math.sin(x * 0.61 + k) + 51 * Math.cos(y * 0.52 - k));
  });
}

test('known distances in CSS pixels, including fractional, diagonal and stationary dye', () => {
  const a = samples();
  for (const pitch of [1, 2.5, 8]) {
    for (const [dx, dy] of [[0, 0], [1, 0], [0, -2], [2, 3], [-0.2, 0.3]]) {
      const m = dyeShift(a, samples(dx, dy, 10), pitch);
      assert.equal(m.patches, 16);
      assert.ok(Math.abs(m.travelPx / pitch - Math.hypot(dx, dy)) < 0.035);
    }
  }
});

test('blank, one-dimensional, out-of-range and too sparse are all unmeasured', () => {
  const blank = new Uint8Array(LOOK_BYTES);
  const stripe = Uint8Array.from(blank, (_, i) => (i % SIDE) * 8);
  for (const a of [blank, stripe, samples(0, 0, 0, 2)]) assert.equal(dyeShift(a, a, 1), null);
  assert.equal(dyeShift(samples(), samples(4), 1), null);
  assert.equal(dyeShift(samples(), blank, 1), null);
  const sparse = samples(0, 0, 0, 3);
  assert.deepEqual(dyeShift(sparse, sparse, 2), { patches: 3, travelPx: 0 });
});

test('a single window keeps fixed measurements, poor matches and both step clocks separate', () => {
  const m = createJetMotion();
  const frame = (t, clock) => m.frame(t, 'sphere', true, 800, 480, true, clock);
  assert.equal(m.snapshot(), null);
  frame(0, { ms: 80, steps: 4 });
  frame(40, { ms: 0, steps: 0, childMs: 10, childSteps: 1 }).receive(samples());
  frame(140, { ms: 30, steps: 2, childMs: 0, childSteps: 0 }).receive(samples(-1));
  m.interrupt();
  frame(1000);
  frame(1040).receive(new Uint8Array(LOOK_BYTES));
  frame(1140).receive(new Uint8Array(LOOK_BYTES));
  const out = m.snapshot();
  assert.deepEqual(out, {
    v: 1, solver: 'sphere', frames: 6, wallMs: 280,
    clockFrames: 2, clockMs: 140, simMs: 30, steps: 2,
    childFrames: 6, childClockMs: 140, childSimMs: 10, childSteps: 1,
    fixedFrames: 6, pairs: 1, unmatchedPairs: 1, observedMs: 100, travelPx: 3, patches: 16,
    dyeRequests: 4, dyeReads: 4, minShortPx: 480, maxShortPx: 480, travelPct: 0.625,
  });
  assert.deepEqual(sanitizeJetMotion(out), out);
  m.reset();
  assert.equal(m.snapshot(), null);
});

test('scale each valid distance before combining pane sizes, with both pitch clamps and orientations', () => {
  for (const solver of ['flat', 'hyperbolic', 'sphere']) {
    const m = createJetMotion();
    let expected = 0, travel = 0;
    for (const [i, edge] of [120, 320, 800, 1600].entries()) {
      const [w, h] = i % 2 ? [edge, 2 * edge] : [2 * edge, edge];
      const frame = dt => m.frame(i * 1000 + dt, solver, true, w, h, false);
      m.interrupt();
      frame(0);
      const a = frame(40), b = frame(140);
      a.receive(samples()); b.receive(samples(1));
      travel += a.pitch;
      expected += 100 * a.pitch / edge;
      const r = m.snapshot();
      assert.ok(Math.abs(r.travelPct - expected) < 0.00001);
      assert.equal(r.travelPx, travel);
      assert.deepEqual([r.minShortPx, r.maxShortPx, r.observedMs], [120, edge, 100 * (i + 1)]);
      assert.deepEqual(sanitizeJetMotion(r), r);
    }
    assert.notEqual(m.snapshot().travelPct, 100 * travel / 1600);
  }
});

test('pending GPU samples, rejected reads and measured stationary dye stay separate', () => {
  const m = createJetMotion();
  const frame = t => m.frame(t, 'sphere', true, 400, 500, false);
  frame(0);
  frame(40); // No callback on a refused first request.
  frame(140).receive(samples());
  const missing = m.snapshot();
  assert.deepEqual([missing.dyeReads, missing.dyeRequests, missing.pairs, missing.travelPct], [1, 2, 0, undefined]);
  assert.deepEqual(sanitizeJetMotion(missing), missing);
  m.interrupt();
  frame(1000); frame(1040).receive(samples());
  const pending = frame(1140);
  assert.equal(m.snapshot().dyeReads, 2);
  pending.receive(samples());
  const still = m.snapshot();
  assert.deepEqual([still.dyeReads, still.dyeRequests, still.pairs, still.travelPct], [3, 4, 1, 0]);
  assert.deepEqual(sanitizeJetMotion(still), still);
});

test('neither a dye pair nor an RGB burst spans a change of zoom solver, geometry or CSS size', () => {
  for (const change of ['child', 'geometry', 'pane']) {
    const m = createJetMotion();
    for (let i = 0; i < PICTURE_COUNT; ++i) {
      const after = i >= 5;
      const t = 20 * i;
      const sample = m.frame(t, after && change === 'geometry' ? 'flat' : 'sphere', true,
        after && change === 'pane' ? 480 : 500, 800, after && change === 'child');
      sample?.receive(samples(i % 2));
      const pic = m.picture(t, true, 1000, 1600);
      if (after) assert.equal(pic, null, change);
    }
    assert.equal(m.snapshot().pairs, 0);
    assert.equal(m.snapshot().travelPct, undefined);
    assert.equal(m.snapshot().picturePairs, undefined);
  }
});

test('camera motion, resizing, long gaps, solver changes and late GPU results cannot bridge a pair', () => {
  for (const cause of ['motion', 'size', 'gap', 'solver', 'reset', 'missing']) {
    const m = createJetMotion();
    const frame = (t, fixed = true, w = 480, solver = 'flat') => m.frame(t, solver, fixed, w, 800, false);
    frame(0);
    const a = frame(40);
    if (cause !== 'missing') a.receive(samples());
    if (cause === 'motion') frame(60, false);
    if (cause === 'size') frame(70, true, 481);
    if (cause === 'solver') frame(80, true, 480, 'hyperbolic');
    const b = frame(cause === 'gap' ? 350 : 140);
    if (cause === 'reset') { m.reset(); frame(150); }
    b?.receive(samples(1));
    assert.equal(m.snapshot().pairs, 0, cause);
    assert.equal(m.snapshot().clockFrames, 0, cause);
    assert.equal(m.snapshot().unmatchedPairs, 0, cause);
  }
});

test('rapid interruptions and episode boundaries cannot increase readback frequency', () => {
  const m = createJetMotion();
  let looks = 0;
  for (let i = 0; i < 300; ++i) {
    if (!(i % 16)) m.reset();
    const request = m.frame(i * 10, 'flat', i % 12 !== 0, 500, 500, false);
    if (request) looks++;
  }
  assert.ok(looks > 0 && looks <= 6);
});

test('the projected Jets return distinguishes stationary dye, measured travel and unreadable texture', () => {
  const view = { sig: 'x', kind: 'S', chart: 'projdisc', print: 'jets', jetsLook: 'glow', zoom: 1,
    url: '#k=x&chart=projdisc&print=jets&visc=1&tc=c2.1_t2.1' };
  const note = { category: 'visual', symptoms: ['simulation-speed'], text: 'The fluid looks slow.' };
  for (const shift of [0, 1, null]) {
    const jetMotion = createJetMotion();
    const { full, compact } = reportDetector(view, ({ tick }) => {
      const frame = ms => jetMotion.frame(tick(ms), 'sphere', true, 800, 480, true,
        { ms, steps: 1, childMs: ms / 2, childSteps: 1 });
      frame(0);
      frame(40).receive(samples());
      frame(100).receive(shift == null ? new Uint8Array(LOOK_BYTES) : samples(shift));
    }, { frames: 3, jetMotion, action: 'zoom' });
    for (const row of [full, compact]) {
      const reading = returnMeasurement(note, view, [row]);
      assert.equal(row.skips, 0);
      if (shift == null) {
        assert.equal(row.jetMotion.unmatchedPairs, 1);
        assert.equal(reading.episodeId, null);
      } else {
        assert.equal(reading.episodeId, 42);
        assert.match(reading.detail, /sphere · 1 simulated s\/s · zoom solver 0.5 simulated s\/s/);
        assert.ok(reading.detail.includes('dye ' + (shift * 30) + ' CSS px/s over 100 ms'));
      }
      assert.equal(returnMeasurement(note, { ...view, zoom: 2 }, [row]).episodeId, null);
    }
  }
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { createJetMotion, dyeShift, LOOK_BYTES, SIDE, PATCH_COUNT } from '../src/jet-motion.js';
import { sanitizeJetMotion } from '../collector/src/jet-motion.js';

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
  });
  assert.deepEqual(sanitizeJetMotion(out), out);
  m.reset();
  assert.equal(m.snapshot(), null);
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

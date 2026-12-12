// The one rule for how long a moving frame is exposed (src/exposure.js): a box of one step, and above a step size a
// soft end behind it. His words, Fri 11 Dec 2026: "I want things to look smooth at 60 Hz no matter what the speed is";
// "maybe I just need the trailing motion [blur] and not the leading".
import test from 'node:test';
import assert from 'node:assert/strict';
import { SOFT_FROM_PX, SOFT_FULL_PX, softEnd, exposureSteps } from '../src/exposure.js';

test('up to the first step size the exposure is the plain box of one step', () => {
  for (const px of [0, 0.5, 3, 12, SOFT_FROM_PX]) {
    assert.equal(softEnd(px), 0, `${px} px a frame has no soft end`);
    assert.equal(exposureSteps(px), 1, `${px} px a frame is exposed over one step`);
  }
});

test('the soft end grows evenly with the step and is a whole step from the second size on', () => {
  const mid = (SOFT_FROM_PX + SOFT_FULL_PX) / 2;
  assert.ok(Math.abs(softEnd(mid) - 0.5) < 1e-12, 'half way between the two sizes it is half a step');
  assert.equal(softEnd(SOFT_FULL_PX), 1);
  assert.equal(softEnd(10 * SOFT_FULL_PX), 1, 'never longer than a step: the exposure is at most a tent of two');
  assert.equal(exposureSteps(10 * SOFT_FULL_PX), 2);
  let last = 0;
  for (let px = 0; px <= 200; px += 1) {
    const e = softEnd(px);
    assert.ok(e >= last - 1e-12 && e >= 0 && e <= 1, `${px} px: the soft end never falls as the step grows`);
    last = e;
  }
});

test('a shutter of one frame is the plain box at every speed, and a shorter one has no soft end', () => {
  for (const px of [10, 50, 100, 400]) {
    assert.equal(softEnd(px, 1), 0, `shutter 1 at ${px} px`);
    assert.equal(softEnd(px, 0.5), 0, `shutter 0.5 at ${px} px`);
    assert.equal(softEnd(px, 0), 0, `shutter 0 at ${px} px`);
  }
  assert.ok(Math.abs(softEnd(200, 1.25) - 0.25) < 1e-12, 'a shutter of a frame and a quarter allows a quarter of a step');
  assert.equal(softEnd(200, 2), 1);
  assert.equal(softEnd(200, 2.5), 1, 'a longer shutter than two frames asks for no more than the tent');
});

test('the soft end reaches no further back than the picture really came', () => {
  assert.equal(softEnd(100, 2, 0), 0, 'the first moving frame after rest has none');
  assert.ok(Math.abs(softEnd(100, 2, 25) - 0.25) < 1e-12, 'a step four times the one before: a quarter of it');
  assert.equal(softEnd(100, 2, 100), 1, 'a steady slide: all of it');
  assert.equal(softEnd(100, 2, 300), 1, 'a slide that is slowing down: all of it, and no more');
  assert.equal(softEnd(100, 2, NaN), 0, 'a step before that is not a number is taken for rest');
  assert.equal(softEnd(NaN), 0);
  assert.equal(softEnd(-5), 0);
});

test('the two sizes are the ones the measure gave', () => {
  // tools/perf/motion-naturalness.mjs, Sat 12 Dec 2026: the box nearer the motion at 13 to 24 CSS px a frame, level
  // with the tent at 49 to 56, the tent nearer at 100. A change of these is his to decide (DESIGN_PRINCIPLES.md).
  assert.equal(SOFT_FROM_PX, 24);
  assert.equal(SOFT_FULL_PX, 72);
});

test('the page\'s meter never grades an exposed frame worse than the same frame left sharp', async () => {
  // His note of Fri 11 Dec 2026, 20:31, on the Unfold view of 532: "when I spin, I see significant ghosting, but
  // it's not showing up in the telemetry". Exposed over 16 moments the frames came three times nearer the motion
  // (0.36 against 1.01, rms dL*), and the meter's comb term put them at 1.67 against 1.03 for none.
  const { computePerceptualGhosting } = await import('../src/fidelity-math.js');
  const base = { dtMs: 1000 / 60, drawHz: 60, screenHz: 60, dpr: 2, edgeContrast: 0.8 };
  const his = computePerceptualGhosting({ ...base, stepPx: 41.2, blurActive: true, blurTaps: 41.2 / 2.84, blurPasses: 2, blurJitter: false });
  const sharp = computePerceptualGhosting({ ...base, stepPx: 41.2, blurActive: false });
  assert.ok(his.score <= sharp.score + 1e-12, `his case: exposed ${his.score.toFixed(3)} against sharp ${sharp.score.toFixed(3)}`);
  assert.ok(his.score >= 0.40, 'and a comb of moments 2.8 px apart is still counted');
  // the class: every step, every count of moments, one pass and two, jittered and not, both contrasts
  for (const edgeContrast of [0.5, 0.8, 0.9]) for (const stepPx of [2, 6, 9, 12, 19, 24, 41.2, 64, 120, 200]) {
    const none = computePerceptualGhosting({ ...base, edgeContrast, stepPx, blurActive: false }).score;
    for (const blurTaps of [2, 3, 4, 8, 12, 14.5, 16, 36, 48, 96, 240]) for (const blurPasses of [1, 2]) for (const blurJitter of [false, true]) {
      const got = computePerceptualGhosting({ ...base, edgeContrast, stepPx, blurActive: true, blurTaps, blurPasses, blurJitter }).score;
      assert.ok(got <= none + 1e-12, `step ${stepPx}, ${blurTaps} moments, ${blurPasses} pass${blurJitter ? ', jittered' : ''}, contrast ${edgeContrast}: ${got.toFixed(3)} against ${none.toFixed(3)} sharp`);
    }
  }
  // sharp marks over a blurred print are another fault, and keep their own count
  const marks = computePerceptualGhosting({ ...base, stepPx: 41.2, blurActive: true, unblurredMarks: true, blurTaps: 48, blurPasses: 2 });
  assert.ok(marks.score >= sharp.score - 1e-12, 'unblurred marks are graded as before');
});

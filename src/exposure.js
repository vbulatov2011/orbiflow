// exposure.js: how long a moving frame is exposed. One rule for every shutter of the page; its second part, the
// soft end, is so far the flat pane's alone (chain-gl-geom.js, resolveBlurPlan). The globe, the Clocks and the
// Ripples on the sphere, the fluid and the solid of Unfold and Zip keep the plain box at every speed: the need
// was measured in the pane, and the others wait for his word and a measurement of their own (QUEUE.md, item 17).
//
// A frame shows the way the picture came since the frame before: behind the picture and never ahead of it, along
// the path it really took, at evenly spaced moments, averaged as light (DESIGN_PRINCIPLES.md, principle 3). That
// is a box one step long. One step is the shortest exposure that puts a zero on every copy a resting eye would
// hold of a picture that jumps a step a frame; a shorter one leaves the copies, a longer one only softens.
//
// What a box leaves beside those zeros is slow drift and flicker of the detail that lies between them, and it
// grows with the step: at a step of a degree it falls where the eye sees flicker best. So above a step the box
// gets a soft end. It is averaged once more over a fraction of the step, behind it, which makes a trapezoid
// (1 + softEnd) steps long, a tent of two steps at 1. The soft end assumes the picture came the same way before
// the step, so it is never longer than the step before really was.
//
// The two numbers below are measured, not derived (the eye of tools/perf/motion-naturalness.mjs, Sat 12 Dec 2026,
// Chromium at the iPad's size: the rms difference in L* between what a resting eye sees of an ideal shutter and of
// the motion itself). The trial runs that set them put a one-step box against a two-step tent: at 13 to 24 CSS px
// a frame the box was nearer (0.90 against 1.20 on the ring, 0.68 against 0.77 and 0.76 against 0.89 on the
// plane, 1.05 against 1.27 in the half plane); at 49 to 56 the two were level, the better one changing with the
// print; at 100 the tent was nearer (0.74 against 0.98). The final sweep of that day had a step and a half
// between the two, over 29 views. Up to 20 px a frame the box and the step and a half stand within a tenth of
// each other and the tent is the farthest in all six views; from 25 px up the step and a half is nearer than the
// box in 15 of 23 views and within 0.02 of it in six, and the tent is nowhere nearer than the step and a half. So
// the first number has more behind it than the second: no view of the pane faster than 63 px a frame was
// measured (QUEUE.md, item 17). An eye that follows the picture is better off with the shorter exposure at every
// speed, and up to about 60 px a frame it can follow a slide. Both numbers are his to change
// (DESIGN_PRINCIPLES.md, "His to decide").

/** The step, in CSS px a frame, up to which the exposure is the plain box. */
export const SOFT_FROM_PX = 24;
/** The step from which the soft end is a whole step long (the exposure is a tent of two). */
export const SOFT_FULL_PX = 72;

/**
 * The soft end of the exposure of a frame, as a fraction of its step, 0 to 1.
 *   stepPx       the step of this frame, CSS px, at the place the shutter measures its travel
 *   shutter      the motion setting, in frames (2: as long as the rule asks; 1: the plain box; under 1: none)
 *   prevStepPx   the step of the frame before, when the shutter knows it: the soft end reaches no further back
 *                than the picture really came (after rest there is none)
 */
export function softEnd(stepPx, shutter = 2, prevStepPx = Infinity) {
  if (!(stepPx > SOFT_FROM_PX) || !(shutter > 1) || !(prevStepPx > 0)) return 0;
  const byStep = (stepPx - SOFT_FROM_PX) / (SOFT_FULL_PX - SOFT_FROM_PX);
  return Math.max(0, Math.min(1, shutter - 1, byStep, prevStepPx / stepPx));
}

/** The whole length of the exposure, in steps: 1 for the box, up to 2. */
export const exposureSteps = (stepPx, shutter = 2, prevStepPx = Infinity) => 1 + softEnd(stepPx, shutter, prevStepPx);

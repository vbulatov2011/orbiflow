// plan-fluid-step.js — what the fluid's step pays for, by the device, the level and the frame: how often a grid steps,
// how many pressure turns it makes, which advection carries its dye. Each function is a run of decision lines of
// src/fluid-gl-step.js as it stood at BASE, moved word for word (lane B of the levers' wave; the head of
// tools/lib/plan-proof.mjs is how, test/plan-fluid-step.test.js the proof). The engine fills `s`, calls, and carries
// the answer out where the lines were; it keeps every effect, in its order.
//
// The view each lever is handed (the page's step 3, `dev`): 'devNow' is the step's own, the class the old lines called
// gpuClassS and gpuClassNow (the engine makes it once a step, of its GL context's view and the class a call names);
// 'dev' is the engine's view, for a run that reads the two flags alone; 'none' reads no view.
//
// How a line stays the old text: where it read a field of the engine's record (`ctx.gpuHot`), the preamble binds that
// name to `s`, and the field is a plain fact of `s` under its own name. The one change a line may see is the page's:
// a call that reads (a knob, a flag, a child's question) has a name of `s` in its place.

export const BASE = 'df5c945';

/**
 * The sphere's step under a zoom window that covers it: every how many frames its whole grid steps, with how many
 * pressure turns, over what time and with which advection. A tablet or a touch laptop (tabletTouchS, which the
 * window's step reads too) pays less there.
 */
export function sphereStep(dev, s, out) {
  const { isPhone, isTouch } = dev, gpuClassS = dev.gpuClass;
  const { childCoveredS, sphereChildDeep, forceStep, kItersS, dt, stepOpts, kAdvS } = s, ctx = s;
  const tabletTouchS = !isPhone && (gpuClassS === 'tablet_high' || isTouch);
  const tabletSphereCadence = tabletTouchS && childCoveredS;
  const parentStepPeriod = tabletSphereCadence
    ? ((sphereChildDeep || ctx.gpuHot) ? 6 : 4)
    : (sphereChildDeep ? 4 : (childCoveredS ? 2 : 1));
  const runParentSphereStep = !childCoveredS || (ctx.stepCount % parentStepPeriod) === 0 || forceStep;
  const parentSphereIters = (sphereChildDeep || tabletSphereCadence)
    ? Math.min(Number.isFinite(kItersS) ? kItersS : 10, 4)
    : (childCoveredS ? Math.min(Number.isFinite(kItersS) ? kItersS : 10, 6) : kItersS);
  const parentSphereDt = childCoveredS ? Math.min(1 / 15, dt * parentStepPeriod) : dt;
  const parentAdvS = (tabletSphereCadence || (childCoveredS && ctx.gpuHot)) && !(stepOpts && stepOpts.dyeAdvect) ? 'semilag' : kAdvS;
  out.tabletTouchS = tabletTouchS;
  out.tabletSphereCadence = tabletSphereCadence;
  out.runParentSphereStep = runParentSphereStep;
  out.parentSphereIters = parentSphereIters;
  out.parentSphereDt = parentSphereDt;
  out.parentAdvS = parentAdvS;
  return out;
}

export const LEVERS = Object.freeze({
  sphereStep: {
    from: 'src/fluid-gl-step.js:593,614-623',
    dev: 'devNow',
    when: 'frame',
    reads: ['childCoveredS', 'sphereChildDeep', 'forceStep', 'kItersS', 'dt', 'stepOpts', 'stepOpts.dyeAdvect', 'kAdvS', 'gpuHot', 'stepCount'],
    edges: {
      childCoveredS: [false, true],
      sphereChildDeep: [false, true],
      forceStep: [false, true],
      kItersS: [undefined, 3, 4, 5, 6, 7, 14],
      dt: [1 / 240, 1 / 60, 1 / 20],
      stepOpts: [null, {}, { dyeAdvect: 'semilag' }],
      kAdvS: ['maccormack', 'semilag', undefined],
      gpuHot: [false, true],
      stepCount: [0, 1, 2, 3, 4, 5, 6, 7],
    },
    odd: 'the period 1 (617) is chosen only where the window does not cover the sphere, and there neither the test of 618 nor the time step of 622 reads it; and the 10 that stands for a pressure count the knob did not give (620, 621) is under a cap of 4 or 6 wherever it stands: neither decides anything. The reader: a phone is no tabletTouchS, so under a covering window it steps the whole grid every 2nd frame with 6 turns where an iPad steps it every 4th with 4 (in the 2D step the phone is the weaker device)',
  },
});

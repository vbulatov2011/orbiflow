// plan-fluid-step.mjs — the old lines of src/plan-fluid-step.js's levers, as they stood in src/fluid-gl-step.js at
// df5c945 (lane B of the levers' wave).
//
// Each block between `//<<<` and `//>>>` was cut from git by `node tools/lib/plan-proof.mjs cut <file>:<lines>` and is
// never edited: test/plan-fluid-step.test.js sets it against git's lines byte for byte. Around a block stands only what
// makes it a function of the names its lines left free: one parameter, destructured; a `let` for a name the lines
// assign; the return. Loading this file does nothing.

/** The sphere's step under a covering zoom window: its cadence, its pressure turns, its time step, its advection. */
export function sphereStep({ isPhone, gpuClassS, isTouch, childCoveredS, sphereChildDeep, ctx, forceStep, kItersS, dt, stepOpts, kAdvS }) {
  //<<< src/fluid-gl-step.js:593
  const tabletTouchS = !isPhone && (gpuClassS === 'tablet_high' || isTouch);
  //>>>
  //<<< src/fluid-gl-step.js:614-623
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
  //>>>
  return { tabletTouchS, tabletSphereCadence, runParentSphereStep, parentSphereIters, parentSphereDt, parentAdvS };
}

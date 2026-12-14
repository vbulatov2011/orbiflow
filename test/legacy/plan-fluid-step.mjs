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

/** The sphere's pressure turns from the knob, where the call names none and the knob holds a number. */
export function sphereKnobIters({ isPhone, kd, rawK, ctx, kItersS, sg }) {
  //<<< src/fluid-gl-step.js:599-601
      // On phone, fluid.pressureIters defaults to H/E baseIters (10); keep Sphere's native 12 at Tier 0 unless overridden.
      const unchangedPhoneDef = isPhone && kd && !kd.isForced && rawK === kd.def && rawK === ctx.PRESSURE_ITERS;
      if (!unchangedPhoneDef) kItersS = (sg.simFaceRes >= 160 && (!kd || !kd.isForced)) ? Math.min(rawK, 10) : rawK;
  //>>>
  return kItersS;
}

/** The advection the sphere's dye takes as a rule. The old lines ask the knob: `ctx.readKnob` is the cell's. */
export function sphereAdvect({ stepOpts, kdAdvS, sg, ctx }) {
  //<<< src/fluid-gl-step.js:605-608
  const advUnforcedS = !(stepOpts && stepOpts.dyeAdvect) && (!kdAdvS || !kdAdvS.isForced);
  const kAdvS = stepOpts && stepOpts.dyeAdvect
    ? stepOpts.dyeAdvect
    : ((advUnforcedS && (sg.dyeFaceRes || 512) >= 768) ? 'semilag' : ctx.readKnob('fluid.dyeAdvect'));
  //>>>
  return kAdvS;
}

/** How many splats the sphere keeps for its whole grid's next step, in a frame that does not step it. */
export function sphereHeldSplatCap({ tabletSphereCadence }) {
  //<<< src/fluid-gl-step.js:667
    const capPending = tabletSphereCadence ? 8 : 16;
  //>>>
  return capPending;
}

/** Whether the sphere's zoom window sits out the frame in which the whole grid steps. */
export function sphereChildStagger({ sphereChildDeep, runParentSphereStep, ctx, forceStep, playOrPaint, sphereMustStep }) {
  //<<< src/fluid-gl-step.js:693
    const staggerSkipChild = sphereChildDeep && runParentSphereStep && ctx.stepCount > 0 && !forceStep && !(playOrPaint && !ctx.gpuHot) && !sphereMustStep;
  //>>>
  return staggerSkipChild;
}

/** The sphere's zoom window, in a frame it steps: its pressure turns and its advection. */
export function sphereChild({ kItersS, tierNow, tabletTouchS, ctx, mAlpha, gpuClassS, isTouch, sphereZoomGL, kAdvS }) {
  //<<< src/fluid-gl-step.js:699-707
      const childItersS = Math.min(
        Number.isFinite(kItersS) ? kItersS : 10,
        tierNow >= 2
          ? 4
          : (tabletTouchS
              ? ((ctx.lastShut || mAlpha > 0.25 || ctx.gpuHot) ? 4 : 5)
              : (gpuClassS === 'desktop_igpu' || gpuClassS === 'mobile_mid' || gpuClassS === 'mobile_low' || tierNow >= 1 ? 6 : 8)),
      );
      const childAdvectS = (isTouch || tabletTouchS || tierNow >= 1 || sphereZoomGL.dyeRes >= 1024) ? 'semilag' : kAdvS;
  //>>>
  return { childItersS, childAdvectS };
}

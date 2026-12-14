// plan-governor.mjs — the old lines of src/plan-governor.js's levers, as they stand in src/governor.js at df5c945.
//
// Each block between `//<<<` and `//>>>` was cut from git by `node tools/lib/plan-proof.mjs cut <file>:<lines>` and is
// never edited: test/plan-governor.test.js sets it against git's lines byte for byte (`node tools/lib/plan-proof.mjs
// recut test/legacy/plan-governor.mjs` fills every block again). Around a block stands only what makes it a function
// of the names its lines left free: one parameter, destructured; a record for lines that stood inside one; the return.
// Loading this file does nothing.

/**
 * The knobs of a level: tierPreset's body. Its head (line 136) was `tierPreset(tier, { baseIters = 14, isPhone =
 * false } = {})`: the parameter here takes the same names with the same defaults.
 */
export function levelLevers({ tier, baseIters = 14, isPhone = false }) {
  //<<< src/governor.js:137-168
  const iters0 = Number.isFinite(baseIters) && baseIters > 0 ? baseIters : (isPhone ? 10 : 14);
  if (tier === 2 || tier === 1) {
    const t2 = tier === 2;
    return {
      'fluid.pressureIters': t2 ? 5 : 6,
      'fluid.dyeAdvect': 'semilag',
      'fluid.shutterTaps': 4,
      'fluid.stepRate': 1,
      'fluid.drsScale': 1,
      'fluid.displayFilter': t2 ? 'bilinear' : 'catmull',
      'fluid.cuspCadence': t2 ? 'zoom' : 'half',
      // (fewer taps, in two passes as at tier 0: 8 and 9 of them lay 72 moments at equal distances over the step, 6
      // and 7 lay 42. One pass laid 8 or 6: that many copies of the picture, in the middle of the scroll that the
      // quality dropped in. His note of Fri 11 Dec 2026, 17:57: "When the quality setting drops, and the meter flags
      // ghosting, well, this should be fixed")
      'chain.blurPasses': 2,
      'chain.blurTaps': t2 ? 6 : 8,
      'gl3.meshLod': 'coarse',
    };
  }
  return {
    'fluid.pressureIters': iters0,
    'fluid.dyeAdvect': 'maccormack',
    'fluid.shutterTaps': 8,
    'fluid.stepRate': 1,
    'fluid.drsScale': 1,
    'fluid.displayFilter': 'catmull',
    'fluid.cuspCadence': 'auto',
    'chain.blurPasses': 2,
    'chain.blurTaps': 12,
    'gl3.meshLod': 'full',
  };
  //>>>
}

/**
 * The reason of a resolved state: the table at the module's head (lines 171-175) and the field of the record
 * resolveAutoState returned (line 331), which stands here in a record as it stood there.
 */
export function reasons({ autoReason, gpuInfo }) {
  //<<< src/governor.js:171-175
const INITIAL_AUTO_REASONS = {
  desktop_high: 'gpu-desktop-high',
  desktop_igpu: 'gpu-desktop-igpu',
  mobile_low: 'gpu-mobile-low',
};
  //>>>
  const state = {
  //<<< src/governor.js:331
      reason: autoReason || INITIAL_AUTO_REASONS[gpuInfo.gpuClass] || 'init',
  //>>>
  };
  return state;
}

/** The base of the pressure solver's turns where neither the caller nor the knob gives one: resolveBaseIters' last line. */
export function baseIters({ isPhone }) {
  //<<< src/governor.js:216
    return isPhone ? 10 : 14;
  //>>>
}

/** How deep the memory of a hard view goes: the line of recordWorkloadTier between the read of the memory and its write. */
export function learnedTier({ tier, gpuInfo }) {
  //<<< src/governor.js:295
    const nextLearned = Math.min(tier, Math.min(1, gpuInfo.maxTier));
  //>>>
  return nextLearned;
}

/** The reason a release of a held level gives, by class: setTier('auto'), the line before it resolves the state. */
export function releaseReason({ gpuInfo }) {
  //<<< src/governor.js:386
      const autoReason = (gpuInfo.gpuClass === 'mobile_mid' || gpuInfo.gpuClass === 'desktop_igpu') ? 'auto-reset' : null;
  //>>>
  return autoReason;
}

/** A sample's skips, as the window takes them: the lines of sample() between the baseline's save and the ring's write. */
export function skipEvidence({ curBy, effectiveIsTouch, gpuInfo, dShown, dFrames, dClockSkips, dGpuShownSkips, dSkips }) {
  //<<< src/governor.js:459-468
    const byShown = curBy === 'shown';
    const byHandover = curBy === 'handover';
    const touchNow = effectiveIsTouch();
    const isDesktopIgpu = gpuInfo.gpuClass === 'desktop_igpu';
    const allowClock = !byShown && (touchNow || isDesktopIgpu);
    const bucketDenom = byShown ? Math.max(dShown, dFrames) : dFrames;
    const bucketClockSkips = allowClock ? dClockSkips : 0;
    const bucketGpuSkips = byShown
      ? dGpuShownSkips
      : ((touchNow || isDesktopIgpu) ? (byHandover ? Math.max(dSkips, dClockSkips) : dClockSkips) : 0);
  //>>>
  return { byShown, byHandover, touchNow, isDesktopIgpu, allowClock, bucketDenom, bucketClockSkips, bucketGpuSkips };
}

/** Whether the window's skips may trigger: the line of sample() after the window's sums. */
export function windowTrigger({ byShown, touchNow, isDesktopIgpu, byHandover, winClockSkips }) {
  //<<< src/governor.js:486
    const canTrigger = byShown || ((touchNow || isDesktopIgpu) && (byHandover || winClockSkips > 0));
  //>>>
  return canTrigger;
}

/** The share of late frames that steps the level down: the line of sample() after the window's rates. */
export function stepDownRate({ byShown, C, isDesktopIgpu }) {
  //<<< src/governor.js:491
    const stepDownThresh = byShown ? C.STEP_DOWN_SHOWN_RATE : (isDesktopIgpu ? C.STEP_DOWN_IGPU_RATE : C.STEP_DOWN_HANDOVER_RATE);
  //>>>
  return stepDownThresh;
}

/** The lowest level the class may reach now: the two lines of sample() after the share that steps down. */
export function tierCeiling({ gpuSkipRate, C, gpuInfo, isFluid }) {
  //<<< src/governor.js:492-493
    const baseMaxTier = gpuSkipRate >= C.EXTREME_GPU_SKIP_RATE ? gpuInfo.extremeMaxTier : gpuInfo.maxTier;
    const effMaxTier = !isFluid && Number.isFinite(gpuInfo.nonFluidMaxTier) ? Math.min(baseMaxTier, gpuInfo.nonFluidMaxTier) : baseMaxTier;
  //>>>
  return effMaxTier;
}

/** The ceiling of a level taken ahead of motion: the first lines of noteMotion's anticipation. */
export function motionCeiling({ ctx, gpuInfo }) {
  //<<< src/governor.js:575-576
    const maxTierNow = (ctx?.isFluid === false && Number.isFinite(gpuInfo.nonFluidMaxTier))
      ? Math.min(gpuInfo.maxTier, gpuInfo.nonFluidMaxTier) : gpuInfo.maxTier;
  //>>>
  return maxTierNow;
}

/** The level a hard motion is given, and the level wanted ahead of it: noteMotion's lines after the read of its memory. */
export function anticipatedTier({ hardHint, isPhone, effectiveIsTouch, gpuInfo, maxTierNow, ctx, learned }) {
  //<<< src/governor.js:578-580
    const predicted = (hardHint && (isPhone || effectiveIsTouch() || gpuInfo.gpuClass === 'desktop_igpu'))
      ? Math.min(maxTierNow, Math.max(1, ctx.hardTier || 1)) : 0;
    const wantTier = Math.min(maxTierNow, Math.max(learned, predicted));
  //>>>
  return { predicted, wantTier };
}

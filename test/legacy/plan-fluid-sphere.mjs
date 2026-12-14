// plan-fluid-sphere.mjs — the old lines of lane D's levers (src/plan-fluid-sphere.js), as they stand in
// src/fluid-sphere-gl.js and src/fluid-sphere-zoom-gl.js at df5c945.
//
// Each block between `//<<<` and `//>>>` was cut from git by `node tools/lib/plan-proof.mjs cut <file>:<lines>` and is
// never edited: test/plan-fluid-sphere.test.js sets it against git's lines byte for byte. Around a block stands only
// what makes it a function of the names its lines left free: one parameter, destructured; a `let` for a name the lines
// assign; the return. Where the old line hands its value to an effect (a GL call, a texture made), the effect is a
// stand-in here that keeps what it was handed, and that is the lever's value: each such place says so. Loading this
// file does nothing.

/** The sides of a face of the two cubes as the engine is made (the four sizes are handed in as BASE's lines 37-40 had them). */
export function base({ isPhone, SPHERE_SIM_RES_PHONE, SPHERE_SIM_RES_DESKTOP, SPHERE_DYE_RES_PHONE, SPHERE_DYE_RES_DESKTOP }) {
  //<<< src/fluid-sphere-gl.js:100-102
  const BASE_SIM_RES = isPhone ? SPHERE_SIM_RES_PHONE : SPHERE_SIM_RES_DESKTOP;
  let SIM_RES = BASE_SIM_RES;
  const BASE_DYE_RES = isPhone ? SPHERE_DYE_RES_PHONE : SPHERE_DYE_RES_DESKTOP;
  //>>>
  return { BASE_SIM_RES, SIM_RES, BASE_DYE_RES };
}

/** The pressure iterations a step takes where its caller names none. */
export function pressureBase({ isPhone, isHighResTouch }) {
  //<<< src/fluid-sphere-gl.js:116
  const PRESSURE_ITERS = isPhone ? 12 : (isHighResTouch ? 10 : 14);
  //>>>
  return PRESSURE_ITERS;
}

/** How many surfaces' baked fold tables the engine keeps. */
export function caches({ isPhone }) {
  //<<< src/fluid-sphere-gl.js:714
  const MAX_FOLD_CACHE = isPhone ? 2 : 4;
  //>>>
  return MAX_FOLD_CACHE;
}

/**
 * The side of the shutter's map that the warm step makes where none is made yet. The line hands it to ensureTentFbo,
 * which makes the texture: here no map is made yet, and the stand-in keeps what it is handed.
 */
export function warmShutterMapSide({ isPhone }) {
  const tentTmpFbo = null;
  let handed;
  const ensureTentFbo = (side) => { handed = side; };
  //<<< src/fluid-sphere-gl.js:817
      if (!tentTmpFbo) ensureTentFbo(isPhone ? 512 : 1024);
  //>>>
  return handed;
}

/** The side of a face of the velocity cube for a surface, at its change (setDomain). */
export function simFaceRes({ lowTier, isPhone, isTouch, glGpuClass, G, BASE_SIM_RES }) {
  //<<< src/fluid-sphere-gl.js:1208-1212
      const hiDesk = !lowTier && !isPhone && !isTouch && glGpuClass === 'desktop_high';
      const hiTabSim = !lowTier && !isPhone && glGpuClass === 'tablet_high';
      const wantSimRes = !lowTier && G >= 24
        ? (isPhone ? 96 : (hiDesk ? 208 : (hiTabSim && G >= 60 ? 144 : 160)))
        : (!lowTier && G >= 4 ? (isPhone ? 80 : (hiDesk ? 160 : 128)) : BASE_SIM_RES);
  //>>>
  return wantSimRes;
}

/** Whether this step is one of those left out under motion or at a lower level, and what the step reads of that. */
export function stepCadence({ surrogateOn, playOrPaint, motionAlpha, tier, zooming, swipeFast, gpuClassNow }) {
  //<<< src/fluid-sphere-gl.js:1276-1277
      const mAlpha = surrogateOn && !playOrPaint && Number.isFinite(motionAlpha) ? Math.max(0, Math.min(1, motionAlpha)) : 0;
      const tierNow = Number.isFinite(tier) ? Math.max(0, Math.round(tier)) : 0;
  //>>>
  //<<< src/fluid-sphere-gl.js:1279-1289
      const isZooming = !!zooming;
      const isSwipeFast = !isZooming && !playOrPaint && !!swipeFast;
      const strong = gpuClassNow === 'desktop_high' || gpuClassNow === 'tablet_high';
      const disableTier0Surrogate = strong && tierNow === 0;
      // (A globe that stands or goes slowly takes every step of its flow at tier 1 too on a tablet and a strong desktop,
      // as the plane does: the flow stood still in every second frame from the one that the quality fell in, and that
      // is seen, as its smaller ink is not. His note of Fri 11 Dec 2026, 17:57: "Maybe the quality should drop gradually".)
      const surrogateActive = surrogateOn && !isZooming && !playOrPaint && (
        (!disableTier0Surrogate && (mAlpha > 0.28 || (isSwipeFast && mAlpha > 0.15)))
        || tierNow >= (strong ? 2 : 1)
      );
  //>>>
  return { mAlpha, tierNow, disableTier0Surrogate, surrogateActive };
}

/** The pressure iterations of this step. */
export function stepIters({ pressureIters, PRESSURE_ITERS, surrogateActive, isPhone, tierNow, gpuClassNow, playOrPaint }) {
  //<<< src/fluid-sphere-gl.js:1308-1316
      let iters = Number.isFinite(pressureIters) && pressureIters >= 1 ? Math.round(pressureIters) : PRESSURE_ITERS;
      if (surrogateActive && pressureIters === undefined) iters = Math.min(iters, 6);
      if (isPhone && pressureIters === undefined && (tierNow >= 1 || gpuClassNow === 'mobile_low' || playOrPaint)) {
        iters = Math.min(iters, tierNow >= 2 ? 5 : (tierNow >= 1 || gpuClassNow === 'mobile_low' ? 6 : 8));
      }
      if ((gpuClassNow === 'tablet_high' || gpuClassNow === 'desktop_igpu' || gpuClassNow === 'mobile_mid' || gpuClassNow === 'mobile_low')
        && tierNow >= 1 && pressureIters === undefined) {
        iters = Math.min(iters, tierNow >= 2 ? 6 : 8);
      }
  //>>>
  return iters;
}

/** How the dye is carried in this step. */
export function dyeAdvection({ isPhone, dyeAdvect, tierNow, gpuClassNow, mAlpha, SIM_RES, playOrPaint, DYE_RES, surrogateOn, disableTier0Surrogate }) {
  //<<< src/fluid-sphere-gl.js:1317-1318
      const phoneSemilag = isPhone && !dyeAdvect && (tierNow >= 1 || gpuClassNow === 'mobile_low' || mAlpha > 0.20 || SIM_RES >= 96 || playOrPaint);
      const advMode = (dyeAdvect === 'semilag' || phoneSemilag || (DYE_RES >= 768 && !dyeAdvect) || (surrogateOn && !disableTier0Surrogate && mAlpha > 0.35 && !dyeAdvect)) ? 'semilag' : 'maccormack';
  //>>>
  return advMode;
}

/** Whether this step leaves out making the velocity symmetric again. */
export function velSyncSkip({ surrogateOn, disableTier0Surrogate, mAlpha }) {
  //<<< src/fluid-sphere-gl.js:1320
      const skipSyncVel = surrogateOn && !disableTier0Surrogate && mAlpha > 0.28;
  //>>>
  return skipSyncVel;
}

/** The side of a face of the dye cube, asked again in every drawn frame. */
export function dyeFaceRes({ curLowTier, isPhone, isTouch, glGpuClass, tier, G, Gs, wPx, BASE_DYE_RES }) {
  //<<< src/fluid-sphere-gl.js:1491-1494
      const hiDesk = !curLowTier && !isPhone && !isTouch && glGpuClass === 'desktop_high' && (tier || 0) <= 1;
      // (a tablet gives up a third of its ink's size at tier 1: 0.7 % of the picture's sharpness, and half of what it costs)
      const hiTablet = !curLowTier && !isPhone && glGpuClass === 'tablet_high' && (tier || 0) === 0 && G < 60;
      const wantDyeRes = ((hiDesk || hiTablet) && Gs.chartId !== 2 && G >= 2 && (wPx || 0) >= 900) ? 768 : BASE_DYE_RES;
  //>>>
  return wantDyeRes;
}

/**
 * Whether a moving frame's moments are averaged in linear light. The line hands the value to gl.uniform1f, where the
 * program has the uniform: here it has, and the stand-in keeps what the call is handed.
 */
export function linearLight({ isPhone, dark }) {
  const u = { uLinearLight: 'the uniform' };
  let handed;
  const gl = { uniform1f: (where, value) => { handed = value; } };
  //<<< src/fluid-sphere-gl.js:1524-1529
        // A moving frame's moments are averaged in linear light, each coloured first, on the dark ground: there the
        // averaged dye kept 77 to 85 % of the light at Play x16 and this keeps 99 to 104 % (the pixel measure of Sat
        // 12 Dec 2026). On the light ground the averaged dye already keeps it (0.996 to 1.009), and the same measure
        // read the linear average no better there (the Jets 1.36 -> 1.67, the plain fluid 0.60 -> 0.61), so it stays
        // as it was. Not on a phone yet either: a colouring for every moment of every pixel, unmeasured on one.
        if (u.uLinearLight != null) gl.uniform1f(u.uLinearLight, (isPhone || !dark) ? 0.0 : 1.0);
  //>>>
  return handed;
}

/** The moments of the moving sphere's two-pass shutter in this frame (the helper is the first block, as git has it). */
export function shutterMoments({ canTentChart, travelPx, isPhone, tier }) {
  //<<< src/fluid-sphere-gl.js:78-89
// The two passes of the moving sphere's shutter: n2 = n1 + 1 moments over the step, each filled with n1 (render,
// below), so `effective` = n1 * n2 moments stand evenly along it: 30 to 90, 30 or 56 on a phone or a lower tier.
function chooseSphereFluidTentPlan(travelPx, lowBlur = false) {
  if (!(travelPx >= 0.35)) return null;
  let n1 = 5;
  if (lowBlur) {
    if (travelPx >= 14) n1 = 7;
  } else if (travelPx >= 18) n1 = 9;
  else if (travelPx >= 9) n1 = 8;
  else if (travelPx >= 4) n1 = 6;
  return { n1, n2: n1 + 1, effective: n1 * (n1 + 1) };
}
  //>>>
  //<<< src/fluid-sphere-gl.js:1561
        const plan = canTentChart ? chooseSphereFluidTentPlan(travelPx, isPhone || tier >= 1) : null;
  //>>>
  return plan;
}

/** The side of the map the first pass of the moving sphere's shutter paints into, in a frame. */
export function shutterMapSide({ isPhone }) {
  //<<< src/fluid-sphere-gl.js:1565
        const tmpSide = isPhone ? 512 : 1024;
  //>>>
  return tmpSide;
}

/**
 * The moments of a short turn of the globe exposed directly. The block opens the `if` whose body goes on in the engine
 * (the turn's two matrices): the brace after it is this function's.
 */
export function directMoments({ plan, sLen, globe, travelPx, directTaps }) {
  //<<< src/fluid-sphere-gl.js:1566-1570
        // The display program is already available on the first drag.
        // A short turn fits into it at <= 0.75 CSS px between moments,
        // with no resampling through a lower-resolution intermediate.
        if (plan && sLen > 1e-6 && globe && travelPx <= 6) {
          directTaps = Math.max(4, Math.ceil(travelPx / 0.75));
  //>>>
  }
  return directTaps;
}

/** The moments of the one-pass shutter, and whether they are jittered, when Peirce's chart slides. */
export function peirceTaps({ Gs, peirceTravelPx, isPhone, nTaps, dispTaps, dispNoJit }) {
  //<<< src/fluid-sphere-gl.js:1631-1634
        if (Gs.chartId === 2 && peirceTravelPx > 0.35) {
          const cap = isPhone ? 24 : 64;
          dispTaps = Math.max(nTaps, Math.min(cap, Math.ceil(peirceTravelPx / 1.35)));
          dispNoJit = (peirceTravelPx / dispTaps) <= 1.8;
  //>>>
  }
  return { dispTaps, dispNoJit };
}

/** The finer window's grids as it is made (src/fluid-sphere-zoom-gl.js). */
export function zoomBase({ simRes, dyeRes, isPhone }) {
  //<<< src/fluid-sphere-zoom-gl.js:432-434
  const SIM_RES = Number.isFinite(simRes) && simRes >= 96 ? Math.round(simRes) : (isPhone ? 128 : 192);
  const DYE_RES = Number.isFinite(dyeRes) && dyeRes >= 256 ? Math.round(dyeRes) : (isPhone ? 512 : 1024);
  const PRESSURE_ITERS = isPhone ? 8 : 10;
  //>>>
  return { SIM_RES, DYE_RES, PRESSURE_ITERS };
}

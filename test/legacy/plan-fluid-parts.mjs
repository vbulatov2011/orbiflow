// plan-fluid-parts.mjs — the old lines of lane E's levers (src/plan-fluid-parts.js), as they stand at df5c945 in
// src/fluid-hyp-zoom-gl.js, src/fluid-zoom-gl.js, src/fluid-cusp-gl.js, src/fluid-gl-cusps.js and src/fluid-bloom-gl.js.
//
// Each block between `//<<<` and `//>>>` was cut from git by `node tools/lib/plan-proof.mjs cut <file>:<lines>` and is
// never edited: test/plan-fluid-parts.test.js sets it against git's lines byte for byte. Around a block stands only
// what makes it a function of the names its lines left free: one parameter, destructured; the return. Loading this
// file does nothing.

/** The hyperbolic zoom window's sizes, made with the window (createFluidHypZoomGL). */
export function hypZoomBase({ isPhone, tabletHigh, gpuClass, simRes, dyeRes }) {
  //<<< src/fluid-hyp-zoom-gl.js:499-504
  const isTabletHigh = !isPhone && (tabletHigh || gpuClass === 'tablet_high');
  const SIM_RES = Number.isFinite(simRes) && simRes >= 64 ? Math.round(simRes) : (isPhone ? 128 : (isTabletHigh ? 144 : 192));
  const BASE_DYE_RES = Number.isFinite(dyeRes) && dyeRes >= 256 ? Math.round(dyeRes) : (isPhone ? 512 : (isTabletHigh ? 768 : 1024));
  let DYE_RES = BASE_DYE_RES;
  const PRESSURE_ITERS = isPhone ? 8 : 10;
  const MAX_FOLD_STEPS = isPhone ? 28 : 40;
  //>>>
  //<<< src/fluid-hyp-zoom-gl.js:512
  const anchorRes = isPhone ? SIM_RES : Math.min(isTabletHigh ? 256 : 512, BASE_DYE_RES);
  //>>>
  return { isTabletHigh, SIM_RES, BASE_DYE_RES, DYE_RES, PRESSURE_ITERS, MAX_FOLD_STEPS, anchorRes };
}

/** What the hyperbolic window's gate is given in a frame (syncWindow): the high-wall piece's times, the thresholds. */
export function hypGateTimes({ domain, enterPpt, ENTER_PPT, exitPpt, EXIT_PPT, minDwellS, exitCooldownS }) {
  //<<< src/fluid-hyp-zoom-gl.js:780-785
      const wallCountDom = Array.isArray(domain.walls) ? domain.walls.length : 0;
      const highWall = wallCountDom >= 12;
      const effEnterPpt = Number.isFinite(enterPpt) ? enterPpt : ENTER_PPT;
      const effExitPpt = Number.isFinite(exitPpt) ? exitPpt : EXIT_PPT;
      const effMinDwell = highWall ? Math.max(minDwellS, 2.0) : minDwellS;
      const effExitCooldown = highWall ? Math.max(exitCooldownS, 2.5) : Math.max(exitCooldownS, 1.0);
  //>>>
  return { wallCountDom, highWall, effEnterPpt, effExitPpt, effMinDwell, effExitCooldown };
}

/** Whether the hyperbolic window may shrink in the half-plane without its hysteresis (syncWindow). */
export function hypWindowShrink({ isUhp, wantHalfR, curHalfR }) {
  //<<< src/fluid-hyp-zoom-gl.js:819-822
      // Going fullscreen on a portrait phone can otherwise leave a window
      // sized for the old square pane. In the half-plane, let it shrink
      // after two scale steps, still leaving a full step of hysteresis.
      const resizedUhp = isUhp && wantHalfR < curHalfR * 2 ** (-2 / 6);
  //>>>
  return resizedUhp;
}

/** A tablet's deep rest (syncWindow): a rule with memory; stillFrames and deepRest1024 come in as the last answers. */
export function hypZoomFrameNext({ isTabletHigh, dyeOnly, highWall, forceFadeOut, zoom, cameraStill, sameDomain, sameFamily, stillFrames, deepRest1024 }) {
  //<<< src/fluid-hyp-zoom-gl.js:831-840
      if (isTabletHigh && !dyeOnly && !highWall && !forceFadeOut && zoom >= 2.0 && cameraStill) {
        stillFrames++;
      } else {
        stillFrames = 0;
      }
      if (!isTabletHigh || dyeOnly || highWall || forceFadeOut || zoom < 1.75 || !(sameDomain || sameFamily)) {
        deepRest1024 = false;
      } else if (stillFrames >= 8 && zoom >= 2.0) {
        deepRest1024 = true;
      }
  //>>>
  return { stillFrames, deepRest1024 };
}

/** The ink grid the hyperbolic zoom window wants in a frame (syncWindow). */
export function hypZoomDyeRes({ isTabletHigh, deepRest1024, BASE_DYE_RES, maxDyeRes, highWall, isPhone, isUhp, dyeOnly, zoom, DYE_RES }) {
  //<<< src/fluid-hyp-zoom-gl.js:842-851
      // Cap hyperbolic child dyeRes on high-wall domains (e.g. 333333 with 18 walls), tablet_high (768 default, 1024 only deeply zoomed at rest),
      // or non-UHP low zoom (< 1.45) so 2560^2 RGBA16F passes never blow the frame budget while preserving sharpness.
      let targetDyeRes = isTabletHigh ? (deepRest1024 ? Math.max(BASE_DYE_RES, 1024) : BASE_DYE_RES) : BASE_DYE_RES;
      if (Number.isFinite(maxDyeRes) && maxDyeRes >= 256) targetDyeRes = Math.min(targetDyeRes, Math.round(maxDyeRes));
      if (highWall) {
        targetDyeRes = Math.min(targetDyeRes, 1280);
      } else if (!isPhone && !isUhp && !dyeOnly && BASE_DYE_RES > 1536) {
        if (zoom < 1.45) targetDyeRes = Math.min(targetDyeRes, 1536);
        else if (zoom < 1.60) targetDyeRes = Math.min(targetDyeRes, DYE_RES);
      }
  //>>>
  return targetDyeRes;
}

/** Whether the anchor copy of the parent's ink is made again in this step (step, onBeforeDyeAnchor). */
export function hypAnchorCadence({ anchorDirty, isTabletHigh, iters, anchorTick }) {
  //<<< src/fluid-hyp-zoom-gl.js:951
            if (anchorDirty || (!isTabletHigh && iters > 4) || (anchorTick & 1) === 0) {
  //>>>
    return true;
  }
  return false;
}

/** The flat zoom window's sizes, made with the window (createFluidZoomGL). */
export function flatZoomBase({ isPhone, dyeRes }) {
  //<<< src/fluid-zoom-gl.js:360-363
  const SIM_RES = isPhone ? 128 : 256;
  const DYE_RES = Number.isFinite(dyeRes) && dyeRes >= 256 ? Math.round(dyeRes) : 1024;
  const DYE_PER_SIM = DYE_RES / SIM_RES;
  const PRESSURE_ITERS = isPhone ? 6 : 8;
  //>>>
  return { SIM_RES, DYE_RES, DYE_PER_SIM, PRESSURE_ITERS };
}

/** The sizes of each cusp's solver, made with the solver (createFluidCuspGL). */
export function cuspBase({ isPhone, gpuClass }) {
  //<<< src/fluid-cusp-gl.js:471-476
  // Isotropic velocity grid: dx = 1/SIM_W === (Y_MAX - Y_MIN)/SIM_H = dy
  const SIM_W = isPhone ? 32 : 64;
  const SIM_H = isPhone ? 128 : 256;
  const DYE_W = isPhone ? 128 : (gpuClass === 'desktop_high' ? 512 : 256);
  const DYE_H = isPhone ? 256 : (gpuClass === 'desktop_high' ? 1024 : 512);
  const PRESSURE_ITERS = isPhone ? 6 : 8;
  //>>>
  return { SIM_W, SIM_H, DYE_W, DYE_H, PRESSURE_ITERS };
}

/** The rate of the cusps' solvers in a frame (readCuspCadence, after its first line, which reads the knob). */
export function cuspCadence({ raw, optsObj, isTouch, activeMovingTouch, cuspCount, isPhone, gpuHot }) {
  //<<< src/fluid-gl-cusps.js:207-213
  const base = (raw === 'half' || raw === 'zoom' || raw === 'off') ? raw : 'auto';
  const playOrPaint = !!(optsObj && (optsObj.playing || optsObj.painting));
  const touchOn = !playOrPaint && (optsObj && 'movingTouch' in optsObj ? !!(isTouch && optsObj.movingTouch) : activeMovingTouch);
  if (touchOn && base === 'auto') return 'half';
  const fastPan = !playOrPaint && !!(optsObj && (optsObj.swipeFast || (Number.isFinite(optsObj.motionAlpha) && optsObj.motionAlpha >= 0.35)));
  if (base === 'auto' && cuspCount >= 2 && (isPhone || fastPan || (gpuHot && !playOrPaint))) return 'half';
  return base;
  //>>>
}

/** Whether cusp ci fills the picture (isCuspZoomed, past its first test): a rule with memory, state.zoomed[ci]. */
export function cuspZoomedNext({ state, ci }) {
  //<<< src/fluid-gl-cusps.js:218-221
  const prev = !!(state.zoomed && state.zoomed[ci]);
  const next = prev
    ? (state.visCov60[ci] >= 0.40 && state.visMaxS[ci] >= 2.6)
    : (state.visCov60[ci] >= 0.55 && state.visMaxS[ci] >= 3.2);
  //>>>
  return next;
}

/**
 * The bloom's mip sizes for a new size (createFluidBloomPass's ensureFbos): the call of 227, and the function it called
 * as it stood (119-137, its body; its first line and its end, which a block may not hold inside a function since they
 * say `export`, are written around it with the same parameters and defaults). The plan moved that function whole.
 */
export function bloomMips({ wPx, hPx, isPhone, isTouch }) {
  const computeBloomMipSizes = (wPx, hPx, isPhone = false, isTouch = false) => {
  //<<< src/fluid-bloom-gl.js:119-137
  let w0 = Math.max(1, wPx >> 1);
  let h0 = Math.max(1, hPx >> 1);
  const maxMip0 = isPhone ? 256 : (isTouch ? 512 : 0);
  if (maxMip0 > 0) {
    const m = Math.max(w0, h0);
    if (m > maxMip0) {
      const s = maxMip0 / m;
      w0 = Math.max(1, Math.round(w0 * s));
      h0 = Math.max(1, Math.round(h0 * s));
    }
  }
  const sizes = [{ w: w0, h: h0 }];
  for (let i = 1; i < 4; i++) {
    sizes.push({
      w: Math.max(1, sizes[i - 1].w >> 1),
      h: Math.max(1, sizes[i - 1].h >> 1),
    });
  }
  return sizes;
  //>>>
  };
  //<<< src/fluid-bloom-gl.js:227
    const sizes = computeBloomMipSizes(wPx, hPx, isPhone, isTouch);
  //>>>
  return sizes;
}

/** Which of its mips the bloom runs in a frame (endAndComposite). */
export function bloomSingleMip({ levels, fast, isPhone, mAlpha, isTouch, outW, outH, mips }) {
  //<<< src/fluid-bloom-gl.js:286-290
      const baseLevels = Number.isFinite(levels) ? Math.max(1, Math.min(4, Math.round(levels))) : 4;
      const singleMip = Boolean(fast) || (isPhone && mAlpha > 0.25) || (!isPhone && isTouch && mAlpha > 0.35 && outW * outH > 2.0e6);
      const activeLevels = singleMip ? 1 : (mAlpha > 0.35 ? Math.min(2, baseLevels) : baseLevels);
      const startIdx = (mips[0].w > 640 || mips[0].h > 640) ? 1 : 0;
      const endIdx = Math.min(4, startIdx + activeLevels);
  //>>>
  return { baseLevels, singleMip, activeLevels, startIdx, endIdx };
}

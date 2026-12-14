// plan-fluid.mjs — the old lines of src/plan-fluid.js's levers, as they stood at df5c945 in src/fluid-gl.js,
// src/fluid-quality.js and src/fluid-gl-programs.js (lane A of the levers' wave).
//
// Each block between `//<<<` and `//>>>` was cut from git by `node tools/lib/plan-proof.mjs cut <file>:<lines>` and is
// never edited: test/plan-fluid.test.js sets it against git's lines byte for byte. Around a block stands only what
// makes it a function of the names its lines left free: one parameter, destructured; a `let` for a name the lines
// assign; the return. Loading this module does nothing (Node runs every file under test/ as a test).

/** The engine's sizes at its making, before it holds a class (createFluidGL's head). */
export function base({ isPhone, SPHERE_SIM_RES_PHONE, SPHERE_SIM_RES_DESKTOP, SPHERE_DYE_RES_PHONE, SPHERE_DYE_RES_DESKTOP }) {
  //<<< src/fluid-gl.js:89
  const BASE_SIM_RES = isPhone ? 128 : 160;
  //>>>
  //<<< src/fluid-gl.js:91
  const DYE_RES_FLAT = isPhone ? 256 : 512;
  //>>>
  //<<< src/fluid-gl.js:93-96
  const SPHERE_SIM_FACE_RES = isPhone ? SPHERE_SIM_RES_PHONE : SPHERE_SIM_RES_DESKTOP;
  const SPHERE_DYE_FACE_RES = isPhone ? SPHERE_DYE_RES_PHONE : SPHERE_DYE_RES_DESKTOP;
  const PRESSURE_ITERS = isPhone ? 10 : 14;
  const MAX_FOLD_STEPS = isPhone ? 28 : 40;
  //>>>
  return { BASE_SIM_RES, DYE_RES_FLAT, SPHERE_SIM_FACE_RES, SPHERE_DYE_FACE_RES, PRESSURE_ITERS, MAX_FOLD_STEPS };
}

/** The class the engine goes by until a GL context is read: the caller's, else one by the touch flag. */
export function classBeforeGl({ opts, isTouch }) {
  //<<< src/fluid-gl.js:184
  let gpuClass = opts && opts.gpuClass ? opts.gpuClass : (isTouch ? 'mobile_mid' : 'desktop_high');
  //>>>
  return gpuClass;
}

/** Whether a wallpaper's cell, or the picture, is wide enough to want the finer grids. */
export function isWideEuclidPlane({ domain, lastCanvasW, lastCanvasH }) {
  //<<< src/fluid-gl.js:818-823
  const isWideEuclidPlane = (domain) => {
    const eMax = domain.e1 && domain.e2
      ? Math.max(Math.hypot(domain.e1[0], domain.e1[1]), Math.hypot(domain.e2[0], domain.e2[1]))
      : 0;
    return eMax >= 2.5 || Math.min(lastCanvasW, lastCanvasH) >= 900;
  };
  //>>>
  return isWideEuclidPlane(domain);
}

/**
 * The display filter the grids are sized for: the engine's class and its GL context's. The old lines call `flag`
 * and `readKnob`: the cell answers them (the test's `free`).
 */
export function gridDisplayFilter({ flag, readKnob, stepRate, gpuClass, glGpuClass }) {
  //<<< src/fluid-gl.js:846-849
  const adaptiveGridDisplayFilter = (stepRate) =>
    (flag('perf.governor') === true && stepRate !== 2 && gpuClass !== 'mobile_low' && glGpuClass !== 'mobile_low')
      ? 'catmull'
      : readKnob('fluid.displayFilter');
  //>>>
  return adaptiveGridDisplayFilter(stepRate);
}

/** Up to which level the grids keep their full size: the engine's class. */
export function fullGrids({ gpuClass, tier }) {
  //<<< src/fluid-gl.js:856
  const fullGrids = (tier) => tier <= (gpuClass === 'desktop_high' ? 0 : 1);
  //>>>
  return fullGrids(tier);
}

/**
 * The flow grid of a surface and a chart by the caller's options: src/fluid-quality.js's wantAdaptiveSimRes, its
 * body and the helper it calls (the parameter has the function's own defaults).
 */
export function simGrid({ domain, chart = 'disc', opts = {} }) {
  //<<< src/fluid-quality.js:42-44
function isEuclid3ViewChart(chart) {
  return chart === 'proj' || chart === 'ring' || chart === 'logpolar' || chart === 'riemann';
}
  //>>>
  //<<< src/fluid-quality.js:50-74
  const baseSimRes = Number.isFinite(opts.baseSimRes) && opts.baseSimRes > 0
    ? opts.baseSimRes
    : (opts.isPhone ? 128 : 160);
  if (!domain || domain.kind === 'S') return baseSimRes;
  if (opts.displayFilter === 'bilinear' || opts.stepRate === 2) {
    return baseSimRes;
  }
  const isPhone = !!opts.isPhone;
  // Rosette cell is 6.40 units wide (~3.2x wider than a wallpaper cell): boost velocity grid so
  // rosette turbulence fidelity matches wallpapers on both flagship phones and desktop/tablets.
  if (domain.kind === 'E' && domain.rosette) {
    return isPhone ? 160 : 256;
  }
  if (domain.kind === 'E' && isEuclid3ViewChart(chart)) {
    if (chart === 'riemann') return isPhone ? 160 : 256;
    return isPhone ? 160 : 224;
  }
  const dh = domain.domHalf;
  const fallbackHx = Number.isFinite(opts.domHx) ? opts.domHx : 0.96;
  const fallbackHy = Number.isFinite(opts.domHy) ? opts.domHy : 0.96;
  const maxH = dh ? Math.max(dh[0], dh[1]) : Math.max(fallbackHx, fallbackHy);
  if (domain.kind === 'H' && ((chart === 'klein' && maxH >= 0.36) || maxH >= 0.88)) {
    return isPhone ? 160 : 224;
  }
  return baseSimRes;
  //>>>
}

/**
 * The ink grid of a surface, a chart and a zoom by the caller's options: src/fluid-quality.js's wantAdaptiveDyeRes,
 * its body and the helper it calls (the parameter has the function's own defaults). WIDE_PIECE, the module's constant
 * at its line 16, comes in as the cell's (the test's `free`): a constant cannot stand in a function.
 */
export function dyeGrid({ domain, chart = 'disc', zoom = 1, opts = {}, WIDE_PIECE }) {
  //<<< src/fluid-quality.js:42-44
function isEuclid3ViewChart(chart) {
  return chart === 'proj' || chart === 'ring' || chart === 'logpolar' || chart === 'riemann';
}
  //>>>
  //<<< src/fluid-quality.js:81-110
  const dyeResFlat = Number.isFinite(opts.dyeResFlat) && opts.dyeResFlat > 0
    ? opts.dyeResFlat
    : (opts.isPhone ? 256 : 512);
  if (!domain || domain.kind === 'S') return dyeResFlat;
  if (opts.displayFilter === 'bilinear' || opts.stepRate === 2) {
    return dyeResFlat;
  }
  const isPhone = !!opts.isPhone;
  // Rosettes live on one 6.40-unit square (~3.2x wider than 2222): upgrade dye grid so 3., 5., *3.
  // match wallpaper crispness on both Pixel 10 phones (768) and desktop/tablets (1024).
  if (domain.kind === 'E' && domain.rosette) {
    return isPhone ? 768 : 1024;
  }
  if (domain.kind === 'E' && isEuclid3ViewChart(chart) && !(chart === 'ring' && domain.frieze && !isPhone)) {
    return isPhone ? 512 : 1024;
  }
  const dh = domain.domHalf;
  const fallbackHx = Number.isFinite(opts.domHx) ? opts.domHx : 0.96;
  const fallbackHy = Number.isFinite(opts.domHy) ? opts.domHy : 0.96;
  const maxH = dh ? Math.max(dh[0], dh[1]) : Math.max(fallbackHx, fallbackHy);
  if (isPhone) {
    if (opts.dyeOnly) return 512;
    if (domain.kind === 'H' && chart === 'klein' && maxH >= 0.36) return 512;
    return (domain.kind === 'E' && !domain.frieze) ? 384 : dyeResFlat;
  }
  const curDyeRes = Number.isFinite(opts.currentDyeRes) && opts.currentDyeRes > 0 ? opts.currentDyeRes : dyeResFlat;
  const wantZoomHi = curDyeRes >= 1024 ? (zoom >= 1.55) : (zoom >= 1.75);
  const wantWideChartHi = domain.kind === 'H'
    && ((chart === 'klein' && maxH >= 0.36) || ((chart === 'uhp' || chart === 'disc') && maxH >= WIDE_PIECE));
  return (wantZoomHi || wantWideChartHi) ? 1024 : dyeResFlat;
  //>>>
}

/** Whether the bloom is left unmade ahead of its use: the engine's class and its GL context's, and the flag. */
export function lowExtras({ gpuClass, glGpuClass, flag }) {
  //<<< src/fluid-gl.js:1136
      const skipLowExtras = (gpuClass === 'mobile_low' || glGpuClass === 'mobile_low') && flag('perf.governor') === true;
  //>>>
  return skipLowExtras;
}

/** Whether the sparks and specks are made at all: the engine's class and its GL context's, and the flag. */
export function lowSparks({ gpuClass, glGpuClass, flag }) {
  //<<< src/fluid-gl.js:1144
    const skipSparks = (gpuClass === 'mobile_low' || glGpuClass === 'mobile_low') && flag('perf.governor') === true;
  //>>>
  return skipSparks;
}

/** The finer ink window's size (ensureChildZoom): the GL context's class and the flags. */
export function zoomChildDyeRes({ glGpuClass, isPhone, isTouch, desktopRes }) {
  //<<< src/fluid-gl.js:1223
    const childDyeRes = (glGpuClass === 'desktop_high' && !isPhone && !isTouch) ? desktopRes : undefined;
  //>>>
  return childDyeRes;
}

/**
 * The hyperbolic zoom window's sizes and options (ensureHypZoomGL): the card's largest texture, the GL context's class
 * and the flags. The line of 1238 is an argument of the call that made the window: a list around it makes it a value.
 */
export function hypZoomChild({ glMaxTextureSize, isPhone, glGpuClass, isTouch }) {
  //<<< src/fluid-gl.js:1230-1231
    const wantDeskHypRes = (glMaxTextureSize >= 256 && glMaxTextureSize < 2560) ? glMaxTextureSize : 2560;
    const tabletHigh = !isPhone && (glGpuClass === 'tablet_high' || isTouch);
  //>>>
  const extraOpts = [
  //<<< src/fluid-gl.js:1238
      tabletHigh ? { tabletHigh: true, gpuClass: glGpuClass, simRes: 144 } : { gpuClass: glGpuClass },
  //>>>
  ][0];
  return { wantDeskHypRes, extraOpts };
}

/** The sphere's zoom window's ink grid (ensureSphereZoomGL): the GL context's class and the flags. */
export function sphereZoomChild({ isPhone, glGpuClass, isTouch }) {
  //<<< src/fluid-gl.js:1244-1247
    const tabletHigh = !isPhone && (glGpuClass === 'tablet_high' || isTouch);
    const childDyeRes = (glGpuClass === 'desktop_high' && !isPhone && !isTouch)
      ? 1280
      : (tabletHigh ? 768 : undefined);
  //>>>
  return { tabletHigh, childDyeRes };
}

/** Whether a finger is moving the picture (updateMovingTouchState): a rule with memory, its last answer handed in. */
export function movingTouchNext({ optsObj, isTouch, activeMovingTouch: last }) {
  let activeMovingTouch = last;
  //<<< src/fluid-gl.js:1346-1350
    if (optsObj && (optsObj.playing || optsObj.painting)) {
      activeMovingTouch = false;
    } else if (optsObj && 'movingTouch' in optsObj) {
      activeMovingTouch = !!(isTouch && optsObj.movingTouch);
    }
  //>>>
  return activeMovingTouch;
}

/** Whether the card's heat is watched at all (updateGpuHot): the GL context's class and the phone flag. */
export function gpuHotWatched({ glGpuClass, isPhone }) {
  //<<< src/fluid-gl.js:1355
    if ((glGpuClass !== 'desktop_high' && glGpuClass !== 'tablet_high') || isPhone) {
  //>>>
      return false;
    }
  return true;
}

/** Whether the card counts as hot, by its time and its queue's (updateGpuHot): a latch, its last state handed in. */
export function gpuHotNext({ ms, qMs, gpuHot: lastHot, gpuHotCoolFrames: lastCoolFrames }) {
  let gpuHot = lastHot, gpuHotCoolFrames = lastCoolFrames;
  //<<< src/fluid-gl.js:1363-1372
    if (ms > 13.0 || qMs > 14.5) {
      gpuHot = true;
      gpuHotCoolFrames = 0;
    } else if (gpuHot && ms > 0 && ms < 10.5 && qMs < 10.0) {
      gpuHotCoolFrames++;
      if (gpuHotCoolFrames >= 30) {
        gpuHot = false;
        gpuHotCoolFrames = 0;
      }
    }
  //>>>
  return { gpuHot, gpuHotCoolFrames };
}

/** The engine's own resolution scale on a touch device (updateDrs): a machine with memory, its last state handed in. */
export function drsNext({ dtMs, isTouch, emaFrameMs: lastEma, slowStreak: lastSlow, fastStreak: lastFast, drsScale: lastScale }) {
  const isMobile = isTouch;
  let emaFrameMs = lastEma, slowStreak = lastSlow, fastStreak = lastFast, drsScale = lastScale;
  //<<< src/fluid-gl.js:1477-1500
      if (dtMs > 3 && dtMs < 150) {
        emaFrameMs = 0.88 * emaFrameMs + 0.12 * dtMs;
        if (isMobile) {
          if (dtMs > 18.5) {
            slowStreak++;
            fastStreak = 0;
            if (slowStreak >= 8 && drsScale > 0.63) {
              drsScale = drsScale > 0.8 ? 0.75 : 0.62;
              slowStreak = 0;
            }
          } else {
            slowStreak = 0;
            if (emaFrameMs < 17.5 && drsScale < 1.0) {
              fastStreak++;
              if (fastStreak >= 30) {
                drsScale = drsScale < 0.7 ? 0.75 : 1.0;
                fastStreak = 0;
              }
            } else {
              fastStreak = 0;
            }
          }
        }
      }
  //>>>
  return { emaFrameMs, slowStreak, fastStreak, drsScale };
}

/** Whether a sphere opens with its low level's setup (setDomain): the two knobs, which the cell answers. */
export function sphereLowTier({ readKnob }) {
  //<<< src/fluid-gl.js:1717
        const lowTier = readKnob('fluid.stepRate') === 2 || readKnob('fluid.displayFilter') === 'bilinear';
  //>>>
  return lowTier;
}

/** The picture's display filter at rest (render): the frame's class, the flag, the knob and whether it is forced. */
export function keepSharp({ flag, gpuClassNow, filterForced, args, rawFilterKnob }) {
  //<<< src/fluid-gl.js:1838-1840
        const keepSharpStatic = flag('perf.governor') === true && gpuClassNow !== 'mobile_low' && !filterForced;
        const kFilter = args.displayFilter || (keepSharpStatic ? 'catmull' : rawFilterKnob);
        const useBilinear = kFilter === 'bilinear' ? 1 : 0;
  //>>>
  return useBilinear;
}

/** Whether a tablet is in fast motion (render): the flags, the hand and the motion. */
export function fastTouchShut({ playOrPaintR, isPhone, isTouch, activeMovingTouch, mAlphaR }) {
  //<<< src/fluid-gl.js:1896
        const fastTouchShut = !playOrPaintR && !isPhone && isTouch && (activeMovingTouch || mAlphaR >= 0.40);
  //>>>
  return fastTouchShut;
}

/** The ink grid wanted while a zoom window is shown (render): the window, the chart, the level, the two sizes. */
export function dyeResUnderChild({ childActiveNow, chart, tierR, wantDyeRes: wanted, DYE_RES }) {
  let wantDyeRes = wanted;
  //<<< src/fluid-gl.js:1910-1912
          if (childActiveNow && chart !== 'klein' && !(tierR >= 1 && wantDyeRes < DYE_RES)) {
            wantDyeRes = DYE_RES;
          }
  //>>>
  return wantDyeRes;
}

/** The most exposures the shutter may take (render): the knob's cap, the phone flag, a tablet's fast motion. */
export function shutterTapCap({ rawTapCap, isPhone, fastTouchShut }) {
  //<<< src/fluid-gl.js:1934
        const tapCap = Math.min(rawTapCap, isPhone ? 4 : (fastTouchShut ? 6 : 8));
  //>>>
  return tapCap;
}

/** Whether a sphere's turn may add exposures (render): the shutter, the kind, the cap. */
export function sphereTapsOn({ shut, kindNow, tapCap }) {
  //<<< src/fluid-gl.js:1942
        if (shut && kindNow === 'S' && tapCap >= 8) {
  //>>>
          return true;
        }
  return false;
}

/** The exposures a sphere's turn adds (render): the picture's size, the zoom, the travel, the count so far. */
export function sphereTaps({ wPx, hPx, zoom, travelPx, nTaps: counted }) {
  let nTaps = counted;
  //<<< src/fluid-gl.js:1947-1948
          const sMaxTaps = (wPx * hPx > 1.8e6 || zoom >= 2) ? 8 : 10;
          if (travelPx > 12) nTaps = Math.max(nTaps, Math.min(sMaxTaps, Math.ceil(travelPx * 0.45)));
  //>>>
  return nTaps;
}

/** The filter the shutter samples with (render): the frame's class, the flags, the shutter, the motion, the picture. */
export function shutterFilter({ tierR, activeMovingTouch, mAlphaR, nTaps, shutOpen, wPx, hPx, kindNow, shut, useFastShutter, currentDomain, chart, isPhone, isTouch, gpuClassNow, useBilinear }) {
  //<<< src/fluid-gl.js:1956-1961
        const tierBilinearShut = tierR >= 1 && (activeMovingTouch || mAlphaR >= 0.35 || nTaps >= 6 || shutOpen > 1.35);
        const deskBilinearShut = nTaps >= 6 && (wPx * hPx > 1.35e6 || kindNow === 'S') && (mAlphaR >= 0.25 || kindNow === 'S');
        const tabletUhpShut = !!(shut && useFastShutter && currentDomain.kind === 'H' && chart === 'uhp' && !isPhone && (isTouch || gpuClassNow === 'tablet_high') && wPx * hPx > 1.2e6);
        const wideDeskUhpShut = !!(shut && useFastShutter && currentDomain.kind === 'H' && chart === 'uhp' && wPx * hPx > 3.2e6);
        const wideTabletUhpShut = !!(shut && currentDomain.kind === 'H' && chart === 'uhp' && !isPhone && (isTouch || gpuClassNow === 'tablet_high') && wPx * hPx > 2.2e6);
        const shutFilter = (useBilinear || wideTabletUhpShut || tabletUhpShut || wideDeskUhpShut || (shut && useFastShutter && (tierBilinearShut || deskBilinearShut || (isPhone && (activeMovingTouch || mAlphaR >= 0.40))))) ? 1 : 0;
  //>>>
  return { wideTabletUhpShut, shutFilter };
}

/**
 * Whether a tablet's and a desk's frame is heavy (render): the frame's class, the flags, the cusps, the surface, the
 * level, the picture. The old lines call cuspGL.count() and read ctx.lastCuspCadence: the cell gives both (`free`).
 */
export function bloomHeavy({ gpuClassNow, isPhone, isTouch, cuspGL, ctx, currentDomain, tierR, wPx, hPx }) {
  //<<< src/fluid-gl.js:1962-1971
        const tabletHeavyR = (gpuClassNow === 'tablet_high' || (!isPhone && isTouch))
          && ((cuspGL && cuspGL.count() > 0 && ctx.lastCuspCadence !== 'off')
            || currentDomain.kind === 'S'
            || tierR >= 1);
        const deskHeavyR = gpuClassNow === 'desktop_high'
          && (wPx * hPx > 1.85e6
            || (currentDomain.frieze && wPx * hPx > 1.2e6)
            || currentDomain.kind === 'S'
            || (cuspGL && cuspGL.count() > 0 && ctx.lastCuspCadence !== 'off')
            || tierR >= 1);
  //>>>
  return { tabletHeavyR, deskHeavyR };
}

/** The bloom's mip levels (render): a table by class, the frame's. */
export function bloomLevels({ tierR, gpuClassNow, wPx, hPx, powerVrDR, isPhone, tabletHeavyR, deskHeavyR }) {
  //<<< src/fluid-gl.js:1975-1981
        let bloomLevels = ((tierR >= 2 && gpuClassNow === 'mobile_low') || wPx * hPx > (gpuClassNow === 'desktop_high' ? 12.0e6 : 6.0e6))
          ? 0
          : (powerVrDR
            ? 1
            : ((isPhone || gpuClassNow === 'mobile_low' || gpuClassNow === 'mobile_mid' || gpuClassNow === 'desktop_igpu' || tabletHeavyR || deskHeavyR)
              ? 2
              : (gpuClassNow === 'desktop_high' && !deskHeavyR ? 3 : 2)));
  //>>>
  return bloomLevels;
}

/** The least size a moving picture of the hyperbolic plane may have (render): a rule with memory, its last answer handed in. */
export function movingLeastNext({ currentDomain, shut, wideTabletUhpShut, activeMovingTouch, isPhone, mAlphaR, tierR, gpuClassNow, wPx, hPx, leastShutScale }) {
  //<<< src/fluid-gl.js:1990-2001
        const hyp = currentDomain.kind === 'H';
        let least = 1.0;
        if (!shut || !hyp) leastShutScale = 1.0;
        else {
          if (wideTabletUhpShut) least = 0.68;
          else if (activeMovingTouch) {
            if (isPhone) least = mAlphaR <= 0.15 ? 1.0 : Math.max(0.67, 1.0 - 0.33 * Math.min(1, (mAlphaR - 0.15) / 0.55));
            else if (tierR >= 1 && gpuClassNow !== 'tablet_high') least = 0.75;
          } else if (wPx * hPx > 1.35e6 && mAlphaR > 0.20) least = Math.max(0.78, 1.0 - 0.22 * Math.min(1, (mAlphaR - 0.20) / 0.35));
          const back = least - leastShutScale;
          leastShutScale = back <= 0.02 ? least : leastShutScale + 0.35 * back;
        }
  //>>>
  return leastShutScale;
}

/** The moving-touch bit the frame's record hands the branch renderers (render): the touch flag and the caller's word. */
export function frameMovingTouch({ isTouch, args }) {
  const renderFrame = {};
  //<<< src/fluid-gl.js:2031
        renderFrame.movingTouch = !!(isTouch && args.movingTouch);
  //>>>
  return renderFrame.movingTouch;
}

/**
 * The picture's pixel budget by class and level: src/fluid-gl-programs.js's resolveMaxRenderArea, its body (the
 * parameter has the function's own default). POWERVR_D_RE, that module's constant at its line 35, comes in as the
 * cell's (the test's `free`): a constant cannot stand in a function.
 */
export function maxRenderArea({ gpuClass, tier, opts = null, POWERVR_D_RE }) {
  //<<< src/fluid-gl-programs.js:39-45
  const renderer = opts && typeof opts.renderer === 'string' ? opts.renderer : '';
  if (POWERVR_D_RE.test(renderer)) return 0.60e6;
  if (gpuClass === 'desktop_high') return tier === 0 ? 12.0e6 : 1.0e6;
  if (gpuClass === 'tablet_high') return tier >= 2 ? 1.65e6 : 3.25e6;
  if (gpuClass === 'desktop_igpu') return tier === 0 ? 1.65e6 : 1.0e6;
  if (gpuClass === 'mobile_mid') return 1.45e6;
  return tier === 0 ? 1.45e6 : 0.60e6;
  //>>>
}

/**
 * The flow grid the engine wants (createFluidGL's wantAdaptiveSimRes, after its knob and its filter): the engine's
 * class and flags. The old lines call wantAdaptiveSimResCfg, fullGrids and isWideEuclidPlane: the cell hands each
 * its own old lines above (the test's `free`).
 */
export function simRes({ wantAdaptiveSimResCfg, domain, chart, BASE_SIM_RES, isPhone, domHx, domHy, displayFilter, stepRate, fullGrids, lastRenderTier, isTouch, gpuClass, isWideEuclidPlane }) {
  //<<< src/fluid-gl.js:861-875
    const baseSim = wantAdaptiveSimResCfg(domain, chart, { baseSimRes: BASE_SIM_RES, isPhone, domHx, domHy, displayFilter, stepRate });
    if (!domain || displayFilter === 'bilinear' || stepRate === 2 || isPhone || !fullGrids(lastRenderTier)) return baseSim;
    if (domain.kind === 'H' && domain.colorSym) {
      if (!isTouch && gpuClass === 'desktop_high') return Math.max(256, baseSim);
      if (gpuClass === 'tablet_high') return Math.max(192, baseSim);
    }
    if (domain.kind === 'E' && !domain.frieze && !domain.rosette && chart === 'plane') {
      if (!isTouch && gpuClass === 'desktop_high') {
        return Math.max(isWideEuclidPlane(domain) ? 448 : 256, baseSim);
      }
      if (gpuClass === 'tablet_high' && isWideEuclidPlane(domain)) {
        return Math.max(224, baseSim);
      }
    }
    return baseSim;
  //>>>
}

/**
 * The ink grid the engine wants (createFluidGL's wantAdaptiveDyeRes, after its knob and its filter): the engine's
 * class and flags. The old lines call wantAdaptiveDyeResCfg, fullGrids, isWideEuclidPlane and isPowerVrD: the cell
 * hands the first three their own old lines above, and the last the cell's answer (the test's `free`).
 */
export function dyeRes({ wantAdaptiveDyeResCfg, domain, chart, zoom, DYE_RES_FLAT, DYE_RES, isPhone, domHx, domHy, displayFilter, stepRate, dyeOnlyNow, isTouch, gpuClass, tier, lastCanvasW, lastCanvasH, fullGrids, isWideEuclidPlane, isPowerVrD }) {
  //<<< src/fluid-gl.js:881-915
    const base = wantAdaptiveDyeResCfg(domain, chart, zoom, {
      dyeResFlat: DYE_RES_FLAT, currentDyeRes: DYE_RES, isPhone, domHx, domHy, displayFilter, stepRate, dyeOnly: dyeOnlyNow,
    });
    if (!domain || displayFilter === 'bilinear' || stepRate === 2) return base;
    // (a rosette's one cell is 6.4 units wide, and the picture shows 3.2 of them from the point to its nearer side: 1024
    // texels were 1.5 device px to a texel in the laptop's picture of before, and 2.1 over the whole of its window since
    // his notes of Fri 11 Dec 2026, 16:38 and 18:24, where the top line says "blurry")
    if (
      domain.rosette && !isPhone && !isTouch && gpuClass === 'desktop_high' && tier === 0
      && Math.min(lastCanvasW, lastCanvasH) >= 1800
    ) return Math.max(1536, base);
    if (
      domain.kind === 'H' && domain.colorSym
      && !isPhone && (gpuClass === 'desktop_high' || gpuClass === 'tablet_high')
      && fullGrids(tier)
    ) return Math.max(1024, base);
    if (
      ((domain.kind === 'H' && ((chart === 'uhp' && lastCanvasW >= 1200 && lastCanvasH >= 1000) || (chart === 'disc' && ((dyeOnlyNow && Math.min(lastCanvasW, lastCanvasH) >= 1000) || (lastCanvasW >= 2500 && lastCanvasH >= 1900)))))
        || (domain.kind === 'E' && domain.frieze && chart === 'ring' && lastCanvasW >= 1200 && lastCanvasH >= 1000))
      && !isPhone && !isTouch && gpuClass === 'desktop_high' && tier === 0
    ) return Math.max(1024, base);
    if (
      domain.kind === 'H' && chart === 'disc' && !isPhone && isTouch && tier <= 1
      && Math.min(lastCanvasW, lastCanvasH) >= 950 && Math.max(domHx, domHy) >= 0.55
    ) return Math.max(1024, base);
    if (domain.kind === 'H' && chart === 'klein' && isPhone && fullGrids(tier)) return Math.max(512, base);
    if (
      domain.kind === 'E' && !domain.frieze && !domain.rosette && chart === 'plane'
      && !isPhone && (gpuClass === 'desktop_high' || gpuClass === 'tablet_high')
      && tier <= 1 && isWideEuclidPlane(domain)
    ) return Math.max(1024, base);
    if (isPowerVrD() && !dyeOnlyNow) {
      return Math.min(base, domain.kind === 'E' ? (domain.rosette ? 512 : 256) : 384);
    }
    return base;
  //>>>
}

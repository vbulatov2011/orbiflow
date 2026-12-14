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

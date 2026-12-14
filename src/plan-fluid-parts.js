// plan-fluid-parts.js — the decisions by device of the fluid's parts, as pure functions: the hyperbolic and the flat zoom
// windows (src/fluid-hyp-zoom-gl.js, src/fluid-zoom-gl.js), the cusps' solver and its cadence (src/fluid-cusp-gl.js,
// src/fluid-gl-cusps.js), and the bloom (src/fluid-bloom-gl.js). Each lever is the old lines of its engine, word for word,
// with its names bound; the engine calls it where the lines stood and keeps every effect where it was. Lane E of the
// levers' wave: the steps are at the head of tools/lib/plan-proof.mjs, and test/plan-fluid-parts.test.js proves each
// lever against its old lines (test/legacy/plan-fluid-parts.mjs, cut from git at BASE).
//
// Why: his word, Sun 13 Dec 2026, 12:06: "The 706 places to decide how to draw frame is too much. It needs to be
// centralized", and 13:07: "the main focus here is to refactor things without changing functionality". So nothing is
// mended here: a contradiction or an arm that never decides moved as it stood, and its lever's `odd` says so.
//
// The view each lever is handed (the page's step 3: these factories hold no view of their own until they make one):
//   createFluidHypZoomGL, createFluidCuspGL   the phone's flag and the class they are given, and no touch:
//                                             deviceView({ <the flag> }, <the class>), made on the factory's first line
//   createFluidZoomGL                         the phone's flag alone: deviceView({ <the flag> })
//   createFluidBloomPass, readCuspCadence     the two flags they are given, and no class
// A factory given the phone's flag and no touch makes, on a phone, a phone that is no touch device: the proof tries
// every lever on DRESSED_ROWS as well as on the eighteen rows.

export const BASE = 'df5c945';

/**
 * The hyperbolic zoom window's sizes, made once with the window: whether it takes a tablet's sizes, its velocity and
 * ink grids (the caller's own where it gives one), its most pressure iterations, how many folds bring a point home in
 * its shaders, and the size of the copy of the parent's ink that its ink is anchored to. `tabletHigh` is the caller's
 * word that this is a tablet; `simRes` and `dyeRes` the caller's sizes, or null.
 */
export function hypZoomBase(dev, s, out) {
  const { isPhone } = dev, gpuClass = dev.gpuClass;
  const { tabletHigh, simRes, dyeRes } = s;
  const isTabletHigh = !isPhone && (tabletHigh || gpuClass === 'tablet_high');
  const SIM_RES = Number.isFinite(simRes) && simRes >= 64 ? Math.round(simRes) : (isPhone ? 128 : (isTabletHigh ? 144 : 192));
  const BASE_DYE_RES = Number.isFinite(dyeRes) && dyeRes >= 256 ? Math.round(dyeRes) : (isPhone ? 512 : (isTabletHigh ? 768 : 1024));
  let DYE_RES = BASE_DYE_RES;
  const PRESSURE_ITERS = isPhone ? 8 : 10;
  const MAX_FOLD_STEPS = isPhone ? 28 : 40;
  const anchorRes = isPhone ? SIM_RES : Math.min(isTabletHigh ? 256 : 512, BASE_DYE_RES);
  out.isTabletHigh = isTabletHigh;
  out.SIM_RES = SIM_RES;
  out.BASE_DYE_RES = BASE_DYE_RES;
  out.DYE_RES = DYE_RES;
  out.PRESSURE_ITERS = PRESSURE_ITERS;
  out.MAX_FOLD_STEPS = MAX_FOLD_STEPS;
  out.anchorRes = anchorRes;
  return out;
}

export const LEVERS = Object.freeze({
  hypZoomBase: {
    from: 'src/fluid-hyp-zoom-gl.js:499-504,512',
    dev: 'dev',
    when: 'load',
    reads: ['tabletHigh', 'simRes', 'dyeRes'],
    edges: {
      tabletHigh: [false, true],
      simRes: [null, NaN, Infinity, 63, 63.5, 64, 64.4, 65, 144, 144.5],
      dyeRes: [null, NaN, Infinity, 255, 256, 257, 511, 512, 513, 767.5, 1024, 2560],
    },
    odd: 'the tablet test is made twice: the one caller (src/fluid-gl.js, ensureHypZoomGL) already gives tabletHigh as a touch device that is no phone or a tablet_high class, and hands the sizes of a tablet (simRes 144) that are the defaults here; and its name says a class while its test is any touch device that is no phone. The phone arm of MAX_FOLD_STEPS stands in src/fluid-gl.js too. On a tablet the anchor is Math.min(256, BASE_DYE_RES), where BASE_DYE_RES is never under 256: always 256',
  },
});

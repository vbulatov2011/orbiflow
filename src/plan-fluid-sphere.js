// plan-fluid-sphere.js — the decisions by device and by level of the sphere's fluid (src/fluid-sphere-gl.js) and of its
// finer window (src/fluid-sphere-zoom-gl.js), each a pure function of the device's view and of plain facts: lane D of
// the levers' wave.
//
// Why (docs/reports/skips-ghosts-refactors, sections 3 to 5, request r7; his words, Sun 13 Dec 2026: "The 706 places to
// decide how to draw frame is too much. It needs to be centralized, and the contexting needs to be reduced
// significantly", and "the main focus here is to refactor things without changing functionality"): each run of
// decision lines left its engine word for word and is a lever here, so that a tool can list it (tools/plan-space.mjs)
// and a change of one can be proven without a browser. The move changed nothing: each lever's old lines are kept in
// test/legacy/plan-fluid-sphere.mjs as git has them at BASE, and test/plan-fluid-sphere.test.js finds the two the same
// on every cell. A contradiction or a dead arm moved as it was found, and its lever's `odd` says so.
//
// THE VIEWS the engines hand (the head of tools/lib/plan-proof.mjs, step 3):
//   createSphereFluidGL   before its class is set (BASE's line 107), the view of the flags alone, made on the
//                         factory's first line with the flags as it was given them; from 107 on, the same flags under
//                         the class it goes by (the one it was handed, or the one it worked out); in step, that view
//                         under the step's own class where the step names one (`withClass`).
//   createFluidSphereZoomGL   the view of its one flag: it is given no touch flag and no class.
// A lever reads of a view the two flags and the class, and no more.

export const BASE = 'df5c945';

// The sides of a face of the sphere fluid's two cubes before a surface asks for more (BASE's lines 37-40 of
// src/fluid-sphere-gl.js, which gives them out under these names still).
export const SPHERE_SIM_RES_DESKTOP = 96;
export const SPHERE_SIM_RES_PHONE = 64;
export const SPHERE_DYE_RES_DESKTOP = 512;
export const SPHERE_DYE_RES_PHONE = 256;

/** The sides of a face of the two cubes as the engine is made: the velocity's and the dye's. */
export function base(dev, s, out) {
  const { isPhone } = dev;
  const BASE_SIM_RES = isPhone ? SPHERE_SIM_RES_PHONE : SPHERE_SIM_RES_DESKTOP;
  let SIM_RES = BASE_SIM_RES;
  const BASE_DYE_RES = isPhone ? SPHERE_DYE_RES_PHONE : SPHERE_DYE_RES_DESKTOP;
  out.BASE_SIM_RES = BASE_SIM_RES;
  out.SIM_RES = SIM_RES;
  out.BASE_DYE_RES = BASE_DYE_RES;
  return out;
}

/**
 * The pressure iterations a step takes where its caller names none. `isHighResTouch` is the engine's own answer to
 * "a touch screen of more than two million pixels", which reads the window (BASE's lines 110-115, left in the engine).
 */
export function pressureBase(dev, s) {
  const { isPhone } = dev;
  const { isHighResTouch } = s;
  const PRESSURE_ITERS = isPhone ? 12 : (isHighResTouch ? 10 : 14);
  return PRESSURE_ITERS;
}

/** How many surfaces' baked fold tables the engine keeps (about 4 MB each). */
export function caches(dev) {
  const { isPhone } = dev;
  const MAX_FOLD_CACHE = isPhone ? 2 : 4;
  return MAX_FOLD_CACHE;
}

/**
 * The side of the shutter's map that the warm step makes where none is made yet. BASE's line 817 is
 * `if (!tentTmpFbo) ensureTentFbo(isPhone ? 512 : 1024);`: the test for a map and the call that makes one stay in the
 * engine, which hands the call this lever's value. What is here is what the call was handed, as it was written.
 */
export function warmShutterMapSide(dev) {
  const { isPhone } = dev;
  return isPhone ? 512 : 1024;
}

/**
 * The side of a face of the velocity cube for a surface, at its change (setDomain): larger for a larger symmetry
 * group, by the device. `lowTier` is setDomain's option, `G` the order of the surface's group, `BASE_SIM_RES` the side
 * the engine was made with (base).
 */
export function simFaceRes(dev, s) {
  const { isPhone, isTouch } = dev, glGpuClass = dev.gpuClass;
  const { lowTier, G, BASE_SIM_RES } = s;
      const hiDesk = !lowTier && !isPhone && !isTouch && glGpuClass === 'desktop_high';
      const hiTabSim = !lowTier && !isPhone && glGpuClass === 'tablet_high';
      const wantSimRes = !lowTier && G >= 24
        ? (isPhone ? 96 : (hiDesk ? 208 : (hiTabSim && G >= 60 ? 144 : 160)))
        : (!lowTier && G >= 4 ? (isPhone ? 80 : (hiDesk ? 160 : 128)) : BASE_SIM_RES);
  return wantSimRes;
}

export const LEVERS = Object.freeze({
  base: {
    from: 'src/fluid-sphere-gl.js:100-102',
    dev: 'dev',
    when: 'load',
    reads: [],
    edges: {},
    odd: '',
  },
  pressureBase: {
    from: 'src/fluid-sphere-gl.js:116',
    dev: 'dev',
    when: 'load',
    reads: ['isHighResTouch'],
    edges: { isHighResTouch: [false, true] },
    odd: 'through the page only a phone at the knob\'s default reads this count in a step: off a phone the caller names a count every time (the inventory, F116), so 10 and 14 reach the stats\' pressureIters and no step. isHighResTouch is a second, private "tablet" beside the class tablet_high',
  },
  caches: {
    from: 'src/fluid-sphere-gl.js:714',
    dev: 'dev',
    when: 'load',
    reads: [],
    edges: {},
    odd: '',
  },
  warmShutterMapSide: {
    from: 'src/fluid-sphere-gl.js:817',
    dev: 'dev',
    when: 'frame',
    reads: [],
    edges: {},
    odd: 'one rule written twice: BASE\'s line 1565 (shutterMapSide) picks the side of the map a frame paints into by the same words, and the warm step makes the map the frame will ask for only while the two agree (the inventory, F817). They are two levers here, as they were two lines',
  },
  simFaceRes: {
    from: 'src/fluid-sphere-gl.js:1208-1212',
    dev: 'dev',
    when: 'view',
    reads: ['lowTier', 'G', 'BASE_SIM_RES'],
    edges: {
      lowTier: [false, true],
      G: [1, 3, 4, 5, 23, 24, 25, 59, 60, 61, 120],
      BASE_SIM_RES: [64, 96],
    },
    odd: 'the `!lowTier` of hiDesk and of hiTabSim decides nothing: both are read only in arms that ask `!lowTier` first. hiDesk is defined again in render (dyeFaceRes, BASE\'s line 1491) with one term more, `(tier || 0) <= 1`, and hiTabSim there as hiTablet, with the level and `G < 60` (the inventory: two predicates of one name). lowTier is latched here until the next change of surface: a level that falls afterwards does not shrink this grid (F1210)',
  },
});

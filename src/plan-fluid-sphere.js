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

export const LEVERS = Object.freeze({
  base: {
    from: 'src/fluid-sphere-gl.js:100-102',
    dev: 'dev',
    when: 'load',
    reads: [],
    edges: {},
    odd: '',
  },
});

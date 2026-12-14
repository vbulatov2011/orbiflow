// The proof of src/plan-fluid-step.js (lane B of the levers' wave): every lever against its old lines
// (./legacy/plan-fluid-step.mjs, git's src/fluid-gl-step.js at df5c945) on every cell of its grid, and the watch on what
// it reads. The steps: the head of tools/lib/plan-proof.mjs.
import test from 'node:test';
import * as plan from '../src/plan-fluid-step.js';
import * as legacy from './legacy/plan-fluid-step.mjs';
import { proveLevers, freeOf } from '../tools/lib/plan-proof.mjs';

// The spoilings of the plan that change nothing (node tools/plan-mutate.mjs src/plan-fluid-step.js), each by its id,
// with the reason. Each is an oddity of the old lines too, and the lever's `odd` says so.
export const CHANGES_NOTHING = {
  // sphereStep: the period of an uncovered sphere, and the count that stands for a knob that gave none.
  'sphereStep: 1 -> 2 #1': 'the period 1 is chosen only where childCoveredS is false: then 618 is true by !childCoveredS before it reads the period, and 622 takes dt without it',
  'sphereStep: 1 -> 0 #1': 'the period 1 is chosen only where childCoveredS is false: then 618 is true by !childCoveredS before it reads the period, and 622 takes dt without it',
  'sphereStep: 10 -> 11 #1': 'the 10 of 620 is under Math.min(…, 4): 9, 10 and 11 all give 4',
  'sphereStep: 10 -> 9 #1': 'the 10 of 620 is under Math.min(…, 4): 9, 10 and 11 all give 4',
  'sphereStep: 10 -> 11 #2': 'the 10 of 621 is under Math.min(…, 6): 9, 10 and 11 all give 6',
  'sphereStep: 10 -> 9 #2': 'the 10 of 621 is under Math.min(…, 6): 9, 10 and 11 all give 6',
};

proveLevers(test, {
  plan,
  legacy,
  planFile: new URL('../src/plan-fluid-step.js', import.meta.url),
  legacyFile: new URL('./legacy/plan-fluid-step.mjs', import.meta.url),
  free: {
    // The old lines read the engine's record (`ctx.gpuHot`): its fields are the cell's facts under their own names.
    sphereStep: (dev, s) => ({ ...freeOf(dev, s), ctx: s }),
    // ... and the sphere's (`sg.simFaceRes`) likewise.
    sphereKnobIters: (dev, s) => ({ ...freeOf(dev, s), ctx: s, sg: s }),
  },
});

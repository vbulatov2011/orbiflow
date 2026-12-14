// The proof of src/plan-fluid.js, lane A of the levers' wave: every lever against its old lines
// (./legacy/plan-fluid.mjs), which are git's at df5c945 in src/fluid-gl.js, src/fluid-quality.js and
// src/fluid-gl-programs.js. The steps: the head of tools/lib/plan-proof.mjs.
import test from 'node:test';
import * as plan from '../src/plan-fluid.js';
import * as legacy from './legacy/plan-fluid.mjs';
import { proveLevers, freeOf } from '../tools/lib/plan-proof.mjs';

// The spoilings of the plan that change nothing (node tools/plan-mutate.mjs src/plan-fluid.js), each by its id, with
// the reason a reader can check.
export const CHANGES_NOTHING = {
  // isWideEuclidPlane: where a cell has no two sides, eMax is the fallback, which only 2.5 is set against.
  'isWideEuclidPlane: 0 -> 1 #3': 'a cell without e1 and e2 has eMax 0, or 1 when spoiled: both under 2.5, so the picture\'s size alone decides either way',
  'isWideEuclidPlane: 0 -> (-1) #3': 'a cell without e1 and e2 has eMax 0, or -1 when spoiled: both under 2.5, so the picture\'s size alone decides either way',
};

proveLevers(test, {
  plan,
  legacy,
  planFile: new URL('../src/plan-fluid.js', import.meta.url),
  legacyFile: new URL('./legacy/plan-fluid.mjs', import.meta.url),
  free: {
    // The old lines ask the flag and the knob by their names: the cell answers as the engine's readers did.
    gridDisplayFilter: (dev, s) => ({
      ...freeOf(dev, s),
      flag: (name) => (name === 'perf.governor' ? s.perfGovernor : undefined),
      readKnob: (name) => (name === 'fluid.displayFilter' ? s.displayFilterKnob : undefined),
    }),
  },
});

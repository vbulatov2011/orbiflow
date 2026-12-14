// The proof of src/plan-fluid.js, lane A of the levers' wave: every lever against its old lines
// (./legacy/plan-fluid.mjs), which are git's at df5c945 in src/fluid-gl.js, src/fluid-quality.js and
// src/fluid-gl-programs.js. The steps: the head of tools/lib/plan-proof.mjs.
import test from 'node:test';
import * as plan from '../src/plan-fluid.js';
import * as legacy from './legacy/plan-fluid.mjs';
import { proveLevers } from '../tools/lib/plan-proof.mjs';

// The spoilings of the plan that change nothing (node tools/plan-mutate.mjs src/plan-fluid.js), each by its id, with
// the reason a reader can check.
export const CHANGES_NOTHING = {};

proveLevers(test, {
  plan,
  legacy,
  planFile: new URL('../src/plan-fluid.js', import.meta.url),
  legacyFile: new URL('./legacy/plan-fluid.mjs', import.meta.url),
  free: {},
});

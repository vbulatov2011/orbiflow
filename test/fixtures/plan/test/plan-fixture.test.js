// The fixture's proof, as a lane writes its own in test/plan-<lane>.test.js: the three levers of
// ../src/plan-fixture.js against their old lines (./legacy/plan-fixture.mjs), which are git's at df5c945.
// The steps: the head of tools/lib/plan-proof.mjs.
import test from 'node:test';
import * as plan from '../src/plan-fixture.js';
import * as legacy from './legacy/plan-fixture.mjs';
import { proveLevers, freeOf } from '../../../../tools/lib/plan-proof.mjs';

// The spoilings of the plan that change nothing (node tools/plan-mutate.mjs test/fixtures/plan/src/plan-fixture.js
// --test test/fixtures/plan/test/plan-fixture.test.js), each by its id, with the reason.
export const CHANGES_NOTHING = {
};

proveLevers(test, {
  plan,
  legacy,
  planFile: new URL('../src/plan-fixture.js', import.meta.url),
  legacyFile: new URL('./legacy/plan-fixture.mjs', import.meta.url),
  free: {
    // The old lines ask the flag and the knob by their names: the cell answers as the engine's own readers did.
    gridDisplayFilter: (dev, s) => ({
      ...freeOf(dev, s),
      flag: (name) => (name === 'perf.governor' ? s.perfGovernor : undefined),
      readKnob: (name) => (name === 'fluid.displayFilter' ? s.displayFilterKnob : undefined),
    }),
  },
});

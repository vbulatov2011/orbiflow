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
  // bloomLevels: the arm that gives 2 names three classes, and the arm after it gives every class but desktop_high 2
  // as well. So no one of those names decides anything (the lever's `odd` says so).
  'bloomLevels: \'mobile_low\' -> \'mobile_low~\' #2': 'a class that is not named in this arm reaches the last arm, which gives 2 to every class but desktop_high',
  'bloomLevels: \'mobile_mid\' -> \'mobile_mid~\' #1': 'a class that is not named in this arm reaches the last arm, which gives 2 to every class but desktop_high',
  'bloomLevels: \'desktop_igpu\' -> \'desktop_igpu~\' #1': 'a class that is not named in this arm reaches the last arm, which gives 2 to every class but desktop_high',
  'bloomLevels: || -> && #3': 'it joins two class names, which then name no class: both reach the last arm, which gives them 2 as well',
  'bloomLevels: || -> && #4': 'it joins two class names, which then name no class: both reach the last arm, which gives them 2 as well',
  // movingLeastNext: two ramps that begin at 1.0 where their comparison turns, and end where their floor begins.
  'movingLeastNext: <= -> < #1': 'at 0.15 itself the ramp of the other arm gives 1.0 too: it begins there',
  'movingLeastNext: 1 -> 2 #1': 'past 0.70, where the ramp would go on down, the floor 0.67 is the larger either way',
  'movingLeastNext: > -> >= #2': 'at 0.20 itself the ramp gives 1.0, which is what `least` is without it',
  'movingLeastNext: 0.78 -> 0.77 #1': 'the ramp ends at 1.0 - 0.22, which is 0.78: a floor under it is never the larger',
  'movingLeastNext: 1 -> 2 #3': 'past 0.55, where the ramp would go on down, the floor 0.78 is the larger either way',
  'movingLeastNext: <= -> < #2': 'the two differ where back is 0.02 to the last bit, and no two sizes between 0.5 and 1 are that far apart: their difference is a multiple of 2^-53, which 0.02 as a double is not',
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

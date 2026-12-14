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
  // sphereAdvect: the face of a sphere that says none.
  'sphereAdvect: 512 -> 511 #1': 'the 512 stands where the sphere says no dye face, and 511, 512 and 513 are all under 768',
  'sphereAdvect: 512 -> 513 #1': 'the 512 stands where the sphere says no dye face, and 511, 512 and 513 are all under 768',
  'sphereAdvect: || -> ?? #2': 'the two part only where the face is 0 or NaN (a falsy number that is not null): 0 and NaN are under 768, as 512 is, so both give the knob',
  // sphereChild: the count that stands for a knob that gave none.
  'sphereChild: 10 -> 11 #1': 'the 10 of 700 is under Math.min(…, x) with x at most 8 (4, 5, 6 or 8): 9, 10 and 11 all give x',
  'sphereChild: 10 -> 9 #1': 'the 10 of 700 is under Math.min(…, x) with x at most 8 (4, 5, 6 or 8): 9, 10 and 11 all give x',
  // motionGatesNext: the px60 of a call that gave none.
  'motionGatesNext: 0 -> 1 #2': 'px60 is 0 only where hasPx60 is false, and there 758 is true by !hasPx60 before px60 is read (760 is not reached)',
  'motionGatesNext: 0 -> (-1) #2': 'px60 is 0 only where hasPx60 is false, and there 758 is true by !hasPx60 before px60 is read (760 is not reached)',
  // parentStep: two caps that a later or an earlier one makes again, and the count that stands for no knob.
  'parentStep: \'mobile_low\' -> \'mobile_low~\' #1': 'where 806 caps a phone at level 2 or more, capIters lets it through only with no count in the call, and then 809 caps a mobile_low phone at 3 itself: 806 giving it 4 changes nothing',
  'parentStep: 3 -> 4 #1': 'where 806 caps a phone at level 2 or more, capIters lets it through only with no count in the call, and then 809 caps a mobile_low phone at 3 itself: 806 giving it 4 changes nothing',
  'parentStep: 6 -> 7 #3': 'tabletWideUhpShut asks tablet_high and an open shutter, and there 819 has already capped the count at 6 through capIters, under the same test: a cap of 7 at 823 changes nothing',
  'parentStep: 10 -> 11 #3': 'the 10 of 831 is under Math.min(…, x) with x 4, 6 or 8: 9, 10 and 11 all give x',
  'parentStep: 10 -> 9 #3': 'the 10 of 831 is under Math.min(…, x) with x 4, 6 or 8: 9, 10 and 11 all give x',
  // cuspStep: a cap that the line before has already made.
  'cuspStep: 4 -> 5 #2': '1068 is reached only where no cusp is zoomed into, and there 1066 has cut a touch device to 4 at most: a cap of 5 changes nothing (a cap of 3 does)',
};

// The engine's knobs as the old lines ask them (`ctx.readKnob(name)`): the cell's answer, under the name the plan has
// for it in s.
const KNOB_NAMES = { 'fluid.pressureIters': 'pressureItersKnob', 'fluid.dyeAdvect': 'dyeAdvectKnob', 'fluid.stepRate': 'stepRateKnob' };
const readKnobOf = (s) => (name) => (name in KNOB_NAMES ? s[KNOB_NAMES[name]] : undefined);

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
    sphereAdvect: (dev, s) => ({ ...freeOf(dev, s), ctx: { ...s, readKnob: readKnobOf(s) }, sg: s }),
    sphereChildStagger: (dev, s) => ({ ...freeOf(dev, s), ctx: s }),
    // (the zoom window's `sphereZoomGL.dyeRes` likewise)
    sphereChild: (dev, s) => ({ ...freeOf(dev, s), ctx: s, sphereZoomGL: s }),
    // The latch lives on the engine's record: a record of its own for each cell, holding the cell's last answer. The
    // flag answers as the engine's flags do.
    motionGatesNext: (dev, s) => ({
      ...freeOf(dev, s),
      ctx: { fastTouchDragActive: s.fastTouchDragActive },
      flag: (name) => (name === 'fluid.swipeSurrogate' ? s.fluidSwipeSurrogate : undefined),
    }),
    parentStep: (dev, s) => ({ ...freeOf(dev, s), ctx: { ...s, readKnob: readKnobOf(s) } }),
    sparksOn: (dev, s) => ({ ...freeOf(dev, s), sparks: { isOk: () => s.sparksOk } }),
    hypChildHalfCadence: (dev, s) => ({ ...freeOf(dev, s), ctx: s }),
    hypChildIters: (dev, s) => ({ ...freeOf(dev, s), ctx: s }),
    hypChildAdvect: (dev, s) => ({ ...freeOf(dev, s), ctx: s, hypZoomGL: s }),
  },
});

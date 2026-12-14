// The proof of lane Q (the governor): every lever of ../src/plan-governor.js against its old lines
// (./legacy/plan-governor.mjs), which are git's at df5c945. The steps: the head of tools/lib/plan-proof.mjs.
// What this proof does not see (whether src/governor.js hands each lever what the old lines read, at the moment they
// read it): the GL tape (tools/plan-tape.mjs), golden frames, and the governor's own unit tests, test/governor.test.js.
import test from 'node:test';
import * as plan from '../src/plan-governor.js';
import * as legacy from './legacy/plan-governor.mjs';
import { proveLevers, freeOf } from '../tools/lib/plan-proof.mjs';

// The old lines read the class as gpuInfo.gpuClass, a field of the profile classifyGpu gave. Where they read the class
// alone of it, the cell's profile is a record of the view's class.
const withProfileClass = (dev, s) => ({ ...freeOf(dev, s), gpuInfo: { gpuClass: dev.gpuClass } });
// And they read the touch as effectiveIsTouch(), the governor's touch with a touch that lasts: the view's touch flag.
const withTouchCall = (dev, s) => ({ ...withProfileClass(dev, s), effectiveIsTouch: () => dev.isTouch });

// The spoilings of the plan that change nothing (node tools/plan-mutate.mjs src/plan-governor.js), each by its id,
// with the reason.
export const CHANGES_NOTHING = {
  // tierPreset's default phone flag: levelLevers hands it the view's, which is a boolean in every view; and no other
  // caller leaves the flag out with a base that is no positive number (test/governor.test.js asks tierPreset(1),
  // tierPreset(2) and tierPreset(tier) with the default base, 14, which is positive and so decides alone).
  'tierPreset: false -> true #1': 'the default isPhone = false is never taken: levelLevers hands tierPreset dev.isPhone, a boolean in every view, and where the default is taken (a caller that gives no flag) the base 14 is positive and decides alone',
  // anticipatedTier: the hint's fallback stands under Math.max(1, …) (the lever's `odd` says so).
  'anticipatedTier: 1 -> 0 #2': 'the fallback of `ctx.hardTier || 1` stands under Math.max(1, …): a hint that is missing, 0 or NaN falls back to 0 or to 1, and Math.max gives 1 either way; a hint that is truthy is taken as it is by both',
};

proveLevers(test, {
  plan,
  legacy,
  planFile: new URL('../src/plan-governor.js', import.meta.url),
  legacyFile: new URL('./legacy/plan-governor.mjs', import.meta.url),
  free: {
    reasons: withProfileClass,
    releaseReason: withProfileClass,
    skipEvidence: withTouchCall,
    anticipatedTier: withTouchCall,
  },
});

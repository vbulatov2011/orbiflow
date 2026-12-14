// The proof of lane F's levers, src/plan-fluid-loop.js, against their old lines, ./legacy/plan-fluid-loop.mjs, which
// are git's src/fluid-loop.js at df5c945. The steps: the head of tools/lib/plan-proof.mjs.
import test from 'node:test';
import * as plan from '../src/plan-fluid-loop.js';
import * as legacy from './legacy/plan-fluid-loop.mjs';
import { DEVICE_ROWS } from '../src/device-profile.js';
import { proveLevers, freeOf, DRESSED_ROWS } from '../tools/lib/plan-proof.mjs';

// The spoilings of the plan that change nothing (node tools/plan-mutate.mjs src/plan-fluid-loop.js), each by its id,
// with the reason.
export const CHANGES_NOTHING = {
  // motionTarget: the target is the largest of three, velAlpha, zoomAlpha and touchFloor, each of which is 0 or more by
  // its own floor; so a floor of one of them lowered under 0 never decides it, and nor does the touch floor's cap.
  'motionTarget: 0 -> (-1) #1': 'with no zoom before (prevZoom null) zoomRate is read only by the ramp of zoomAlpha, which is 0 for any rate under 0.35: -1 and 0 both give 0',
  'motionTarget: 0 -> (-1) #2': 'the target is the largest of velAlpha, zoomAlpha and touchFloor, and the other two are never under 0 (zoomAlpha\'s own floor; touchFloor is 0, or 0.20 and up): a velAlpha under 0 never decides it',
  'motionTarget: 0 -> (-1) #3': 'the target is the largest of the three, and velAlpha (its own floor) and touchFloor are never under 0: a zoomAlpha under 0 never decides it',
  'motionTarget: 0.45 -> 0.44 #1': 'the touch\'s floor reaches 0.44 only at a px60 of 8.5, where velAlpha is already (8.5 - 1.5) / 8.5, 0.82: the cap never decides the target (the lever\'s odd)',
  'motionTarget: 0.45 -> 0.46 #1': 'the touch\'s floor would pass 0.45 only above a px60 of 8.75, where velAlpha is already past 0.85: the cap never decides the target (the lever\'s odd)',
  'motionTarget: 0 -> (-1) #4': 'where the touch\'s floor does not hold it is 0, under velAlpha and zoomAlpha, each 0 or more: -1 there never decides the target',
  // motionAlphaNext: the floor of u.
  'motionAlphaNext: 0 -> (-1) #3': 'u is 1 - motionRestMs / MOTION_SETTLE_MS where the line before has just set motionRestMs to at most MOTION_SETTLE_MS (and dtMs is 0 or more): u is never under 0, so its floor never decides',
};

// The piece the loop holds, as the old lines name it: what a call of the loop's is asked of.
const PIECE = Object.freeze({ kind: 'H', piece: 'the one the loop holds' });
// jetEngineFor and fluidTuning, as the cell answers them: what the loop worked out of them and put in s. A call of
// jetEngineFor for another piece than the one named answers with words that no cell gives, so a cell would differ.
const tunings = (s, piece) => ({
  jetEngineFor: (d) => (d === piece ? s.jetsTuning : 'jetEngineFor of another piece'),
  fluidTuning: () => s.fluidTuning,
});
// The page's level, as the old lines ask it (`deps.getTier && deps.getTier()`): there where the cell says the loop can
// ask one (hasTier), and then the cell's tier.
const levelAsked = (s) => ({ getTier: s.hasTier ? () => s.tier : undefined });

proveLevers(test, {
  plan,
  legacy,
  planFile: new URL('../src/plan-fluid-loop.js', import.meta.url),
  legacyFile: new URL('./legacy/plan-fluid-loop.mjs', import.meta.url),
  // (the loop's view on a phone is a phone with no touch: src/plan-fluid-loop.js, its head)
  rows: [...DEVICE_ROWS, ...DRESSED_ROWS],
  free: {
    engineRetuning: (dev, s) => ({ ...freeOf(dev, s), deps: { getPrintKind: () => s.printKind }, fluidDomain: PIECE, ...tunings(s, PIECE) }),
    engineTuning: (dev, s) => ({ ...freeOf(dev, s), next: PIECE, ...tunings(s, PIECE) }),
    specksOn: (dev, s) => ({ ...freeOf(dev, s), isJetsOn: () => s.jetsOn, deps: levelAsked(s) }),
    sparkOff: (dev, s) => ({ ...freeOf(dev, s), deps: levelAsked(s) }),
    // (the loop's phone flag, isPhoneGl, is the view's: src/fluid-loop.js makes the view of it)
    shutterTaps: (dev, s) => ({ ...freeOf(dev, s), isPhoneGl: dev.isPhone }),
    // (the old line asks the flag by its name: the cell answers as flags.js does for it)
    motionAlphaNext: (dev, s) => ({ ...freeOf(dev, s), flag: (name) => (name === 'fluid.motionSurrogate' ? s.motionSurrogate : 'another flag') }),
    brushSparksOff: (dev, s) => ({ ...freeOf(dev, s), deps: levelAsked(s) }),
  },
});

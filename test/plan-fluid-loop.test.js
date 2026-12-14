// The proof of lane F's levers, src/plan-fluid-loop.js, against their old lines, ./legacy/plan-fluid-loop.mjs, which
// are git's src/fluid-loop.js at df5c945. The steps: the head of tools/lib/plan-proof.mjs.
import test from 'node:test';
import * as plan from '../src/plan-fluid-loop.js';
import * as legacy from './legacy/plan-fluid-loop.mjs';
import { DEVICE_ROWS } from '../src/device-profile.js';
import { proveLevers, freeOf, DRESSED_ROWS } from '../tools/lib/plan-proof.mjs';

// The spoilings of the plan that change nothing (node tools/plan-mutate.mjs src/plan-fluid-loop.js), each by its id,
// with the reason.
export const CHANGES_NOTHING = {};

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
  },
});

// Lane E's proof: every lever of ../src/plan-fluid-parts.js against its old lines (./legacy/plan-fluid-parts.mjs), which
// are git's at df5c945: the cut, the grid over every device row (the dressed ones too: a factory given the phone's flag
// and no touch makes a phone that is no touch device), and the watch on what each reads. The steps: the head of
// tools/lib/plan-proof.mjs.
import test from 'node:test';
import * as plan from '../src/plan-fluid-parts.js';
import * as legacy from './legacy/plan-fluid-parts.mjs';
import { DEVICE_ROWS } from '../src/device-profile.js';
import { proveLevers, DRESSED_ROWS } from '../tools/lib/plan-proof.mjs';

// The spoilings of the plan that change nothing (node tools/plan-mutate.mjs src/plan-fluid-parts.js), each by its id,
// with the reason a reader can check.
export const CHANGES_NOTHING = {
  // hypZoomFrameNext: the deep rest's second test of the zoom never decides (the lever's `odd` says so).
  'hypZoomFrameNext: 2.0 -> 1.9 #2': 'where stillFrames >= 8 the first test held in this very call (else the count is 0 there), and it asks zoom >= 2.0: so zoom >= 1.9 holds as well',
};

proveLevers(test, {
  plan,
  legacy,
  planFile: new URL('../src/plan-fluid-parts.js', import.meta.url),
  legacyFile: new URL('./legacy/plan-fluid-parts.mjs', import.meta.url),
  rows: [...DEVICE_ROWS, ...DRESSED_ROWS],
  free: {},
});

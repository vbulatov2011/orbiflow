// Lane D's proof (the head of tools/lib/plan-proof.mjs, step 5): every lever of src/plan-fluid-sphere.js against its
// old lines (./legacy/plan-fluid-sphere.mjs, git's at df5c945), on every device the proof knows and on the phone with
// no touch that a unit test makes when it dresses the factory by hand (`createSphereFluidGL(gl, { isPhone: true })`),
// and that the finer window's factory makes of every phone (it is given no touch flag).
import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import * as plan from '../src/plan-fluid-sphere.js';
import * as legacy from './legacy/plan-fluid-sphere.mjs';
import { DEVICE_ROWS } from '../src/device-profile.js';
import { proveLevers, freeOf, DRESSED_ROWS, cutOf, repoOf, hasCommit } from '../tools/lib/plan-proof.mjs';

// The spoilings of the plan that change nothing (node tools/plan-mutate.mjs src/plan-fluid-sphere.js), each by its id,
// with the reason a reader can check.
export const CHANGES_NOTHING = {};

// The four sides of a face that src/fluid-sphere-gl.js gave out at BASE (its lines 37-40). They moved into the plan
// with the lever that reads them; the old lines are handed these, so that a spoiled size in the plan is seen.
const SIZES_AT_BASE = Object.freeze({ SPHERE_SIM_RES_DESKTOP: 96, SPHERE_SIM_RES_PHONE: 64, SPHERE_DYE_RES_DESKTOP: 512, SPHERE_DYE_RES_PHONE: 256 });

test('plan-fluid-sphere.js: the sizes the old lines of base are handed are git\'s lines 37-40 at BASE', (t) => {
  const repo = repoOf(fileURLToPath(new URL('.', import.meta.url)));
  if (!hasCommit(repo, plan.BASE)) { t.diagnostic(`NOT SET AGAINST GIT: git has no commit ${plan.BASE} here`); return; }
  const [lines] = cutOf(repo, plan.BASE, 'src/fluid-sphere-gl.js:37-40');
  const said = Object.fromEntries([...lines.matchAll(/^export const (\w+) = (\d+);$/gm)].map((m) => [m[1], Number(m[2])]));
  assert.deepEqual(said, { ...SIZES_AT_BASE });
});

proveLevers(test, {
  plan,
  legacy,
  planFile: new URL('../src/plan-fluid-sphere.js', import.meta.url),
  legacyFile: new URL('./legacy/plan-fluid-sphere.mjs', import.meta.url),
  rows: [...DEVICE_ROWS, ...DRESSED_ROWS],
  free: {
    base: (dev, s) => ({ ...freeOf(dev, s), ...SIZES_AT_BASE }),
  },
});

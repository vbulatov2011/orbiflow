// Lane E's proof: every lever of ../src/plan-fluid-parts.js against its old lines (./legacy/plan-fluid-parts.mjs), which
// are git's at df5c945: the cut, the grid over every device row (the dressed ones too: a factory given the phone's flag
// and no touch makes a phone that is no touch device), and the watch on what each reads. The steps: the head of
// tools/lib/plan-proof.mjs. And the one function that moved whole, computeBloomMipSizes: its text is git's, and the
// engine it left exports it again.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import * as plan from '../src/plan-fluid-parts.js';
import * as legacy from './legacy/plan-fluid-parts.mjs';
import { DEVICE_ROWS } from '../src/device-profile.js';
import { computeBloomMipSizes as bloomEngineExport } from '../src/fluid-bloom-gl.js';
import { proveLevers, DRESSED_ROWS, blocksOf, cutOf, repoOf, hasCommit } from '../tools/lib/plan-proof.mjs';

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

// The first line and the end of computeBloomMipSizes as they stand at BASE (src/fluid-bloom-gl.js:118 and 138, set
// against git below where git has BASE). Its body, 119-137, is the legacy file's block of bloomMips, which the cut test
// holds to git's lines. So without git too (tools/plan-mutate.mjs runs this test in a copy that has none), the plan's
// function is held to the old one sign for sign: every spoiling of it fails here.
const BLOOM_HEAD = 'export function computeBloomMipSizes(wPx, hPx, isPhone = false, isTouch = false) {';
const BLOOM_END = '}';

test('plan-fluid-parts.js: computeBloomMipSizes moved whole: its old lines (src/fluid-bloom-gl.js:118-138 at df5c945) sign for sign, exported again by that file', (t) => {
  assert.equal(bloomEngineExport, plan.computeBloomMipSizes, 'src/fluid-bloom-gl.js exports the plan\'s computeBloomMipSizes');
  const planFile = fileURLToPath(new URL('../src/plan-fluid-parts.js', import.meta.url));
  const legacyFile = fileURLToPath(new URL('./legacy/plan-fluid-parts.mjs', import.meta.url));
  const body = blocksOf(fs.readFileSync(legacyFile, 'utf8')).find((b) => b.name === 'bloomMips' && b.spec === 'src/fluid-bloom-gl.js:119-137');
  assert.ok(body, 'the legacy file holds computeBloomMipSizes\'s body, src/fluid-bloom-gl.js:119-137, in bloomMips');
  assert.ok(fs.readFileSync(planFile, 'utf8').includes(`\n${BLOOM_HEAD}\n${body.text}\n${BLOOM_END}\n`), 'the plan holds computeBloomMipSizes as it stood: its first line, the old body, its end');
  const repo = process.env.PLAN_PROOF_NO_GIT ? '' : repoOf(planFile);
  if (!repo || !hasCommit(repo, plan.BASE)) {
    t.diagnostic(`ITS FIRST LINE AND ITS END WERE NOT SET AGAINST GIT: ${repo ? `git has no commit ${plan.BASE} here` : 'no git repository around this tree'}`);
    return;
  }
  const [whole] = cutOf(repo, plan.BASE, 'src/fluid-bloom-gl.js:115-138');
  assert.ok(fs.readFileSync(planFile, 'utf8').includes(`\n${whole}\n`), 'the plan holds the 24 lines of computeBloomMipSizes, its comment with them, as git has them at BASE');
  const [head, end] = cutOf(repo, plan.BASE, 'src/fluid-bloom-gl.js:118,138');
  assert.deepEqual([head, end], [BLOOM_HEAD, BLOOM_END], 'the first line and the end written here are git\'s');
});

// The folder's place in Orbiflow's repository (tools/jerk-daily): the parts that reach outside it find what they need.
// Both of these fail silently when a path is wrong (cells.mjs reads the page's parser behind an existsSync, mini.mjs its
// traces inside a try/catch), so a move that broke them would go on with a rougher classifier and the default traces.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { pageSig, classOf } from '../lib/lab/cells.mjs';
import { localTraces } from '../lib/lab/mini.mjs';
import { repoOf as labRepoOf } from '../lib/lab/index.mjs';
import { DEFAULT_REPO } from '../lib/builds.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const REPO = join(ROOT, '..', '..');

test('this folder sits in Orbiflow\'s repository, at tools/jerk-daily', () => {
  for (const f of ['src/signature.js', 'src/kinds.js', 'tools/perf/traces.mjs', 'tools/lib/devices.mjs', 'package.json']) {
    assert.ok(existsSync(join(REPO, f)), f);
  }
  assert.equal(DEFAULT_REPO, REPO, 'lib/builds.mjs: the checkout this code runs from');
  assert.equal(labRepoOf({}), REPO, 'lib/lab/index.mjs: the same checkout');
});

test('the page\'s own parser classifies the cells (src/signature.js, src/kinds.js)', () => {
  assert.notEqual(pageSig, null, 'lib/lab/cells.mjs did not load the page\'s parser: the approximate classifier took over');
  assert.equal(typeof pageSig.S.parseSignature, 'function');
  assert.equal(typeof pageSig.K.kindOf, 'function');
  assert.equal(classOf('*632'), 'flat');
  assert.equal(classOf('*237'), 'hyperbolic');
  assert.equal(classOf('532'), 'spherical');
});

test('the mini\'s lab reads Orbiflow\'s trace table (tools/perf/traces.mjs)', async () => {
  const traces = await localTraces();
  assert.ok(traces.length > 0, 'lib/lab/mini.mjs found no traces: the night would time the default list');
  assert.ok(traces.every((t) => typeof t?.id === 'string'), 'each trace has an id');
});

// What the pane drew (src/pane-report.js), set against the lines it took the place of in src/disc.js
// (test/legacy/disc-cut.mjs, cut from git; their cut is checked in test/disc-uhp-collar.test.js): the painters' lane
// P1, docs/reports/refactor/design/spec-painters.md, section 3. Step 4: the record a disc begins with is the thirteen
// lets' first values, field for field, under DREW's names.

import test from 'node:test';
import assert from 'node:assert/strict';

import { DREW, createDrew } from '../src/pane-report.js';
import { drewAtFirst } from './legacy/disc-cut.mjs';
import { sameValue, show } from '../tools/lib/plan-proof.mjs';

test('a disc\'s record begins as the thirteen lets began, field for field, and each disc\'s counts are its own', () => {
  const a = createDrew(), b = createDrew(), old = drewAtFirst();
  assert.deepEqual(Object.keys(a), [...DREW], 'the record\'s fields, in DREW\'s order');
  assert.deepEqual(Object.keys(old).sort(), [...DREW].sort(), 'the legacy\'s names are DREW\'s');
  assert.ok(sameValue(a, old), `the first values: ${show(a)} | ${show(old)}`);
  for (const k of ['markStats', 'commaStats']) assert.notEqual(a[k], b[k], `${k}: two discs share one`);
  assert.notEqual(a.markStats.n, b.markStats.n);
  assert.notEqual(a.commaStats.sizes, b.commaStats.sizes);
  assert.ok(Object.isFrozen(DREW));
});

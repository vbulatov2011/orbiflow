// The Cut on extreme shapes (src/carve.js), the slowest test of the unit suite: a cut it refuses walks up to 80,000 tiles
// before it says so. It stands alone in this file so that `node --test` runs it beside the other files; the rest of the
// Cut's tests are in carve.test.js.
import test from 'node:test';
import assert from 'node:assert/strict';
import { checkState, pieces } from '../src/tree.js';
import { cut } from '../src/carve.js';
import { rng, randomState } from './support.js';
import { copies, samePattern, pick } from './_carve-helpers.js';

test('extreme shapes: a cut is made exactly or refused, never made with the pattern moved', () => {
  const R = rng(101);
  let made = 0, refused = 0;
  for (const orders of [[2, 3, 4, 5, 6, 7], [4, 2, 2, 2, 3, 2, 5], [3, 3, 3, 3, 3, 3, 3, 3]]) {
    for (let trial = 0; trial < 6; trial++) {
      let st = randomState(orders, R, { spread: 1.1 });
      for (let step = 0; step < 12; step++) {
        const P = pieces(st), big = P.list.filter((p) => p.ends.length >= 4);
        if (!big.length) break;
        const piece = pick(R, big), x = pick(R, piece.ends);
        let y = pick(R, piece.ends);
        while (y === x) y = pick(R, piece.ends);
        const before = copies(st, 2.2);
        let r;
        try { r = cut(st, x, y); } catch (e) { refused++; assert.match(e.message, /too far apart|cannot be made exactly/, e.message); continue; }
        assert.equal(checkState(r.st), null);
        assert.equal(samePattern(before, copies(r.st, 2.2), 1e-3, 2.0), null, `${orders.join('')} trial ${trial} step ${step}`);
        st = r.st; made++;
      }
    }
  }
  assert.ok(made > 30, `made ${made}, refused ${refused}`);
});

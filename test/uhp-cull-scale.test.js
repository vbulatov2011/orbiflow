// The half-plane's culling by scale (src/pattern.js, scene()'s scaleCull), the slow test of uhp-cull.test.js: a scene
// walked to the radius 7.4 for three surfaces, with and without the cache, every copy of the whole one looked for in the
// culled one. It stands alone in this file so that `node --test` runs it beside the other files; the rest of the
// half-plane's culling is in uhp-cull.test.js.
import test from 'node:test';
import assert from 'node:assert/strict';
import { makeModel, parseSignature } from '../src/model.js';
import { scene } from '../src/pattern.js';
import { dist } from '../src/hyp.js';

test('scaleCull prunes sub-pixel tiles/edges/cones early on *238, 237, *23i without dropping visible features', () => {
  const scaleCull = { Rpx: 260, kMin: 1.5, segKMin: 1.0 };
  const R = 7.4;
  for (const sig of ['*238', '237', '*23i']) {
    for (const cache of [false, true]) {
      const mFull = makeModel(parseSignature(sig));
      const mCull = makeModel(parseSignature(sig));
      const scFull = scene(mFull, R, { cache });
      const scCull = scene(mCull, R, { cache, scaleCull });

      assert.ok(
        scCull.tiles.length < scFull.tiles.length * 0.65,
        `${sig} (cache=${cache}): expected major tile reduction (${scCull.tiles.length} vs ${scFull.tiles.length})`,
      );
      assert.ok(
        scCull.segs.length <= scFull.segs.length * 0.65,
        `${sig} (cache=${cache}): expected major seg reduction (${scCull.segs.length} vs ${scFull.segs.length})`,
      );

      for (const c of scFull.cones) {
        if (scaleCull.Rpx / (1 + c.p[2]) >= scaleCull.kMin + 0.05) {
          assert.ok(
            scCull.cones.some((q) => q.f === c.f && dist(q.p, c.p) < 1e-6),
            `${sig} (cache=${cache}): missing visible cone f=${c.f} at z=${c.p[2].toFixed(2)}`,
          );
        }
      }
      for (const c of scFull.corners) {
        if (!c.ideal && scaleCull.Rpx / (1 + c.p[2]) >= scaleCull.kMin + 0.05) {
          assert.ok(
            scCull.corners.some((q) => q.k === c.k && dist(q.p, c.p) < 1e-6),
            `${sig} (cache=${cache}): missing visible corner k=${c.k} at z=${c.p[2].toFixed(2)}`,
          );
        }
      }
      for (const s of scFull.segs) {
        const kMax = Math.max(scaleCull.Rpx / (1 + s[0][2]), scaleCull.Rpx / (1 + s[1][2]));
        if (kMax >= scaleCull.segKMin + 0.05) {
          assert.ok(
            scCull.segs.some((q) => dist(q[0], s[0]) + dist(q[1], s[1]) < 1e-6),
            `${sig} (cache=${cache}): missing visible seg (kMax=${kMax.toFixed(2)})`,
          );
        }
      }
    }
  }
});

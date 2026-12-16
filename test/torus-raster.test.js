import test from 'node:test';
import assert from 'node:assert/strict';
import { torusRaster } from '../src/torus-raster.js';

// The old affine crop defines the orientation, phase, and lattice span.
// Check both circular joins and points inside an oblique repeat.
test('direct donut raster agrees with the plane crop including shear and rotation', () => {
  for (const dpr of [1, 1.25, 2]) for (const W of [360, 580]) {
    for (const basis of [[1, 0, 0, -1], [1.6, 0, .32, -1], [.6, -.8, -.8, -.6], [2, 1, -1, 3]]) {
      const Vi = [.8, .6, -.56, -.6, .8, .46, 0, 0, 1];
      const picToDom = { kind: 'E', Vi }, scaleE = 168;
      const frame = { W, H: W, dpr, scaleE, picToDom, zoom: 2.294 };
      const t = torusRaster(frame, { basis });
      assert.equal(t.zoom, frame.zoom);
      assert.equal(frame.picToDom.Vi, Vi);
      assert.ok(t.H > 2 * t.W && t.W * t.H * dpr ** 2 <= 1120 * 2520);
      const m = t.picToDom.Vi;
      for (const u of [0, .33, .5, 1]) for (const v of [0, .5, .71, 1]) {
        const x = (u * t.W - t.cx) / scaleE, y = (t.cy - v * t.H) / scaleE;
        const a = (u - .5) * basis[0] + (v - .5) * basis[2];
        const b = (u - .5) * basis[1] + (v - .5) * basis[3];
        for (const j of [0, 3]) {
          const want = Vi[j] * a - Vi[j+1] * b + Vi[j+2];
          assert.ok(Math.abs(m[j] * x + m[j+1] * y + m[j+2] - want) < 1e-12);
        }
      }
    }
  }
});

test('the ordinary Pattern camera and non-plane cameras pass through unchanged', () => {
  const plane = { picToDom: { kind: 'E' }, scaleE: 215 };
  assert.equal(torusRaster(plane, null), plane);
  for (const kind of ['S', 'H']) {
    const frame = { picToDom: { kind }, scaleE: 215 };
    assert.equal(torusRaster(frame, {}), frame);
  }
});

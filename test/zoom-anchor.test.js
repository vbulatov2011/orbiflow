import test from 'node:test';
import assert from 'node:assert/strict';
import { ZOOM_SHADERS } from '../src/fluid-zoom-gl.js';
import { HYP_ZOOM_SHADERS } from '../src/fluid-hyp-zoom-gl.js';
import { SPHERE_ZOOM_SHADERS } from '../src/fluid-sphere-zoom-gl.js';

// Read the two rings from both generated advection shaders on each geometry.
// With opposite taps paired, each ring's contribution is a sum of cosines.
function anchor(src) {
  const [, inner, diagonal] = src.match(/rIn = ([\d.]+) \* r, rDiag = ([\d.]+) \* r/);
  const taps = src.match(/vec4 dyeSmooth = ([^;]+);/)[1];
  const [center, axis, corner] = [...taps.matchAll(/([\d.]+) \* /g)].map(m => Number(m[1]));
  assert.equal((taps.match(/texture\(/g) || []).length, 8);
  return { center, axis, corner, inner: Number(inner), diagonal: Number(diagonal) };
}

for (const [geometry, table] of Object.entries({ E: ZOOM_SHADERS, H: HYP_ZOOM_SHADERS, S: SPHERE_ZOOM_SHADERS })) {
  test(geometry + ' zoom dye anchor preserves constants and has no negative frequency response', () => {
    const shaders = Object.entries(table).filter(([name]) => /_(ADVECT|MACCORMACK)_DYE_FS$/.test(name));
    assert.equal(shaders.length, 2);
    for (const [name, src] of shaders) {
      const { center, axis, corner } = anchor(src);
      const ring = 4 * (axis + corner);
      assert.ok(axis >= 0 && corner >= 0 && Math.abs(center + ring - 1) < 1e-7, name + ' preserves a constant');
      // The triangle inequality bounds all wavelengths, angles and radii, including subpixel taps.
      assert.ok(center - ring >= 0, name + ' has nonnegative response');
    }
  });
}

test('** at zoom 2.124 damps the reported parallel bands as the detail window takes over', () => {
  // At the recorded zoom the window spans 4.757 plane units at 919 pixels per unit.
  // Its minimum radius is 0.006 of the span. The old rings reinforced a 34 px wave.
  const radius = 0.006 * 4.757 * 919;
  const { center, axis, corner, inner, diagonal } = anchor(ZOOM_SHADERS.ZOOM_MACCORMACK_DYE_FS);
  for (let period = 25; period <= 47; period++) {
    const k = 2 * Math.PI * radius / period;
    const response = center + 2 * axis * (1 + Math.cos(inner * k)) + 4 * corner * Math.cos(diagonal * k);
    assert.ok(response > 0 && response <= 1, period + ' px');
  }
});

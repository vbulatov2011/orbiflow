import test from 'node:test';
import assert from 'node:assert/strict';
import { measureJetBands } from '../tools/lib/jet-bands.mjs';

// Three curved ridges about 40 pixels apart and a stronger boundary,
// on the scale observed in the zoomed Jets screenshot.
function swatch({ channel = 1, bands = 3, invert = false, transpose = false, sigma = 6, edge = 155, jitter = 0, drift = false } = {}) {
  const width = transpose ? 256 : 128, height = transpose ? 128 : 256;
  const rgba = new Uint8ClampedArray(4 * width * height);
  const bell = (x, radius) => Math.exp(-0.5 * (x / radius) ** 2);
  for (let y = 0; y < 128; y++) for (let x = 0; x < 256; x++) {
    const z = x - Math.round(7 * Math.sin(y / 35));
    let value = 35 + edge * bell(z - 201, 7);
    for (let k = 0; k < bands; k++) {
      const offset = drift && ((y >> 3) & 1) ? 16 : 0;
      value += (16 + 5 * k) * bell(z - 40 - 44 * k - offset, sigma);
    }
    value += jitter * Math.cos(1.9 * x + 2.5 * y);
    const at = 4 * (transpose ? y * width + x : x * width + y);
    rgba[at + channel] = invert ? 255 - value : value;
    rgba[at + 3] = 255;
  }
  return { width, height, rgba };
}

test('tracks smooth parallel contours in either direction and any RGB channel', () => {
  for (const transpose of [false, true]) for (const invert of [false, true]) for (const channel of [0, 1, 2]) {
    const m = measureJetBands(swatch({ transpose, invert, channel, jitter: 2 }));
    assert.equal(m.profiles, 48);
    assert.equal(m.matched, 16);
    assert.equal(m.longestSpanPx, 120);
    assert.equal(m.longest.axis, transpose ? 'row' : 'column');
    assert.equal(m.longest.channel, 'RGB'[channel]);
    assert.equal(m.longest.sign, invert ? -1 : 1);
    assert.ok(m.longest.contrast > 140);
    for (const [i, v] of m.longest.swings.entries()) assert.ok(Math.abs(v - (26 - 5 * i)) < 4);
  }
});

test('a thin swirl, a smooth main edge, noise and weak stripes without a stronger boundary remain separate', () => {
  for (const opts of [{ sigma: 1 }, { bands: 0 }, { bands: 2 }, { bands: 0, jitter: 6 }, { edge: 26 }]) {
    const m = measureJetBands(swatch(opts));
    assert.equal(m.matched, 0);
    assert.equal(m.longest, null);
  }
});

test('isolated matches that move independently of the main edge do not form a parallel run', () => {
  const m = measureJetBands(swatch({ drift: true }));
  assert.ok(m.matched > 0);
  assert.equal(m.longestSpanPx, 0);
  assert.equal(m.longest, null);
});

test('a ridge present in all three channels counts only once per profile', () => {
  const img = swatch();
  for (let i = 0; i < img.rgba.length; i += 4) img.rgba[i] = img.rgba[i + 2] = img.rgba[i + 1];
  assert.equal(measureJetBands(img).matched, 16);
});

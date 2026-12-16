import test from 'node:test';
import assert from 'node:assert/strict';
import { measureJetBands } from '../tools/lib/jet-bands.mjs';

import { measureBandSample, bandBytes } from '../src/jet-bands.js';
import { createJetMotion, PICTURE_COUNT, PICTURE_BYTES } from '../src/jet-motion.js';
import { hasVisualWarning } from '../src/skip-log-history.js';
import { readBands } from '../tools/jerk-daily/lib/bands.mjs';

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

function strips(length, options = {}, include = () => true) {
  const { rgba } = swatch({ ...options, transpose: true });
  const bytes = new Uint8Array(bandBytes(length));
  for (let i = 0; i < 16; i++) {
    if (!include(i)) continue;
    const src = i * 8 * 256 * 4;
    bytes.set(rgba.subarray(src, src + 256 * 4), i * length * 4);
  }
  return bytes;
}

test('packed RGB profiles keep no coordinates and never join unrelated groups', () => {
  for (const length of [320, 657, 1024]) for (const channel of [0, 1, 2]) for (const invert of [true, false]) {
    const m = measureBandSample(strips(length, { channel, invert, jitter: 2 }));
    assert.deepEqual(m, { profiles: 16, matched: 16, longestSpanPx: 24 });
  }
  assert.deepEqual(measureBandSample(strips(400, {}, i => i === 3 || i === 4)),
    { profiles: 16, matched: 2, longestSpanPx: 0 });
  for (const opts of [{ sigma: 1 }, { edge: 26 }, { bands: 0 }, { bands: 2 }]) {
    assert.equal(measureBandSample(strips(400, opts)).matched, 0);
  }
  for (const bytes of [0, bandBytes(319), bandBytes(320) - 1, bandBytes(1025)]) {
    assert.equal(measureBandSample(new Uint8Array(bytes)), null);
  }
});

test('a zoomed Jets burst can see broad contours with zero bright pairs and no automatic alert', () => {
  const events = [];
  for (const solver of ['sphere', 'flat', 'hyperbolic']) {
    const m = createJetMotion({ emit: kind => events.push(kind) });
    let start = 0;
    function send(w, zoom, tail) {
      let pic;
      for (let i = 0; i < PICTURE_COUNT; i++) {
        const t = start + i * 16;
        m.frame(t, solver, true, w, w, true);
        pic = m.picture(t, true, w, w, zoom);
        assert.equal(pic.bandLength, zoom && w >= 320 && i === 8 ? Math.min(1024, w) : 0);
      }
      const offset = PICTURE_COUNT * PICTURE_BYTES;
      const bytes = new Uint8Array(offset + tail.length);
      bytes.set(tail, offset);
      start += 1100;
      return () => pic.receive(bytes);
    }
    send(319, true, strips(320))();
    send(320, false, strips(320))();
    send(1600, true, strips(1024).subarray(1))();
    assert.equal(m.snapshot().bands, undefined);
    send(1600, true, strips(1024))();
    const first = m.snapshot();
    assert.equal(first.fringe.ridges, 0);
    assert.deepEqual(first.bands, { profiles: 16, matched: 16, longestSpanPx: 24 });
    assert.ok(hasVisualWarning({ frames: 9, jetMotion: { bands: first.bands } }));
    send(1600, true, strips(1024, { bands: 0 }))();
    assert.equal(first.bands.profiles, 16);
    assert.deepEqual(m.snapshot().bands, { profiles: 32, matched: 16, longestSpanPx: 24 });
    const stale = send(1600, true, strips(1024));
    m.reset();
    stale();
    assert.equal(m.snapshot()?.bands, undefined);
  }
  assert.deepEqual(events, []);
});

test('only complete groups and possible aligned spans can enter a tracker reading', () => {
  const sample = { profiles: 16, matched: 3, longestSpanPx: 16 };
  assert.deepEqual(readBands({ ...sample, pixels: [255] }), sample);
  for (const invalid of [{ profiles: 0 }, { profiles: 17 }, { profiles: 1e6 + 16 }, { matched: 17 },
    { matched: -1 }, { matched: 2 }, { longestSpanPx: 9 }, { longestSpanPx: 32 }]) {
    assert.equal(readBands({ ...sample, ...invalid }), null);
  }
});

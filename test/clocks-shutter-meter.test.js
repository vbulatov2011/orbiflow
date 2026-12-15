// Clocks shutter dark-ground meter (n-1212-194952, Principle 10) and continuous blurred travel pop guard (n-1213-090452).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createFidelityTracker } from '../src/fidelity.js';
import { lightIn, lightOut } from '../src/gl-math.js';

function makeCanvasFrame(w, h, bg, scrollRects, scrollRgb = [40, 175, 251]) {
  const buf = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let rgb = bg;
      for (const [x0, y0, x1, y1] of scrollRects) {
        if (x >= x0 && x < x1 && y >= y0 && y < y1) { rgb = scrollRgb; break; }
      }
      const i = 4 * (y * w + x);
      buf[i] = rgb[0]; buf[i + 1] = rgb[1]; buf[i + 2] = rgb[2]; buf[i + 3] = 255;
    }
  }
  return buf;
}

test('Principle 10: Clocks shutter turn detects dark-ground blackening (19->15 1-pass and 19->10 2-pass) and ignores steady ground (n-1212-194952)', () => {
  const W = 64, H = 64;
  const rectsRest = [[12, 12, 24, 24], [38, 36, 50, 48]];
  const rectsBlur = [[10, 12, 28, 24], [36, 36, 54, 48]];

  // 1) *532 2-pass darkening (19,19,23 -> 10,10,16): caught on entry (2d -> 2d-blur) and exit (2d-blur -> 2d)
  for (const [label, bgMove] of [['2-pass (19->10)', [10, 10, 16]], ['1-pass (19->15)', [15, 15, 20]]]) {
    let nowT = 1000;
    const tr = createFidelityTracker({ nowFn: () => nowT });
    tr.sampleCanvasPixels(makeCanvasFrame(W, H, [19, 19, 23], rectsRest), W, H, {
      t: nowT, source: 'clocks', renderPath: '2d', moving: false, stepPx: 0,
    });
    assert.equal(tr.get().pops, 0, `${label}: initial rest frame has 0 pops`);

    nowT += 100;
    tr.sampleCanvasPixels(makeCanvasFrame(W, H, bgMove, rectsBlur), W, H, {
      t: nowT, source: 'clocks', renderPath: '2d-blur', moving: true, stepPx: 20,
    });
    const afterEntry = tr.get();
    assert.equal(afterEntry.pops, 1, `${label}: shutter entry catches dark-ground drop`);
    assert.equal(afterEntry.events[0].kind, 'luma-pop');
    assert.equal(afterEntry.events[0].channel, 'ground-luma');
    assert.equal(afterEntry.events[0].direction, 'drop');

    nowT += 100;
    tr.sampleCanvasPixels(makeCanvasFrame(W, H, [19, 19, 23], rectsRest), W, H, {
      t: nowT, source: 'clocks', renderPath: '2d', moving: false, stepPx: 0,
    });
    const afterExit = tr.get();
    assert.equal(afterExit.pops, 2, `${label}: shutter exit catches dark-ground restore`);
    assert.equal(afterExit.events[1].channel, 'ground-luma');
    assert.equal(afterExit.events[1].direction, 'restore');
  }

  // 2) Mid-motion 1-pass -> 2-pass dark shift (15,15,20 -> 10,10,16) caught even during high-speed blurToBlur!
  {
    let nowT = 2000;
    const tr = createFidelityTracker({ nowFn: () => nowT });
    tr.sampleCanvasPixels(makeCanvasFrame(W, H, [15, 15, 20], rectsBlur), W, H, {
      t: nowT, source: 'clocks', renderPath: '2d-blur', moving: true, stepPx: 80,
    });
    nowT += 100;
    tr.sampleCanvasPixels(makeCanvasFrame(W, H, [10, 10, 16], rectsBlur), W, H, {
      t: nowT, source: 'clocks', renderPath: '2d-blur', moving: true, stepPx: 80,
    });
    const g = tr.get();
    assert.equal(g.pops, 1, 'mid-motion 1-pass->2-pass dark shift is caught despite high speedPx');
    assert.equal(g.events[0].channel, 'ground-luma');
  }

  // 3) Steady dark ground [19,19,23] and steady light ground [255,255,255] across shutter turn emit 0 pops
  for (const [name, bg] of [['dark', [19, 19, 23]], ['light', [255, 255, 255]]]) {
    let nowT = 3000;
    const tr = createFidelityTracker({ nowFn: () => nowT });
    tr.sampleCanvasPixels(makeCanvasFrame(W, H, bg, rectsRest), W, H, {
      t: nowT, source: 'clocks', renderPath: '2d', moving: false, stepPx: 0,
    });
    nowT += 100;
    tr.sampleCanvasPixels(makeCanvasFrame(W, H, bg, rectsBlur), W, H, {
      t: nowT, source: 'clocks', renderPath: '2d-blur', moving: true, stepPx: 20,
    });
    nowT += 100;
    tr.sampleCanvasPixels(makeCanvasFrame(W, H, bg, rectsRest), W, H, {
      t: nowT, source: 'clocks', renderPath: '2d', moving: false, stepPx: 0,
    });
    assert.equal(tr.get().pops, 0, `${name}: steady ground across shutter turn emits 0 pops`);
  }
});

test('Continuous blurred Clocks/Scrolls motion across large inter-probe travel does not count geometric turnover as pops, while real pops still fire (n-1213-090452)', () => {
  const W = 64, H = 64;
  const bigScroll = [[8, 8, 52, 42]];
  const smallEdge = [[50, 50, 60, 60]];

  // 1) Spaced probes (100 ms apart) during fast blurred rotation (speedPx=60 -> 360 px travel): 0 false pops
  {
    let nowT = 4000;
    const tr = createFidelityTracker({ nowFn: () => nowT });
    for (let i = 0; i < 6; i++) {
      const rects = i % 2 === 0 ? bigScroll : smallEdge;
      tr.sampleCanvasPixels(makeCanvasFrame(W, H, [19, 19, 23], rects), W, H, {
        t: nowT, source: 'clocks', renderPath: '2d-blur', moving: true, stepPx: 60,
      });
      nowT += 100;
    }
    assert.equal(tr.get().pops, 0, 'fast continuous blurred rotation of 2-scroll surface emits 0 false pops');
  }

  // 2) Adjacent-frame pop (dtMs=16 ms) or abrupt blank-pop STILL fires even at high speedPx
  {
    let nowT = 5000;
    const tr = createFidelityTracker({ nowFn: () => nowT });
    tr.sampleCanvasPixels(makeCanvasFrame(W, H, [19, 19, 23], bigScroll), W, H, {
      t: nowT, source: 'clocks', renderPath: '2d-blur', moving: true, stepPx: 60,
    });
    nowT += 100;
    tr.sampleCanvasPixels(makeCanvasFrame(W, H, [0, 0, 0], []), W, H, {
      t: nowT, source: 'clocks', renderPath: '2d-blur', moving: true, stepPx: 60,
    });
    assert.equal(tr.get().pops, 1, 'abrupt blank frame still fires during fast blurred motion');
    assert.equal(tr.get().events[0].kind, 'blank-pop');
  }
});

test('clocks-shutter-gl uses exact inverse SHUTTER_LIGHT_GLSL (lightIn/lightOut) with 0-LSB round-trip across 0..255 in 1-pass and 2-pass (n-1212-194952)', () => {
  const src = readFileSync(new URL('../src/clocks-shutter-gl.js', import.meta.url), 'utf8');
  assert.ok(src.includes('SHUTTER_LIGHT_GLSL'), 'imports and embeds SHUTTER_LIGHT_GLSL from gl-utils.js');
  assert.ok(src.includes('lightIn(c.rgb)') && src.includes('lightOut(c.rgb)'), 'light()/stored() use the matched inverse pair');
  assert.ok(!src.includes('1.055 * pow('), 'no mismatched power-without-toe decode remains');
  for (let b = 0; b <= 255; b++) {
    const p1 = Math.round(255 * Math.max(0, Math.min(1, lightOut(lightIn(b / 255)))));
    const p2 = Math.round(255 * Math.max(0, Math.min(1, lightOut(lightIn(p1 / 255)))));
    assert.equal(p1, b, `1-pass sRGB byte ${b} round-trips bit-exact (got ${p1})`);
    assert.equal(p2, b, `2-pass sRGB byte ${b} round-trips bit-exact (got ${p2})`);
  }
});

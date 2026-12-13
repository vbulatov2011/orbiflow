// motion-naturalness.test.js: the eye model (tools/lib/retina.mjs) and the analysis of
// tools/perf/motion-naturalness.mjs, held to sequences whose answers are known. No browser: the capture is not
// run here.
//
// The sequences are of a strip of pattern that slides to the right at v pixels a frame: a reference of four sharp
// snapshots a frame, as the tool captures one, and 60 Hz displays of the same motion made with a known shutter.

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import vm from 'node:vm';

import { encodeGreyPng } from '../tools/lib/png.mjs';
import {
  blockMatch, exposureFit, eyeWeights, fineAlong, flickerError, flickerWeights, gainAt, gaussian, lightness, lightnessError,
  lumaPlane, perceptOf, planeFromLinear, planeWindow, shiftImage, smear, srgbEncode, toSrgbBytes,
} from '../tools/lib/retina.mjs';
import {
  FRAME_MS, IDEALS, SLOTS_A_FRAME, TIMELINE, VIEWS, analyzeSequences, checkReference, clockInit, exposureFingerprint,
  fadingTaps, idealTaps, makeLedger, parseArgs, poseShift, reportLines, SLIDES, slidingScores, syncPasses,
} from '../tools/perf/motion-naturalness.mjs';
import { decodePng } from '../tools/perf/stepped-cost.mjs';

// ---------------------------------------------------------------------------------------------------------------
// Sequences whose answers are known
// ---------------------------------------------------------------------------------------------------------------

const K = SLOTS_A_FRAME;                     // the reference's slots in a frame
const N = 12, BEFORE = 8, AFTER = 4;         // display frames, and the frames of reference before and after them
const A = BEFORE * K;                        // the reference slot that has display frame 0's pose
const SLOTS = (BEFORE + N + AFTER) * K;
const W = 160, H = 128;
const srgbDecode = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);

// The strip: thin bright lines leaning one way, thin bright lines leaning the other, and a few filled bars, on a
// dark ground, at spacings that never repeat. Any window 32 px wide holds lines of both leanings, so its motion is
// known in both directions (a window of parallel lines says nothing of the motion along them). Each row is kept as
// its running integral, an eighth of a pixel fine: the picture with the strip slid by any amount is then each
// pixel's exact mean over its own width, and a slide of a fraction of a pixel is as true as a whole one.
const STRIP_FROM = -700, STRIP_TO = 260;
function makeStrip() {
  let seed = 7;
  const rnd = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2 ** 32;
  const GROUND = 0.012, LINE = 0.85, BAR = 0.45, FINE = 8, LEAN = 0.4;
  const marks = [];
  for (const lean of [LEAN, -LEAN]) {
    for (let u = STRIP_FROM - 40 + 20 * rnd(); u < STRIP_TO + 40; u += 17 + 12 * rnd()) marks.push({ u0: u, lean, half: 0.9 + 0.4 * rnd() });
  }
  for (let u = STRIP_FROM + 30 * rnd(); u < STRIP_TO; u += 60 + 30 * rnd()) {
    const y0 = Math.floor(H * (0.1 + 0.3 * rnd()));
    marks.push({ bar: true, u0: u, u1: u + 10 + 4 * rnd(), y0, y1: y0 + Math.floor(H * 0.45) });
  }
  const n = (STRIP_TO - STRIP_FROM) * FINE, rows = [];
  for (let y = 0; y < H; y++) {
    const lum = new Float32Array(n).fill(GROUND);
    for (const m of marks) {
      if (m.bar && (y < m.y0 || y >= m.y1)) continue;
      const mid = m.u0 + (m.bar ? 0 : m.lean * (y - H / 2));
      const from = m.bar ? m.u0 : mid - m.half, to = m.bar ? m.u1 : mid + m.half, value = m.bar ? BAR : LINE;
      for (let k = Math.max(0, Math.ceil((from - STRIP_FROM) * FINE - 0.5)); k < n && STRIP_FROM + (k + 0.5) / FINE < to; k++) if (value > lum[k]) lum[k] = value;
    }
    const integral = new Float64Array(n + 1);
    for (let k = 0; k < n; k++) integral[k + 1] = integral[k] + lum[k] / FINE;
    rows.push(integral);
  }
  const upTo = (integral, u) => { const t = (u - STRIP_FROM) * FINE, k = Math.floor(t); return integral[k] + (integral[k + 1] - integral[k]) * (t - k); };
  /** The picture, linear luminance, with the strip slid `shift` pixels to the right and `down` whole rows down. */
  return (shift, down = 0) => {
    assert.ok(-shift >= STRIP_FROM + 1 && W - shift <= STRIP_TO - 1, `the strip does not reach a slide of ${shift} px`);
    const out = new Float32Array(W * H);
    for (let y = 0; y < H; y++) {
      const integral = rows[Math.min(H - 1, Math.max(0, y - down))];
      for (let x = 0; x < W; x++) out[y * W + x] = upTo(integral, x + 1 - shift) - upTo(integral, x - shift);
    }
    return out;
  };
}
let stripPicture = null;
const picture = (shift, down = 0) => (stripPicture || (stripPicture = makeStrip()))(shift, down);

// The strip sliding v px a frame, as the tool would have captured it:
//   reference        a sharp plane for each slot
//   shown(kind)      twelve display frames; frame n has its own moment at slot A + nK
//   exposed(e, from, to, space)   one frame: the mean of the motion from slot e + from to e + to, taken in linear
//                    light or in sRGB values
const sequences = new Map();
function sequenceAt(v) {
  if (sequences.has(v)) return sequences.get(v);
  const shiftAt = (slot) => v * slot / K;
  const reference = Array.from({ length: SLOTS }, (_, i) => planeFromLinear(picture(shiftAt(i)), W, H));
  const exposed = (e, from, to, space = 'linear', taps = 32) => {
    const sum = new Float32Array(W * H);
    for (let j = 0; j < taps; j++) {
      const im = picture(shiftAt(e + from + (j + 0.5) * (to - from) / taps));
      for (let i = 0; i < sum.length; i++) sum[i] += (space === 'srgb' ? srgbEncode(im[i]) : im[i]) / taps;
    }
    return space === 'srgb' ? sum.map(srgbDecode) : sum;
  };
  const mean = (images) => images[0].map((_, i) => images.reduce((s, im) => s + im[i], 0) / images.length);
  const kinds = {
    none: (e) => picture(shiftAt(e)),                                       // no shutter: sharp, at the frame's own moment
    box: (e) => exposed(e, -K, 0),                                          // one frame of exposure that ends at the frame's own moment
    gammaBox: (e) => exposed(e, -K, 0, 'srgb'),                             // the same, averaged in sRGB values
    comb: (e) => mean([picture(shiftAt(e)), picture(shiftAt(e - K / 2))]),  // two sharp copies half a frame apart
    comb4: (e) => mean([0, 1, 2, 3].map((j) => picture(shiftAt(e - j)))),   // four sharp copies a slot apart
    comb8: (e) => mean(Array.from({ length: 8 }, (_, j) => picture(shiftAt(e - j / 2)))),    // a shutter of 8 taps over the frame's step
    comb16: (e) => mean(Array.from({ length: 16 }, (_, j) => picture(shiftAt(e - j / 4)))),  // and of 16
    boxOnSlots: (e) => exposed(e, -K + 0.5, 0.5),                           // a box over the frame's four slots: it ends half a slot after the moment
  };
  const made = new Map();
  const shown = (kind) => {
    if (!made.has(kind)) made.set(kind, Array.from({ length: N }, (_, n) => planeFromLinear(kinds[kind](A + n * K), W, H)));
    return made.get(kind);
  };
  const seq = { v, reference, shown, exposed };
  sequences.set(v, seq);
  return seq;
}

// the analysis at the test's scale: patches of 32 px on planes of one pixel to the CSS pixel
const analyze = (seq, display, more = {}) => analyzeSequences({
  display: typeof display === 'string' ? seq.shown(display) : display, reference: seq.reference, slotOfFrame0: A, K,
  dpr: 1, ppd: 45, patch: 32, margin: 4, stepPx: seq.v, ideals: [], ...more,
});
const page = (result) => result.displays[0];
const f = (v, d = 3) => (v === null ? 'n/a' : v.toFixed(d));

// ---------------------------------------------------------------------------------------------------------------
// tools/lib/retina.mjs
// ---------------------------------------------------------------------------------------------------------------

test('eyeWeights: the weights sum to 1 and their mean age is tau x order', (t) => {
  for (const [opts, mean] of [[{ slotMs: FRAME_MS / K }, 4.94 * 9], [{ slotMs: 1 }, 4.94 * 9], [{ slotMs: 2, tauMs: 10, order: 3 }, 30]]) {
    const w = eyeWeights(opts);
    const sum = w.reduce((s, x) => s + x, 0), age = w.reduce((s, x, a) => s + x * (a + 0.5), 0) * opts.slotMs;
    t.diagnostic(`slots of ${f(opts.slotMs)} ms: ${w.length} weights, sum ${sum.toFixed(12)}, mean age ${f(age)} ms (tau x order ${f(mean)})`);
    assert.ok(Math.abs(sum - 1) < 1e-9, `sum ${sum}`);
    assert.ok(w.every((x) => x >= 0));
    assert.ok(Math.abs(age - mean) < 0.005 * mean, `mean age ${age} ms, expected ${mean}`);
  }
  // the weight rises, then falls: the eye answers most to what was shown about (order - 1) x tau ago
  const w = eyeWeights({ slotMs: 1 }), peak = w.indexOf(Math.max(...w));
  assert.ok(Math.abs(peak + 0.5 - 8 * 4.94) <= 1, `peak at ${peak} ms`);
});

test('lumaPlane and planeFromLinear: a grey of the screen and its luminance are one plane', () => {
  const rgba = new Uint8Array([188, 188, 188, 255, 0, 255, 0, 255, 255, 255, 255, 255, 0, 0, 0, 255]);
  const plane = lumaPlane(rgba, 4, 1);
  const linear = planeWindow(plane, { x: 0, y: 0, w: 4, h: 1 });
  assert.ok(Math.abs(linear[0] - srgbDecode(188 / 255)) < 0.004, `grey ${linear[0]}`);
  assert.ok(Math.abs(linear[1] - 0.7152) < 0.004, `green ${linear[1]}`);   // green carries 0.7152 of the luminance
  assert.equal(linear[2], 1);
  assert.equal(linear[3], 0);
  assert.deepEqual([...planeFromLinear(Float32Array.from([srgbDecode(188 / 255), 0.7152, 1.5, -1]), 4, 1).data], [...plane.data]);
  // a window past the plane's edge repeats the edge
  assert.deepEqual([...planeWindow(plane, { x: -2, y: -1, w: 4, h: 2 })].map((x) => +x.toFixed(4)), [0, 1, 2, 3, 0, 1, 2, 3].map((i) => +linear[Math.max(0, i - 2)].toFixed(4)));
});

test('smear, shiftImage and gaussian keep the light and move it where they say', () => {
  const S = 31, c = 15, spot = new Float32Array(S * S);
  spot[c * S + c] = 1;
  const total = (im) => im.reduce((s, x) => s + x, 0);
  const row = (im, y) => Array.from(im.subarray(y * S, (y + 1) * S));

  const smeared = smear(spot, S, S, 6, 0);
  assert.ok(Math.abs(total(smeared) - 1) < 1e-5);
  assert.ok(Math.abs(total(row(smeared, c)) - 1) < 1e-5, 'a smear along x stays in its row');
  for (let x = c - 2; x <= c + 2; x++) assert.ok(Math.abs(smeared[c * S + x] - 1 / 6) < 0.02, `even inside: ${smeared[c * S + x]} at ${x - c}`);
  assert.ok(smeared[c * S + c - 4] < 1e-6 && smeared[c * S + c + 4] < 1e-6, 'and three pixels to each side, no further');
  assert.equal(smear(spot, S, S, 0.2, 0), spot, 'a smear under a quarter pixel is the image itself');

  // the result at (x, y) is the image at (x + dx, y + dy): the spot goes the other way
  const moved = shiftImage(spot, S, S, 2.5, -1.25);
  assert.ok(Math.abs(total(moved) - 1) < 1e-5);
  assert.ok(Math.abs(moved[(c + 1) * S + c - 3] - 0.5 * 0.75) < 1e-5 && Math.abs(moved[(c + 1) * S + c - 2] - 0.5 * 0.75) < 1e-5);
  assert.ok(Math.abs(moved[(c + 2) * S + c - 3] - 0.5 * 0.25) < 1e-5 && Math.abs(moved[(c + 2) * S + c - 2] - 0.5 * 0.25) < 1e-5);
  assert.equal(shiftImage(spot, S, S, 0, 0), spot);

  const blurred = gaussian(spot, S, S, 2);
  assert.ok(Math.abs(total(blurred) - 1) < 1e-5);
  let varX = 0, varY = 0;
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { varX += blurred[y * S + x] * (x - c) ** 2; varY += blurred[y * S + x] * (y - c) ** 2; }
  assert.ok(Math.abs(varX - 4) < 0.25 && Math.abs(varY - 4) < 0.25, `variance ${varX}, ${varY} for sigma 2`);
  assert.equal(gaussian(spot, S, S, 0.2), spot);
});

test('lightness and lightnessError: L* of white is 100, of 18 % grey 50, and two flat images are their difference apart', () => {
  assert.equal(lightness(0), 0);
  assert.ok(Math.abs(lightness(1) - 100) < 1e-9);
  assert.ok(Math.abs(lightness(0.184) - 50) < 0.1);
  const S = 12, grey = new Float32Array(S * S).fill(0.184), white = new Float32Array(S * S).fill(1);
  const e = lightnessError(grey, white, S, S, 2);
  assert.ok(Math.abs(e.rms - 50) < 0.1 && Math.abs(e.p95 - 50) < 0.1);
  assert.equal(e.n, 8 * 8);
  // the margin is left out: a wild border changes nothing
  const edged = Float32Array.from(grey);
  for (let i = 0; i < S; i++) { edged[i] = 1; edged[(S - 1) * S + i] = 1; edged[i * S] = 1; edged[i * S + S - 1] = 1; }
  assert.equal(lightnessError(grey, edged, S, S, 1).rms, 0);
  assert.ok(lightnessError(grey, edged, S, S, 0).rms > 10);
  assert.equal(lightnessError(grey, white, S, S, 2, { p95: false }).rms, e.rms);
  assert.deepEqual([...toSrgbBytes(Float32Array.from([0, srgbDecode(188 / 255), 1, 2]))], [0, 188, 255, 255]);
});

test('perceptOf: an eye that tracks the motion sees it still, an eye that fixates sees it smeared', (t) => {
  const seq = sequenceAt(8), T = SLOTS - 1, flow = [8 / K, 0];   // two whole pixels a slot
  const weights = eyeWeights({ slotMs: FRAME_MS / K });
  const terms = Array.from(weights, (weight, age) => ({ plane: seq.reference[T - age], weight, age }));
  const win = { x: 64, y: 32, w: 64, h: 64 };
  const now = planeWindow(seq.reference[T], win);
  const tracking = lightnessError(perceptOf(terms, { eye: flow, win }), now, win.w, win.h).rms;
  const fixating = lightnessError(perceptOf(terms, { eye: [0, 0], win }), now, win.w, win.h).rms;
  t.diagnostic(`against the last snapshot: tracking ${f(tracking, 4)} dL*, fixating ${f(fixating)} dL*`);
  assert.ok(tracking < 0.01, `a tracking eye sees the last snapshot: ${tracking}`);
  assert.ok(fixating > 10, `a fixating eye does not: ${fixating}`);
  // a still eye over one frame held for the whole window sees that frame
  const held = Array.from(weights, (weight, age) => ({ plane: seq.reference[T], weight, age }));
  assert.ok(lightnessError(perceptOf(held, { win }), now, win.w, win.h).rms < 1e-3);
});

test('blockMatch recovers a known displacement, fractions of a pixel and both axes, to within 0.3 px', (t) => {
  const a = planeFromLinear(picture(0), W, H);
  const wins = [];
  for (const y of [16, 48, 80]) for (const x of [16, 48, 80, 112]) wins.push({ x, y, w: 32, h: 32 });
  for (const [dx, dy] of [[0, 0], [0.75, 0], [1.5, 0], [2.5, 0], [6, 0], [10.4, 0], [3.3, 2], [-4.6, -3]]) {
    const b = planeFromLinear(picture(dx, dy), W, H);
    let worst = 0;
    for (const win of wins) {
      const m = blockMatch(a, b, win, Math.max(6, Math.ceil(Math.hypot(dx, dy)) + 3));
      worst = Math.max(worst, Math.hypot(m.dx - dx, m.dy - dy));
      if (dx || dy) assert.ok(m.cost < 0.5 * m.zero, `the match is better than none at ${dx},${dy}: ${m.cost} against ${m.zero}`);
    }
    t.diagnostic(`a slide of ${dx}, ${dy} px: the worst of ${wins.length} windows is ${f(worst)} px out`);
    assert.ok(worst < 0.3, `a slide of ${dx}, ${dy} px is found to ${worst} px`);
    // (it is found to a few hundredths: a parabola along each axis by itself is out by a pixel and more on lines
    // that lean, and this holds the fit of both axes together)
    assert.ok(worst < 0.1, `a slide of ${dx}, ${dy} px is found to ${worst} px`);
  }
});

// one display frame late in a sequence, and the snapshots around its own moment
const FRAME = 8, SLOT = A + FRAME * K;
const OFFSETS = Array.from({ length: 5 * K + 1 }, (_, i) => i - 3 * K);
const whole = { x: 0, y: 0, w: W, h: H };
const weightAt = (fit, offset) => fit.weights[OFFSETS.indexOf(offset)];
const said = (fit) => `sum ${f(fit.sum)}, centre ${f(fit.centre)} slots, residual ${f(100 * fit.residual, 1)} %, weights ${OFFSETS.map((j, i) => [j, fit.weights[i]]).filter(([, w]) => w > 0.004).map(([j, w]) => `${j}:${f(w, 2)}`).join(' ')}`;

test('exposureFit: a frame averaged in linear light from its four snapshots gives each a quarter and keeps its light', (t) => {
  const seq = sequenceAt(24), linear = (plane) => planeWindow(plane, whole), encoded = (plane) => linear(plane).map(srgbEncode);
  const four = [-3, -2, -1, 0].map((j) => linear(seq.reference[SLOT + j]));
  const frame = planeFromLinear(four[0].map((_, i) => (four[0][i] + four[1][i] + four[2][i] + four[3][i]) / 4), W, H);
  const fit = exposureFit(linear(frame), OFFSETS.map((j) => linear(seq.reference[SLOT + j])), OFFSETS);
  t.diagnostic(`in linear light: ${said(fit)}`);
  for (const j of OFFSETS) assert.ok(Math.abs(weightAt(fit, j) - (j >= -3 && j <= 0 ? 0.25 : 0)) < 0.02, `weight ${weightAt(fit, j)} at ${j}`);
  assert.ok(Math.abs(fit.sum - 1) < 0.05, `sum ${fit.sum}`);
  assert.ok(Math.abs(fit.centre + 1.5) < 0.05, `centre ${fit.centre}`);
  assert.ok(fit.residual < 0.02, `residual ${fit.residual}`);
  // read in sRGB values the same frame is no such sum: the space it was averaged in is the one that fits
  const wrong = exposureFit(encoded(frame), OFFSETS.map((j) => encoded(seq.reference[SLOT + j])), OFFSETS);
  t.diagnostic(`in sRGB values:  ${said(wrong)}`);
  assert.ok(wrong.residual > 5 * fit.residual && wrong.sum > 1.1, `in sRGB values: sum ${wrong.sum}, residual ${wrong.residual}`);
});

test('exposureFit: the same frame averaged in sRGB values has lost light in linear light, and is whole in sRGB values', (t) => {
  const seq = sequenceAt(24), linear = (plane) => planeWindow(plane, whole), encoded = (plane) => linear(plane).map(srgbEncode);
  const four = [-3, -2, -1, 0].map((j) => encoded(seq.reference[SLOT + j]));
  const frame = planeFromLinear(four[0].map((_, i) => srgbDecode((four[0][i] + four[1][i] + four[2][i] + four[3][i]) / 4)), W, H);
  const inLinear = exposureFit(linear(frame), OFFSETS.map((j) => linear(seq.reference[SLOT + j])), OFFSETS);
  const inSrgb = exposureFit(encoded(frame), OFFSETS.map((j) => encoded(seq.reference[SLOT + j])), OFFSETS);
  t.diagnostic(`in linear light: ${said(inLinear)}`);
  t.diagnostic(`in sRGB values:  ${said(inSrgb)}`);
  t.diagnostic(`light lost: the frame keeps ${f(inLinear.sum, 2)} of the light of the snapshots it was made of`);
  assert.ok(inLinear.sum < 0.8, `light is lost in linear light: sum ${inLinear.sum}`);
  assert.ok(inLinear.residual > 0.1, `and the frame is no sum of snapshots there: residual ${inLinear.residual}`);
  assert.ok(Math.abs(inSrgb.sum - 1) < 0.05, `sum ${inSrgb.sum} in sRGB values`);
  assert.ok(inSrgb.residual < 0.02, `residual ${inSrgb.residual} in sRGB values`);
  for (const j of OFFSETS) assert.ok(Math.abs(weightAt(inSrgb, j) - (j >= -3 && j <= 0 ? 0.25 : 0)) < 0.02, `weight ${weightAt(inSrgb, j)} at ${j}`);
});

test('exposureFit: nothing to fit gives nothing, and one snapshot gives itself', () => {
  const a = Float32Array.from([0.1, 0.5, 0.9, 0.3]), b = Float32Array.from([0.9, 0.1, 0.2, 0.6]);
  const one = exposureFit(a.map((x) => 0.5 * x), [a, b], [-1, 0]);
  assert.ok(Math.abs(one.sum - 0.5) < 1e-6 && Math.abs(one.weights[0] - 1) < 1e-6 && Math.abs(one.centre + 1) < 1e-6 && one.residual < 1e-6);
  const dark = exposureFit(new Float32Array(4), [a, b], [-1, 0]);
  assert.deepEqual([dark.sum, dark.centre, dark.residual, ...dark.weights], [0, 0, 0, 0, 0]);
});

// ---------------------------------------------------------------------------------------------------------------
// tools/perf/motion-naturalness.mjs: the analysis
// ---------------------------------------------------------------------------------------------------------------

test('exposureFingerprint: a box that trails its frame is centred half a frame back, a comb is its two copies', (t) => {
  const seq = sequenceAt(24), win = { x: 32, y: 32, w: 96, h: 64 }, sigma = 0.4 * 24 / K;
  const print = (kind) => exposureFingerprint({ frame: seq.shown(kind)[FRAME], reference: seq.reference, slot: SLOT, win, sigma, K });
  const line = (s) => `light kept ${f(s.lightKept)}, centre ${f(s.centreFrames)} frames, residual ${f(100 * s.residual, 1)} %`;
  const box = print('box'), gammaBox = print('gammaBox'), comb = print('comb'), none = print('none');
  t.diagnostic(`box, in linear light:        ${line(box.linear)}`);
  t.diagnostic(`gamma box, in linear light:  ${line(gammaBox.linear)}`);
  t.diagnostic(`gamma box, in sRGB values:   ${line(gammaBox.srgb)}`);
  assert.deepEqual(box.offsets, OFFSETS);
  assert.ok(Math.abs(box.linear.lightKept - 1) < 0.05 && Math.abs(box.linear.centreFrames + 0.5) < 0.06 && box.linear.residual < 0.1);
  // an exposure from four slots before the moment to the moment: the three snapshots inside whole, the two at its ends half
  for (const [j, w] of [[-4, 0.125], [-3, 0.25], [-2, 0.25], [-1, 0.25], [0, 0.125]]) assert.ok(Math.abs(box.linear.weights[OFFSETS.indexOf(j)] - w) < 0.04, `weight ${box.linear.weights[OFFSETS.indexOf(j)]} at ${j}`);
  assert.ok(gammaBox.linear.lightKept < 0.8 && gammaBox.linear.residual > 0.1, 'averaged in sRGB values: light lost in linear light');
  assert.ok(Math.abs(gammaBox.srgb.lightKept - 1) < 0.05 && gammaBox.srgb.residual < 0.06 && Math.abs(gammaBox.srgb.centreFrames + 0.5) < 0.06);
  assert.ok(Math.abs(comb.linear.weights[OFFSETS.indexOf(0)] - 0.5) < 0.02 && Math.abs(comb.linear.weights[OFFSETS.indexOf(-2)] - 0.5) < 0.02 && Math.abs(comb.linear.centreFrames + 0.25) < 0.01);
  assert.ok(none.linear.weights[OFFSETS.indexOf(0)] > 0.99 && none.linear.residual < 0.01 && Math.abs(none.linear.lightKept - 1) < 0.01);
  // a frame whose own pose stands a quarter of a slot after the slot it is fitted about: the centre is counted from the pose
  const off = exposureFingerprint({ frame: seq.shown('box')[FRAME], reference: seq.reference, slot: SLOT, past: 0.25, win, sigma, K });
  assert.ok(Math.abs(off.linear.centreFrames - (box.linear.centreFrames - 0.25 / K)) < 1e-12);
  assert.deepEqual(off.linear.weights, box.linear.weights);
});

test('idealTaps: the shutters by name', () => {
  assert.deepEqual(idealTaps('none'), [{ back: 0, weight: 1 }]);
  assert.deepEqual(idealTaps('box1'), [0, 1, 2, 3].map((back) => ({ back, weight: 0.25 })));
  assert.deepEqual(idealTaps('box0.5').map((x) => x.back), [0, 1]);
  assert.equal(idealTaps('box2').length, 8);
  const tent = idealTaps('tent2'), trap = idealTaps('trap1.5');
  assert.equal(tent.length, 8);
  assert.equal(trap.length, 6);
  for (const taps of [tent, trap]) {
    assert.ok(Math.abs(taps.reduce((s, x) => s + x.weight, 0) - 1) < 1e-12);
    taps.forEach((x, i) => assert.ok(Math.abs(x.weight - taps[taps.length - 1 - i].weight) < 1e-12, 'even about its middle'));
  }
  assert.ok(tent[3].weight > tent[1].weight && tent[1].weight > tent[0].weight, 'a tent rises to its middle');
  assert.ok(Math.abs(trap[2].weight - trap[3].weight) < 1e-12 && trap[0].weight < trap[1].weight, 'a trapezoid is flat between its ramps');
  assert.deepEqual(idealTaps('box1', 8).length, 8);
  for (const bad of ['boxy', 'box', 'box0', 'gauss1', '']) assert.throws(() => idealTaps(bad), /no such ideal shutter/);
  for (const kind of IDEALS) assert.ok(idealTaps(kind).length > 0);
});

// what the page says at each capture, as the tool records it: the display's frame n stands at reference slot `at + nK`
function passes({ at = 44, play = true, displayHz = 60 } = {}) {
  const referenceInfo = Array.from({ length: SLOTS }, (_, i) => ({
    now: 500 + (i + 1) * FRAME_MS / K,
    play: play ? { kind: 'go', done: 0.2 + 0.0005 * i } : null,
    motion: { drawHz: 240, draws: 1000 + i },
  }));
  const displayInfo = Array.from({ length: N }, (_, n) => ({
    // by the clock the display stands nine slots earlier than by Play's progress: the reference draws four times as often
    now: referenceInfo[at - 9 + n * K].now,
    play: play ? { kind: 'go', done: referenceInfo[at + n * K].play.done } : null,
    motion: { drawHz: displayHz, draws: 400 + n },
  }));
  return { displayInfo, referenceInfo };
}

test("syncPasses: by Play's progress when Play runs, else by the clock", () => {
  const playing = passes();
  const byPlay = syncPasses(playing.displayInfo, playing.referenceInfo, K);
  assert.equal(byPlay.by, 'play');
  assert.equal(byPlay.slot0, 44);
  assert.ok(Math.abs(byPlay.slope - K) < 1e-9);
  assert.equal(byPlay.slots.length, N);
  const dragged = passes({ play: false });
  const byClock = syncPasses(dragged.displayInfo, dragged.referenceInfo, K);
  assert.equal(byClock.by, 'clock');
  assert.equal(byClock.slot0, 35);
  // where the clock alone has the display's frame 0 is said either way: matched by Play's count nine slots from it,
  // what a print does by the clock is compared with itself nine slots later, and the tool warns by this number
  assert.ok(Math.abs(byPlay.clockSlot0 - 35) < 1e-9 && Math.abs(byClock.clockSlot0 - 35) < 1e-9, `${byPlay.clockSlot0} ${byClock.clockSlot0}`);
  assert.ok(Math.abs(byPlay.slots[0] - byPlay.clockSlot0 - 9) < 1e-9);
  // Play paused in one pass: the clock
  const half = passes();
  half.referenceInfo[10].play = { kind: 'hold', done: 0.3 };
  assert.equal(syncPasses(half.displayInfo, half.referenceInfo, K).by, 'clock');
  // a display that runs past the reference, and one that keeps another time
  const late = passes();
  late.displayInfo.at(-1).play.done = 9;
  assert.throws(() => syncPasses(late.displayInfo, late.referenceInfo, K), /do not meet/);
  const slow = passes();
  slow.displayInfo.forEach((x, n) => { x.play.done = slow.referenceInfo[44 + n * 3].play.done; });
  assert.throws(() => syncPasses(slow.displayInfo, slow.referenceInfo, K), /do not keep one time/);
});

test("syncPasses: a hand's drag is set side by side by the picture, the clock moved by what a sharp frame says", () => {
  // The page follows a mouse through a filter stepped once a draw: at 20 px a frame its steady lag behind the hand
  // is 17.65 px at 60 Hz and 23.98 px at 240 Hz (pattern-gestures.js, DRAG_TAU = 22 ms). At one instant of the
  // clock the reference stands 6.33 px, 1.27 slots, behind the display.
  const lagAt = (dtMs) => { const g = 1 - Math.exp(-dtMs / 22); return (1 - g) / g * 20 * dtMs / FRAME_MS; };
  const shiftSlots = (lagAt(FRAME_MS / K) - lagAt(FRAME_MS)) / 5;
  assert.ok(Math.abs(shiftSlots - 1.266) < 0.001, String(shiftSlots));
  const dragged = passes({ play: false });
  const byPicture = syncPasses(dragged.displayInfo, dragged.referenceInfo, K, { shiftSlots });
  assert.equal(byPicture.by, 'picture');
  assert.ok(Math.abs(byPicture.slots[0] - (35 + shiftSlots)) < 1e-6 && byPicture.slot0 === 36 && Math.abs(byPicture.slope - K) < 1e-9);
  assert.equal(byPicture.shiftSlots, shiftSlots);
  // no sharp frame to go by: the clock; and Play's count comes first where Play runs
  assert.equal(syncPasses(dragged.displayInfo, dragged.referenceInfo, K, { shiftSlots: null }).by, 'clock');
  const playing = passes();
  assert.equal(syncPasses(playing.displayInfo, playing.referenceInfo, K, { shiftSlots }).by, 'play');
  // a shift that takes the display's frames out of the reference
  assert.throws(() => syncPasses(dragged.displayInfo, dragged.referenceInfo, K, { shiftSlots: 400 }), /do not meet: by the picture/);
});

test('poseShift: a sharp frame stands on one snapshot, or between two neighbours; a comb is no pose', () => {
  const seq = sequenceAt(24), win = { x: 32, y: 32, w: 96, h: 64 }, sigma = 0.4 * 24 / K;
  const sharp = seq.shown('none')[FRAME];
  const on = poseShift({ frame: sharp, reference: seq.reference, slot: SLOT, win, sigma, K });
  assert.ok(on && Math.abs(on.slots) < 0.02 && on.residual < 0.01, JSON.stringify(on));
  // asked about the slot before, and two after: the pose stands one slot later, and two earlier
  const later = poseShift({ frame: sharp, reference: seq.reference, slot: SLOT - 1, win, sigma, K });
  assert.ok(later && Math.abs(later.slots - 1) < 0.02, JSON.stringify(later));
  const earlier = poseShift({ frame: sharp, reference: seq.reference, slot: SLOT + 2, win, sigma, K });
  assert.ok(earlier && Math.abs(earlier.slots + 2) < 0.02, JSON.stringify(earlier));
  // two copies half a frame apart, and an exposure of a frame, are no one pose
  assert.equal(poseShift({ frame: seq.shown('comb')[FRAME], reference: seq.reference, slot: SLOT, win, sigma, K }), null);
  assert.equal(poseShift({ frame: seq.shown('box')[FRAME], reference: seq.reference, slot: SLOT, win, sigma, K }), null);
});

test('checkReference: a reference that did not advance in every slot is refused', () => {
  const good = passes().referenceInfo;
  assert.deepEqual(checkReference(good, K), { drawHz: 240, checked: { drawHz: true, draws: true, play: true } });
  // the page joined its frames into 60 Hz draws: it says so
  const at60 = passes().referenceInfo.map((x) => ({ ...x, motion: { ...x.motion, drawHz: 60 } }));
  assert.throws(() => checkReference(at60, K), /did not advance in each of its 4 slots.*60 Hz, not 240/);
  // Play stood still for a slot
  const stuck = passes().referenceInfo;
  stuck[20].play.done = stuck[19].play.done;
  assert.throws(() => checkReference(stuck, K), /Play did not move on in slot 20/);
  // no draw in a slot
  const undrawn = passes().referenceInfo;
  undrawn[31].motion.draws = undrawn[30].motion.draws;
  assert.throws(() => checkReference(undrawn, K), /no draw in slot 31/);
  // a view that does not play is held to its draws alone
  const dragged = passes({ play: false }).referenceInfo;
  assert.equal(checkReference(dragged, K).checked.play, false);
  // a page at rest draws nothing: the fault named is that nothing moves, not the reference's rate
  const atRest = passes({ play: false }).referenceInfo.map((x) => ({ ...x, motion: { drawHz: 240, draws: 1000 } }));
  assert.throws(() => checkReference(atRest, K), /^Error: nothing moves: the page drew nothing/);
});

test("analyzeSequences: the patches move as the strip does, and a display with no shutter is the ideal 'none'", (t) => {
  for (const v of [24, 6]) {
    const r = analyze(sequenceAt(v), 'none', { ideals: ['none'] });
    const worst = Math.max(...r.patches.map((p) => Math.hypot(p.flow[0] - v / K, p.flow[1])));
    t.diagnostic(`${v} px a frame: ${r.patches.length} patches, flows out by at most ${f(worst)} px a slot; lag ${f(page(r).lagFrames)} frames, fixating ${f(page(r).fix)}`);
    assert.equal(r.patches.length, 12);
    assert.ok(worst < 0.1, `flows are the strip's to ${worst} px a slot`);
    for (const p of r.patches) assert.ok(Math.abs(p.speed - v) < 0.4 && p.matchGain > 0.5, `patch ${p.c},${p.r}: ${p.speed} px a frame, gain ${p.matchGain}`);
    const [shown, ideal] = r.displays;
    assert.equal(ideal.name, 'none');
    assert.equal(shown.lagFrames, ideal.lagFrames);
    assert.ok(Math.abs(shown.fix - ideal.fix) < 1e-9 && Math.abs(shown.fixWorst - ideal.fixWorst) < 1e-9);
    assert.deepEqual(r.verdict, { ratio: 1, page: shown.fix, best: 'none', bestFix: ideal.fix });
    assert.equal(r.eye.slots, 28);
    assert.deepEqual(r.warnings, []);
  }
});

test('a fixating eye at 24 px a frame: no shutter is worse than a comb of two, and that is worse than a one-frame box', (t) => {
  const seq = sequenceAt(24);
  const none = page(analyze(seq, 'none')), comb = page(analyze(seq, 'comb')), box = page(analyze(seq, 'box'));
  t.diagnostic(`fixating eye, rms dL*: no shutter ${f(none.fix)}, comb of two ${f(comb.fix)}, one-frame box ${f(box.fix)}`);
  assert.ok(none.fix > 1.5 * comb.fix, `no shutter ${none.fix} against the comb ${comb.fix}`);
  assert.ok(comb.fix > 3 * box.fix, `the comb ${comb.fix} against the box ${box.fix}`);
  assert.ok(none.fixWorst >= none.fix && box.fixWorst >= box.fix);
  assert.equal(none.trackN, 0, 'at this speed the track of an eye leaves a picture this small');
  assert.equal(none.track, null);
});

test('a tracking eye at 6 px a frame: no shutter is better than a one-frame box (blur costs an eye that follows)', (t) => {
  const seq = sequenceAt(6);
  const none = page(analyze(seq, 'none')), box = page(analyze(seq, 'box'));
  t.diagnostic(`tracking eye, rms dL* over ${none.trackN} patches: no shutter ${f(none.track)}, one-frame box ${f(box.track)}; fixating: ${f(none.fix)}, ${f(box.fix)}`);
  assert.ok(none.trackN >= 2 && box.trackN === none.trackN);
  assert.ok(none.track < 0.85 * box.track, `no shutter ${none.track} against the box ${box.track}`);
  assert.ok(none.fix > 3 * box.fix, 'and for the eye that fixates it is the other way round');
});

test('the lag: about 0.25 to 0.5 frame with no shutter, and half a frame more for a one-frame box that trails', (t) => {
  for (const v of [6, 12]) {
    const seq = sequenceAt(v);
    const none = page(analyze(seq, 'none')), box = page(analyze(seq, 'box'));
    t.diagnostic(`${v} px a frame: lag ${f(none.lagFrames)} frames with no shutter, ${f(box.lagFrames)} with the box (${f(box.lagFrames - none.lagFrames)} more)`);
    // a frame is held for four slots, so what is on the screen is 1.5 slots old on average: 0.375 of a frame
    assert.ok(none.lagFrames >= 0.25 && none.lagFrames <= 0.5, `no shutter: ${none.lagFrames}`);
    // and the box's middle is half a frame before its frame's own moment
    assert.ok(Math.abs(box.lagFrames - none.lagFrames - 0.5) < 0.1, `the box: ${box.lagFrames - none.lagFrames} more`);
  }
});

test('the lag below a slot: a box that ends half a slot off the slots is placed to 0.1 slot, and scores lower than at whole slots', (t) => {
  // The reference's snapshot i stands for the slot from i - 1/2 to i + 1/2. A box over a frame's four slots ends at
  // a slot's boundary, and lags a whole number of slots: 3. One that ends at the frame's own moment ends half a
  // slot off, and lags 3.5 slots: no whole slot fits it.
  for (const v of [6, 24]) {
    const seq = sequenceAt(v);
    const coarse = page(analyze(seq, 'box', { refine: false })), fine = page(analyze(seq, 'box'));
    const onSlots = page(analyze(seq, 'boxOnSlots'));
    t.diagnostic(`${v} px a frame: the box off the slots lags ${f(K * fine.lagFrames)} slots (3.5), fixating ${f(fine.fix)}; at whole slots ${coarse.lagSlots}, fixating ${f(coarse.fix)}; the box on the slots lags ${f(K * onSlots.lagFrames)} (3), fixating ${f(onSlots.fix)}`);
    assert.ok(Math.abs(K * fine.lagFrames - 3.5) < 0.1, `lag ${K * fine.lagFrames} slots`);
    assert.equal(fine.lagFrames, (fine.lagSlots + fine.lagFraction) / K);
    assert.ok(Math.abs(fine.lagFraction) <= 0.5);
    assert.equal(coarse.lagFraction, 0);
    assert.ok(fine.fix < (v === 6 ? 0.85 : 0.97) * coarse.fix, `refined ${fine.fix} against ${coarse.fix} at whole slots`);
    assert.ok(Math.abs(K * onSlots.lagFrames - 3) <= 0.13, `the box on the slots: ${K * onSlots.lagFrames} slots`);
    // the two boxes are the same exposure half a slot apart: placed right, an eye cannot tell them apart
    assert.ok(Math.abs(fine.fix - onSlots.fix) < 0.03 * onSlots.fix, `${fine.fix} and ${onSlots.fix}`);
  }
});

test('an ideal shutter is continuous: the ideal box scores as an exposure of one frame, not as four copies', (t) => {
  const seq = sequenceAt(24);
  const r = analyze(seq, 'comb4', { ideals: ['box1'] });
  const copies = r.displays[0], ideal = r.displays[1], exposure = page(analyze(seq, 'boxOnSlots'));
  t.diagnostic(`fixating eye: four copies a slot apart ${f(copies.fix)}; the ideal box1 made of the same four snapshots ${f(ideal.fix)}; a true exposure of the frame's four slots ${f(exposure.fix)}`);
  assert.ok(Math.abs(ideal.fix - exposure.fix) < 0.05 * exposure.fix, `the ideal ${ideal.fix} against the exposure ${exposure.fix}`);
  assert.ok(Math.abs(ideal.lagFrames - exposure.lagFrames) <= 0.13 / K + 1e-9);
  assert.ok(copies.fix > 2 * ideal.fix, `four copies ${copies.fix} against the ideal ${ideal.fix}`);
  assert.equal(r.verdict.best, 'box1');
  assert.ok(Math.abs(r.verdict.ratio - copies.fix / ideal.fix) < 1e-12);
});

test('a box averaged in sRGB values: the fixating eye sees the light it lost', (t) => {
  const seq = sequenceAt(24);
  const gamma = analyze(seq, 'gammaBox'), box = page(analyze(seq, 'box'));
  t.diagnostic(`fixating eye: averaged in linear light ${f(box.fix)}, in sRGB values ${f(page(gamma).fix)}`);
  assert.ok(page(gamma).fix > 5 * box.fix);
});

test('analyzeSequences refuses a reference that moves once a frame, and a picture that does not move', () => {
  const seq = sequenceAt(24);
  // what the page's pacer makes of a reference finer than 240 Hz: every slot of a frame is the same draw
  const film = seq.reference.map((_, i) => seq.reference[Math.floor(i / K) * K]);
  assert.throws(() => analyze(seq, 'none', { reference: film }), /the reference does not move in every slot/);
  const still = seq.reference.map(() => seq.reference[0]);
  assert.throws(() => analyze(seq, Array.from({ length: N }, () => seq.reference[0]), { reference: still }), /nothing moves/);
  assert.throws(() => analyze(seq, 'none', { slotOfFrame0: SLOTS - 8 }), /stand at reference slots/);
  assert.throws(() => analyze(seq, 'none', { ideals: ['boxy'] }), /no such ideal shutter/);
});

test('analyzeSequences: the pictures are what the fixating eye sees in the fastest patch, the motion first', () => {
  const r = analyze(sequenceAt(24), 'box', { ideals: ['none', 'box1'], pictures: true });
  assert.deepEqual(r.pictures.names, ['motion', 'page', 'none', 'box1']);
  assert.equal(r.pictures.size, 32);
  assert.equal(r.pictures.tiles.length, 4);
  for (const tile of r.pictures.tiles) assert.equal(tile.length, 32 * 32);
  // the box looks like the motion, no shutter does not
  const far = (i) => lightnessError(r.pictures.tiles[0], r.pictures.tiles[i], 32, 32, 4).rms;
  assert.ok(far(1) < 0.5 * far(2), `the page ${far(1)} and no shutter ${far(2)} from the motion`);
  assert.ok(!('tile' in r.displays[0]) && JSON.stringify({ ...r, pictures: undefined }).length < 20000, 'no pixels in what is left for the JSON');
});

// ---------------------------------------------------------------------------------------------------------------
// tools/perf/motion-naturalness.mjs: the capture's clock, and the command
// ---------------------------------------------------------------------------------------------------------------

// The virtual clock, started in a bare stand-in for a page: the few things of a browser it touches.
function pageOnTheClock() {
  const page = {
    performance: { now: () => 987654.321 },   // the real clock: the page must not see it again
    Date: { now: () => 1 },
    events: [], contexts: [],
    document: { timeline: {}, getElementById: (id) => ({ dispatchEvent: (e) => { page.events.push({ to: id, type: e.type, x: e.clientX, y: e.clientY, buttons: e.buttons }); } }) },
    HTMLCanvasElement: class {
      getContext(kind, opts) {
        const gl = { kind, opts, finished: 0, isContextLost: () => false, finish() { gl.finished++; }, readPixels() {} };
        page.contexts.push(gl);
        return gl;
      }
    },
    MessageChannel: class {
      constructor() { const port1 = { onmessage: null }; this.port1 = port1; this.port2 = { postMessage: () => setImmediate(() => port1.onmessage && port1.onmessage({})) }; }
    },
    PointerEvent: class { constructor(type, init) { Object.assign(this, init, { type }); } },
  };
  page.window = page;
  vm.runInNewContext(`(${clockInit})()`, page);
  return page;
}

test("the virtual clock: time, timers, frames and the document's timeline are the tool's", async () => {
  const page = pageOnTheClock(), W = page.__gm, frame = 1000 / 60;
  assert.equal(page.performance.now(), 0);
  assert.equal(page.document.timeline.currentTime, 0);
  const start = page.Date.now(), seen = [];
  page.requestAnimationFrame((t) => seen.push(`frame ${t.toFixed(2)}, timeline ${page.document.timeline.currentTime.toFixed(2)}`));
  const dropped = page.requestAnimationFrame(() => seen.push('a frame that was cancelled'));
  page.cancelAnimationFrame(dropped);
  page.setTimeout(() => seen.push(`timer ${page.performance.now()}`), 10);
  page.setTimeout(() => seen.push(`late timer ${page.performance.now()}`), 30);
  page.clearTimeout(page.setTimeout(() => seen.push('a timer that was cleared'), 5));
  const every = page.setInterval(() => seen.push(`tick ${page.performance.now()}`), 4);
  await W.step(frame);
  // the timers that fell due, in order and each at its own time, then the frame at the step's end
  assert.deepEqual(seen, ['tick 4', 'tick 8', 'timer 10', 'tick 12', 'tick 16', 'frame 16.67, timeline 16.67']);
  // The Clocks read document.timeline.currentTime: were it left on the real clock, the two passes would not show
  // the same hands at the same step.
  assert.equal(page.document.timeline.currentTime, page.performance.now());
  assert.ok(Math.abs(page.performance.now() - frame) < 1e-9 && Math.abs(page.Date.now() - start - frame) < 1e-3);
  page.clearInterval(every);
  seen.length = 0;
  await W.step(frame);
  assert.deepEqual(seen, ['late timer 30']);
  // a WebGL canvas keeps its picture for the screenshot, and every step waits for it to be drawn
  const gl = new page.HTMLCanvasElement().getContext('webgl2', { alpha: false });
  assert.deepEqual({ ...gl.opts }, { alpha: false, preserveDrawingBuffer: true });
  assert.equal(new page.HTMLCanvasElement().getContext('2d', { alpha: false }).opts.preserveDrawingBuffer, undefined);
  await W.step(frame);
  assert.equal(gl.finished, 1);
  // a script of the page that throws does not stop the clock, and is told
  page.requestAnimationFrame(() => { throw new Error('the page tripped'); });
  await W.step(frame);
  assert.equal(W.errs.length, 1);
  assert.match(W.errs[0], /the page tripped/);
});

test('the drag: the hand is where the clock says, whether a frame is one step or four', async () => {
  const frame = 1000 / 60, drag = { x0: 400, y0: 300, vx: -20 / frame, vy: 6 / frame };
  const places = [];
  for (const sub of [1, K]) {
    const page = pageOnTheClock(), W = page.__gm;
    await W.stepDrag(frame);   // no hand down yet: no event
    assert.equal(page.events.length, 0);
    W.pointer('pointerdown', drag.x0, drag.y0, 1);
    W.drag = { ...drag, t0: page.performance.now() };
    for (let i = 0; i < 3 * sub; i++) await W.stepDrag(frame / sub);
    assert.deepEqual(page.events.map((e) => e.type), ['pointerdown', ...Array(3 * sub).fill('pointermove')]);
    assert.ok(page.events.every((e) => e.to === 'c2' && e.buttons === 1));
    // the hand's place at the end of each whole frame
    places.push(page.events.slice(1).filter((_, i) => (i + 1) % sub === 0).map((e) => [e.x, e.y]));
  }
  assert.equal(places[0].length, 3);
  places[0].forEach(([x, y], n) => {
    assert.ok(Math.abs(x - (400 - 20 * (n + 1))) < 1e-9 && Math.abs(y - (300 + 6 * (n + 1))) < 1e-9, `frame ${n + 1}: ${x}, ${y}`);
    assert.ok(Math.abs(x - places[1][n][0]) < 1e-9 && Math.abs(y - places[1][n][1]) < 1e-9, 'the reference drags along the same path');
  });
});

test('VIEWS: the named views and their addresses', () => {
  assert.deepEqual(VIEWS.slice(0, 6).map((v) => [v.id, v.hash, v.drag || null]), [
    ['clocks16', 'k=532&print=clocks&marks=0&rate=16&play=1', null],
    ['clocks4', 'k=532&print=clocks&marks=0&rate=4&play=1', null],
    ['ripples16', 'k=532&print=waves&marks=0&rate=16&play=1', null],
    ['ripples8-star532', 'k=*532&print=waves&marks=0&rate=8&play=1', null],
    ['voronoi16-532', 'k=532&print=chain&marks=0&rate=16&play=1', null],
    ['voronoi442-drag20', 'k=442&print=chain&marks=0', [-20, 0]],
  ]);
  for (const v of VIEWS) assert.ok(typeof v.about === 'string' && v.about.length > 10 && v.about.length < 80 && !/\n/.test(v.about), v.id);
  // a view plays, is dragged, or has a generator clicked: one of the three, and nothing else moves it
  for (const v of VIEWS) assert.equal([/(^|&)play=1(&|$)/.test(v.hash), !!v.drag, !!v.tap].filter(Boolean).length, 1, v.id);
  // the sweep (principle 0): each geometry has the pane's print, the Clocks and the Ripples at 16x; the sphere's
  // other charts are there; and so is a generator's click
  const ids = new Set(VIEWS.map((v) => v.id));
  assert.equal(ids.size, VIEWS.length, 'no id twice');
  for (const k of ['532', '237', '442']) for (const print of ['chain', 'clocks', 'waves']) {
    assert.ok(VIEWS.some((v) => v.hash.startsWith(`k=${k}&print=${print}&`) && /rate=16&play=1$/.test(v.hash)), `${k} ${print}`);
  }
  for (const chart of ['peirce', 'stereo']) assert.ok(VIEWS.some((v) => v.hash.includes(`chart=${chart}`)), chart);
  assert.deepEqual(VIEWS.filter((v) => v.tap).map((v) => v.id), ['generator237']);
  assert.equal(SLOTS_A_FRAME, 4, 'finer than 240 Hz the page joins its frames into 60 Hz draws');
  assert.ok(TIMELINE.before * SLOTS_A_FRAME >= 28, "the reference starts before the display by the eye's window at least");
});

test('parseArgs: what the command line asks for', () => {
  const none = parseArgs([]);
  assert.deepEqual(none.list.map((v) => v.id), VIEWS.map((v) => v.id));
  assert.equal(none.device, 'ipad-chrome');
  assert.ok(none.html.endsWith(path.join('docs', 'index.html')));
  assert.deepEqual([none.out, none.json, none.keep, none.pictures, none.fingerprint, none.refine], [null, null, false, false, false, true]);
  assert.deepEqual(none.ideals, [...IDEALS]);
  const some = parseArgs(['--view', 'clocks16,voronoi442-drag20', '--ideal', 'none,box1,tent2', '--fingerprint', '--pictures', '--keep', '--no-refine', '--device', 'pixel-9', '--out', 'frames', '--json', 'scores.json']);
  assert.deepEqual(some.list.map((v) => v.id), ['clocks16', 'voronoi442-drag20']);
  assert.deepEqual(some.ideals, ['none', 'box1', 'tent2']);
  assert.deepEqual([some.keep, some.pictures, some.fingerprint, some.refine, some.device], [true, true, true, false, 'pixel-9']);
  assert.ok(path.isAbsolute(some.out) && path.isAbsolute(some.json));
  const own = parseArgs(['--hash', '#k=442&print=chain', '--drag', '-12,3.5']);
  assert.deepEqual(own.list, [{ id: 'custom', hash: 'k=442&print=chain', drag: [-12, 3.5], about: '#k=442&print=chain' }]);
  assert.equal(parseArgs(['--hash', 'k=532&play=1']).list[0].drag, undefined);
  assert.deepEqual(parseArgs(['--hash', 'k=237&print=chain', '--tap']).list, [{ id: 'custom', hash: 'k=237&print=chain', tap: true, about: '#k=237&print=chain' }]);
  assert.throws(() => parseArgs(['--tap']), /--tap goes with --hash/);
  assert.throws(() => parseArgs(['--hash', 'k=442', '--tap', '--drag', '1,0']), /give one/);
  assert.throws(() => parseArgs(['--view', 'clocks99']), /no such view: clocks99/);
  assert.throws(() => parseArgs(['--view', 'clocks16', '--hash', 'k=442']), /give one/);
  assert.throws(() => parseArgs(['--drag', '1,2']), /--drag goes with --hash/);
  assert.throws(() => parseArgs(['--hash', 'k=442', '--drag', 'fast']), /two numbers/);
  assert.throws(() => parseArgs(['--device', 'toaster']), /no such device/);
  assert.throws(() => parseArgs(['--ideal', 'box1,boxy']), /no such ideal shutter/);
  assert.throws(() => parseArgs(['--out']), /needs a value/);
  assert.throws(() => parseArgs(['--frames', '3']), /unknown argument/);
});

test('reportLines: the sync, the patches, a row for each display, the meter, the exposure and the verdict', () => {
  const seq = sequenceAt(24), analysis = analyze(seq, 'box', { ideals: ['none', 'box1'] });
  const playing = passes();
  const fast = [...analysis.patches].sort((a, b) => b.speed - a.speed)[0];
  const res = {
    sync: syncPasses(playing.displayInfo, playing.referenceInfo, K), reference: checkReference(playing.referenceInfo, K), stepPx: 24, analysis,
    meter: { ghostScore: 0.125, grade: 'faint', stepPx: 24, blurActive: true, taps: 8, effectiveTaps: 8, clocks: null },
    notes: ['a note of the capture'], pageErrors: [], logs: [],
    fingerprint: [{ c: fast.c, r: fast.r, speed: fast.speed, frame: FRAME, ...exposureFingerprint({ frame: seq.shown('box')[FRAME], reference: seq.reference, slot: SLOT, win: { x: fast.x, y: fast.y, w: 32, h: 32 }, sigma: 2.4, K }) }],
  };
  const lines = reportLines(res), text = lines.join('\n');
  assert.match(lines[0], /^sync by Play's progress: display frame 0 at reference slot 44\.00, 4\.000 slots a frame \(K = 4\); the reference draws at 240 Hz$/);
  assert.match(text, /patches \(col,row: CSS px\/frame, match gain\): \d,\d: 24\.0 \(1\.00\)/);
  // a row for the page and each ideal, the lag in frames to two decimals
  for (const d of analysis.displays) assert.ok(lines.some((l) => l.startsWith(d.name.padEnd(12)) && l.includes(d.lagFrames.toFixed(2)) && l.includes(d.fix.toFixed(2)) && l.includes(d.fixWorst.toFixed(2))), d.name);
  assert.match(text, /page's meter at the last display frame: ghost score 0\.125 \(faint\), step 24\.0 px, the pane's blur on, 8 taps/);
  assert.match(text, /linear light: .*centre -0\.\d\d frames, light kept [01]\.\d\d, residual \d+\.\d %/);
  assert.match(text, /sRGB values : /);
  assert.match(text, new RegExp(`verdict: the page's fixating error is ${analysis.verdict.ratio.toFixed(2)} x the best ideal's`));
  assert.match(text, /warning: a note of the capture/);
  // the copies, where something goes fast enough for the reading
  assert.match(text, new RegExp(`copies: the fine structure left along the motion \\(rms dL\\*, a sharp eye, under 4 CSS px; ${analysis.fine.patches} patches\\): page ${analysis.fine.page.toFixed(2)}, a one-frame camera ${analysis.fine.box1.toFixed(2)}, a sharp frame ${analysis.fine.none.toFixed(2)}`));
});

test('makeLedger: a run deletes the files it made and nothing else', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'motion-naturalness-test-'));
  try {
    const theirs = path.join(root, 'theirs'), kept = path.join(theirs, 'kept.png');
    fs.mkdirSync(theirs);
    fs.writeFileSync(kept, 'not the run\'s');
    const made = makeLedger();
    made.folder(theirs);                               // there already: not the run's to remove
    const mine = path.join(root, 'out', 'view', 'display');
    made.folder(path.join(root, 'out'));
    made.folder(path.join(root, 'out', 'view'));
    made.folder(mine);
    const frames = [path.join(mine, 'f000.png'), path.join(mine, 'f001.png'), path.join(theirs, 'f000.png')];
    for (const file of frames) { made.file(file); fs.writeFileSync(file, 'frame'); }
    made.file(path.join(mine, 'f002.png'));            // noted, never written
    const sheet = path.join(root, 'out', 'view', 'percept-fix.png');
    fs.writeFileSync(sheet, 'a picture the run keeps');
    made.clear();
    for (const file of frames) assert.equal(fs.existsSync(file), false, file);
    assert.equal(fs.existsSync(mine), false, 'an emptied folder of the run goes');
    assert.equal(fs.existsSync(sheet), true, 'a file the run did not note stays, and its folder with it');
    assert.equal(fs.existsSync(kept), true);
    assert.equal(fs.existsSync(theirs), true, 'a folder that was there stays, even were it empty');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('encodeGreyPng: the picture written is the picture read', () => {
  const w = 7, h = 5, bytes = Uint8Array.from({ length: w * h }, (_, i) => (i * 37) % 256);
  const png = decodePng(encodeGreyPng(bytes, w, h));
  assert.deepEqual([png.width, png.height], [w, h]);
  for (let i = 0; i < w * h; i++) assert.deepEqual([...png.rgba.subarray(4 * i, 4 * i + 4)], [bytes[i], bytes[i], bytes[i], 255]);
  assert.throws(() => encodeGreyPng(bytes, w, h + 1), /bytes for/);
});

// ---------------------------------------------------------------------------------------------------------------
// The flicker channel (Sat 12 Dec 2026: the sustained weighting alone was asked whether it under-counts judder)
// ---------------------------------------------------------------------------------------------------------------

test('flickerWeights: a tenth of a steady light, most of a flicker near 8 Hz, little of 30 Hz', (t) => {
  const slotMs = FRAME_MS / K, w = flickerWeights({ slotMs }), still = eyeWeights({ slotMs });
  const g = (hz) => gainAt(w, slotMs, hz);
  t.diagnostic(`gain at 0, 4, 8, 12, 15, 20, 30 Hz: ${[0, 4, 8, 12, 15, 20, 30].map((hz) => f(g(hz))).join(' ')}; sustained: ${[0, 4, 8, 15, 30].map((hz) => f(gainAt(still, slotMs, hz))).join(' ')}`);
  assert.ok(Math.abs(w.reduce((a, b) => a + b, 0) - 0.1) < 1e-9, 'the weights sum to 1 - zeta');
  assert.ok(Math.abs(g(0) - 0.1) < 1e-9);
  assert.ok(g(8) > 0.6 && g(8) < 0.7, `8 Hz: ${g(8)}`);
  assert.ok(g(8) > g(4) && g(8) > g(15) && g(15) > g(20) && g(20) > g(30));
  assert.ok(g(30) < 0.08);
  assert.ok(w.length > still.length, 'its window is the longer');
  // the sustained weighting passes the whole of a steady light and less of every flicker
  assert.ok(Math.abs(gainAt(still, slotMs, 0) - 1) < 1e-9 && gainAt(still, slotMs, 8) < 0.8 && gainAt(still, slotMs, 15) < 0.45);
  // zeta 0 is the sustained weighting again
  assert.deepEqual([...flickerWeights({ slotMs, zeta: 0 })].slice(0, still.length), [...still]);
});

test('flickerError: the channels alike are no error; a difference is a step of lightness on the steady picture', () => {
  const n = 16, grey = new Float32Array(n).fill(0.2), dark = new Float32Array(n).fill(0.02), zero = new Float32Array(n), more = new Float32Array(n).fill(0.02);
  assert.equal(flickerError(zero, zero, grey, 4, 4), 0);
  assert.equal(flickerError(more, more, grey, 4, 4), 0);
  const e = flickerError(more, zero, grey, 4, 4);
  assert.ok(Math.abs(e - (lightness(0.22) - lightness(0.2))) < 1e-4, `${e}`);
  assert.ok(flickerError(more, zero, dark, 4, 4) > 2 * e, 'the same light is a larger step on a darker picture');
  assert.ok(flickerError(zero, more, dark, 4, 4) > 0, 'less light than the motion has is an error too, down to black');
});

test('the flicker channel at 24 px a frame: no shutter flickers more than a one-frame box', (t) => {
  const seq = sequenceAt(24);
  const r = analyze(seq, 'none', { ideals: ['none', 'box1', 'tent2'] });
  const [shown, none, box1, tent2] = r.displays;
  const box = page(analyze(seq, 'box'));
  t.diagnostic(`flicker channel, rms dL*: no shutter ${f(none.flick)}, ideal box1 ${f(box1.flick)}, ideal tent2 ${f(tent2.flick)}, a one-frame box drawn ${f(box.flick)}`);
  assert.ok(Math.abs(shown.flick - none.flick) < 1e-9, 'a display with no shutter is the ideal none in this channel too');
  assert.ok(none.flick > 2 * box1.flick, `no shutter ${none.flick} against box1 ${box1.flick}`);
  assert.ok(box.flick < 0.6 * none.flick, `the box drawn ${box.flick}`);
  for (const p of shown.perPatch) assert.ok(Number.isFinite(p.flick) && p.flick >= 0);
  assert.deepEqual(r.warnings, []);
});

// ---------------------------------------------------------------------------------------------------------------
// Copies: the fine structure a frame keeps along its own motion
// ---------------------------------------------------------------------------------------------------------------

test('fineAlong: a sharp picture is full of fine structure along a slide, the same picture smeared along it has next to none', (t) => {
  const im = picture(0), smeared = smear(im, W, H, 24, 0);
  const sharpAlong = fineAlong(im, W, H, 1, 0, 4, 0.36, 16), smearedAlong = fineAlong(smeared, W, H, 1, 0, 4, 0.36, 16);
  const smearedAcross = fineAlong(smeared, W, H, 0, 1, 4, 0.36, 16);
  t.diagnostic(`rms dL*: sharp, along x ${f(sharpAlong)}; smeared 24 px along x, read along x ${f(smearedAlong)}, read along y ${f(smearedAcross)}`);
  assert.ok(sharpAlong > 10, `${sharpAlong}`);
  assert.ok(smearedAlong < 0.1 * sharpAlong, `${smearedAlong} against ${sharpAlong}`);
  // a flat image has none, in any direction
  assert.equal(fineAlong(new Float32Array(W * H).fill(0.3), W, H, 0.6, 0.8, 4, 0.36, 8), 0);
});

test('copies at 24 px a frame: none in an even exposure, more the fewer the taps, and the whole picture with no shutter', (t) => {
  const seq = sequenceAt(24);
  const fine = (kind) => analyze(seq, kind).fine;
  const none = fine('none'), comb = fine('comb'), comb4 = fine('comb4'), comb8 = fine('comb8'), comb16 = fine('comb16'), box = fine('box');
  t.diagnostic(`rms dL*: no shutter ${f(none.page)}, 2 copies ${f(comb.page)}, 4 copies ${f(comb4.page)}, 8 taps (3 px apart) ${f(comb8.page)}, 16 taps (1.5 px) ${f(comb16.page)}, an even exposure ${f(box.page)}; the camera's yardstick ${f(box.box1)}, the sharp picture ${f(box.none)}`);
  // the order: every step fewer taps leaves more
  assert.ok(none.page > comb.page && comb.page > comb4.page && comb4.page > comb8.page && comb8.page > comb16.page && comb16.page > box.page, 'the order');
  // an even exposure is at the camera's own reading, and a frame with no shutter at the sharp picture's
  assert.ok(Math.abs(box.page - box.box1) < 0.3 * box.box1, `an even exposure ${box.page} against the yardstick ${box.box1}`);
  assert.ok(Math.abs(none.page - none.none) < 1e-9, 'no shutter is the sharp picture');
  // taps 3 px apart are seen (the scores of the softer eye barely move for them), taps 1.5 px apart a little
  assert.ok(comb8.page > 3 * box.page, `8 taps ${comb8.page} against ${box.page}`);
  assert.ok(comb16.page > 1.3 * box.page && comb16.page < 0.5 * comb8.page, `16 taps ${comb16.page}`);
  const fix8 = page(analyze(seq, 'comb8')).fix, fixBox = page(analyze(seq, 'box')).fix;
  t.diagnostic(`the fixating eye's own score for the same two: 8 taps ${f(fix8)}, an even exposure ${f(fixBox)}`);
  assert.ok(comb8.page / box.page > 2 * (fix8 / fixBox), 'the copies reading tells 8 taps from an even exposure far better than the score does');
  for (const r of [none, comb, box]) assert.ok(r.patches > 0 && r.spanPx === 4 && Math.abs(r.sigmaPx - 0.36) < 1e-9);
  // each patch's own reading, of which the whole is the root mean square: where on the picture the copies are
  for (const r of [comb8, box]) {
    assert.equal(r.byPatch.length, r.patches);
    for (const k of ['page', 'box1', 'none']) assert.ok(Math.abs(Math.sqrt(r.byPatch.reduce((q, b) => q + b[k] ** 2, 0) / r.patches) - r[k]) < 1e-9, k);
  }
  // the print names how many patches keep over one and a half times the camera's, and the worst of them
  const lineOf = (kind) => reportLines({
    sync: { by: 'clock', slots: [SLOT], slope: K }, reference: { drawHz: 240 }, stepPx: 24, analysis: analyze(seq, kind),
    meter: { ghostScore: null, grade: null, stepPx: null, blurActive: null, taps: null }, notes: [], pageErrors: [], logs: [],
  }).find((l) => l.startsWith('copies:'));
  const worst = [...comb8.byPatch].sort((x, y) => y.page - x.page)[0];
  assert.ok(lineOf('comb8').endsWith(`; ${comb8.patches} of ${comb8.patches} patches keep over one and a half times the camera's (the worst, ${worst.c},${worst.r}: ${worst.page.toFixed(2)} against ${worst.box1.toFixed(2)})`), lineOf('comb8'));
  assert.ok(lineOf('box').endsWith("; no patch keeps over one and a half times the camera's"), lineOf('box'));
});

test('copies: no reading where the step is too short for an even exposure to have smoothed 4 px', () => {
  assert.equal(analyze(sequenceAt(6), 'box').fine, null);
  assert.ok(analyze(sequenceAt(12), 'box').fine, 'at 12 px a frame there is one');
});

// The ghosts reading (the head of tools/perf/motion-naturalness.mjs, "Ghosts are read apart too"). His note of Sat
// 12 Dec 2026, of frames exposed over an even step: "I'm seeing ghosting there, but the ghosting detector isn't
// logging them". The scores of the two eyes could not tell those frames from a tent's; this reading has to.
test('fadingTaps: an exposure that fades is its own heights at the slots, so the ideal follows the path from snapshot to snapshot', () => {
  const w = (soft, k = 4) => fadingTaps(soft, k).map((x) => [x.back, +x.weight.toFixed(4)]);
  // a tent of two frames; ramps of half a frame; ramps of a slot. None stands on the frame's own moment or beyond the end.
  assert.deepEqual(w(1), [[1, 0.0625], [2, 0.125], [3, 0.1875], [4, 0.25], [5, 0.1875], [6, 0.125], [7, 0.0625]]);
  assert.deepEqual(w(0.5), [[1, 0.125], [2, 0.25], [3, 0.25], [4, 0.25], [5, 0.125]]);
  assert.deepEqual(w(0.25), [[1, 0.25], [2, 0.25], [3, 0.25], [4, 0.25]]);
  // a frame more is the tent averaged once more: three frames long, even about its middle, no corner left
  const three = fadingTaps(2);
  assert.deepEqual(three.map((x) => x.back), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]);
  for (let i = 0; i < 5; i++) assert.ok(Math.abs(three[i].weight - three[10 - i].weight) < 1e-6 && three[i].weight < three[i + 1].weight);
  for (const soft of [0.25, 0.5, 0.75, 1, 1.5, 2]) {
    const taps = fadingTaps(soft), sum = taps.reduce((q, x) => q + x.weight, 0), mid = taps.reduce((q, x) => q + x.weight * x.back, 0);
    assert.ok(Math.abs(sum - 1) < 1e-9, `soft ${soft}: the weights sum to ${sum}`);
    // its middle stands half its length back: (1 + soft) frames, 4 slots each
    assert.ok(Math.abs(mid - 2 * (1 + soft)) < 0.02, `soft ${soft}: the middle is ${mid} slots back`);
  }
  // at another number of slots a frame the shape is the same
  assert.deepEqual(w(1, 2), [[1, 0.25], [2, 0.5], [3, 0.25]]);
});

test('the ghosts of a strip: an even step reads as the ideal even step, far under no exposure, and a tent of two far under that', (t) => {
  for (const v of [24, 12]) {
    const seq = sequenceAt(v), ideals = ['none', 'box1', 'trap1.5', 'tent2'];
    const even = analyze(seq, 'box', { ideals, ghostsOnly: true }), g = even.ghost;
    assert.ok(g && g.windows.length >= 1, `${v} px a frame: a window of the strip moves as one piece`);
    assert.deepEqual(Object.keys(g.ideals), ideals);
    t.diagnostic(`${v} px a frame, window ${g.windowPx} px: an even step ${f(g.page, 2)}; ideals none ${f(g.ideals.none, 2)}, box1 ${f(g.ideals.box1, 2)}, trap1.5 ${f(g.ideals['trap1.5'], 2)}, tent2 ${f(g.ideals.tent2, 2)}`);
    for (const w of g.windows) assert.ok(Math.abs(w.speed - v) < 0.5, `the window's flow is the strip's (${w.speed} px a frame)`);
    // the display's frames are an even step: the reading is the ideal even step's, to a tenth
    assert.ok(Math.abs(g.page / g.ideals.box1 - 1) < 0.1, `${v} px: an even step reads ${f(g.page, 2)}, the ideal ${f(g.ideals.box1, 2)}`);
    // an even step takes most of the ghosts away and leaves its hard ends; each longer exposure leaves less
    assert.ok(g.ideals.box1 < 0.3 * g.ideals.none, `${v} px: ${f(g.ideals.box1, 2)} of ${f(g.ideals.none, 2)}`);
    assert.ok(g.ideals['trap1.5'] < 0.85 * g.ideals.box1, `${v} px: a step and a half leaves less (${f(g.ideals['trap1.5'], 2)})`);
    assert.ok(g.ideals.tent2 < 0.4 * g.ideals.box1, `${v} px: a tent of two leaves well under half (${f(g.ideals.tent2, 2)})`);
    // frames with no exposure read as the ideal with none, and worse than every exposure
    const sharp = analyze(seq, 'none', { ideals, ghostsOnly: true }).ghost;
    assert.ok(Math.abs(sharp.page / sharp.ideals.none - 1) < 0.1, `${v} px: no shutter reads ${f(sharp.page, 2)}, the ideal ${f(sharp.ideals.none, 2)}`);
    assert.ok(sharp.page > 3 * g.page);
    // a comb of four copies a slot apart stands between the two
    const comb = analyze(seq, 'comb4', { ideals: ['box1'], ghostsOnly: true }).ghost;
    assert.ok(comb.page > 1.1 * g.page && comb.page < sharp.page, `${v} px: four copies read ${f(comb.page, 2)}`);
    // the reading alone: the two eyes' scores are left out, and the patches still say how the picture moves
    assert.deepEqual(even.displays, []);
    assert.ok(even.patches.length > 0);
  }
  // with the scores, the reading is the same and is printed
  const seq = sequenceAt(24), both = analyze(seq, 'box', { ideals: ['box1', 'tent2'] }), alone = analyze(seq, 'box', { ideals: ['box1', 'tent2'], ghostsOnly: true });
  assert.ok(both.displays.length === 3 && both.ghost);
  assert.ok(Math.abs(both.ghost.page - alone.ghost.page) < 1e-9);
  const playing = passes();
  const text = reportLines({
    sync: syncPasses(playing.displayInfo, playing.referenceInfo, K), reference: checkReference(playing.referenceInfo, K), stepPx: 24, analysis: both,
    meter: { ghostScore: 0.125, grade: 'faint', stepPx: 24, blurActive: true, taps: 8, effectiveTaps: 8, clocks: null }, notes: [], pageErrors: [], logs: [],
  }).join('\n');
  assert.match(text, /ghosts: what an eye at rest sees of detail too fast for the frame rate \(jnd; 1 window of \d+ CSS px\): page \d+\.\d/);
  assert.match(text, /box1 \d+\.\d, tent2 \d+\.\d/);
  // and it can be left out
  assert.equal(analyze(seq, 'box', { ghosts: false }).ghost, null);
});

test('slidingScores: the score over the patches that slide as one piece; nothing when all of them do, or none', () => {
  const analysis = {
    // the last patch was matched and not scored: it does not count
    patches: [{ c: 1, r: 1, matchGain: 0.99 }, { c: 2, r: 1, matchGain: 0.95 }, { c: 3, r: 1, matchGain: 0.4 }, { c: 4, r: 1, matchGain: 0.97 }],
    displays: [
      { name: 'page', perPatch: [{ c: 1, r: 1, fix: 0.3 }, { c: 2, r: 1, fix: 0.4 }, { c: 3, r: 1, fix: 2 }] },
      { name: 'box1', perPatch: [{ c: 1, r: 1, fix: 0.3 }, { c: 2, r: 1, fix: 0.3 }, { c: 3, r: 1, fix: 0.3 }] },
    ],
  };
  const s = slidingScores(analysis);
  assert.deepEqual([s.gain, s.patches, s.of], [SLIDES, 2, 3]);
  assert.deepEqual(s.displays.map((d) => d.name), ['page', 'box1']);
  // the root of the mean square over the two that slide: the patch that turns (2.00 against 0.30) is left out
  assert.ok(Math.abs(s.displays[0].fix - Math.sqrt((0.09 + 0.16) / 2)) < 1e-12);
  assert.ok(Math.abs(s.displays[1].fix - 0.3) < 1e-12);
  assert.equal(slidingScores(analysis, 0.3), null, 'every scored patch slides: the whole score says it');
  assert.equal(slidingScores(analysis, 0.995), null, 'no patch slides');
  // the print has the line when some patch does not slide, and only then
  const whole = analyze(sequenceAt(24), 'box');
  const res = (a) => ({
    sync: { by: 'clock', slots: [SLOT], slope: K }, reference: { drawHz: 240 }, stepPx: 24, analysis: a,
    meter: { ghostScore: null, grade: null, stepPx: null, blurActive: null, taps: null }, notes: [], pageErrors: [], logs: [],
  });
  const line = (a) => reportLines(res(a)).find((l) => l.startsWith('where the picture slides as one piece'));
  assert.equal(slidingScores(whole), null, 'a pure slide: every patch slides');
  assert.equal(line(whole), undefined);
  const scored = whole.displays[0].perPatch.length;
  assert.ok(scored > 1, 'more than one patch is scored');
  const first = whole.displays[0].perPatch[0];
  const turned = { ...whole, patches: whole.patches.map((q) => (q.c === first.c && q.r === first.r ? { ...q, matchGain: 0.5 } : q)) };
  const got = line(turned);
  assert.ok(got && got.includes(`(${scored - 1} of ${scored} patches, match gain ${SLIDES} or more)`), got);
  assert.ok(got.includes('the fixating eye: page ') && got.endsWith('; in the other patches the yardsticks are a guess'), got);
});

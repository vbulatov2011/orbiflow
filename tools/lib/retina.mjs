// retina.mjs: what an eye sees of a sequence of frames, and how far that is from what it would see of the motion
// itself. Pure functions on arrays of luminance: no files, no browser. tools/perf/motion-naturalness.mjs is built
// on it, and test/motion-naturalness.test.js holds each function to a sequence whose answer is known.
//
//   a plane   { w, h, data }: a picture's luminance (linear light, white = 1), one byte a pixel in a gamma
//             encoding, so that a hundred screenshots fit in memory
//   an image  a Float32Array of linear luminance, row by row
//   a window  { x, y, w, h } in a plane's pixels
//
// Light adds in linear light: every sum over frames, every smear and every blur here is of linear luminance.

const GAMMA = 2.2;                       // the planes' own encoding: a byte holds luminance ** (1 / 2.2)
const SRGB = new Float32Array(256);      // an sRGB byte as linear light
const DEC = new Float32Array(256);       // a plane's byte as linear luminance
for (let i = 0; i < 256; i++) {
  const c = i / 255;
  SRGB[i] = c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  DEC[i] = c ** GAMMA;
}
const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

/** The plane of an RGBA picture (sRGB bytes, as a screenshot has them): its luminance by the Rec. 709 weights. */
export function lumaPlane(rgba, w, h) {
  const data = new Uint8Array(w * h);
  for (let i = 0, p = 0; i < data.length; i++, p += 4) {
    const y = 0.2126 * SRGB[rgba[p]] + 0.7152 * SRGB[rgba[p + 1]] + 0.0722 * SRGB[rgba[p + 2]];
    data[i] = Math.round(255 * y ** (1 / GAMMA));
  }
  return { w, h, data };
}

/** The plane of an image: for a sequence made by a program rather than captured. Values outside 0 to 1 are cut. */
export function planeFromLinear(image, w, h) {
  const data = new Uint8Array(w * h);
  for (let i = 0; i < data.length; i++) data[i] = Math.round(255 * clamp(image[i], 0, 1) ** (1 / GAMMA));
  return { w, h, data };
}

// out += weight x the plane inside the window; past the plane's edge the edge is repeated
function addWindow(out, plane, win, weight) {
  const { w, h, data } = plane;
  const cols = new Int32Array(win.w);
  for (let x = 0; x < win.w; x++) cols[x] = clamp(win.x + x, 0, w - 1);
  for (let y = 0; y < win.h; y++) {
    const o = clamp(win.y + y, 0, h - 1) * w, r = y * win.w;
    for (let x = 0; x < win.w; x++) out[r + x] += weight * DEC[data[o + cols[x]]];
  }
}

/** The image of a window of a plane. Past the plane's edge the edge is repeated. */
export function planeWindow(plane, win) {
  const out = new Float32Array(win.w * win.h);
  addWindow(out, plane, win, 1);
  return out;
}

/**
 * The eye's weighting of the recent past: one weight for each slot of `slotMs`, the newest first, summing to 1.
 * It is a cascade of `order` leaky integrators of time constant `tauMs` (a gamma function): the sustained
 * response Watson (1986) fits to flicker thresholds, without its transient lobe. Its mean age is tauMs x order.
 */
export function eyeWeights({ slotMs, tauMs = 4.94, order = 9, spanMs = 0 } = {}) {
  const span = spanMs || tauMs * (order + 4 * Math.sqrt(order) + 2);
  const n = Math.max(1, Math.ceil(span / slotMs));
  const w = new Float64Array(n);
  let sum = 0;
  for (let a = 0; a < n; a++) {
    // the mean of the gamma density over the slot, by the midpoint rule at four points
    let v = 0;
    for (let q = 0; q < 4; q++) { const t = (a + (q + 0.5) / 4) * slotMs / tauMs; v += t ** (order - 1) * Math.exp(-t); }
    w[a] = v; sum += v;
  }
  for (let a = 0; a < n; a++) w[a] /= sum;
  return w;
}

/**
 * The eye's second weighting of the recent past, the one that answers change and not light: the sustained
 * cascade less `zeta` of a slower one (`kappa` times the time constant, one stage more), which is the whole of
 * Watson's (1986) impulse response as it is remembered (4.94 ms, 9 stages; 1.33, 10 stages; 0.9). The weights are
 * signed and sum to 1 - zeta: at 0.9 it passes a tenth of a steady light, about two thirds of a flicker of 8 Hz
 * and a quarter of one of 20 Hz (gainAt). It is the channel judder and flicker are seen through: the sustained
 * weighting passes them too, but beside the whole of the steady picture.
 */
export function flickerWeights({ slotMs, tauMs = 4.94, order = 9, kappa = 1.33, zeta = 0.9 } = {}) {
  const fast = eyeWeights({ slotMs, tauMs, order }), slow = eyeWeights({ slotMs, tauMs: tauMs * kappa, order: order + 1 });
  const w = new Float64Array(Math.max(fast.length, slow.length));
  for (let a = 0; a < w.length; a++) w[a] = (a < fast.length ? fast[a] : 0) - zeta * (a < slow.length ? slow[a] : 0);
  return w;
}

/** How much of a flicker of `hz` a weighting of the past lets through (1: all of it), its slots `slotMs` long. */
export function gainAt(weights, slotMs, hz) {
  let re = 0, im = 0;
  for (let a = 0; a < weights.length; a++) { const ph = 2 * Math.PI * hz * (a + 0.5) * slotMs / 1000; re += weights[a] * Math.cos(ph); im -= weights[a] * Math.sin(ph); }
  return Math.hypot(re, im);
}

function sampleBilinear(plane, x, y) {
  const { w, h, data } = plane;
  if (x < 0) x = 0; else if (x > w - 1.001) x = w - 1.001;
  if (y < 0) y = 0; else if (y > h - 1.001) y = h - 1.001;
  const x0 = x | 0, y0 = y | 0, fx = x - x0, fy = y - y0, o = y0 * w + x0;
  const a = DEC[data[o]], b = DEC[data[o + 1]], c = DEC[data[o + w]], d = DEC[data[o + w + 1]];
  return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
}

/**
 * The image on the retina: a weighted sum of frames, each read where the eye was while it was shown.
 *   terms  [{ plane, weight, age }]: the frame on the screen `age` slots ago, and the eye's weight for that slot
 *   eye    the pixels the eye moves in a slot ([0, 0]: it fixates)
 *   win    the part of the screen the eye is on now
 * A moving eye was `eye x age` away from `win` when a frame of that age was shown, so the frame is read there.
 */
export function perceptOf(terms, { eye = [0, 0], win }) {
  const out = new Float32Array(win.w * win.h);
  if (eye[0] === 0 && eye[1] === 0) {
    // a still eye reads every frame at one place, so a frame shown for several slots is read once
    const byPlane = new Map();
    for (const t of terms) if (t.plane && t.weight) byPlane.set(t.plane, (byPlane.get(t.plane) || 0) + t.weight);
    for (const [plane, weight] of byPlane) addWindow(out, plane, win, weight);
    return out;
  }
  for (const t of terms) {
    if (!t.plane || !t.weight) continue;
    const dx = win.x - eye[0] * t.age, dy = win.y - eye[1] * t.age, wt = t.weight;
    for (let y = 0; y < win.h; y++) {
      const r = y * win.w;
      for (let x = 0; x < win.w; x++) out[r + x] += wt * sampleBilinear(t.plane, x + dx, y + dy);
    }
  }
  return out;
}

// out += the image read at (x + sx, y + sy), by bilinear weights, over n; past the image's edge the edge is repeated
function addShifted(out, img, w, h, sx, sy, n) {
  const ix = Math.floor(sx), iy = Math.floor(sy), fx = sx - ix, fy = sy - iy;
  const w00 = (1 - fx) * (1 - fy) / n, w10 = fx * (1 - fy) / n, w01 = (1 - fx) * fy / n, w11 = fx * fy / n;
  for (let y = 0; y < h; y++) {
    const y0 = clamp(y + iy, 0, h - 1), y1 = clamp(y + iy + 1, 0, h - 1);
    for (let x = 0; x < w; x++) {
      const x0 = clamp(x + ix, 0, w - 1), x1 = clamp(x + ix + 1, 0, w - 1);
      out[y * w + x] += w00 * img[y0 * w + x0] + w10 * img[y0 * w + x1] + w01 * img[y1 * w + x0] + w11 * img[y1 * w + x1];
    }
  }
}

/**
 * An image smeared evenly along a vector, half of it to each side: what a slide of (vx, vy) pixels during one
 * exposure does to it. A vector under a quarter of a pixel gives the image itself back.
 */
export function smear(img, w, h, vx, vy) {
  const len = Math.hypot(vx, vy);
  if (len < 0.25) return img;
  const n = Math.max(2, Math.ceil(len * 1.5) + 1);
  const out = new Float32Array(w * h);
  for (let k = 0; k < n; k++) { const f = (k + 0.5) / n - 0.5; addShifted(out, img, w, h, vx * f, vy * f, n); }
  return out;
}

/**
 * An image moved by (dx, dy) pixels, fractions too: the result at (x, y) is the image at (x + dx, y + dy), read
 * between pixels by bilinear weights. Within `|d| + 1` pixels of an edge the result repeats that edge.
 */
export function shiftImage(img, w, h, dx, dy) {
  if (Math.abs(dx) < 1e-6 && Math.abs(dy) < 1e-6) return img;
  const out = new Float32Array(w * h);
  addShifted(out, img, w, h, dx, dy, 1);
  return out;
}

/** A Gaussian blur of an image, sigma in pixels: the eye's optics and its sampling. Under 0.3 it gives the image itself back. */
export function gaussian(img, w, h, sigma) {
  if (sigma < 0.3) return img;
  const r = Math.ceil(sigma * 3), k = new Float32Array(2 * r + 1);
  let s = 0;
  for (let i = -r; i <= r; i++) { k[i + r] = Math.exp(-0.5 * (i / sigma) ** 2); s += k[i + r]; }
  for (let i = 0; i < k.length; i++) k[i] /= s;
  const tmp = new Float32Array(w * h), out = new Float32Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let v = 0;
    for (let i = -r; i <= r; i++) v += k[i + r] * img[y * w + clamp(x + i, 0, w - 1)];
    tmp[y * w + x] = v;
  }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let v = 0;
    for (let i = -r; i <= r; i++) v += k[i + r] * tmp[clamp(y + i, 0, h - 1) * w + x];
    out[y * w + x] = v;
  }
  return out;
}

/** CIE lightness L*, 0 to 100, of linear luminance (white = 1): equal steps of it look about equal. */
export const lightness = (y) => (y > 0.008856 ? 116 * Math.cbrt(y) - 16 : 903.3 * y);

/**
 * How far two images are apart in lightness: `rms`, the root of the mean square of the difference in L*, and
 * `p95`, the 95th centile of its size (left out, and the call quicker, with `p95: false`). `margin` pixels at
 * each edge are not counted: a smear, a blur or a shift has read past the edge there.
 */
export function lightnessError(a, b, w, h, margin = 0, { p95 = true } = {}) {
  const side = Math.max(0, w - 2 * margin), tall = Math.max(0, h - 2 * margin);
  const abs = p95 ? new Float32Array(side * tall) : null;
  let s = 0, n = 0;
  for (let y = margin; y < h - margin; y++) for (let x = margin; x < w - margin; x++) {
    const d = lightness(a[y * w + x]) - lightness(b[y * w + x]);
    s += d * d;
    if (abs) abs[n] = Math.abs(d);
    n++;
  }
  if (abs) abs.sort();
  return { rms: Math.sqrt(s / Math.max(1, n)), p95: abs && n ? abs[Math.floor(n * 0.95)] : 0, n };
}

/**
 * How far two answers of the flicker channel are apart, as the eye would see it: `shown` and `motion` are what
 * that channel gives for a display and for the motion itself (linear light, signed, about zero where nothing
 * changes), `adapt` the steady picture the eye is adapted to there (the sustained percept of the motion). The
 * difference is laid on that picture and read as a step of lightness: the root of the mean square of
 * L*(adapt + shown - motion) - L*(adapt), with `margin` pixels left out at each edge.
 */
export function flickerError(shown, motion, adapt, w, h, margin = 0) {
  let s = 0, n = 0;
  for (let y = margin; y < h - margin; y++) for (let x = margin; x < w - margin; x++) {
    const o = y * w + x, d = lightness(Math.max(0, adapt[o] + shown[o] - motion[o])) - lightness(adapt[o]);
    s += d * d; n++;
  }
  return Math.sqrt(s / Math.max(1, n));
}

/**
 * The fine structure an image keeps along a direction, as an eye sees it: how far the image, blurred by `sigma`
 * pixels (the eye), is from the same image smoothed over `span` pixels along the unit vector (ux, uy). The root
 * of the mean square of the difference in L*, with `margin` pixels left out at each edge. A frame exposed evenly
 * over a step several times `span` has next to none along its motion: an even smear lets through nothing finer
 * than itself. What a frame does keep there is copies: the taps of a shutter that stand apart, a layer drawn
 * sharp over a blurred one, or the whole of a frame that had no shutter.
 */
export function fineAlong(img, w, h, ux, uy, span, sigma, margin = 0) {
  const seen = gaussian(img, w, h, sigma);
  const smooth = smear(seen, w, h, ux * span, uy * span);
  return lightnessError(seen, smooth, w, h, margin, { p95: false }).rms;
}

function sampleClamped(p, x, y) { return DEC[p.data[clamp(y, 0, p.h - 1) * p.w + clamp(x, 0, p.w - 1)]]; }

// From a whole-pixel displacement (ix, iy) to the best one with fractions, on both axes at once: Gauss-Newton
// steps on the squared difference of the two windows, first blurred much, then little, so that the difference
// falls smoothly as one window slides over the other. (A parabola along each axis by itself, the usual shortcut,
// is out by a pixel and more where the picture is thin slanted lines: the difference falls along a diagonal
// valley there, and the whole-pixel minimum can stand far along it.) Along a valley that nothing crosses, a
// window of parallel lines only, the answer stays where it was. Null when the steps did not lower the difference.
function refineJoint(a, b, win, ix, iy) {
  const REACH = 5;   // pixels the answer may move from where it starts
  let rx = 0, ry = 0, first = 0, last = 0;
  for (const sigma of [2.5, 1]) {
    const m = REACH + 2 + Math.ceil(3 * sigma), w = win.w + 2 * m, h = win.h + 2 * m;
    const A = gaussian(planeWindow(a, { x: win.x - m, y: win.y - m, w, h }), w, h, sigma);
    const B = gaussian(planeWindow(b, { x: win.x + ix - m, y: win.y + iy - m, w, h }), w, h, sigma);
    const ww = win.w + 2, moved = new Float32Array(ww * (win.h + 2));
    // B read at the window's pixels moved by (qx, qy), and one pixel around them; then the sums over the window
    const sumsAt = (qx, qy) => {
      const jx = Math.floor(qx), jy = Math.floor(qy), fx = qx - jx, fy = qy - jy;
      const w00 = (1 - fx) * (1 - fy), w10 = fx * (1 - fy), w01 = (1 - fx) * fy, w11 = fx * fy;
      for (let y = 0; y < win.h + 2; y++) {
        const o = (y + m - 1 + jy) * w + m - 1 + jx;
        for (let x = 0; x < ww; x++) moved[y * ww + x] = w00 * B[o + x] + w10 * B[o + x + 1] + w01 * B[o + x + w] + w11 * B[o + x + w + 1];
      }
      let gxx = 0, gxy = 0, gyy = 0, bx = 0, by = 0, cost = 0;
      for (let y = 0; y < win.h; y++) for (let x = 0; x < win.w; x++) {
        const o = (y + 1) * ww + x + 1, e = A[(y + m) * w + x + m] - moved[o];
        const gx = 0.5 * (moved[o + 1] - moved[o - 1]), gy = 0.5 * (moved[o + ww] - moved[o - ww]);
        cost += e * e; gxx += gx * gx; gxy += gx * gy; gyy += gy * gy; bx += gx * e; by += gy * e;
      }
      return { cost, gxx, gxy, gyy, bx, by };
    };
    if (sigma === 1) first = sumsAt(0, 0).cost;
    for (let it = 0; it < 10; it++) {
      const q = sumsAt(rx, ry);
      // damped a little, so that the direction a window says nothing of gets no step
      const damp = 1e-3 * (q.gxx + q.gyy) + 1e-20, det = (q.gxx + damp) * (q.gyy + damp) - q.gxy * q.gxy;
      let sx = ((q.gyy + damp) * q.bx - q.gxy * q.by) / det, sy = ((q.gxx + damp) * q.by - q.gxy * q.bx) / det;
      const len = Math.hypot(sx, sy);
      if (len > 1) { sx /= len; sy /= len; }
      rx = clamp(rx + sx, -REACH, REACH); ry = clamp(ry + sy, -REACH, REACH);
      if (len < 0.003) break;
    }
    if (sigma === 1) last = sumsAt(rx, ry).cost;
  }
  return last <= first ? { dx: ix + rx, dy: iy + ry } : null;
}

/**
 * The displacement (dx, dy), in pixels, that carries plane `a` onto plane `b` inside the window: what is at
 * (x, y) in `a` is at (x + dx, y + dy) in `b`. Every displacement up to `radius` is tried at half size, the best
 * is polished by whole pixels at full size, and the fraction of a pixel is fitted on both axes together. `cost`
 * is the squared difference left at the whole-pixel answer and `zero` the one with no displacement. Where the
 * window holds edges of one direction only, the motion along them cannot be known and is left as it was found.
 */
export function blockMatch(a, b, win, radius = 12) {
  const W = win.w >> 1, H = win.h >> 1, r2 = Math.ceil(radius / 2);
  // the window and r2 pixels around it, at half size: each pixel the mean of four
  const half = (p) => {
    const w = W + 2 * r2, h = H + 2 * r2, data = new Float32Array(w * h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const sx = win.x + (x - r2) * 2, sy = win.y + (y - r2) * 2;
      data[y * w + x] = 0.25 * (sampleClamped(p, sx, sy) + sampleClamped(p, sx + 1, sy) + sampleClamped(p, sx, sy + 1) + sampleClamped(p, sx + 1, sy + 1));
    }
    return { w, data };
  };
  const A = half(a), B = half(b);
  const cost = (dx, dy) => {
    let s = 0;
    for (let y = 0; y < H; y++) {
      const ra = (y + r2) * A.w + r2, rb = (y + r2 + dy) * B.w + r2 + dx;
      for (let x = 0; x < W; x++) { const d = A.data[ra + x] - B.data[rb + x]; s += d * d; }
    }
    return s;
  };
  let best = { c: Infinity, dx: 0, dy: 0 };
  const all = [];
  for (let dy = -r2; dy <= r2; dy++) for (let dx = -r2; dx <= r2; dx++) {
    const c = cost(dx, dy);
    all.push({ c, dx, dy });
    if (c < best.c) best = { c, dx, dy };
  }
  // among near-ties the smallest displacement: a pattern that repeats matches itself a period away
  for (const q of all) if (q.c <= best.c * 1.02 + 1e-12 && Math.hypot(q.dx, q.dy) < Math.hypot(best.dx, best.dy) - 0.5) best = q;
  // at full size, downhill by single pixels from twice the answer at half size
  const full = (dx, dy) => {
    let s = 0;
    for (let y = 0; y < win.h; y++) for (let x = 0; x < win.w; x++) {
      const d = sampleClamped(a, win.x + x, win.y + y) - sampleClamped(b, win.x + x + dx, win.y + y + dy);
      s += d * d;
    }
    return s;
  };
  let fx = best.dx * 2, fy = best.dy * 2, fc = full(fx, fy);
  for (let it = 0; it < 4; it++) {
    let moved = false;
    for (const [ox, oy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const c = full(fx + ox, fy + oy);
      if (c < fc) { fc = c; fx += ox; fy += oy; moved = true; }
    }
    if (!moved) break;
  }
  const zero = full(0, 0);
  const joint = refineJoint(a, b, win, fx, fy);
  if (joint) return { dx: joint.dx, dy: joint.dy, cost: fc, zero };
  // (failing that, a parabola through the minimum along each axis)
  const vertex = (m, c0, p) => { const den = m - 2 * c0 + p; return den > 1e-12 ? clamp(0.5 * (m - p) / den, -0.5, 0.5) : 0; };
  const sx = vertex(full(fx - 1, fy), fc, full(fx + 1, fy)), sy = vertex(full(fx, fy - 1), fc, full(fx, fy + 1));
  return { dx: fx + sx, dy: fy + sy, cost: fc, zero };
}

/** Linear light, 0 to 1, as the value an sRGB picture stores for it, 0 to 1. */
export const srgbEncode = (v) => (v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055);

/** An image as sRGB bytes, to be written as a picture and looked at. */
export function toSrgbBytes(img) {
  const out = new Uint8Array(img.length);
  for (let i = 0; i < img.length; i++) out[i] = Math.round(255 * srgbEncode(clamp(img[i], 0, 1)));
  return out;
}

/**
 * The exposure a display frame was made with: the weights, none below zero, of the snapshots that best rebuild
 * it (least squares, by coordinate descent held at zero).
 *   display  the frame, an image
 *   basis    the snapshots of the motion around the frame's own moment, images of the same size
 *   offsets  each snapshot's time from the frame's own moment, in any unit
 * Returns `weights` (each snapshot's share, summing to 1), `sum` (the total before that: 1 when the frame kept
 * all the light of the snapshots it is made of, less when it lost some), `centre` (the mean offset by the
 * weights) and `residual` (the root of the squared error left, over that of the frame: 0 when the frame is such a
 * combination exactly). The images may be in any one space: fit them in linear light and again in sRGB values,
 * and the space the frames were averaged in is the one with the small residual and the sum near 1.
 */
export function exposureFit(display, basis, offsets, { sweeps = 4000 } = {}) {
  const m = basis.length, n = display.length;
  const G = Array.from({ length: m }, () => new Float64Array(m)), h = new Float64Array(m);
  let dd = 0;
  for (let i = 0; i < n; i++) dd += display[i] * display[i];
  for (let a = 0; a < m; a++) {
    const A = basis[a];
    for (let b = a; b < m; b++) { const B = basis[b]; let s = 0; for (let i = 0; i < n; i++) s += A[i] * B[i]; G[a][b] = G[b][a] = s; }
    let s = 0;
    for (let i = 0; i < n; i++) s += A[i] * display[i];
    h[a] = s;
  }
  const c = new Float64Array(m).fill(1 / Math.max(1, m));
  for (let it = 0; it < sweeps; it++) {
    let moved = 0;
    for (let a = 0; a < m; a++) {
      let r = h[a];
      for (let b = 0; b < m; b++) if (b !== a) r -= G[a][b] * c[b];
      const v = G[a][a] > 0 ? Math.max(0, r / G[a][a]) : 0;
      moved = Math.max(moved, Math.abs(v - c[a]));
      c[a] = v;
    }
    if (moved < 1e-10) break;
  }
  let sum = 0, mean = 0, left = dd;
  for (let a = 0; a < m; a++) {
    sum += c[a]; mean += c[a] * offsets[a];
    left -= 2 * c[a] * h[a];
    for (let b = 0; b < m; b++) left += c[a] * c[b] * G[a][b];
  }
  return {
    weights: Array.from(c, (v) => (sum > 0 ? v / sum : 0)),
    sum,
    centre: sum > 0 ? mean / sum : 0,
    residual: dd > 0 ? Math.sqrt(Math.max(0, left) / dd) : 0,
  };
}

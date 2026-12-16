import { readRiemannPole } from './riemann-pole.js';

// projectEuclidInto at infinity is R * (0, 0, -1). The pole can sit near
// a screen edge. Use the visible part of the comparison circle so a
// zoom does not shrink the reference ring into the hole.
// A rosette has finite support, a drawing can intentionally be empty.
export function poleRegion(G) {
  if (G?.chart !== 'riemann' || G.subtype !== 'wallpaper') return null;
  const { riemannView: R, Rpx: r, W, H, cx, cy } = G;
  if (!(r > 0 && R?.[8] < 0)) return null;
  const x = cx - r * R[2], y = cy + r * R[5];
  if (!(x >= 0 && x <= W && y >= 0 && y <= H)) return null;
  const margin = r - Math.hypot(x - cx, y - cy);
  const radius = Math.floor(Math.min(r * 0.05, (margin - 2) / 4, 65535));
  if (!(radius >= 3)) return null;
  return { x, y, radius, W, H };
}

// A 32 x 32 crop spans eight radii. Ignore pixels outside the circle,
// including the rim and the corners of a clipped crop. Transparent
// paper is a valid reading only if the surrounding print is visible.
export function poleContrast(pixels, region) {
  if (pixels?.length !== 4096) return null;
  const lo = [255, 255, 255, 255, 255, 255], hi = [0, 0, 0, 0, 0, 0];
  const sum = [0, 0, 0, 0, 0, 0];
  let ink = 0, seen = 0, rim = 0;
  for (let i = 0; i < 1024; i++) {
    const dx = i % 32 - 15.5, dy = (i >> 5) - 15.5;
    if (region) {
      const { x, y, radius, W, H } = region;
      const u = x + dx * radius / 4, v = y + dy * radius / 4;
      if (u < 1 || u >= W - 1 || v < 1 || v >= H - 1) continue;
    }
    const d = dx * dx + dy * dy;
    const k = d <= 16 ? 0 : d >= 100 && d <= 256 ? 3 : -1;
    if (k < 0) continue;
    const alpha = pixels[i * 4 + 3] / 255;
    if (!k) seen++; else rim++;
    if (k && alpha > 0.1) ink++;
    for (let c = 0; c < 3; c++) {
      const v = Math.round(alpha * pixels[i * 4 + c]);
      sum[k + c] += v;
      lo[k + c] = Math.min(v, lo[k + c]);
      hi[k + c] = Math.max(v, hi[k + c]);
    }
  }
  if (ink < 12 || seen < 8) return null;
  const range = j => Math.max(hi[j] - lo[j], hi[j + 1] - lo[j + 1], hi[j + 2] - lo[j + 2]);
  const inner = range(0), outer = range(3);
  // At infinity an entire period can fit inside a pixel. Its mean is
  // allowed to be uniform. A blank cap instead drops to the background.
  const mean = sum.slice(0, 3).map(v => v / seen);
  const paper = Math.max(...mean) <= 28 || Math.min(...mean) >= 225;
  // A few isolated sparks on otherwise empty paper give a large range
  // but don't establish that the center is missing a populated pattern.
  const different = mean.some((v, c) => Math.abs(v - sum[c + 3] / rim) > (paper ? 0.065 : 0.3) * outer);
  return { inner, outer, hole: inner <= 5 && outer >= 32 && different };
}

function sourceFor(canvas, fluid, waves) {
  const parent = canvas?.parentElement;
  if (!parent) return null;
  if (fluid) return parent.querySelector(waves ? 'canvas.waves-gl' : 'canvas.fluid-gl');
  if (parent.dataset?.pane === '1') return parent.querySelector('canvas.pat-gl') || parent.querySelector('#p2');
  const clocks = parent.querySelector('canvas.clocks-gl:not([hidden])') ||
    parent.querySelector('canvas.clocks:not([hidden])');
  if (clocks) return clocks;
  const chain = parent.querySelector('canvas.chain-gl');
  return chain && chain.style.visibility !== 'hidden' ? chain : canvas;
}

export function createRiemannPoleMeter() {
  let sequence = 0, last = -Infinity, best, probes = 0, holes = 0, finite = 0;
  function reset() {
    sequence++;
    last = -Infinity;
    best = null;
    probes = holes = finite = 0;
  }
  function frame({ t, geom, canvas, fluid, waves, looker, limited }) {
    if (!Number.isFinite(t) || t - last < 500 || !looker || !geom) return;
    const region = poleRegion(geom());
    if (!region) return;
    const { x, y, radius, W, H } = region;
    const src = sourceFor(canvas, fluid, waves);
    if (!(src?.width >= 32 && src.height >= 32)) return;
    const token = sequence;
    // Read the drawn layer before a WebGL swap, leaving marks and UI
    // off it. Let the existing asynchronous reader do the readback.
    try {
      last = t;
      looker.look(g => {
        const sx = src.width / W, sy = src.height / H;
        g.clearRect(0, 0, 32, 32);
        g.drawImage(src, (x - 4 * radius) * sx, (y - 4 * radius) * sy, 8 * radius * sx, 8 * radius * sy, 0, 0, 32, 32);
      }, pixels => {
        if (token !== sequence) return;
        const sample = poleContrast(pixels, region);
        if (!sample) return;
        probes++;
        if (sample.hole) holes++;
        // A finite set of curves cannot cover any neighborhood of
        // infinity, even if some strokes enter the sampled circle.
        if (limited) finite++;
        if (!best || (sample.hole && !best.hole) ||
            (sample.hole === best.hole && sample.outer - sample.inner > best.outer - best.inner)) {
          best = { ...sample, radius };
        }
      });
    } catch { /* Unavailable pixels supply no evidence. */ }
  }
  return { reset, frame, snapshot: () => best && readRiemannPole({ v: 1, probes, holes, ...(finite && { finite }), ...best }) };
}

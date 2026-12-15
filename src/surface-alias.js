// n-1214-131207. A fast turn can leave a row of separate teeth where
// the upper outline should sweep one continuous path. Check the *shown*
// pixels at shutter moments and halfway between them, along the path of
// one upper mesh point. A long exposure alone is not evidence of teeth.
const MAX_PIXELS = 256 * 192, MIN_PERIOD = 6; // in backing pixels, CSS pixels respectively

export function upperTrack(verts, count, matrices, moments, width, height, scale) {
  if (moments < 4 || !(scale > 0)) return null;
  const mid = matrices[(moments - 1) >> 1], stride = 12 * Math.max(1, Math.ceil(count / 4096));
  let top = 0, i = -1;
  for (let j = 0; j < count * 12; j += stride) {
    const x = verts[j], y = verts[j + 1], z = verts[j + 2];
    const w = mid[3] * x + mid[7] * y + mid[11] * z + mid[15];
    const v = mid[1] * x + mid[5] * y + mid[9] * z + mid[13];
    if (w > 0 && v > top * w && v < w) { top = v / w; i = j; }
  }
  if (i < 0) return null;
  const x = verts[i], y = verts[i + 1], z = verts[i + 2], path = [];
  // GL's origin is at the bottom left. Consecutive moments can be
  // unevenly spaced; use each one's own view-projection matrix.
  for (let j = 0; j < moments; j++) {
    const m = matrices[j];
    const w = m[3] * x + m[7] * y + m[11] * z + m[15];
    if (!(w > Math.abs(m[2] * x + m[6] * y + m[10] * z + m[14]))) return null;
    const p = {
      x: width / 2 * (1 + (m[0] * x + m[4] * y + m[8] * z + m[12]) / w),
      y: height / 2 * (1 + (m[1] * x + m[5] * y + m[9] * z + m[13]) / w),
    };
    const prev = path[path.length - 1];
    if (prev) path.push({ x: (prev.x + p.x) / 2, y: (prev.y + p.y) / 2 });
    path.push(p);
  }
  // On a longer turn use fewer moments, never a bigger readback.
  const pad = Math.ceil(3 * scale) + 2;
  let left, low, right, high;
  while (path.length >= 7) {
    left = Math.floor(Math.min(...path.map(p => p.x))) - pad;
    low = Math.floor(Math.min(...path.map(p => p.y))) - pad;
    right = Math.ceil(Math.max(...path.map(p => p.x))) + pad;
    high = Math.ceil(Math.max(...path.map(p => p.y))) + pad;
    if (left >= 0 && low >= 0 && right <= width && high <= height && (right - left) * (high - low) <= MAX_PIXELS) break;
    path.length -= 2;
  }
  if (path.length < 7) return null;
  const first = path[0], last = path[path.length - 1];
  const dx = last.x - first.x, dy = last.y - first.y, length = Math.hypot(dx, dy);
  const period = length / ((path.length - 1) / 2) / scale;
  if (!(period >= MIN_PERIOD)) return null;
  const w = right - left, h = high - low;
  return { path, left, low, w, h, nx: -dy / length, ny: dx / length, scale };
}

export function surfaceAliasRisk(bytes, track, dark) {
  const { path, left, low, w, nx, ny, scale } = track;
  const ground = dark ? [19, 19, 23] : [255, 255, 255]; // --ground beneath #c3
  let best = null;
  // Look along parallel traces very close to the outline. Each tooth
  // must cover the ground more than the gap and change a visible colour.
  for (let offset = -3; offset <= 3; offset++) {
    const samples = path.map(p => {
      const x = Math.floor(p.x + nx * offset * scale) - left;
      const y = Math.floor(p.y + ny * offset * scale) - low;
      const sum = [0, 0, 0, 0];
      for (let v = y - 1; v <= y + 1; v++) for (let u = x - 1; u <= x + 1; u++) {
        const i = (v * w + u) * 4;
        for (let c = 0; c < 4; c++) sum[c] += bytes[i + c] / 9;
      }
      // The canvas stores premultiplied colour. Measure contrast with the
      // actual ground, not differences in invisible RGB values.
      for (let c = 0; c < 3; c++) sum[c] -= ground[c] * sum[3] / 255;
      return sum;
    });
    const contrast = (a, b) => a[3] >= b[3] + 8 && b[3] <= 8
      ? Math.max(Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1]), Math.abs(a[2] - b[2])) : 0;
    let teeth = 1, weakest = Infinity, span = 0;
    for (let i = 1; i < samples.length; i += 2) {
      const gap = samples[i];
      const delta = Math.min(contrast(samples[i - 1], gap), contrast(samples[i + 1], gap));
      const a = path[i - 1], b = path[i + 1], step = Math.hypot(a.x - b.x, a.y - b.y) / scale;
      if (delta < 5 || step < MIN_PERIOD) { teeth = 1; weakest = Infinity; span = 0; continue; }
      span += step;
      weakest = Math.min(weakest, delta);
      if (++teeth >= 4 && (!best || teeth > best.aliasTeeth || (teeth === best.aliasTeeth && weakest > best.aliasContrast))) {
        best = { aliasTeeth: teeth, aliasPeriodPx: Math.round(span * 100 / (teeth - 1)) / 100, aliasContrast: Math.floor(weakest) };
      }
    }
  }
  return best;
}

// One crop in flight. Read only after a zero-timeout poll says the
// pack buffer is ready. True means queued. Call done exactly once for a
// completed crop (null when no teeth), never for an abandoned readback.
export function createSurfaceAliasProbe(gl) {
  let busy = false, last = -Infinity;
  const ready = t => !busy && t - last >= 350;
  function sample(t, track, dark, valid, done) {
    if (!ready(t)) return false;
    last = t;
    if (!track || !gl.fenceSync || !gl.getBufferSubData || gl.isContextLost()) return false;
    const { left, low, w, h } = track, buffer = gl.createBuffer();
    if (!buffer) return false;
    const bind = fn => {
      const was = gl.getParameter(gl.PIXEL_PACK_BUFFER_BINDING);
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER, buffer);
      try { fn(); } finally { gl.bindBuffer(gl.PIXEL_PACK_BUFFER, was); }
    };
    bind(() => {
      gl.bufferData(gl.PIXEL_PACK_BUFFER, w * h * 4, gl.STREAM_READ);
      gl.readPixels(left, low, w, h, gl.RGBA, gl.UNSIGNED_BYTE, 0);
    });
    const fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    if (!fence) { gl.deleteBuffer(buffer); return false; }
    busy = true;
    const started = performance.now();
    const poll = () => {
      const ok = performance.now() - started <= 240 && valid() && !gl.isContextLost();
      const status = ok ? gl.clientWaitSync(fence, 0, 0) : null;
      if (status === gl.TIMEOUT_EXPIRED) { requestAnimationFrame(poll); return; }
      busy = false;
      try {
        if (status !== gl.ALREADY_SIGNALED && status !== gl.CONDITION_SATISFIED) return;
        const bytes = new Uint8Array(w * h * 4);
        bind(() => gl.getBufferSubData(gl.PIXEL_PACK_BUFFER, 0, bytes));
        if (!gl.isContextLost()) done(surfaceAliasRisk(bytes, track, dark));
      } finally { gl.deleteSync(fence); gl.deleteBuffer(buffer); }
    };
    requestAnimationFrame(poll);
    return true;
  }
  return { ready, sample };
}

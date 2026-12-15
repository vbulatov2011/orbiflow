// Measure motion *in* the print. A wheel event, the actuator's dt and a
// completed frame are all different from dye travelling across the view.
// Two looks at the same sixteen patches, separated by about 100 ms, use
// one coordinate system (CSS pixels). No pixel data leaves the page.
export const PATCH_COUNT = 16, SIDE = 16, LOOK_BYTES = PATCH_COUNT * SIDE * SIDE;
const median = a => {
  a.sort((x, y) => x - y);
  return (a[(a.length - 1) >> 1] + a[a.length >> 1]) / 2;
};

// Match the central 8 by 8 texels with four texels of search room on each
// side. Work on differences from the patch mean, so a uniform change in
// brightness alone has no displacement. Reject flat or one-dimensional
// patches, a minimum on the search boundary, and poor fits.
function patchShift(a, b, offset) {
  let xx = 0, xy = 0, yy = 0, energy = 0, sum = 0;
  for (let y = 4; y < 12; y++) for (let x = 4; x < 12; x++) {
    const i = offset + y * SIDE + x;
    const gx = (a[i + 1] - a[i - 1]) / 2, gy = (a[i + SIDE] - a[i - SIDE]) / 2;
    xx += gx * gx; xy += gx * gy; yy += gy * gy;
    sum += a[i]; energy += a[i] * a[i];
  }
  energy -= sum * sum / 64;
  if (energy < 64 * 4 || xx * yy - xy * xy < 0.01 * (xx + yy) ** 2 || !(xx + yy)) return null;
  function cost(dx, dy) {
    const d = dy * SIDE + dx;
    let s = 0, q = 0;
    for (let y = 4; y < 12; y++) for (let i = offset + y * SIDE + 4, end = i + 8; i < end; i++) {
      const v = a[i] - b[i + d];
      s += v; q += v * v;
    }
    return q - s * s / 64;
  }
  let best = cost(0, 0), dx = 0, dy = 0;
  if (!best) return 0;
  for (let v = -4; v <= 4; v++) for (let u = -4; u <= 4; u++) {
    const c = cost(u, v);
    if (c < best || (c === best && u * u + v * v < dx * dx + dy * dy)) {
      best = c; dx = u; dy = v;
    }
  }
  if (best > energy * 0.35 || Math.abs(dx) === 4 || Math.abs(dy) === 4) return null;
  if (!best) return Math.hypot(dx, dy);
  // Subpixel correction by a least-squares fit of both components of the
  // image gradient. Recompute at the matched position, excluding a DC shift.
  let sx = 0, sy = 0, sd = 0, xd = 0, yd = 0;
  xx = xy = yy = 0;
  for (let y = 4; y < 12; y++) for (let x = 4; x < 12; x++) {
    const i = offset + y * SIDE + x, j = i + dy * SIDE + dx;
    const gx = (b[j + 1] - b[j - 1]) / 2, gy = (b[j + SIDE] - b[j - SIDE]) / 2, d = a[i] - b[j];
    xx += gx * gx; xy += gx * gy; yy += gy * gy;
    sx += gx; sy += gy; sd += d; xd += gx * d; yd += gy * d;
  }
  xx -= sx * sx / 64; xy -= sx * sy / 64; yy -= sy * sy / 64;
  xd -= sx * sd / 64; yd -= sy * sd / 64;
  const det = xx * yy - xy * xy;
  if (!(det > 0.01 * (xx + yy) ** 2)) return null;
  const u = (yy * xd - xy * yd) / det, v = (xx * yd - xy * xd) / det;
  if (Math.hypot(u, v) > 1.2) return null;
  return Math.hypot(dx + u, dy + v);
}

export function dyeShift(a, b, pitch) {
  const shifts = [];
  for (let i = 0; i < PATCH_COUNT; ++i) {
    const shift = patchShift(a, b, i * SIDE * SIDE);
    if (shift !== null) shifts.push(shift);
  }
  return shifts.length < 3 ? null : { travelPx: pitch * median(shifts), patches: shifts.length };
}

export function createJetMotion() {
  let window = null, last = null, first = null, due = 0, fixedSince = null;
  function interrupt() {
    first = last = fixedSince = null;
  }
  // Keep the GPU budget across window boundaries, including rapid view changes.
  function reset() { interrupt(); window = null; }
  function frame(t, solver, fixed, w, h, child, clock) {
    if (!Number.isFinite(t)) { interrupt(); return null; }
    const m = window ??= {
      v: 1, solver, frames: 0, wallMs: 0, clockFrames: 0, clockMs: 0, simMs: 0, steps: 0,
      childFrames: 0, childClockMs: 0, childSimMs: 0, childSteps: 0,
      fixedFrames: 0, pairs: 0, unmatchedPairs: 0, observedMs: 0, travelPx: 0, patches: 0,
    };
    if (solver !== m.solver) m.solver = 'mixed';
    const elapsed = last == null ? 0 : t - last;
    last = t;
    m.frames++;
    if (child) m.childFrames++;
    if (elapsed > 0) {
      m.wallMs += elapsed;
      // No interval before the first frame. Zero advance on a held step
      // is a reading. Missing instrumentation is not.
      if (Number.isFinite(clock?.ms)) {
        m.clockFrames++; m.clockMs += elapsed; m.simMs += clock.ms; m.steps += clock.steps;
      }
      if (child && Number.isFinite(clock?.childMs)) {
        m.childClockMs += elapsed; m.childSimMs += clock.childMs; m.childSteps += clock.childSteps;
      }
    }
    if (!fixed || !(Math.min(w, h) >= 96) || elapsed < 0 || elapsed > 250) {
      first = fixedSince = null;
      return null;
    }
    m.fixedFrames++;
    fixedSince ??= t;
    if (first && (t - first.t > 200 || first.w !== w || first.h !== h || first.solver !== solver)) first = null;
    if (t - fixedSince < 32 || (first ? t - first.t < 90 : t < due)) return null;
    if (!first) {
      // Cover a tenth of the short edge per patch. Sparse jets may
      // leave most of a new scene blank for the first second.
      first = { t, w, h, solver, pitch: Math.min(8, Math.max(1, Math.min(w, h) / 160)), bytes: null };
      due = t + 1000;
      const a = first;
      return { w, h, pitch: a.pitch, receive(bytes) { if (m === window) a.bytes = bytes.slice(); } };
    }
    const a = first;
    first = null;
    return { w, h, pitch: a.pitch, receive(bytes) {
      if (m !== window || !a.bytes) return;
      const match = dyeShift(a.bytes, bytes, a.pitch);
      if (!match) { m.unmatchedPairs++; return; }
      m.pairs++; m.observedMs += t - a.t; m.travelPx += match.travelPx; m.patches += match.patches;
    } };
  }
  function snapshot() {
    if (!window) return null;
    const m = { ...window };
    for (const k of ['wallMs', 'clockMs', 'simMs', 'childClockMs', 'childSimMs', 'observedMs', 'travelPx']) {
      m[k] = Math.round(m[k] * 1000) / 1000;
    }
    return m;
  }
  return { frame, reset, interrupt, snapshot };
}

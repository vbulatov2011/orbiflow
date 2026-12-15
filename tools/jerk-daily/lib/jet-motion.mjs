// Keep this allowlist within the daily tool's device approval boundary.
// Tests compare it with collector/src/jet-motion.js, which is outside that boundary.
const counts = ['frames', 'clockFrames', 'steps', 'childFrames', 'childSteps',
  'fixedFrames', 'pairs', 'unmatchedPairs', 'patches'];
const totals = ['wallMs', 'clockMs', 'simMs', 'childClockMs', 'childSimMs', 'observedMs', 'travelPx'];

export function slimJetMotion(m) {
  if (m?.v !== 1 || !['sphere', 'flat', 'hyperbolic', 'mixed'].includes(m.solver)) return null;
  for (const k of counts) if (!Number.isSafeInteger(m[k]) || m[k] < 0 || m[k] > 100000000) return null;
  for (const k of totals) if (!Number.isFinite(m[k]) || m[k] < 0 || m[k] > 1000000000) return null;
  if (m.clockFrames > m.frames || m.childFrames > m.frames || m.fixedFrames > m.frames ||
      m.clockMs > m.wallMs || m.childClockMs > m.wallMs || m.pairs + m.unmatchedPairs > m.fixedFrames) return null;
  return Object.fromEntries(['v', 'solver', ...counts, ...totals].map(k => [k, m[k]]));
}

function rate(amount, elapsed, samples) {
  const value = amount / elapsed;
  return samples && elapsed > 0 && Number.isFinite(value) ? Number(value.toPrecision(4)) : null;
}

// The clocks and the fixed-camera patches may cover different intervals.
export function jetRates(m) {
  return {
    parent: rate(m.simMs, m.clockMs, m.clockFrames),
    zoom: rate(m.childSimMs, m.childClockMs, m.childFrames),
    dye: rate(m.travelPx * 1000, m.observedMs, m.pairs),
  };
}

export function hasJetMeasurements(m) {
  if (!m) return false;
  const { parent, zoom, dye } = jetRates(m);
  return parent != null && (!m.childFrames || zoom != null) && dye != null;
}

export function jetMotionEvidence(m) {
  if (!m) return '';
  const { parent, zoom, dye } = jetRates(m);
  const solver = (speed, frames, ms, steps) =>
    (speed == null ? 'unmeasured' : speed + ' simulated s/s') + ` (${frames} frames, ${ms} ms, ${steps} steps)`;
  const parts = [`Jets · ${m.solver} · ${m.frames} active frames over ${m.wallMs} ms`,
    'solver ' + solver(parent, m.clockFrames, m.clockMs, m.steps)];
  if (m.childFrames) parts.push('zoom solver ' + solver(zoom, m.childFrames, m.childClockMs, m.childSteps));
  parts.push('fixed-camera dye ' + (dye == null ? 'unmeasured' : dye + ' CSS px/s') +
    ` (${m.fixedFrames} fixed frames, ${m.pairs} pairs over ${m.observedMs} ms, ${m.unmatchedPairs} unmatched, ${m.patches} patches)`);
  return parts.join(' · ');
}

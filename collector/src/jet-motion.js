// One active Jets window. Solver clocks and fixed-camera observations
// can cover different parts of it, even if no frame was late.
const counts = ['frames', 'clockFrames', 'steps', 'childFrames', 'childSteps',
  'fixedFrames', 'pairs', 'unmatchedPairs', 'patches'];
const totals = ['wallMs', 'clockMs', 'simMs', 'childClockMs', 'childSimMs', 'observedMs', 'travelPx'];
export const JET_MOTION_FIELDS = ['v', 'solver', ...counts, ...totals];

export function sanitizeJetMotion(m) {
  if (m?.v !== 1 || !['sphere', 'flat', 'hyperbolic', 'mixed'].includes(m.solver)) return null;
  for (const k of counts) if (!Number.isSafeInteger(m[k]) || m[k] < 0 || m[k] > 100000000) return null;
  for (const k of totals) if (!Number.isFinite(m[k]) || m[k] < 0 || m[k] > 1000000000) return null;
  if (m.clockFrames > m.frames || m.childFrames > m.frames || m.fixedFrames > m.frames ||
      m.clockMs > m.wallMs || m.childClockMs > m.wallMs || m.pairs + m.unmatchedPairs > m.fixedFrames) return null;
  return Object.fromEntries(JET_MOTION_FIELDS.map(k => [k, m[k]]));
}

// Significant figures keep a tiny positive advance distinct from zero.
function rate(amount, elapsed, samples, units) {
  const value = amount / elapsed;
  return samples && elapsed > 0 && Number.isFinite(value)
    ? Number(value.toPrecision(4)) + ' ' + units : 'unmeasured';
}

export function jetMotionSummary(m) {
  if (!m) return '';
  const simulation = (frames, clockMs, simMs, steps) =>
    rate(simMs, clockMs, frames, 'simulated s/s') + ` (${frames} frames, ${clockMs} ms, ${steps} steps)`;
  const parts = [`${m.solver} · ${m.frames} active frames over ${m.wallMs} ms`,
    simulation(m.clockFrames, m.clockMs, m.simMs, m.steps)];
  if (m.childFrames) parts.push('zoom solver ' + simulation(m.childFrames, m.childClockMs, m.childSimMs, m.childSteps));
  parts.push('fixed-camera dye ' + rate(m.travelPx * 1000, m.observedMs, m.pairs, 'CSS px/s') +
    ` (${m.fixedFrames} fixed frames, ${m.pairs} pairs over ${m.observedMs} ms, ${m.unmatchedPairs} unmatched, ${m.patches} patches)`);
  return parts.join(' · ');
}

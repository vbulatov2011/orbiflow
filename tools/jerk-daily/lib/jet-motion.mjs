// Keep this allowlist within the daily tool's device approval boundary.
// Tests compare it with collector/src/jet-motion.js, which is outside that boundary.
const counts = ['frames', 'clockFrames', 'steps', 'childFrames', 'childSteps',
  'fixedFrames', 'pairs', 'unmatchedPairs', 'patches'];
const totals = ['wallMs', 'clockMs', 'simMs', 'childClockMs', 'childSimMs', 'observedMs', 'travelPx'];
const pictureCounts = ['picturePairs', 'pictureHeld', 'pictureMaxRun', 'pictureUnclear',
  'pictureFixedPairs', 'pictureFixedHeld'];

// Each qualifying run uses eight changing fixed-camera pairs. A missing
// or invalid run summary leaves the adjacent scene comparisons intact.
function pictureDeltas(m) {
  const { pictureDeltaRuns: runs, pictureDeltaMedian: median, pictureDeltaPeak: peak } = m;
  if (!Number.isSafeInteger(runs) || runs < 1 || runs > Math.floor((m.pictureFixedPairs - m.pictureFixedHeld) / 8) ||
      !Number.isFinite(median) || !Number.isFinite(peak) || median <= 0 || peak < median || peak > 255) return null;
  const rounded = Math.round(median * 10000) / 10000;
  if (!rounded) return null;
  return { pictureDeltaRuns: runs, pictureDeltaMedian: rounded, pictureDeltaPeak: Math.round(peak * 10000) / 10000 };
}

// These adjacent draws have a separate sampling window from the dye patches.
// Preserve the original clocks and dye evidence if any picture field is missing.
function pictureSamples(m) {
  for (const k of pictureCounts) if (!Number.isSafeInteger(m[k]) || m[k] < 0) return null;
  for (const k of ['pictureMs', 'pictureFixedMs']) if (!Number.isFinite(m[k]) || m[k] < 0) return null;
  const { picturePairs: pairs, pictureHeld: held, pictureMaxRun: run,
    pictureFixedPairs: fixed, pictureFixedHeld: fixedHeld } = m;
  const ms = Math.round(m.pictureMs * 1000) / 1000;
  const fixedMs = Math.round(m.pictureFixedMs * 1000) / 1000;
  if (pairs + m.pictureUnclear > m.frames || held > pairs || run > held || (run > 0) !== (held > 0) ||
      fixed > pairs || fixedHeld > fixed || fixedHeld > held || fixed - fixedHeld > pairs - held ||
      (ms > 0) !== (pairs > 0) || (fixedMs > 0) !== (fixed > 0) ||
      ms > m.wallMs || fixedMs > ms || (fixed === pairs && fixedMs !== ms)) return null;
  return { ...Object.fromEntries(pictureCounts.map(k => [k, m[k]])), pictureMs: ms, pictureFixedMs: fixedMs,
    ...pictureDeltas(m) };
}

export function slimJetMotion(m) {
  if (m?.v !== 1 || !['sphere', 'flat', 'hyperbolic', 'mixed'].includes(m.solver)) return null;
  for (const k of counts) if (!Number.isSafeInteger(m[k]) || m[k] < 0 || m[k] > 100000000) return null;
  for (const k of totals) if (!Number.isFinite(m[k]) || m[k] < 0 || m[k] > 1000000000) return null;
  if (m.clockFrames > m.frames || m.childFrames > m.frames || m.fixedFrames > m.frames ||
      m.clockMs > m.wallMs || m.childClockMs > m.wallMs || m.pairs + m.unmatchedPairs > m.fixedFrames) return null;
  return { ...Object.fromEntries(['v', 'solver', ...counts, ...totals].map(k => [k, m[k]])), ...pictureSamples(m) };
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

// The primary replay can include a real alert even when a sample summary
// was trimmed. Never infer an alert from aggregate or rounded values.
export function jetNoteEvidence(n) {
  const parts = [];
  if (n?.jetMotion) parts.push(`Episode ${n.episodeId}. ${jetMotionEvidence(n.jetMotion)}`);
  if (n?.sceneAlerts?.length) parts.push(`Episode ${n.episodeId} recorded ${n.sceneAlerts.join(' and ')}. Visibility and cause are unknown.`);
  const m = n?.nearbyDye;
  if (m) {
    const dye = rate(m.travelPx * 1000, m.observedMs, m.pairs);
    if (dye != null) parts.push(`Nearby episode ${m.episodeId} in the same tab · fixed-camera dye ${dye} CSS px/s (${m.pairs} pairs over ${m.observedMs} ms, ${m.patches} patches). Settings may differ.`);
  }
  return parts;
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
  const changes = (pairs, held, ms, wallMs) => {
    const observed = rate((pairs - held) * 1000, ms, pairs);
    const coverage = wallMs ? `${ms} of ${wallMs} ms` : `${ms} ms`;
    return observed == null ? 'unmeasured' : `${observed} changes/s (${held}/${pairs} held over ${coverage})`;
  };
  const picture = pictureSamples(m);
  if (!picture) parts.push('rendered scene unmeasured');
  else {
    const { picturePairs, pictureHeld, pictureMs, pictureMaxRun, pictureUnclear,
      pictureFixedPairs, pictureFixedHeld, pictureFixedMs } = picture;
    parts.push('sampled scene before bloom ' + changes(picturePairs, pictureHeld, pictureMs, m.wallMs) +
      (picturePairs ? `, longest hold ${pictureMaxRun} interval${pictureMaxRun === 1 ? '' : 's'}` : '') +
      `, ${pictureUnclear} unclear`);
    parts.push('fixed-camera subset ' + changes(pictureFixedPairs, pictureFixedHeld, pictureFixedMs));
    const { pictureDeltaRuns, pictureDeltaMedian, pictureDeltaPeak } = picture;
    if (pictureDeltaRuns) {
      parts.push(`fixed-camera change ${pictureDeltaMedian} median, ${pictureDeltaPeak} peak RGB levels per draw ` +
        `(${pictureDeltaRuns} qualifying run${pictureDeltaRuns === 1 ? '' : 's'})`);
    }
    parts.push('Held samples match exactly in RGB. Display FPS and freezes require separate evidence.');
  }
  return parts.join(' · ');
}

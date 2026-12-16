// One active Jets window. Solver clocks and fixed-camera observations
// can cover different parts of it, even if no frame was late.
import { readFringe, describeFringe } from '../../tools/jerk-daily/lib/fringe.mjs';
import { readBands, describeBands } from '../../tools/jerk-daily/lib/bands.mjs';
import { readGround, describeGround } from '../../tools/jerk-daily/lib/jet-ground.mjs';
import { dyeExtras, dyeDetails } from '../../tools/jerk-daily/lib/jet-motion.mjs';
const counts = ['frames', 'clockFrames', 'steps', 'childFrames', 'childSteps',
  'fixedFrames', 'pairs', 'unmatchedPairs', 'patches'];
const totals = ['wallMs', 'clockMs', 'simMs', 'childClockMs', 'childSimMs', 'observedMs', 'travelPx'];
const baseFields = ['v', 'solver', ...counts, ...totals];
const pictureCounts = ['picturePairs', 'pictureHeld', 'pictureMaxRun', 'pictureUnclear',
  'pictureFixedPairs', 'pictureFixedHeld'];
const pictureFields = [...pictureCounts, 'pictureMs', 'pictureFixedMs',
  'pictureDeltaRuns', 'pictureDeltaMedian', 'pictureDeltaPeak'];
export const FRINGE_FIELDS = ['patches', 'ridges', 'peak'];
export const BAND_FIELDS = ['profiles', 'matched', 'longestSpanPx'];
export const GROUND_FIELDS = ['bursts', 'raised', 'moving', 'raisedMoving', 'peak'];
export const TC_INK_FIELDS = ['samples', 'pairs', 'error', 'peak', 'moving', 'moveError', 'stillError',
  'delayed', 'delayError', 'maxLag'];
export const JET_MOTION_FIELDS = [...baseFields, ...pictureFields,
  'dyeRequests', 'dyeReads', 'travelPct', 'minShortPx', 'maxShortPx'];

// Each qualifying burst uses eight disjoint, changing fixed-camera pairs.
function pictureDeltas(m) {
  const { pictureDeltaRuns: runs, pictureDeltaMedian: median, pictureDeltaPeak: peak } = m;
  if (!Number.isSafeInteger(runs) || runs < 1 || runs > Math.floor((m.pictureFixedPairs - m.pictureFixedHeld) / 8) ||
      !Number.isFinite(median) || !Number.isFinite(peak) || median <= 0 || peak < median || peak > 255) return null;
  const rounded = Math.round(median * 10000) / 10000;
  if (!rounded) return null;
  return { pictureDeltaRuns: runs, pictureDeltaMedian: rounded, pictureDeltaPeak: Math.round(peak * 10000) / 10000 };
}

// Adjacent render comparisons are optional as a group. A failed read must
// leave the solver and the independent, more widely spaced dye samples intact.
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

// Optional evidence only. A malformed group cannot erase valid clocks.
// Only scalar summaries can leave the browser. Moving and stationary
// partition the comparisons. Delayed comparisons overlap both.
function tcSummary(m) {
  const ink = m.tcInk;
  if (!ink || m.solver === 'sphere') return null;
  const { samples, pairs, error, peak, moving, delayed, maxLag, moveError, stillError, delayError } = ink;
  if (![samples, pairs, moving, delayed].every(x => Number.isSafeInteger(x) && x >= 0)
    || !samples || samples > m.frames || pairs < samples || pairs > 96 * samples || moving > pairs || delayed > pairs) return null;
  const valid = x => Number.isFinite(x) && x >= 0 && x <= 255;
  if (!valid(error) || !valid(peak) || peak < error ||
      (moving && (!valid(moveError) || moveError > peak)) ||
      (moving < pairs && (!valid(stillError) || stillError > peak)) ||
      (delayed && (!valid(delayError) || !Number.isFinite(maxLag) || maxLag <= 0 || maxLag >= 6))) return null;
  const sum = (moving ? moveError * moving : 0) + (moving < pairs ? stillError * (pairs - moving) : 0);
  if (Math.abs(sum / pairs - error) > 0.010001) return null;
  return { tcInk: { samples, pairs, error, peak, moving, ...(moving && { moveError }),
    ...(moving < pairs && { stillError }), delayed, ...(delayed && { delayError, maxLag }) } };
}

function describeTc(x) {
  const ranges = [];
  if (x.moving) ranges.push(`turning ${x.moveError} (${x.moving} pairs)`);
  if (x.moving < x.pairs) ranges.push(`stationary camera ${x.stillError} (${x.pairs - x.moving} pairs)`);
  if (x.delayed) ranges.push(`delayed subset ${x.delayError} (${x.delayed} pairs, up to ${x.maxLag} simulated s)`);
  return `Time + Color · approximate dye error ${x.error}/255, peak sample ${x.peak} over ${x.samples} samples · ` +
    ranges.join(', ') + '. Mixed ink makes the expected color approximate.';
}

export function sanitizeJetMotion(m) {
  if (m?.v !== 1 || !['sphere', 'flat', 'hyperbolic', 'mixed'].includes(m.solver)) return null;
  for (const k of counts) if (!Number.isSafeInteger(m[k]) || m[k] < 0 || m[k] > 100000000) return null;
  for (const k of totals) if (!Number.isFinite(m[k]) || m[k] < 0 || m[k] > 1000000000) return null;
  if (m.clockFrames > m.frames || m.childFrames > m.frames || m.fixedFrames > m.frames ||
      m.clockMs > m.wallMs || m.childClockMs > m.wallMs || m.pairs + m.unmatchedPairs > m.fixedFrames) return null;
  const fringe = readFringe(m.fringe);
  const bands = readBands(m.bands);
  const ground = readGround(m.ground);
  return { ...Object.fromEntries(baseFields.map(k => [k, m[k]])), ...dyeExtras(m), ...pictureSamples(m), ...tcSummary(m),
    ...(fringe && { fringe }), ...(bands && { bands }), ...(ground && { ground }) };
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
  if (m.tcInk) parts.push(describeTc(m.tcInk));
  if (m.fringe) parts.push(describeFringe(m.fringe));
  if (m.bands) parts.push(describeBands(m.bands));
  if (m.ground) parts.push(describeGround(m.ground));
  if (m.childFrames) parts.push('zoom solver ' + simulation(m.childFrames, m.childClockMs, m.childSimMs, m.childSteps));
  parts.push('fixed-camera dye ' + rate(m.travelPx * 1000, m.observedMs, m.pairs, 'CSS px/s') +
    ` (${m.fixedFrames} fixed frames, ${m.pairs} pairs over ${m.observedMs} ms, ${m.unmatchedPairs} unmatched, ${m.patches} patches)` + dyeDetails(m));
  const changes = (pairs, held, ms) => pairs
    ? rate(1000 * (pairs - held), ms, pairs, 'changes/s') + ` (${held}/${pairs} held over ${ms} ms)`
    : 'unmeasured';
  if (m.picturePairs == null) parts.push(m.bands || m.fringe || m.ground
    ? 'adjacent scene comparisons unmeasured' : 'rendered scene unmeasured');
  else {
    parts.push('sampled scene before bloom ' + changes(m.picturePairs, m.pictureHeld, m.pictureMs) +
      (m.picturePairs ? `, longest hold ${m.pictureMaxRun} interval${m.pictureMaxRun === 1 ? '' : 's'}` : '') +
      `, ${m.pictureUnclear} unclear`);
    parts.push('fixed-camera subset ' + changes(m.pictureFixedPairs, m.pictureFixedHeld, m.pictureFixedMs));
    if (m.pictureDeltaRuns) {
      parts.push(`fixed-camera change ${m.pictureDeltaMedian} median, ${m.pictureDeltaPeak} peak RGB levels per draw ` +
        `(${m.pictureDeltaRuns} qualifying run${m.pictureDeltaRuns === 1 ? '' : 's'})`);
      parts.push('The largest peak above the median measures uneven updates. Visibility and cause are unknown.');
    }
    parts.push('Held samples match exactly in RGB. Display FPS and freezes require separate evidence.');
  }
  return parts.join(' · ');
}

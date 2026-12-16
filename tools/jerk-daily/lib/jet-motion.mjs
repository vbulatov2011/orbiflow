// Keep this allowlist within the daily tool's device approval boundary.
// Tests compare it with collector/src/jet-motion.js, which is outside that boundary.
import { readFringe, describeFringe } from './fringe.mjs';
import { readBands, describeBands } from './bands.mjs';
import { readGround, describeGround } from './jet-ground.mjs';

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

export function describeTc(x) {
  const ranges = [];
  if (x.moving) ranges.push(`camera moving ${x.moveError} (${x.moving} pairs)`);
  if (x.moving < x.pairs) ranges.push(`stationary camera ${x.stillError} (${x.pairs - x.moving} pairs)`);
  if (x.delayed) ranges.push(`delayed subset ${x.delayError} (${x.delayed} pairs, up to ${x.maxLag} simulated s)`);
  return `Time + Color · approximate dye error ${x.error}/255, peak sample ${x.peak} over ${x.samples} samples · ` +
    ranges.join(', ') + '. Mixed ink makes the expected color approximate.';
}

// Moving and delayed are overlapping subsets. The summary has no
// intersection count and the dye error is not a visual threshold.
export function delayedInk(m, motion) {
  if (!['flat', 'hyperbolic'].includes(m?.solver)) return;
  const ink = slimJetMotion(m)?.tcInk;
  if (!ink?.delayed || (motion && !ink.moving)) return;
  return describeTc(ink) + (motion ? ' Whether the delayed pairs coincided with movement is unknown.' : '') +
    ' Verify matching copies visually at the assigned time offset';
}

// Additive v1 fields. Use the same allowlist on ingest and in the daily
// reader. Legacy recordings have no per-pair pane size or read counts.
export function dyeExtras(m) {
  const { dyeRequests, dyeReads, travelPct, minShortPx, maxShortPx } = m;
  const out = {};
  if (Number.isSafeInteger(dyeRequests) && Number.isSafeInteger(dyeReads) &&
      dyeRequests <= m.fixedFrames && dyeReads <= dyeRequests &&
      dyeReads >= 2 * (m.pairs + m.unmatchedPairs)) Object.assign(out, { dyeRequests, dyeReads });
  if (!m.pairs || !m.observedMs || m.observedMs > m.wallMs ||
      m.patches < 3 * m.pairs || m.patches > 16 * m.pairs ||
      ![travelPct, minShortPx, maxShortPx].every(Number.isFinite) ||
      travelPct < 0 || minShortPx < 96 || minShortPx > maxShortPx || maxShortPx > 1e6) return out;
  // CSS travel is rounded to 0.001 px and percentage to 0.000001.
  // Bound a mixed-size sum without assuming a single final pane size.
  if ((travelPct - 0.0000005) * minShortPx > 100 * (m.travelPx + 0.0005) ||
      (travelPct + 0.0000005) * maxShortPx < 100 * (m.travelPx - 0.0005)) return out;
  return { ...out, travelPct, minShortPx, maxShortPx };
}

export function dyeDetails(m) {
  const parts = [];
  if (Number.isFinite(m.travelPct) && m.pairs && m.observedMs > 0) {
    const size = m.minShortPx === m.maxShortPx ? m.minShortPx : m.minShortPx + '–' + m.maxShortPx;
    parts.push(`${rate(m.travelPct * 1000, m.observedMs, m.pairs)}% of the pane’s short edge per second (${size} CSS px)`);
  }
  if (m.dyeRequests) parts.push(`${m.dyeReads}/${m.dyeRequests} dye reads returned by capture`);
  return parts.length ? ' · ' + parts.join(' · ') : '';
}

export function slimJetMotion(m) {
  if (m?.v !== 1 || !['sphere', 'flat', 'hyperbolic', 'mixed'].includes(m.solver)) return null;
  for (const k of counts) if (!Number.isSafeInteger(m[k]) || m[k] < 0 || m[k] > 100000000) return null;
  for (const k of totals) if (!Number.isFinite(m[k]) || m[k] < 0 || m[k] > 1000000000) return null;
  if (m.clockFrames > m.frames || m.childFrames > m.frames || m.fixedFrames > m.frames ||
      m.clockMs > m.wallMs || m.childClockMs > m.wallMs || m.pairs + m.unmatchedPairs > m.fixedFrames) return null;
  const fringe = readFringe(m.fringe);
  const bands = readBands(m.bands);
  const ground = readGround(m.ground);
  return { ...Object.fromEntries(['v', 'solver', ...counts, ...totals].map(k => [k, m[k]])),
    ...dyeExtras(m), ...pictureSamples(m), ...tcSummary(m),
    ...(fringe && { fringe }), ...(bands && { bands }), ...(ground && { ground }) };
}

function describeDeltas({ pictureDeltaRuns: runs, pictureDeltaMedian: median, pictureDeltaPeak: peak }) {
  return `fixed-camera change ${median} median, ${peak} peak RGB levels per draw (${runs} qualifying run${runs === 1 ? '' : 's'})`;
}

// src/jet-motion.js retains one burst of eight evenly spaced changing pairs.
// It compares unrounded values. For an independent warning the lowest possible
// peak must be at least 1 and at least four times the highest possible median.
// Both are stored to four decimal places. Work in half-units of the last digit.
export function pulseReading(raw) {
  if (!raw?.pictureDeltaRuns) return;
  const m = slimJetMotion(raw);
  if (!m?.pictureDeltaRuns) return;
  const low = Math.round(m.pictureDeltaPeak * 20000) - 1;
  const high = Math.round(m.pictureDeltaMedian * 20000) + 1;
  return { signal: low >= 20000 && low >= 4 * high, detail: 'Before bloom · ' + describeDeltas(m) };
}

// comparePictures in src/jet-motion.js starts a fresh streak every nine
// draws. Recover a measurement only if every possible grouping contains
// a detailed burst with four to seven identical pairs. A still burst
// followed by a changing one can otherwise look like half-rate motion.
export function repeatReading(raw) {
  if (!(raw?.pictureHeld >= 4)) return;
  const m = slimJetMotion(raw);
  if (m?.pictureUnclear !== 0) return;
  const { pictureHeld: held, picturePairs: pairs, pictureMaxRun: run } = m;
  const bursts = pairs / 8;
  if (!Number.isInteger(bursts) || m.frames < 9 * bursts || run > 8 || m.pictureMs > pairs * 250) return;
  // Each delta run changed throughout. In each remaining burst, every
  // block of run + 1 intervals must contain at least one change.
  const remaining = bursts - (m.pictureDeltaRuns ?? 0);
  if (held > remaining * (8 - Math.floor(8 / (run + 1)))) return;
  // A streak of 4–7 proves it directly. Otherwise allow as many wholly
  // still bursts as possible and at most three holds in each other burst.
  const still = run === 8 ? Math.floor(held / 8) : 0;
  if (!(run >= 4 && run < 8) && held <= 8 * still + 3 * (remaining - still)) return;
  return 'Before bloom · identical RGB samples in ' + held + ' of ' + pairs +
    ' adjacent pairs · at least one changing burst repeated 4–7 of 8 pairs · display timing unknown';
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
  if (!m || m.solver === 'mixed' || m.observedMs > m.wallMs ||
      m.patches < 3 * m.pairs || m.patches > 16 * m.pairs) return false;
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
    if (dye != null) parts.push(`Nearby episode ${m.episodeId} in the same tab · fixed-camera dye ${dye} CSS px/s (${m.pairs} pairs over ${m.observedMs} ms, ${m.patches} patches)${dyeDetails(m)}. Settings may differ.`);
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
  if (m.tcInk) parts.push(describeTc(m.tcInk));
  const fringe = describeFringe(m.fringe);
  if (fringe) parts.push(fringe);
  const bands = describeBands(m.bands);
  if (bands) parts.push(bands);
  const ground = describeGround(m.ground);
  if (ground) parts.push(ground);
  if (m.childFrames) parts.push('zoom solver ' + solver(zoom, m.childFrames, m.childClockMs, m.childSteps));
  parts.push('fixed-camera dye ' + (dye == null ? 'unmeasured' : dye + ' CSS px/s') +
    ` (${m.fixedFrames} fixed frames, ${m.pairs} pairs over ${m.observedMs} ms, ${m.unmatchedPairs} unmatched, ${m.patches} patches)` + dyeDetails(m));
  const changes = (pairs, held, ms, wallMs) => {
    const observed = rate((pairs - held) * 1000, ms, pairs);
    const coverage = wallMs ? `${ms} of ${wallMs} ms` : `${ms} ms`;
    return observed == null ? 'unmeasured' : `${observed} changes/s (${held}/${pairs} held over ${coverage})`;
  };
  const picture = pictureSamples(m);
  if (!picture) parts.push(fringe || bands || ground ? 'adjacent scene comparisons unmeasured' : 'rendered scene unmeasured');
  else {
    const { picturePairs, pictureHeld, pictureMs, pictureMaxRun, pictureUnclear,
      pictureFixedPairs, pictureFixedHeld, pictureFixedMs } = picture;
    parts.push('sampled scene before bloom ' + changes(picturePairs, pictureHeld, pictureMs, m.wallMs) +
      (picturePairs ? `, longest hold ${pictureMaxRun} interval${pictureMaxRun === 1 ? '' : 's'}` : '') +
      `, ${pictureUnclear} unclear`);
    parts.push('fixed-camera subset ' + changes(pictureFixedPairs, pictureFixedHeld, pictureFixedMs));
    if (picture.pictureDeltaRuns) parts.push(describeDeltas(picture));
    parts.push('Held samples match exactly in RGB. Display FPS and freezes require separate evidence.');
  }
  return parts.join(' · ');
}

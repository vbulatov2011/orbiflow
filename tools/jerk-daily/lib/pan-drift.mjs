// The camera meter checks one mapped point in CSS pixels. Keep these readings
// separate from frame timing, display quality and the skip/pop counters.
import { allowsSignal } from './surface-view.mjs';

// Only the Pattern camera reports anchor error. A wheel event alone
// could just as easily have moved the Surface.
const visiblePan = e => allowsSignal(e, 'pan-drift');
const count = n => Number.isInteger(n) && n >= 0 && n <= 1e7;
const px = n => Number.isFinite(n) && Math.abs(n) <= 1e6;
const sources = ['wheel', 'drag'];

// Shared by fresh episodes, local history and the daily review. Each
// measured step can emit at most one alert. A missing count is unknown.
export function readPanDrift(d) {
  if (d?.v !== 1 || !count(d.samples)) return null;
  const out = { v: 1, samples: d.samples };
  if (count(d.wheelSamples) && d.wheelSamples <= d.samples) out.wheelSamples = d.wheelSamples;
  if (count(d.skipped)) out.skipped = d.skipped;
  if (count(d.flagged) && d.flagged <= d.samples) out.flagged = d.flagged;
  if (d.samples && px(d.maxErrorPx) && d.maxErrorPx >= 0) {
    out.maxErrorPx = d.maxErrorPx;
    for (const k of ['maxDxPx', 'maxDyPx']) if (px(d[k])) out[k] = d[k];
  }
  return out;
}

export function panFields(raw) {
  const panDrift = readPanDrift(raw.diagnostics?.panDrift) ?? readPanDrift(raw.panDrift);
  // The largest wheel error and the largest drag error may be different
  // events. The generic list of anomaly names loses both magnitudes.
  const peaks = new Map();
  const events = raw.anomalies ?? raw.panDriftEvents;
  if (Array.isArray(events)) for (const e of events) {
    if (e?.kind !== 'pan-drift' || !sources.includes(e.source) || !px(e.driftPx) ||
        e.driftPx <= (peaks.get(e.source)?.driftPx ?? 0)) continue;
    const peak = { kind: e.kind, source: e.source, driftPx: e.driftPx };
    for (const k of ['dxPx', 'dyPx']) if (px(e[k])) peak[k] = e[k];
    if (count(e.samples)) peak.samples = e.samples;
    peaks.set(e.source, peak);
  }
  return { ...(panDrift && { panDrift }), ...(peaks.size && { panDriftEvents: [...peaks.values()] }) };
}

function sampleSource(d) {
  if (!d?.samples || d.wheelSamples == null) return null;
  return d.wheelSamples === d.samples ? 'wheel' : d.wheelSamples === 0 ? 'drag' : null;
}

function steps(d, source) {
  if (!d?.samples) return 0;
  if (source === 'pan') return d.samples;
  if (d.wheelSamples == null) return 0;
  return source === 'wheel' ? d.wheelSamples : d.samples - d.wheelSamples;
}

// Bound the matching language to the sentence containing the reported
// drift. Rotation, ink and animation drift require their own evidence.
export function panHint(text, at) {
  if (at == null) return null;
  const phrase = text.slice(0, at).split(/[.!?]/).pop() + text.slice(at).split(/[.!?]/)[0];
  if (/\b(?:colou?rs?|hue|ink|brightness|phase|spin\w*|rotat\w*|angle|angular|turning|timing|clock|speed|zoom\w*|pinch\w*|play(?:ing)?|animat\w*|coast\w*)\b/i.test(phrase)) return null;
  const wheel = /\b(?:scroll(?:ing|ed)?|wheel|trackpad)\b/i.test(phrase);
  const drag = /\bdrag\w*\b/i.test(phrase);
  if (wheel && drag) return null;
  if (wheel || drag) return wheel ? 'wheel' : 'drag';
  return /\b(?:pan(?:ning)?|swip\w*|flick\w*)\b/i.test(phrase) ? 'pan' : null;
}

export function matchesPan(e, source, primary) {
  if (!visiblePan(e)) return false;
  const matches = s => sources.includes(s) && (source === 'pan' || source === s);
  if (primary) return matches(e.act);
  return [e.act, ...(e.acts || [])].some(matches) || steps(e.panDrift, source) > 0 ||
    !!e.panDriftEvents?.some(event => matches(event.source));
}

function peakOf(e, source, alertsOnly) {
  const d = e.panDrift;
  let peak = null;
  for (const ev of e.panDriftEvents || []) {
    if ((source === 'pan' || source === ev.source) && (!peak || ev.driftPx > peak.driftPx)) peak = ev;
  }
  // Some events can be truncated. A mixed episode's maximum cannot
  // supply either specific gesture's missing alert or its displacement.
  const which = sampleSource(d);
  if (d?.samples && (source === 'pan' || which === source) && (!alertsOnly || d.flagged > 0)
      && Number.isFinite(d.maxErrorPx) && (!peak || d.maxErrorPx > peak.driftPx)) {
    peak = { source: which || 'pan', driftPx: d.maxErrorPx, dxPx: d.maxDxPx, dyPx: d.maxDyPx };
  }
  if (!peak && alertsOnly && d?.samples && d.flagged > 0 && (source === 'pan' || which === source)) {
    peak = { source: which || 'pan' };
  }
  if (!peak) return null;
  return { ...peak, episodeId: e.id };
}

const describe = p => p.source + ' anchor error' + (p.driftPx == null ? ' alert' : ' ' + p.driftPx + ' CSS px') +
  (Number.isFinite(p.dxPx) && Number.isFinite(p.dyPx) ? ' (dx ' + p.dxPx + ', dy ' + p.dyPx + ')' : '') +
  (p.episodeId != null ? ' in episode ' + p.episodeId : '');

export function strongestPanAlert(episodes, source) {
  let peak = null;
  for (const e of episodes) {
    if (!visiblePan(e)) continue;
    const p = peakOf(e, source, true);
    if (p && (!peak || p.driftPx > (peak.driftPx ?? -1))) peak = p;
  }
  return peak;
}

// Mixed gestures share an aggregate maximum. Only a retained event can
// attribute that peak to one input. A skipped step gives no observation.
export function panReading(e, source) {
  if (!visiblePan(e)) return;
  const alert = peakOf(e, source, true);
  if (alert) return { detail: describe(alert), signal: true };
  const d = e.panDrift;
  const samples = steps(d, source);
  if (!samples || d.flagged !== 0) return;
  const peak = peakOf(e, source, false);
  return { detail: samples + ' measured ' + source + ' steps without an alert' +
    (peak ? ' · ' + describe(peak) : '') };
}

export function panCheck(episodes, source) {
  const peak = strongestPanAlert(episodes, source);
  let samples = 0, ambiguous = false;
  for (const e of episodes) {
    if (!visiblePan(e)) continue;
    samples += steps(e.panDrift, source);
    if (e.panDrift?.flagged > 0 && !sampleSource(e.panDrift)) ambiguous = true;
  }
  const label = 'directional drift during ' + source + ' input';
  if (peak) return { caught: 'yes', text: label + ' · ' + describe(peak) };
  if (ambiguous) return { caught: 'no', text: label + ' cannot be assigned from an alert without a matching source' };
  if (samples) return { caught: 'no', text: label + ' had no matching alert in ' + samples + ' measured steps' };
  return { caught: 'no', text: label + ' was not measured' };
}

export function countPan(target, e, view) {
  const d = e.panDrift;
  if (!d?.samples && !d?.skipped && !e.panDriftEvents?.length) return;
  const tally = target.panDrift ??= { samples: 0, skipped: 0, alertedEpisodes: 0 };
  tally.samples += d?.samples || 0;
  tally.skipped += d?.skipped || 0;
  if (e.panDriftEvents?.length || (d?.samples && d.flagged)) tally.alertedEpisodes++;
  const p = peakOf(e, 'pan', false);
  if (p && (!tally.peak || p.driftPx > tally.peak.driftPx)) tally.peak = { ...p, view };
}

export function panSummary(tally) {
  const peak = tally.peak;
  return ['Camera pan', peak && describe(peak) + (peak.view ? ' · ' + peak.view : ''),
    tally.samples ? tally.samples + ' measured steps' : null,
    tally.skipped ? tally.skipped + ' excluded steps' : null,
    tally.alertedEpisodes ? tally.alertedEpisodes + ' episode' + (tally.alertedEpisodes === 1 ? '' : 's') + ' with alerts' : null,
  ].filter(Boolean).join(' · ');
}

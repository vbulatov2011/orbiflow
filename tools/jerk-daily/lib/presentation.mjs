// Keep measurements only. The old timing grid describes how long pictures
// stood, with no event order. Never infer timestamps from those bins.
const count = n => Number.isSafeInteger(n) && n >= 0 ? n : 0;

// Current configuration, never a substitute for a measured pair. Keep
// unavailable browsers distinct from a deliberate handoff-only policy.
const modes = new Map([
  ['unavailable', 'Browser frame timestamps unavailable'],
  ['off', 'Browser frame timestamps switched off'],
  ['diagnostic', 'Browser timestamps for diagnostics only, pairing off'],
  ['counted', 'Browser timestamp pairing enabled'],
]);

export function probeMode(r) {
  const key = r.stood?.probe ?? r.diagnostics?.stood?.probe ?? r.presentationProbe;
  return modes.has(key) ? key : undefined;
}

export function describeProbe(r) {
  const text = modes.get(probeMode(r));
  return text ? text + ' at flush' : '';
}

// Do not turn contradictory counts into apparent holds by clipping them
// to fit. A separate gap or pending tail can still be shown as context.
export function pairCounts(p) {
  const { pairs, held = 0, lost = 0 } = p;
  if (!count(pairs) || pairs > 10_000_000 || count(held) !== held || count(lost) !== lost ||
      held + lost > pairs) return { pairs: 0, held: 0, lost: 0 };
  return { pairs, held, lost };
}

// Each example keeps both durations from one browser observation. The
// offset belongs to the draw and cannot date its presentation.
export function pairSamples(rows, held, lost) {
  const out = [];
  if (!Array.isArray(rows)) return out;
  for (const s of rows.slice(0, 12)) {
    const { tRelMs, kind } = s ?? {};
    if (count(tRelMs) !== tRelMs || tRelMs > 86400000 ||
        !Number.isFinite(s.dtMs) || s.dtMs < 0 || s.dtMs > 1000 ||
        !Number.isFinite(s.dueMs) || s.dueMs <= 0 || s.dueMs > 1000) continue;
    const dtMs = Math.round(s.dtMs * 100) / 100;
    const dueMs = Math.round(s.dueMs * 100) / 100;
    if (!dueMs) continue;
    if (kind === 'held' && dtMs > 1 && dtMs > dueMs && held > 0) held--;
    else if (kind === 'lost' && dtMs <= 1 && lost > 0) lost--;
    else continue;
    out.push({ tRelMs, kind, dtMs, dueMs });
  }
  return out;
}

// Intervals join adjacent held/lost pairs only while timestamps are
// continuous. Sample offsets are draw times and cannot reconstruct this.
export function eventSpacing(raw, events) {
  const { intervals, within1s, maxMs } = raw ?? {};
  if (!count(intervals) || intervals >= events || count(within1s) !== within1s || within1s > intervals ||
      !Number.isFinite(maxMs) || maxMs < 0 || maxMs > 86400000 ||
      (maxMs <= 1000) !== (within1s === intervals)) return null;
  return { intervals, within1s, maxMs };
}

export function describeSpacing(s) {
  return `${s.within1s}/${s.intervals} intervals between events within 1 s during continuous timing, longest ${s.maxMs} ms`;
}

// The browser clock treats intervals up to 1 ms as co-presented and
// intervals over 1 s as breaks. The capped draw offsets cannot supply a
// missing maximum or locate the longest hold.
export function measuredHold(p) {
  if (pairCounts(p).held && Number.isFinite(p.maxHeldMs) && p.maxHeldMs > 1 && p.maxHeldMs <= 1000)
    return p.maxHeldMs;
}

export function measuredSpan(ms, pairs) {
  return Number.isFinite(ms) && ms > 0 && ms <= Math.min(86400000, pairs * 1000) ? ms : null;
}

// Before per-recording samples, shownLatencyMs was a rolling session
// median. Even a real value could have come from another view entirely.
export function pairLatency(p) {
  const { samples, medianMs } = p?.latency ?? {};
  if (!count(samples) || samples > Math.min(64, pairCounts(p).pairs) ||
      !Number.isFinite(medianMs) || medianMs <= 0 || medianMs >= 500) return null;
  return { samples, medianMs };
}

// Require a majority across at least three draws to call a recording
// slow. Keep individual late starts, holds and losses independently.
export function sustainedLatency(p) {
  const v = pairLatency(p);
  return v && v.samples >= 3 ? v.medianMs : null;
}

export function describeLatency(p) {
  const value = pairLatency(p);
  return value ? `median draw to display ${value.medianMs} ms (${value.samples} paired frames in this recording)` : '';
}

export function slimPresentation(r) {
  const grid = r.stood ?? r.diagnostics?.stood;
  const p = grid?.presentation ?? r.presentation;
  if (p && (count(p.pairs) || count(p.gaps) || count(p.pending))) {
    const { pairs, held, lost } = pairCounts(p);
    if (!pairs && !count(p.gaps) && !count(p.pending)) return null;
    const samples = pairSamples(p.samples ?? p.examples, held, lost);
    const ms = measuredSpan(p.ms, pairs);
    const spacing = eventSpacing(p.spacing, held + lost);
    const latency = pairLatency(p);
    const maxHeldMs = measuredHold(p);
    const times = Array.isArray(p.samples) ? p.samples.map(s => s?.tRelMs) : p.times;
    return {
      pairs, held, lost, gaps: count(p.gaps), missing: count(p.missing), pending: count(p.pending),
      ...(ms && { ms }), ...(samples.length && { examples: samples }),
      ...(maxHeldMs && { maxHeldMs }),
      ...(spacing && { spacing }), ...(latency && { latency }),
      times: Array.isArray(times) ? times.filter(n => count(n) === n && n <= 86400000).slice(0, Math.min(held + lost, 12)) : [],
    };
  }
  if (r.by !== 'shown' || r.drawHz !== 60) return null;
  const by = grid?.hz === 120 && grid.ms > 0 ? grid.by : p?.bins;
  if (!Array.isArray(by) || by.length !== 5 || !by.every(n => count(n) === n) || !by.some(Boolean)) return null;
  return { bins: by.slice() };
}

export function timingEvidence(p, { forReturn = false } = {}) {
  if (p?.bins) {
    const [lost, , , three, longer] = p.bins;
    return `Browser timing grid · ${three} at 25 ms, ${longer} at 33 ms or longer, ${lost} at 0 ms (rounded). Event spacing unknown.`;
  }
  if (!p) return '';
  const parts = [];
  if (p.pairs) {
    parts.push(forReturn
      ? `${p.held} held, ${p.lost} co-presented over ${p.pairs} timed pairs`
      : `Browser timing · ${p.held} held, ${p.lost} lost over ${p.pairs} timed pairs`);
    if (Number.isFinite(p.ms) && p.ms > 0) parts.push(p.ms + ' ms of paired timing');
    if (p.latency) parts.push(describeLatency(p));
    const longest = measuredHold(p);
    if (longest) parts.push(`longest hold ${longest} ms`);
    if (!forReturn && p.times?.length) parts.push(`first ${p.times.length} draw offsets at +${p.times.join(', +')} ms`);
    // Never assign the full-window maximum to a particular retained draw.
    const examples = pairSamples(p.examples, p.held, p.lost);
    for (const kind of ['held', 'lost']) {
      const example = examples.find(s => s.kind === kind);
      if (example) parts.push(`sample at draw +${example.tRelMs} ms · ${kind === 'held' ? 'held' : 'co-presented'} · ${example.dtMs} ms observed, ${example.dueMs} ms expected`);
    }
    if (p.spacing) parts.push(describeSpacing(p.spacing));
    else if (forReturn) parts.push('event spacing unknown');
  } else parts.push('No timed pairs');
  if (p.gaps) parts.push(p.missing >= p.gaps
    ? `${p.missing} missing reports in ${p.gaps} ${p.gaps === 1 ? 'gap' : 'gaps'}`
    : 'missing report count unknown');
  if (p.pending) parts.push(`${p.pending} pending at flush`);
  if (!p.pairs) parts.push('display timing unknown');
  return parts.join(' · ');
}

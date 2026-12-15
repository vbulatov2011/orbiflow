// Keep measurements only. The old timing grid describes how long pictures
// stood, with no event order. Never infer timestamps from those bins.
const count = n => Number.isSafeInteger(n) && n >= 0 ? n : 0;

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
function measuredHold(p) {
  if (count(p.held) && p.held + count(p.lost) <= count(p.pairs) &&
      Number.isFinite(p.maxHeldMs) && p.maxHeldMs > 1 && p.maxHeldMs <= 1000) return p.maxHeldMs;
}

export function slimPresentation(r) {
  const grid = r.stood ?? r.diagnostics?.stood;
  const p = grid?.presentation ?? r.presentation;
  if (p && (count(p.pairs) || count(p.gaps) || count(p.pending))) {
    const pairs = count(p.pairs);
    const held = Math.min(pairs, count(p.held));
    const lost = Math.min(pairs - held, count(p.lost));
    const spacing = eventSpacing(p.spacing, held + lost);
    const maxHeldMs = measuredHold(p);
    const times = Array.isArray(p.samples) ? p.samples.map(s => s?.tRelMs) : p.times;
    return {
      pairs, held, lost, gaps: count(p.gaps), missing: count(p.missing), pending: count(p.pending),
      ...(maxHeldMs && { maxHeldMs }),
      ...(spacing && { spacing }),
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
    const longest = measuredHold(p);
    if (longest) parts.push(`longest hold ${longest} ms`);
    if (!forReturn && p.times?.length) parts.push(`first ${p.times.length} draw offsets at +${p.times.join(', +')} ms`);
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

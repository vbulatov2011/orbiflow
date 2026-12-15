// Keep measurements only. The old timing grid describes how long pictures
// stood, with no event order. Never infer timestamps from those bins.
const count = n => Number.isSafeInteger(n) && n >= 0 ? n : 0;
export function slimPresentation(r) {
  const grid = r.stood ?? r.diagnostics?.stood;
  const p = grid?.presentation ?? r.presentation;
  if (p && (count(p.pairs) || count(p.gaps) || count(p.pending))) {
    const pairs = count(p.pairs);
    const held = Math.min(pairs, count(p.held));
    const lost = Math.min(pairs - held, count(p.lost));
    const times = Array.isArray(p.samples) ? p.samples.map(s => s?.tRelMs) : p.times;
    return {
      pairs, held, lost, gaps: count(p.gaps), missing: count(p.missing), pending: count(p.pending),
      times: Array.isArray(times) ? times.filter(n => count(n) === n).slice(0, Math.min(held + lost, 12)) : [],
    };
  }
  if (r.by !== 'shown' || r.drawHz !== 60) return null;
  const by = grid?.hz === 120 && grid.ms > 0 ? grid.by : p?.bins;
  if (!Array.isArray(by) || by.length !== 5 || !by.every(n => count(n) === n) || !by.some(Boolean)) return null;
  return { bins: by.slice() };
}

export function timingEvidence(p) {
  if (p?.bins) {
    const [lost, , , three, longer] = p.bins;
    return `Browser timing grid · ${three} at 25 ms, ${longer} at 33 ms or longer, ${lost} at 0 ms (rounded). Event spacing unknown.`;
  }
  if (!p) return '';
  const parts = [`Browser timing · ${p.held} held, ${p.lost} lost over ${p.pairs} timed pairs`];
  if (p.times?.length) parts.push(`first ${p.times.length} at +${p.times.join(', +')} ms`);
  if (p.gaps) parts.push(`${p.missing} missing reports in ${p.gaps} gaps`);
  if (p.pending) parts.push(`${p.pending} pending`);
  return parts.join(' · ');
}

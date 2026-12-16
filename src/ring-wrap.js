// One turn around a frieze. Geometry says whether the active Time + Color
// assignment closes. Only the probe sees ink on either side of the join.
export const RING_WRAP_HITS = 2;

export function readRingWrap(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value) || value.v !== 1) return null;
  const { copies, period, colors, moved, steps, shift, probes, rows, jumps, hits } = value;
  if (![copies, period, colors, moved, steps, shift, probes, rows, jumps, hits].every(Number.isSafeInteger) ||
      copies < 1 || copies > 256 || period < 1 || period > 24 ||
      colors < 1 || colors > 8 || moved < 0 || moved === 1 || moved > colors ||
      steps < 1 || steps > 12 || shift < 0 || shift >= steps ||
      (copies % period !== 0) !== (moved > 0 || shift > 0) ||
      probes < 0 || probes > 1e6 || hits < 0 || hits > probes ||
      rows < hits * 8 || rows > probes * 32 || jumps < hits * 4 || jumps > rows) return null;
  return { v: 1, copies, period, colors, moved, steps, shift, probes, rows, jumps, hits };
}

export function ringWrapForView(view, value) {
  return view?.chart === 'ring' && ['jets', 'fluid'].includes(view.print) ? readRingWrap(value) : null;
}

// The meter first shipped after visiblePanes. Require direct evidence
// of Pattern being visible on both full and compact recordings.
export function visibleRingWrap(view, value) {
  return view.frames > 0 && ['pattern', 'both'].includes(view.visiblePanes)
    ? ringWrapForView(view, value) : null;
}

export function recordedRingWrap(ep) {
  return ep && visibleRingWrap({ chart: ep.chart, print: ep.print, frames: ep.frames,
    visiblePanes: ep.diagnostics?.visiblePanes ?? ep.visiblePanes }, ep.diagnostics?.ringWrap ?? ep.ringWrap);
}

export function ringWrapConflict(value) {
  const m = readRingWrap(value);
  return !!m && m.copies % m.period !== 0;
}

export function ringWrapJump(value) {
  return readRingWrap(value)?.hits >= RING_WRAP_HITS;
}

export function describeRingGeometry(value) {
  const m = readRingWrap(value);
  if (!m) return '';
  return m.copies + ' base copies per turn · repeat every ' + m.period +
    (m.period === 1 ? ' copy' : ' copies') + '. ' + (ringWrapConflict(m)
      ? 'The pattern does not close. ' + m.moved + ' of ' + m.colors + ' colors change places · time shift ' + m.shift + '/' + m.steps + ' of a cycle.'
      : 'The pattern closes.');
}

export function describeRingPixels(value) {
  const m = readRingWrap(value);
  if (!m) return '';
  return !m.probes ? 'No pre-bloom samples.' : !m.rows ? 'No usable ink samples.' :
    m.jumps + ' of ' + m.rows + ' sampled rows had a color jump at six o’clock before bloom. ' +
    m.hits + ' of ' + m.probes + ' frames had a run of at least four such rows with eight or more usable rows.';
}

export function describeRingWrap(value) {
  return [describeRingGeometry(value), describeRingPixels(value)].filter(Boolean).join(' ');
}

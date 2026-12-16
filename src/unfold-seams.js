// One inspected Unfold frame and the number inspected in this episode.
// The slider position is the one drawn, which can differ from the final URL.
export function readUnfoldSeams(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value) || value.v !== 1) return null;
  const { phase, at, checks, expected, missing, faint, sampled, weak } = value;
  if (![phase, at, checks, expected, missing, faint, sampled, weak].every(Number.isSafeInteger) ||
      phase < 1 || phase > 3 || at < 0 || at > 1000 || checks < 1 || checks > 1e6 ||
      expected < 1 || expected > 20000 || missing < 0 || missing > expected ||
      faint < 0 || faint > expected - missing || sampled < 0 || sampled > 16 ||
      weak < 0 || weak > sampled) return null;
  return { v: 1, phase, at, checks, expected, missing, faint, sampled, weak };
}

export function recordedUnfoldSeams(ep) {
  // A still has no animation beats. checks comes only from renderer.onDraw.
  return ep?.mode === 'unfold' && Number.isSafeInteger(ep.frames) && ep.frames >= 0
    ? readUnfoldSeams(ep.diagnostics?.unfoldSeams ?? ep.unfoldSeams) : null;
}

export function unfoldSeamGap(value) {
  const r = readUnfoldSeams(value);
  return !!r && (r.missing > 0 || r.faint > 0);
}

export function describeUnfoldSubmission(value) {
  const r = readUnfoldSeams(value);
  if (!r) return '';
  const phase = ['', 'opening sheet', 'flat domain', 'tiling'][r.phase];
  return 'Unfold · ' + phase + ' at ' + (r.at / 10) + '%. Of ' + r.expected + ' expected strokes, ' +
    r.missing + ' missing and ' + r.faint + ' faint in the selected frame. ' +
    'Inspected ' + r.checks + (r.checks === 1 ? ' frame.' : ' frames.');
}

export function describeUnfoldSeams(value) {
  const r = readUnfoldSeams(value);
  if (!r) return '';
  return describeUnfoldSubmission(r) + ' ' +
    (r.sampled ? r.weak + ' of ' + r.sampled + ' sample sites had weak contrast.' : 'Contrast unmeasured.');
}

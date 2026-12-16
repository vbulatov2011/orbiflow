// The visible pole is the image of infinity on the Euclidean sphere.
// A quiet center alone says little. Compare it with the same print in
// a surrounding annulus. Store counts and ranges, never pixel data.
export const RIEMANN_POLE_HITS = 2;

export function readRiemannPole(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value) || value.v !== 1) return null;
  const { probes, holes, radius, inner, outer } = value;
  if (![probes, holes, radius, inner, outer].every(Number.isSafeInteger) ||
    probes < 1 || probes > 1e6 || holes < 0 || holes > probes || radius < 3 || radius > 65535 ||
    inner < 0 || inner > 255 || outer < 0 || outer > 255) return null;
  const finite = value.finite;
  if (finite !== undefined && (!Number.isSafeInteger(finite) || finite < 1 || finite > probes)) return null;
  return { v: 1, probes, holes, radius, inner, outer, ...(finite && { finite }) };
}

export function recordedRiemannPole(ep) {
  const panes = ep?.diagnostics?.visiblePanes ?? ep?.visiblePanes;
  const value = ep?.diagnostics?.riemannPole ?? ep?.riemannPole;
  if (value?.finite && !['weave', 'kagome'].includes(ep?.print)) return null;
  return ep?.chart === 'riemann' && Number.isSafeInteger(ep.frames) && ep.frames >= 0 &&
    (panes === 'pattern' || panes === 'both')
    ? readRiemannPole(value) : null;
}

export function riemannPoleGap(value) {
  const reading = readRiemannPole(value);
  return !!reading && (reading.finite > 0 || reading.holes >= RIEMANN_POLE_HITS);
}

export function describeRiemannPole(value) {
  const m = readRiemannPole(value);
  if (!m) return '';
  const limit = m.finite ? 'The renderer used a finite patch in ' + m.finite + ' of ' + m.probes + ' samples. ' : '';
  return limit + m.holes + ' of ' + m.probes + ' views showed a flat center at infinity. ' +
    'Color range across the central ' + m.radius + ' px radius reached ' + m.inner +
    '/255, compared with ' + m.outer + '/255 around it.';
}

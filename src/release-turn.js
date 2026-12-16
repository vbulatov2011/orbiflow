// One camera direction change per measured transition. Keep the worst
// complete observation, with the distances that made its angle usable.
export const RELEASE_TURN_DEG = 45;
export const RELEASE_SOURCES = Object.freeze(['touch', 'pen', 'mouse', 'pair', 'wheel']);

export function readReleaseTurn(value) {
  if (value?.v !== 1 || Array.isArray(value)) return null;
  const { source, at, angleDeg, beforePx, afterPx, samples, flagged } = value;
  if (!RELEASE_SOURCES.includes(source) || !['center', 'rim'].includes(at) ||
      !Number.isFinite(angleDeg) || angleDeg < 0 || angleDeg > 180 ||
      ![beforePx, afterPx].every(x => Number.isFinite(x) && x >= 1 && x <= 8192) ||
      !Number.isSafeInteger(samples) || samples < 1 || samples > 1e6 ||
      !Number.isSafeInteger(flagged) || flagged < 0 || flagged > samples ||
      (flagged > 0) !== (angleDeg >= RELEASE_TURN_DEG)) return null;
  return { v: 1, source, at, angleDeg, beforePx, afterPx, samples, flagged };
}

export function describeReleaseTurn(value) {
  const r = readReleaseTurn(value);
  if (!r) return '';
  const label = { touch: 'Touch release', pen: 'Pen release', mouse: 'Mouse release',
    pair: 'Two-finger release', wheel: 'Wheel filter tail' }[r.source];
  return label + ' · projected direction changed ' + r.angleDeg + '° ' +
    (r.at === 'rim' ? 'near the rim' : 'at center') + ' · ' + r.beforePx + ' then ' + r.afterPx +
    ' CSS px. ' + r.flagged + ' of ' + r.samples + ' transitions reached ' + RELEASE_TURN_DEG +
    '°. Camera estimate only.' + (r.source === 'wheel' ? ' Finger lift unknown.' : '');
}

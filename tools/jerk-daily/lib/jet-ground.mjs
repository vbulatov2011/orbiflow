// A flat near-black test (< 3%) misses even the unpainted #090e10
// ground (~13/255). Use the lower tail of the picture before bloom.
// Dense dye can be intentional, so this is a contrast warning only.
export const GROUND_LUMA = 22;
export const GROUND_LIMIT = 2;

export function readGround(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const { bursts, raised, moving, raisedMoving, peak } = raw;
  if (![bursts, raised, moving, raisedMoving, peak].every(x => Number.isSafeInteger(x) && x >= 0) ||
      !bursts || bursts > 100000 || raised > bursts || moving > bursts ||
      raisedMoving > Math.min(moving, raised) || raised - raisedMoving > bursts - moving ||
      peak > 255 || (raised && peak < GROUND_LUMA)) return null;
  return { bursts, raised, moving, raisedMoving, peak };
}

export function describeGround(raw) {
  const g = readGround(raw);
  if (!g) return '';
  const camera = [];
  if (g.moving) camera.push(`${g.raisedMoving}/${g.moving} with camera motion`);
  if (g.bursts > g.moving) camera.push(`${g.raised - g.raisedMoving}/${g.bursts - g.moving} without camera motion`);
  return `Dark Glow Jets · brighter ground in ${g.raised}/${g.bursts} bursts before bloom (${camera.join(', ')}) · ` +
    `peak 15th-percentile luma ${g.peak}/255. Dense dye can also cause this`;
}

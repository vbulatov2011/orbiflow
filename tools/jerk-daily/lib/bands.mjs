// Independent of the two-pixel ridge meter. A run across three or
// four lines is a clue for inspection, never an automatic verdict.
export const BAND_STEP = 8, BAND_GROUPS = 4, BAND_LINES = 4;
export const BAND_SPAN_LIMIT = 2 * BAND_STEP;

export function readBands(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const { profiles, matched, longestSpanPx } = raw;
  if (!Number.isInteger(profiles) || profiles <= 0 || profiles > 1e6 || profiles % (BAND_GROUPS * BAND_LINES)
    || !Number.isInteger(matched) || matched < 0 || matched > profiles
    || !Number.isInteger(longestSpanPx) || longestSpanPx < 0 || longestSpanPx % BAND_STEP
    || longestSpanPx > (BAND_LINES - 1) * BAND_STEP
    || (longestSpanPx > 0 && matched < 1 + longestSpanPx / BAND_STEP)) return null;
  return { profiles, matched, longestSpanPx };
}

export function describeBands(raw) {
  const b = readBands(raw);
  if (!b) return '';
  return `Wide contours before bloom · ${b.matched}/${b.profiles} profiles · longest aligned span ${b.longestSpanPx} scene px`;
}

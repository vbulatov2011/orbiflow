// One complete sample of the base display fold. A partial trace must
// never become an all-clear. Counts are of sites, not frames or pixels.
export function readUhpFold(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const { n, left, right, unknown, limit, periodPx, views } = value;
  if (![n, left, right, unknown, limit, views].every(Number.isSafeInteger) ||
      n < 1 || n > 48 || left < 0 || left > n || right < 0 || right > n ||
      unknown < 0 || unknown > 2 * n - left - right ||
      limit < 1 || limit > 48 || views < 1 || views > 1000000 ||
      !Number.isFinite(periodPx) || periodPx < 0 || periodPx > 32768) return null;
  return { n, left, right, unknown, limit, periodPx: +periodPx.toPrecision(6), views };
}

export function describeUhpFold(value) {
  const m = readUhpFold(value);
  if (!m) return '';
  const { n, left, right, unknown, limit, periodPx, views } = m;
  const mode = periodPx ? 'period ' + Number(periodPx.toPrecision(4)) + ' CSS px' : 'direct fold';
  return 'Base fold beyond ' + limit + ' steps · left ' + left + '/' + n + ', right ' + right + '/' + n +
    ', unknown ' + unknown + ' · ' + mode + (views > 1 ? ' · worst of ' + views + ' sampled frames' : '') +
    '. Geometry estimate only. Visible gaps unconfirmed.';
}

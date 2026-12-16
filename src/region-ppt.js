// Backing pixels per dye texel, by screen region. A missing or zero
// measurement means there were no samples there. Keep the same bounds
// on the live meter, in an outbox retry and at collector ingestion.
const REGIONS = ['top', 'bottom', 'center', 'left', 'right'];

export function readRegionPpt(values, maxima = null) {
  if (!values || typeof values !== 'object' || Array.isArray(values)) return null;
  let result = null;
  for (const key of REGIONS) {
    const value = values[key];
    if (!Number.isFinite(value) || value <= 0 || value > 32768) continue;
    (result ??= {})[key] = value;
    if (maxima) maxima[key] = Math.max(maxima[key] ?? 0, value);
  }
  return result;
}

export function regionReadings(fidelity) {
  let out = null;
  for (const field of ['regionPpt', 'peakRegionPpt']) {
    const values = readRegionPpt(fidelity?.[field]);
    if (!values) continue;
    for (const key of Object.keys(values)) values[key] = +values[key].toFixed(3) || values[key];
    (out ??= {})[field] = values;
  }
  return out;
}

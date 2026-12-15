export const GENERATOR_MARK_FIELDS = Object.freeze(['samples', 'drawn', 'empty', 'sharp', 'exposed', 'ghostFrames']);

// These counts describe a subset of the same ghost window. A frame whose
// overlay could not be checked belongs to neither drawn nor empty.
export function sanitizeGeneratorMarks(raw, ghostWindow) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw) || !Number.isSafeInteger(ghostWindow?.ghostSamples) || !Number.isSafeInteger(ghostWindow?.ghostFrames)) return null;
  const out = {};
  for (const key of GENERATOR_MARK_FIELDS) {
    if (!Number.isSafeInteger(raw[key]) || raw[key] < 0 || raw[key] > 10000000) return null;
    out[key] = raw[key];
  }
  if (!out.samples || out.samples > ghostWindow.ghostSamples || out.drawn + out.empty > out.samples
      || out.sharp + out.exposed > out.drawn || out.ghostFrames > out.sharp || out.ghostFrames > ghostWindow.ghostFrames) return null;
  return out;
}

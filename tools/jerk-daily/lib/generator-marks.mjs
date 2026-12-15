// The daily export is inside the device approval boundary. Keep this
// numeric allowlist in step with the collector without importing the Worker.
export function slimGeneratorMarks(m, window) {
  if (!m || typeof m !== 'object' || Array.isArray(m) ||
      !Number.isSafeInteger(window.ghostFrames) || !Number.isSafeInteger(window.ghostSamples)) return null;
  const g = {};
  for (const k of ['samples', 'drawn', 'empty', 'sharp', 'exposed', 'ghostFrames']) {
    if (!Number.isSafeInteger(m[k]) || m[k] < 0 || m[k] > 10_000_000) return null;
    g[k] = m[k];
  }
  if (!g.samples || g.samples > window.ghostSamples || g.drawn + g.empty > g.samples ||
      g.sharp + g.exposed > g.drawn || g.ghostFrames > g.sharp || g.ghostFrames > window.ghostFrames) return null;
  return g;
}

export function generatorReading(e) {
  const window = e.fidelity ?? e;
  const g = slimGeneratorMarks(e.generatorMarks ?? window.generatorMarks, window);
  if (!g) return '';
  return `Generator marks in episode ${e.id} (${g.samples} motion samples${window.ghostLostDetail ? ', partial' : ''}). ` +
    `${g.drawn} draws, ${g.empty} empty, ${g.samples - g.drawn - g.empty} unverified. ` +
    `${g.sharp} sharp over blur, ${g.exposed} blurred with the picture, ${g.drawn - g.sharp - g.exposed} without a shutter. ` +
    `Ghost risk on ${g.ghostFrames} sharp overlays.`;
}

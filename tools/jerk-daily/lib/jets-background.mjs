// New reports count completed image samples, including those that
// skipped blank detection. Older reports default missing scalars to zero.
// The fraction is a weighted dark-area estimate, never a count of exact
// black RGB pixels. Only the final snapshot is available here.
import { allowsPane, param } from './surface-view.mjs';
import { GROUND_LIMIT, describeGround, readGround } from './jet-ground.mjs';

export function jetsBackground(raw, coverage) {
  if (!['jets', 'fluid'].includes(raw.print)) return;
  const s = raw.jetsBackground ?? raw.fidelity ?? raw;
  const theme = raw.jetsBackground?.theme ?? raw.ui?.theme ?? raw.diagnostics?.ui?.theme;
  const { lumaMean, lumaStd, blackFrac } = s;
  if (!['dark', 'light'].includes(theme) ||
      ![lumaMean, lumaStd, blackFrac].every(x => Number.isFinite(x) && x >= 0 && x <= 1)) return;
  const scene = { theme, lumaMean, lumaStd, blackFrac };
  const imageSamples = raw.imageSamples !== undefined ? raw.imageSamples : s.imageSamples;
  if (imageSamples === undefined) {
    if (coverage.blankFramesMode === 'window-delta' && coverage.blankProbes > 0 &&
        (lumaMean || lumaStd || blackFrac)) return scene;
    return;
  }
  if (!Number.isSafeInteger(imageSamples) || imageSamples <= 0 || imageSamples > 10_000_000) return;
  const imageSource = raw.imageSource ?? s.imageSource;
  return { ...scene, imageSamples, ...(['canvas', 'gpu'].includes(imageSource) && { imageSource }) };
}

function stableSettings(e) {
  return !!e && !e.surfaceMixed && !e.decomposing && (e.visiblePanes !== undefined
    ? allowsPane(e, 'pattern') : !e.surfaceView && !['surface', 'unfold', 'zip'].includes(e.mode)) &&
    ![e.act, ...(e.acts ?? [])].some(a => ['theme', 'print-menu', 'tc', 'visc'].includes(a));
}

export function groundReading(e) {
  if (e?.print !== 'jets' || e.chart !== 'disc' || e.jetsLook !== 'glow' || !(e.frames > 0) ||
      e.jetsBackground?.theme === 'light' || !stableSettings(e)) return;
  const g = readGround(e.jetMotion?.ground);
  const alert = e.anom?.includes('sampled-scene-raised-ground');
  if (g) return { detail: describeGround(g), signal: g.raised >= GROUND_LIMIT };
  if (alert) return { detail: 'Repeated elevated ground brightness before bloom, sample counts unavailable', signal: true };
}

export function backgroundReading(e) {
  const ground = groundReading(e);
  if (ground) return ground.detail;
  if (!stableSettings(e) || !e.jetsBackground) return;
  const s = e.jetsBackground;
  let sample = 'last scene sample';
  if (s.imageSamples) {
    sample = s.imageSamples === 1 ? '1 image sample' : `last of ${s.imageSamples} image samples`;
    if (s.imageSource === 'gpu') sample += ' (GPU)';
    if (s.imageSource === 'canvas') sample += ' (canvas)';
  }
  return `${s.theme} theme · ${sample} · mean luma ${s.lumaMean} on a 0–1 scale · ` +
    `near-black area ${+(100 * s.blackFrac).toFixed(1)}% (rounded). This cannot identify exact black pixels, ` +
    'separate dye from the background or establish a solver fault';
}

// A complete dark-only burst can survive without the last spatial sample.
// An absent burst and an absent snapshot establish no theme at all.
function measuredTheme(e) {
  if (!stableSettings(e)) return;
  return e.jetsBackground?.theme ?? (groundReading(e) && 'dark');
}

export function sameBackground(a, b) {
  const theme = measuredTheme(a);
  return !!theme && theme === measuredTheme(b) && a.chart === b.chart &&
    a.print === b.print && a.jetsLook && a.jetsLook === b.jetsLook &&
    a.zoom > 0 && a.zoom === b.zoom && !a.jetsZoomChanged && !b.jetsZoomChanged &&
    a.url && b.url && ['tc', 'visc', 'p', 'c'].every(k => param(a.url, k) === param(b.url, k));
}

// The collector defaults missing spatial scalars to zero. Require
// evidence of a probe in this episode and a populated spatial snapshot.
// The fraction is a weighted dark-area estimate, never a count of exact
// black RGB pixels. Only the final snapshot is available here.
import { param } from './surface-view.mjs';

export function jetsBackground(raw, coverage) {
  if (!['jets', 'fluid'].includes(raw.print) || coverage.blankFramesMode !== 'window-delta' ||
      !(coverage.blankProbes > 0)) return;
  const s = raw.jetsBackground ?? raw.fidelity ?? raw;
  const theme = raw.jetsBackground?.theme ?? raw.ui?.theme ?? raw.diagnostics?.ui?.theme;
  const { lumaMean, lumaStd, blackFrac } = s;
  if (!['dark', 'light'].includes(theme) ||
      ![lumaMean, lumaStd, blackFrac].every(x => Number.isFinite(x) && x >= 0 && x <= 1) ||
      !(lumaMean || lumaStd || blackFrac)) return;
  return { theme, lumaMean, lumaStd, blackFrac };
}

function stableScene(e) {
  return !!e?.jetsBackground && !e.surfaceView && !e.surfaceMixed && !e.decomposing &&
    !['surface', 'unfold', 'zip'].includes(e.mode) &&
    ![e.act, ...(e.acts ?? [])].some(a => ['theme', 'print-menu', 'tc', 'visc'].includes(a));
}

export function backgroundReading(e) {
  if (!stableScene(e)) return;
  const s = e.jetsBackground;
  return `${s.theme} theme · last scene sample · mean luma ${s.lumaMean} on a 0–1 scale · ` +
    `near-black area ${+(100 * s.blackFrac).toFixed(1)}% (rounded). This cannot identify exact black pixels, ` +
    'separate dye from the background or establish a solver fault';
}

export function sameBackground(a, b) {
  return stableScene(a) && stableScene(b) && a.jetsBackground.theme === b.jetsBackground.theme &&
    a.print === b.print && a.jetsLook && a.jetsLook === b.jetsLook &&
    a.zoom > 0 && a.zoom === b.zoom && !a.jetsZoomChanged && !b.jetsZoomChanged &&
    a.url && b.url && ['tc', 'visc', 'p', 'c'].every(k => param(a.url, k) === param(b.url, k));
}

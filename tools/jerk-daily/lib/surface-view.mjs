// The drawing in front can differ from the one kept in the address.
// The scissors and the two guest views put the figure in front. A
// Pattern-only page can hold a choice for the next visit to Surface.
const labels = {
  figure: 'Surface figure', boy: 'Boy’s surface', roman: 'Roman surface',
  bottle: 'Klein bottle', torus: 'Torus', strange: 'The strange surface', eight: 'Figure-eight hole',
};
export const drawingId = id => typeof id === 'string' && Object.hasOwn(labels, id) ? id : '';

export function param(hash, name) {
  const h = String(hash || '').split('#').pop();
  const m = new RegExp('(?:^|&)' + name + '=([^&]*)').exec(h);
  if (!m) return null;
  try { return decodeURIComponent(m[1]); } catch { return m[1]; }
}

// Cut shows both panes together only in the wide layout (page.js).
// Older records have no drawing ID. A direct observation takes priority
// over viewport dimensions, which some browsers coarsen for privacy.
function cutShowsSurface(e, hash) {
  if (e.mode === 'surface' || drawingId(e.surfaceView) || e.cutBands?.checked > 0) return true;
  if ([e.act, ...(e.acts || [])].some(a => /^surface-(?:turn|drag)$/.test(a))) return true;
  if (e.anom?.some(k => ['surface-faceting', 'surface-alias-risk', 'cut-band-jagged'].includes(k)) ||
      e.viewportClips?.some(c => c.pane === 'surface')) return true;
  const [w, h] = String(e.vp || '').split(/[x×]/).map(Number);
  if (w >= 900 && h > 560) return true;
  return (!w || e.mode !== 'pattern') && param(hash, 'tab') === 'surface';
}

export function surfaceOnly(e) {
  if (!surfaceOf(e)) return false;
  if (!e.decomposing) return true;
  const w = Number(String(e.vp || '').split(/[x×]/)[0]);
  return w > 0 && w < 900 && (e.mode === 'surface' || (e.mode !== 'pattern' && param(e.url, 'tab') === 'surface'));
}

export function surfaceOf(e) {
  if (!e) return '';
  if (e.surfaceMixed) return 'mixed';
  if (e.mode === 'unfold' || e.mode === 'zip') return 'figure';
  const hash = e.url || e.link;
  if (e.decomposing) return cutShowsSurface(e, hash) ? 'figure' : '';
  if (e.mode === 'pattern') return '';
  const explicit = drawingId(e.surfaceView);
  if (explicit) return explicit;
  if (param(hash, 'dec') === '1' || param(hash, 'unf') !== null || param(hash, 'zip') !== null) return 'figure';
  if (e.mode !== 'surface' && param(hash, 'tab') !== 'surface' && !/^surface-(?:turn|drag)$/.test(e.act)) return '';
  return drawingId(param(hash, 'sv')) || 'figure';
}

// A camera turn changes eye= continuously. It never changes the drawing.
// A mixed episode can give useful context but cannot verify any one view.
export function surfaceGroup(e) {
  const drawing = surfaceOf(e);
  if (!drawing && e?.decomposing) return 'pattern-cut';
  if (!drawing || drawing === 'mixed') return drawing;
  if (e.mode === 'zip' || e.mode === 'unfold') return e.mode;
  return e.decomposing ? 'cut' : drawing;
}
export function sameSurface(a, b) {
  const key = surfaceGroup(a);
  return key !== 'mixed' && key === surfaceGroup(b);
}

export const patternPane = e => !e.surfaceMixed && !surfaceOnly(e) &&
  (!e.mode || e.mode === 'pattern' || (e.mode === 'full' && e.fullPattern === true));

// Fullscreen changes the mode without necessarily changing the drawing.
// Only relax the mode for the detector whose pane has been identified.
export function sameMeasuredPane(a, b, symptoms = [], { allowMissingMode = false } = {}) {
  if (!sameSurface(a, b)) return false;
  if (symptoms.includes('figure-loss') || symptoms.includes('disc-rim-gap'))
    return patternPane(a) && patternPane(b);
  if (a.mode === b.mode || (allowMissingMode && !b.mode)) return true;
  const group = surfaceGroup(b);
  return (group === 'cut' && symptoms.includes('cut-band')) ||
    (['figure', 'cut'].includes(group) && (symptoms.includes('faceting') || symptoms.includes('surface-alias')));
}
export function surfaceLabel(e) {
  const key = surfaceGroup(e);
  return labels[key] || ({ cut: 'Cut', unfold: 'Unfold', zip: 'Zip', mixed: 'Multiple Surface drawings' })[key] || '';
}

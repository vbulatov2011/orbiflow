// The drawing in front can differ from the one kept in the address.
// The scissors and Zip put the figure in front. Unfold can also
// unroll a printed surface, identified by the visible drawing at capture. A
// Pattern-only page can hold a choice for the next visit to Surface.
const labels = {
  figure: 'Surface figure', boy: 'Boy’s surface', roman: 'Roman surface',
  bottle: 'Klein bottle', torus: 'Torus', double: 'Double torus', cylinder: 'Cylinder', strange: 'The strange surface', eight: 'Figure-eight hole',
};
export const drawingId = id => typeof id === 'string' && Object.hasOwn(labels, id) ? id : '';

// An absent snapshot is a legacy recording. Only those recordings may
// fall back to the old tab, viewport and detector-specific heuristics.
export function allowsPane(e, pane) {
  return e.visiblePanes === undefined || e.visiblePanes === 'both' || e.visiblePanes === pane;
}

export function paneUncertainty(e) {
  if (e.visiblePanes === 'mixed') return 'Visible panes changed during the recording';
  if (e.visiblePanes === 'unknown') return 'The recording could not identify the visible panes';
  return '';
}

// Apply the same requirement when choosing the original and a return.
export function allowsObservation(e, symptoms) {
  if (e.visiblePanes === undefined) return true;
  if (!allowsPane(e, 'pattern') && symptoms.some(k =>
    ['figure-loss', 'disc-rim-gap', 'jets-background', 'jets-fringe', 'uhp-repeat', 'ring-wrap', 'riemann-pole', 'release-turn'].includes(k))) return false;
  if (!allowsPane(e, 'surface') && symptoms.some(k =>
    ['cut-band', 'faceting', 'surface-alias'].includes(k))) return false;
  return true;
}

// A single warning may arrive as an anomaly, a pop or a retained
// detector sample. Apply the same ownership rule to all three.
const patternSignals = new Set(['local-figure-pop', 'clocks-copies', 'scrolls-copies',
  'disc-rim-gap', 'pan-drift', 'ring-wrap', 'riemann-pole', 'release-turn', 'sampled-scene-repeat', 'sampled-scene-pulse',
  'sampled-scene-fringe', 'sampled-scene-raised-ground']);
const surfaceSignals = new Set(['surface-faceting', 'cut-band-jagged', 'surface-alias-risk']);
export function allowsSignal(e, kind) {
  if (e.visiblePanes === undefined) return true;
  if (patternSignals.has(kind)) return allowsPane(e, 'pattern');
  if (surfaceSignals.has(kind)) return allowsPane(e, 'surface');
  if (kind === 'viewport-clip')
    return e.viewportClips?.length ? e.viewportClips.some(c => allowsPane(e, c.pane))
      : allowsPane(e, 'pattern') || allowsPane(e, 'surface');
  return true;
}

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
  if (e.visiblePanes !== undefined) return e.visiblePanes === 'surface';
  if (!surfaceOf(e)) return false;
  if (!e.decomposing) return true;
  const w = Number(String(e.vp || '').split(/[x×]/)[0]);
  return w > 0 && w < 900 && (e.mode === 'surface' || (e.mode !== 'pattern' && param(e.url, 'tab') === 'surface'));
}

export function surfaceOf(e) {
  if (!e) return '';
  if (e.surfaceMixed) return 'mixed';
  if (!allowsPane(e, 'surface')) return '';
  if (e.mode === 'unfold') return ['torus','double','cylinder'].includes(e.surfaceView) ? e.surfaceView : 'figure';
  if (e.mode === 'zip') return 'figure';
  const hash = e.url || e.link;
  if (e.decomposing) return (e.visiblePanes || cutShowsSurface(e, hash)) ? 'figure' : '';
  if (!e.visiblePanes && e.mode === 'pattern') return '';
  const explicit = drawingId(e.surfaceView);
  if (explicit) return explicit;
  if (param(hash, 'dec') === '1' || param(hash, 'unf') !== null || param(hash, 'zip') !== null) return 'figure';
  if (!e.visiblePanes && e.mode !== 'surface' && param(hash, 'tab') !== 'surface' && !/^surface-(?:turn|drag)$/.test(e.act)) return '';
  return drawingId(param(hash, 'sv')) || 'figure';
}

// A camera turn changes eye= continuously. It never changes the drawing.
// A mixed episode can give useful context but cannot verify any one view.
export function surfaceGroup(e) {
  const drawing = surfaceOf(e);
  if (!drawing && e?.decomposing) return 'pattern-cut';
  if (!drawing || drawing === 'mixed') return drawing;
  if (e.mode === 'unfold' && drawing !== 'figure') return 'unfold-' + drawing;
  if (e.mode === 'zip' || e.mode === 'unfold') return e.mode;
  return e.decomposing ? 'cut' : drawing;
}
export function sameSurface(a, b) {
  const key = surfaceGroup(a);
  return key !== 'mixed' && key === surfaceGroup(b);
}

export function patternPane(e) {
  if (e.surfaceMixed) return false;
  if (e.visiblePanes !== undefined) return allowsPane(e, 'pattern');
  return !surfaceOnly(e) && (!e.mode || e.mode === 'pattern' || (e.mode === 'full' && e.fullPattern === true));
}

// Older Riemann visits used 'pan' or 'draw' in Pattern. That can
// identify a historical view but cannot validate any new pixel probe.
export function polePane(e) {
  return patternPane(e) || (e.visiblePanes === undefined && !e.surfaceMixed &&
    ['pan', 'draw'].includes(e.mode) && !surfaceOnly(e));
}

// Fullscreen changes the mode without necessarily changing the drawing.
// Only relax the mode for the detector whose pane has been identified.
export function sameMeasuredPane(a, b, symptoms = [], { allowMissingMode = false } = {}) {
  if (!allowsObservation(a, symptoms) || !allowsObservation(b, symptoms)) return false;
  // The sheet can be drawn above either main pane. Its own meter and
  // exact address identify the stage when matching an Unfold report.
  if (symptoms.includes('unfold-seams'))
    return a.mode === 'unfold' && b.mode === 'unfold' && !a.surfaceMixed && !b.surfaceMixed;
  // Opening the second pane in Cut does not replace its Pattern.
  if (symptoms.some(k => ['figure-loss', 'disc-rim-gap', 'ring-wrap', 'riemann-pole', 'release-turn'].includes(k))) {
    const known = a.visiblePanes !== undefined || b.visiblePanes !== undefined;
    const pane = symptoms.includes('riemann-pole') ? polePane : patternPane;
    return pane(a) && pane(b) && (known ? !!a.decomposing === !!b.decomposing : sameSurface(a, b));
  }
  if (!sameSurface(a, b)) return false;
  if (a.mode === b.mode || (allowMissingMode && !b.mode)) return true;
  const group = surfaceGroup(b);
  return (group === 'cut' && symptoms.includes('cut-band')) ||
    (['figure', 'cut'].includes(group) && (symptoms.includes('faceting') || symptoms.includes('surface-alias')));
}
export function surfaceLabel(e) {
  const key = surfaceGroup(e);
  return labels[key] || ({ cut: 'Cut', unfold: 'Unfold', 'unfold-torus': 'Unfold torus',
    'unfold-double': 'Unfold double torus', 'unfold-cylinder': 'Unfold cylinder',
    zip: 'Zip', mixed: 'Multiple Surface drawings' })[key] || '';
}

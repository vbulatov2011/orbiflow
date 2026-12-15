// A print menu can span several sources. Keep the measurements from
// one matching exposure together, even when re-reading a saved day.
import { patternPane } from './surface-view.mjs';

export const rimPrint = p => ['clocks', 'scrolls', 'draw'].includes(p);
export const rimView = e => e.chart === 'disc' && patternPane(e);
export const rimHit = e => !!e && rimView(e) && rimPrint(e.print) && !e.rimGap?.mismatch &&
  (!e.rimGap?.source || e.rimGap.source === e.print) &&
  e.anom?.some(k => (k?.kind ?? k) === 'disc-rim-gap' && (!k?.source || k.source === e.print));

const valid = (x, min, max) => Number.isFinite(x) && x >= min && x <= max;
export function rimDetail(raw, print) {
  const rows = Array.isArray(raw.anomalies) ? raw.anomalies.filter(a => a?.kind === 'disc-rim-gap')
    : Array.isArray(raw.anom) && raw.anom.includes('disc-rim-gap') && raw.rimGap ? [raw.rimGap] : [];
  if (!rows.length) return;
  let peak;
  for (const a of rows) {
    if (a.mismatch || (a.source != null && a.source !== print)) continue;
    const detail = {};
    if (rimPrint(a.source)) detail.source = a.source;
    for (const k of ['gapPx', 'restGapPx']) if (valid(a[k], 0, 100000)) detail[k] = a[k];
    if (valid(a.arcFraction, 0, 1)) detail.arcFraction = a.arcFraction;
    if (Number.isInteger(a.samples) && valid(a.samples, 1, 1000000)) detail.samples = a.samples;
    if (valid(a.drsScale, 0.05, 4)) detail.drsScale = a.drsScale;
    if (!peak || (detail.gapPx ?? -1) > (peak.gapPx ?? -1)) peak = detail;
  }
  return peak ?? { mismatch: true };
}

export function describeRim(e) {
  if (!rimHit(e) || !e.rimGap) return '';
  const { gapPx, restGapPx, arcFraction, samples, drsScale } = e.rimGap;
  return [
    gapPx != null && `moving gap ${gapPx} CSS px`,
    restGapPx != null && `${restGapPx} CSS px at rest`,
    arcFraction != null && `${Math.round(100 * arcFraction)}% of sampled arcs affected`,
    samples && `${samples} samples`,
    drsScale != null && `render scale ×${drsScale}`,
  ].filter(Boolean).join(' · ');
}

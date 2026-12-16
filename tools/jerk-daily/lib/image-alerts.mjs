import { regionReadings } from '../../../src/region-ppt.js';
import { readUhpFold, describeUhpFold } from '../../../src/uhp-fold.js';
import { describeRingWrap, ringWrapConflict, ringWrapForView, ringWrapJump } from '../../../src/ring-wrap.js';
import { describeUnfoldSeams, recordedUnfoldSeams, unfoldSeamGap } from '../../../src/unfold-seams.js';
import { describeRiemannPole, recordedRiemannPole, riemannPoleGap } from '../../../src/riemann-pole.js';
import { friezeOf } from '../../../src/signature.js';
import { param, patternPane, polePane } from './surface-view.mjs';

// Unfold has its own canvas above the two main panes. Opening it is
// an action, not evidence that a frame of the sheet was drawn.
export function unfoldView(e) {
  return e?.mode === 'unfold' && Number.isSafeInteger(e.frames) &&
    (e.frames > 0 || (e.frames === 0 && !!recordedUnfoldSeams(e))) && !e.surfaceMixed &&
    (param(e.url, 'print') ?? e.print) === e.print;
}

export function unfoldReading(e) {
  if (!unfoldView(e)) return;
  const m = recordedUnfoldSeams(e);
  if (!m) return;
  return { detail: describeUnfoldSeams(m), signal: unfoldSeamGap(m), review: m.weak > 0, sample: m };
}

// The chart can be saved behind Surface. Positive animation frames
// identify older visits only. A dedicated draw can also measure a still.
export function poleView(e) {
  if (e?.chart !== 'riemann' || !e.print || !polePane(e) || !Number.isSafeInteger(e.frames) ||
      !(e.frames > 0 || (e.frames === 0 && recordedRiemannPole(e)))) return false;
  const key = s => s.replace(/∗/g, '*').replace(/×/g, 'x').replace(/•/g, '.').toLowerCase();
  const k = param(e.url, 'k');
  return (!k || !e.sig || key(k) === key(e.sig)) && (param(e.url, 'chart') ?? e.chart) === e.chart &&
    (param(e.url, 'print') ?? e.print) === e.print;
}

export function poleReading(e) {
  if (!poleView(e)) return;
  const m = recordedRiemannPole(e);
  if (m) return { detail: describeRiemannPole(m), signal: riemannPoleGap(m), review: m.holes === 1 };
}

export function ringWrapView(e) {
  if (e?.chart !== 'ring' || !['jets', 'fluid'].includes(e.print) || !patternPane(e) || e.surfaceMixed) return false;
  const k = param(e.url, 'k');
  return (!k || !e.sig || (friezeOf(k) && friezeOf(k) === friezeOf(e.sig))) &&
    (param(e.url, 'chart') ?? e.chart) === e.chart && (param(e.url, 'print') ?? e.print) === e.print;
}

// The cover describes the intended repeat even when the sampled
// rows are dark. Only repeated color steps warrant a picture alert.
export function ringWrapReading(e) {
  if (!ringWrapView(e) || !Number.isSafeInteger(e.frames) || e.frames <= 0) return;
  const m = ringWrapForView(e, e.ringWrap ?? e.diagnostics?.ringWrap);
  if (!m) return;
  return { detail: describeRingWrap(m), review: ringWrapConflict(m), signal: ringWrapJump(m), sampled: m.rows > 0, sample: m };
}

export function uhpFoldView(e) {
  return e?.chart === 'uhp' && ['jets', 'fluid'].includes(e.print) && patternPane(e);
}

// A budget overrun is a reason to inspect a drawing. Even complete
// geometric coverage cannot say whether dye reached the display.
export function uhpFoldReading(e) {
  if (!uhpFoldView(e) || !Number.isSafeInteger(e.frames) || e.frames <= 0) return;
  const m = readUhpFold(e.uhpFold ?? e.fidelity?.uhpFold);
  if (!m) return;
  const detail = describeUhpFold(m) + (e.jetsZoomChanged ? ' Zoom changed during the recording.' : '');
  return { detail, review: m.left + m.right > 0, incomplete: m.unknown > 0 };
}

// Context for an existing reading only. Each region can reach its
// peak in a different frame. Never infer a blur from the spacings.
export function describeDyeRegions(e) {
  if (!patternPane(e) || !['jets', 'fluid'].includes(e.print)) return '';
  const values = regionReadings(e);
  if (!values) return '';
  const list = r => Object.entries(r).map(([name, n]) => name + ' ' + Number(n.toPrecision(3))).join(', ');
  const parts = [];
  if (values.regionPpt) parts.push('last sample ' + list(values.regionPpt));
  if (values.peakRegionPpt) parts.push('independent peaks ' + list(values.peakRegionPpt));
  return 'projected dye in backing px/texel · ' + parts.join(' · ');
}

// The bar describes the picture at flush. Only a retained detector event
// tells us what the spatial probe measured when the warning fired.
const percent = n => Math.round(n * 1000) / 10 + '%';
const probes = new Map([
  ['center-pixelated', {
    fields: { centerSharpness: 1, edgeSharpness: 1, centerBlurRatio: 67 },
    describe: m => `sharpness ${m.centerSharpness} at centre, ${m.edgeSharpness} at edge · ratio ${m.centerBlurRatio}` +
      (m.imgSharpness != null ? ` · overall sharpness ${m.imgSharpness}` : ''),
  }],
  ['uhp-top-blur', {
    fields: { topSharpness: 1, botSharpness: 1, topBlurRatio: 67 },
    describe: m => `sharpness ${m.topSharpness} at top, ${m.botSharpness} at bottom · ratio ${m.topBlurRatio}`,
  }],
  ['blank-screen', {
    fields: { blackFrac: 1, flatFrac: 1, lumaStd: 1 },
    describe: m => `${percent(m.blackFrac)} black, ${percent(m.flatFrac)} flat · luma SD ${m.lumaStd}`,
  }],
  ['content-vanished', {
    fields: { prevLumaStd: 1, lumaStd: 1, blackFrac: 1 },
    describe: m => `contrast (luma SD) ${m.prevLumaStd} → ${m.lumaStd} · ${percent(m.blackFrac)} black`,
  }],
  ['partial-blank', {
    fields: { topBlackFrac: 1, botBlackFrac: 1 },
    describe: m => `${percent(m.topBlackFrac)} black at top, ${percent(m.botBlackFrac)} at bottom`,
  }],
  ['white-swath', {
    fields: { whiteFrac: 1, flatFrac: 1 },
    describe: m => `${percent(m.whiteFrac)} white, ${percent(m.flatFrac)} flat`,
  }],
]);

// The sharpness ratios use a denominator of at least 0.015. Keep
// the reported ratio, since the two sharpness values are rounded.
function sample(kind, event) {
  const probe = probes.get(kind);
  if (!probe || !event) return;
  const out = {};
  for (const [key, max] of Object.entries(probe.fields)) {
    const n = event[key];
    if (!Number.isFinite(n) || n < 0 || n > max) return;
    out[key] = n;
  }
  // A globally soft image can trigger the centre warning even if the
  // centre is sharper than the edge. Earlier samples may lack this field.
  if (kind === 'center-pixelated' && Number.isFinite(event.imgSharpness) &&
      event.imgSharpness >= 0 && event.imgSharpness <= 67) out.imgSharpness = event.imgSharpness;
  return out;
}

// One complete observation per kind. Never combine measurements from
// different draws, use episode averages or copy arbitrary event fields.
export function imageAlertSamples(raw) {
  const out = {};
  const add = (kind, event) => {
    if (!probes.has(kind) || Object.hasOwn(out, kind)) return;
    const value = sample(kind, event);
    if (value) out[kind] = value;
  };
  if (Array.isArray(raw.anomalies)) {
    for (const event of raw.anomalies) add(event?.kind, event);
  } else if (raw.imageAlertSamples && Array.isArray(raw.anom)) {
    for (const kind of raw.anom) add(kind, raw.imageAlertSamples[kind]);
  }
  return Object.keys(out).length ? out : undefined;
}

export function describeImageAlert(kind, samples) {
  const probe = probes.get(kind);
  if (!probe) return '';
  const m = sample(kind, samples?.[kind]);
  return m ? 'Alert sample · ' + probe.describe(m) : 'Alert sample unavailable';
}

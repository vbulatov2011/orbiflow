// Direction is measured on the projected Pattern camera. A wheel tail
// begins when the page receives no new wheel delta, not at finger lift.
import { readReleaseTurn, describeReleaseTurn } from '../../../src/release-turn.js';
import { patternPane } from './surface-view.mjs';

export function releaseHint(text) {
  const sources = [];
  // A comparison can mention both a direct drag and a trackpad. The
  // original recording determines which one a return can compare.
  const rest = text.replace(/\b(?:mouse wheel|wheel|track ?pad|two[- ]finger scroll\w*)\b/gi, () => {
    sources.push('wheel');
    return ' ';
  }).replace(/\b(?:two[- ]finger(?:s)?|pair of fingers)\b/gi, () => {
    sources.push('pair');
    return ' ';
  });
  if (/\b(?:finger|touch|touchscreen)\b/i.test(rest)) sources.push('touch');
  if (/\b(?:pencil|pen|stylus)\b/i.test(rest)) sources.push('pen');
  if (/\bmouse\b/i.test(rest)) sources.push('mouse');
  const rim = /\b(?:rim|edge|periphery)\b/i.test(text);
  const center = /\b(?:cent(?:er|re)|middle)\b/i.test(text);
  return { sources: [...new Set(sources)], at: rim === center ? null : rim ? 'rim' : 'center' };
}

export function releaseSample(e) {
  if (!e || !patternPane(e) || !Number.isSafeInteger(e.frames) || e.frames <= 0) return null;
  return readReleaseTurn(e.releaseTurn ?? e.diagnostics?.releaseTurn);
}

export function matchesRelease(e, hint, primary = false) {
  if (!e || !patternPane(e)) return false;
  const accepts = s => !hint.sources.length || hint.sources.includes(s);
  const sample = releaseSample(e);
  if (sample) {
    const act = sample.source === 'wheel' ? 'wheel' : 'drag';
    return accepts(sample.source) && (!primary || e.act === act);
  }
  // Old recordings may still identify the action, never its angle.
  const acts = primary ? [e.act] : [e.act, ...(e.acts ?? [])];
  if (acts.includes('wheel') && accepts('wheel')) return true;
  if (!acts.includes('drag')) return false;
  if (e.dragInputs?.length) return e.dragInputs.some(accepts);
  return !hint.sources.length || hint.sources.some(s => s !== 'wheel');
}

export function releaseReading(e, hint = {}, original = e) {
  const m = releaseSample(e);
  if (!m || (hint.sources?.length && !hint.sources.includes(m.source)) || (hint.at && m.at !== hint.at)) return;
  if (e !== original) {
    if (!original || !patternPane(original) || !original.chart || e.chart !== original.chart ||
        e.sig !== original.sig || e.print !== original.print) return;
    const first = releaseSample(original);
    if (first && (first.source !== m.source || first.at !== m.at)) return;
    if (!first && !matchesRelease(original, { sources: [m.source] })) return;
  }
  return { detail: describeReleaseTurn(m), signal: m.flagged > 0 };
}

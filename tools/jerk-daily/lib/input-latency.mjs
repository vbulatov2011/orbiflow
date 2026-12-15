// A review threshold shared with the wheel list, not a claim about the display.
export const INPUT_REVIEW_MS = 50;
export const inputStages = [
  ['inputToHandoffMs', 'handoff'],
  ['inputToShownMs', 'browser presentation'],
];
const valid = value => Number.isFinite(value) && value >= 0 && value <= 86400000;

// A nested entry is for the first interaction. For an older record that
// lacks a separate peak it can be the only recorded latency. An explicit
// null must survive a second archive read without turning into that number.
export function inputLatency(raw) {
  const d = raw.diagnostics ?? {};
  const first = d.firstDraw ?? raw.firstDraw ?? {};
  const out = {}, nested = {};
  for (const [key] of inputStages) {
    const peak = Object.hasOwn(d, key) ? d[key] : Object.hasOwn(raw, key) ? raw[key] : first[key];
    if (valid(peak)) out[key] = peak;
    if (valid(first[key])) {
      nested[key] = first[key];
      if (!valid(peak)) out[key] = null;
    }
  }
  if (Object.keys(nested).length) out.firstDraw = nested;
  return out;
}

export function inputWait(e, key) {
  const peak = e[key], first = e.firstDraw?.[key];
  return Math.max(valid(peak) ? peak : -1, valid(first) ? first : -1);
}

export function inputDetail(e, key, stage) {
  const parts = [], first = e.firstDraw?.[key];
  if (valid(e[key])) parts.push('longest recorded ' + e[key] + ' ms');
  if (valid(first)) parts.push('first interaction ' + first + ' ms');
  if (parts.length) return 'Input to ' + stage + ' · ' + parts.join(' · ');
}

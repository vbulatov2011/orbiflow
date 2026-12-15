// Only the live total and the canvas share one reset point. Neither
// can be compared with a single episode's delta.
export function skipMeterReading(raw) {
  if (!raw || !['on', 'off', 'hidden', 'fullscreen', 'unavailable'].includes(raw.mode)) return null;
  const { mode, account, writes, canvas, maxWaitMs, pendingMs } = raw;
  const count = v => Number.isSafeInteger(v) && v >= 0 && v <= 1e9;
  const time = v => Number.isFinite(v) && v >= 0 && v <= 86400000;
  if (!count(account) || !count(writes) || (writes > 0 && !time(maxWaitMs))) return null;
  const result = { mode, account, writes };
  if (writes) result.maxWaitMs = maxWaitMs;
  if (mode === 'on') {
    if (count(canvas) && canvas <= account) result.canvas = canvas;
    if (time(pendingMs) && canvas !== account && (canvas == null || result.canvas != null)) result.pendingMs = pendingMs;
  }
  return result;
}

export function describeSkipMeter(m) {
  const parts = [`skip total ${m.account}`];
  if (m.mode === 'on') parts.push(`canvas ${m.canvas ?? 'unknown'}`);
  else parts.push(m.mode === 'fullscreen' ? 'bar hidden in full screen' : `bar ${m.mode}`);
  if (m.pendingMs != null) parts.push(`pending ${m.pendingMs} ms`);
  if (m.writes) parts.push(`${m.writes} counter update${m.writes === 1 ? '' : 's'}, longest wait ${m.maxWaitMs} ms`);
  return parts.join(' · ');
}

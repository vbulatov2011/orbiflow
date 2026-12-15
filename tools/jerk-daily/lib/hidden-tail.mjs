// The daily score sets these skips apart as possible tab-switch effects.
// See countedSkips() for the observed timing around a switch.
export const HIDING_TAIL_MS = 1000;

// Only the events the page listed can qualify. A row used to mean one
// run. It can now carry several charged pictures, or explicitly zero.
export function tailSkipsOf(r, reason, hidden, dur) {
  if (!(reason === 'hidden' || reason === 'pagehide' || hidden) || !(dur > 0)) return 0;
  let n = 0;
  for (const ev of Array.isArray(r.skipEvents) ? r.skipEvents : []) {
    const raw = ev?.tRelMs;
    if (raw == null || raw === '' || typeof raw === 'boolean') continue;
    const t = Number(raw);
    if (!Number.isFinite(t) || t < 0 || t > dur || dur - t > HIDING_TAIL_MS) continue;
    const count = ev.n == null ? 1 : Math.round(Number(ev.n));
    if (Number.isFinite(count) && count > 0) n += count;
  }
  return n;
}

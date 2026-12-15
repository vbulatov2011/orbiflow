// The page counts skip units before sampling event rows. A null count
// explicitly rules out reconstructing it from a partial or clamped trace.
export function readPlayBoundary(raw, duration, skips) {
  if (!raw || !Number.isSafeInteger(skips) || skips <= 0 || raw.total !== skips ||
      !Number.isFinite(duration) || duration <= 0 || !Number.isSafeInteger(raw.atMs) ||
      raw.atMs < 0 || raw.atMs > duration) return null;
  const { atMs, before, total } = raw;
  if (before !== null && (!Number.isSafeInteger(before) || before < 0 || before > total)) return null;
  return { atMs, before, total };
}

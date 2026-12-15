// These are charges against the episode's skip count. A cadence warning
// describes uneven motion and may occur without a single charged skip.
export const SKIP_BUCKETS = ['cpuJs', 'shaderCompile', 'fboAlloc', 'gpuBackpressure', 'inputCadence', 'displayExternal'];

export function emptySkipBreakdown() {
  return { cpuJs: 0, shaderCompile: 0, fboAlloc: 0, gpuBackpressure: 0, inputCadence: 0, displayExternal: 0, unknown: 0 };
}

export function finalizeSkipBreakdown({ unknown, ...known }) {
  return unknown > 0 ? { ...known, unknown } : known;
}

const count = n => Number.isSafeInteger(n) && n > 0 ? n : 0;

// Primary causes have their own vocabulary, including names from older
// pages. A missing or contradictory count never creates a GPU estimate.
export function episodeCauses(raw, skips) {
  const out = {};
  if (!skips) return out;
  let total = 0;
  if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
    for (const [key, n] of Object.entries(raw)) {
      if (!key || key in Object.prototype || !count(n)) continue;
      total += n;
      if (total > skips) return { unknown: skips };
      out[key] = n;
    }
  }
  if (total < skips) out.unknown = (out.unknown || 0) + (skips - total);
  return out;
}

// Reconcile before merging episodes. Otherwise a surplus in one window
// could cancel a gap in a different one. Excess attribution is ambiguous.
export function episodeBreakdown(raw, skips, screen) {
  const explicit = raw && typeof raw === 'object' && !Array.isArray(raw);
  if (!explicit && !skips) return null;
  const out = emptySkipBreakdown();
  let known = 0;
  // Earlier pages could charge a skip to the screen in causes alone.
  const counts = explicit ? raw : { displayExternal: screen };
  for (const key of SKIP_BUCKETS) {
    out[key] = count(counts[key]);
    known += out[key];
  }
  if (known + count(counts.unknown) > skips) {
    for (const key of SKIP_BUCKETS) out[key] = 0;
    known = 0;
  }
  out.unknown = skips - known;
  return finalizeSkipBreakdown(out);
}

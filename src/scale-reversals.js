// A resolution oscillation needs four measured, alternating changes on
// the same surface. Ignore quality hints with no change in scale.
export function createScaleReversalTracker(windowMs) {
  const times = [];
  let lastDirection = 0, lastSource = '';
  return {
    reset() { times.length = 0; },
    record(from, to, t, source) {
      if (!Number.isFinite(t) || !Number.isFinite(from) || !Number.isFinite(to) ||
          from <= 0 || to <= 0 || from === to) return null;
      const direction = Math.sign(to - from);
      if (source !== lastSource || direction === lastDirection || t < times.at(-1)) times.length = 0;
      lastSource = source;
      lastDirection = direction;
      times.push(t);
      while (times[0] < t - windowMs) times.shift();
      return times.length >= 4 ? { count: times.length, durationMs: Math.round(t - times[0]) } : null;
    },
  };
}

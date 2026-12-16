// A pair is an observation, not a unit of lost time. Two 25 ms holds on a 60 fps
// path can cost one picture between them. Keep both even if their skip events
// merge, or the second opens no new skip. Only the browser can supply the times.
const round = (x) => Math.round(x * 100) / 100;
const LATENCY_LIMIT = 64;
const fresh = () => ({
  pairs: 0, ms: 0, held: 0, lost: 0, gaps: 0, missing: 0, pending: 0, maxHeldMs: 0, samples: [],
  lastEvent: 0, intervals: 0, within1s: 0, maxInterval: 0, latencyCount: 0,
});

// Element Timing comes in batches and may arrive out of order. Read in draw
// order at flush. Only finalize older pairs just before the ring overwrites
// their first endpoint. A normal draw allocates nothing here.
export function createPresentationWindow({ tRaf, tPres, due, breakMs }) {
  const size = tRaf.length;
  const tolerance = new Uint8Array(size), early = new Uint8Array(size);
  // Finalized pairs and scratch for a non-consuming read. A reset starts
  // both at count zero, so a previous window cannot supply any values.
  const latencies = new Float64Array(LATENCY_LIMIT), scratch = new Float64Array(LATENCY_LIMIT);
  let next = 1, saved = fresh();

  function observe(w, s, delays) {
    const i = s % size, prev = (s - 1) % size;
    if (tolerance[i] && !(tPres[i] > 0)) { w.pending++; w.lastEvent = 0; return; }
    // A rest closes a hole as surely as a new timestamp. While still in
    // the ring a delayed report can fill it on the next non-consuming read.
    if (w.pending) {
      w.gaps++;
      w.missing += w.pending;
      w.pending = 0;
    }
    if (!tolerance[i] || !(tPres[prev] > 0)) { w.lastEvent = 0; return; }
    const dt = tPres[i] - tPres[prev], want = due[i];
    // Freezes have a separate alarm. Never time a pair across a hole,
    // reversed timestamps or an idle stretch.
    if (dt < 0 || dt > breakMs || !(want > 0) || (dt <= 1 && early[i])) { w.lastEvent = 0; return; }
    w.pairs++;
    w.ms += dt;
    // A pair belongs to its second draw. Count the wait for that draw
    // once, regardless of when either report reached the browser.
    const latency = tPres[i] - tRaf[i];
    if (latency > 0 && latency < 500) delays[w.latencyCount++ % LATENCY_LIMIT] = latency;
    if (dt <= 1) w.lost++;
    else if (dt - want > tolerance[i]) {
      w.held++;
      if (dt > w.maxHeldMs) w.maxHeldMs = dt;
    } else return;
    // Use the browser endpoints, not the draw stamps below. Count every
    // interval in continuous coverage, including events after the sample cap.
    if (w.lastEvent) {
      const elapsed = round(tPres[i] - w.lastEvent);
      w.intervals++;
      if (elapsed <= 1000) w.within1s++;
      if (elapsed > w.maxInterval) w.maxInterval = elapsed;
    }
    w.lastEvent = tPres[i];
    if (w.samples.length < 12) {
      w.samples.push({ at: tRaf[i], kind: dt <= 1 ? 'lost' : 'held', dtMs: round(dt), dueMs: round(want) });
    }
  }

  return {
    // Called before replacing this slot. The previous frame's timestamp is
    // still available for the last pair that would otherwise be lost.
    draw(s, eligible, beforeDue) {
      if (next <= s - size + 1) observe(saved, next++, latencies);
      tolerance[s % size] = eligible ? 1 : 0;
      early[s % size] = beforeDue ? 1 : 0;
    },
    presented(s, limit) { if (tolerance[s % size]) tolerance[s % size] = limit; },
    reset(serial) {
      next = Math.max(1, serial + 1);
      saved = fresh();
    },
    read(serial, startMs) {
      const w = { ...saved, samples: saved.samples.slice() };
      if (saved.latencyCount) scratch.set(latencies);
      for (let s = next; s <= serial; s++) observe(w, s, scratch);
      if (!w.pairs && !w.gaps && !w.pending) return null;
      w.ms = round(w.ms);
      w.maxHeldMs = round(w.maxHeldMs);
      w.samples = w.samples.map(({ at, ...sample }) => ({
        tRelMs: Math.max(0, Math.round(at - startMs)), ...sample,
      }));
      const { lastEvent, intervals, within1s, maxInterval, latencyCount, ...report } = w;
      if (intervals) report.spacing = { intervals, within1s, maxMs: maxInterval };
      if (latencyCount) {
        const samples = Math.min(LATENCY_LIMIT, latencyCount);
        const sorted = scratch.subarray(0, samples).sort();
        const medianMs = round((sorted[(samples - 1) >> 1] + sorted[samples >> 1]) / 2);
        if (medianMs > 0 && medianMs < 500) report.latency = { samples, medianMs };
      }
      return report;
    },
  };
}

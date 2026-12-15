// Use the same identity in the live ring and in the smaller report sample.
// Separate gestures and separate clipped edges can answer different notes.
export function sampleKey(e) {
  switch (e.kind) {
    case 'viewport-clip': return [e.kind, e.pane, e.edge].join('/');
    case 'pan-drift': return e.kind + '/' + e.source;
    case 'cadence-jerk-pop':
    case 'motion-cadence-jerk': return e.kind + '/' + e.mode;
    default: return e.kind;
  }
}

// Lose acknowledged entries first, then duplicates, then the oldest
// distinct observation. Keep sequence order for the logger's cursor.
export function appendSample(ring, entry, cap, acknowledged) {
  if (!cap) return;
  ring.push(entry);
  if (ring.length <= cap) return;
  let discard = 0;
  if (ring[0].seq > acknowledged) {
    const seen = new Set();
    for (let i = ring.length - 1; i >= 0; i--) {
      const key = sampleKey(ring[i]);
      if (seen.has(key)) discard = i;
      seen.add(key);
    }
  }
  ring.splice(discard, 1);
}

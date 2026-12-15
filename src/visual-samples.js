// Use the same identity in the live ring and in the smaller report sample.
// Separate gestures and separate edges can answer different notes.
export function sampleKey(e, kind = e.kind) {
  switch (kind) {
    case 'viewport-clip': return [kind, e.pane, e.source, e.edge, e.direction].join('/');
    case 'edge-color-band': return ['top', 'bottom', 'left', 'right'].includes(e.edge) ? kind + '/' + e.edge : kind;
    case 'pan-drift': return kind + '/' + e.source;
    case 'visual-stall':
    case 'cadence-jerk-pop':
    case 'motion-cadence-jerk': return kind + '/' + e.mode;
    default: return kind;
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

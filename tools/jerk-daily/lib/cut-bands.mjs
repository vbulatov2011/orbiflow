// These are visible inner joins in one settled mesh. A port represents a
// handle end. Neither the waist nor the outer edge of the ink is sampled.
export function readCutBands(raw) {
  if (!raw) return null;
  const { checked, jagged, handleEnds, jaggedEnds, maxPx } = raw;
  if (![checked, jagged, handleEnds, jaggedEnds].every(n => Number.isSafeInteger(n) && n >= 0) ||
      !checked || checked > 100000 || handleEnds > checked || jaggedEnds > handleEnds ||
      jaggedEnds > jagged || jagged - jaggedEnds > checked - handleEnds ||
      !Number.isFinite(maxPx) || maxPx < 0 || maxPx > 100000) return null;
  return { checked, jagged, handleEnds, jaggedEnds, maxPx };
}

export function describeCutBands(b) {
  return `Inner joins with jagged overlap · ${b.jagged}/${b.checked} checked` +
    (b.handleEnds ? ` · handle ends ${b.jaggedEnds}/${b.handleEnds}` : ' · no handle ends checked') +
    ` · peak ${b.maxPx} CSS px`;
}

// These are visible inner joins in one settled mesh. A port represents a
// handle end. Neither the waist nor the outer edge of the ink is sampled.
export function readCutBands(raw) {
  if (!raw) return null;
  const { checked, jagged, handleEnds, jaggedEnds, maxPx } = raw;
  if (![checked, jagged, handleEnds, jaggedEnds].every(n => Number.isSafeInteger(n) && n >= 0) ||
      !checked || checked > 100000 || handleEnds > checked || jaggedEnds > handleEnds ||
      jaggedEnds > jagged || jagged - jaggedEnds > checked - handleEnds ||
      !Number.isFinite(maxPx) || maxPx < 0 || maxPx > 100000) return null;
  // Older reports carry no selection. A new report with an unresolved
  // selection must never fall back to the last URL in the recording.
  const selection = typeof raw.selection === 'string' && /^[a-zA-Z0-9]{1,2}$/.test(raw.selection)
    ? raw.selection : null;
  return { checked, jagged, handleEnds, jaggedEnds, maxPx, ...(Object.hasOwn(raw, 'selection') && { selection }) };
}

export function matchesCutSelection(e, wanted, finalSelection) {
  const selection = e.cutBands?.selection;
  if (selection === null) return false;
  if (selection === undefined && (e.act === 'cut-select' || e.acts?.includes('cut-select'))) return false;
  return wanted == null || (selection ?? finalSelection) === wanted;
}

export function describeCutBands(b) {
  return `Inner joins with jagged overlap · ${b.jagged}/${b.checked} checked` +
    (b.handleEnds ? ` · handle ends ${b.jaggedEnds}/${b.handleEnds}` : ' · no handle ends checked') +
    (b.handleEnds === 1 ? ' · only one end sampled' : '') +
    ` · peak ${b.maxPx} CSS px` +
    (b.selection === null ? ' · selection unknown' : b.selection ? ' · sampled s=' + b.selection : '');
}

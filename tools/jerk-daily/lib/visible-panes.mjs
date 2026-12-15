// Absent means a historical build. An explicit but unrecognized reading
// must never enable a guess from the address, active tab or window width.
const PANES = new Set(['pattern', 'surface', 'both', 'mixed', 'covered', 'unknown']);
export function sanitizeVisiblePanes(value) {
  if (value === undefined) return undefined;
  return PANES.has(value) ? value : 'unknown';
}

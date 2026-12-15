// One reading per completed Time + Color switch. Ignore subpixel layout
// rounding. A missing reading cannot establish that the tabs stayed put.
export const TC_TAB_LIMIT_PX = 1;

export function readTcTabs(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const { checked, jumps, maxPx } = raw;
  if (!Number.isSafeInteger(checked) || checked < 1 || checked > 100000 ||
      !Number.isSafeInteger(jumps) || jumps < 0 || jumps > checked ||
      !Number.isFinite(maxPx) || maxPx < 0 || maxPx > 100000 ||
      (jumps > 0) !== (maxPx > TC_TAB_LIMIT_PX)) return null;
  return { checked, jumps, maxPx };
}

export function describeTcTabs(raw) {
  const b = readTcTabs(raw);
  if (!b) return '';
  return `Time + Color tabs · ${b.jumps} of ${b.checked} ${b.checked === 1 ? 'switch' : 'switches'} shifted vertically over ${TC_TAB_LIMIT_PX} CSS px · max ${b.maxPx} CSS px`;
}

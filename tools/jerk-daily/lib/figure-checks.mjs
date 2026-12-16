// A walk can be reused across many consecutive layouts. The two pairs
// therefore report different opportunities to notice a missing figure.
export function figureCounts({ copyChecks, unalignedChecks, visibleCopyChecks, layoutChecks, figureChecks }) {
  const counts = {};
  if (Number.isSafeInteger(copyChecks) && copyChecks >= 0 && copyChecks <= 1e6 &&
      Number.isSafeInteger(unalignedChecks) && unalignedChecks >= 0 && unalignedChecks <= copyChecks) {
    counts.copyChecks = copyChecks;
    counts.unalignedChecks = unalignedChecks;
    // An aligned walk with no eligible copies tested no visible figures.
    // Older records only supply attempts and alignment failures.
    if (Number.isSafeInteger(visibleCopyChecks) && visibleCopyChecks >= 0 &&
        visibleCopyChecks <= copyChecks - unalignedChecks) counts.visibleCopyChecks = visibleCopyChecks;
  }
  if (Number.isSafeInteger(layoutChecks) && layoutChecks >= 0 && layoutChecks <= 1e6 &&
      Number.isSafeInteger(figureChecks) && figureChecks >= 0 && figureChecks <= 1e9 &&
      (layoutChecks > 0 || figureChecks === 0)) {
    counts.layoutChecks = layoutChecks;
    counts.figureChecks = figureChecks;
  }
  return counts;
}

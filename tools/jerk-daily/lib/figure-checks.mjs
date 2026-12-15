// A walk can be reused across many consecutive layouts. The two pairs
// therefore report different opportunities to notice a missing figure.
export function figureCounts({ copyChecks, unalignedChecks, layoutChecks, figureChecks }) {
  const counts = {};
  if (Number.isSafeInteger(copyChecks) && copyChecks >= 0 && copyChecks <= 1e6 &&
      Number.isSafeInteger(unalignedChecks) && unalignedChecks >= 0 && unalignedChecks <= copyChecks) {
    counts.copyChecks = copyChecks;
    counts.unalignedChecks = unalignedChecks;
  }
  if (Number.isSafeInteger(layoutChecks) && layoutChecks >= 0 && layoutChecks <= 1e6 &&
      Number.isSafeInteger(figureChecks) && figureChecks >= 0 && figureChecks <= 1e9 &&
      (layoutChecks > 0 || figureChecks === 0)) {
    counts.layoutChecks = layoutChecks;
    counts.figureChecks = figureChecks;
  }
  return counts;
}

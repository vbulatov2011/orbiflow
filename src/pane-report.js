// pane-report.js — what the pane drew: the record the disc keeps of its last picture (src/disc.js, `drew`), which the
// pane's readers answer from (D.blurInfo, D.lodInfo, D.lodState, D.renderPath, D.marks, D.marksShown, D.commaStats,
// D.chainGL, D.canReprojectGL) and redrawGL draws again from. Its fields were thirteen lets of createDisc until the
// painters' lane P1, step 4 (docs/reports/refactor/design/spec-painters.md, section 2, DREW): `lastRenderPath` is
// `drew.renderPath`, and so on, and `markStats`, `pendingMarkStats`, `shownRef` and `commaStats` keep their names.
// Each is written where its let was written and read where it was read: nothing more is kept, nothing is cleared that
// was not.

/**
 * The record's fields, in order:
 *   renderPath                   the painter of the last picture, the word the telemetry keeps: '2d', '2d-blur',
 *                                'chain-gl', 'domain-gl', 'sphere-gl' or 'reproj'
 *   patScale                     the scale of the 2D pool the picture went through, 1 where it went through none
 *   usedRimOnly                  #c2 holds the rim alone and the GL the rest: the picture may be moved (D.reprojectGL)
 *   unblurredMarks               the globe's marks drawn sharp over its shutter
 *   lod, drsTier, coarseCollar   the detail the last draw was asked for
 *   domainOpts, domainInfo       the folding pass's options and answer where it drew; null where it did not
 *   markStats, pendingMarkStats  what the last picture marked, or what to count it from when asked (D.marks)
 *   shownRef                     what of the group's marks the last picture was handed (D.marksShown)
 *   commaStats                   how the last picture drew its commas (D.commaStats)
 */
export const DREW = Object.freeze(['renderPath', 'patScale', 'usedRimOnly', 'unblurredMarks', 'lod', 'drsTier', 'coarseCollar', 'domainOpts', 'domainInfo', 'markStats', 'pendingMarkStats', 'shownRef', 'commaStats']);

/** A disc's record before its first draw: the thirteen lets' first values, its two counts made anew for each disc. */
export function createDrew() {
  return {
    renderPath: '2d',
    patScale: 1.0,
    usedRimOnly: false,
    unblurredMarks: false,
    lod: 0,
    drsTier: 0,
    coarseCollar: false,
    domainOpts: null,
    domainInfo: null,
    markStats: { n: {}, big: {}, dots: 0 },
    pendingMarkStats: null,
    shownRef: null,
    commaStats: { round: 0, plain: 0, sizes: [], maxSpanFrac: 0 },
  };
}

// clocks-row.mjs — the old lines of page.js's block around the pane for the Clocks (the block "const paneDraw =
// disc.draw") that the painters' lane C (clocks-row) made into the Clocks' row of the pane's painters
// (src/clocks-view.js, clocksPainter), as git has them at BASE (25ee6ed8, the commit the lane branched from), each
// block between its marks cut by `node tools/lib/plan-proof.mjs cut src/page.js:<lines> --base 25ee6ed8` and never
// edited by hand, inside a function of the names the lines leave free. test/clocks-row.test.js sets them against the
// row. The spec (docs/reports/refactor/design/spec-painters.md, section 3, lane C) names the same block at 791c7f8,
// page.js:1991-2019: the test sets git's two texts side by side.

/** The commit the blocks are cut from. */
export const BASE = '25ee6ed8';
/** Each function's lines at BASE, as plan-proof's cutFaults takes them (name -> { from }). */
export const CUTS = Object.freeze({
  drawOld: { from: 'src/page.js:2135-2147' },
  blurInfoOld: { from: 'src/page.js:2150-2158' },
  renderPathOld: { from: 'src/page.js:2150,2159' },
});
/** The same block where the spec names it: page.js at 791c7f8 (its lines 1994-2018 of 1991-2019). */
export const AT_SPEC = Object.freeze({
  commit: '791c7f8',
  block: 'src/page.js:1991-2019',
  atBase: 'src/page.js:2132-2160',
});

/**
 * The pane's draw as page.js's block replaces it, asked once with `o`: of the pane (`disc`, the twin's stand-in, whose
 * draw is the pane's own), the Clocks (`clocksView`), the page's word on them (`clocksSync`) and its lookup of an
 * element by its id (`$`). The function answers what the replaced draw answers.
 */
export function drawOld({ disc, clocksView, clocksSync, $, o }) {
  //<<< src/page.js:2135-2147
  const paneDraw = disc.draw, under = (g) => clocksView.paintInto(g);
  disc.draw = (o) => {
    if (o && clocksView.isOn()) {
      o.underPaint = under;
      o.underMesh = clocksView.paintMesh;
    }
    const r = paneDraw.call(disc, o);
    // The sphere's canvas above the scrolls contains only the transparent
    // marks, names and rim. Expose them along with the scrolls.
    if (o?.kind === 'S' && o.underPaint && (o.marks || o.names?.some(Boolean))) o.sphereOverlay = $('c2');
    clocksSync(); clocksView.sync(o);
    return r;
  };
  //>>>
  return disc.draw(o);
}

/**
 * The pane's blurInfo as page.js's block replaces it, asked once: of the pane's own (`disc.blurInfo`, the twin's
 * stand-in) and the Clocks (`clocksView`).
 */
export function blurInfoOld({ disc, clocksView }) {
  //<<< src/page.js:2150-2158
  const info = disc.blurInfo, way = disc.renderPath;
  disc.blurInfo = () => {
    const b = info.call(disc), taps = clocksView.shuttered();
    if (!taps) return b;
    const marked = clocksView.exposedMarks();
    // (the moments stand over the exposure's whole length, so over one step there are that many fewer)
    const steps = clocksView.shutterSteps() || 1;
    return { ...b, blurActive: true, blurTaps: taps, effectiveTaps: Math.max(1, Math.floor(taps / steps)), blurPasses: clocksView.shutterPasses(), blurSteps: steps, marksInTex: marked, drewCones: marked };
  };
  //>>>
  return disc.blurInfo();
}

/**
 * The pane's renderPath as page.js's block replaces it, asked once: of the pane's own (`disc.renderPath`, the twin's
 * stand-in) and the Clocks (`clocksView`).
 */
export function renderPathOld({ disc, clocksView }) {
  //<<< src/page.js:2150
  const info = disc.blurInfo, way = disc.renderPath;
  //>>>
  //<<< src/page.js:2159
  disc.renderPath = () => (clocksView.shuttered() ? '2d-blur' : way.call(disc));
  //>>>
  return disc.renderPath();
}

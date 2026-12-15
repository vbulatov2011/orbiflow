// pane-walk.mjs — the old lines of src/disc.js that chose the pane's painters, as git has them at BASE (8ac5eda9, the
// commit the painters' lane P2 branched from: docs/reports/refactor/design/spec-painters.md, section 3, P2; the spec's
// 791c7f8 is older than db247b7f and 093ae8bf, which changed these lines), each block between its marks cut by
// `node tools/lib/plan-proof.mjs cut src/disc.js:<lines> --base 8ac5eda9` and never edited by hand, inside a function of
// the names the lines leave free. Between two blocks of one function stands only what stood for the old lines' bodies:
// what the old code then did, written down (a row tried, a world drawn). test/plan-pane.test.js sets each against
// src/plan-pane.js.

/** The commit the blocks are cut from. */
export const BASE = '8ac5eda9';
/** Each function's lines at BASE, as plan-proof's cutFaults takes them (name -> { from }). */
export const CUTS = Object.freeze({
  worldOld: { from: 'src/disc.js:565,568,604-605' },
  sphereTriesOld: { from: 'src/disc.js:639,680' },
  sphereKeepsOld: { from: 'src/disc.js:659-664,673' },
});

/**
 * Which world D.draw drew a frame in: its dispatch, with D.draw's own names as they were (the options `o`, the disc `D`
 * for its flat chart, the frame's record `f`) and the four worlds handed in (the twin hands ones that answer their
 * name).
 */
export function worldOld({ o, D, f, drawBad, drawSphere, drawProjected, drawPlane }) {
  //<<< src/disc.js:565
    if (o.kind === 'B') return drawBad(o, f);
  //>>>
  //<<< src/disc.js:568
    if (o.kind === 'S') return drawSphere(o, f);
  //>>>
  //<<< src/disc.js:604-605
    if (o.kind === 'E' && D.euclidChart !== 'plane') return drawProjected(o, f);
    return drawPlane(o, f);
  //>>>
}

/** The sphere's rows in turn: chain-gl's sphere where the old condition held, then the 2D painting (drawSphere). */
export function sphereTriesOld({ isFluid, o, chainGL }) {
  const tries = [];
  //<<< src/disc.js:639
    if (!isFluid && o.sphereCanonScene && chainGL && chainGL.isReady() && typeof chainGL.renderSphere === 'function') {
  //>>>
      tries.push('sphere-gl');
  //<<< src/disc.js:680
    }
  //>>>
  return { tries, last: 'sphere-2d' };
}

/**
 * What #c2 kept over the sphere chain-gl drew: its rim alone where the old condition held, else the overlay; and what
 * the lines before it made of chain-gl's answer, which the row still makes (skipMarksDraw, hasNamesS, the record's
 * unblurredMarks).
 */
export function sphereKeepsOld({ o, marksOff, chainGL, drew }) {
  let keeps = 'full';
  //<<< src/disc.js:659-664
        const hasNamesS = !!(o.names && o.names.some(Boolean));
        const sphereInfo = chainGL.blurInfo ? chainGL.blurInfo() : null;
        const sphereBlurActive = !!(sphereInfo && sphereInfo.blurActive && sphereInfo.marksInTex !== false);
        const skipMarksDraw = marksOff || sphereBlurActive;
        drew.unblurredMarks = !!(!skipMarksDraw && sphereInfo && sphereInfo.blurActive);
        if (skipMarksDraw && !hasNamesS) {
  //>>>
          keeps = 'rim';
  //<<< src/disc.js:673
        }
  //>>>
  return { keeps, hasNamesS, skipMarksDraw };
}

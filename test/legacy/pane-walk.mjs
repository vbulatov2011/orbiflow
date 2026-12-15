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
  flatFoldingOld: { from: 'src/disc.js:798-800,848-849' },
  flatRingOld: { from: 'src/disc.js:738,740-741,750,771,778-779' },
  flatKeepsOld: { from: 'src/disc.js:830,840' },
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

/**
 * Whether the projected world's GL try asked the folding pass (tryProjectedGL): its condition, the pass made (here by
 * `makePass`, which answers the pass the cell has, or null) and its members looked at.
 */
export function flatFoldingOld({ isFluid, over, hasAnyWeaveE, hasAnyCollarE, o, canUseChainGL, makePass }) {
  let domainGLPass = null, tried = false;
  const ensureDomainGLPass = () => { domainGLPass = makePass(); };
  //<<< src/disc.js:798-800
    if (!isFluid && !over && !hasAnyWeaveE && (!hasAnyCollarE || canUseChainGL(o.collar)) && o.useDomainGL !== false) {
      ensureDomainGLPass();
      if (domainGLPass && domainGLPass.canRender && domainGLPass.render) {
  //>>>
        tried = true;
  //<<< src/disc.js:848-849
      }
    }
  //>>>
  return tried;
}

/**
 * The ring's rows in turn where the folding pass did not draw (drawProjected): the print's own mesh where its condition
 * held, then the picture made on the pool (the 2D shutter, tried wherever the ring turned enough), and what stood last
 * when neither took it: the pool's picture where a print was under the pane, else the surface on #c2. Each try is
 * written down where it stood, as if it could not draw.
 */
export function flatRingOld({ D, isFluid, underPaint, over, o, chainGL, marksOff, f, ringOuterPx, Ge, viewE }) {
  const tries = [];
  let last = 'flat-2d';
  //<<< src/disc.js:738
      const ringCanBlur = !!(D.euclidChart === 'ring' && (!isFluid || underPaint) && !over && o.motion && o.motion.open > 0 && chainGL && chainGL.isReady());
  //>>>
  //<<< src/disc.js:740-741
      const ringTravel = ringCanBlur ? Math.abs(2 * o.motion.X.k) * o.motion.open * ringOuterPx(Ge, viewE?.[5]) : 0;
      if (ringTravel >= 1.5) {
  //>>>
  //<<< src/disc.js:750
        if (underPaint && o.underMesh && marksOff && !f.chosen && !o.preview && !o.names?.some(Boolean) &&
  //>>>
            tries.push('mesh')) {
          // (the mesh tried; where it drew, the world ended here)
        }
        tries.push('2d-blur');
  //<<< src/disc.js:771
        if (underPaint) {
  //>>>
          last = 'pool';
  //<<< src/disc.js:778-779
        }
      }
  //>>>
  return { tries, last, ringTravel };
}

/** What #c2 kept over the flat chart the folding pass drew: its rim alone where the old condition held, else the overlay. */
export function flatKeepsOld({ glCones, glLines, glSegs, hasNames, hasPreview, hasRing, hasSelOverlay, marksOff, chosen }) {
  let keeps = 'full';
  //<<< src/disc.js:830
            if (glCones && glLines && glSegs && !hasNames && !hasPreview && !hasRing && !hasSelOverlay && !(marksOff && chosen)) {
  //>>>
              keeps = 'rim';
  //<<< src/disc.js:840
            }
  //>>>
  return keeps;
}

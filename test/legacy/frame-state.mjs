// The old lines of src/frame-state.js (docs/reports/refactor/design/spec-state.md, lane G), cut from git at the
// module's BASE by `node tools/lib/plan-proof.mjs cut src/page-loop.js:<lines> --base <BASE>` and kept between their
// marks byte for byte: test/frame-state.test.js sets each block against git. Around the marks only what makes the lines
// a function: the names they leave free, as one parameter, and the return of what they worked out. Nothing here is
// called by the page.

/** The loop's fstate, as createPageLoop wrote it. */
export function fields() {
  //<<< src/page-loop.js:323-346
  const fstate = {
    hadSlide: false,
    hadPhase: false,
    fluidRunning: false,
    fluidShutNow: false,
    generatorDraw: null,
    animating: false,
    preScene: null,
    moved0: 0,
    didMove: false,
    zoomChanged: false,
    zoomLogDelta: 0,
    motion: null,
    keepMoving: false,
    restSnap: false,
    drewNonFluid2: false,
    drewPattern2: false,
    drewSurface3: false,
    notifiedSurface3: false,
    consumedInputSeq: 0,
    hasConsumedInputSeq: false,
    fastCollar: false,
    inLodStill: false,
  };
  //>>>
  return fstate;
}

/** input.step, after the step: does the picture keep moving, and is the frame a rest. */
export function afterStep({ fstate, phases, gliding, swiping, playing, disc, performance, getMovedAt, didMove, lastFrameBlurred, lastFrameReproj, lodGov }) {
  //<<< src/page-loop.js:1454-1456
    fstate.keepMoving = phases.length > 0 || gliding || swiping || playing;
    const heldGrace = disc.holding() && (performance.now() - getMovedAt() < 48);
    fstate.restSnap = !didMove && !fstate.zoomChanged && !heldGrace && (lastFrameBlurred || lastFrameReproj || lodGov.justRestored);
  //>>>
  return { heldGrace };
}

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

/** beforeFrame, as the frame begins: is there work for this frame, and of what kind. */
export function gate({ t, lastFrameBlurred, lastFrameReproj, lodGov, fluid, getPhases, getGlide, playCtrl, disc, getPendingSlide, fluidy, getDirty2, getDirty3, shown2, shown3, stage }) {
  //<<< src/page-loop.js:1229-1240
      const fluidRunning = fluid.isRunning();
      const patAnim = getPhases().length > 0 || !!getGlide() || !!playCtrl.getPlay() || disc.moving() || disc.holding() || !!getPendingSlide() || fluidRunning;
      const fluidDirty = fluidy() && fluid.getNeedsRender();
      const dirty2 = getDirty2(), dirty3 = getDirty3();
      const patDirty = ((dirty2 || fluidDirty || lodGov.justRestored) && shown2()) || (dirty3 && shown3());
      const needRestSnap = !patAnim && (lastFrameBlurred || lastFrameReproj);
      // (under Unfold's opaque sheet the stage still has its turns: its eye is the sheet's. It draws nothing there: gl3.js, S.veil)
      const st3 = shown3() ? stage.loopState(t) : null;
      const surfActive = !!(st3 && st3.wantTick && (st3.dirty || st3.animating || st3.smeared));
      const surfWant = !!(st3 && st3.wantTick);
      const isAutonomous = !getPendingSlide() && (!!getGlide() || !!playCtrl.getPlay() || disc.isAutonomous() || (surfActive && st3.autonomous)) && !disc.hasHand();
      const hasRealWork = patAnim || patDirty || needRestSnap || surfActive;
  //>>>
  return { fluidRunning, patAnim, fluidDirty, patDirty, needRestSnap, st3, surfActive, surfWant, isAutonomous, hasRealWork };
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

/** afterFrame, as the frame is done: is the fluid still running, and was the frame drawn for motion. */
export function drawn({ fluid, fstate, animatedScrollFallback, shown2, lodGov }) {
  //<<< src/page-loop.js:1292-1293
      const fluidActiveNow = fluid.isRunning();
      const activeDraw = fstate.didMove || fstate.zoomChanged || animatedScrollFallback || (shown2() && (fstate.hadSlide || fstate.hadPhase)) || (shown2() && (fstate.restSnap || lodGov.justRestored)) || fstate.fluidRunning;
  //>>>
  return { fluidActiveNow, activeDraw };
}

/** afterFrame, last: does the loop ask for another frame (the answer in the frame's end info, `_endInfo`). */
export function keep({ shown3, stage, t, _endInfo, fstate, blurNow, lastFrameReproj, fluidActiveNow, fidRes }) {
  //<<< src/page-loop.js:1335-1336
      const surfKeep = shown3() && stage.loopState(t).wantTick;
      _endInfo.keepGoing = fstate.keepMoving || blurNow || lastFrameReproj || fstate.fluidShutNow || fluidActiveNow || (fidRes.lastActiveAt > 0 && fidRes.idleTicks < 2 && t - fidRes.lastActiveAt < 45) || surfKeep;
  //>>>
  return { surfKeep };
}

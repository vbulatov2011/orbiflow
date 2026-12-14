// plan-fluid-loop.mjs — the old lines of lane F's levers (src/plan-fluid-loop.js), as they stand in src/fluid-loop.js
// at df5c945.
//
// Each block between `//<<<` and `//>>>` was cut from git by `node tools/lib/plan-proof.mjs cut <file>:<lines>` and is
// never edited: the test sets it against git's lines byte for byte. Around a block stands only what makes it a function
// of the names its lines left free: one parameter, destructured (test/plan-fluid-loop.test.js's `free` fills it from a
// cell, the loop's own calls answered as the loop's readers answer them); where a line hands its value to an effect, a
// stand-in for the effect that keeps what it was handed; and the return. Nothing here runs when the file is loaded.

/** The engine's numbers when the page's viscosity or multiscale changes (applyEngineTuning). */
export function engineRetuning({ deps, jetEngineFor, fluidDomain, fluidTuning }) {
  let tuned;
  const fluidGL = { setTuning: (t) => { tuned = t; } };
  //<<< src/fluid-loop.js:392
    fluidGL.setTuning(deps.getPrintKind() === 'jets' ? jetEngineFor(fluidDomain) : fluidTuning());
  //>>>
  return tuned;
}

/** The engine's numbers on a new piece (commitDomain). */
export function engineTuning({ printKind, jetEngineFor, next, fluidTuning }) {
  let tuned;
  const fluidGL = { setTuning: (t) => { tuned = t; } };
  //<<< src/fluid-loop.js:495
      fluidGL.setTuning(printKind === 'jets' ? jetEngineFor(next) : fluidTuning());
  //>>>
  return tuned;
}

/** The engine lays its own first ink on a new piece (commitDomain): a field of the options it hands setDomain. */
export function pieceBurst({ printKind }) {
  const domainOpts = {
  //<<< src/fluid-loop.js:499
        burst: printKind === 'fluid',
  //>>>
  };
  return domainOpts.burst;
}

/** Under a slider, the Jets' sources get a slack slice of their own (runSliderSlackSlice): a field of the staged rebuild. */
export function jetsSlice({ printKind }) {
  const staged = {
  //<<< src/fluid-loop.js:599
          needsJets: printKind === 'jets',
  //>>>
  };
  return staged.needsJets;
}

/** The specks afloat in the Jets (feedSpecks). */
export function specksOn({ isJetsOn, JET_TUNE, deps }) {
  //<<< src/fluid-loop.js:740
    const on = isJetsOn() && JET_TUNE.specks > 0 && !(deps.getTier && deps.getTier() >= 2);
  //>>>
  return on;
}

/** No sparks from the jets at the lowest level (feedJets): the line stores its answer in the Jets' tuning. */
export function sparkOff({ deps }) {
  const JET_TUNE = {};
  //<<< src/fluid-loop.js:830
      JET_TUNE.sparkOff = deps.getTier && deps.getTier() >= 2 ? 1 : 0;   // (none at the lowest level of quality: there every pass counts)
  //>>>
  return JET_TUNE.sparkOff;
}

/** The most taps of the shutter: the loop's own governor of them (fluidShutter), a rule with memory. */
export function shutterMostNext({ was, p, SHUT_MOST: lastMost, fluidShutLog: lastLog }) {
  // (the memory as the cell holds it, copied: the old lines write to it)
  const SHUT_MOST = { ...lastMost }, fluidShutLog = { ...lastLog };
  //<<< src/fluid-loop.js:895-910
    if (was && was.shut && p && !p.fresh && p.div > 0) {
      if (p.gap > p.div) {
        SHUT_MOST.fine = 0;
        if (++SHUT_MOST.late >= 2) {
          SHUT_MOST.late = 0;
          if (fluidShutLog.most > SHUT_MOST.least) {
            fluidShutLog.most = Math.max(SHUT_MOST.least, fluidShutLog.most - 2);
            SHUT_MOST.wait = Math.min(14400, 2 * SHUT_MOST.wait);
          }
        }
      } else if (++SHUT_MOST.fine >= SHUT_MOST.wait) {
        SHUT_MOST.fine = 0;
        SHUT_MOST.late = 0;
        if (fluidShutLog.most < SHUT_MOST.top) fluidShutLog.most++;
      }
    }
  //>>>
  return { top: SHUT_MOST.top, least: SHUT_MOST.least, late: SHUT_MOST.late, fine: SHUT_MOST.fine, wait: SHUT_MOST.wait, most: fluidShutLog.most };
}

/** Whether the frame moved too little to blur (fluidShutter): the line opens the block the loop runs then. */
export function belowBlur({ px, fastShut }) {
  //<<< src/fluid-loop.js:976
    if (!(px >= (fastShut ? 1.0 : 0.75))) {
  //>>>
      return true;
    }
  return false;
}

/** How many taps this frame's blur has (fluidShutter). */
export function shutterTaps({ knobCap, fluidShutLog, isPhoneGl, isTabletGl, fastShut, px }) {
  //<<< src/fluid-loop.js:992-996
    const cap = Number.isFinite(knobCap) ? Math.min(fluidShutLog.most, knobCap) : fluidShutLog.most;
    const fastCap = isPhoneGl ? Math.min(cap, 6) : (isTabletGl ? Math.min(cap, 8) : cap);
    const taps = fastShut
      ? Math.max(2, Math.min(fastCap, Math.ceil(px / 2.2)))
      : Math.max(2, Math.min(cap, Math.max(3, Math.ceil(px / 3))));
  //>>>
  return taps;
}

/** How fast the picture moves this frame, and the target of the motion envelope (stepAndRender). */
export function motionTarget({ lastFramePx, stepSec, prevZoom, curZoom, movingTouch }) {
  //<<< src/fluid-loop.js:1103-1108
    const px60 = lastFramePx / Math.max(0.5, stepSec * 60);
    const zoomRate = prevZoom !== null ? Math.abs(Math.log(curZoom / Math.max(1e-6, prevZoom))) / Math.max(1e-3, stepSec) : 0;
    const velAlpha = Math.max(0, Math.min(1, (px60 - 1.5) / 8.5));
    const zoomAlpha = Math.max(0, Math.min(1, (zoomRate - 0.35) / 1.8));
    const touchFloor = movingTouch && px60 >= 2.5 ? Math.min(0.45, 0.20 + (px60 - 2.5) * 0.04) : 0;
    const targetAlpha = Math.max(velAlpha, zoomAlpha, touchFloor);
  //>>>
  return { px60, targetAlpha };
}

/** The motion envelope and motionAlpha (stepAndRender), a rule with memory; its constant stood at the loop's head. */
export function motionAlphaNext({ targetAlpha, stepSec, flag, motionEnv, motionPeak, motionRestMs }) {
  //<<< src/fluid-loop.js:265
  const MOTION_SETTLE_MS = 220;
  //>>>
  //<<< src/fluid-loop.js:1109-1123
    const dtMs = Math.max(0, Math.min(100, stepSec * 1000));
    if (targetAlpha >= motionEnv) {
      motionEnv = targetAlpha;
      motionPeak = targetAlpha;
      motionRestMs = 0;
    } else if (motionPeak > 1e-4) {
      motionRestMs = Math.min(MOTION_SETTLE_MS, motionRestMs + dtMs);
      const u = Math.max(0, 1 - motionRestMs / MOTION_SETTLE_MS);
      const c2 = u * u * u * (u * (u * 6 - 15) + 10);
      motionEnv = Math.max(targetAlpha, motionPeak * c2);
      if (motionEnv < 1e-4) { motionEnv = 0; motionPeak = 0; }
    } else {
      motionEnv = 0;
    }
    const motionAlpha = flag('fluid.motionSurrogate') === false ? 0 : motionEnv;
  //>>>
  return { motionEnv, motionPeak, motionRestMs, motionAlpha };
}

/** Four starter splats when a print comes up (enterFluidMode): whether the line lays them. */
export function enterBurst({ dom, kind }) {
  let burst = false;
  const seedFluidBurst = () => { burst = true; };
  //<<< src/fluid-loop.js:1232
    if (dom && kind === 'fluid') seedFluidBurst(4);
  //>>>
  return burst;
}

/** No sparks from the pencil at the lowest level (attachBrushSparks): whether the line returns before they are added. */
export function brushSparksOff({ deps }) {
  const attach = () => {
  //<<< src/fluid-loop.js:1265
    if (deps.getTier && deps.getTier() >= 2) return;
  //>>>
    return 'sparks';
  };
  return attach() !== 'sparks';
}

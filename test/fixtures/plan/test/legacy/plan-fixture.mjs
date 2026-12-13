// plan-fixture.mjs — the old lines of the fixture's three levers, as they stand in src/fluid-gl.js at df5c945.
//
// This is what a lane keeps in test/legacy/plan-<lane>.mjs. Each block between `//<<<` and `//>>>` was cut from git by
// `node tools/lib/plan-proof.mjs cut <file>:<lines>` and is never edited: the test sets it against git's lines byte
// for byte. Around a block stands only what makes it a function of the names its lines left free: one parameter,
// destructured; a `let` for a name the lines assign; the return.

/** The bloom's mip levels (render): a table by class, the frame's. */
export function bloomLevels({ tierR, gpuClassNow, wPx, hPx, powerVrDR, isPhone, tabletHeavyR, deskHeavyR }) {
  //<<< src/fluid-gl.js:1975-1981
        let bloomLevels = ((tierR >= 2 && gpuClassNow === 'mobile_low') || wPx * hPx > (gpuClassNow === 'desktop_high' ? 12.0e6 : 6.0e6))
          ? 0
          : (powerVrDR
            ? 1
            : ((isPhone || gpuClassNow === 'mobile_low' || gpuClassNow === 'mobile_mid' || gpuClassNow === 'desktop_igpu' || tabletHeavyR || deskHeavyR)
              ? 2
              : (gpuClassNow === 'desktop_high' && !deskHeavyR ? 3 : 2)));
  //>>>
  return bloomLevels;
}

/**
 * The display filter the grids are sized for: it reads the engine's class and the class of its GL context. The old
 * lines call `flag` and `readKnob`: here each is a function the cell fills (the test's `free`).
 */
export function gridDisplayFilter({ flag, readKnob, stepRate, gpuClass, glGpuClass }) {
  //<<< src/fluid-gl.js:846-849
  const adaptiveGridDisplayFilter = (stepRate) =>
    (flag('perf.governor') === true && stepRate !== 2 && gpuClass !== 'mobile_low' && glGpuClass !== 'mobile_low')
      ? 'catmull'
      : readKnob('fluid.displayFilter');
  //>>>
  return adaptiveGridDisplayFilter(stepRate);
}

/** The least size a moving picture may have: a rule with memory. `leastShutScale` comes in as the last answer. */
export function movingLeastNext({ currentDomain, shut, wideTabletUhpShut, activeMovingTouch, isPhone, mAlphaR, tierR, gpuClassNow, wPx, hPx, leastShutScale }) {
  //<<< src/fluid-gl.js:1990-2001
        const hyp = currentDomain.kind === 'H';
        let least = 1.0;
        if (!shut || !hyp) leastShutScale = 1.0;
        else {
          if (wideTabletUhpShut) least = 0.68;
          else if (activeMovingTouch) {
            if (isPhone) least = mAlphaR <= 0.15 ? 1.0 : Math.max(0.67, 1.0 - 0.33 * Math.min(1, (mAlphaR - 0.15) / 0.55));
            else if (tierR >= 1 && gpuClassNow !== 'tablet_high') least = 0.75;
          } else if (wPx * hPx > 1.35e6 && mAlphaR > 0.20) least = Math.max(0.78, 1.0 - 0.22 * Math.min(1, (mAlphaR - 0.20) / 0.35));
          const back = least - leastShutScale;
          leastShutScale = back <= 0.02 ? least : leastShutScale + 0.35 * back;
        }
  //>>>
  return leastShutScale;
}

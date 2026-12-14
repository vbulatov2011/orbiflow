// plan-fixture.js — a plan module for the tools' own tests: three levers cut from real lines of src/fluid-gl.js, as a
// lane writes them. The engine does NOT call it: step 0 of the levers' wave moved no decision. It is here so that the
// whole chain a lane goes through is run end to end once: the cut from git, the grid, the watch, the spoilings
// (tools/plan-mutate.mjs) and the listing (tools/plan-space.mjs --dir test/fixtures/plan/src).
//
// The three are the three kinds a lane meets: a table by class (bloomLevels), a rule that reads a second view
// (gridDisplayFilter: the engine's class and the class of its GL context), and a rule with memory (movingLeastNext).
// The steps, with the commands: the head of tools/lib/plan-proof.mjs.
//
// Which view each would be handed (the head's step 3, `dev`). bloomLevels and movingLeastNext stand in src/fluid-gl.js's
// render, before that render fills its frame record: their `dev` is 'devNow', the frame's view, and an engine that
// called them would hand them the view made once beside `gpuClassNow`, `withClass(devView, args.gpuClass)`. Never
// `renderFrame.devNow`: where these lines stand it is still the last render's view (undefined before the first), and
// a bloom decided by it is the last frame's class's. gridDisplayFilter stands where the grids are made: `dev` is
// devView, and its s.devGl is ctx.devGl.

import { GPU_CLASSES } from './device-profile.js';

export const BASE = 'df5c945';

/** The bloom's mip levels in a frame: none over a large picture, fewer on a weak card and under a heavy scene. */
export function bloomLevels(dev, s) {
  const { isPhone } = dev, gpuClassNow = dev.gpuClass;
  const { tierR, wPx, hPx, powerVrDR, tabletHeavyR, deskHeavyR } = s;
        // (the light about a jet is a part of its look: 6 Mpx left the laptop's whole window, 7.4 since his notes of
        // Fri 11 Dec 2026, 16:38 and 18:24, without it, and with the scissors on it came back)
        let bloomLevels = ((tierR >= 2 && gpuClassNow === 'mobile_low') || wPx * hPx > (gpuClassNow === 'desktop_high' ? 12.0e6 : 6.0e6))
          ? 0
          : (powerVrDR
            ? 1
            : ((isPhone || gpuClassNow === 'mobile_low' || gpuClassNow === 'mobile_mid' || gpuClassNow === 'desktop_igpu' || tabletHeavyR || deskHeavyR)
              ? 2
              : (gpuClassNow === 'desktop_high' && !deskHeavyR ? 3 : 2)));
  return bloomLevels;
}

/**
 * The display filter the grids are sized for. The old lines asked `flag('perf.governor')` and
 * `readKnob('fluid.displayFilter')`: a plan asks neither, so each is a name of `s` here, and the knob, which the old
 * lines read in one arm only, is read at every call.
 */
export function gridDisplayFilter(dev, s) {
  const gpuClass = dev.gpuClass, glGpuClass = s.devGl.gpuClass;
  const { perfGovernor, stepRate, displayFilterKnob } = s;
  return (perfGovernor === true && stepRate !== 2 && gpuClass !== 'mobile_low' && glGpuClass !== 'mobile_low')
      ? 'catmull'
      : displayFilterKnob;
}

/**
 * The least size a moving picture of the hyperbolic plane may have: the last answer is s.leastShutScale, and the
 * engine stores the new one.
 */
export function movingLeastNext(dev, s) {
  const { isPhone } = dev, gpuClassNow = dev.gpuClass;
  const { currentDomain, shut, wideTabletUhpShut, activeMovingTouch, mAlphaR, tierR, wPx, hPx } = s;
  let { leastShutScale } = s;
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
  return leastShutScale;
}

/** How many classes there are: no lever, and named by none. It is here to be listed as a value. */
export const CLASS_COUNT = GPU_CLASSES.length;

export const LEVERS = Object.freeze({
  bloomLevels: {
    from: 'src/fluid-gl.js:1975-1981',
    dev: 'devNow',
    when: 'frame',
    reads: ['tierR', 'wPx', 'hPx', 'powerVrDR', 'tabletHeavyR', 'deskHeavyR'],
    edges: {
      tierR: [0, 1, 2, 3],
      wPx: [5900, 6000, 6100, 11900, 12000, 12100],
      hPx: [1000],
      powerVrDR: [false, true],
      tabletHeavyR: [false, true],
      deskHeavyR: [false, true],
    },
    odd: 'the arm that gives 2 names three classes that the arm after it gives 2 as well: only the phone flag and the two heavy scenes decide there. And in the last arm `!deskHeavyR` always holds: the arm before it has taken every frame whose deskHeavyR is true',
  },
  gridDisplayFilter: {
    from: 'src/fluid-gl.js:846-849',
    dev: 'dev',
    when: 'view',
    reads: ['perfGovernor', 'stepRate', 'displayFilterKnob', 'devGl', 'devGl.gpuClass'],
    edges: { perfGovernor: [true, false, 1, undefined], stepRate: [1, 2, 3], displayFilterKnob: ['catmull', 'bilinear', undefined] },
    odd: '',
  },
  movingLeastNext: {
    from: 'src/fluid-gl.js:1990-2001',
    dev: 'devNow',
    when: 'frame',
    reads: ['currentDomain', 'currentDomain.kind', 'shut', 'wideTabletUhpShut', 'activeMovingTouch', 'mAlphaR', 'tierR', 'wPx', 'hPx', 'leastShutScale'],
    edges: {
      currentDomain: [{ kind: 'H' }, { kind: 'E' }, { kind: 'S' }],
      shut: [true, false],
      wideTabletUhpShut: [false, true],
      activeMovingTouch: [false, true],
      mAlphaR: [0, 0.14, 0.145, 0.15, 0.16, 0.19, 0.195, 0.20, 0.21, 0.42, 0.54, 0.55, 0.56, 0.69, 0.70, 0.71, 1],
      tierR: [0, 1, 2, 3],
      wPx: [1340, 1350, 1360],
      hPx: [1000],
      leastShutScale: [1.0, 0.985, 0.975, 0.9, 0.75, 0.68, 0.5],
    },
    odd: '',
  },
});

// The proof of src/plan-fluid.js, lane A of the levers' wave: every lever against its old lines
// (./legacy/plan-fluid.mjs), which are git's at df5c945 in src/fluid-gl.js, src/fluid-quality.js and
// src/fluid-gl-programs.js. The steps: the head of tools/lib/plan-proof.mjs.
import test from 'node:test';
import * as plan from '../src/plan-fluid.js';
import * as legacy from './legacy/plan-fluid.mjs';
import { proveLevers, freeOf } from '../tools/lib/plan-proof.mjs';

// The spoilings of the plan that change nothing (node tools/plan-mutate.mjs src/plan-fluid.js), each by its id, with
// the reason a reader can check.
export const CHANGES_NOTHING = {
  // isWideEuclidPlane: where a cell has no two sides, eMax is the fallback, which only 2.5 is set against.
  'isWideEuclidPlane: 0 -> 1 #3': 'a cell without e1 and e2 has eMax 0, or 1 when spoiled: both under 2.5, so the picture\'s size alone decides either way',
  'isWideEuclidPlane: 0 -> (-1) #3': 'a cell without e1 and e2 has eMax 0, or -1 when spoiled: both under 2.5, so the picture\'s size alone decides either way',
  // wantAdaptiveSimRes (moved whole; its lever is simGrid)
  'wantAdaptiveSimRes: \'disc\' -> \'disc~\' #1': 'the default chart is named by no comparison of the function: \'disc\' and \'disc~\' are both none of proj, ring, logpolar, riemann and klein, and are taken alike',
  'wantAdaptiveSimRes: || -> ?? #1': '`!domain` is a boolean, so ?? keeps its value and a sphere is not returned on that line: it then meets no other arm (each asks for E or H) and the last line gives it its base, the same (the lever\'s odd)',
  'wantAdaptiveSimRes: \'S\' -> \'S~\' #1': 'a sphere that is not returned on that line meets no other arm (each asks for E or H) and the last line gives it its base, the same (the lever\'s odd)',
  'wantAdaptiveSimRes: 0.96 -> 0.95 #1': 'the fallback half-width is only set against 0.36 and 0.88: 0.95, 0.96 and 0.97 are over both',
  'wantAdaptiveSimRes: 0.96 -> 0.97 #1': 'the fallback half-width is only set against 0.36 and 0.88: 0.95, 0.96 and 0.97 are over both',
  'wantAdaptiveSimRes: 0.96 -> 0.95 #2': 'the fallback half-height is only set against 0.36 and 0.88: 0.95, 0.96 and 0.97 are over both',
  'wantAdaptiveSimRes: 0.96 -> 0.97 #2': 'the fallback half-height is only set against 0.36 and 0.88: 0.95, 0.96 and 0.97 are over both',
  // wantAdaptiveDyeRes (moved whole; its lever is dyeGrid)
  'wantAdaptiveDyeRes: 1 -> 0 #1': 'the default zoom is only set against 1.55 and 1.75: 0 and 1 are under both',
  'wantAdaptiveDyeRes: 0.96 -> 0.95 #1': 'the fallback half-width is only set against 0.36 and WIDE_PIECE (0.85): 0.95, 0.96 and 0.97 are over both',
  'wantAdaptiveDyeRes: 0.96 -> 0.97 #1': 'the fallback half-width is only set against 0.36 and WIDE_PIECE (0.85): 0.95, 0.96 and 0.97 are over both',
  'wantAdaptiveDyeRes: 0.96 -> 0.95 #2': 'the fallback half-height is only set against 0.36 and WIDE_PIECE (0.85): 0.95, 0.96 and 0.97 are over both',
  'wantAdaptiveDyeRes: 0.96 -> 0.97 #2': 'the fallback half-height is only set against 0.36 and WIDE_PIECE (0.85): 0.95, 0.96 and 0.97 are over both',
  // hypZoomChild: the size keeps the card's limit under 2560 and is 2560 otherwise; the two meet at 2560.
  'hypZoomChild: < -> <= #1': 'it differs only at a limit of 2560, where the arm that keeps the limit gives 2560 and the other gives 2560 too',
  'hypZoomChild: 2560 -> 2561 #1': 'it differs only at a limit of 2560, where the arm that keeps the limit gives 2560 and the other gives 2560 too',
  // keepSharp: of the filter only 'bilinear' is asked.
  'keepSharp: \'catmull\' -> \'catmull~\' #1': 'the filter is only asked whether it is \'bilinear\': \'catmull\' and \'catmull~\' both give 0 (the lever\'s odd)',
  // resolveMaxRenderArea (moved whole; its lever is maxRenderArea)
  'resolveMaxRenderArea: \'\' -> \'~\' #1': 'the renderer that stands in for one that is no string is only tested against the D-Series\' name: \'\' and \'~\' both fail it',
  // dyeResUnderChild
  'dyeResUnderChild: < -> <= #1': 'it differs only where the wanted grid is the one there is, and then both arms give that grid',
  // shutterTapCap
  'shutterTapCap: 8 -> 9 #1': 'rawTapCap is at most 8: the engine\'s line before this one clamps the knob to 8, so a cap of 9 is never the smaller (the lever\'s odd)',
  // bloomLevels (as the fixture of the tools has it): the arm that gives 2 names three classes, and the arm after it
  // gives every class but desktop_high 2 as well. So no one of those names decides anything (the lever's odd).
  'bloomLevels: \'mobile_low\' -> \'mobile_low~\' #2': 'a class that is not named in this arm reaches the last arm, which gives 2 to every class but desktop_high',
  'bloomLevels: \'mobile_mid\' -> \'mobile_mid~\' #1': 'a class that is not named in this arm reaches the last arm, which gives 2 to every class but desktop_high',
  'bloomLevels: \'desktop_igpu\' -> \'desktop_igpu~\' #1': 'a class that is not named in this arm reaches the last arm, which gives 2 to every class but desktop_high',
  'bloomLevels: || -> && #3': 'it joins two class names, which then name no class: both reach the last arm, which gives them 2 as well',
  'bloomLevels: || -> && #4': 'it joins two class names, which then name no class: both reach the last arm, which gives them 2 as well',
  // movingLeastNext (as the fixture of the tools has it): two ramps that begin at 1.0 where their comparison turns,
  // and end where their floor begins.
  'movingLeastNext: <= -> < #1': 'at 0.15 itself the ramp of the other arm gives 1.0 too: it begins there',
  'movingLeastNext: 1 -> 2 #1': 'past 0.70, where the ramp would go on down, the floor 0.67 is the larger either way',
  'movingLeastNext: > -> >= #2': 'at 0.20 itself the ramp gives 1.0, which is what `least` is without it',
  'movingLeastNext: 0.78 -> 0.77 #1': 'the ramp ends at 1.0 - 0.22, which is 0.78: a floor under it is never the larger',
  'movingLeastNext: 1 -> 2 #3': 'past 0.55, where the ramp would go on down, the floor 0.78 is the larger either way',
  'movingLeastNext: <= -> < #2': 'the two differ where back is 0.02 to the last bit, and no two sizes between 0.5 and 1 are that far apart: their difference is a multiple of 2^-53, which 0.02 as a double is not',
};

proveLevers(test, {
  plan,
  legacy,
  planFile: new URL('../src/plan-fluid.js', import.meta.url),
  legacyFile: new URL('./legacy/plan-fluid.mjs', import.meta.url),
  free: {
    // The old lines ask the flag and the knob by their names: the cell answers as the engine's readers did.
    gridDisplayFilter: (dev, s) => ({
      ...freeOf(dev, s),
      flag: (name) => (name === 'perf.governor' ? s.perfGovernor : undefined),
      readKnob: (name) => (name === 'fluid.displayFilter' ? s.displayFilterKnob : undefined),
    }),
    lowExtras: (dev, s) => ({ ...freeOf(dev, s), flag: (name) => (name === 'perf.governor' ? s.perfGovernor : undefined) }),
    lowSparks: (dev, s) => ({ ...freeOf(dev, s), flag: (name) => (name === 'perf.governor' ? s.perfGovernor : undefined) }),
    keepSharp: (dev, s) => ({ ...freeOf(dev, s), flag: (name) => (name === 'perf.governor' ? s.perfGovernor : undefined) }),
    // The function's three parameters, its options as the lever beside it hands them; POWERVR_D_RE as
    // src/fluid-gl-programs.js had it at df5c945, line 35 (test/device-profile.test.js holds it to that line too).
    maxRenderArea: (dev, s) => ({ gpuClass: dev.gpuClass, tier: s.tier, opts: { renderer: s.renderer }, POWERVR_D_RE: /PowerVR D-Series/i }),
    // The cusps' engine where s says it is made, with the count s gives; ctx with its last cadence.
    bloomHeavy: (dev, s) => ({
      ...freeOf(dev, s),
      cuspGL: s.cuspGL ? { count: () => s.cuspCount } : null,
      ctx: { lastCuspCadence: s.lastCuspCadence },
    }),
    sphereLowTier: (dev, s) => ({
      ...freeOf(dev, s),
      readKnob: (name) => (name === 'fluid.stepRate' ? s.stepRateKnob : (name === 'fluid.displayFilter' ? s.displayFilterKnob : undefined)),
    }),
    // The function's three parameters, its options as the lever beside it hands them.
    simGrid: (dev, s) => ({
      domain: s.domain, chart: s.chart,
      opts: { baseSimRes: s.baseSimRes, isPhone: s.isPhone, domHx: s.domHx, domHy: s.domHy, displayFilter: s.displayFilter, stepRate: s.stepRate },
    }),
    // The function's four parameters, its options as the lever beside it hands them; WIDE_PIECE as src/fluid-quality.js
    // had it at df5c945, line 16 (`export const WIDE_PIECE = 0.85;`; test/fluid-quality.test.js holds the value too).
    dyeGrid: (dev, s) => ({
      domain: s.domain, chart: s.chart, zoom: s.zoom, WIDE_PIECE: 0.85,
      opts: {
        dyeResFlat: s.dyeResFlat, currentDyeRes: s.currentDyeRes, isPhone: s.isPhone, domHx: s.domHx, domHy: s.domHy,
        displayFilter: s.displayFilter, stepRate: s.stepRate, dyeOnly: s.dyeOnly,
      },
    }),
    // The helpers the old lines call are their own old lines, as the engine had them (each proven as a lever too).
    simRes: (dev, s) => ({
      ...freeOf(dev, s),
      wantAdaptiveSimResCfg: (domain, chart, opts) => legacy.simGrid({ domain, chart, opts }),
      fullGrids: (tier) => legacy.fullGrids({ gpuClass: dev.gpuClass, tier }),
      lastRenderTier: s.tier,
      isWideEuclidPlane: (domain) => legacy.isWideEuclidPlane({ domain, lastCanvasW: s.lastCanvasW, lastCanvasH: s.lastCanvasH }),
    }),
    dyeRes: (dev, s) => ({
      ...freeOf(dev, s),
      wantAdaptiveDyeResCfg: (domain, chart, zoom, opts) => legacy.dyeGrid({ domain, chart, zoom, opts, WIDE_PIECE: 0.85 }),
      fullGrids: (tier) => legacy.fullGrids({ gpuClass: dev.gpuClass, tier }),
      isWideEuclidPlane: (domain) => legacy.isWideEuclidPlane({ domain, lastCanvasW: s.lastCanvasW, lastCanvasH: s.lastCanvasH }),
      // (the GL renderer's test, a capability: its answer is the cell's)
      isPowerVrD: () => s.powerVrD,
    }),
  },
});

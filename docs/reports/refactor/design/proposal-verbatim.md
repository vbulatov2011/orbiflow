# Proposal: the verbatim move

Least risk. Each decision by device, by level, and by print or chart where it is policy, leaves its engine as it stands, with its comment, and becomes one pure function in a plan module beside that engine. Nothing is merged, mended or renamed on the way: the readers' contradictions and dead arms move too, as rows a tool can list. Simplifying comes after, in the plan files. Read at `df5c945`; no test or build was run.

## 1. Modules

Every export is `lever(dev, { inputs })`: `dev` is device-profile's frozen record; every other input is named as the engine names it. A plan module imports only plan modules and reads no GL, clock, knob or flag.

| Plan module | Its engine files | Exports (site) |
|---|---|---|
| `plan-fluid.js` | `fluid-gl.js`, `fluid-quality.js`, `fluid-gl-programs.js` | `base(dev)` :89, `maxRenderArea`, `gridDisplayFilter` :846, `simRes`, `dyeRes(dev, {devGl, domain, chart, tier, …})` :878, `shutterTapCap` :1934, `shutterFilter` :1956, `bloomLevels`, `movingLeastNext(devNow, s, prev)`, `gpuHotWatched(devGl)`, `gpuHotNext(s, prev)` :1355, `zoomChildGrids` |
| `plan-fluid-step.js` | `fluid-gl-step.js` | `sphereStep` :593, `motionGatesNext(devNow, s, prev)` :745, `heldChildIters`, `parentStep` :792, `cuspStep`, `hypChildStep` :1102, `flatChildAdvect` |
| `plan-fluid-render.js` | `fluid-gl-render.js` | `bloomFast` :437, `childWarm` :500, `lowTier` (three copies today), `hypChildEnter` :1448 and its two siblings, `flowBudget`, `flowTaps` |
| `plan-fluid-sphere.js` | `fluid-sphere-gl.js`, `fluid-sphere-zoom-gl.js` | `base`, `simFaceRes` :1208, `stepCadence` :1276, `dyeFaceRes` :1491, `shutterMoments`, `zoomBase`, `zoomGate`, `zoomFade` |
| `plan-fluid-parts.js` | `fluid-hyp-zoom-gl.js`, `fluid-zoom-gl.js`, `fluid-cusp-gl.js`, `fluid-gl-cusps.js`, `fluid-bloom-gl.js` | `hypZoomBase`, `hypZoomFrameNext(dev, s, prev)`, `flatZoomBase`, `cuspBase`, `cuspCadence`, `cuspPacing`, `bloomMips` |
| `plan-fluid-loop.js` | `fluid-loop.js` | `shutterTaps`, `shutterMostNext(s, prev)`, `motionAlphaNext`, `sparks`, `engineTuning(print, domain)` |
| `plan-governor.js` | `governor.js` | `leversOf(tier, {baseIters, isPhone})` (today `tierPreset`), `skipEvidence`, `stepDownRate`, `tierCeiling(profile, s)`, `anticipatedTier` |

Each module ends with a `LEVERS` table (`fn`, `scope`, `from`, `inputs`), which a new `tools/plan-list.mjs` prints, with one lever's value over classes, levels and its inputs' edges.

## 2. Naming

- File: `plan-` and the engine's name without `-gl`; the fluid's five small parts share one.
- Export: the lever's noun, as the readers named it; never a device (`tabletUhpShut` stays a local). A rule with memory ends in `Next` and takes `prev`; the engine keeps the state.
- Inside, the engine's locals keep their names: the body is the old text.
- The class's three names stay three records: `dev` (the caller's override), `devGl` (always classified), `devNow` (a frame's override); one object on the page, asked of `ctx` at each call, for the class changes at GL init. A rule gets the record whose name its text read.
- An engine's helper keeps its name, defaults and callers; only its body becomes the call.

## 3. Three examples

**A table** (`fluid-gl.js:1934`):

```js
const tapCap = Math.min(rawTapCap, isPhone ? 4 : (fastTouchShut ? 6 : 8));   // today
export function shutterTapCap(dev, { rawTapCap, fastTouchShut }) {           // plan-fluid.js
  const { isPhone } = dev;
  return Math.min(rawTapCap, isPhone ? 4 : (fastTouchShut ? 6 : 8));
}
const tapCap = plan.shutterTapCap(dev, { rawTapCap, fastTouchShut });        // engine
```

**Two of the class's names, a flag and a knob** (`fluid-gl.js:846`):

```js
const adaptiveGridDisplayFilter = (stepRate) =>                              // today
  (flag('perf.governor') === true && stepRate !== 2 && gpuClass !== 'mobile_low' && glGpuClass !== 'mobile_low')
    ? 'catmull' : readKnob('fluid.displayFilter');
export function gridDisplayFilter(dev, { devGl, governor, stepRate, filterKnob }) {
  const gpuClass = dev.gpuClass, glGpuClass = devGl.gpuClass;
  return (governor === true && stepRate !== 2 && gpuClass !== 'mobile_low' && glGpuClass !== 'mobile_low')
    ? 'catmull' : filterKnob;
}
const adaptiveGridDisplayFilter = (stepRate) => plan.gridDisplayFilter(dev,  // engine
  { devGl, governor: flag('perf.governor'), stepRate, filterKnob: readKnob('fluid.displayFilter') });
```

**A chain with a contradiction** (`fluid-gl-step.js:792–849`): eleven caps by `Math.min`, then a raise. The lines move in their order, as one function.

```js
if (isPhone) capIters(tierNow >= 2 ? (gpuClassNow === 'mobile_low' ? 3 : 4) : (tierNow >= 1 ? 5 : 8));   // :806
if (isPhone && currentDomain.kind === 'E' && currentDomain.rosette && … && !highMotion) pressureIters = Math.max(pressureIters, 16);   // :836
export function parentStep(devNow, { kIters, tierNow, mAlpha, SIM_RES, DYE_RES, gpuHot, … }) {
  …; return { pressureIters, childIters2D, dyeAdvect, highMotion };
}
const p = planStep.parentStep(devNow, { kIters, …, SIM_RES: ctx.SIM_RES, gpuHot });   // engine
```

## 4. Lanes

A lane owns one plan file, its engine files, one fixture (`test/legacy/<lane>.<base>.mjs`) and one test (`test/plan-<lane>.parity.test.js`); no file is in two lanes. They meet only at `ctx` and at what `fluid-gl.js` hands its parts: that seam is added first and its old side taken out last.

- **0, the seam**, first: `fluid-gl.js` gets `ctx.dev`, `ctx.devGl`, `frame.devNow`, and hands `dev` to the zoom windows, bloom, sphere and cusps, beside the old fields. With it, the proof's tools.
- **A to F**, side by side (sites, then places of the 706 in their files): A fluid 71, 171; B fluid-step 44, 71; C fluid-render 39, 50; D fluid-sphere 34, 53; E fluid-parts 32, 42; F fluid-loop 21, 19.
- **Z, closing** (the integrator): old fields and adapters out, `by-case --tighten`.
- **Q governor** (35 sites, 56 places), once the device lane leaves `governor.js`.
- **G painters, H Clocks** (73 and 24 sites; 17 and 20 places), when the frame plan's owner frees their files.
- **P prints** (34 sites, 68 places; `plan-print.js`, the fourteen prints as one table), with r2's owner, who reads `page.js`.

A to F move 241 sites out of files that hold 406 places (363 of the 473 by device); with Q, 462. Lane A leaves re-exports in `fluid-quality.js` and `fluid-gl-programs.js`, so C's imports and the unit tests stand.

## 5. The proof of a lane

1. **The function** (Node). The fixture holds each decision's text, cut from `git show <base>:` by line numbers, not retyped. The test runs both over the edges of every input: each literal the text compares with (below, at, above), both booleans, every class name and one unknown crossed with phone and touch (tests dress classes no device has). Then `tools/plan-mutate.mjs` spoils the plan file one literal, comparison or `&&` at a time: each spoiling fails the test, or is listed with the reader's reason ("823 adds nothing"); any other survivor is a hole in the grid.
2. **The wiring** (Node, M5). `tools/plan-tape.mjs --base <seam>` plays one script on the base tree's engine and on the lane's, on a WebGL2 stand-in that records every call (grown from the mock of `test/fluid-gl.test.js`): `classifyGpu`'s seven rows, levels 0 to 2, surfaces, charts and motions (rest, drag, swipe, zoom, Play, paint), with the unit tests' own overrides. Tapes and `stats()` are equal call for call. Two keys of one call, swapped on a scratch copy, must fail it.
3. **The frames** (Chromium, M5). `tools/lib/stepped-page.mjs` already dresses any build as a class on the stepped clock (`steppedInit({ card, ipad, alike })`), the base build too. Base and lane, at his screens, one cell for each `valuesByClass` row of the inventory: no frame differs. Then the unit suite, no test edited, and the lane's ratchet sections.

`Checks:` gives the three counts and what no run reached: `gpuHot` in frames (the stepped page has no GPU timer), WebKit, his devices, any cost.

## 6. Order

device-profile, by-case and r1's frames; lane 0; B and C (one file each, their inputs already in `state` and `frame`); D, E, F; A (the most places, closures over state that changes); Z; Q; G, H, P.

## 7. What the engines still know

The surface's kind (programs, wrap, remap). What the context offers (formats, MRT width, parallel compile). The chart's mathematics. Their own state between frames, handed to a `…Next` rule and stored back. `dev` and the level, to pass on. No class name, no phone or touch, no threshold that picks a quality.

## 8. Left where it is

- Geometry (322 sites), interface (99), the meters' rules (83): not policy, or r4's.
- The painter's formula (`page-loop.js`, `disc.js`: 144 sites): r2 and r3, one owner.
- GL probes: r8's. The governor's windows and latches: r7, step 5.
- Every oddity the readers found (four wordings of "tablet", the phone's raise to 16): moved as found under `// ODD <site>`, mended later, a commit each.

## 9. Risks

- **An input now read always.** The knob above was read on one arm, now at every call: an input must be a read without effect. `gpuMonitor.snapshot()` stays behind `gpuHotWatched`.
- **Main moves**: 14 commits since `df5c945`, none in A to F's files. A fixture is cut at its lane's base.
- **device-profile must answer as `detectDevice()` does today**: no iPad exception, read when the engine is made, not at import (unit tests dress the globals test by test), with `dev.as(class)` for an override.
- **Records made each frame.** A rule takes the engine's frame record where one exists; allocations are counted before and after.
- **Seven or more test files read these engines' text**: r1's to convert; a lane re-points only a line naming moved text.
- **Nothing gets simpler yet.** The count falls because the text moves; the gain is one place to read, a listing, and a grid under every later mend.

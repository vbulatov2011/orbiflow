# Proposal: the smallest context

*Lens: what must be read to make a change. Read at `df5c945`: the ten inventories (1,102 decision sites, 493 of them policy), the report, the code. The repository is unchanged; only my counting scripts ran.*

## 1. Four kinds of change, four places

To | Today | After
---|---|---
add a print | 235 sites in 23 files | one row of `PRINTS`
add a chart | its mathematics, and 382 sites in 32 files | its mathematics, and one row of `CHARTS`
add a device class | 219 places in 21 files, four classifiers, three names for the class | one entry of `device-profile.js`
change a quality choice | the parent's iterations: twelve sites, a knob table, the sphere's own clamps | one row of one lever

A lever never names a class, only a trait (`is.phone`, `is.tablet`): twenty distinct tests cover all 219 device places, five of them 168. A class is traits and a range of levels, so a new one inherits every lever; the tool lists where its numbers differ.

## 2. Modules

All pure: no window, GL, clock, flag or knob. Each `plan-*.js` also exports `LEVERS = { name: { scope, of(cell), axes } }`.

Module | Exports
---|---
`device-profile.js` (in flight) | needed: `is.{phone, touch, tablet, tabletHigh, desktopHigh, desk, strong, constrained, igpu, mobileLow}`, the class's levels, `caps`, each old detector's answer, `DEVICE_ROWS`, `profileOf(row)`
`plan-print.js` | `PRINTS`; `printPlan(kind)` → `{engine, tc, clock, marks, selfMoving, edge, fallback}`
`plan-chart.js` | `CHARTS`; `chartPlan(kind, chart)` → `{id, round, zoom, cuspDepth, sceneCap, pace, swipe, meter}`
`plan-quality.js` | `planEnv(flags, knobs)`, `levelLevers(level, profile)` (today's `tierPreset`), `holdMs(event)`
`plan-fluid-sizes.js` | `fluidSetup(profile, caps)`, `fluidGrids(ask)`, `childGrids(profile, kind, caps)`, `renderArea(profile, level)`
`plan-fluid-step.js` | `planFluidStep(ask, out)` → `{pressureIters, dyeAdvect, halfCadence, child, cusp, sparks, next}`; `planSphereStep`, `planCuspPacing`
`plan-fluid-frame.js` | `planFluidFrame(ask, out)` → `{tapCap, displayFilter, shutterFilter, leastScale, bloomLevels, flow, next}`
`plan-fluid-window.js` | `planWindow(ask, out)` → `{want, enterPpt, stayPpt, dyeRes, warm}`
`plan-pane.js` | `paneSetup(profile, caps)`, `planPaneFrame(ask, out)` → `{step, lod, targetScale, taps, passes, onsetPx, next}`

`ask = { profile, level, env, view, motion, state }`, plain data. A latch (GPU heat, the fast drag) goes in with `state` and comes back as `next`. A frame's function fills `out` and allocates nothing.

**An engine may know** its GL resources, the surface's kind, the chart's geometry record and its own `state` (grids, windows, cusps, counters, timings), which one function of its own hands over; it reads named fields back. It imports neither `governor.js` nor `device-profile.js`, reads no knob, and names no print, class, phone, touch or level. Flags reach a decision through `env`. Only `governor.js` writes `level`.

**Naming.** Files: `plan-<what is paid for>.js`, never an engine's name. A lever is the inventories' noun with its unit (`dyeRes`, `pressureIters`, `enterPpt`). The governor's quality is `level`, the pane's own `step`. r3's module should be `plan-frame.js`, so the by-case census counts it as plan.

## 3. Three examples

**A table by class: the zoom windows' grids**, today in four files.

```js
// today: fluid-hyp-zoom-gl.js:500, and its caller fluid-gl.js:1231
const SIM_RES = … simRes >= 64 ? Math.round(simRes) : (isPhone ? 128 : (isTabletHigh ? 144 : 192));
// plan-fluid-sizes.js: [phone, tablet, desktop]; desk is desktop_high without touch; S likewise
const CHILD = { H: { sim: [128, 144, 192], dye: [512, 768, 1024], desk: 2560, iters: [8, 10, 10] },
                E: { sim: [128, 256, 256], dye: [1024, 1024, 1024], desk: 2048, iters: [6, 8, 8] } };
// engine
createFluidHypZoomGL(gl, { ...formats, ...childGrids(profile, 'H', caps) });
```

**A rule of the frame: the parent's pressure iterations** (`fluid-gl-step.js:792-841`).

```js
// today: twelve of these, in turn
if (isPhone) capIters(tierNow >= 2 ? (gpuClassNow === 'mobile_low' ? 3 : 4) : (tierNow >= 1 ? 5 : 8));
// plan-fluid-step.js: [what overrides it, when, cap], in today's order; the least wins
const PARENT_ITERS = [
  [KNOB, (a) => a.is.phone,      (a) => [8, 5, a.is.mobileLow ? 3 : 4][a.level]],
  [KNOB, (a) => a.is.tabletHigh, (a) => (a.shut || a.mAlpha > 0.25 || a.rosetteE ? 6 : 8)],
  /* ten more */ ];
// engine
const step = planFluidStep(stepAsk(ctx, stepOpts, state), ctx.stepOut);
```

**A decision by print** (`page.js:222`, `fidelity.js:353`, `ghost-model.js:142`).

```js
// today
const fluidy = () => print.kind === 'fluid' || jetsLike(print.kind);
const selfMoving = isFluid || srcName === 'clocks';
// plan-print.js
clocks: { engine: 'scroll', tc: 'time+colour', marks: true, selfMoving: true, edge: 0.9 },
// caller
if (printPlan(kind).selfMoving) …
```

## 4. What goes

- **One name each:** phone (100 places, two detectors), touch (30, four forms), tablet (16, five wordings), the class (three variables, four classifiers), the pixel ratio held to 2 (19 places in 12 files), the low level (three meanings), "moves by itself" (five forms).
- **Dead, removed after the move, each with "0 reachable cells move":** `dyeOnly` (125 mentions in 9 files; the page passes `false`), `baseShutScale`, the second derivation of `lockDrsTier0`, the sphere's clamps off a phone, the cusps' seep program, `'geodesics'`. Cells that only `?tier=` or `?q=` reach are listed and kept.

## 5. The tool

`tools/plan-space.mjs` finds `src/plan-*.js` by name, so a new module, print, chart or class is listed with no edit. Its axes are the tables' own (`DEVICE_ROWS` by each class's levels, kinds and charts, prints, r2's phases) and each lever's `axes`: a value on either side of each threshold.

- `--cell 'tablet_high,0,H/uhp,jets,drag'`: who draws, and every lever, for one cell.
- `--lever`, `--class`, `--print`, `--chart`: one table; `--where`: file and line.
- `--diff <commit>`: the cells a change moves. The listing's snapshot is a unit test.
- `--unreachable`; each question with several answers.

## 6. Lanes

Lane | Engine files | Plan file | Sites; by-case
---|---|---|---
T tools | none | `plan-print`, `plan-chart`, `planEnv`, `plan-space`, the tape |
P0 profile | detectors, classifiers | `device-profile` | about 50
P1 step | `fluid-gl-step`, `fluid-gl-cusps` | `plan-fluid-step` | 50; 73
P2 sizes | `fluid-gl` (head, grids), `fluid-quality`, `fluid-gl-programs`, `fluid-zoom-gl`, `fluid-cusp-gl` | `plan-fluid-sizes` | about 55; 54 and part of 131
P3 windows | `fluid-gl-render`, `fluid-hyp-zoom-gl`, `fluid-bloom-gl` | `plan-fluid-window`, `plan-fluid-frame` | about 60; 76
P4 frame | `fluid-gl` (render), `fluid-loop` | `plan-fluid-frame` | about 30; the rest of 131, 19
P5 sphere | `fluid-sphere-gl`, `fluid-sphere-zoom-gl`, `sphere-gl` | sizes, step, frame | 57; 63
P6 levels | `governor` | `plan-quality` | 35; 56
P7 pane | `chain-gl*`, `domain-gl`, `gl3`, `waves-gl`, `clocks-*` | `plan-pane` | about 80; 7
P8 readers | page files, gestures, Play, the meters' tables | the two tables | about 150; 179

**Order.** T and P0 first; the tape is recorded before P0. Then P1, P2, P3 side by side: they share no file (P2 passes sizes down; a factory's own defaults go with its file's owner). Then P4, P5, P6, with P5's shutter after P4. Then P7 and P8, with r3's and r4's owners. Last the dead cells; then each contradiction as its own change, with his look.

**Proof of a lane.**

1. **The GL tape**, at every commit. The engines already run in Node on a stand-in (`createMockWebGL2Env`, `test/fluid-gl.test.js`). Made to record, it gives the commands (programs, uniforms, sizes, draws) over a script of cells and motions: the same tape is the same frames, with no browser. Not built; the fluid lanes' fifteen files read no random number, and a clock on five lines.
2. A device test gives way only to the trait with its truth table; a predicate to the row that agrees over all fourteen prints and thirteen charts.
3. A spoiled copy (one constant in each plan function) fails the tape, which names the cell.
4. By-case: the lane's engine files reach device 0.
5. Before landing, on the M5: units, the ratchet's fluid sections, r1's golden frames, none differing. Chromium, not his devices.

## 7. Left where it is

- Chart mathematics and dispatch by the surface's kind (322 geometry sites): by necessity.
- Capability probes (105) need a context: they are reported into `caps`; r8 takes programs and warming.
- The painter's choice (51 sites) is r3's, the meters' own rules (56) r4's, the governor's switching r7's.
- Every contradiction, exact, as a named row: the phone rosette's 16, the two windows' sizes, a level applied twice, three meanings of "forced", three scale tables, three onsets. Each is a change he would see.
- About 100 by-case places stay: charts named in their mathematics, and r3's conditions.

## 8. Risks

- **The tape is not a GPU:** commands, not pixels; timed latches must be fed in. Golden frames sample the rest.
- **Hub files:** `fluid-gl.js` and `fluid-sphere-gl.js` serve three subjects, so lanes come in waves; a late one holds the next.
- **Tests pin the old names:** `fluid-gl.test.js` names `gpuClass` on 121 lines. Such tests move to `profileOf(row)` at P0, while the old logic still stands.
- **Cost and size:** a frame's plan must cost no more than the conditions replaced (r11's ruler); a lever is rows of data, forty lines at most.
- **r2 has not landed:** `ask.motion` is today's seven flags; r2's record replaces them in one function an engine.

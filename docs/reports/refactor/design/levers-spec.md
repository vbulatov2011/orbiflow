# The levers wave: the spec

*The judge's, Sun 13 Dec 2026. The lanes' files stand on main (`791c7f8`) as at `df5c945`.*

**What was chosen.** The verbatim proposal's move: a policy decision leaves its engine word for word and becomes a pure function, in one plan file a lane; with the context proposal's tool and declared inputs, and the table proposal's grid and spoiled copy. Simplifying is wave 3, inside plan files only, where both sides of a change are pure and `plan-space --diff` proves without a browser that no cell moved.

## 1. The modules

One file a lane, `src/plan-<lane>.js`:

```js
export const BASE = 'df5c945';              // the inventories' commit: the lanes' decision lines stand as then
export function shutterTapCap(dev, s)       // a run of decision lines; returns its value
export function parentStep(dev, s, out)     // several values: fills out, returns it
export function movingLeastNext(dev, s)     // memory: the last answer is in s; the engine stores the new
export const LEVERS = Object.freeze({ shutterTapCap: {
  from: 'src/fluid-gl.js:1934',             // lines at BASE
  dev: 'dev',                               // dev | devGl | devNow | none
  when: 'frame',                            // load | view | frame | event
  reads: ['rawTapCap', 'fastTouchShut'],
  edges: { rawTapCap: [0, 2, 4, 8], fastTouchShut: [false, true] },
  odd: '',                                  // the reader's words: a contradiction, a dead arm
} });
```

- **Pure.** It imports `./device-profile.js` and `./plan-*.js` only: no window, GL, clock, random, `flag()` or `knob()`. A flag's or a knob's value, and whether it is forced, come in through `s`.
- **`dev`** is first, always: a view, the record whose name the text read: `dev` for `gpuClass`, `devGl` for `glGpuClass`, `devNow` for `gpuClassNow` and `gpuClassS`. A second record comes as `s.devGl`. The three stay three: on the page they are one value once GL is up, but unit tests override each alone, and no test is edited.
- **`s`** holds plain facts under the names the old text used (`tierNow`, `mAlpha`, `DYE_RES`, `domain`); nothing with a method. In a frame, `s` and `out` are records the engine keeps, as `renderFrame` and `stepStateScratch` are: the move adds no allocation to a frame.
- **The body is the old text.** Names are bound and nothing else: a preamble (`const { isPhone, isTouch } = dev, gpuClassNow = dev.gpuClass;`), and `dev` or `s` added to the call of a helper that moved too. Then the lines in their order, with their comments. No operator, literal or parenthesis changes; nothing is merged, mended or dropped. A contradiction or a dead arm moves as found, with `odd`.
- **One run of consecutive decision lines is one function**: `fluid-gl-step.js:792-849`, eleven caps and a raise, is `parentStep`.
- **The engine keeps every effect and its order**: `++`, GL calls, pushes, where a latch is stored. An input once read under a condition is now read at every call: reading it must have no effect, else the run is cut there (`gpuMonitor.snapshot()` stays behind its eligibility test).
- **What is pure already moves whole**, keeps its parameters and leaves a re-export: `resolveMaxRenderArea`, `wantAdaptiveSimRes`, `wantAdaptiveDyeRes`, `computeBloomMipSizes`, `tierPreset`, a constant. A `(dev, s)` lever beside it calls it. No export, option, default or field of `stats()` changes.
- **Names.** A lever is the readers' noun for what is decided, never a device or a level; `Next` ends a rule with memory. r3's module should be `plan-frame.js`: the census counts `plan-*.js` as plan.

The levers to begin with (a lane cuts its runs as effects demand):

| Plan file | Levers |
|---|---|
| `plan-fluid.js` | `base`, `classBeforeGl`, `gridDisplayFilter`, `fullGrids`, `simRes`, `dyeRes`, `maxRenderArea`, `lowExtras`, `zoomChildGrids`, `gpuHotWatched`, `gpuHotNext`, `keepSharp`, `fastTouchShut`, `shutterTapCap`, `sphereTaps`, `shutterFilter`, `bloomLevels`, `movingLeastNext` |
| `plan-fluid-step.js` | `sphereStep`, `sphereChild`, `motionGatesNext`, `heldChildIters`, `parentStep`, `sparksOn`, `cuspStep`, `hypChildStep`, `flatChildAdvect` |
| `plan-fluid-render.js` | `bloomFast`, `childWarm`, `lowTier`, `sphereChildEnter`, `flowTaps`, `flowPasses`, `linearLight`, `uhpCentre`, `hypChildEnter` |
| `plan-fluid-sphere.js` | `base`, `caches`, `simFaceRes`, `stepCadence`, `dyeFaceRes`, `shutterMoments`, `zoomBase` |
| `plan-fluid-parts.js` | `hypZoomBase`, `hypZoomFrameNext`, `flatZoomBase`, `cuspBase`, `cuspCadence`, `cuspPacing`, `bloomMips`, `bloomSingleMip` |
| `plan-fluid-loop.js` | `shutterTaps`, `shutterMostNext`, `motionAlphaNext`, `sparks`, `engineTuning` |
| `plan-governor.js` | `levelLevers`, `baseIters`, `reasons`, `skipEvidence`, `stepDownRate`, `tierCeiling`, `anticipatedTier` |

Afterwards an engine knows the surface's kind, what its GL context offers, a chart's mathematics and its own state between frames. It compares no class name, reads no `isPhone` or `isTouch`, and holds no number that picks a quality.

## 2. The device profile

A lane reads of a view its three facts, `isPhone`, `isTouch`, `gpuClass`, and `POWERVR_D_RE`. Its named predicates (`tablet`, `desktop`, `desktopHighNoTouch`, `highClass`, `highClassNotPhone`, `mobileLow`) are wave 3's: a test gives way to one only with its truth table over `DEVICE_ROWS`.

Needed of `src/device-profile.js`, in step 0:

1. `deviceView({ isPhone, isTouch }, gpuClass)`: the frozen view of those flags under that class name (any string, `''` too), with `formFactor` and the predicates. One object for each triple: asking again allocates nothing.
2. `withClass(view, gpuClass)`: `view` where `gpuClass` is falsy, else `deviceView` of its flags under that name.
3. `DEVICE_ROWS`: the four pairs of flags by the five classes and one unknown name: twenty-four rows of `{ id, view, can, renderer, tiers }`. `can`: `classifyGpu` gives that class to some renderer with those flags (the others, and a phone without touch, only a test dresses). `renderer`: one that gives it, with a PowerVR D-Series beside it for `mobile_mid`. `tiers`: the class's floor and extreme. And the three cases where the two detectors part, as pairs of views.
4. As now: it answers when asked, never at import.

## 3. The lanes

**Step 0, alone, before the wave.** It holds `src/fluid-gl.js`, so it is not of the wave. In `fluid-gl.js`: `ctx.dev` and `ctx.devGl` as getters and `renderFrame.devNow`, beside every old field, with no by-case place added. New: `tools/plan-space.mjs`; `tools/lib/plan-proof.mjs` (the grid, the cut from git, the watch on `reads`); `tools/plan-mutate.mjs`; `test/plan-rules.test.js` (a plan file is pure; with `LEVERS`, each function it exports is there or is called from there). It moves no decision (golden frames against its base: none differ), and records its own frames once for each class, in a folder the integrator names.

**The wave**, side by side from step 0's commit. A lane holds its engine files, its plan file, `test/plan-<lane>.test.js` and `test/legacy/plan-<lane>.mjs`, and nothing else.

| Lane | Engine files (`src/`) | Plan file | Sites | By-case places, now → at most |
|---|---|---|---|---|
| A `fluid` | `fluid-gl.js`, `fluid-quality.js`, `fluid-gl-programs.js` | `plan-fluid.js` | 71 | 131 → 30, 28 → 3, 8 → 0 |
| B `fluid-step` | `fluid-gl-step.js` | `plan-fluid-step.js` | 44 | 71 → 5 |
| C `fluid-render` | `fluid-gl-render.js` | `plan-fluid-render.js` | 33 | 50 → 1 |
| D `fluid-sphere` | `fluid-sphere-gl.js`, `fluid-sphere-zoom-gl.js` | `plan-fluid-sphere.js` | 34 | 49 → 11, 4 → 1 |
| E `fluid-parts` | `fluid-hyp-zoom-gl.js`, `fluid-zoom-gl.js`, `fluid-cusp-gl.js`, `fluid-gl-cusps.js`, `fluid-bloom-gl.js` | `plan-fluid-parts.js` | 32 | 42 → 10 |
| F `fluid-loop` | `fluid-loop.js` | `plan-fluid-loop.js` | 21 | 19 → 14 |
| Q `governor` | `governor.js` | `plan-governor.js` | 35 | 32 → 20 |

A lane's sites are the policy rows of `scratchpad/inventory/*.json` for its files: each ends in a lever's `from`, or in the lane's report as left, with the reason. What may remain of the census is a name that crosses a file: an option received or handed on (`opts.gpuClass`, a factory's `isPhone = false`), a field of `stats()`, the classifying call; in F, which engine a print gets and the shutter's travel by chart. The engines then hold at most 339 of the 706 places.

Not to touch, any lane: a file outside its list; an existing test (one that fails is reported, not edited); `test/by-case-baseline.json` (the integrator tightens it once); another lane's export (a constant another lane owns comes in through `s`). And:

- A takes nothing out of `ctx` or `renderFrame` and changes no option of `createFluidGL`, `step` or `render`.
- B and C read `ctx.dev`, `ctx.devGl` and `frame.devNow`. C leaves the GLSL's fixed bounds.
- D and E keep their factories' options and make their view from them; E keeps the parameters of `fluid-gl-cusps.js`'s exports.
- F leaves the `defineKnob` lines, and which engine or pencil a print gets.
- Q leaves `GOVERNOR_CONSTANTS`, the windows, the latches and when a level switches.

Waits: every lane for step 0 alone (the perf lanes were stopped; no first-wave take-out holds a `fluid-*.js` or `governor.js`).

**Then Z, the integrator's:** the factories and `readCuspCadence` take `dev`; `ctx.isPhone`, `ctx.isTouch`, `ctx.glGpuClass` and `frame.gpuClassNow` go; `by-case --tighten`.

**Left for later.** Wave 3, still the refactor, in plan files only, each change with `plan-space --diff` and no reachable cell moved: one name for the class, the tests' overrides converted; one plan call an entry, after which the tool lists a whole cell; rows by trait and level for what is known at load; dead cells out. Then engine lanes: the painters and `sphere-gl.js` with r3's and r6's owner; the Clocks; `plan-print.js` and `plan-chart.js` with r2's; the meters' tables with r4's. After the refactor, his to see: each contradiction, and the fixes that wait (`docs/reports/fixes-that-wait/`), as changes of plan files with their diff.

## 4. The proof a lane owes

All on the M5. The commit's `Checks:` line carries each count and what no run reached; `Answers:` names `p-2aaa7589-1213-1046-r7`.

1. **The function.** `test/legacy/plan-<lane>.mjs` holds each run's old lines, cut by script from `git show <BASE>:` at the numbers in `from`, as a function of the names the lines left free (`isPhone`, `gpuClassNow`, `ctx`, `stepOpts`); the test fills those from a cell as the engine did, and finds each block equal to git's, where git has the commit. For every lever, legacy against plan over all of `DEVICE_ROWS` (for `s.devGl`, all six names) by the product of its `edges`: each number the text compares with, below, at and above; both booleans; each chart and kind it names; tiers 0 to 3. In full up to two million cells, else two million drawn by a seeded generator. A watch on `s` finds every field read in `reads`. Then `node tools/plan-mutate.mjs src/plan-<lane>.js`: each literal, comparison, `&&`, `||` and branch, spoiled in turn, fails the test, or stands in the test's list of spoilings that change nothing, with the reader's reason.
2. **The frames.** `node tools/build.mjs`, then `node tools/golden-frames.mjs --record` for each of `--class desktop`, `tablet`, `phone` and `phone-low`, and `--compare` with step 0's record: the sample, and on each of its six surfaces, where it offers the print, `-any-jets-dragfast`, `-any-jets-zoom8`, `-any-jets-play16` and `-any-fluid-drag`. No frame differs, the facts counted, at tolerance 0. A class is played at the level it starts at only.
3. **The tape.** `tools/plan-tape.mjs`, once `plan/gl-tape` has landed: the engines in Node on a recording WebGL2, the lane's tree against step 0's: the same tape. It reaches the levels and the heat the frames do not; until it lands only 1 and the engines' own unit tests do.
4. **The count.** `node tools/by-case.mjs --why <file>` for each engine file: at most the table's number, each place left named in the report.
5. **The rest.** The whole unit suite: the reference's failures and no other, no test edited. `tools/perf/stepped-cost.mjs` on two fluid cells, base and lane: reported, not a gate. The ratchet's fluid sections are the integrator's, on the merged wave.

## 5. Not moved, and why

- **A chart's or a kind's mathematics** (322 sites): which program, wrap, remap and projection `H`, `E` or `S`, the disc or the half-plane needs. A chart is its formulas: by case of necessity. So are the brush's size and the shutter's travel by chart.
- **What a GL context offers** (105): formats, MRT width, parallel compile. It needs the context; its answers enter `s`. r8's.
- **GLSL's fixed bounds**: compiled in; wave 3 lists them.
- **The meters' rules** (83, r4), **the interface** (99), and **the painter's formula** in `page-loop.js` and `disc.js` (r2 and r3: one owner, `plan-pattern.js` in flight).
- **The governor's machine**: windows, latches, the rule for a switch (r7, steps 3 to 5). **`knobs.js`, `flags.js`**: registries, the address's door.
- **Detection that reads the browser** (`isHighResTouch`, the pointer under `isTabletGl`): not pure; `device-profile.js`'s, later. Its answer enters `s`.
- **Every oddity** the readers found: mending one changes a frame, so it waits for the refactor's end.

## 6. `tools/plan-space.mjs`

It finds `src/plan-*.js` by name, so a new module is listed with no edit; one without `LEVERS` (`plan-pattern.js` today) is listed by its exports.

- No argument: a line a module (its levers; how many at load, at a view, in a frame; how many odd), the sum, and the plan's share of the census.
- `--lever <name>`: its site, what it reads, and its value over `DEVICE_ROWS` by its edges, neighbours that agree folded into one line.
- `--device <row>`: every lever for that row: its value where the device and the level fix it, the set of its values otherwise.
- `--odd`: the odd levers, with the readers' words. `--unreachable`: the cells only a dressed row, or a level outside the class's `tiers`, reaches.
- `--diff <commit>`: that commit's plan modules are loaded beside this tree's (they import nothing else); every lever, row and edge point whose value differs is printed, with the levers added and gone; `--expect-none` exits 1 on any. Wave 3's proof.
- `--json`.

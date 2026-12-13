# The lever table

*Architect's proposal, Sun 13 Dec 2026, at `df5c945`. No repository file was changed.*

## 1. The claim

A lever is one named quantity an engine obeys: a grid's side, a solver's turns, a shutter's taps, a filter, a pixel budget. **Every lever is a row**: its value for each group of devices at each of the three levels. A device and a level give one frozen vector. **What needs the frame is a rule**: a pure function of that vector and the frame's facts, naming no device and no level. An engine asks once at each entry (step, render) and reads fields.

## 2. What fits, and what does not

By the ten inventories' tags: 1,102 sites, 493 of them policy, 356 of those by device, touch, level, heat, grid size or pixel count (the pane's share takes in flags).

- **Rows** (143 sites, known before the frame): grids, iteration and tap caps, pixel budgets, cache sizes, what a level sets.
- **Rules over rows** (213, asked in the frame): caps taken in turn, advection, cadences, the shutter's filter and taps, the bloom, grid floors by view.
- **Not this table**: chart mathematics (322); GL probes (105: answers go to the profile); the meters (83); the interface (99); policy by print alone (59) or chart alone (46): the same shape, another key; the painter (r3).
- **Not rows**: memory. A latch or a hysteresis keeps its state in the engine and hands it in as a fact; its limits are rows. GLSL loop bounds stay, and the table is checked against them.

## 3. The modules and the names

```js
// src/plan-levers.js
export const LEVERS                    // every plan module's ROWS, frozen
export function leverRow(P, level)     // P: deviceProfile()'s record → frozen vector, made once
export function knobPreset(P, level)   // today's tierPreset
export function levelRange(P)          // { start, floor, max, extremeMax, nonFluidMax, locked }
export function listLevers(devices)
export function checkTable()           // rows that cannot be
// src/plan-<engine>.js (section 6)
export const ROWS
export function planStep(out, row, s)  // planRender alike: fills the engine's record, allocates nothing
export function parentIters(row, s)    // each rule alone too
```

A row: `[lever, [[group, value | [l0, l1, l2]], …, ['any', value]], { knob, seen, from }]`; the first group the device is in wins.

**Names.** A lever is `<what>.<quantity>` (`parent.iters`, `shutter.taps`). A group is a named predicate of `device-profile.js` (`phone`, `touch`, `tabletLike`, the five classes, `constrained`, `powerVrD`), or a list that must all hold (`['desktop_high', '!phone']`). `s` is the frame's facts, one typedef an engine: kind, chart, pixels, motion, shutter, finger, heat, windows, grids, what the call asked. An engine says `row` and `L`, never `isPhone`, `gpuClass` or `tier`. `seen` marks a lever whose change shows: a switch of level is a list of them, as r7's rule for a switch needs.

## 4. The governor's levels and the knobs

- The governor keeps one job: the level, within `levelRange(P)`. Its preset is `knobPreset`.
- `knobs.js` stays the address's door. While the lanes land, a lever with a knob is still read as `knob(name)`, a fact for the rules with its forced bit: the page's API writes knobs too (`page-api.js:85`), and the three meanings of "he fixed this value" stay apart.
- The level's other doors close: 66 comparisons of a tier with a number in the engines (my count), and levels guessed from a lever (`chain.blurTaps < 12`).
- Heat, the pane's own step and the shutter's own governor enter as facts, their limits as rows; r7's step 3 moves their state: a change of behaviour.

## 5. Three examples

**A row** (`maxRenderArea`, fluid-parts). Today `resolveMaxRenderArea(gpuClassNow, tierR, { renderer })`, six lines by class and tier (fluid-gl-programs.js:40; fluid-gl.js:1846). The plan, and the engine's `const maxArea = L.picture.maxArea`:

```js
['picture.maxArea', [['powerVrD', 0.60e6], ['desktop_high', [12.0e6, 1.0e6, 1.0e6]], ['tablet_high', [3.25e6, 3.25e6, 1.65e6]],
  ['desktop_igpu', [1.65e6, 1.0e6, 1.0e6]], ['mobile_mid', 1.45e6], ['any', [1.45e6, 0.60e6, 0.60e6]]]],
```

**A level and its knob** (`pressureIters`, governor-quality). Today `tierPreset` has `'fluid.pressureIters': t2 ? 5 : 6` (governor.js:141) over `isPhone ? 10 : 14` (fluid-gl.js:95). The plan: `['parent.iters', [['phone', [10, 6, 5]], ['any', [14, 6, 5]]], { knob: 'fluid.pressureIters' }]`. The governor: `setKnobs(knobPreset(P, level))`.

**A rule** (`bloomLevels`, fluid-gl.js:1962-1981: 17 device places, three tests of the level). The plan, and the engine's one `const L = planRender(out, row, facts)` a render:

```js
['bloom.most',    [['mobile_low', [2, 2, 0]], ['powerVrD', 1], [['desktop_high', '!phone'], [3, 2, 2]], ['any', 2]]],
['bloom.pxLimit', [['desktop_high', 12.0e6], ['any', 6.0e6]]],
export function bloomLevels(row, s) {
  const px = s.wPx * s.hPx, most = row.bloom.most;
  if (px > row.bloom.pxLimit) return 0;
  const heavy = px > 1.85e6 || (s.frieze && px > 1.2e6) || s.kind === 'S' || s.cuspsLive;
  return most === 3 && heavy ? 2 : most;
}
```

## 6. The lanes

Engine files → plan file; policy sites by device or level (the inventories); device places (the by-case baseline).

- `levers`: `governor.js`, `fluid-gl-programs.js` → `plan-levers.js`; 42; 68.
- `step`: `fluid-gl-step.js` → `plan-fluid-step.js`; 44; 71.
- `fluid`: `fluid-gl.js`, `fluid-quality.js` → `plan-fluid.js`; 59; 134.
- `draw`: `fluid-gl-render.js` → `plan-fluid-draw.js`; 25; 45.
- `sphere`: `fluid-sphere-gl.js`, `fluid-sphere-zoom-gl.js`, `sphere-gl.js` → `plan-sphere.js`; 32; 63.
- `windows`: `fluid-hyp-zoom-gl.js`, `fluid-zoom-gl.js`, `fluid-cusp-gl.js`, `fluid-gl-cusps.js`, `fluid-bloom-gl.js`, `fluid-loop.js` → `plan-fluid-windows.js`; 34; 48.
- `pane`: `chain-gl.js`, `chain-gl-geom.js`, `domain-gl.js`, `gl3.js`, `waves-gl.js`, and the level's code in `disc.js` and `page-loop.js` through the spine's owner → `plan-pane.js`; 80; 11.

In all 316 of the 356 sites and 440 of the 473 device places (the other 33: the meters'). `levers` lands first, alone, and makes every plan file with empty `ROWS`: no later lane edits `plan-levers.js`. The other six run side by side and share no file. `fluid` owns `ctx`: it adds `ctx.row` first and takes `isPhone`, `isTouch` and `glGpuClass` out last.

## 7. The proof of each lane

1. **The transcript**, built first: `tools/lib/gl-transcript.mjs`, grown from the stand-in WebGL2 of `test/fluid-gl.test.js:222`. Node plays the engine for each device, level, view and motion (rest, drag, finger, Play, zoom, heat) and keeps a digest of every call and number sent to the GPU. A lane changes no digest. This reaches his devices' rows: by the classifier (read, not run) no Chromium on the M5 is his iPad's `tablet_high`, at any emulated size.
2. **Twins**: each rule beside the old lines, cut by script from `git show df5c945`, over the product of its inputs; seen to fail on a spoiled copy.
3. **The listing**: `tools/levers.mjs --diff <commit>`: rows added, no cell moved.
4. **Golden frames** (r1) and the units on the M5; `tools/by-case.mjs` finds no device place in the lane's files.

## 8. The order, each step moving no frame

1. The transcript, recorded at the base and seen to notice a spoiled lever.
2. `levers`: the governor, `tierPreset` and `resolveMaxRenderArea` read the table.
3. The six lanes, a commit a lever: its rows, its rule, every site of it.
4. `fluid` empties `ctx` of the device; the by-case baseline is tightened.
5. Each engine's rules are gathered into one `planStep` or `planRender`.

Then changes of behaviour, each with the listing's diff and his look: the readers' contradictions, the dead rows, r7's steps 3 to 5.

## 9. Left where it is

Chart mathematics and the dispatch by a surface's kind (not policy); GL probes (they need the context); the governor's own machine (one module, with tests); `knobs.js`, `flags.js` (registries); the controllers' memory, until r7 (moving it moves frames). Other plans: the painter, the prints' tables, the meters.

## 10. Risks

- **Two detectors, three names for the class.** One profile may answer a site otherwise than today (an iPad in a narrow window); it keeps today's answers until a commit says otherwise.
- **Stale facts.** A step reads the last render's shutter, chart, canvas and level; the facts carry the same.
- **Tests that read source text** (24 files, by the report) break on a lift; the lane makes each a test of behaviour.
- **The stand-in** has no GPU timer (heat), late compile or lost context: each is a script's input.
- **The census does not see the level**: an engine that tests a tier or reads a knob (41 reads) passes by-case; its owner could add those kinds.
- **Speed.** The table speeds no frame (`knobDefs()`, built three times a frame, goes; untimed). Its use: each lever can be forced alone and timed.
- **A seam**: the class's range of levels, in the profile being built, is policy: six rows.

## 11. What was tried

In `scratchpad/design/proto/`. 20 rows over 13 devices (the device census's ten and three with a PowerVR D renderer) and 3 levels, against the repository's `classifyGpu`, `tierPreset` and `resolveMaxRenderArea` and copies of two rules' lines: 4,810 cells, none differs; a spoiled copy gave 108. The hardest chain, the parent grid's pressure turns (fluid-gl-step.js:745-841: its twelve sites and four predicates), as 19 rows and a rule of 28 lines: 6,000,000 cells drawn by a seeded generator, none differs; a spoiled cap gave 52,720. Not tried: the transcript, an edited engine, a browser, the M5.

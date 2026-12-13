# The fluid on the tablet and the phone: performance fixes, ranked

Read against `main` at `df5c945`, Sun 13 Dec 2026. A reader's report: nothing in the repository was changed.
The list as data: `fluid-tablet-phone.json`.

## What was run, and what was not

- **Read**: the step, the sphere's solver and its shaders, the 2D solver's grids and render entry, the sparks, the loop's rest rules, `idle-sleep.js`, the governor's classes and presets.
- **Counted**: a stand-in for WebGL2 (`scratchpad/perf/ftp/count.mjs`) under the page's own `createFluidGL`, with the governor's preset for the tier and the jets' own packets. It records every draw with its target's size, and every uniform call with whether the location already held that value. 22 views and 6 variants at a fixed step, 4 views again with a step that is never twice the same. Each run is one `node` process of a few seconds on the Intel, one at a time, about a minute in all; no browser.
- **Telemetry**: the two episode files saved in the scratchpad (builds `0bb4a9c` and `98330b1`, this morning) and the week's report saved there. Counts only. The collector was not asked anything.
- **Not tried**: no browser, no build, no unit suite, nothing on the M5; no iPad, no phone. **No millisecond in this report was measured by me.** Where a time stands, it is the telemetry's.

The stand-in agrees with the telemetry where both exist:

| View | From | Flow grid | Ink grid | Canvas | Bloom | Passes into targets |
|---|---|---|---|---|---|---|
| Pixel 10, 3333 Jets, disc | episodes of `98330b1` | 128 | 256 | 775 × 775 | 1 | 22 at most |
| | stand-in | 128 | 256 | 587 × 1022 | 1 | 20 |
| iPad, 3333 Jets, disc | episodes | 160 | 1024 | 2237 × 1453 | 2 | 28 to 29 |
| | stand-in | 160 | 1024 | 2237 × 1453 | 2 | 26 |

Its limits: the whole window is the picture, at the home view and zoom 1; Play is a turn about one axis at 0.45 rad/s with the shutter open over the whole step; "shaded texels" are the viewport times the targets of a draw, so the globe's mesh, the ink's tiles and the sparks' points count as whole targets.

## What his notes and the telemetry say about this area

- None of today's notes names the Jets on the iPad. 09:19 (a colouring chosen, Play, the rate 56) may be a fluid view: the note does not say the surface. 08:16 is the phone: ghosting on the Jets of 3333.
- **The iPad's Jets this morning** (`98330b1`): 5 episodes, 1,185 frames, 6 skips (5 in a thousand), against 19 in a thousand on its other prints. The week's second hotspot, *532 Jets on the globe at 17.7 in a thousand, is from older builds.
- **The Pixel 10's Jets this morning**: 14 episodes, 6,586 frames, 199 skips (30 in a thousand), all on 3333 in the disc.
  - With no hand: 50 skips in 623 frames. **40 of them fell in the page's first two seconds**: one 2.0 s episode has 39 skips in 67 frames, 27 program links, 22 target allocations, `fluid.render` up to 212.6 ms. The steady episode has 10 skips in 446 frames (22 in a thousand).
  - Steady and dragged: every skip is "shown late"; most read "the page handed it over in time". The frame's script usually takes 3.4 to 4.9 ms; the fluid's stages that the episodes list are about 0.8 ms of it on average (1.4 at their 95th percentiles). At tier 2, with 18 and 19 passes, two drags still skip 21 and 12 in a thousand.
  - So on the phone the steady loss is on the GPU's side, and what binds it there (many small passes, or the two canvas passes) is not known. FTP-09 is the measurement.

## 1. Which of the 2D step's limits reach the sphere

| The 2D step (`src/fluid-gl-step.js`) | Line | On the sphere | Reaches |
|---|---|---|---|
| A phone: 8 pressure passes at tier 0, 5 at tier 1, 4 (3) at tier 2 | 806 | 12 at rest at tier 0 (8 under Play), 6, 5 | no at tier 0 at rest |
| A tablet: 8; 6 while the shutter is open, the picture moves, or on a rosette | 817-820 | 14 (10 only at a face of 160: `fluid-gl-step.js:601`) | **no** |
| Fast motion: 5, and semi-Lagrangian ink (every class but the laptop at tier 0) | 796-800, 842 | a tablet at tier 0 is left out (`fluid-sphere-gl.js:1281-1289`) | **no** on a tablet |
| gpuHot: 6, and semi-Lagrangian | 824, 844 | only with a zoom child (`616`, `623`) | **no** |
| A phone with ink of 384 or more under the shutter: 6 | 825 | none | no |
| Ink of 1024 that moves: 6 on a tablet, semi-Lagrangian | 840-844 | semi-Lagrangian at a face of 768 always (`608`); passes none | half |
| A phone under the shutter with ink of 256 or more: semi-Lagrangian | 844 | the sphere's own phone rule is dead (below) | **no** |
| A zoom child covers: the parent 3 to 4 (touch) | 826-829 | 4 to 6 (`619-621`) | yes |
| Half cadence on weak classes | 751, 764-787 | yes (`fluid-sphere-gl.js:1286-1296`) | yes |
| The ink laid in tiles | 406-428 | a pass over the whole cube | **no** (FTP-02) |

Two of the sphere's own rules never run in the page:

- **Its tablet default of 10 passes** (`fluid-sphere-gl.js:116`). `fluid-gl-step.js:596-602` hands the sphere the knob's number whenever the device is not a phone. Counted: `stats()` says 10 and 14 passes are drawn.
- **Its advection rules** (`fluid-sphere-gl.js:1317-1318`: a phone at a face of 96 or more, or under Play, or moving; any weak class moving fast). Each tests `!dyeAdvect`, and `fluid-gl-step.js:606-608` always passes the knob's word `'maccormack'`. Counted on a tier-0 phone: *532 and 2*2 at rest run MacCormack.

The sphere's own tests call `solver.step` without those two arguments, so they pass while the page takes another road.

## 2. What a frame of the Jets asks, counted on main

At a fixed step; "texels" in millions a frame; "held" is the share of uniform calls that set what the location already holds.

| Device class, tier | View | Flow / ink grid | Canvas | Pressure passes | Ink advection | Draws | Texels | GL calls | Uniforms | Held |
|---|---|---|---|---|---|---|---|---|---|---|
| iPad (tablet_high), 0 | *532 globe, Play ×1 | 144 / 512 a face | 2237 × 1453 | **14** | MacCormack | 30 | 14.0 | 390 | 153 | 89 % |
| | *532 globe, Play ×4 | same | same | 14 | MacCormack | 31 | 15.1 | 401 | 155 | 89 % |
| | *532 globe, at rest | same | same | 14 | MacCormack | 32 | 14.2 | 410 | 158 | 92 % |
| iPad, 1 | *532 globe, at rest | 144 / 512 | same | 6 | semi-Lagrangian | 22 | 11.7 | 322 | 126 | 91 % |
| iPad, 0 | *432 globe, Play ×1 | 160 / **768** | same | 10 | semi-Lagrangian | 24 | 16.4 | 330 | 129 | 88 % |
| | 2*2 globe, at rest | 128 / 768 | same | 14 | semi-Lagrangian | 30 | 16.0 | 378 | 142 | 92 % |
| | 3333 disc, at rest | 160 / 1024 | same | 8 | MacCormack | 27 | 14.6 | 435 | 202 | 96 % |
| | 4*2 plane, at rest | 224 / 1024 | same | 8 | MacCormack | 27 | 14.9 | 450 | 230 | 97 % |
| Pixel 10 (PowerVR), 1 | 4*2 plane, at rest | 128 / 256 | 587 × 1022 | 5 | semi-Lagrangian | 21 | 1.8 | 380 | 198 | 96 % |
| Pixel 10, 2 | 4*2 plane, at rest | 128 / 256 | same | 4 | semi-Lagrangian | 15 | 1.5 | 296 | 153 | 98 % |
| Pixel 10, 1 | 3333 disc, at rest | 128 / 256 | same | 5 | semi-Lagrangian | 21 | 1.8 | 367 | 172 | 96 % |
| | *642 Klein, at rest | 128 / **512** | same | 5 | semi-Lagrangian | 21 | 3.0 | 365 | 172 | 96 % |
| | *5. rosette, at rest | 160 / 512 + child 1024 | same | **16** | semi-Lagrangian | 35 | 5.5 | 535 | 274 | 96 % |
| Pixel 10, 2 | *5. rosette, at rest | same | same | **16** | semi-Lagrangian | 30 | 4.4 | 457 | 231 | 97 % |
| Pixel 10, 1 | *532 globe, at rest | 96 / 256 a face | same | 6, every 2nd frame | semi-Lagrangian | 13 | 2.2 | 223 | 92 | 85 % |
| Pixel 9 class, 0 | 4*2 plane, at rest | 128 / 384 | 862 × 1683 | 8 | MacCormack | 27 | 4.2 | 450 | 230 | 97 % |
| | *532 globe, at rest | 96 / 256 a face | same | **12** | MacCormack | 30 | 5.2 | 397 | 154 | 92 % |
| | *5. rosette, at rest | 160 / 768, no child | same | 16 | MacCormack | 35 | 7.7 | 498 | 246 | 97 % |

With a step that is never twice the same the held share is 84 % (the iPad's *532 globe), 93 % (its 3333 disc), 93 % and 92 % (the Pixel 10's plane and disc): **33 to 48 % of all the GL calls of the frame**.

The limits of FTP-01, stood in for by the step's own overrides, on the iPad's *532 under Play:

| | Draws | Texels | Fetches of the step, by the model below |
|---|---|---|---|
| As it is: 14 passes, MacCormack | 30 | 14.0 M | 67.9 M |
| 8 passes | 24 | 13.3 M | 63.4 M (−7 %) |
| 6 passes | 22 | 13.0 M | 61.9 M (−9 %) |
| Semi-Lagrangian | 28 | 12.4 M | 45.9 M (−32 %) |
| 6 passes and semi-Lagrangian | 20 | 11.4 M | 39.9 M (−41 %) |

The model: texture fetches for each texel, read off `src/fluid-sphere-shaders.js` (curl 4, vorticity 6, divergence 4, a pressure pass 6, gradient 5, the flow's advection 3, its sync 5, a splat 5; the ink's predictor 7, its MacCormack corrector 22 with the seep, a semi-Lagrangian pass with the seep 15). It counts fetches and nothing else, and it is not a time. It says where the step's work is: **the ink's advection, not the pressure passes**.

## 3. When nobody touches the page

- The plain fluid rests about 14 s after its last splat (`fluid-gl.js:1453-1456`, `1578`, `2060`).
- With the Jets on, `isRunning` is true for ever (`fluid-loop.js:1688-1690`), and the loop steps, draws and meters every picture (`page-loop.js:1305-1306`, `1375`).
- `idle-sleep.js` pauses the loop only when the window has been without the focus, or hidden, for five minutes (`idle-sleep.js:5`, `60-66`, `84-97`). A focused page is never rested.

So yes: the fluid at the full rate for as long as the tab has the focus. What rests it is his to decide (FTP-05).

## The fixes, in the order of what they save

| # | Id | Fix | Changes the picture | Effort |
|---|---|---|---|---|
| 1 | FTP-01 | One step plan for both solvers; the globe takes the tablet's and the phone's limits | step 1 no; step 2 **yes: his eye** | M |
| 2 | FTP-02 | The globe's ink without a pass over the whole cube | one step's shift of the newest ink: two stills decide | M |
| 3 | FTP-03 | The Pixel 10's first two seconds: no program linked inside a frame | no (the outline a few frames longer) | M |
| 4 | FTP-04 | The uniform diet | no, exact | M |
| 5 | FTP-05 | A rule for the page left alone | **yes: his to decide** | S |
| 6 | FTP-06 | The phone's rosette floor of 16 passes, before the caps | **yes: his eye** | S |
| 7 | FTP-07 | The PowerVR cap on a rosette brings a 1024² child in | **yes: his eye**; plausible, not confirmed | S |
| 8 | FTP-08 | The PowerVR cap does not reach Klein | **yes: his eye** | S |
| 9 | FTP-09 | Four runs on the Pixel 10 to learn what binds its frame | no code | S |
| 10 | FTP-10 | The tablet's globe ink at 768 at tier 0 | **yes: his to decide** | S |
| 11 | FTP-11 | gpuHot seen, counted once, cooled without a timer | yes (dearer, sharper) | S |
| 12 | FTP-12 | The frame count as a test, and four traces | no | S |
| 13 | FTP-13 | The sparks' two whole passes | yes: his eye | L |

### FTP-01. One step plan for both solvers

- **Where**: `src/fluid-gl-step.js:594-623`; `src/fluid-sphere-gl.js:116`, `1281-1318`; the limits it lacks at `src/fluid-gl-step.js:796-847`.
- **Change**: `src/plan-fluid-step.js`, a pure function from the device's class, the tier, the motion, the grids and the child's cover to `{ iters, advect, cadence, child }`. Both step functions ask it, and the sphere's solver is handed its numbers and compares nothing with a device's class.
  - Step 1 moves today's decisions there word for word, with a table test over device class × surface group × tier × motion. Nothing changes on the screen.
  - Step 2 changes rows: a tablet's globe takes 8 passes, 6 while the shutter is open or the picture moves, and semi-Lagrangian ink while it moves; a phone takes 8 at rest at tier 0 and the sphere's own advection rule; gpuHot acts with no child.
- **Gain**: the table above; a tier-0 phone on *532 by the same model 36 %. Milliseconds on his devices: not known.
- **Shown by**: the counting test; a stepped trace `jets-s532-globe-play` at the iPad's size (it does not exist); the iPad.
- **His eye**: *532 Jets on the globe on the iPad, at rest, under Play ×1 and ×4.

### FTP-02. The globe's ink without a whole pass

- **Where**: `src/fluid-sphere-gl.js:1108-1183`, `1334-1336`; `src/fluid-sphere-shaders.js:347-388`.
- **Evidence**: `S.splatDye` is drawn over all six faces at the ink's size in every step with the Jets on: 1.57 M texels a frame on *532 on the iPad's class, 3.54 M on the other globes at tier 0, which is half of their 7.08 M ink texels.
- **Change**: lay the step's ink inside the ink's last pass of the step. The comment at `fluid-sphere-gl.js:1459` already calls that pass "fused dye splat".
- **Shown by**: the counting test, and two stills of the same seeded flow at the same step on the M5.

### FTP-03. The Pixel 10's first two seconds

- **Where**: `src/fluid-gl.js:501-506`, `1562-1566`, `526-549`.
- **Evidence**: 40 of the morning's 50 skips with no hand on the Pixel 10 (above).
- **Change**: the fluid's first picture waits, drawing the outline, until the programs of its first frame report complete; no getter links from inside a frame.
- This is the cold start's fix seen from the Jets. It belongs with that reader's list; it is here because it is most of what "the Jets left alone on the Pixel 10" was this morning.

### FTP-04. The uniform diet

- **Where**: `src/fluid-gl-step.js:33-38`, `985-989`; `src/fluid-gl.js:1403-1449`; `src/fluid-sphere-gl.js:1100-1106`, `1383-1388`; the display's binds in `src/fluid-gl-render.js:594-662`.
- **Change**: a sampler's unit set once at link; the domain's uniforms skipped when the program already has that domain's sequence number; setters with a shadow for the rest. The shadow lives on the program object.
- **Gain**: 129 to 187 calls a frame on the four views counted with a varying step. In time: a part of the fluid's 0.7 to 0.9 ms of script a frame on his devices (the morning's averages), not measured.
- **Shown by**: a counting test with a budget, which fails on main today.

### FTP-05. A rule for the page left alone

His to decide between: as now; the flow stepped every second picture after some seconds with no hand; the jets fading out after some minutes. Not measured: whether the phone's steady skips rise as it warms. That run needs his word and his phone.

### FTP-06, FTP-07, FTP-08. Three places where the phone's caps do not hold

- **FTP-06**, `src/fluid-gl-step.js:836-839`: a rosette on a phone runs 16 pressure passes at tier 1 and tier 2 (counted), because the floor is applied after the caps.
- **FTP-07**, `src/fluid-gl.js:912-914` with `src/fluid-gl-render.js:970-972`: the PowerVR cap lowers a rosette's ink from 768 to 512; a rosette's zoom child enters by the parent's pixels to a texel, so the cap brings in a child of 1024 × 1024 (two passes, 2.1 M texels, at both tiers). The same view with no cap runs no child. From the stand-in's view only: to be confirmed in the page.
- **FTP-08**, `src/fluid-gl.js:906`: a phone in Klein returns 512 before the cap is reached. Counted: *642 has ink of 256 in the disc and 512 in Klein at tier 1, the Pixel 10's floor.

All three belong in one grids-and-step plan with a table test swept over every chart and subtype with the PowerVR string. The morning's telemetry has neither a rosette nor Klein on the phone.

### FTP-09. What binds the Pixel 10's frame

No code. With his word, on the Pixel 10 through the Intel, `sync-android --do watch` on `k=3333&print=jets`, 30 s each: as it is; `q=fluid.pressureIters:14` (nine small passes more: do passes bind?); `q=fluid.displayFilter:bilinear` (does the canvas pass bind?); the bloom off. It decides whether FTP-06 to 08 and a pass diet are worth building.

### FTP-10 to FTP-13

In the data file. FTP-11 matters for every comparison on the iPad: once latched, gpuHot makes its 2D Jets cheaper for the rest of the visit, and no episode says so.

## Since the audit

Still on main, with today's lines: the tablet's limits not reaching the globe (`fluid-gl-step.js:594-623`); the held uniforms (`fluid-gl.js:1403-1449`); the rosette floor (`836-839`); the Klein gap (`fluid-gl.js:906`), now at tier 1 too; gpuHot's latch and its two updates a frame (`fluid-gl.js:1354-1374`, `2048`; `fluid-gl-step.js:1163`).

Mended or changed since: the PowerVR profile (tier 1 as floor, 0.6 Mpx, one bloom level, ink caps) is in and the Pixel 10 stands at 30 in a thousand on the Jets this morning against 109 to 120 in the week's report; the plane and the disc lay their ink in tiles; the grids are the same at tier 0 and tier 1 off the laptop (`fluid-gl.js:856`); a tablet's globe gives its 768 up at tier 1 (`fluid-sphere-gl.js:1492-1493`).

New here: the two dead rules of the sphere (section 1); the globe's whole-cube ink pass (FTP-02); the cap that brings a child in (FTP-07); that the dye's advection and not the pressure passes is where the globe's step works; that 40 of the Pixel 10's 50 skips with no hand were its load.

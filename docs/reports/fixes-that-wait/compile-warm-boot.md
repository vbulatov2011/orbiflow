# Shaders compiled in a gesture, the first frames and the load

A reader's list for the refactor of Sun 13 Dec 2026. Nothing in the repository was changed. main at 1ec8b45. The checkout moved there from df5c945 (thirteen commits) while this was being read, and every line number below was read again at 1ec8b45. The count on the M5 ran on df5c945's build: of the files it counts, the thirteen commits touch only src/page.js (a bad orbifold's status line) and src/sphere-gl.js (the dashes on a sphere), neither in what was counted.

## The three changes that would take most hitches away

1. **One warm(view), by frames, from the plan (cw-01).** A drag or Play that begins two frames after a switch still makes programs, targets and, on the globe, a whole context inside the motion, in 7 of the 10 cells counted. Five separate warm-ups wait on timers and stop for a hand.
2. **One program helper that never waits in a frame (cw-02), with the ball painter (cw-03) and the cusp solver (cw-07) as its first cases.** The worst stalls of the morning are first uses of a painter's programs: 667 ms on the laptop (the cusp solver's 17 links in a row), 579 ms on the iPad (the ball painter's first frame; how that time splits was not measured).
3. **The engines of views not shown, after the first picture (cw-04).** Every load links 31 programs on three contexts and asks for 272 MB before its first frame for painters the view may never use.

The meter (cw-05) and the ruler (cw-06) come before all three in order of work: today the compile counter is blind to the two worst stalls, and the check of the first turn has the hand come 0.8 s late.

His note of 10:12 is not answered by these alone: see cw-09.

## What was run

- Read: every compile, link and status query in src/ (grep, then each site read), the five warm-up paths, the boot of src/page.js.
- Telemetry, read from the copy already in the scratchpad (428 episodes of Sunday morning's builds 98330b1 and 0bb4a9c; no call to the collector): perf/cwb_tele.py to cwb_tele10.py.
- A count on the M5 (headless Chrome for Testing, the iPad's size 1376 x 894 at 2, the page told it is an iPad with an Apple GPU, main's commit built there in a worktree of its own): perf/cwb_census.mjs, 27 page loads: 7 loads, 10 switches with a drag two frames after, the same 10 with Play two frames after. It counts the page's own calls on every WebGL2 context: programs linked, LINK_STATUS asked before the driver had finished (a wait inside that call), textures and their bytes, framebuffers. Outputs: perf/cwb_census_boot.out, _hand.out, _play.out. The counts of the drag run and of the Play run agree wherever the two do the same.
- One timing in node on the Intel (advisory): perf/cwb_ball_cpu.mjs, the ball painter's script-side setup.

## What was not tried

- Nothing ran on an iPad or a phone, and nothing in WebKit. The census is Chromium on Apple silicon: it says what the page asks for and when, not what his iPad's driver takes for it. Its milliseconds (waits of 0.4 to 20 ms) are the M5's, under other agents' load, and are not carried over to any device.
- Whether WebKit on his iPad offers KHR_parallel_shader_compile, and whether its completion says true before the Metal pipeline is built, is not known here. Seven modules lean on it; where it is missing each falls back to a blocking compile. It decides how much cw-02 gains on the iPad, and one line of the page's console on the device answers it.
- No stepped trace was made, no golden frames, no check was added. No fix was built.
- The census has the hand come as a mouse (the page under test takes pointer events alike); two fingers, the wheel and the sliders were not played.
- The audit's claim that the fluid's pipeline warm-up opens a full-size render pass for each one-pixel draw on a tiler (src/fluid-gl-step.js:78) was not read again.

## Mended since the audit, or found sound

- The Euclidean charts' shutter at the first pan (804 ms in the audit): mended by 836449a and it holds. src/fluid-gl-render.js:316-339 begins the program when the chart opens and never waits for it where the driver reports completion; the census sees it begun at the switch to Riemann's sphere and waited for in no frame.
- The globe's first-pass target made anew on most frames of a turn: mended in part (the targets' reader has it). ensureTmpFbo keeps a target by capacity and grows it by a quarter (src/sphere-gl.js:1769-1777), and a still globe makes the size of its next fast turn (:2967).
- A print of chain-gl's own (Drops was played): a drag or Play two frames after the switch makes nothing on the card. The page's warm of that painter is early enough.
- The ball painter makes its smaller picture with the canvas and not in the stroke (src/clocks-ball-gl.js:482-490): its first drag and its first Play make nothing.
- The Clocks' three warm steps (23d8473, Fri) exist and work when the hand waits a ninth of a second; cw-01 is about the hand that does not.

## The morning's telemetry, for this area

Sunday morning's two builds, 428 episodes: the laptop 314, the iPad 76 (all from GitHub Pages, 74 on a 120 Hz clock), the Pixel 10 38.

- Of the skips the page gave a cause, shader compile and target allocation together: the iPad 68 of 433 (compile 25, allocation 43), the Pixel 10 76 of 398 (61, 15), the laptop 72 of 573 (36, 36).
- Skips in the first two seconds of an episode: the iPad 81 of the 295 that carry an event (27%), in about 9% of the episodes' time; of those 81 the page flagged 1 as a compile and 7 as an allocation. So on the iPad the skips of a beginning are mostly not what the compile counter sees: either it is blind there (cw-05) or the cause is elsewhere (cw-09, and the frame clock's reader).
- Cold-start hitches the page itself named: 53 (the laptop 41 in 37 episodes, the iPad 6, the Pixel 10 6). The worst of each: 666.9 ms (laptop, Jets of 222-infinity in the half-plane under Play, 17 programs: the cusp solver), 201.5 ms (laptop, Clocks of *442 on Riemann's sphere), 156.6 ms (iPad, the print of *2222 becomes Jets), 149.9 ms (Pixel 10, Scrolls).
- Switches over 50 ms: 9. The dearest: 579.1 ms on the iPad at 09:09:52, the Scrolls of *2222 go onto Riemann's sphere; the page counted no compile and no allocation in it (cw-03).
- A load of the home view on the Pixel 10: one episode with 39 skips in 67 frames, seven long tasks, the longest 1,476 ms; another with a longest task of 699 ms. On the laptop every load has one long task of 161 to 193 ms, one of 1,519 ms. WebKit reports no long tasks, so the iPad's loads say nothing.

## The count on the M5

Every load, whatever the view, before the first frame: the 3D figure's context (6 programs, each waited for), chain-gl's (20 programs, 34 textures of 272 MB as asked for at the iPad's size, 26 framebuffers), the pane's (5 programs, 4 textures). The home view adds the Jets' context: 24 programs before the first frame, 9 in the first three frames, 16 in the three seconds after; 52 textures, 148 MB. So at home 31 of the 55 programs linked before the first frame, and three of the four contexts, are for what the home view does not show; 80 programs are linked in its first three and a half seconds.

What a motion makes when it begins two frames after a switch (the same motion a second and a half later creates nothing, in every row):

| The switch to | The motion | Made inside the motion |
|---|---|---|
| Scrolls, Clocks of 3333 (the disc) | drag or Play | chain-gl: 1 program, waited for; 1 texture and a multisampled target, 93.9 MB; 2 framebuffers |
| Scrolls, Clocks of *532 (the globe) | drag or Play | the Clocks' own WebGL context is created; 2 programs, both waited for; 2 textures; 2 framebuffers |
| Ripples of 3333 | drag or Play | waves-gl: 2 textures, 16.8 MB; 2 framebuffers (the shutter's targets) |
| Jets of 3333 | Play | fluid-gl: 18 programs begun, 11 textures of 14.3 MB, 10 framebuffers (the lazy list and the zoom's solver) |
| Jets of 3333 | drag | fluid-gl: 3 programs begun; the other 15 and the 11 textures come in the rest after |
| Jets of 2222 onto Riemann's sphere | Play | fluid-gl: 9 programs begun, 9 textures of 25 MB, 9 framebuffers (the zoom's solver: QUEUE.md item 26's nine textures) |
| Jets of 2222 onto Riemann's sphere | drag | fluid-gl: 2 programs begun; the nine textures come in the rest after |
| Drops of 3333 | drag or Play | nothing |
| Scrolls of 2222 onto Riemann's sphere | drag or Play | nothing in the motion; in the switch's own frame a new context, 2 programs both waited for, 6 textures |
| Jets of 3333 into the half-plane | drag or Play | nothing in the motion; 2 textures at the switch |

A print that becomes Jets: 31 programs, 7 of them waited for, 35 textures of 157 MB and 35 framebuffers in the switch and its two frames. Ripples: 4 programs, 1 waited for.

## What warm(view) would have to make, painter by painter

| Painter | Made when it is first shown | warm(view) must make, before a hand can have a frame |
|---|---|---|
| The Jets on the plane and the hyperbolic plane (src/fluid-gl.js) | the context; the geometry's programs (31 linked at a switch) and 35 textures, 157 MB at the iPad's size | the moving shutter's program for the chart (the hyperbolic flow program, the plane's fast one, the Euclidean charts' own) and its two full-size targets; the zoom's solver (its programs, 9 to 11 textures); the bloom; with a cusp the cusp solver (17 programs today); with an assignment that costs time the hand's three programs; each drawn once into the kind of target it will use |
| The Jets on the sphere (src/fluid-sphere-gl.js) | 10 programs linked at creation, the cube targets | the turning globe's two shutter passes and their target; the programs still staged (bake, sync, MacCormack); the sphere's zoom solver; the program set of every MRT width the governor may choose |
| The Ripples (src/waves-gl.js) | the context and the kind's main program (4 programs at a switch) | the kind's blur program and the shutter's two targets (16.8 MB), at every size a quality can ask |
| chain-gl's prints: chains, commas, the figures, the weaves, the cells (src/chain-gl.js) | at load today: 14 programs, the vendored blur's 3, warm draws, pools of 272 MB | the band and line field programs where the print uses them; the picture's copy in linear light; the pools at this size; the pixel probe. On a sphere: the globe pass's 4 programs, the chart's 2 and Peirce's table where the chart needs them, the baked map, the first-pass target at the size of a fast turn |
| The folding painter (src/domain-gl.js) | 2 programs at load | this view's baked domain and one draw of the kind's program (today a 16 ms timer after a rest) |
| The Scrolls and the Clocks (src/clocks-view.js) | a 2D canvas at rest | hyperbolic and plane: the mesh program on chain-gl's context and the multisampled target (93.9 MB at the iPad's size). Sphere: the shutter's own context, its programs, its target and the short one (about 113 MB). Riemann's sphere of a flat surface: the ball's context, its 2 programs, the baked scroll, the cell's textures. And one rehearsal of the moving picture's script |
| The figure (src/gl3.js, src/blur3.js) | 6 programs at load, hidden | when the scissors or its tab can show it: the 6 programs, the meshes, the blur's targets at this size |
| The pane (src/vendor/motion/pattern-gl.js) | 5 programs at load, hidden | only when the commas on the disc are one tap away: its 2 programs and its blur's 3 |
| The meters (src/fidelity-gl.js) | 3 programs in the first Jets frame | in a slack task after the first picture, on the context that draws |
| Script | timers | the geometry worker when the scissors go on; the line Play follows; the scene one step ahead |

The list is pure (the plan's field), so a tool can print it for every cell and the check of cw-06 can hold each painter to it.

## The fixes, in rank

### 1. One warm(view), run by frames from the plan, in place of five warm-ups run by timers (cw-01)

- **Stands:** on main; the audit's fix 8 and QUEUE.md item 26, wider than either said
- **Where:** src/page-loop.js:1171-1185 and :783-797 (draw2's two timers, 16 ms, armed once for a key and never again); src/clocks-view.js:1460-1492 (48 ms, then 32, then 32); src/waves-gl.js:818-833 (16 ms); src/page.js:1385-1397 (Play's line, 420 ms and again every 350); src/fluid-gl-render.js:1853-1867 (the Jets' pump, in frames at rest only) and :545-555 (the zoom's solver)
- **Evidence:** Counted on the M5 at the iPad's size: a drag or Play that begins two frames after a switch makes, inside the motion, a program that is waited for and a 93.9 MB multisampled target (Scrolls and Clocks of 3333), a whole WebGL context with two programs both waited for (Scrolls and Clocks on the globe), the shutter's two targets, 16.8 MB (Ripples), and 9 to 18 programs with 9 to 11 textures (Jets under Play). The same motion a second and a half later makes none of it. Each warm-up waits on a clock: draw2's for a frame at rest (180 ms without motion) and 16 ms more; the Clocks' for three timers, about 112 ms after a rest. draw2's is armed once for a view and, if the picture moves when its timer fires, is not run for that view again; the Clocks' and the Ripples' stop for a hand and are taken up only at the next rest. Under Play no frame is at rest, so draw2's and the Jets' pump never run. draw2's timers look at disc.moving() and not at a finger that is down and still, so the work can also land under the finger just before its first move. The existing check of his notes of 11 Dec has the hand come 0.8 s after the switch, and so never sees this.
- **Change:** A pure list, the plan's field warm (src/plan-warm.js, part of r3): for a view (surface kind, print, chart, size, zoom, marks, cusps, an assignment) what its motions need: programs by key, targets by key with size, format and samples, and the script to rehearse. One runner (src/gpu-resources.js, r8) carries it out in the frames that follow the switch's first picture: all programs are begun in the switch's own task, targets are made one group a frame from the next frame on, hand or no hand, and a list that was interrupted is resumed, never dropped. The five timers go. A painter asked for something the runner has not made yet draws what its plan names as the fallback and says so in its report (r4).
- **Gain, and for which note:** His notes of 13 Dec 10:12 ("in the beginning, it was skipping"), 11 Dec 11:24 and 11:25, 9 Dec ("something needs to be pre-warmed"); QUEUE.md item 26 as far as the Jets go. What it saves on his iPad in milliseconds is not known: the census gives what is made, not what the iPad takes to make it. It is known that a 94 MB multisampled target and a context are among it.
- **Shown by:** A counting test with a stand-in for WebGL2: after warm(view) has run its frames, each motion of the plan's cell (drag, wheel, pinch, Play, a slider) creates nothing, links nothing and asks no status. And the census of cw-06 on the stepped clock with the hand at frames 1, 2, 6 and 48: zero in the motion's rows for every cell. Then his iPad: the next day's cold-start hitches and first-two-second skips beside this morning's (6 hitches, 81 of 295 skips).
- **Changes the picture:** no. Not at rest. A hand inside the first frames after a switch gets the fallback the plan names (a shorter shutter for a few frames) where today it gets a stall: his eye should see it once on the iPad.
- **Effort:** L. **Files:** src/plan-warm.js (new), src/gpu-resources.js (new), src/page-loop.js, src/clocks-view.js, src/waves-gl.js, src/fluid-gl-render.js, src/fluid-gl.js, src/page.js, src/disc.js

### 2. One program helper: a frame never asks a driver for a status it has not finished (cw-02)

- **Stands:** on main; the audit's fix 8
- **Where:** Blocking sites: src/fluid-cusp-gl.js:487 (17, one after another); src/clocks-ball-gl.js:417-426 (2; new on Sun 13 Dec, 98330b1); src/clocks-shutter-gl.js:191-199; src/clocks-mesh-gl.js:37-38; src/fidelity-gl.js:143-145 (3, in the task that draws the first Jets frame: src/page-meter.js:553-559); src/waves-gl.js:759 (the main program) and :749 (the blur, finalized in a moving frame at :949 if the timer has not run); src/sphere-gl.js:1568 (4) and :1658 (2); src/sphere-chart.js:806; src/fluid-sphere-gl.js:575-577 (10 at creation) and :552-553 (a set of 9 for each MRT width); src/fluid-gl.js:1122-1127 (the first geometry's group linked at once), :472, :486, :497, :625; src/chain-gl.js:768 (14), :1393 and :1396 (the band and line fields, at first use), :1506; src/domain-gl.js:1398-1399; src/gl3.js:476 and src/blur3.js:191 (6); src/vendor/motion/pattern-gl.js:1134-1135, src/vendor/motion/motion-60hz.js:920-922, src/vendor/zipper/render3d.js:1416. Pumps of their own: seven modules ask for KHR_parallel_shader_compile (fluid-gl, fluid-zoom-core, fluid-sphere-gl, fluid-bloom-gl, fluid-hyp-zoom-gl, fluid-gl-render, waves-gl), each with its own queue and its own rule for when it may ask.
- **Evidence:** The census counts the waits: all 6 of the figure's programs, all 5 of the pane's, 6 or 7 of chain-gl's 20, 7 of the Jets' 31 at a switch, both of the ball's, both of the globe Clocks' (those inside the first motion). In the morning's telemetry the worst cold-start hitch is a frame of 666.9 ms under Play on the laptop (the Jets of 222-infinity in the half-plane, 17 programs in the episode, a long task of 663 ms): the cusp solver's 17 serial links. Of the eight pump modules the audit counted, one more blocking site came this morning (the ball).
- **Change:** src/gpu-resources.js: program(key, spec) begins a compile and gives the program only when the driver says it is complete (or, with no such word from the driver, after the compile has been paid for at rest by the warm runner); want(keys) begins many at once so the driver overlaps them; a caller that needs one now takes the fallback its plan names. Every site above goes through it, a module a commit; the seven pumps go. The stats of the helper are the meter's source (cw-05).
- **Gain, and for which note:** Takes away every stall that is a wait for a link: the cusp's (667 ms on the laptop), the Clocks' shutter and mesh at a first motion, the meter's own three programs in the first Jets frame, the globe's and the charts' at a first view. On the iPad the gain depends on what WebKit does with the extension (not known here: see "not tried").
- **Shown by:** On the stand-in for WebGL2 whose links complete N frames later (cw-06): no frame of any cell asks LINK_STATUS, COMPILE_STATUS or a uniform's place of a program that is not complete. A unit test fails a source file outside gpu-resources.js that calls linkProgram or getProgramParameter. In the telemetry: the helper's waits per episode, zero in motion.
- **Changes the picture:** no. A layer whose program is not ready is drawn by its fallback for some frames after a first view (the fluid without its cusp patches, a turn with the shorter shutter). Each fallback is a row of the plan and is seen by the golden frames (r1).
- **Effort:** L. **Files:** src/gpu-resources.js (new), src/gl-utils.js, each GL module named above, one a commit

### 3. The ball painter of Riemann's sphere is built in the frame the chart is chosen, and no meter sees it (cw-03)

- **Stands:** new since the audit (98330b1, Sun 13 Dec 06:43)
- **Where:** src/clocks-ball-gl.js:405-438 (init: a new WebGL2 context, two programs each linked and asked at once, the scroll baked, a float texture); called from the first draw, src/clocks-view.js:1340; nothing begins it earlier
- **Evidence:** His iPad, 09:09:52: the Scrolls of *2222 go onto Riemann's sphere, and the switch takes 579.1 ms; the episode counts 0 compiles and 0 allocations, and its source reads "2d-blur". The laptop, 09:32:53: the Clocks of *442 on Riemann's sphere, a frame of 201.5 ms named a cold-start hitch, 0 compiles counted. One episode each. The census sees the context, both programs waited for and six textures in the switch's frame. In node on the Intel the script side is small beside that: baking the scroll 36.7 ms once, the cell under 4 ms. So most of the iPad's 579 ms is the card's (the context, two long shaders, the first pipelines), which is a reading and not a measurement. The skips of the iPad's episodes of the Scrolls on Riemann's sphere that morning all carry 0 ms of GPU time and a frame script of 0.2 to 0.9 ms, while the frame clock came 19 to 32 ms after the frame before: the cost of this painter is in a context nothing times.
- **Change:** First the meter (principle 10): the ball's context reports its links, its waits and its GPU time like the others (cw-05), with this switch as the test. Then: when a flat surface takes the Scrolls or the Clocks, warm(view) lists the ball's two programs and its baked scroll as one tap away (a chart of the same surface), so they are begun at rest in parallel and the scroll is baked in a slack slice; the chart's first frame draws with what is complete, or holds the plane's picture one frame more.
- **Gain, and for which note:** His note of 13 Dec 09:10 as far as the chart's opening goes (the jerk round the centre while it turns is the painter's cost each frame, another reader's). Known: 579 ms once on the iPad, 201 ms once on the laptop.
- **Shown by:** The meter first: the same switch on the stepped clock reports the ball's two links and where they were waited for. Then the census cell "the chart becomes Riemann's sphere": nothing made and nothing waited for in the switch's frame. Then the iPad: viewSwitchMs of that switch beside 579.
- **Changes the picture:** no. 
- **Effort:** M. **Files:** src/clocks-ball-gl.js, src/clocks-view.js, src/plan-warm.js (new), src/page-fidelity.js

### 4. The engines and pools of views not shown are built after the first picture, not before it (cw-04)

- **Stands:** on main; the audit's fix 7 (it said 31 programs; counted today: 31)
- **Where:** src/page.js:306 (createStage3: src/gl3.js:418, :476, :1287 and src/blur3.js:191), :360 (createDisc: src/disc.js:84, src/chain-gl.js:763-861), :420 (createPaneBridge: src/page-pane.js:19 and :29, src/vendor/motion/pattern-gl.js:1133-1196); src/disc.js:313-315 (at every change of size, for every print: chain-gl's pools, its warm draws and the domain pass); src/chain-gl.js:837 and :430 (the vendored flow blur, 3 programs and its tiers, drawn with only under ?gate=). Three places use a hidden engine as a probe: src/page.js:402 and :2148 (chain-gl's context is the test for WebGL2), the Clocks' warm (src/clocks-view.js:1462-1463), the meter's choice of a context (src/page-fidelity.js:179).
- **Evidence:** Counted: before the first frame of every view, 31 programs on three contexts (the figure 6, chain-gl 20, the pane 5), 38 textures and 31 framebuffers; chain-gl alone asks for 272 MB of textures at the iPad's size. At home the Jets draw the picture: those 31 are 56% of the programs linked before its first frame, and the 272 MB stand beside the Jets' own 148 MB. The pane serves one print on one chart (the commas on the disc). The figure is shown only with the scissors on a wide window or on its own tab.
- **Change:** Each engine is made on first need, and warmed before that by the runner of cw-01 after the first complete picture: the figure when the scissors or its tab can show it, the pane when the commas are chosen, chain-gl's pools when a print it draws is one tap away. src/disc.js:313-315 prepares pools only for the painter the plan names. The three probes ask the device profile (src/device-profile.js) instead of a hidden context. The vendored flow blur is made on the first frame that has ?gate=.
- **Gain, and for which note:** The load: his notes on slow first renders (13 Dec 09:04 is the laptop's x; how much of it is this is not known). Memory at the iPad's size: about 270 MB less asked for on the Jets and the Clocks. The Pixel 10's load episodes (39 skips in one, long tasks to 1.5 s) are the place to look for the gain; the split of that time between script and card is not known.
- **Shown by:** The census at load, as a check on the stepped clock: before the first frame only the shown painter's context exists; the count of programs and MB by context is written to the ledger for each of the contact sheet's views. A still of the first frame of every print before and after (the contact sheet). On the phone: the home view's first episode, its long tasks and skips, beside this morning's.
- **Changes the picture:** no. The first picture must be the same; the first opening of the figure or the pane happens later than today and must be warm by then (the scissors' first press is the case to look at).
- **Effort:** M. **Files:** src/page.js, src/gl3.js, src/blur3.js, src/page-pane.js, src/disc.js, src/chain-gl.js, src/page-fidelity.js, src/clocks-view.js, src/device-profile.js (new)

### 5. The compile meter counts links, not waits, and four of the page's contexts are outside it (cw-05)

- **Stands:** on main; by principle 10 this is the first commit of the area
- **Where:** src/gpu-monitor.js:162 (it wraps linkProgram: a program begun in parallel counts as "compiled" in the frame that began it, and the frame that later waits for it counts nothing); src/page-fidelity.js:394-437 (only the Jets' and chain-gl's monitors and the Ripples' own count are read; the Clocks' shutter, the ball, the figure and the pane report 0); src/skip-log-format.js:656 (a skip is put down to shaderCompile by that count)
- **Evidence:** The 579 ms switch on the iPad and the 201 ms frame on the laptop (cw-03) carry 0 compiles. Of the iPad's 81 skips in an episode's first two seconds, 1 is flagged as a compile. On the Pixel 10 one load is flagged 39 times. The week's "2,346 shaders compiled inside episodes" on the iPad counts programs begun, most of them without a wait, so it says how busy the pumps are and not how often a frame stalled.
- **Change:** The helper of cw-02 is the one source: for every context, programs begun, programs waited for (a status asked before completion, or any status where the driver gives no completion), and the milliseconds inside those calls. An episode carries waits and waitMs by context; shaderCompile means a wait in that frame. Until cw-02 lands, the same three numbers can be had by wrapping getProgramParameter beside linkProgram in src/gpu-monitor.js and giving the Clocks' two contexts and the figure a monitor.
- **Gain, and for which note:** No frame faster by itself. It makes cw-01 to cw-04 measurable on his devices, and it stops the daily page from blaming compiles where none stalled, or missing the ones that did.
- **Shown by:** A canary (r5): a planted wait of 80 ms on each context is counted as one wait of about 80 ms on that context and one shaderCompile skip; a program begun and finished in parallel with no wait counts none. See it fail on a copy that counts links.
- **Changes the picture:** no. 
- **Effort:** S. **Files:** src/gpu-monitor.js, src/page-fidelity.js, src/skip-log.js, src/skip-log-format.js, src/clocks-shutter-gl.js, src/clocks-ball-gl.js, test/gpu-monitor.test.js

### 6. The ruler: a hand that comes at once, Play, and a stand-in for the driver's compile (cw-06)

- **Stands:** on main; QUEUE.md item 26 (the check fails 12 of 21 runs)
- **Where:** tools/check.mjs:27657-27707 (the first turn is read 48 frames, 0.8 s, after the switch; a drag only; marks off); tools/lib/stepped-page.mjs:34-38 (the stepped clock hides KHR_parallel_shader_compile, so the census and the budget measure the blocking paths that no device of his runs); tools/lib/frames.mjs:124-133 (programs are counted when linked, waits are not; the other clock leaves the real driver in, so when a link completes depends on the machine: the flake)
- **Evidence:** The reader's census (perf/cwb_census.mjs) is the same count with the hand at frame 2: it finds in 7 of 10 cells what the check at 0.8 s cannot. Its drag run and its Play run give the same numbers for the same work (93.9 MB twice, 2 programs twice), on a loaded machine, because it counts and does not time.
- **Change:** In tools/lib/stepped-page.mjs a stand-in for the extension: a program's completion says true K frames after its link (K from the cell's seed, 0 to 12), and a status asked earlier is counted as a wait. The first-turn section takes its cells from the plan (r3) and plays each with the hand at frames 1, 2, 6 and 48, as a drag, a wheel, a pinch, Play and, with the scissors on, a slider. It fails on anything made or waited for in the motion's frames, never on milliseconds.
- **Gain, and for which note:** QUEUE.md item 26's "done when" (twenty runs alike) becomes reachable: the check no longer depends on how fast the mini compiles. It is the proof for cw-01, cw-02 and cw-08.
- **Shown by:** Two runs of one build give the same table. Spoiled copies: one that puts a 16 ms timer back before a warm, one that asks LINK_STATUS in a frame; each must fail by name.
- **Changes the picture:** no. 
- **Effort:** M. **Files:** tools/lib/stepped-page.mjs, tools/lib/frames.mjs, tools/check.mjs, test/check-baseline.json (the integrator's)

### 7. The cusp solver compiles its 17 programs one after another in the frame that first shows a cusp (cw-07)

- **Stands:** on main, unchanged since the audit (moved: src/fluid-cusp-gl.js:481-487, src/fluid-gl.js:1277-1297 and :1707-1709)
- **Where:** src/fluid-cusp-gl.js:481-487; made from setDomain, src/fluid-gl.js:1707-1709
- **Evidence:** The morning's telemetry, the laptop: the Jets of 222-infinity in the half-plane under Play, 17 programs in the episode, one frame of 666.9 ms, a long task of 663 ms; its slow note reads "its script began 664.0 ms late". The audit found that some of the 17 serve rare paths only (the two syncs, the shift, the seep); that was not read again here.
- **Change:** Through cw-02's helper: all begun at once when the surface is chosen (warm(view) lists them for a surface with a cusp, and for one a slider can bring to a cusp); the solver says "not ready" until they are complete, and the parent draws without the cusp patches meanwhile, as it already does where there is no solver. A program that only a rare path uses is made when that path first asks.
- **Gain, and for which note:** The 667 ms frame on the laptop. No cusped Jets episode from the iPad or the phone is in the morning's data.
- **Shown by:** The census cell "a surface with a cusp is opened under Play": no wait in any frame. Golden frames of the cusped views after the solver is ready: none differ.
- **Changes the picture:** yes. For the frames until the solver is ready the ink near a cusp is the parent grid's (coarser). His eye must say whether that beginning is acceptable.
- **Effort:** S. **Files:** src/fluid-cusp-gl.js, src/fluid-gl.js

### 8. The Jets' zoom solver is made "at idle", and idle includes Play and the frames a hand has just left (cw-08)

- **Stands:** on main; QUEUE.md item 26, the Jets
- **Where:** src/fluid-gl-render.js:497-501 (shouldDeferColdChild asks pollReady in any frame the child is wanted), :545-555 (warmIdleChild) and :557-575; src/fluid-zoom-core.js:434-444 and :364-368 (once the programs are complete, all the targets are made in one frame) and :295-308 (one group a frame on a touch device)
- **Evidence:** Counted: with Play two frames after the switch, 9 programs, 9 textures of 25 MB and 9 framebuffers are made inside Play on Riemann's sphere of 2222, and 18 programs with 11 textures of 14.3 MB on the disc of 3333; with a drag the same work waits and lands in the rest just after it. QUEUE.md has the same nine textures from the mini: between the 10th frame and the 45th by the clock, one time in six later.
- **Change:** The solver is on warm(view)'s list for a view whose zoom can call it: its programs begun with the view's own, its targets made in the frames after the first picture one group a frame on every device, before a hand is likely and never all nine in a frame that moves. Under Play from the first frame the runner still makes one group a frame (it is the only time there is), and the plan says so.
- **Gain, and for which note:** QUEUE.md item 26's first half. The cost of making 25 MB of targets in a moving frame on his iPad is not known; that it happens there is.
- **Shown by:** cw-06's check, the Jets' cells: nothing made in the motion's frames with the hand at frame 6 and later; with Play at frame 2, at most one group in a frame.
- **Changes the picture:** no. 
- **Effort:** M. **Files:** src/fluid-gl-render.js, src/fluid-zoom-core.js, src/fluid-gl.js

### 9. His note of 10:12: on the laptop half the presses of Play are followed by a skip within 0.3 s, with nothing compiled and nothing made (cw-09)

- **Stands:** new; cause not known
- **Where:** Not placed in the code. The frames: the laptop, 10:12:13, the Pebbles of *237 on the disc (the only device that reported in those minutes). Suspects read and not proven: what a press changes outside the frame's script, that is the control pane's own style, layout and paint over the picture (his thought of 09:20), the address written 350 ms after a move (src/page.js:1739-1752), Play's warm re-armed every 350 ms (src/page.js:1385-1397), the meter's looks (src/page-meter.js:169)
- **Evidence:** The morning's traces hold 26 presses of Play on the laptop: 13 are followed by a skip 55 to 287 ms later, where 3% of all 0.3 s stretches of its Play episodes hold a skip (67 of 2,180); 2 have a skip in the 0.3 s before. In those 13 frames the script took 0.3 to 1.9 ms, the frame clock came late (33 to 41 ms after the frame before, in the ones read), and one of the 13 was flagged as a compile or an allocation. On the iPad: 16 presses, none followed by a skip within 0.3 s (its Play episodes hold a skip in 7% of such stretches). So this is the laptop's, it is not a compile and not a target, and the fixes above do not answer it: something outside the frame's script takes the time, on the main thread between frames or on the card.
- **Change:** Measure before any change: a trace of Chrome on the M5 (the stepped clock of r11, which times the page's tasks outside the frame too, and one real-time trace) of a press of Play on the Pebbles of *237 at his laptop's size, read for what runs between the press and the late frame. Then the fix goes where the trace points; if it is a task of the page's, it becomes a row of the plan's slack work with a budget.
- **Gain, and for which note:** His note of 13 Dec 10:12 ("skips at the beginning, then is good"), and his thought of 09:20 about the pane if the trace points there. Not known until the trace is read.
- **Shown by:** r11's clock over 60 frames from a press of Play, every task timed, and one real-time trace with the pane shown and hidden: the late frame's cause is a named task, a paint or a GPU wait. Then the telemetry: presses of Play followed by a skip within 0.3 s (13 of 26 on the laptop this morning, 0 of 16 on the iPad).
- **Changes the picture:** no. 
- **Effort:** S to find, unknown to mend. **Files:** tools/perf/stepped-cost.mjs (the measure), then as the trace says

### 10. A print that becomes Jets links 31 programs and makes 35 textures in the switch and its two frames (cw-10)

- **Stands:** on main
- **Where:** src/fluid-gl.js:1089-1163 (ensure2DResources: the first geometry's group is begun and linked at once at :1122-1127, the sparks' programs at :1146, eight targets at :1149-1156, the pipelines' warm draws at :1160); the meter's three programs join in the same task (src/page-meter.js:553-559)
- **Evidence:** Counted: 31 programs (7 waited for), 35 textures of 157 MB, 35 framebuffers. His iPad, 09:17:39: the print of *2222 becomes Jets, the switch takes 154.5 ms and is named a cold-start hitch of 156.6 ms. The laptop's 20 such switches: 7.8 ms in the middle, 44 at most. One iPad episode.
- **Change:** From a view whose print list has the Jets, warm(view) begins the Jets' programs for that surface's geometry at rest (the context exists once any Jets view was seen; before that, the programs can be begun after the first picture, the targets not). The switch then links what is complete and makes its targets; the meter's attach moves to a slack task (the audit's proposal, still open).
- **Gain, and for which note:** The 155 ms switch on the iPad, in part: how the time splits between the links, the 157 MB and the warm draws is not known.
- **Shown by:** The census cell "the print becomes Jets" after a rest on another print: programs waited for in the switch, zero. The iPad's viewSwitchMs for that switch beside 154.5.
- **Changes the picture:** no. 
- **Effort:** M. **Files:** src/fluid-gl.js, src/fluid-loop.js, src/page-meter.js, src/plan-warm.js (new)

### 11. Boot once on the iPad: the reload for 120 Hz comes after everything has been built (cw-11)

- **Stands:** on main; the audit's fix 6. **Decided** by his word of Mon 14 Dec 2026 (*"sure"*): at the page's own rate the boot flip stops (below). To build after the refactor's last landing
- **Where:** src/page.js:2156 (coiCtrl.init() is the last line of the boot) and :2130-2137; src/vendor/motion/ios-120hz.js:402-428 and :82-99 (the flip at boot does not ask allowAutoRelock, the rule the tab-return relock follows: only when the rate is native); src/orbiflow-coi-sw.js (the service worker fetches the address as given, with its fresh n=)
- **Evidence:** All 76 of the iPad's episodes this morning came from GitHub Pages, where the flip applies, and 74 ran on a 120 Hz clock. A load builds four contexts and links 55 programs before its first frame (the census); a visit that flips does that twice. How many of his visits flip is not in the telemetry: a boot is not metered.
- **Change:** Decide before anything is built: the probe for the service worker and the decision move to the top of src/page.js (after the frame clock's import), so a visit that will reload builds nothing first. The service worker fetches the address without n and coi, which the first load has just cached. Whether the boot flip should stop while the page holds 60 Hz by default is his to say (it waits under "His to decide"); npm run test:120hz, check 12, expects the flip.
- **Gain, and for which note:** One build of the page instead of two on each fresh visit from his iPad on GitHub Pages. In seconds: not known until a boot is metered on the device.
- **Shown by:** The boot metered first: an episode field for the time from navigation to the first picture and whether the visit flipped. Then that number on the iPad before and after.
- **Changes the picture:** no. 
- **Effort:** M. **Files:** src/page.js, src/vendor/motion/ios-120hz.js, src/orbiflow-coi-sw.js, tools/jitter-120hz-check.mjs
- **Decided, Mon 14 Dec 2026.** His answer to the audit's question: *"sure"*. At the page's own rate (60 Hz, the default) the boot flip stops; an address that asks for the screen's rate still flips. That is the rule the tab-return relock already follows (src/page.js:2262 at `1518f47`), so one predicate then governs both flips (principle 6). A fresh visit builds the page once, unisolated, on the clock the tab has. To build after the refactor's last landing; read every line again then, and if the controller's decision has moved into `src/device-profile.js` or a `src/plan-*.js`, the rule goes there as one more input.
  1. **The boot metered first**, in a commit of its own: an episode field with the time from navigation to the first picture, whether the load flipped, `crossOriginIsolated`, the clock read from beats at rest (not while the boot compiles), the timer's grain, and the raw `transferSize` and `encodedBodySize` (null when unknown). The load that leaves for a flip posts an episode as it goes: mark it (`boot.leaving`, set in `beforeNavigate`) or send no boot record from it. `verifyLandingMeta` rebuilds the flip's meta with four fields and writes it back at once (src/vendor/motion/ios-120hz.js:107-126, :243), so a start time kept for the landing must be read from the raw meta first.
  2. **The gate:** `shouldAutoUnlockOnLoad` (src/vendor/motion/ios-120hz.js:71-99) takes `allowed` as its first test, and `init()` (:399-408) passes the page's `allowAutoRelock()`. The probe, the service worker, `flip()`, the tab-return relock and `orbiflow.coi()` stay as they are. The exception holds for `?rate=native` and `?mrate=` in the query only: `#mrate=native` is lost from the address before a flip (src/page-address.js does not carry it), so restrict the exception to the query or carry `mrate` in the address. If the refactor's take-out sw-15 (the word `mrate` and the `auto120` mode) lands first, follow the pacer's own `native()` (src/vendor/motion/motion-60hz.js:319) rather than `rate === 'native'`.
  3. **The visits that still flip** hit the copy the first load cached: the service worker fetches the address without `n` and `coi`, as written above.
  4. **Checks:** a unit test of the controller over agents (CriOS, FxiOS, EdgiOS, Safari, a desktop), hosts (GitHub Pages, the Spacesheep frame), addresses (none, `?rate=native`, `?mrate=native`, `#mrate=native`, `?coi=1`, `?coi=0`) and tab states. Check 12 of `tools/jitter-120hz-check.mjs` says the opposite at the default rate: no flip (assert `flipping === false` and no nonce or `expectedCoi` in `localStorage['orbiflow_coi_meta_v1']`, waiting more than 3.5 s or stubbing `location.replace`, since a flip may wait 3 s for its worker), and the flip at `?rate=native`. The one-account check gets a row of whole-millisecond timers at 120 Hz: a fresh tab that does not flip runs a 120 Hz clock with coarse timers, the case this makes common. Golden frames show no difference: no picture code changes.
  5. **Compare inside one build and one period** (LESSONS.md, section 3), not one build against the next: `?coi=1` loads today's page (isolated, 60 pictures a second, no double boot where the worker is registered) beside plain loads, split by the episode's actual `crossOriginIsolated` and the clock read at rest. `?rate=native` is not today's page: it also draws every refresh. Keep that build free of other changes to the boot (cw-16 moves the boot's time too).
  6. **On his iPad:** Play at ×4 first, since views that play may read worse at a 60 Hz clock (`tools/pacer-beats.mjs`: one drawing of 18 ms a frame loses 131 pictures in 20 s at 60 Hz), then the views of his notes. At a 60 Hz clock WebKit's blind zone for a frame begun late is twice as wide (mr-01), so lower counts alone prove nothing (principle 10). The daily jerk page reads `hz` and `pacerDiv` from each episode: say on it the day this ships, so the step is not taken for a regression or a gain. By the page's own reading of the clock (12 to 15 Dec), his iPad's Chrome already ran 59% of its frames at 60 Hz and the rest at 120 Hz; that reading takes the clock from the beats, so a heavy view on a 120 Hz clock can be counted at 60.
  7. **Risks to watch:** a reload or a "New version" press in a long-lived tab now rebuilds every context in the same web-content process, where a flip gave a fresh one, so record WebGL context losses and tab kills on loads that did not flip; nothing resets the clock at a load any more, so a tab held at 60 Hz stays there (a tab switch does it, and perhaps the catalogue's Web Animations glide, src/famous.js:915); on his iPad a registered worker still starts for every navigation in its scope (src/orbiflow-coi-sw.js:18-35), so his boots pay a worker start a fresh visitor does not.
  - **Answers:** REQUESTS.md, his answer of Mon 14 Dec 2026 to the audit's "His to decide" (1). Ends with "Waiting for his look" on the iPad in Chrome: Play at ×4, then a fresh visit that loads once.

### 12. The script's half of warm: the geometry worker starts at the first slider frame, Play's line waits 420 ms, and a first turn runs code for the first time (cw-12)

- **Stands:** on main; QUEUE.md item 26, the second half, and the audit's worker finding
- **Where:** src/page-loop.js:665 (geoWorker.warmUp() inside the first fast-collar frame of a slider); src/page.js:1385-1397 and src/play-controller.js:659-663 (the line Play follows is found 420 ms after a rest, 350 more each time a hand is there; a press before that finds it in the press); src/clocks-view.js:1476-1479 (the rehearsal of the moving picture is the third timer step, and only where a mesh is laid)
- **Evidence:** QUEUE.md item 26: on Peirce's chart of *532 the third frame of the first turn takes 13 to 22 ms of script where the second turn's dearest takes 5 to 10, with nothing made on the card. The worker's source is 193 kB (the build's log), parsed when the first slider frame asks for it.
- **Change:** warm(view) has a script list beside its GPU list: the worker is started when the scissors go on (the sliders exist only then); Play's line is found in the first slack after the first picture and after each stop; each painter with a moving path of its own gives a rehearse() that the runner calls once for a surface, chart and size. All of it through the loop's slack scheduler, so r11's clock times it.
- **Gain, and for which note:** The first slider frames, the first press of Play after a switch, and item 26's Peirce case. Not measured here.
- **Shown by:** cw-06's check keeps its second rule (no frame of the first turn 8 ms dearer than the second turn's), read in the thread's own time; add the first slider drag and the first press of Play to its motions.
- **Changes the picture:** no. 
- **Effort:** M. **Files:** src/page-loop.js, src/page.js, src/play-controller.js, src/clocks-view.js, src/geo-worker-client.js, src/plan-warm.js (new)

### 13. The Jets' idle list compiles five programs that only a flag-off path uses (cw-13)

- **Stands:** on main, unchanged since the audit (moved: src/fluid-gl.js:429-441)
- **Where:** src/fluid-gl.js:429-441 (splatVelP, splatDyeP, clearP, seepDyeP, displayHP, the last a shader of over 500 lines); used at src/fluid-gl-step.js:343-344, :976, :1048 and src/fluid-gl-render.js:1761 only where fluid.batchSplat, fluid.fusePasses or fluid.fastShutter is off (all three default to on, src/fluid-gl.js:75-77)
- **Evidence:** Read. The census sees 15 to 18 programs begun after each Jets switch, at rest or under Play.
- **Change:** Each entry gets the "when" the hold's entries already have: begun at idle only where its flag is off, made on first ask otherwise.
- **Gain, and for which note:** Five compiles fewer in the seconds after every Jets view opens, on the same driver threads the view's own programs wait for. Small.
- **Shown by:** A unit test on the stand-in: with the default flags the idle list begins none of the five. The census row "the rest between": 5 programs fewer.
- **Changes the picture:** no. 
- **Effort:** S. **Files:** src/fluid-gl.js

### 14. The Ripples' shutter targets are made at the size of the quality in force, so a change of quality in motion makes new ones (cw-14)

- **Stands:** on main
- **Where:** src/waves-gl.js:941-951 (the target's size is the canvas times 1, 0.84 or 0.72 by tier) and :780-807 (a pool of four); the warm at :808-833 makes only the size of the moment
- **Evidence:** Read; the census sees the two targets (16.8 MB) made in a motion that begins before the 16 ms timer. The targets' reader has the general rule (by capacity).
- **Change:** One pair at the full size, drawn into a part of it at a lower quality (a viewport and a texel scale), made by warm(view).
- **Gain, and for which note:** No allocation at a change of quality on the Ripples and the prints that share its painter. Not measured.
- **Shown by:** Counting test on the stand-in: sixty moving frames across two changes of tier create no texture.
- **Changes the picture:** no. 
- **Effort:** S. **Files:** src/waves-gl.js

### 15. On the globe a turn of the Scrolls or the Clocks sends a whole canvas to the card every frame (cw-15)

- **Stands:** found on the way; it is the Clocks' reader's
- **Where:** src/clocks-shutter-gl.js:265-285 (texImage2D of the overlay, or of the source canvas where no mesh is laid), from src/clocks-view.js:1421-1436
- **Evidence:** Counted at the iPad's size on *532 with the marks as the address leaves them: about 19.7 MB a moving frame (976 MB over the second drag's frames, 563 MB over the second Play's), the second motion like the first.
- **Change:** For the Clocks' reader: send the overlay only when it changes, or draw the marks in the shutter's own pass.
- **Gain, and for which note:** Not this area's. src/clocks-mesh-gl.js:1-3 says what a whole-canvas upload costs WebKit.
- **Shown by:** The census's byte count for a turn on the globe.
- **Changes the picture:** no. 
- **Effort:** M. **Files:** src/clocks-shutter-gl.js, src/clocks-view.js

### 16. The script as a file of its own, cached by the browser (cw-16)

- **Stands:** allowed since his word of Mon 14 Dec 2026, *"yes, modify the doctrine to allow this and can do this in the future"* (his answer to the audit's question whether the page may ship its script as a second, cached file). `AGENTS.md`, "Website delivery", says what the change must keep. Not built.
- **Where:** tools/build.mjs (the template's script slot and the checks that refuse a second `<script>` and any `<script src>`), src/page.template.html:211 (the script, last in the body), src/orbiflow-coi-sw.js, the publish to both hosts, and every tool that loads the built page (51 files under tools/ name `docs/index.html`, and the `git archive` that carries the build to the Intel for a device run).
- **Evidence:** The audit timed it ([docs/reports/faster-and-leaner/](../faster-and-leaner/), section 4, the load's table J; headless Chrome on the loaded mini): the inline script, 3.68 MB, is compiled on the main thread at every visit, 69 to 75 ms; as a script file the browser had cached, later visits compiled it in about 1 ms, and the longest task of the boot fell from 461 to 249 ms (medians of 12 later visits). A first visit gains nothing: in that run its first full-size draw came later, 1,506 ms against 699, with a wide spread.
- **Change:** `npm run build` writes `docs/app.<hash>.js`, its name a hash of its content, beside `docs/index.html`, which loads it with one `<script src>` where the inline script is now (the end of the body, not deferred, so the order of the boot is unchanged). `window.__ORBIFLOW_BUILD__` is still set inside the script. The build's checks allow exactly that one same-origin file and still refuse anything else. The service worker passes it through with the isolation headers (a same-origin script passes `require-corp`). Both hosts get the page and its script together (the Spacesheep space with `keep_others: true`). The previous builds' script files stay in `docs/` for a while, since GitHub Pages lets a browser keep `index.html` for 600 s and a page cached that long names its own build's script. Every tool that loads the page loads the split page, as it ships.
- **Gain, and for which note:** about 70 ms of main thread at every visit after the first, on an M-class Mac in Chrome; on the iPad's WebKit unmeasured. No note of his asks for it; the audit found it.
- **Shown by:** a boot measured before and after (navigation to the first picture, and the boot's longest task), on the laptop and on the iPad; the unit suite and the browser checks on the split page, on both hosts.
- **Changes the picture:** no.
- **Effort:** M. **Files:** tools/build.mjs, src/page.template.html, src/orbiflow-coi-sw.js, the tools that serve the built page, AGENTS.md (its publish lines)

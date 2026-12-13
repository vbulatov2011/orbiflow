# The script of a frame of the Scrolls and the Clocks: where it goes, and fifteen fixes by rank

Read at `df5c945 (main, Sun 13 Dec 2026)`. Nothing in the repository was changed. The list as data: `scrolls-clocks-script.json` beside this file; the counting scripts and their output: `sc/`.

## What is known and what is not

**Ran** (node on the Intel Mac, a few seconds each, one thread):

- perf/sc/scene_walk.mjs: the page's scene walk for the marks, 40 moving frames, at the iPad Chrome window (1376x894) and half of it; counts and CPU time on this Mac (node, process.cpuUsage)
- perf/sc/clocks_frame.mjs: 120 moving frames through createClocksView with a stand-in for WebGL2 and for the 2D canvas (18 cases); counts, bytes handed to bufferData, CPU time on this Mac; output in perf/sc/clocks_frame.out
- perf/sc/walk_cache.mjs: clockCopies on four flat surfaces, made anew against the kept table, 60 walks each
- perf/sc/e_scene.mjs: the flat scene's size at three radii
- five node --cpu-prof runs of 600 frames of single cases; top functions in perf/sc/prof.out

**Read these with care:**

- Every time is CPU time of node on the Intel Mac under an unknown load: read the ratios and the counts, not the milliseconds. Nothing was timed on his iPad, his phones or the M5.
- The stand-in counts calls and bytes; it rasters nothing and has no GPU. The cost of filling and stroking a 2D path, of a texture upload and of every shader is not in these numbers.
- The stand-in camera goes to and fro (30 frames each way). A first run that went one way for 140 frames made the walk under a colouring look 2.7 times dearer: the stand-in never stands a far picture on a nearer tile, as the page does. That run was thrown out.
- The half-plane walk 'today' is modelled with the least band reach the pane reports (maxR 0.4). The pane's real figure for the Scrolls was not read; a larger one walks more.
- The size under which a mark is not drawn (11.25 px to a unit, pattern.js:1169 and test/uhp-cull.test.js:414) was not found in the painters themselves.
- How many scrolls his 333 view held is not known: the plane was counted at 60 and at 25 px to a unit (203 and 1070 scrolls).

**Not tried:** any browser; any device; the M5; the stepped ruler (tools/perf/stepped-cost.mjs); the telemetry's episodes of this morning; Peirce's square, the stereographic chart, the projective disc, the ring and the log-polar chart in motion; a phone's size (under 1 MP the globe takes the 2D canvas and an upload by design).

## One moving frame, by chart

- **disc, half-plane, Klein (H) and the plane (E).** draw2 (page-loop.js:593) -> the scene for the marks unless marks are off (page-loop.js:985-1005, page-scene.js:299) -> disc.draw (disc.js:509) -> chainGL.blurCanvas2D({paintMesh}) when the shutter is open and the frame travels 1.5 px or more (disc.js:866, chain-gl.js:1583-1608) -> clocksView.paintMesh -> prepare(size, mesh) (clocks-view.js:464: the walk, then every copy laid anew) -> drawClockMesh (clocks-mesh-gl.js:119: the triangles built on the CPU, two bufferData) -> the marks into the same target -> a copy pass -> the shutter. Otherwise the 2D canvas: disc paints the marks in 2D, then sync() -> draw() -> prepare(size) with Path2D -> paint on the Clocks' own canvas (clocks-view.js:1350-1365).
- **Riemann's sphere (E).** draw2 -> the flat scene -> disc.draw paints the marks in 2D on #c2 at every frame (disc.js:775-779, euclid-draw.js:314) -> sync() -> drawBall -> clocks-ball-gl.js draw(): the cell's picture and its mipmaps, then one pass over every pixel of the ball in up to 7 moments. The script is short; the work is the GPU's.
- **the globe (S).** draw2 (S branch, page-loop.js:680-797) -> disc.draw paints marks and rim in 2D on #c2 unless marks are off (disc.js:618-636) -> sync() -> sphereShutter (clocks-view.js:1373) -> at 1 MP or more shutter.blur({paintMesh, overlay}) -> prepare(size, true) -> the mesh built point by point on the sphere (clocks-mesh-gl.js:291-366) -> #c2 uploaded as a texture when marks or names show (clocks-shutter-gl.js:275) -> the shutter's pass or two.

## The counts

The scene the page walks for the marks, a moving frame (the iPad Chrome window, 1376 by 894; CPU of this Mac):

| surface, chart | copies walked today | cones or corners | CPU ms | by the marks' rule | cones or corners | CPU ms |
|---|---|---|---|---|---|---|
| 3333, half-plane | 3,080 | 387 | 7.3 | 549 | 61 | 2.7 |
| 237, half-plane | 27,083 | 7,910 | 15.8 | 4,311 | 1,265 | 1.6 |
| *237, half-plane | 27,062 | 9,841 (and 38,658 segments) | 37.0 | 4,313 | 1,260 (6,882) | 8.4 |
| 2223, half-plane | 8,921 | 2,122 | 6.6 | 1,618 | 338 | 1.3 |
| 3333, disc | 1,501 | 256 | 3.0 | 743 (a least scale of 8 px) | 104 | 2.4 |
| 237, disc | 13,571 | 5,320 | 6.0 | 6,571 | 2,075 | 1.8 |
| *237, disc | 13,565 | 5,323 (18,856) | 14.1 | 6,582 | 2,074 (7,870) | 3.6 |

One moving frame through the Clocks' own view (a stand-in for WebGL2 and the canvas; 120 frames):

| case | copies walked | scrolls, dots | walks in 100 frames | handed to WebGL | 2D path calls, canvas calls | CPU ms (worst) |
|---|---|---|---|---|---|---|
| 3333 disc, mesh, fast | 1,724 | 142, 1,117 | 17 | 452 KB | | 4.6 (21) |
| 3333 disc, mesh, slow | 1,711 | 132, 1,099 | 0 | 454 KB | | 2.6 (9) |
| 3333 disc, 2D canvas | 1,712 | 129, 1,099 | 0 | | 16,093, 4,523 | 1.4 (7), raster not counted |
| 3333 half-plane, mesh, fast | 1,105 | 79, 574 | 33 | 312 KB | | 3.1 (15) |
| 237 half-plane, mesh, fast | 2,400 (the cap) | 355, 1,122 | 53 | 1,129 KB | | 5.1 (13) |
| 333 plane, 203 scrolls, mesh, 24 px a frame | 524 | 203, 0 | 33 | 9 KB | | 1.3 (9) |
| 333 plane, 1070 scrolls, mesh, 24 px a frame | 2,106 | 1,070, 0 | 33 | 29 KB | | 1.8 (16) |
| 333 plane, 203 scrolls, 2D canvas | 519 | 202, 0 | 1 | | 17,593, 17,803 | 2.6 (9), raster not counted |
| 333 plane, 1070 scrolls, 2D canvas | 2,102 | 1,071, 0 | 1 | | 93,157, 94,236 | 8.7 (26), raster not counted |
| 3333 disc, mesh, fast, a colouring of three | 1,720 | 142, 1,117 | 13 | 684 KB, one draw | | 3.6 (37) |
| 3333 half-plane, mesh, fast, a colouring of three | 1,105 | 79, 574 | 30 | 430 KB, one draw | | 2.2 (11) |
| 3333 disc, the Clocks, mesh, fast | 1,724 | 142, 1,117 | 17 | 340 KB | | 2.4 (17) |
| 532 globe, own shutter | 60 | 35, 0 | 0 | 339 KB | | 3.0 (9) |
| 332 globe, own shutter | 12 | 8, 0 | 0 | 340 KB | | 4.0 (10) |

Where the script goes (node --cpu-prof, 600 frames, self time):

- **3333, half-plane, mesh:** the walk 33% (look 12.9, clockCopies 11.0, wanted 2.8, mul3 1.9); the laying 26% (prepare 9.0, put 5.1, projectInto 4.9, at 3.6); the building 18% (vertex 7.5, band 6.0, edge 3.7); the collector 4.6.
- **333, plane, mesh:** the walk 47% (look 22.1, clockCopies 15.7, wanted 3.6, pop 2.9, above 2.7); prepare 13.9; the collector 6.5.
- **332, globe:** normVec 24.7, ptSphere 18.4, its closure 17.3, band3D 9.3: 70% in the band's points on the sphere.
- **333, plane, 2D canvas:** smoothRun 55.1, smoothAll 8.0, prepare 9.6.

A flat walk made anew against one with the kept table (60 walks, the same copies both ways): 333 4.13 against 0.67 ms; *442 1.11 against 0.34; 2222 1.08 against 0.36; 632 1.13 against 0.34.

## The fixes, by rank

### 1 · SC1 · With marks shown (the default) the Scrolls and the Clocks walk the whole scene for the marks at every moving frame, five to six times more of it in the half-plane than the Jets do

- **Where:** src/page-scene.js:366 (marksOnly asks fluidy(), which the scroll prints are not; also :331 and :388); src/page-loop.js:973 and :985-990 (simpleMovingScrolls needs the marks off); src/pattern.js:1168-1176
- **Evidence:** Read: marksOn() is true by default for both prints (page.js:224); simpleMovingScrolls needs !needMarkUnitsNow, so with marks on buildSceneForCurrent runs at every frame; in it fluidOn and marksOnly are asked of fluidy(), false for these prints, so the half-plane's walk takes the reach of 'a print without bands' (1.6) and the disc's ends at 0.65 px to a unit. Counted (perf/sc/scene_walk.mjs, 40 moving frames, the iPad window): 3333 half-plane 3080 copies and 387 cones a frame against 549 and 61 by the Jets' rule; 237: 27,083 and 7,910 against 4,311 and 1,265; *237: 27,062 copies, 9,841 corners, 38,658 segments against 4,313, 1,260, 6,882; CPU on this Mac 7.3 against 2.7 ms (3333), 15.8 against 1.6 (237), 37.0 against 8.4 (*237). In the disc, ending the walk at 8 px to a unit instead of 0.65 halves it: 3333 1501 to 743 copies, 237 13,571 to 6,571. Every cone found is then sorted by feature (disc.js:654-655) and handed to the marks' GL pass (chain-gl.js:1609-1626).
- **Change:** A pure rule in the plan (src/plan-*.js): 'the scene serves the marks alone' for every print that has no bands of its own (the Jets, the Fluid, the Scrolls, the Clocks). page-scene.js asks it in place of fluidy() at :331, :366 and for scaleCull at :388, so the half-plane takes marksOnly and the disc a least scale by the marks' own size. Later (SC14) the marks are read off the Clocks' own walk and the second walk goes.
- **Gain, and for which note:** His note of 08:56 (the half-plane, several skips a second, 45) and the telemetry's 30 skips in a thousand for the Scrolls there; 08:53 and 08:55 on hyperbolic surfaces. In the stand-in the marks' walk was as much script as the Clocks' own frame on 3333 (3.1 to 7.3 ms against 3.1) and three times it on 237. What it is on the iPad is not known.
- **Shown by:** A counting test beside test/uhp-cull.test.js:386 (copies and cones a frame for a scroll print, and every mark of 11.25 px or more still there); golden frames of scrolls-3333-uhp and clocks-237-uhp in motion, the same before and after; then the stepped ruler and the build's skips for 'scrolls, uhp' set beside this morning's.
- **Changes the picture:** no. None if no mark under 11.25 px to a unit is drawn today, which the Jets' walk already assumes and which was not read in the painters: the golden frames decide. If they differ, his eye.
- **Effort:** small for the half-plane (one rule, one test); medium with the disc's least scale
- **Files:** src/page-scene.js, src/page-loop.js, src/pattern.js, src/plan-*.js (new rule), test/uhp-cull.test.js

### 2 · SC2 · A moving frame that travels under 1.5 px, every frame of a zoom, and every frame with the shutter shut goes back to the 2D canvas: all scrolls laid as paths and rastered, and the marks in 2D too

- **Where:** src/chain-gl.js:1589-1596 (no mesh under 1.5 px of travel); src/disc.js:543-544 (a zoom is not a motion for these prints: zoomShuts = !isFluid), :866 (the mesh asks o.motion.open > 0), :1015-1034; src/clocks-view.js:1540-1556 (sync falls to draw()), :639 (laid.mesh !== mesh: laid anew at each change of painter), :1165-1257
- **Evidence:** Read: the mesh is entered only through the shutter, so the painter of a moving frame is chosen by its speed. Counted (perf/sc/clocks_frame.mjs): 333 on the plane with 1070 scrolls in sight, a 2D frame makes 93,157 path calls and 94,236 canvas calls and takes 8.7 ms of CPU on this Mac before anything is rastered (profile: smoothRun 55%, smoothAll 8%), where the mesh frame of the same view hands over 29 KB in one draw and takes 1.8 ms; with 203 scrolls 17,593 path calls against 9 KB. On 3333 in the disc 16,093 path calls and 4,523 canvas calls. At 60 pictures a second 1.5 px a frame is 90 px a second: a slow drag stays under it, and one near it changes painter from frame to frame.
- **Change:** The plan names one painter for the Scrolls in motion, the mesh, whatever the speed; chain-gl presents the mesh target sharp when the exposure is under its threshold (a present with no moments, beside blurCanvas2D), and a zoom step reaches it as a motion. The 2D canvas draws the rest only.
- **Gain, and for which note:** His notes of 08:53 (the Scrolls of 333 jerk as he moves around), 08:58 (zoomed far in on the Clocks) and 10:12 (skips at the beginning: the first frames of a stroke are the slow ones). Takes the largest script and raster cost this reading found out of slow strokes and zooms; how many of his frames were under 1.5 px is in the telemetry's renderPath counts, not read here.
- **Shown by:** A counting test with the WebGL2 stand-in: a stroke of 0.5 px a frame and a pinch make no Path2D and no 2D fill; the stepped ruler on a slow-pan trace of scrolls-333; then his device.
- **Changes the picture:** yes. Slow frames would show the mesh's outline (straight sides between points, 4x multisampled) where they now show the canvas's smooth curve. The fast frames already do, and the change of painter moves from 1.5 px a frame to the start and the end of the stroke. His eye must judge it.
- **Effort:** medium
- **Files:** src/disc.js, src/chain-gl.js, src/clocks-view.js, src/plan-*.js, test/clocks-warm.test.js, test/page-loop-clocks.test.js

### 3 · SC3 · With marks shown (the default) nothing of the moving picture is prepared at rest: the first frame of a stroke links the mesh's program, makes its multisampled target and lays the picture for the first time

- **Where:** src/clocks-view.js:1465-1466 (warmAtRest returns when o.marks is set); the draw rule it no longer matches: src/disc.js:863-866; what is left cold: src/clocks-mesh-gl.js:37-38 (a blocking LINK_STATUS), :106-116 (the 4x target), src/chain-gl.js:1498 (the mesh slot)
- **Evidence:** Read: since the marks are drawn into the mesh's target (disc.js:860-866) the mesh path is taken with marks on, but the warm still skips every hyperbolic and flat view that has them (and any with names on a flat surface, a selection or a funnel). test/clocks-warm.test.js:161-174 pins that skip. The comment at clocks-view.js:1442-1449 gives what the first frame then pays: 'two frames' on WebKit for the link and the target, and 10 to 15 ms more for the first laying.
- **Change:** One rule in the plan says both 'this view moves by the mesh' and 'so warm the mesh': warmAtRest asks it. Warm the marks' pass into the mesh target in the same idle turns.
- **Gain, and for which note:** His note of 10:12 (scrolling at x16 skips at the beginning, then is good) and of Fri 11 Dec 11:24; every first stroke after a change of surface, chart or size on the default setting.
- **Shown by:** A counting test: at rest with marks on, prepareMeshTarget is called and the link happens before the first paintMesh (today 0 calls); a cold first-stroke trace on the ruler; his device for the first frame.
- **Changes the picture:** no.
- **Effort:** small
- **Files:** src/clocks-view.js, src/plan-*.js, test/clocks-warm.test.js

### 4 · SC4 · On the plane and the sphere the walk over the copies is made from nothing each time, every third frame of a fast pan; with the table the hyperbolic plane keeps it costs a third to a sixth

- **Where:** src/clocks-view.js:564 (cache only where kind === 'H'), :489-524 (walked again after 70 px), :53-54; src/clocks.js:528-638
- **Evidence:** Counted: on the plane at 24 px a frame the walk is made again in 33 frames of 100 (at 4 px a frame, 5); the profile of that case has 47% of the frame's script in the walk (look 22.1, clockCopies 15.7, wanted 3.6, pop 2.9, above 2.7). perf/sc/walk_cache.mjs: 333 with 1621 copies 4.13 ms anew against 0.67 kept, *442 1.11 against 0.34, 2222 1.08 against 0.36, 632 1.13 against 0.34, the same copies each time. In the half-plane the walk is made again in 33 frames of 100 on 3333 and 53 on 237 (where it stops at the cap of 2400).
- **Change:** Give the flat and the round walk the kept neighbourhood too. Then make walks rarer: a margin by the stroke's speed, and the next walk made ahead in the frame's slack for where the picture is going, so that no frame waits for one.
- **Gain, and for which note:** His notes of 08:53 and 08:55 (the plane's frame is otherwise 0.4 ms of script in the stand-in, so the walk is its spike) and 08:56 (the half-plane walks most often).
- **Shown by:** A counting test: the same list with and without the table on every flat and round surface of the precoded list; walks in 100 frames of a fast pan; the ruler's worst frame on scrolls-333-pan.
- **Changes the picture:** no.
- **Effort:** small for the table; medium for the walk ahead
- **Files:** src/clocks-view.js, src/clocks.js, test/clocks.test.js

### 5 · SC5 · On the globe 70% of the frame's script is the band's points on the sphere, each worked out twice and each through a function made anew

- **Where:** src/clocks-mesh-gl.js:291-303 (ptSphere, its closure at :292), :334-366 (band3D), :515-516 (the empty band, then the full one over the same points)
- **Evidence:** Profile of 332 on the globe (8 scrolls in sight, 600 frames): normVec 24.7%, ptSphere 18.4%, the closure 'at' 17.3%, band3D 9.3%. Counted: 340 KB of vertices a frame for 8 scrolls, 339 KB for the 35 of 532; by the view's own timing the mesh's building is 3.27 ms of the frame's 3.57 (332) and 1.94 of 2.37 (532), on this Mac. The audit's fix 27 (the closure) is not made.
- **Change:** One index function at module level; each point of a scroll's lattice (rung by column) worked out once into a kept array, and both bands cut from it; the empty band left out where the full one covers it whole (SC7).
- **Gain, and for which note:** Globe frames of the Scrolls and the Clocks (the telemetry's Clocks-on-the-globe hotspot; none of today's notes names the globe). About half of that 70% by reading.
- **Shown by:** test/clocks-mesh-gl.test.js: the same vertices to the last bit, and a count of ptSphere calls a scroll; the ruler on clocks-532-play.
- **Changes the picture:** no.
- **Effort:** small
- **Files:** src/clocks-mesh-gl.js, test/clocks-mesh-gl.test.js

### 6 · SC6 · With a colouring on, every dot is built as 18 vertices again: half as much vertex data more a frame

- **Where:** src/clocks-mesh-gl.js:144 (separateDots only where classes.length === 1), :542-551
- **Evidence:** Counted on 3333 with the colouring t3.1.0.0 (three kinds of copy): the disc hands over 684 KB a frame against 452 KB without it, in one draw instead of two (1117 dots), and the mesh's building takes 1.08 ms against 0.70; the half-plane 430 KB against 312. The walk and the laying cost the same. The dots' own buffer already carries a colour for each dot (:76, :98).
- **Change:** Draw the dots of every kind in the one instanced draw, each with its kind's ink.
- **Gain, and for which note:** His note of 09:19 (a colouring chosen, Play pressed, skips, 56). It is the one difference a colouring made to the script in the stand-in; whether it is what he saw is not known, and the colouring's other cost (the count coming late) is the meters'.
- **Shown by:** A counting test: bytes a frame with one kind and with three are within a few percent; golden frames with a colouring on.
- **Changes the picture:** yes. The dots of all kinds would be drawn last, where now each kind's dots lie under the next kind's scrolls. Only where a dot and another copy's scroll overlap, at the rim. Golden frames first; his eye if they differ.
- **Effort:** small
- **Files:** src/clocks-mesh-gl.js, test/clocks-mesh-gl.test.js

### 7 · SC7 · The Scrolls are full from end to end, and each is built twice: the empty band, then the full band over all of it

- **Where:** src/clocks-mesh-gl.js:463-469 (two stages), :530-538; in 2D src/clocks-view.js:1135-1143 and :1165 (the empty fill) under :1166-1249
- **Evidence:** Read: the still print stands at half its period (clocks-view.js:1100, :1110), where fillSpan gives the whole band, so the full band covers the empty one sample for sample wherever the scroll is whole (body 1). Counted: the Clocks, whose bands are partly full, hand over 340 KB a frame on 3333 where the Scrolls hand over 452 KB.
- **Change:** Where a kind's span is the whole ladder and the scroll is whole, leave its empty band out (mesh and 2D alike).
- **Gain, and for which note:** About a quarter of the Scrolls' vertex data and of its building, and one layer of overdraw; his notes of 08:53 to 08:56.
- **Shown by:** Golden frames of the Scrolls in motion and at rest, the same; bytes a frame in the counting test.
- **Changes the picture:** no. The same samples are covered by the same opaque ink; a scroll under 6 px keeps both bands.
- **Effort:** small
- **Files:** src/clocks-mesh-gl.js, src/clocks-view.js

### 8 · SC8 · Every moving frame lays every scroll anew on the CPU, point by point, with new objects for each, then builds its triangles and hands over 0.3 to 1.1 MB

- **Where:** src/clocks-view.js:639-660 (the layout made anew), :686-986 (every copy), :787 (a function made for each copy), :790 (an object and an array for each); src/clocks-mesh-gl.js:459-556, :148-155 (two bufferData)
- **Evidence:** Counted: 3333 disc 452 KB a frame for 142 scrolls and 1117 dots; 237 half-plane 1129 KB for 355 scrolls. Profile of 3333 in the half-plane: prepare 9.0%, put 5.1, projectInto 4.9, at 3.6 (the laying); vertex 7.5, band 6.0, edge 3.7 (the building); the collector 4.6. Laying is about 26% of that profile, building 18%, the walk 33%. The worst frame of 120 took 2.5 to 5 times the mean. A scroll's outline in its own frame never changes; only the copy's matrix does.
- **Change:** The scroll's band and outline as kept buffers, one for each fineness; a frame sends a matrix and a kind for each copy, and the vertex shader carries the points through the chart (the disc, the half-plane, Klein, the plane; the globe with its limb). The full part by a place along the band, cut in the shader. The plane's instanced path (clocks-view.js:713-727) is this already. A first step with no shader: one kept array for all points and plain arrays for the items, so that a frame makes no object.
- **Gain, and for which note:** The laying and the building, 44% of a hyperbolic frame's script in the profile, and its uploads; his notes of 08:55, 08:56 and 08:58.
- **Shown by:** Golden frames against the CPU mesh; a counting test of bytes a frame; the ruler; his devices for the shader's precision far out in the disc.
- **Changes the picture:** yes. The chart worked out in 32-bit floats on the GPU, and a limb cut in the shader, need not match the CPU's points to the pixel far out. His eye, on the disc's rim and the globe's limb.
- **Effort:** large (the first step: medium)
- **Files:** src/clocks-view.js, src/clocks-mesh-gl.js, src/clocks.js, src/chain-gl.js

### 9 · SC9 · On the globe with marks shown, the marks are painted in 2D and the whole canvas uploaded as a texture at every frame of a turn

- **Where:** src/disc.js:618-636 (the rim is kept only with marks off); src/page.js:2001; src/clocks-shutter-gl.js:267-285 (texImage2D of #c2 at :275); src/clocks-view.js:1547-1553 (#c2 cleared after)
- **Evidence:** Read, and in the audit (still so today): with marks or names showing, paintSphereGlobe redraws #c2, the shutter uploads it whole, and it is cleared. AGENTS.md has the upload of a 2D canvas at 6 to 8 ms of the main thread in WebKit. Not counted here: the stand-in rasters nothing.
- **Change:** The sphere's marks through GL into the shutter's source, as the hyperbolic and flat ones go since 582c0b3 (chain-gl's sphere marks pass, or cones and lines handed to the Clocks' shutter); #c2 keeps the rim.
- **Gain, and for which note:** Globe turns with marks on (the default): the telemetry's Clocks-on-the-globe hotspot. None of today's notes names the globe.
- **Shown by:** A counting test: no texImage2D of a canvas in a turn with marks on; a meters stage in src/perf.js on clocks-532-play; his iPad.
- **Changes the picture:** yes. The marks would be drawn by another painter. His eye.
- **Effort:** medium to large
- **Files:** src/disc.js, src/disc-paint-sphere.js, src/clocks-shutter-gl.js, src/clocks-view.js, src/page.js

### 10 · SC10 · On Riemann's sphere the script is short and the frame is the GPU's; the cell's picture and its mipmaps are made again at every frame even for the still Scrolls, the marks are repainted in 2D, and no meter watches that context

- **Where:** src/clocks-ball-gl.js:494-504 (the kinds' texture, the cell's picture, generateMipmap), :523-538 (every pixel, up to 7 moments), :415 (preserveDrawingBuffer); src/disc.js:775-779 (the marks in 2D at every frame); src/gpu-monitor.js (hooks on chain-gl and fluid-gl only)
- **Evidence:** Read: draw() does a fixed, small amount of script (a few typed arrays, some thirty uniforms); the flat scene behind the marks is 0.2 to 1 ms of CPU here (perf/sc/e_scene.mjs: 100 to 1384 cones at radius 6 to 20), each cone then painted in 2D. His note says the skip counter did not move under Play, which fits frames that are late on the GPU and not in the script. The painter is new since the audit (98330b1).
- **Change:** First the meter (principle 10): the ball's context under the GPU monitor, and the ball's frame in the frame report. Then: keep the cell's picture while the kinds do not change (the Scrolls; the Clocks by steps of the period); the marks' canvas kept while marks and view stand, or the marks through GL; the moments and the scale by the governor's measured GPU time.
- **Gain, and for which note:** His note of 09:10 (jerky round the centre; the counter moves only when he stops). What the pass costs on the iPad's GPU must be measured there.
- **Shown by:** A device: the GPU timer on the ball's context on the iPad; a counting test that a still print draws the cell once.
- **Changes the picture:** no. Keeping the cell changes nothing. A lower scale or fewer moments would, and is the governor's.
- **Effort:** small for the cell and the meter's hook; the rest medium
- **Files:** src/clocks-ball-gl.js, src/gpu-monitor.js, src/disc.js, src/euclid-draw.js

### 11 · SC11 · A surface with a funnel, an order of 10 or more, a selection or a preview sends the moving Scrolls through the 2D raster and a whole-canvas upload

- **Where:** src/disc.js:863-866 (canMeshMarks, !funnels, !o.preview), :1015-1034 and :1050-1052 (underPaint into the 2D pool, then blurCanvas2D({sourceCanvas})); src/clocks-view.js:1569-1585
- **Evidence:** Read; the audit's finding, still so. The 2D laying is the one counted in SC2 (16,093 path calls on 3333), and the upload is the one AGENTS.md warns of. The projective disc, the ring and the log-polar chart of a flat surface never reach the mesh either (disc.js:671-781 returns before it).
- **Change:** Funnels' tints, rings and the chosen features' lines through the marks' GL pass (or left sharp over the shutter on #c2), so that the mesh serves these views too. In the plan: which layers a view has, and which painter each takes.
- **Gain, and for which note:** His half-plane views of ff and oof with marks on, and 2 3 12-like surfaces; not named today.
- **Shown by:** A counting test over the list (funnel, ring order, selection, preview): no canvas upload in motion; golden frames.
- **Changes the picture:** yes. A funnel's tint and a ring drawn by another painter. His eye.
- **Effort:** medium
- **Files:** src/disc.js, src/chain-gl.js, src/disc-paint-2d.js

### 12 · SC12 · The hyperbolic walk's kept table is thrown away whole at 14,400 places

- **Where:** src/clocks.js:541-544 (6 x most); the tolerance that doubles entries: src/clocks.js:531
- **Evidence:** The audit measured a table that settles at 28 to 33 thousand entries without the cap and a wipe about every 15 walks under Play, with a cold walk of 2 to 4 ms after each; unchanged today. In this reading's profile the walk is a third of a half-plane frame's script (look 12.9%, clockCopies 11.0, wanted 2.8, mul3 1.9 and smaller parts).
- **Change:** A higher cap and the oldest views' entries dropped, not all; the tolerance by height, as the audit's fault note has it.
- **Gain, and for which note:** A spike every few seconds of Play or of a long drag on hyperbolic Scrolls: 08:55, 08:56.
- **Shown by:** A counting test: walks made cold in a Play of 600 frames; the ruler's worst frame.
- **Changes the picture:** no.
- **Effort:** small
- **Files:** src/clocks.js, test/clocks.test.js

### 13 · SC13 · The first frame of a turn or of Play on a sphere still links a program with a blocking check

- **Where:** src/clocks-shutter-gl.js:179-199 (LINK_STATUS at :196), warmed only after 48 ms of rest (src/clocks-view.js:1491); src/clocks-ball-gl.js:417-427 (two programs at the first draw); src/clocks-mesh-gl.js:38
- **Evidence:** The audit: 130 to 477 ms in three of five cold loads for the globe's shutter; unchanged today, and the ball's two programs are new since.
- **Change:** Compile when the print and the chart are chosen, with KHR_parallel_shader_compile, and draw sharp until the program is there (r8 of the report).
- **Gain, and for which note:** His note of 10:12 on a sphere, and the first Play after a load.
- **Shown by:** A cold-start trace; the GPU monitor's hook on these contexts (SC10).
- **Changes the picture:** no.
- **Effort:** medium
- **Files:** src/clocks-shutter-gl.js, src/clocks-ball-gl.js, src/clocks-mesh-gl.js, src/clocks-view.js

### 14 · SC14 · Two walks over one tiling in every frame: the page's for the marks and the Clocks' for the scrolls

- **Where:** src/page-loop.js:1003-1005 with src/pattern.js (the tiler); src/clocks-view.js:564 with src/clocks.js:528
- **Evidence:** Read: the Clocks' list has a matrix for every copy in sight, and a mark is a fixed point of the piece carried by it. SC1 makes the first walk small; this would end it for these prints.
- **Change:** The marks of a scroll print from the Clocks' own copies (the piece's cone points and mirrors carried by each copy's matrix), in the plan's 'copies in sight' list.
- **Gain, and for which note:** What SC1 leaves of the marks' walk (1.2 to 2.7 ms of CPU here on 3333, 8.4 on *237).
- **Shown by:** Golden frames; the ruler.
- **Changes the picture:** no.
- **Effort:** large
- **Files:** src/clocks-view.js, src/page-loop.js, src/page-scene.js

### 15 · SC15 · Small things made anew at every frame: keys as text, the piece's key, the check-only record, draw2's lists

- **Where:** src/clocks-view.js:483-485 (toFixed and join), :1097-1104 (kindsAt), :1269-1277 (finishPaint: a reduce and a map for state()); src/page.js:1925-1931 with src/fluid-domain.js:370-389 (domainShapeKey at every getBase); src/page-loop.js:1037-1044 and :1082-1101 (a new commas object each frame, which is also the key of disc.js:885-887's cache, so that is worked out again each frame)
- **Evidence:** Read. In the profiles none of these is over 1%; the collector is 4.5 to 6.5% in all.
- **Change:** Compare the view's numbers, not text; the record made when state() asks; the piece's key kept by the model's revision. Falls out of r2 (one frame state).
- **Gain, and for which note:** A few percent of script and fewer collections; no note of its own.
- **Shown by:** A heap count for each frame in the counting test.
- **Changes the picture:** no.
- **Effort:** small
- **Files:** src/clocks-view.js, src/page.js, src/fluid-domain.js, src/page-loop.js, src/disc.js

## Of the audit of last night, on this part

**Mended since, or no longer so:**

- The globe's shutter no longer takes up to 96 moments in one pass: from 24 on it is cut in two passes (clocks-shutter-gl.js:160-164, :301-311).
- On Riemann's sphere nothing is walked or laid on the CPU any more (clocks-ball-gl.js, 98330b1): the audit's findings on the torn 2D path of that chart are gone with it.
- Path2D is made only on the 2D path (clocks-view.js:644), as the audit's check had found.
- The plane's mesh is instanced: one scroll built for each kind, a pose for each copy (clocks-view.js:713-727): 9 to 38 KB a frame.

**Not mended:**

- ptSphere's closure (SC5); two bufferData for each kind (clocks-mesh-gl.js:150-154); the keys as text (SC15); five outlines built when clocks.js loads (clocks.js:145-147); the table's wipe (SC12); preserveDrawingBuffer on the shutter's and now the ball's canvas (clocks-shutter-gl.js:188, clocks-ball-gl.js:415); blocking links (SC13); the 2D fallback's texImage2D and the overlay's (clocks-shutter-gl.js:275, :288); funnels on the upload path (SC11).

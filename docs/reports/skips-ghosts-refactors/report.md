# Why each day brings more skips: what the fix history and the frame path show, and the refactors that end it

How a frame is drawn is decided in about 700 scattered places, and every fix moves one of them without seeing the others. So the notes do not stop: four in ten are about a skip, a ghost, a pop or a meter that missed one, nine in ten of those are closed, and as many arrive each day as before. The cure is a structure, not more fixes: one explicit plan for every frame, which tools can list and compare, and frames kept as the proof of a refactor. This page shows the evidence and turns the work into fifteen requests that any session can claim.

*Read on Sun 13 Dec 2026, 10:46 to 11:20, at `main` `b4da6ea`. Nothing on the page was changed and nothing ran on his devices.*

<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:12px;margin:18px 0">
<div style="border:1px solid var(--rule);border-radius:10px;padding:12px 14px"><div style="font-size:clamp(26px,6vw,38px);font-weight:700;color:var(--accent)">254 of 609</div><div>notes of 2 to 12 Dec are about motion, ghosts, sharpness or the meter; 206 of their 232 requests are closed</div></div>
<div style="border:1px solid var(--rule);border-radius:10px;padding:12px 14px"><div style="font-size:clamp(26px,6vw,38px);font-weight:700;color:var(--bad)">54%</div><div>of the 155 fixes for those faults changed one file, <code>page.js</code>; three in four changed one of five files</div></div>
<div style="border:1px solid var(--rule);border-radius:10px;padding:12px 14px"><div style="font-size:clamp(26px,6vw,38px);font-weight:700;color:var(--bad)">0 → 706</div><div>places where the code asks which print, chart or device it draws for, from 1 Dec to 13 Dec</div></div>
<div style="border:1px solid var(--rule);border-radius:10px;padding:12px 14px"><div style="font-size:clamp(26px,6vw,38px);font-weight:700;color:var(--bad)">65%</div><div>of the lines a performance fix rewrote were under a day old: fixes land on yesterday's fixes</div></div>
</div>

## 1. What he asked

> *"Look at the high-level problems of performance, skips and ghosts that have come up (look at request history and telemetry) come up with refactoring suggestions that can systemically address this now and for the future … Turn this into requests that are free to claim for other sessions"*

Typed Sun 13 Dec 2026, 10:46. And while it was read:

> *"Look in the actual implementation, and look at the history of the fixes. I think there may be some structural refactoring that can be applied to help fix things, because right now, what's happening is every day I open it, I see more skips and more problems. Maybe there needs to be a higher-level approach to improve the efficiency of my refactoring."*

So four readings: his notes and the telemetry (section 2), the history of the fixes in git (section 3), the frame path as it is written (section 4), and what the log says was done (section 6). Then the approach (section 5) and the requests (section 7).

## 2. The notes do not stop

<div style="margin:14px 0">
<div style="font-weight:600;margin-bottom:6px">28 notes a day on motion, ghosts, sharpness and the meter, after 206 fixes <span style="font-weight:400;color:var(--muted)">· notes a day, 2 to 12 Dec</span></div>
<div role="img" aria-label="Notes a day about motion, ghosts, sharpness and the meter: 2, 13, 12, 32, 40, 33, 36, 12, 13, 33 and 28 from 2 to 12 December.">
<div style="display:grid;grid-template-columns:64px 1fr 32px;gap:4px 8px;align-items:center;font-size:14px">
<span>Wed 2</span><div style="background:var(--rule);height:12px;width:5%"></div><span>2</span>
<span>Thu 3</span><div style="background:var(--rule);height:12px;width:32%"></div><span>13</span>
<span>Fri 4</span><div style="background:var(--rule);height:12px;width:30%"></div><span>12</span>
<span>Sat 5</span><div style="background:var(--rule);height:12px;width:80%"></div><span>32</span>
<span>Sun 6</span><div style="background:var(--rule);height:12px;width:100%"></div><span>40</span>
<span>Mon 7</span><div style="background:var(--rule);height:12px;width:82%"></div><span>33</span>
<span>Tue 8</span><div style="background:var(--rule);height:12px;width:90%"></div><span>36</span>
<span>Wed 9</span><div style="background:var(--rule);height:12px;width:30%"></div><span>12</span>
<span>Thu 10</span><div style="background:var(--rule);height:12px;width:32%"></div><span>13</span>
<span>Fri 11</span><div style="background:var(--accent);height:12px;width:82%"></div><span>33</span>
<span>Sat 12</span><div style="background:var(--accent);height:12px;width:70%"></div><span>28</span>
</div></div>
<div style="font-size:13px;color:var(--muted);margin-top:6px">The board's ledger of Sat 12 Dec, 23:52: 569 requests from 609 notes. Motion 99 rows, sharpness 71, the meter 35, ghosting 27. The two green days are Orbiflow's own. Twelve more came before 10:15 on Sun 13 Dec.</div>
</div>

The same sentence comes with another surface, print, chart or device in it: *"Scrolling ∗642 on the iPad shows annoying skips"* (5 Dec), *"Rotating a rosette on the iPad skips a lot"* (9 Dec), *"2∗2's Clocks skip on his iPad"* (11 Dec), *"there's visible jerks as I'm moving around the page on my iPad"* (13 Dec, the Scrolls of `333`).

| Class | His notes | The telemetry |
|---|---|---|
| **A. One cell is over its time** (a surface in a print in a chart under a motion on a device) | 99 rows of motion. Sun 13 Dec, 08:56: *"the frame rate dropped to 45, so this needs to be optimized"* | iPad, Fri and Sat, skips in a thousand frames by print: Clocks 26, Scrolls 22, Pebbles 21, Drops 20, Voronoi 19, Ripples 15, Jets 10; by chart: the ring 137, Riemann's sphere 45, the globe 18. Sunday's build: 18.5 on the iPad, 37.5 on the Pixel 10 |
| **B. The page's own decisions are seen** (a change of painter, of quality, of level of detail) | 66 notes under principle 7, about 18 on the switch between qualities | The week: 2,546 pops, 1,374 changes of quality in 352 episodes. Sunday: every Pixel 10 episode and 24 of the iPad's 76 ran on a lowered quality |
| **C. Ghosts** | 27 rows; fifteen notes each named one more layer left sharp | Sunday: 59 of the iPad's 76 episodes graded as ghosting |
| **D. The meter and his eye disagree** | 35 rows; 20 more judged "the meter missed it". Sun 13 Dec, 09:10: *"if I press play, the skip counter is not updated"*, first said on Fri 11 Dec; 10:11: *"even though the ghosting thing is going up, it's actually looking very nice"* | The Scrolls' pops on the iPad: 3.8 in a thousand frames on Friday's and Saturday's builds, 12.3 on Sunday morning's. No check asked which of the two had changed, the picture or the meter |
| **E. The first frames are not warm** | Seven notes on six days, to Sun 13 Dec, 10:12: *"In the beginning, it was skipping"* | The week: 220 episodes with a hitch at a cold start. iPad, Fri and Sat: 2,346 shaders compiled inside episodes, half at a switch of print |
| **F. He is the first to see a regression, and the only proof of a fix** | 40 notes say a thing came back; 62 fixes wait for his look | A build's rates are set beside the last one's only after he has used it |
| **G. The ruler and the gate are not sound** | (the two audits' finding) | On Sat 12 Dec 777 of the Pixel 10's 1,368 skips had no cause |

*The telemetry: the daily page's copy of Fri 11 and Sat 12 Dec (1,691 Orbiflow episodes, 669,453 frames), the collector's report of the week (Sun 10:55), and the 428 episodes of Sunday morning's builds `98330b1` and `0bb4a9c`. Since `8d8a255` a skip is every picture left out, so Sunday's skips read higher than Saturday's for the same motion: the two are not set side by side.*

## 3. What the history of the fixes shows

The page's source has 422 commits since 29 Nov, in the old repository and this one. 155 of them say in their subject that they are about a skip, a ghost, a pop, a quality or a meter.

| | Measured | What it means |
|---|---|---|
| **Where a fix lands** | 84 of the 155 changed `page.js` (54%); 115 changed one of five files: `page.js`, `disc.js`, `chain-gl.js`, `fluid-gl.js`, `fidelity.js` | Every fix meets every other fix in the same few files |
| **How wide a fix is** | 4 source files at the median, 14 for one fix in ten | There is no one place where a fault of this kind is mended |
| **How often the same lines are rewritten** | `page.js` is 2,207 lines long; 13,232 lines were added to it and 10,904 taken out. `fluid-gl.js`: 2,077 long, 13,096 in, 11,199 out. `chain-gl.js`: 1,837 long, 8,623 in. `disc.js`: 1,294 long, 6,310 in | The frame path has been written about six times over in two weeks |
| **How old the code is that a fix rewrites** | Of 8,941 lines that such fixes took out (2 to 11 Dec), 65% were under a day old and 84% under two days. Of all the lines in the same files, 38% and 63% were that young | A fix lands on yesterday's fix more often than on anything else |
| **How the special cases grew** | Places where the code asks which print, which chart or which device it is: 0 on 1 Dec, 57 on 3 Dec, 292 on 6 Dec, 605 on 11 Dec, 706 on 13 Dec | Each note that named a case left a case behind in the code |
| **How the whole grew** | 4,436 lines in 13 files on 29 Nov; 114,416 in 181 on 13 Dec. The browser checks: 536 lines, then 28,087 | The checks grew with the cases, one section a note |

One chain, as the code itself records it in a comment of `src/page-loop.js`. On Thu 10 Dec the folding painter was given the moving picture, for speed. With the scissors on, 4 to 28% of the picture then changed each time a hand came down and again when it let go; that was found on Sat 12 Dec. The mend, "one painter for the picture at rest and in motion", came with its exceptions in the same formula: with the scissors on where there is a cut; where a cell is too large; where a colour symmetry is painted (from Wed 9 Dec); the Voronoi under Play (his note `n-1208-141348`); a funnel in the half-plane. 35 comments in 25 files say "Until Sat 12 Dec …" or the like: the code remembers its fixes one branch at a time.

## 4. What the frame path shows

A frame of the pattern is drawn by `draw2` in `src/page-loop.js`: one function of 591 lines, inside a closure of 1,500 that is handed 107 pieces of the page's state, most of them as getters and setters.

- **Which painter draws is a formula of about 25 conditions.** `draw2` names more than forty conditions (`fluidOn`, `sliding`, `rest`, `movingOverlay`, `symPainted`, `onePainter`, `zoomStretchedDom`, `cellTooLarge`, `strandsOnly`, `steadyVoronoi` and on), joined by 241 `&&` and 89 `||`. `useDomainGLNow` is made of most of them. A change to any one moves the painter of views nobody named.
- **Then the painter is found by trying.** `D.draw` in `src/disc.js` asks the folding painter; if it did not render, the chain's; if not, the 2D one, with or without the blur; 16 lines record which one drew, and there are six answers (`2d`, `2d-blur`, `chain-gl`, `domain-gl`, `sphere-gl`, `reproj`). Which layers went through the shutter is found out afterwards as well.
- **"Is the picture moving?" has at least eight answers in one file.** `patAnim`, `movingOverlay`, `rest`, `restS`, `restNow`, `isAutonomous`, `activeDraw`, `keepGoing`: each is worked out anew from `disc.moving()`, `disc.holding()`, the glide, Play and a rest of some milliseconds (24 lines ask), and each serves another reader: the choice of painter, the scene, the shutter, the meter, the loop. In a frame where two of them differ the painter is the moving one and the meter hears a rest, or the other way round.
- **Quality is set where the hand is read.** The input stage keeps its own averages and limits (10.5, 13.5 and 15 ms; a speed of 0.20, or 0.14 with mirrors, or 0.28 in the Jets) and a rule by the device's class, beside the governor. The audit counted eleven such controllers.
- **The meters find out afterwards, by name.** The ghost count asks the Ripples one way, the pane another, the fluid a third (`afterFrameFidelity` in `src/page-fidelity.js`); a painter it does not know counts as an even exposure.
- **Warming is a timer in the draw.** Two copies of a 16 ms timeout, each keyed by a string of eight or nine fields.

**So the plan of a frame is nowhere.** It is the sum of these, and it changes whenever any of them does. That is what joins the classes of section 2: a cell over its time is a path nobody listed (A); a pop is a border between two painters or two qualities that a fix moved (B); a ghost is a path with another exposure (C); a miss of the meter is a path it was not told of (D); a cold start is a path whose needs nobody knew ahead (E); and nothing can check all the paths, because nothing can list them (F).

## 5. The approach: plan, draw, report

<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:10px;margin:14px 0">
<div style="border:2px solid var(--accent);border-radius:10px;padding:10px 12px"><b>1 · Plan</b><br>One pure function from the frame's state (the view, what the hand does, the device, the quality) to the plan: the painter, the exposure, the levers, what to warm. No drawing in it.</div>
<div style="border:1px solid var(--rule);border-radius:10px;padding:10px 12px"><b>2 · Draw</b><br>The painters carry a plan out. None decides. One that cannot draw what was planned says so, and that is counted.</div>
<div style="border:1px solid var(--rule);border-radius:10px;padding:10px 12px"><b>3 · Report</b><br>Each frame files what was planned, what was drawn and what it cost. The meters, the telemetry and the governor read that and nothing else.</div>
</div>

A plan that is a pure function can be **listed**: over every kind of surface, print, chart, motion, quality and device, in seconds, with no browser. Three tools follow, and they are what makes a refactor cheap:

- **The plan's diff.** A change says which cells it moves: "212 cells change painter", by name, before it ships. A fix for one view can no longer move another unseen.
- **Golden frames.** The page's clock can already be turned a frame at a time, so the same strokes give the same pictures (`tools/lib/frames.mjs`). A refactor is proven by frames: the same before and after, or the list of the cells it meant to change.
- **The cost ledger.** The same cells, timed on the stepped clock: a budget for each, and a build set beside the one before without him.

And one rule of work: **a note about the frame path becomes a cell and a check first**, in those tools; its code change goes into the plan. While the plan is being laid (r2 to r4 below), the frame path has one owner.

## 6. What was done, and why the classes stayed

- **One rule for when a frame is drawn**, counted by the screen's refreshes (`9e61abe`, Sun 04:39).
- **One account behind the rate and the skips** (`8d8a255`, Sun 01:11).
- **A ghost count fitted to the page's own frames, and an exposure that fades at both ends** (`d1f4735`, `ed95666`, Sun 04:17).
- **The meter no longer makes skips by looking** (`0bb4a9c`, Sun 09:28).
- **Half the stalls on the Pixel 9** (`a0870d8`, Fri), lighter Jets and warm Clocks (`23d8473`, Fri), and some sixty requests closed one view at a time on Saturday night.
- **Working without him**: the ratchet and his screens in one table (`cfdc926`), `main` checked whole (`4199934`), the daily page (`04d6654`), his devices through the Intel (`ecd055f`).
- **Two audits**: "What to make faster, and what to take out" (Sun 03:09: 387 findings, thirteen fixes to make first) and "Repairing timing, telemetry and regression checks" (Sat 19:46: nine repairs of the instruments).

Each mended what it named, and three of them are of the right kind: the pacer, the skip account and the exposure each became **one rule in one module**. The frame's plan has not. And the audits' 22 first repairs had no row on the board, which holds his notes: at `b4da6ea` the ruler still does not time `scheduler.postTask`, the ratchet still knows an error by its check's name, and the ghost window still falls back to earlier episodes.

## 7. The fifteen requests

Each is a row of the board, under "Open: free to claim", with the id `p-2aaa7589-1213-1046-rN` (his typed ask of 10:46, request N). Claim one in the hub's Discussion as `AGENTS.md` says, name the id on the commit's `Answers:` line, and keep to its owner's files. The ask's record is in `REQUESTS.md`, the entry of Sun 13 Dec 2026, 10:46.

| | Request | Closes | Size | Start |
|---|---|---|---|---|
| | **The spine** | | | |
| [r1](#r1) | Golden frames: a refactor is proven by its frames | F, B | M | now, first |
| [r2](#r2) | One frame state: what the hand is doing, worked out once a frame | B, D | M | now |
| [r3](#r3) | One frame plan: the painter, the exposure and the levers from one pure function that tools can list | A to F | XL | after r1 and r2 |
| [r4](#r4) | Every drawn frame files one report, and the meters read nothing else | D, C | L | after r3 |
| [r5](#r5) | Meter canaries: a planted stall, ghost or pop is counted everywhere, and a clean run counts none | D, F | M | now |
| | **The policies, moved onto the spine** | | | |
| [r6](#r6) | One shutter plan for every moving layer; a layer that declares no exposure fails the build | C, B | L | after r4 |
| [r7](#r7) | One governor owns quality: one device profile, one table of levers, one rule for a switch | B, A | XL | its first three steps now |
| [r8](#r8) | One owner for GPU programs and targets: made at rest, kept by capacity, freed by a budget | E, A | L | now |
| [r9](#r9) | A frame budget for every cell of the plan at his screens, as a gate | A, F | L | after r3 and r11 |
| | **The instruments** | | | |
| [r10](#r10) | The gate gives one verdict and checks the build it names; `tools/check.mjs` is a harness and a file a section | G, F | L | now |
| [r11](#r11) | One stepped clock that times all of a frame's work, at his screens' sizes, with a ledger of every run | G, A | M | now, first |
| [r12](#r12) | An episode's counts are its own; the collector filters alike; a replay repeats the experiment | G, D | L | now |
| [r13](#r13) | His verdicts against the meters' readings, as a table that every threshold must fit | D | M | now |
| [r14](#r14) | A self-test address: the page runs the budget's cells on the device it is opened on | F, A | M | after r9 and r12 |
| [r15](#r15) | The telemetry's read limit is the paid plan's: in the collector, the daily page and the rules | G | S | now |

### r1 · Golden frames: a refactor is proven by its frames {#r1}

**Why.** A structural change of the frame path is checked today by the browser suite (28,087 lines, half an hour, 38 failures it already knows, timing checks that fail by turns) and then by his eye. The "smooth drag" of Thu 10 Dec changed up to 28% of the picture at every start and stop, and was found two days later. A refactor merged with no checks left Unfold broken for eight hours on the old page. And 24 test files read the source's own text, which a refactor breaks without changing what the page does.

**Today.** `tools/lib/frames.mjs` turns the page's clock a frame at a time and reads the light of every cell of the picture: the same strokes give the same pictures on every run. Single sections of the checks use it.

**Build.** `tools/golden-frames.mjs`. A list of cells (the contact sheet's views by the motions until r3 lists the plan; then a sample of the plan's cells), each played on the stepped clock. `--record` keeps, for every frame, the light of its cells and its facts (the painter, the exposure, the quality). `--compare <commit>` builds that commit too, plays both, and prints the cells whose frames differ by more than a stated tolerance, with a still of each before and after.

**Done when.** Two runs of one build differ in no frame, on the mini under load. A commit that changes the painter of one view is named with that view and no other. The sample runs in under ten minutes and is a section the ratchet runs. A refactor's commit says on its `Checks:` line how many cells it played and that none differ; a change of behaviour lists the cells it meant.

**Owner's files.** `tools/golden-frames.mjs` (new), `tools/lib/frames.mjs`, and the tests that read source text (each becomes a test of behaviour, or goes).

### r2 · One frame state {#r2}

**Why.** Section 4: at least eight answers to "is the picture moving?" in `src/page-loop.js` alone, each another reader's. Where two differ in one frame, a painter changes at a start or a stop (his notes on a jump of thickness when a scroll stops, 8 Dec), or the meter does not hear the frame (*"if I press play, the skip counter is not updated"*, 11 and 13 Dec).

**Build.** `src/frame-state.js`: one record, made once at the top of a frame. The phase (rest, settling after a motion, a hand's drag, a coast, Play, a slider, a zoom or a pinch, a guest pane) and its age in frames; whether the picture moved, and how far on the screen; whether the print moves by itself; the view (the kind of surface, the chart, the print, the marks, the scissors, what is chosen, the zoom). Every reader takes it from there.

**Done when.** No file but `frame-state.js` asks the pattern whether it moves, and a unit test holds that. The phases' table is a unit test: each event of a hand and the phase after it, with a motion's first frame and the frame in which a finger lifts as rows. Golden frames (r1): none differ.

**Owner's files.** `src/frame-state.js` (new), `src/page-loop.js`, and the readers in `src/page-fidelity.js` and `src/page.js`. One owner for `page-loop.js` from here to r4.

### r3 · One frame plan {#r3}

**Why.** Sections 3 and 4. Which painter draws a frame, with what exposure and at what quality, is today the outcome of `draw2`'s forty-odd conditions, of `D.draw`'s trying, and of 706 places in the source that ask which print, chart or device it is.

**Build.** `src/frame-plan.js`: `planFrame(state, caps)` gives `{ painter, scene, overlay, exposure, levers, warm }`. It is pure: no canvas, no GL, no clock. `caps` is what the device and each painter can do for this view (its surface, chart, size and zoom), by each painter's own pure rule and not by trying in the frame; `canRenderDomainGL` and `farTexels` in `src/domain-gl.js` are such rules already. `draw2` and `D.draw` carry the plan out; a painter that cannot draw what was planned says so, the frame is counted and reported, and the one fallback the plan names draws.

Then `tools/plan-space.mjs`, in Node, with no browser:

- **the table**: over the catalogue's surfaces by kind, the prints, the charts of each kind, the phases of r2, the marks, the scissors, the qualities and the classes of device: who draws, exposed how, at which levers;
- **the edges**: every pair of states one event of a hand apart whose painter, exposure or lever differs. Each edge is on a list with the check that reads its pixels, or the tool fails;
- **the diff**: `--diff <commit>` prints the cells whose plan a change moves.

**Done when.** `draw2` holds no condition that chooses a painter: each is a row of the plan, with the note that made it beside it. The extraction moves no frame (r1: none differ). `plan-space --diff` run on the commit of "one painter at rest and in motion" names the cells that commit moved. The section "the picture at rest and in motion is one picture" takes its cases from the list of edges. A commit that changes a plan says on its `Checks:` line how many cells it moves.

**Owner's files.** `src/frame-plan.js` (new), `draw2` in `src/page-loop.js`, `D.draw` in `src/disc.js`, `tools/plan-space.mjs` (new). One owner. The extraction first, with no change of any frame; changes of plan after it, each with its diff.

### r4 · Every drawn frame files one report {#r4}

**Why.** 35 requests are the meter's, and 20 more were judged "the meter missed it". Principle 10 asks for a table of meter by layer and pane, checked by a test: it is "Not built".

**Today.** A frame reaches the skip count from three calls (`recordFrame` at `src/page-fidelity.js:589`, `src/page.js:317` and `:934`), in two streams. The ghost count is put together for each painter by name (`readWavesGl`, the pane's `glInfo`, `disc.blurInfo()`, `fluid.stats().flowTaps`). A shutter that says nothing counts as an even step, and a print with no weight of its own counts as the Voronoi (`PRINT_EDGES`, `src/ghost-model.js`).

**Build.** `src/frame-report.js`. The report of a frame is its plan (r3) and what came of it: who drew, how far the picture went and along what, the exposure given, the layers left outside the shutter, the quality, whether the print moves by itself, what it cost. The loop collects it from every loop that draws, the ones that only ask `pictureDue(t)` included, and hands it to the meters. A unit test walks painters by meters.

**Done when.** The meters' host has no branch that names a painter. A painter put on the list without a report fails `npm test`. Every painter passes r5's canaries. An episode names the painter that drew it.

**Owner's files.** `src/frame-report.js` (new), `src/page-fidelity.js`, `src/page-meter.js`; in each painter only the lines that say what it drew. **Keep** the pacer's one rule and `src/skip-account.js` as they are.

### r5 · Meter canaries {#r5}

**Why.** *"There's obvious skips, but there's no skips being registered"* (7 Dec), and again on 8, 11 and 13 Dec. The other way: *"it's registering a lot of skips, but I'm not really seeing the skips"* (8 Dec), and the ghost count that rose on a picture he found "very nice" (13 Dec, 10:11). `LESSONS.md`: a meter is tried against a screen that knows the truth, and a measure is kept only if it can tell a spoiled build.

**Build.** `tools/meter-canaries.mjs`, over the page's own lists (the plan's cells once r3 has them): the prints, the charts of each kind, the panes; by the motions; in Chromium and, where it can be driven, in this Mac's WebKit; at his screens (`tools/lib/devices.mjs`). Three plants, each an option of the address:

- **a stall**: picture *n* is held 20 ms, then 40. The count rises within a second by the pictures it cost;
- **no shutter** at Play ×16: ghost frames are counted; with the rule's exposure none are, and a small pane reads as its frames read (`tools/perf/motion-naturalness.mjs --ghosts-only`);
- **a forced step of quality** in mid-motion: a pop is counted.

And clean runs: ten seconds of each print that moves by itself, at rest and under Play, count no pop and no skip.

**Done when.** The tool exits 1 on a miss or a false alarm and names the cell. A sample is a section the ratchet runs; the night runs all of it. Sunday's three cases are rows: the Scrolls on Riemann's sphere under Play (09:10), the Pebbles of `237` in the cut view (10:11), `×` at rest (09:04). A fault of a meter that it finds is mended in a commit of its own, the meter first.

**Owner's files.** `tools/meter-canaries.mjs` (new), one option in `src/flags.js`, the hold itself in `src/loop.js`.

### r6 · One shutter plan for every moving layer {#r6}

**Why.** 27 requests, and fifteen notes that each named one more layer left out, from cusp points on 3 Dec to the Clocks on 11 Dec. `QUEUE.md`, items 17 and 18.

**Today.** `src/exposure.js` has the rule, and five modules import it. The Ripples' shutter, the fluid's three, Unfold's and Zip's, and the Surface's keep an even step: the Jets at ×16 leave 10.4 jnd where a tent of two leaves 2.0. The sphere's flat views lay ten moments to a step at any speed and comb at ×16 (the count reads 0.90, "severe"). Shutters keep colour curves of their own, and the ground changes brightness as one opens (his note of Sat 12 Dec, 19:49, `n-1212-194952`). Marks, names, the rim and a cut's preview ride sharp over a blurred print.

**Build.** The exposure is a field of the plan (r3): one function gives every shutter its length, its moments and their weights. One pair of colour curves (`src/gl-utils.js`), exact where nothing moves. Each layer says in its report (r4) which shutter it goes through, or from what speed it fades; a test fails for a layer that says nothing.

**Done when.** No shutter works out a length or a count of moments of its own. Each shutter's fitted exposure is the rule's in the night's table (`--fingerprint`: its centre half a step behind the pose, the light kept between 0.97 and 1.03). Every code from 0 to 255 comes back within one through each shutter. His views read under 8 jnd in the frames: the Voronoi and the Jets of `∗532` at ×16, `2∗2` in the stereographic view, `∞×` on the ring. `node tools/ratchet.mjs --filter 'When the quality setting drops'` passes.

**Owner's files.** `src/exposure.js`, `src/waves-gl.js`, `src/fluid-gl-render.js`, `src/fluid-sphere-gl.js`, `src/clocks-shutter-gl.js`, `src/sphere-gl.js` (the flat views' pass), `src/blur3.js`, `src/vendor/zipper/render3d.js`. A shutter a commit. **His:** where the soft end begins (`DESIGN_PRINCIPLES.md`, "His to decide").

### r7 · One governor owns quality {#r7}

**Why.** *"I don't want to have these sharp transitions between qualities while I'm looking at the picture"* (7 Dec), about eighteen times. The audit's fix 3 and its "case for one governor"; the plan of Fri 4 Dec put the governor last, "from a measured table of what each knob saves and what it shows".

**Today.** Eleven controllers change what a frame costs, each on its own clock: the governor's levels, the speed's own level in the input stage of `src/page-loop.js`, `gpuHot`, the stand-in picture, the zoom child's dye, cadences and caps in pixels. The graphics chip is classified in four modules. On WebKit a lowered quality stays: the way back at rest is asked for once, too early, and `gpuHot` cools only by a timer that WebKit lacks.

**Build**, a commit each, in this order:

1. the meter tells the kinds of a change apart (an episode's changes by kind, its pops by class);
2. one device profile, made once and handed to all;
3. `gpuHot` and the speed's level become inputs of the governor;
4. a table of levers, as the plan's field (r3): for each level the whole vector (pixels, grid sizes, iterations, moments, bloom, cadences), with what each lever saves for each print on r11's clock, and what it shows;
5. one rule for a switch: inside fast motion or through a cross-fade, never at rest and never in a motion's first frames; the way back as unseen as the way down; each switch told to the meter.

**Done when.** Only `src/governor.js` sets a lever, and a unit test holds that. With the iPad's profile and no GPU timer, a fast drag and five seconds of rest end at full quality. r5's canary counts a forced step, and counts none in ordinary motion. On his iPad the next day's telemetry has under 0.5 pops in a thousand frames of the kinds `lod-switch`, `quality-switch`, `drs-snap`, `tier-change` and `thickness-pop`.

**Owner's files.** `src/governor.js`, `src/fluid-quality.js`, the level's code in `src/page-loop.js` (with r3's owner), and the lines that read a level in the GL modules.

### r8 · One owner for GPU programs and targets {#r8}

**Why.** *"Something needs to be pre-warmed so that the first scroll doesn't take so long"* (9 Dec); seven such notes. The audit's fixes 5, 7 and 8; `QUEUE.md`, item 26.

**Today.** Eight modules pump their own shader compiles and eight keep a pool of their own; a lost context is handled in nine places in seven ways. Three of the page's four WebGL contexts and 31 programs are built at load for views not shown. The globe makes a 51 MB target anew on most frames of a long drag at the iPad's size; the zoom child frees and makes 54 to 258 MB under Play. In the laptop's Safari 47% of the skips' causes are targets made in motion.

**Build.** `src/gpu-resources.js`: programs asked for by key and compiled in parallel, off the gesture; targets by capacity, in steps, with a ledger of bytes and a budget; one helper for a context lost and restored, told to the telemetry. What to warm is the plan's field (r3): when a view is chosen, the page asks the plan what its motions will need and makes it at rest, before the first frame a hand can have. The engines of views not shown are built after the first picture.

**Done when.** The stepped census counts no compile and no allocation inside a measured frame, on any cell. On a counting stand-in for WebGL2, sixty frames of a coast on the globe make three textures at most. The check of `QUEUE.md`, item 26, passes twenty times running on the mini. A load builds no program for a canvas that is not shown. The next day's telemetry puts under 2% of the skips on `shaderCompile` and `fboAlloc`.

**Owner's files.** `src/gpu-resources.js` (new), `src/gl-utils.js`, and the pools and pumps of each GL module, a module a commit.

### r9 · A frame budget for every cell of the plan, as a gate {#r9}

**Why.** 99 requests are each one cell that nobody had timed. Principle 8's budget and principle 1's grid runner are "Not built". His ask of Sat 12 Dec, 19:52: *"gate the laptop's frame rate"*.

**Today.** The traces are written by hand (`tools/perf/traces.mjs`): 32 of the Jets, none of the Scrolls, which he made the default print on Sun 13 Dec; none on the ring or in the stereographic view. `npm run gate` is the units and the Chromium ratchet.

**Build.** `tools/perf/budget.mjs`. Its cells are the plan's (r3), at his screens, with the controls over the picture as they stand (his thought of Sun 13 Dec, 09:20, that the pane's opacity costs, is one cell with and one without). Each is measured on the stepped clock (r11): the script, the card's time, the pixels shaded a frame, the compiles and the allocations. A budget for each device, found by holding frames up on purpose until the device begins to lose them. A sample of cells in the ratchet; the whole grid at night on the mini, its table on the daily page; and on a device where one answers: the Pixel through the Intel, Safari on the laptop, r14 for the iPad.

**Done when.** A print or a chart added to the page is in the table with no other edit. A cell over its budget fails `npm run gate`. The Scrolls and the Clocks have cells in the half-plane, on Riemann's sphere, on the ring and on the globe. A build's table stands beside the build's before it.

**Owner's files.** `tools/perf/budget.mjs` (new), `tools/perf/traces.mjs`, `data/budgets.json` (new), `package.json`.

### r10 · The gate gives one verdict, and checks the build it names {#r10}

**Why.** From "Repairing timing, telemetry and regression checks" (Sat 12 Dec; its text with the probes is on his Macs, in gyroscope's `reports/2026-12/`): a new exception passes under the name of the known failure "no error was logged"; a retry that never ran clears a failure; the browser checks can serve an old `docs/index.html` beside new helpers. And `tools/check.mjs` is one file of 28,087 lines, where each session's change meets every other's.

**Build.** One verdict, written by the runner and read by the ratchet, `main-check` and the night: the work declared, every error kept with a fingerprint, each pass held to its own footer, every failure reconciled across the retry; it ends 0, 1 or 2. A build made once into a folder of its own, its digest checked by every worker. `tools/check.mjs` as a harness, and a file a section with an id that stays, so that the baseline names a check by id.

**Done when.** The guide's fixtures give its verdicts: a fourth, new error is "fresh"; A passes and B first fails in the retry is "fresh"; a worker that died is "invalid". A change of the source with no build is seen by the browser, or refused. A whole run names the same failures as before the split.

**Owner's files.** `tools/check.mjs`, `tools/check/` (new), `tools/ratchet.mjs`, `tools/lib/ratchet.mjs`, `tools/main-check.mjs`, `tools/lib/main-check.mjs`, `test/check-baseline.json`. Every session rebases over the split: say in the Discussion when it lands, and land it in one evening.

### r11 · One stepped clock that times all of a frame's work {#r11}

**Why.** The cost ruler (`tools/perf/stepped-cost.mjs`) sees about an eighth of a frame's script, because the draw-ahead runs in `scheduler.postTask`, which it does not time: 0.31 ms of 2.65 on `jets-3333-play`. With the marks on and off the Clocks read the same 0.1 ms, where the page's own timer reads 7.8 and 1.0. Every gain claimed with it is a guess (the audit's fix 2; the guide's T1 and T2). The newer clock of `tools/lib/frames.mjs` does time those tasks: the page has two stepped clocks.

**Build.** One clock for the ruler, the golden frames (r1) and the budget (r9). Every callback the page owns is timed once, on either way of dispatch. Every clock the picture reads is the tool's (`document.timeline` too). `--device <id>` from `tools/lib/devices.mjs`. The pixels shaded a frame, a number no load can move. A run fails when the page's print or chart is not its trace's. The whole report through a pipe. The ledger takes an iPad's run as rows, and sets like beside like only.

**Done when.** Work of 0, 2 and 6 ms planted in each stage raises the sum by exactly that, on all four ways of dispatch (the guide's fixture: 1, 7 and 2 ms read 10). The Clocks' marks, on and off, differ on the ruler as on the page's timer. A valid iPad file of one scenario makes one row.

**Owner's files.** `tools/perf/stepped-cost.mjs`, `tools/lib/stepped-page.mjs`, `tools/lib/frames.mjs` (the clock, with r1's owner), `tools/perf/run.mjs`, `tools/perf/compare.mjs`, the names in `tools/perf/traces.mjs`.

### r12 · An episode's counts are its own {#r12}

**Why.** From the guide (E1 to E3, C1, R1) and the audit's fix 10. A burst of fifteen ghost frames is reported three times over three flushes, and a later window takes an earlier one's peak. A merge of causes can read −1. A first picture 10 ms after the hand reads 0. The collector's tables of swipes take no notice of the page, the build or the host. A replay makes a pan of a page left alone, and a vertical wheel of a horizontal one.

**Build.** Counts by a cursor and a generation, a sample in one episode. Peaks by window. Causes that add up, with a "not known" (`QUEUE.md`, item 24; the collector learns the word first). One start for an input and its first picture. Swipes filtered by their episode's page, build and host. A replay that repeats the action, the times and the length, or says that it cannot. And an episode says who made it: his hand, an agent's run, or a lab (r14 needs the mark).

**Done when.** Each of the guide's probes prints the line it expects. The causes, "not known" among them, add up to the skips on the wire, in the collector and on the daily page. `node tools/repro-episode.mjs` on an episode of a page left alone moves nothing.

**Owner's files.** `src/skip-log.js`, `src/skip-log-format.js`, `src/skip-log-capture.js`, the windows in `src/fidelity.js`, `src/gpu-monitor.js`, the causes in `src/vsync.js`, `src/repro.js`, `collector/` (deployed only from a tree that holds `origin/main`).

### r13 · His verdicts against the meters' readings {#r13}

**Why.** The ghost count's limit rests on two reports of one note (`GHOST_COUNT_JND`); *"No eye has been asked"* (`QUEUE.md`, item 18). A detector of the right kind fired near 31 of his 78 complaints of the picture, where chance gives 29.8 (item 9). His verdicts are there: of the 232 requests 97 were judged against the meter, 20 of them missed and 20 counted, and each note adds one.

**Build.** `tools/verdicts.mjs` reads a day's notes with their telemetry (`tools/lib/notes-telemetry.mjs` has the join) and keeps a line a verdict in `data/verdicts.json`: the note's id, the device and the view, the build, what he said he saw (skips, ghosts, a pop, blur, or that it looks right), and what each meter read in those minutes. A table by meter and print: hits, misses, false alarms. A unit test holds the agreement: a new limit or model may not lower it.

**Done when.** The table is printed from his notes since 2 Dec and stands on the daily page. `GHOST_COUNT_JND` and the pops' limits are fitted to it. His next verdict is in it with no change of code. Sunday's three are rows: 08:16 (ghosts, counted), 09:10 (skips, missed), 10:11 (no ghosts, counted).

**Owner's files.** `tools/verdicts.mjs` (new), `data/verdicts.json` (new), the table on `tools/jerk-daily`'s page. Only his words about the page go into the file.

### r14 · A self-test address {#r14}

**Why.** 62 fixes wait for his look, and "not tried on his iPad" ends most entries of `REQUESTS.md`: the iPads answer only through his laptop. Principle 8 asks for a number from the slowest device he holds before a print ships.

**Build.** `#lab=budget` opens the page as a lab. It plays r9's cells for its build on the stepped clock, in the page itself (`src/repro.js` plays traces already), shows how far it is, and posts the table as episodes marked as a lab's (r12), which the telemetry keeps out of his own use. Nothing starts it but the address.

**Done when.** The address, opened on the iPad, puts that device's table on the daily page within minutes, beside the build before. An agent's headless run carries the same mark. No lab episode is counted as "during use". **His:** whether a device may open it by itself at night stays under "Waits on his word" in `QUEUE.md`.

**Owner's files.** `src/repro.js`, the address in `src/page.js`, the mark in `collector/`, the table on `tools/jerk-daily`'s page.

### r15 · The telemetry's read limit is the paid plan's {#r15}

**Why.** His word, Sun 13 Dec 2026: *"telementry is $5/month plan, the budget is much larger. It's not nearly spent."* The collector still gives the free tier's 5 million rows a day as its limit (`CF_FREE_LIMITS`, `collector/src/worker.js`) and read 92% of it at 10:46 that day; the daily page's sync stops fetching at a share of that (`tools/jerk-daily/lib/store.mjs`), so its page has ended short of the day; and until that day `AGENTS.md` told agents to ask little.

**Build.** The plan and its own allowance in the answer of `/api/usage`, with the day's count beside it. The daily page's sync by that. The hub's line on the reads taken out.

**Done when.** `/api/usage` names the plan and its limit; the 06:05 sync fetches all that is new; the tests of `store.mjs` hold it. `store.mjs` is the lab's device code: the commit says that no device runs it before he approves it again.

**Owner's files.** `collector/src/worker.js`, `tools/jerk-daily/lib/store.mjs` and its tests.

## 8. In what order, and who beside whom

- **First, side by side:** r1 (the frames) and r11 (the clock). They are the proof that every later request is held to.
- **The spine, one after another, one owner at a time in `src/page-loop.js` and `src/disc.js`:** r2, then r3, then r4. r5 goes beside them in its own files.
- **Then the policies:** r6, r7 and r8 each move one kind of decision into the plan. They share the GL modules: one of them in a file at a time, small commits landed the same day. r7's first three steps and r8's new module do not wait.
- **Any time, in files of their own:** r10, r12, r13, r15.
- **Last:** r9 (it needs the plan's cells and the clock), then r14 (it plays r9's cells and needs r12's mark).

A claim says which files it holds. A commit names the request on its `Answers:` line (`Answers: p-2aaa7589-1213-1046-r3, his typed ask of Sun 13 Dec 10:46`). Each request ends in `REQUESTS.md` with what was not tried, and those that change what he sees with **Waiting for his look**.

## 9. His to decide, and not proposed

**His to decide.**

- **Do fixes to the frame path wait while the spine is laid?** For the days that r2 to r4 take, one session owns `src/page-loop.js` and `src/disc.js`. A note about a skip, a pop or a painter becomes a cell and a check at once (r1, r5, r9), and its change of code goes into the plan when the plan is there; a new print or chart waits as well. The other way is to go on as now, with the extraction rebased over each day's fixes: by the history, more than half of them land in those same files.
- **A page that nobody touches.** The week's first hotspot is the Jets of `4∗2` on the Pixel 10 left alone: 1,820 skips, 120 in a thousand frames; on the iPad the Jets of `∗532` left alone are the second. Should an untouched page keep the Jets at full rate, or draw them slower after a while?
- The four that `QUEUE.md` holds under "Waits on his word" bear on r7, r9 and r14: the targets, what a print over its budget does, a soft picture on a simple print, and the lab on his devices at night.

**Not proposed now.** New directories: every moved file is a conflict for a session that has it open. A state object for all of `src/page.js`: r2 and r3 take out of it what the frame needs, and the rest can stay until a request cannot be built without it.

## 10. How this was read, and what was not tried

- **His notes**: the board's ledger of Sat 12 Dec, 23:52 (569 requests, 609 notes, each with its class and, for 97 of these, its judgement against the meter), and his notes of Sun 13 Dec to 10:15. The classes are mine, read from the titles and his words; a note can belong to two.
- **The history**: `git log` of the page's source in `animated-groups-fable` (`standalone/fenchel-nielsen/src`, 312 commits) and here (110, the first import left out). A fix "for these faults" is a commit whose subject has a word of the kind (skip, jerk, smooth, ghost, blur, shutter, pop, quality, tier, meter, telemetry and their like): 155. The age of the lines a fix took out is `git blame` on the commit before it, for fixes of at most 25 files and 400 lines out of a file; the share for all lines is from a sample of 35 of those commits. The count of places that ask which print, chart or device is a search for comparisons with a print's or a chart's name and for the device's class, in the page's own source at each day's last commit.
- **The code**: `src/page-loop.js` from `draw2` to the stages, `D.draw` in `src/disc.js` to line 890, `src/loop.js`, `exposure.js`, `rhythm.js`, `skip-account.js`, `ghost-model.js` whole; the meters' host in the parts cited. Where a line says "the audit", the finding is the audit's, as it stood on `main` at `7a829dd`, and was not read again here.
- **The telemetry**: section 2 says which. The episodes carry a visitor's address and place: none was read or copied.
- **Not tried**: nothing was run on a device, in WebKit or in a browser at all. No request was built. The sizes are estimates. Each "done when" is a proposal: the session that claims it may find a better measure, and says so in its entry. That one plan can hold all of `draw2`'s conditions without a change of any frame is the first thing r3 has to show; r1 is how it shows it.

## 11. The principles these touch

0 (the class, not the case): all fifteen, and r3 most: a note becomes a cell of the plan. 1 (every list, every time): r3, r4, r5, r9. 3 (one shutter): r6. 7 (no change he did not make): r2, r3, r7, r8. 8 (a simple picture is cheap): r8, r9, r11. 10 (the meter agrees with his eye): r4, r5, r12, r13. 11 (a fix is closed where he saw the fault): r1, r9, r10, r14.

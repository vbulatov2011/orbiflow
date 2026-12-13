# The meters: what they cost and what they miss

Read at `main` e5c5ecf (src/ as of 765e20f; the first reading was at df5c945, and main moved three times meanwhile). Nothing in the repository was changed. Line numbers are today's.

## Why the count stood still under Play on Riemann's sphere (his note of 09:10)

**Most likely: the pictures came late in a way the iPad's count forgives or cannot see.** Three things in the code, in the order of what the evidence says.

1. **WebKit's late frames are forgiven.** In WebKit a frame's time is the moment the browser began it. The count places such a frame on the refresh it is for (`src/rhythm.js:53-66`), takes the handover's lateness from the moment it began (`src/ahead.js:50`) and books it at that refresh (`src/vsync.js:731`; the clock at `:526`). A frame begun up to 0.9 of a refresh late loses nothing. Shown in real WebKit on the M5: the page's thread held 8 ms across a refresh twelve times under Play was counted 0, 0 and 0 times on the ball, where Chromium counted 12, 14 and 12 (mr-01).
2. **Nothing watches the card on this painter.** The ball has no fence and WebKit gives no time of showing (`src/clocks-ball-gl.js:405-552`, `src/page-fidelity.js:429-436`, `src/vsync.js:1229`). His iPad's episodes on the view say so themselves: source "2d-blur", queue 0, the frame clock on time, the script 0.12 to 0.24 ms (mr-02).
3. **The top line's paint is not the cause.** In Chromium (the integrator) and in real WebKit (12 of 12 runs here) the painted count follows the count within 109 ms. By the code it can lag up to 250 ms on a 120 Hz clock whose every beat is a picture's (mr-08).

**The one skip at the stop** is the stop's own: a press of the Play key counted a skip in 8 of 24 presses in Chromium on the M5 and 1 of 24 in WebKit (mr-09).

**What differs for the ball and for Play.** Play steps one picture's time whatever the clock says (`src/vendor/motion/motion-60hz.js:418-421`), so a late picture is seen as a jerk and never as a leap. The ball is a WebGL canvas of its own beside the pattern's painter, so it has no GPU monitor, the meter looks at it by drawing it onto a 2D canvas (mr-03), and its looks are described as the 2D painter's (mr-05).

**How to prove each in a stepped browser.** mr-01: the probe below, as a canary; it fails today as WebKit. mr-02: Chromium with `sync=probe`, whose times of showing are the truth, on a ball made heavy on purpose; the fence's verdict frame by frame against the browser's. What the glass of his iPad shows, only the iPad can say.

## What ran

- On this Mac, seconds each, Node on single modules: scratchpad/perf/meters/begun-late.mjs (src/vsync.js), slack-starved.mjs (src/loop.js), ghost-window.mjs (src/fidelity.js today: 0 ghost frames in the clean window; the copy of df5c945: 400), and begun-late-sketch.mjs on a scratch copy of src/vsync.js with one line added.
- On the M5, headless, capped at 6 GB: node tools/play-meter.mjs --webkit (12 of 12 ok at df5c945's build), and scratchpad/perf/meters/_probe-meters.mjs three times (once on df5c945's build, twice on 1ec8b45's): Chromium for Testing and Playwright's WebKit, 16 pages a round. The probe was an untracked file in the worktree orbiflow-read-meters and is deleted; that worktree and its branch wip/read-meters are left there, clean.

The probe, 12 stalls a run, skips counted (three rounds; in the third, two WebKit runs had long gaps of their own):

| held across a refresh | Chromium, ball | Chromium, plane | WebKit, ball | WebKit, plane |
|---|---|---|---|---|
| 0 ms (none) | 0, 0, 0 | 0, 1, 0 | 0, 0, 0 | 0, 0, 0 |
| 4 ms | 1, 1, 0 | 0, 0, 0 | 0, 0, 0 | 0, 0, 7 (gaps of 47 ms of its own) |
| 8 ms | 12, 14, 12 | 12, 12, 12 | 0, 0, 0 | 0, 0, 1 |
| 12 ms | 12, 12, 12 | 13, 12, 12 | 1, 0, 8 (gaps of 80 ms of its own) | 0, 0, 0 |

Not tried: his iPads and phones; Safari itself; a browser on a 120 Hz clock; the whole unit suite and a build (nothing in the repository changed); what a question to a fence costs in WebKit; the cause of the false pops and of the stop's late picture.

## The fixes, in order

| # | id | Fix | Effort | Changes the picture |
|---|---|---|---|---|
| 1 | mr-01 | In WebKit a picture whose frame began late is never counted: the iPad's line stands still while pictures come late | S for the side count and the canary; M for the rule itself | no |
| 2 | mr-02 | No witness of the card for the Clocks' painters: an episode of the ball says "2d-blur" and a queue of 0 | M | no |
| 3 | mr-03 | The meter still looks at the ball and at the globe's shutter by drawing their WebGL canvas onto a 2D one, which waits for the card in WebKit | S | no |
| 4 | mr-04 | The meters' own work is in no span, so nobody knows its share of a frame on his devices | S | no |
| 5 | mr-05 | On the ball a late picture is counted as pops, and the look is described as the 2D painter's | M | no |
| 6 | mr-06 | Pictures drawn by the Clocks' own loop and by the colouring's loop are told to no meter | M | no |
| 7 | mr-07 | The first four pictures of every motion are in no number, and a short stroke is mostly first pictures | S | no |
| 8 | mr-08 | With the pacer at every second refresh and every beat a picture's, nothing queued for after the frame runs; and a lone skip is painted late | S | no |
| 9 | mr-09 | Stopping Play with its key costs a late picture of its own: the "one skip" that shows at the stop | S to M | no |
| 10 | mr-10 | The fluid meter's readback, queued from its timer, answers "more" and can ask the same fence again until its 2 ms are gone | XS | no |
| 11 | mr-11 | Whole-state snapshots still taken in a frame or at every input, and the telemetry's flush in a timer during Play | M | no |
| 12 | mr-12 | The check for an error of the card can never run | XS | no |

### 1. mr-01: In WebKit a picture whose frame began late is never counted: the iPad's line stands still while pictures come late

- **Where:** src/vsync.js:731 (the handover: lateness taken from the moment the frame began, booked at the refresh it is for), :526 (the clock, by the same place), :136; src/rhythm.js:53-66 (a beat that comes up to 0.9 of a refresh late is "begun late" and keeps its refresh); src/ahead.js:50
- **Evidence:** Real browsers, headless on the M5 at the iPad-Chrome size, today's build, Play on the Scrolls (the ball of *442 and the plane of 333), the page's thread held across a refresh twelve times a run, three rounds. Held 8 ms: Chromium counted 12, 14, 12 (ball) and 12, 12, 12 (plane); WebKit counted 0, 0, 0 and 0, 0, 1. Held 12 ms: Chromium 12 every time; WebKit 1, 0, 8 and 0, 0, 0 (the 8 in a run that had gaps of 80 ms of its own). The older count of runs, which the governor reads, saw 12 to 13 of them in WebKit. WebKit gave those frames times 21, 25 and 29 ms after the one before; Chromium kept 16.7 and ran the callback late. src/vsync.js alone in Node, one event told as each browser tells it: 30 skips of 60 events (120 Hz clock) and 60 of 60 (60 Hz) as Chrome, 0 as WebKit; a page that is slow in every frame is counted alike by both (57 and 57 of 60 owed at 20 ms). His iPad that morning (build 98330b1, clock 120 Hz, every second refresh): the three Play episodes on his view of 09:10 had 476, 655 and 373 pictures and 3, 2 and 0 skips; the pictures' intervals were 17.6 to 19.9 ms at the 95th percentile and 20.8 to 21.6 at the 99th, where 16.7 is due; the painter's script (disc.draw) took 0.12 to 0.13 ms a frame in the mean.
- **Change:** Meter first, and no new count on a guess. (1) Keep today's count; beside it count the frames WebKit began late by the rule Chrome is held to (the handover's lateness from the refresh the frame is for, over 0.32 of a picture's time), as a number of its own in the episode and in the line's note. (2) Add stalls of 8 and 12 ms across a refresh, in WebKit, to r5's canaries: its 20 and 40 ms stalls are counted today and would hide this zone. (3) With his word on which of the two numbers is what he sees, fold it into the account. A one-line sketch on a scratch copy (lateness plus t - refreshOf(t) at vsync.js:726) made the 60 Hz rows equal and counted a full page twice (28 where 15 were owed): the rule has to be made inside skip-account's owed and late, with both tables as its tests.
- **Gain, and for which note:** His notes of 09:10 and 09:19 (the count stands, or comes late, under Play), and 08:53 to 08:56 on the iPad: the count moves when a picture is late because the page's thread or the browser was held across a refresh, up to 15 ms on a 60 Hz clock and 7.5 ms on a 120 Hz one. No picture comes sooner by it; every later fix on the iPad is judged by this count, and a meter that costs a late picture there (mr-03) is invisible until it is mended. Whether such a picture is late on the glass of his iPad is not known: only the device can say.
- **Shown by:** A unit test from scratchpad/perf/meters/begun-late.mjs (one event told two ways; it fails on main as WebKit: 0 of 60). A canary in real WebKit from scratchpad/perf/meters/_probe-meters.mjs (12 stalls of 8 ms: at least 10 counted, and 0 in a clean run of the same length). On the device: the new number in his iPad's episodes beside his notes.
- **Changes the picture:** no. **Effort:** S for the side count and the canary; M for the rule itself. **Files:** src/vsync.js, src/skip-account.js, src/rhythm.js, src/skip-log-format.js, test/vsync.test.js, tools/play-meter.mjs

### 2. mr-02: No witness of the card for the Clocks' painters: an episode of the ball says "2d-blur" and a queue of 0

- **Where:** src/clocks-ball-gl.js:405-552 (no fence, no monitor); src/page-fidelity.js:394-438 (activeGpuMetrics falls to :429-436); src/disc.js:1267; src/page-meter.js:537-540; src/vsync.js:775 (the rule for a queue), :1229 (no times of showing in WebKit)
- **Evidence:** By reading: only chain-gl and fluid-gl carry src/gpu-monitor.js; the ball and the sphere's shutter have none, so noteGpuQueue is never called for them. His iPad's episodes on the ball that morning: gpuMetrics.source "2d-blur", gpuQueueMsMax 0, gpuInFlightMax 0, no timer; the frame clock on time (99th percentile 21 ms) and the script 0.12 to 0.24 ms. So if the card finishes the ball's picture late (every pixel is worked out on it), nothing on the page can say so.
- **Change:** A fence on the ball's and the shutter's context (createGpuFenceTracker, src/gpu-monitor.js:10): pushed after the draw, asked at every beat, the handover's beat included; the painter is named in gpuMetrics.source; a picture whose fence had not answered at its handover beat is a lost refresh by the card; and "not known" where there is no witness (QUEUE.md, item 24).
- **Gain, and for which note:** His notes of 09:10, 08:58 and the Clocks on the globe: says whether the card is what is late, which the ball's own cost (another reader's area) cannot be judged without. What a question to the fence costs the iPad's thread at every beat is not known: measure it there before it stays on.
- **Shown by:** A counting test with a stand-in for WebGL2 whose fences answer by script: the monitor is fed, the episode names the painter. In a stepped Chromium with sync=probe, whose times of showing are the truth, on a ball made heavy on purpose: the fence's verdict against the browser's, frame by frame (orbiflow.sync.frames()). On the device: the queue in his iPad's episodes.
- **Changes the picture:** no. **Effort:** M. **Files:** src/clocks-ball-gl.js, src/clocks-shutter-gl.js, src/clocks-view.js, src/disc.js, src/page-fidelity.js, src/page-meter.js, src/vsync.js, src/skip-log-format.js

### 3. mr-03: The meter still looks at the ball and at the globe's shutter by drawing their WebGL canvas onto a 2D one, which waits for the card in WebKit

- **Where:** src/page-meter.js:322-363 (the shutter chosen at :327, drawn at :340-356, looked at with look() at :363); when: :386-437 (every 500 ms on a tablet or phone while moving, 90 ms on a desktop, at once on a change, and from a 32 ms timer at :432); src/canvas-probe.js:9-16 and :278 (lookAt, the card's own copy, is not used for these)
- **Evidence:** Real WebKit, headless on the M5, Play on the ball, 4.5 s a run: 11 or 12 such draws a run in each of twelve runs; they took 5 to 22 ms of the page's thread in a run, one draw 13 ms and one 11 ms (WebKit's clock gives whole ms); in Chromium 0.2 to 1.0 ms a run. src/canvas-probe.js has its own table from his M4 iPad's size: a WebGL canvas "left with the card" 2 to 31 ms a look, the card's own copy 0 to 1. The browser section that guards this (tools/check.mjs:27140) counts reads sooner than three frames, not waits, so it passes.
- **Change:** Where the layer under the marks is a WebGL canvas of the Clocks, look with looker.lookAt(canvas, ground, got, marks), as the Ripples do (src/page-fidelity.js:440-483). Both canvases keep their picture (preserveDrawingBuffer), so the look may come in any frame.
- **Gain, and for which note:** Takes a wait for the card off the page's thread two to three times a second under Play on Riemann's sphere and on the globe's Clocks in WebKit. That wait makes the next frame begin late, which the iPad's line does not count (mr-01). His note of 09:10. The iPad's milliseconds are not known; before today's 09:28 commit the same look read the picture at once.
- **Shown by:** The section at tools/check.mjs:27140 with one more spy: as WebKit, no drawImage of a WebGL canvas onto a 2D one. It fails on main for "clocks, the ball". Then the probe's count in real WebKit (11 or 12 a run today, 0 after). The pop meter reads the card's mean in place of the 2D canvas' own: run the nine-view comparison of 0bb4a9c again.
- **Changes the picture:** no. **Effort:** S. **Files:** src/page-meter.js, src/canvas-probe.js, tools/check.mjs, test/canvas-probe.test.js

### 4. mr-04: The meters' own work is in no span, so nobody knows its share of a frame on his devices

- **Where:** src/page-loop.js:1360-1390 (afterFrame) and src/page-fidelity.js:586-903 (afterFrameFidelity); src/loop.js:342-384 (the slices after a frame); src/page-meter.js:716-725 (handover and frame end); src/loop.js:726-736 (slackRuns, slackDefers: counted, sent nowhere)
- **Evidence:** By reading: the five stages of the loop are registered without spans, and afterFrame is no stage; an iPad episode's topStages hold disc.draw alone. On the M5 with a short log the whole snapshots are small: orbiflow.sync.get() 20 to 46 us, a forced paint of the line 23 to 50 us, the telemetry's tick 20 to 31 us, a flush 0.5 ms for 5.5 kB (means over 60 to 200 calls under Play). Nothing was measured on a phone or an iPad.
- **Change:** Stages meters.frame (afterFrameFidelity), meters.slack (by key), meters.handover and meters.end in src/perf.js, sent in the episode's topStages with slackRuns and slackDefers. tools/perf/stepped-cost.mjs times the tasks after a frame since 260eaea.
- **Gain, and for which note:** Every other finding here gets a number from his own devices, and a meter that grows is seen the day it does (the audit's fix 4 asked for this stage; it is still missing).
- **Shown by:** A stepped trace on the ruler with the new stages, at the iPad's and the Pixel's sizes; then the iPad's and the Pixel's episodes.
- **Changes the picture:** no. **Effort:** S. **Files:** src/perf.js, src/page-loop.js, src/loop.js, src/page-meter.js, src/skip-log-format.js, tools/perf/stepped-cost.mjs

### 5. mr-05: On the ball a late picture is counted as pops, and the look is described as the 2D painter's

- **Where:** src/page-fidelity.js:870-880 (the look's description: renderPath from disc.renderPath(), which says "2d-blur" for the ball); src/page-meter.js:358-361; judged in src/fidelity.js:988-1010 and :443-504
- **Evidence:** The integrator's probe on the M5 (scratchpad/perf/main-loop-findings.md, item 2): three stalls of 55 ms under Play on the ball gave "10 skips, 10 pops", on the plane "9 skips, 0 pops". His iPad's line that morning read 178 to 228 pops; the Play episodes on his view carry 2 to 10 each (luma-pop, sharpness-pop, flicker-pop). The cause is not traced here.
- **Change:** The ball says what it drew (its name, its exposure's taps and steps: ball.taps(), ball.steps()) in the frame's one report (r4), and the judge allows a step's worth of change after a late picture.
- **Gain, and for which note:** His line stops counting pops he cannot see on Riemann's sphere (09:10; the telemetry's 12 pops in a thousand frames on the Scrolls).
- **Shown by:** The integrator's probe as a canary of r5: three stalls under Play on the ball, 0 pops (10 on main). A forced step of quality must still count one.
- **Changes the picture:** no. **Effort:** M. **Files:** src/page-fidelity.js, src/page-meter.js, src/fidelity.js, src/clocks-view.js

### 6. mr-06: Pictures drawn by the Clocks' own loop and by the colouring's loop are told to no meter

- **Where:** src/clocks-view.js:1500-1515 (its own requestAnimationFrame; draws at :1512); src/tc-over.js:414; the only callers of recordFrame: src/page-fidelity.js:597 and src/page.js:317, :846, :934
- **Evidence:** By reading. While the pattern rests and the Clocks turn, or a colouring changes, pictures are drawn and no frame, skip or episode is counted. Under Play the colouring draws inside the browser's own frame, not ahead, so its time is added to every handover: his episode of 09:19:53 had 39 skips in 1079 pictures, 10 of them by the handover, where the Play episodes before it had 0 to 3; that a colouring was on in it is read from the action tc in the episode before and from his note, not from a field of its own.
- **Change:** Both loops file the frame's one report (r4) and draw as a stage of the page's loop, or through requestFrame, so that they are timed and handed over like every other picture.
- **Gain, and for which note:** His notes of 09:19 (a colouring under Play skips), 08:58 (the Clocks zoomed in turn by this loop at rest) and 09:04 if the print moves by itself: what he sees at rest can be counted at all.
- **Shown by:** A counting test: the Clocks' tick with a stand-in meter records as many frames as it draws (0 on main). r5's clean run and a stall planted at rest in a stepped browser: counted (not on main).
- **Changes the picture:** no. **Effort:** M. **Files:** src/clocks-view.js, src/tc-over.js, src/page.js, src/page-fidelity.js, src/loop.js

### 7. mr-07: The first four pictures of every motion are in no number, and a short stroke is mostly first pictures

- **Where:** src/vsync.js:15 (GRACE_FRAMES = 3), :401 (nothing is lost there), :536, :748-750, :897-898 (a "cold-start hitch" only from 45 ms by the clock, 25 ms by the handover, 35 ms of work)
- **Evidence:** By reading: a late picture among the first four of a stretch is counted nowhere unless it is that long, and then as an anomaly, not in the line. Each stroke, each press of Play and each rest begins a stretch.
- **Change:** The count's rule stays. An onset number of its own in the episode and in the line's note: the first pictures that were late by the steady rule, and the worst of them.
- **Gain, and for which note:** His notes of 10:12 ("skips at the beginning, then is good") and 08:53 (many short strokes around the page) get a number; the work of a first picture (programs, tables, the first laying) becomes a target that can be measured.
- **Shown by:** A unit test on createSyncMonitor: the second picture of a stretch handed over 12 ms late is in no number on main, and is one onset after. r5: a stall on picture 2.
- **Changes the picture:** no. **Effort:** S. **Files:** src/vsync.js, src/skip-log-format.js, src/page-meter.js, test/vsync.test.js

### 8. mr-08: With the pacer at every second refresh and every beat a picture's, nothing queued for after the frame runs; and a lone skip is painted late

- **Where:** src/loop.js:425-429 (later), :445-449, :501-505, :572-574; the rescue for the line alone: src/page-meter.js:724; the lone skip: :626-629 calls paintLatency(false), which returns at :794 when the line was painted under 150 ms before
- **Evidence:** src/loop.js alone in Node: 240 pictures; the queued look and the paint ran 240 times with the pacer at every refresh, 120 of 120 with an empty beat between pictures, and 0 of 240 when every beat was a picture's. His iPad ran at 120 Hz, every second refresh, in all 23 episodes of that morning on Riemann's sphere; how many of its beats were empty is not known. In real WebKit at a 60 Hz clock the painted count followed within 109 ms in 12 of 12 runs (tools/play-meter.mjs --webkit).
- **Change:** One rule for the work after a frame: when no empty beat has come for a few pictures, the cheap keys run in the frame-end task under their budget; and the rescue paints a lone skip with force.
- **Gain, and for which note:** His note of 09:19 ("the count comes late"): by the code the painted count can lag up to a quarter of a second there, and the meter's looks, the fluid's readback and the Ripples' probe otherwise run from timers at any moment of a frame.
- **Shown by:** The Node experiment as a unit test (0 of 240 on main). tools/play-meter.mjs on a clock of 120 Hz whose beats come 18 ms apart: the painted count within 100 ms.
- **Changes the picture:** no. **Effort:** S. **Files:** src/loop.js, src/page-meter.js, test/loop.test.js, tools/play-meter.mjs

### 9. mr-09: Stopping Play with its key costs a late picture of its own: the "one skip" that shows at the stop

- **Where:** src/play-controller.js:847 (stopPlay: finishMotion, fenceFlat for a flat surface, settleAll, all inside the click); src/page-ui-input.js:671-685 (the click)
- **Evidence:** On the M5, headless, 48 presses of the key under Play on the Scrolls: a skip was counted at the press in 8 of 24 in Chromium ("the frame clock came 33.3 ms after the frame before", "handed over 9.6 ms after the frame's time") and in 1 of 24 in WebKit, which forgives most of them (mr-01). What in the stop takes the time was not traced, and the probe's own question to the page just before the press is not ruled out.
- **Change:** The press only asks for the stop; the settling is done in the next frame's own turn, inside the loop, where it is timed and drawn ahead.
- **Gain, and for which note:** His note of 09:10 (one skip at the stop). On a slower device the stop is longer; how long is not known.
- **Shown by:** The probe's stop column: 0 of 24 in Chromium. A stepped trace of a press with the stop's work as a stage.
- **Changes the picture:** no. **Effort:** S to M. **Files:** src/play-controller.js, src/page-ui-input.js, src/page-loop.js

### 10. mr-10: The fluid meter's readback, queued from its timer, answers "more" and can ask the same fence again until its 2 ms are gone

- **Where:** src/page-meter.js:613 (the arrow returns runFidelityReadback's true, :580); the slice at :590-594 returns nothing; src/loop.js:356-368 runs a slice that says "more" again
- **Evidence:** By reading; the audit's fix 4 named it and it is still there on the timer's path (every 180 ms while the Jets move, unless the frame's own slice replaced it under the same key). Each question to a fence is a call that waits for the browser's GPU side in WebKit. Not timed here.
- **Change:** The slice returns nothing; a fence that is still pending is asked again in the next frame.
- **Gain, and for which note:** Up to 2 ms of the page's thread after a frame, five times a second, on the Jets (his phone's note of 08:16; the Pixel 10's 37.5 skips in a thousand frames). How often the spin really runs on the phone is not known.
- **Shown by:** A unit test with a fence that stays pending: one question a drain (on main: as many as fit in 2 ms). The meters.slack stage of mr-04 on jets-3333-play.
- **Changes the picture:** no. **Effort:** XS. **Files:** src/page-meter.js, test/loop.test.js

### 11. mr-11: Whole-state snapshots still taken in a frame or at every input, and the telemetry's flush in a timer during Play

- **Where:** a counted ghost frame: src/page-fidelity.js:326, :675 -> src/skip-log.js:1441-1445 (view, GPU sample, fidelity.get() at src/fidelity.js:1098, ghost window); a skip: src/page-meter.js:646 -> src/skip-log.js:1447-1493 (the whole sync log, src/vsync.js:1012); the line's paint: src/page-meter.js:765-790 (three snapshots, two sorts) and :846-871; a wheel event: src/skip-log-capture.js:632-639 -> src/skip-log.js:1429-1439; a slider input: src/skip-log-capture.js:677 -> src/skip-log.js:898-915 -> src/page-fidelity.js:937 (the line's face for one grade); a pointer move: src/skip-log.js:777-779 (fluid.stats()); every frame: src/vsync.js:530-533, :739-743, :890-894 (up to 24 window marks each) and src/fidelity.js:692 (up to 32); the flush: src/skip-log.js:1412-1416 (12 s after the first skip, in a timer) and :1108
- **Evidence:** By reading, at today's head. On the M5 they are tens of microseconds each (mr-04's numbers) and a flush half a millisecond: not a cause of his skips there. In real WebKit the Jets of 3333 at x16 counted 151 to 153 ghost frames in 3.6 s, so that path ran as often. A phone's numbers are not known.
- **Change:** Counters and a mark in the frame, the copy once at the flush; the skip's bookkeeping in a slice after the frame; the paint from live reads (cursor(), pops(), grade()); the flush when the motion rests or in a slice with a budget.
- **Gain, and for which note:** Hygiene: less garbage in the frames of the Jets on the phone (08:16) and of a ghosting run (08:58). Small where it was measured.
- **Shown by:** Spies that count getView, getFidelity and getSync in a frame, a move and a wheel event (target: none outside a flush); the meters stages of mr-04 on a phone.
- **Changes the picture:** no. **Effort:** M. **Files:** src/skip-log.js, src/skip-log-capture.js, src/page-meter.js, src/page-fidelity.js, src/vsync.js, src/fidelity.js

### 12. mr-12: The check for an error of the card can never run

- **Where:** src/page-meter.js:512-517 (returns while loop.isActive()); its only caller is src/page-fidelity.js:895, inside the frame, where src/loop.js:723 always says active
- **Evidence:** By reading; not run. So the anomaly "gl-error" (src/page-meter.js:497-510) cannot be recorded by the page any more, whatever the card says.
- **Change:** Ask from endStreak, at rest, no oftener than every 10 s as now (the question waits for the card, so never in motion).
- **Gain, and for which note:** A meter that looks again: a context that has gone wrong on his iPad is in the telemetry.
- **Shown by:** A spy test: after a motion ends the check is queued once (never on main).
- **Changes the picture:** no. **Effort:** XS. **Files:** src/page-meter.js, src/page-fidelity.js

## Mended since the audit (read again today)

- **The Ripples' probe and the blank-screen probe no longer read the picture at once** (fix 4): `src/canvas-probe.js`, commit 0bb4a9c of 09:28 today. Left: the Clocks' WebGL canvases (mr-03), and the Surface on a phone (QUEUE.md, item 24).
- **The ghost window no longer falls back to everything since the last reset** (fix 10): `src/fidelity.js:732-840`. The audit's repro (400 ghost frames, then 1,100 clean ones read at every frame) reports 0 today and 400 on the copy of df5c945.
- **A pointer move no longer copies the sync log and the fidelity state**, and the frame count is read lean (`src/skip-log.js:144-149`, `:777-798`; `src/vsync.js:1004`). Left: `fluid.stats()` at every move.
- **A wheel event after the first of a batch no longer snapshots the view and the controls** (`src/skip-log-capture.js:637-639`). Left: `recordAction` at every one, and a slider's input unchanged.
- **The frame is told to the telemetry once a pane**, not twice (`src/page-fidelity.js:825-834`).
- **Still as the audit found them:** the fluid readback's spin (mr-10), the line's paint from three whole snapshots, the skip's bookkeeping inside its callback, the flush in a timer (mr-11), and no stage for the meters (mr-04).

## What still waits for the card, or copies everything, in a frame today

| What | Where | When | Known cost |
|---|---|---|---|
| A WebGL canvas of the Clocks drawn onto a 2D canvas | `src/page-meter.js:340-356` | 2 to 3 times a second moving, and at every change | M5 WebKit: about 1 ms, twice 11 to 13 ms; iPad not known |
| A small canvas read three frames later, inside the browser's frame | `src/canvas-probe.js:108-119` | each look in WebKit | M5 WebKit: 1 to 7 ms in 11 or 12 reads (a clock of whole ms) |
| The card's own copy, its mips, and three questions about its state | `src/canvas-probe.js:167-246` | each look at the Ripples and the Surface in WebKit | the file's table: 0 to 1 ms |
| A fence set and asked for every frame | `src/gpu-monitor.js:28-62` | chain-gl and the fluid | not measured in WebKit |
| The fluid readback's fence asked over and over | `src/page-meter.js:613` | up to 2 ms after a frame | not measured |
| The Surface on a phone | QUEUE.md, item 24 | each look | Pixel 9: 11 late pictures with the looks, 7 without |
| The page's colours asked of the browser | `src/page-meter.js:334-338` | each look at the 2D Clocks | not measured |
| View, GPU sample and fidelity copied | `src/skip-log.js:1441-1445` | every counted ghost frame | M5: tens of us |
| The whole sync log copied | `src/skip-log.js:1447-1493` | every skip, in its callback | M5: 20 to 46 us with a short log |
| Three snapshots and the line set anew | `src/page-meter.js:765-892` | every 150 ms moving | M5: 23 to 50 us |
| The episode built and stored | `src/skip-log.js:1108`, `:1412-1416` | 12 s after the first skip, in a timer | M5: 0.5 ms for 5.5 kB |

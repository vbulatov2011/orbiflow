# Work that waits for no word of his

His words, Fri 11 Dec 2026: *"I want to make sure the development continues without so much human
intervention."* This is the list an agent takes work from when it has no ask of his in hand. It began as
section 6 of the meta-analysis written for him that day, [Why you find the problems before the checks do][report]:
agents fixed the case he named in about two hours, nothing checked that the fix held on his device, and he was
the only test that ran on his devices each day. The letters in brackets, (a)1 to (c)4, are that section's.

How to use it:

- A note of his comes first, and so does a NEW failure of the ratchet. After those, take the first open item
  here that you can finish, and say so in your commit (`Answers: QUEUE.md, item 3`).
- An item is done when its "Done when" is true. Move it to "Done" with the commit, in the same commit.
- If you find work that keeps him out of the loop and is not here, add it, with its reason and its "Done when".
- "Waits on his word" is his. Do not settle one of those by guessing; when he answers, move it up with his
  words and the date.
- Since Sun 13 Dec 2026 fifteen requests on the board take up the systemic items below, each with its spec in
  [Why each day brings more skips](docs/reports/skips-ghosts-refactors/report.md) (his typed ask of that day, in
  `REQUESTS.md`): item 5's grid runner is r3, r5 and r9 there; items 9, 18 and 24 are r5, r12 and r13; items 16 and
  17 are r6; item 26 is r8; the verdict of item 2's run is r10. Claim the request on the board, not the item, and
  move the item to "Done" with it.

[report]: docs/reports/why-you-find-problems-first/

## Open, in order

### 1. Main passes its browser checks ((b)1)

On Fri 11 Dec 2026 main failed 96 of its 2,185 browser checks at build `0249308`, on the mini with four
workers (100 and 95 of 2,183 in two runs of the build before; the names: `test/check-baseline.json`). Where this page came from, 2 failing checks became 85 in four days, and a new break
was one name among dozens. The ratchet (`tools/ratchet.mjs`) keeps the list from growing; this item empties it.

The failures come in groups by section (`node tools/ratchet.mjs --list` prints them, the largest first). On
that day: the key of the views and the charts' switchers (28 checks in four sections), the title's row (9),
`oo33` with the chainmail (5), the commas drawn round (5), the weave on a polygon of mirrors (4). Each is one of
two things: the page changed at his word and the check
still asks for the page as it was (bring the check to his later word, and cite the note), or the page broke
(mend the page). Do not delete a check to make the count fall: a check that asks for something he no longer
wants is rewritten to what he wants now.

*Sat 12 Dec 2026:* 96 became 38 names. The key of the views and the charts' switchers, the famous ones, the rows of the
views' list, the chainmail's drags and sliders are mended or brought to his later word. What is left is the prints
(the Kagome and the Weave on mirrors, the commas drawn round, the funnels' tint, the Jets' strokes and specks).

*Sun 13 Dec 2026:* 38 names. One is a new check ahead of its mend (the ring of a mark with a number in it), and two pass on
the laptop and fail on the mini (a corner cell of the Chain on `22222`; the first turn after a switch, item 26). The whole suite,
2677 checks in 216 sections, takes half an hour on the mini with four workers.

**Done when** `node tools/ratchet.mjs --jobs 4` ends with "0 fail" and `test/check-baseline.json` names
nothing. After each group: `node tools/ratchet.mjs --filter '<section>' --tighten`.

### 2. The whole run after every push, and each night ((b)1, (b)4)

One command that, on a lab machine, takes main as it is, runs the units, the ratchet over every section, the
two-host telemetry check and the stills, and leaves the result where the next agent and the daily page read it:
which checks are new failures, by name, and whose commit brought them. Workers of a swarm merge through it, one
owner to a group of files.

**Done when** a push that adds a failing check is named, with its commit, within the hour and without him.
Where it runs and when is his (below); the command can be written and run by hand before that.

**Its nightly part, from the night its jobs are installed** (`tools/jerk-daily/launchd/install.sh --load`; its
README): at 00:20 the Intel starts the lab on the mini, in a clone of its own at `origin/main`:
`tools/clocks-sweep.mjs`, Play at ×4 over his views and the prints (`tools/jerk-daily/lab/play4x.mjs`),
`tools/perf/stepped-cost.mjs`, and, when 16 of its 45 minutes are left and the mini's load is 8 or under, the
whole ratchet, which names the failures `test/check-baseline.json` does not. The result is
`nights/<key>/lab-mini.json` in the tool's data folder on the Intel; the 06:05 private page shows it under
"Main's health" and "Play at 4x". Still open here: a run after every push, within the hour; the commit that
brought a new failure; the units in the same run; the two-host telemetry check; the stills (item 10).

*Sat 12 Dec 2026:* the command is there, `node tools/main-check.mjs`. It takes origin's main into a clone of its
own, builds it, runs the units and every section, and with `--all` the two-host check and the stills. It names the
commit behind each new failure: it halves the commits since its last whole result, and builds each one it asks,
because the browser checks open the built page. It leaves `~/.cache/orbiflow-main-check/latest.md`. Still open: the
clock that calls it after a push (`--if-moved --load-max 8` is the form for one; which machine, and when, is his),
and the daily page reading its result.

### 4. Every check stands at one of his screens ((b)2)

`tools/lib/devices.mjs` has his five devices and the page's sizes in Spacesheep's frame. `tools/check.mjs` still
has its own (counted on 11 Dec 2026): 61 sizes, a phone he does not use (390 by 844) on 55 lines, 30 phone
profiles written section by section, and none at his laptop's, his iPad Chrome's or the Pixel 10's size.

**Done when** no section of `tools/check.mjs` names a size of its own: a unit test reads the file and fails on a
literal viewport that is not taken from the table.

### 5. A rule of his is answered by a sweep ((b)3)

Six of the eleven interface faults that came back to him came back because a check had pinned the one case he
named. The sweeps that would have answered most of them: gestures × panes × inputs; the pencil's width on every
surface (`tools/pen-width.mjs` computes it; nothing runs it); marks only while their layer is on; scrolling
without a ceiling, and a rosette's centre held; menus alike across views and devices; every key pressed (it
acts, or it is gray and says why); names, not paragraphs (a budget for words). Their common part is the grid
runner over surface × print × chart that `DESIGN_PRINCIPLES.md` lists as not built under principle 1.

**Done when** each of these has a tool that exits 1 on a breach, is run by item 2's command, and has its line
in the principles' "How to hold it".

### 9. The picture's detectors tell a good moment from a bad one ((a)5)

A detector of the right kind fired near 31 of his 78 picture complaints, where chance gives 29.8. The top bar
said "sharp" at 11 of his 18 complaints of blur. The detector for a pixelated centre fires in 84.6 % of the
laptop's interactive stretches; the ghosting detector is a formula on speed and reads no pixel. The telemetry now
logs `topbarGrade`/`sharpnessGrade` matching the bar, and the collector keeps them since the telemetry audit of
Sat 12 Dec 2026 (it had dropped them); `tools/notes-telemetry.mjs` prints the grade the bar showed.

**Done when** the telemetry logs the grade the bar shows (`topbarGrade` wired); the centre's detector is re-tuned
against his notes; ghosting has a measure that reads pixels; and the three are tried against his complaints
again, misses and false alarms both (principle 10). He judges the stills.

*Sun 13 Dec 2026, found on the way:* in Chromium the 32 px that the meter judges are single pixels of the picture and not its
means, so fine lines that move by a pixel change them. On the Ripples their edges read 0.056 where every pixel's mean has 0.031,
and a hand that moves the Ripples for six seconds brings two to six pops of thickness that are probably this. In WebKit they
are means now. A copy four times as fine, averaged in the worker, would do the same in Chromium; the limits were set on what is
read today, so they have to be tried again with it. And on the light page the empty part round the Ripples' disc counts as
black (edges 0.23 for 0.09): the ground under it would mend that, and would blind the search for a missing piece, which looks for
black.

*Sat 12 Dec 2026:* ghosting has its measure that reads pixels, `tools/perf/motion-naturalness.mjs` (the report:
[Why 60 Hz ghosts, and what a natural blur is](docs/reports/ghosting-at-60hz/)). It is a tool for a change and for
the night, not the top line's number: items 16 and 18 are what is left of this clause. The other clauses stand.

### 10. The stills, each night, where he looks ((a)6)

`tools/contact-sheet.mjs` makes them on demand. Twenty-one of his 78 picture complaints had no detector at all:
until item 9 the cross-device look at the picture is by eye, and it should cost him a glance.

**Done when** item 2's command makes the sheet at the views he used most the day before, and the sheet is
published where his morning page links it.

### 11. A place for his verdict ((c)2)

His device ran 79 of 79 fixes; nothing records whether he judged them, and 34 of the 58 notes on faults he
raised more than once came after an earlier note on the same fault had been reported built. Until there is a page with a tap, an entry of
`REQUESTS.md` that claims a fix says what waits for his look (the address that opens the fixed view, and the
device he spoke from), and his verdict is added to it when a later note gives one.

**Done when** each fix that waits is listed with its link in one place he opens, and "gone", "still there" or
"not looked" takes him one tap.

### 12. One ledger, not broadcasts ((c)1)

Ten interface notes and 12 of 47 spoken notes on speed reached no session. `REQUESTS.md` is the ledger's first
form: every note of his once, with its telemetry (`tools/notes-telemetry.mjs`).

**Done when** each note has, in one record, the session that owns it, the commit, the build, whether his
device ran that build, and his verdict; and agents take notes from that record.

### 13. An unfolding for every surface that can have one

His ask of Fri 11 Dec 2026, with the audit [The State of Unfolding][unfolding] beside it: "try to find add
unfolding animations to the missing categories". That day 99 of the catalogue's 146 surfaces had one; his ask
brought it to 131 (`REQUESTS.md`, "unfolding animations for the categories that had none"). Eleven are left
that can have one, and their key is gray and says "No unfolding yet":

- (the sphere's cross-caps `×`, `2×`, `3×` have theirs since the evening of Sat 12 Dec: `src/unfold-projective.js`);
- a handle beside a cusp or a mirror, `o∞`, `o∞∞`, `o∗∞` (`src/unfold-handle.js` takes finite cone points only);
- a handle beside a funnel, `of`, `oof`, `off` (the same engine, with an open side for the funnel's waist, as
  `src/vendor/folding/hyperbolic/kaleido.js` has one since that day);
- the hyperbolic cross-caps `23×`, `×××`.

His note of Fri 11 Dec 2026, 23:00, names one of them: "The OFF doesn't have an unfolding" (`off`, the first to take).

Four cannot (`1`, `•`, `ff`, `22f`), and say why. The sliders are followed by none: a Length on the card does
not change the unfolded tile.

**Done when** `orbiflow.state().unfold` names a key on every entry of the catalogue but those four and the bad
orbifolds; each new kind begins on its figure (`test/unfold-starts.test.js` takes the catalogue, so a new unfolding
is held from its first day) and is in the lists the unit tests and the browser section of that ask read (they take
theirs from `src/famous-data.js`); and the audit's page is made again from the page as it is.

[unfolding]: https://spacesheep.dev/@yaroslavvb/the-state-of-unfolding

### 16. The night reads the frames of every shutter

His words, Fri 11 Dec 2026: *"something is not measuring the unnaturalness right now"*. The top line's ghost
count is a formula on the step and on the taps a shutter says it took; on Sat 12 Dec 2026 it graded the Ripples
at ×16 "none", 0.059, on a build whose smear lay a frame ahead of the picture as a comb, and again on the build
that mended it. `tools/perf/motion-naturalness.mjs` reads the frames instead: it scores what an eye sees of
the page against what it sees of the motion itself, beside ideal shutters as yardsticks; with `--fingerprint`
it fits when each frame's light was gathered; and its "copies" line reads the comb a frame keeps. It is run by
hand.

**Done when** item 2's command runs it each night over the list (a view for every shutter and chart: the pane
on the disc, the plane, the half-plane and the ring; the globe, the stereographic sphere and Peirce's square;
the Clocks, the Ripples and the fluid on each; Unfold and Zip; under Play at ×4 and ×16, a drag, and a
generator's click), fails where a frame's fitted exposure is not the rule's (`src/exposure.js`: its centre
ahead of half a step behind the pose, light kept under 0.97 or over 1.03, the page's score more than half as
much again as its yardstick's, a patch whose copies are over one and a half times the camera's, or two passes
that do not name one moment), and puts the table on the morning page beside the telemetry's.

### 17. What the exposure still leaves out

Found on Sat 12 Dec 2026 by the measure, and not mended (the numbers are the rms difference in L* between what a
resting eye sees of the page and of the motion; `REQUESTS.md`, the entry of Fri 11 Dec 2026, 20:30):

- **The fluid's zoom child on the sphere has no shutter and does not fade under Play.** *Resolved Sat 12 Dec 2026 (`c16db4f`):* `src/fluid-sphere-zoom-gl.js` (`sphereShutFade`) and `src/fluid-gl-render.js` fade and suppress the unshuttered child inset under Play/drag shutter travel. On stereographic `532` at ×16, fixating L\* RMS drops from `3.82` (`3.95x` `box1`) to **`1.31`** (`1.35x` `box1:0.97`, `copies 0.92 -> 0.13`).
- **The fluid's one-pass shutters take 8 jittered taps at any speed** (the Riemann, projective and log-polar
  charts, and the fluid in Peirce's square): *Upgraded Sat 12 Dec 2026 (`c16db4f`):* linear-light + mip-LOD `E_CHART_SHUT_FS` (up to `72` taps, unjittered when tap spacing `<= 1.8 px`) in `src/fluid-gl-render.js` plus 2-pass Peirce rotation / 64-tap 1-pass pan (`src/fluid-sphere-gl.js`), lowering `532` Peirce Fluid Play ×16 from `2.03` to **`1.06`** (`1.11x` `box1`, `copies 0.82 -> 0.15`) and `2222` Riemann Fluid Play ×16 from `3.17` (`ghost 0.902`) to **`1.42`** (`ghost 0.059`, `1.32` sliding).
- **The Clocks in Peirce's square, at two corners.** *Resolved Sat 12 Dec 2026 (`b42b3a3`):* `src/clocks-mesh-gl.js` emits `empty` quad strips first at `alpha=1` over `bg` (`emptyFirst: true`) so overlapping subdivided branch-point quads do not stack alpha under the shutter (`#k=532&chart=peirce&print=clocks&marks=0&rate=16&play=1`: `4.22` -> **`1.61`** L\* RMS, `0.95x` `box1:1.69`; worst corner `9.69` -> **`1.84`**).
- **The Ripples on the globe stay a third above a one-frame camera's,** before and after their shutter was
  turned round: 0.54 against 0.39 over the patches that slide as one piece at ×16 (0.52 before), 0.51 against
  0.38 in his view of 20:23, 0.70 against 0.59 on `∗532` at ×8. The fit puts the exposure's place and length
  right and leaves 1 to 9 % of a frame unexplained by any mix of the motion's pictures. Not looked into: the
  two passes' resampling of thin bright rings, or the rings' own motion.
- **Commas on a hyperbolic surface have no shutter that works:** 3.33 against 3.43 with none. Their outlines
  are drawn sharp on `#c2` (`disc.js` refuses the 2D blur when the page draws over the print).
- **A print's own change is not exposed.** The edge of a scroll's fill, the Ripples' rings, the Unfold's
  journey and Zip's steps step at 60 Hz: a shutter here exposes the camera's step alone. Under Play it costs
  little by the measure (the Clocks at ×4 1.52 beside a camera's 1.51; on the plane at ×16 1.80 beside 1.70);
  a fast animation of a print at rest has not been measured, and that is where it would show.
- **Layers that ride sharp over a blurred print** (principle 3): in the pane the rim, the names, the cut's
  preview, the rungs and the selection; Zip's labels; the Unfold's marks are stretched, on stored values.
- **The frame a lifted finger leaves is drawn sharp.** A lift two frames after a drag of 100 px a frame had
  stopped set the picture down 20 px on, with no shutter (the pane's pointer-up flush).
- **The soft end takes the pane's fastest way for the whole picture.** In the half-plane and on the ring the
  fastest point goes two to three times as far as most of the ink (48 px against 26 to 47; 38 against 12 to
  14), so slow parts are exposed longer than their own speed asks. By the measure that was level or better
  (the ring's Voronoi 1.24 with the box, 0.94 with the soft end); a soft end by the pixel's own way would be a
  second pass whose length varies over the picture.
- **Unfold and Zip on a full pane get 16 moments,** 2.8 px apart at 45 px a frame (0.36 against 0.21 for a
  one-frame camera; 46 moments cost 26.7 ms a frame on the mini). Moments drawn at half the size, interleaved,
  would fit about 48 in the same time. The first frame of a spin that runs on from a hand that had stood
  still is drawn sharp (`src/gl3.js` does not tell the renderer that it is a motion).
- **The soft end's two sizes rest on one view.** Since Sat 12 Dec 2026 it begins at 12 px a frame and is whole
  (a tent of two steps) from 24, on a picture 864 px high (`src/exposure.js`; they were 24 and 72). Behind
  them: the frames of the Voronoi of `∗532` on the globe at three paces, read for ghosts (`--ghosts-only`): an
  even step 4.0, 7.6 and 12.3 jnd, a tent 0.7, 1.5 and 2.2. Wanted: the same reading over the pane's views (the
  disc, the plane, the half-plane, the ring) and the other prints at 12 to 100 px a frame; a tent against an
  exposure of three steps above 100 px, where a tent of two still reads 3 jnd by the model; and his word on
  where it should begin (`DESIGN_PRINCIPLES.md`, "His to decide": `msoft=0` in the address shows the tent at
  every pace).
- **Four shutters still expose an even step, and the Jets' is the first to mend:** the fluid's (the Jets and
  the Fluid, `fluid-gl-render.js`, `fluid-sphere-gl.js`), the Ripples' (`waves-gl.js`), Unfold's and Zip's, and
  the Surface's. The soft end is in the pane, on the globe, in the sphere's flat views and in the Clocks' own
  shutter on the sphere. By the frames, Play at ×16 on the globe of `532` at the iPad's size (Sun 13 Dec 2026,
  an even step and a tent made of the tool's sharp pictures): **the Jets leave 10.4 jnd with an even step and
  2.0 with a tent of two** (no exposure 104), which is over the 8 where the top line counts, so since that day
  the Jets at ×16 are counted on the iPad on every frame, and rightly; the Fluid 4.7 and 1.0; the Ripples 2.8
  and 0.4. Unfold's has not been read. Wanted: the fluid's shutters (the flow passes of the disc and the plane,
  the sphere's, the one-pass charts') take the soft end by the rule of `src/exposure.js`; the fluid's loop must
  hand down the step in px and the step before. The globe's one direct pass for a turn of a few pixels has none
  and needs none.
- **The lower tiers' soft end has not been timed on a device.** Since Sun 13 Dec 2026 a lower quality takes
  the full quality's soft end in the fewest moments that carry it, in the pane (`resolveBlurPlan` in
  `chain-gl-geom.js`: at his iPad's ×16 two passes of 14 and 11, 25 lookups a pixel where the even step took
  17 and the full quality takes 45) as on the globe (9 by 10, 19 for 15). The governor takes the iPad down
  that tier under skips (15 of the 30 Voronoi episodes it sent around his notes of Sat 12 Dec ended on it), so
  what the tier still saves there matters. Wanted: Play at ×16 on the iPad at `tier=1`, this build beside the
  one before, by the skips (the Intel does not reach the iPads: "Waits on his word"), and the same on the
  Pixel 9 through the Intel. If the tier no longer holds 60 there, the way to fewer lookups is the globe's
  (the moments evenly over the whole exposure, one pass weighing them by its shape: 8 and 9 carry 97 px),
  which needs weights in the pane's three shutter shaders. His word of Fri 11 Dec 2026: *"First prioritize
  quality on high capacity compute (m5, m4 ipad), optimizations can come later"*.
- **The sphere's flat views comb at ×16.** The stereographic, Peirce, projective and equal-area views expose
  in one pass of at most 20 moments, ten to a step: at Play ×16 at the iPad's size (50 px a frame) the moments
  stand 5 px apart, and the top line reads 0.90, "severe", on every frame (`∗532` in the stereographic view,
  Sun 13 Dec 2026; his own episodes of Sat 12 Dec, 17:58, on `2∗2` there read the same). The soft end did not
  change that: it lays the same moments to a step over a longer exposure. Wanted: the globe's two passes for
  these views, or their moments by the step's length.
- **What the Clocks' longer exposure costs on his devices** is not measured: on the sphere at ×16 it takes 12
  short exposures of 8 moments, 20 lookups a pixel where the even step took 17.

**Done when** each of these stands at its yardstick in the night's table (item 16), or has a line here that
says why it cannot.

### 18. The top line's ghost count is fitted to the frames

*Partly done, Sat 12 Dec 2026.* He saw ghosts in the Voronoi of `∗532` at ×16 on both screens and the count
said "none" (0.06): the formula graded an exposure by how far apart its moments stood, and an even step with
moments enough passed at any speed. Now `src/ghost-model.js` gives what an exposure of a given length leaves
for an eye (the picture's waves that the frames show standing, crawling or flickering, weighed by Kelly's and
Daly's sensitivity, less the share of the time an eye follows the picture), fitted to the frames of that view
at three paces and four exposures and weighed by each print's edges; every shutter of the pane and the sphere
tells the meter its exposure's length (`blurSteps`); and a frame is counted from 8 jnd. Still wrong, or not
done:

- **A lattice near a period a frame is not counted.** The Voronoi on the plane of `442` at ×16 steps 15 px a
  frame and its frames read 14.7 jnd of ghost, as much as the globe at 49 px; the model takes a picture of
  borders with no period, says 1.7, and the top line says "none". Wanted: the print's own periods along the
  motion as a term of the model, tried against that view and against his note of 8 Dec 13:59 (the same print under a drag, *"It's not registering as ghosting"*).
- **The Scrolls and the Drops have no weight of their own** (`PRINT_EDGES`): a print not measured counts as the
  Voronoi, which is the most edges there are. Both go through shutters that have the soft end, so it matters
  only where that is cut. The Jets and the Fluid were read on Sun 13 Dec 2026 (0.8 and 0.37 of the Voronoi's),
  from an even step made of the tool's sharp pictures, the only reading item 19 allows them; the Ripples'
  0.25 was set from two windows, and the same reckoning over them gives 0.29 to 0.33.
- **The comb's own weight is still the old formula's** (moments further apart than a pixel), and it still
  gives an Unfold frame exposed over 16 moments 1.67 "severe" where the frame reads 0.36.
- **A shutter's word is taken on trust.** The ripples', the fluid's, Unfold's and the Surface's shutters do not
  say their length (an even step is assumed, which is what they are); nothing checks a shutter's word against
  its frames (item 16 would).
- **A motion's first frame is not counted:** under a drag of 20 px a frame its steps, added up, came 10.6 px
  short of the picture's way at 60 Hz.
- **No eye has been asked.** The 8 jnd where the count begins is set by two reports of one note (13.0 on the
  iPad and 9.4 on the laptop count; ×8 on the iPad, 4.3, does not). How much of the time an eye follows the
  picture is an assumption (fully to 30 degrees a second, not at all from 80).

**Done when** the lattice term is in and tried; every shutter says its length; the model's terms are fitted to
the measure over steps, counts and gaps for every print (Unfold with its cap held at 4, 8, 16 and 48 gives the
comb); a motion's first frame is counted; and the night's table (item 16) sets the top line's grade beside
the measure's for every view, a disagreement failing the run.

### 19. The measure reads what it cannot read yet

`tools/perf/motion-naturalness.mjs` cannot score the Jets (its two passes step the fluid at different rates, so
the dye itself differs: with no shutter the Jets of `532` read 8.45 where the same frames made from the
reference read 6.77, a difference no shutter removes; the `fluid` print, 3.76 against 3.60, stands in for
them). It drives Play, a straight drag and a generator's click, and not a fling (the page reads the events' own
times, which the tool's clock does not reach), the wheel, two fingers, a slider, the Surface's turn, or a frame
that comes late. It runs Chromium at the iPad's size on the dark ground. Its eye has two channels in time and
its optics; it has no sensitivity by fineness and flicker rate, and nothing of a panel that is slow itself (the
MacBook's). Its score forgives a steady lead and cannot see a comb finer than about 3 px: the fit and the
copies line stand beside it for those. It fills in the motion between two snapshots by smearing along one flow
for a whole patch, and makes its yardsticks the same way: where the surface turns inside a patch, or part of it
stands still (the globe's rim, and its outline), the patch reads against the page whatever its shutter does
(the Ripples at ×16: 0.69 against a camera's 0.38 over all twelve patches, 0.54 against 0.39 over the 8 that
slide; the print gives both). Its two passes were set side by side wrongly three times on its first morning
(`LESSONS.md`, section 3); it now checks that Play's count and the clock name one slot, and has no such check
for a tap. Nothing has yet set its score beside his own judgement.

Its reading of ghosts (`--ghosts-only`, `ghostSeen` in `tools/lib/retina.mjs`; Sat 12 Dec 2026) has a floor of
its own. It takes the picture's waves along one flow for a window, and a line that slides along itself (a
mirror turning about its own pole) shows the same picture at every pace, so the reading counts it as standing:
3 to 4.5 jnd in the middle of the globe at ×16 under any exposure, and by the globe's rim nothing is told apart
(the page 30.8, an even step 31.5, a tent 28.5). The way to mend it: for each pace, take from the reference's
own frames at 240 Hz the power the motion itself has there (a wave that truly stands in the motion is no
ghost), and count only what the page has over it. Its yardsticks that fade follow the real path since that
day; the even step and "none" always did. A whole table at ×16 takes about 13 minutes a view and was killed
for want of memory three times on a loaded machine: it should read its frames a window at a time.

**Done when** the fluid can be held or stepped alike in both passes; the motions above are driven; the list
runs at each of his screens (`tools/lib/devices.mjs`) and on the light ground; the score is weighted by the
eye's sensitivity; the motion between two snapshots is filled in along each place's own way, and what stands
still is left sharp; the reading of ghosts counts only what the motion itself does not have at a pace; and his
verdicts on the views of the entry of 20:30 are set beside the scores (principle
10: a meter is tried against his eye).

### 20. The line that stands for a cut on a mirror polygon's plate grows with the cut

It does for four unlike corners (`∗2223`) and goes the other way for four like ones and for five or more: `∗3333`'s is
1.66 long at the Length 1 and 1.01 at 4, `∗22222`'s 1.56 at 0.6 and 1.25 at 7. The polygons with a corner at infinity were
mended on 12 Dec (`openLayout`, `src/open-end.js`). For the rest, in `buildPlatePose` (`src/figure.js`): drop the special
layout for four like corners, put that stretch in place of the `shift` for five or more, measure from the polygon's own
home Length and not from 2.4, and from nine corners on take the cuts from `arcSides`.

**Done when** the test "a polygon's cuts" of `test/open-end.test.js` holds for every polygon (it leaves the finite ones
out at `if (!open) return`).

### 21. The daily page says where the count of skips changed

From the first build that has `src/skip-account.js`, an episode's `skips` is the pictures left out; before it, runs of
late frames. On his iPad the same motion reads 2.5 to 4 times higher. And `tailSkipsOf`
(`tools/jerk-daily/lib/telemetry.mjs`), which sets apart the skips of the second in which he puts the tab away, counts
entries: it has to add their `n`.

**Done when** jerk-daily marks that build, reads `skipRuns` for the old series and adds `n` in the tail. Its device code
needs his approval again for it.

### 22. Time + Color where the piece is too large for the fluid's one grid

Most settings refused on surfaces with a cusp or a funnel are refused for this: thirds on most of `fff`, fifths on most
large ones, all of `oof`. Their pieces reach 0.947 to 0.999 of the disc's radius round the best middle, and the grid holds
0.945 (cusps) and 0.957 (funnels). It takes a second grid or a finer one. And 115 of 821 small typed signatures with two
cone points or more beside a mirror with two or more corners at infinity (`23∗∞∞∞`) have a plain piece with a stretch of
the rim open: `openKernelPiece` (`src/fluid-domain.js`) finds such walls and could make the plain piece too.

### 23. Small ones, found on the way

- The Ripples are drawn at 0.8 of their size at the second quality and 0.62 at the third (`src/waves-gl.js`): the class of
  his note of Fri 11 Dec, 17:57. The tablet's third quality halves the Jets' pixels in one frame
  (`resolveMaxRenderArea`). On a phone the globe's flow takes every second step at the second quality.
- The end of a fast drag of the Jets in the half-plane gives the picture back in two steps, 10 to 12 % and 6 % of its
  sharpness in one frame each (the checks' "no frame is an eighth sharper"); the disc's and the plane's stay under a tenth.
- A cusp's own ink and the globe's are still laid by passes over the whole picture, not by tiles (`src/fluid-gl-ink.js`).
- The Jets' window of finer ink follows the screen, not the picture's width: on the whole window its grain is coarser.
  It and the tablet's limit of 3.25 million pixels should be written in pixels to the CSS pixel.
- On the laptop's whole window the Jets of `oo` and `oof` read "soft" (2.0 device pixels to a texel, where it was 1.5).
  1536 texels mend `oo` and cost half as much again on the M4.
- One drawer for both lists of the phone: `src/page-views.js` has its own beside `createDrawer` in `src/float-place.js`.
- The sheet's collar pales to gray where its funnel is a bell in its own colour (`FUNNEL_FADE`, `src/unfold-hyp.js`), so
  the colour changes at the start of `fff`, `f∗` and `∗|∗|∗`.
- `2∗|∗`, `3∗|∗`, `22∗|∗` throw in `conePoint` (`src/tree.js`); `f∗|∗` is made without its funnel; `o∗|∗|∗` is drawn
  as a plate with no handle.

- The press that opens Unfold: since the finer sheets it takes 15 to 80 ms more (`22×` 85 to 152 ms, `22∗∞` 124 to 203, on the
  mini under load). Done when it is measured on the Pixel and is no longer than before.
- `∗22∗`: the folding painter exchanges the colours of its two corners (`src/fluid-domain.js`), so they change where the other
  painter takes over. And the closed surface of seven handles needs more than the 48 walls a domain holds: small copies near
  the rim are read from the wrong place.
- With the marks shown and Decompose off, Voronoi's bands still change their width at the change of painter, on the disc and on
  Klein's chart: the marks are in the picture of one piece, over the bands.
- A fast flick of the Clocks lets a few dots of 2.5 to 4 px in at once (`222×` at the Pixel 9's size, 3 of 15 flicks).
- The throws and the steps of Unfold and Zip it up go by a frame's own time: in WebKit they move unevenly after a late frame.
- A phone going from 60 to 90 Hz under a finger: the motion's step and the count of skips are wrong until the rate is learnt.
- `tools/jitter-120hz-check.mjs` stops at its tenth case, for the slider it drags is not in sight in today's layout; and
  `tools/perf/stepped-cost.mjs` does not repeat itself on 9 of its 14 traces (the Jets, the drags, the wheel): events given the
  virtual clock's time may be the cure.
- The browser check of the zoom past the change of painter failed once in four runs, on a busy laptop: one square in the corner
  of `22222` at zoom 2.27, 5.7 % for 5. A copy comes in there a frame later than it might: the walk, or the check's limit.
- Two unit tests fail by turns on a busy machine, by its clock: `test/famous-desktop-swipe.test.js`, and "how long no loop had
  waited" in `test/ahead.test.js` at a load over 130.

### 24. The page counts what his eye sees in a picture that flickers

Principle 10. Two cases to write its test from, both on a build before 13 Dec: his Scrolls of `oo` zoomed out past 1.32 (a wedge,
10 % of white in 18 squares, 0 pops; the note of Fri 11 Dec, 22:04), and the Pebbles of `632` at zoom 0.467 dragged a pixel a
frame (488 squares, 0 pops; the note of 10:14). And what it counts and nobody can see: `lod-switch` on the Pebbles at zoom 1 and
1.55 (0.023 over a line of 0.022), and the flat disc of a rosette that darkens as it turns edge-on in the Surface.

One more of the meter's: `skipBreakdown` (`src/skip-log-format.js`) should say "not known" for a late picture whose time on the
card nobody measured, and not "the graphics card's". The collector keeps a list of the causes it knows (`stats-ingest.js`,
`sql-queries.js`, the dashboard), so it has to learn the new one first.

*Sun 13 Dec 2026:* the page no longer waits for the meter's looks at the Surface, the Ripples and the Clocks
(`src/canvas-probe.js`; the entry of that day in `REQUESTS.md`). What is left of it is the Surface on a phone, whose canvas has
smoothed edges: each look makes the card take the picture off it once more. On the Pixel 9, eight seconds of a turn of `oo`, by
Android's record: 11 late pictures with the looks and 7 without (ten rounds each); 10 when the picture is only drawn small and never
read; 9 with a look every half second in place of every fifth of one, and then 9 false pops where there were 6; 19 with the way that
is cheapest in WebKit. And those pops are false ones: nothing on a surface that turns changes at once.

**Done when** both cases count, the false ones do not, the causes have a "not known", and a turn of the Surface on the Pixel 9 loses no
more pictures with the meter's looks than without them.

### 25. The Weave, the Kagome and the mirror lines go up to infinity on Riemann's sphere

With infinity before the eye the Clocks and the Scrolls go right up to it since Sun 13 Dec 2026 (the entry of Sat 12 Dec,
21:57, in `REQUESTS.md`); the Chain, the Commas, the Pebbles and the Jets fade there. What is drawn line by line does
neither: the Weave, the Kagome, and the mirror lines, the dashed lines and the marks over the Clocks and the Scrolls.
- At the zoom 1 they end in a gray hourglass. Every line runs to infinity with the same width, and the Weave has dark
  wedges beside it.
- At the zoom 8 the lines that go across are missing, where the tiles are still some 20 pixels wide.

Why: lines are asked for only within `euclidViewRadius`, about 9.5 units of the plane's middle (`linesOf` in
`src/page-scene.js`, `linesWeaveEuclid` in `src/euclidean.js`, `traceLineInto` in `src/euclid-draw.js`). At the zoom 1 they
would be needed to about 27 units, and to 76 at the zoom 8. The crossings grow with the square of that, so each pixel has to
ask for its point of the plane, as it does for the scrolls (`src/clocks-ball-gl.js`) and for the Chain (`src/domain-gl.js`).

**Done when** the light of all of them, in rings round infinity, is even on every wallpaper at the zooms 0.35 to 8, with the
marks on and off, as the Clocks' section of `tools/check.mjs` asks of the scrolls ("as strong round the far point as
anywhere"), and a frame of it fits its time on the iPad.

### 26. The first turn after a switch is not warm in two places

The check of his notes of Fri 11 Dec 2026, 11:24 and 11:25 (*"there was some jitteriness in the beginning"*) fails by turns on
the mini: 12 of 21 runs on Sun 13 Dec, on two builds alike. It has found two things, both older than that day:
- **The Jets.** The solver that a zoom needs is made at rest after a switch, by the clock and not by frames: between the 10th
  frame and the 45th, and one time in six later still. A hand that turns the picture in that moment pays for it: nine
  textures, 25 MB, on the plane, and one on the globe. Make it before the first frame that a hand can have, or hold it back
  while one is on the picture.
- **Peirce's chart on `∗532`, the Clocks and the Scrolls.** The third frame of the first turn takes 13 to 22 ms of the page's
  scripts, where the dearest of the second turn takes 5 to 10. Nothing is made on the graphics chip there, so it is the page's
  own work, done for the first time. The other charts have no such frame.

**Done when** that check passes twenty times running on the mini, and is out of `test/check-baseline.json`.

### 27. A tab's bursts back off, and an episode is lighter

Found by the telemetry audit of Sat 12 Dec 2026 (his ask that day: *"make sure it's efficient enough for wider
logging"*; `REQUESTS.md`, the entry of that day). A tab left open on an animated print sends an episode about every
14 s: his Pixel sent 264 in an hour, six times an hour of use, because a skip or a pop flushes after 12 s with no
back-off (`src/skip-log.js`). An episode stores 5–7 KB, about half of it fields stored twice. The collector now thins
other visitors' heavy tabs by its answer; his own are never thinned, and the cost stays in the page.

**Done when** skip, pop and tier bursts back off (12, then 30, then 60 s) and an episode with no input in the last 10
minutes goes at most once a minute, held by a unit test; an episode is at most 4 KB at the live mix; and the collector
reads both the old shape and the new (old tabs stay open for days). The other session's change of `src/skip-log.js` and
`src/skip-log-format.js` this waited for landed in `8d8a255` (Sun 13 Dec 2026, "one account for the rate and the
skips"): build on it, and through the ratchet.

### 28. Play says why it stopped

21 of his notes are about Play stopping or misbehaving, and none of the 14 places in the page that stop Play records
anything (the audit's row 26). **Done when** each place that stops Play gives a reason the episode carries (`play.stops`:
the reason and the time, bounded), the notes reader prints it, and a unit test holds every call site. The other
session's change of `src/play-controller.js` this waited for landed in `8d8a255` (Sun 13 Dec 2026: Play now waits while
the pattern is out of sight), which adds one more place that holds Play to give its reason.

### 29. A build is compared with the one before, view by view

23 of his notes are about broken rendering, and nothing sets one build's picture beside the last's (the audit's row
17). **Done when** a tool takes two builds and the views the telemetry flagged, and sets their probe statistics side by
side (blank and partial frames, content that vanished, the grade, ghosts), failing on a view that got worse, and its
first run is in `REQUESTS.md`.

### 30. The week's summary is made from roll-ups before it outgrows a send

D1 runs one statement at a time, and the week's summary is one statement whose time grows with the episodes in the
week: about 2 s at 13,000. Past 29,000–67,000 (2–5 times today) it takes longer than the page's 8 s to send an
episode, and every send that arrives meanwhile fails. **Done when** the summary reads hourly roll-ups kept up to date
at ingest (or an `episode_facts` table), gives the same answers as today's query over an invented store, and takes
under 0.5 s at 100,000 episodes in the week. Not needed while the week holds under about 25,000; `/api/summary?window=7d`
gives the count (`kpis.totalEpisodes`).

### 31. A run on his device says it is a run

An episode is marked automated (`tx.auto`) when a driven browser sends it, or when the address holds `auto=1` or
`lab=1`; the notes reader then leaves it out of his views. A tool that drives one of his real devices against the
live page with no driver (`tools/sync-android.mjs --url`, for one) puts neither in the address, so its episodes read
as his use. **Done when** every tool that opens the live page on one of his devices adds `lab=1` to the address,
held by a test. `tools/sync-android.mjs` is device code (`DEVICE_PATHSPEC`): its change runs on no device until he
approves the lab's commit again, so say so in the commit.

### 32. A tab sends again what an outage cost it

The page's transport now recovers from an outage by itself and says in each episode how many it dropped
(`tx.dropped`), but what it dropped is gone: up to five episodes queued when the circuit opened, and every episode
made while it was open. **Done when** the transport keeps up to about 20 episodes (or 100 KB) across a failure and
sends them once when the circuit closes; the collector stores a resent episode once (`INSERT OR IGNORE` on a unique
index of `(session_id, ts)`, which replaces `idx_episodes_session_ts` and so writes no more rows; a migration of the
live database, tried first on a copy); and a test in each half holds it.

### 33. One rule of attendance

Three rules now say whether someone was at the page, and they differ (`AGENTS.md`, "Three rules say whether someone
was at the page"): the notes reader's `presence()` (an input in the last five minutes is a hand, the tab shown or
hidden; Play with no recent input is attended but no hand; with no stamp, the action decides), the collector's thinning
(no input for five minutes, outside Play: with the clock, exactly what `presence()` calls nobody's), and During use
(`tools/jerk-daily/lib/interaction.mjs`: a hand act in the episode or under a minute before it, the page in front of
him). A Play he watched without touching is attended to the reader, kept by the thinning, and left out of During use.
During use itself has two readings of driven runs: the agents' report (`/agent.md`) leaves them out, while the
dashboard, the export and `includeAuto=1` count them by the earlier rule.
**Done when** one module, free of Node and device dependencies, holds the rule with its windows named for what each
measures, the three users import it, and one table of cases holds all three in a test. Which window, and whether a
watched Play counts, are his to decide (the comment above `watched()` in that module already says so of an unfocused
page he had just touched). `tools/jerk-daily/lib/interaction.mjs` is device code (`DEVICE_PATHSPEC`): a change runs on
no device until he approves the lab's commit again, and it moves the daily score.

### 34. The daily score's fix queue gives the reader his words

`tools/jerk-daily/lib/score.mjs` (the step near line 1601) tells an agent to run `node tools/notes-telemetry.mjs --at
"<time>"` for the collector's record of a note's minutes. Since Sat 12 Dec 2026 the reader also takes his words, with
`--text "<his words>"` beside `--at`, and weighs them as a note's: the device, the view and the gesture he named come
first. **Done when** the step passes his words, quoted for the shell, and a test holds it. `lib/score.mjs` is device
code: say so in the commit, for no device runs it until he approves the lab's commit again.

### 35. The compact list says which devices stand at his address

The collector counts as his, for sampling and thinning, a device that posts from an address where one of his listed ids
posted in the last 30 minutes (his new browsers, before their ids are listed). The notes reader cannot tell them: it
knows the listed ids alone, and must not read addresses. **Done when** a compact row and the full record carry a mark
for such a device (never the address), the reader groups those devices with his, below the listed ones, and a test in
each half holds it.

### 36. A pause loses nothing it could keep

During a pause (a `Retry-After`, or the back-off after a failure) the transport keeps its queue but drops each episode
that comes meanwhile (`tx.dropped`): a tab that skips sends about one every 14 s, so a two-minute pause for a busy
database loses about eight. `test/skip-log.test.js` ("429 Retry-After and 500 trigger exponential backoff…") pins
the drop, from before the queue was kept. **Done when** an episode that comes during a pause joins the queue within its
caps (5 episodes, 28 KB) and goes when the pause ends, the pinned test changes with its reason, and round 2's fuzzer
agrees. The same test pins that a refusal adds to the count that lengthens the next failure's back-off (a 503 after a
429 waits 3 minutes, not 1); settle in the same change whether a refusal, which is not a failure, should.

### 37. The daily score counts a zoom's cadence jerk

The page reports `zoom-cadence-jerk` (`src/fidelity.js`, since `3678dec`), and since the telemetry audit the collector
counts it with the other cadence jerks, in its SQL, its reports and the dashboard (`CADENCE_JERK_KINDS`). The daily
score does not: `JERK_ANOMALIES` in `tools/jerk-daily/lib/baselines.mjs` lists the wheel's, the drag's and the motion's
only, so a zoom that jerks is no "yes" there. **Done when** the list has it, its test (`baselines.test.mjs`, which pins
the set at 7) holds the list to the page's `CADENCE_JERK_KINDS` so the two cannot drift apart again, and the commit says
that device code changed: no device runs it until he approves the lab's commit again.

### 38. A unit that fails on the Intel only

`test/scroll-frame.test.js` ("both scroll layouts survive every possible first Cut and Join of 222222222222", a count of
at least 62) fails 3 of 3 runs on the Intel (Node 25) on a clean copy of `579b9ad` and passes 8 of 8 on the mini
(Node 26) (the telemetry audit's check, Sun 13 Dec 2026). **Done when** it is known what the count depends on (the
Node version or the machine) and the test either holds on both or says why not, so that a run on the Intel is not read
as a regression.

### 39. The ratchet's last line counts what passed alone

After the ratchet runs a new failure again alone and it passes, its report still says "<n> fail, each named in
test/check-baseline.json" with the first pass's count, which then holds checks the baseline does not name (on Sun 13
Dec 2026: "77 fail", of which 72 named and 5 that had passed alone). **Done when** the line gives the two apart
("72 named; 5 failed once and passed alone"), held by a test of `tools/lib/ratchet.mjs`.

### 40. An episode says only what it measured

An episode that drew no frame still carries the view before's numbers. Its frame rate falls back to the latency
ring's (`src/skip-log.js`, `fpsRaw`), its percentiles come from the rolling ring, and its ghost count from the meter's
last value. The collector stores a value the page left out as 0 (`fps`, `intervalP95Ms`, `ghostMax` in
`collector/src/stats-ingest.js`). The telemetry audit of Sat 12 Dec 2026 (its row 40) found that this confounded two
of his notes, Fri 11 Dec 20:31 and 21:52. At 20:31 a ghost count of 1.93, carried onto episodes of no frames, made
Unfold look metered. It also found episodes of another surface carrying the last one's 51.4 frames a second. The
notes reader now takes the rate and the percentiles only from an episode that drew (`drew` in
`tools/lib/notes-telemetry.mjs`), but the dashboard, the agents' report and the daily score still read them all.
**Done when** an episode that drew nothing sends none of them, the collector keeps a missing value as missing (null,
never 0), and its readers average only what was measured, held by a test for each.

### 41. The tests that make a repository of their own leave git's variables out

Nine unit files make git repositories of their own, and gave their git the environment they were run with. With
`GIT_DIR` set, as a hook sets it or a run that reads old commits from a copy, their `git init` and commits go to that
repository instead. On Sun 13 Dec 2026 a check of the telemetry audit ran the notes reader's tests with `GIT_DIR` naming
the audit's worktree. They wrote their fixtures into `~/git/orbiflow`: `core.bare=true` for every worktree (so
`git status` refused in his clone for about eight minutes), fixture commits on `main` and on the worktree's branch, and
its index replaced. The reflogs gave the values back. The audit's three files now leave every `GIT_` variable out
(`test/notes-telemetry.test.js`, whose test of it sets `GIT_DIR` to another repository and finds nothing written there;
`test/pre-push-hook.test.js`; `test/commit-msg-hook.test.js`), and the notes reader's own git leaves out the seven that
move a repository (`REPO_ENV` in `tools/notes-telemetry.mjs`; it only reads, and no test runs the reader with them
set). Five still pass `GIT_DIR` on: `test/main-check.test.js` and `tools/jerk-daily/test/` `lab`, `no-private`, `night`
and `mini` (their tests, not the device code; `mini`'s `env()` also feeds `mini-lab.sh`, which clones and fetches, so
the filter goes in `env()`). `test/build-watch.test.js` already drops `GIT_DIR` and four more of the seven (and
`GIT_PREFIX`) but keeps `GIT_ALTERNATE_OBJECT_DIRECTORIES` and `GIT_NAMESPACE`, and the code it tests (`buildNameOf` in
`tools/build.mjs`, through its `git`) passes them all on to a git that only reads, which a filter in the test does not
reach. **Done when** each gives its git
`Object.fromEntries(Object.entries(process.env).filter(([k]) => !k.startsWith('GIT_')))` (plus what it sets itself),
one of them is held by a test like the reader's fixtures', and the reader's own filter by a test too.

## Waits on his word

- **Targets** (the report's decision 1). His latest words set zero skips and pops except in the Jets, on the
  laptop and the iPad. Open: judged on the lab's fixed cases or on his live use, and what the Jets' target is.
- **Which machine runs item 2, and when**; and which of his devices may run the lab while he is not using
  them, and in which hours (decision 2). Counting skips from outside the page ((a)2) waits on this.
  - *Partly answered,* his voice note of Fri 11 Dec 2026, 16:12: *"I need a daily thing which tests overnight
    my latest Orbiflow on all accessible devices. I'm going to keep my, thing plugged in."* So: overnight, on
    every device the lab can reach, on its charger. `tools/jerk-daily` takes that as the mini at 00:20 and
    device rounds from 01:15 to 04:45, none starting after 05:05, each stopped by the first sign of him.
  - *Still his:* approving the lab's commit (`node tools/jerk-daily/run.mjs --approve-lab` prints what he would
    approve; no device runs before that); being there for each device's first run (`--now --device <key>
    --attended`); the laptop at night (lid open, on the charger, its display kept awake, or it skips the night,
    and the Pixel 9 with it); the Pixel 10 at night (`labs.pixel10: "night"` in his private file; on demand
    otherwise); the iPad (Auto-Lock Never and his OK for a run to open a browser on it, and no iPad lab before a
    lock check that fails closed); and which machine runs item 2 after every push.
- **An iPad without the laptop** (his typed ask of Sat 12 Dec 2026, 20:18: *"all the devices should be testable
  there"*, on the Intel). The iPad tools need Xcode (`devicectl` comes with it), on a machine that stays at home, and
  each iPad plugged into it once and trusted. Xcode 27 runs on Apple silicon only. The mini could take it, with more
  room than the 6 GB its disk had free that evening; the Intel has 116 GB free, and can take Xcode 26 at most. Until
  then an iPad answers the M5 only. His too: whether the night rounds of `tools/jerk-daily` look for the Pixel 9
  through the Intel and not the laptop; that changes the lab's device code, which runs on no device before he
  approves it.
- **A display for the lab machine** (decision 3): its runs are headless.
- **The pop meter's easing** while the picture slides under his hand: undo it, or count those pops apart
  ((a)4).
- **The words his notes left open** (decision 5; `DESIGN_PRINCIPLES.md`, "His to decide"): the mouse wheel,
  zoom or turn; Play across a change of surface; whether a soft picture may show at all on a simple print; what
  a print over its frame budget does.
- **Where a frame's exposure begins to fade at both ends, and what "flip" names** (`DESIGN_PRINCIPLES.md`,
  "His to decide"; the report [Why 60 Hz ghosts](docs/reports/ghosting-at-60hz/), sections 8 and 11): the
  even step at ×16 is settled by his look of Sat 12 Dec 2026; open is whether ×4 should fade too (`msoft=0`
  in the address shows it; `mblur=1` the even step at every pace); and whether "flip" in his ask of Fri 11 Dec
  2026 was a flick of the picture or a generator's click.

- **The telemetry's own decisions** (the telemetry audit of Sat 12 Dec 2026; `REQUESTS.md`, its entry; the
  report is on his private hub):
  - how many days of other people's raw episodes to keep, and whether his are kept for ever (alone they reach the
    database's 10 GB in about 2.3 years); nothing is deleted until he says, and until then other people's pages
    are asked to send one session in ten from 60 % of the 10 GB, and nothing of theirs is stored from 90 %;
  - who counts as him: his listed device ids are in the page's source, so anyone can post as him; an owner mark
    set with the key, or a token signed for his browsers, would be exact (a page change);
  - whether his own unattended tabs are thinned (they never are: a Pixel left open sent 264 episodes in an hour);
  - how the dashboard is locked (the private report has the details, which a public file should not);
  - an account-wide budget alert on Cloudflare's billing page (D1 has no spending cap; the plan is Workers Paid, on
    his word of Sun 13 Dec, and nothing here can read billing);
  - when an old tab's queue passes 10 episodes in one request, the collector keeps the newest 10 (by time, so the rates
    per frame do not move) and counts the rest; it could keep the worst instead;
  - whether a stranger's device is named in the notes block that goes into `REQUESTS.md` (a page can give its device
    any name; the reader cuts it to 60 characters and strips Markdown and links), or written only as "a device";
  - one reading of driven runs in During use (item 33): the agents' report leaves them out, the dashboard counts them.

## Done

- **The telemetry holds a few dozen visitors, and degrades gently** (his ask of Sat 12 Dec 2026, `REQUESTS.md`):
  the collector caps a request (and cuts an old tab's long queue to its newest 10 rather than refusing it), refuses
  other sites, limits each device and address, sheds with 202 and `Retry-After` so that tabs pause, asks strangers'
  pages to sample as storage fills, thins busy strangers' unattended episodes, guards its heavy reads, and keeps the
  fields the page sent and it dropped (the build's time, the top bar's grade, the ghost count, Play's motion); the
  page's transport recovers by itself, keeps its queue through a pause, asks again each hour when the sample left it
  out, and says in every episode what it lost; the notes reader says who was at the page and prints what identifies
  his complaints (`collector/README.md`, "Load, limits and fallback").
- **Every session learns the Orbiflow Hub** (the same ask): `AGENTS.md`, `# The Orbiflow Hub`; flush-util's
  `hub_entry`; `.githooks/pre-push`.
- **A build says when it was made, and an old tab says that it is old** (item 3, 12 Dec): `tools/build.mjs` names a build
  by the tree it came from, `abc1234@dirty` (something it reads is in no commit) and `@behind` (origin/main has commits
  to the page that it lacks); `unpushed` is told beside the name. An episode carries both (`buildMark`, kept by the collector since `abc0b02`; `buildTs`, the build's time, kept since the telemetry audit of Sat 12 Dec 2026, where it had been dropped). A tab on an older build shows
  "New version" within a minute (`src/build-watch.js`; the section "an old tab says that it is old"). He has not seen its
  words and its place.
- **No unfolding begins with a fade of two shapes** (item 14, 12 Dec): the catalogue's, the typed ones of each kind, and
  under the Twist and the Length of a cut (`test/unfold-starts.test.js`, and a section of `tools/check.mjs`).
- **The collector's source moved here** (`collector/`), at his word of Sat 12 Dec 2026.
- **The presses that did nothing are read** (`QUEUE.md`, item 6): fixed `#famous-key` and `ev.defaultPrevented` false alarms in `src/skip-log-capture.js` and added `tools/dead-presses.mjs` + `test/dead-presses.test.js`.
- **The lab does what he does** (`QUEUE.md`, item 7): `tools/perf/traces.mjs` and `tools/perf/eval-fleet.mjs` now pull attended `?app=orbiflow` hotspots and run 30s Play, 60s two-window, zoomed `z=2.28`/`27.7`, viscosity fling-to-rest, and 4× Play ghosting suites.
- **A device tool refuses a locked or unknown device** (`QUEUE.md`, item 8): `bench-ios.mjs`, `bench-safari.mjs`, `bench-android.mjs`, and `sync-android.mjs` enforce locked/unknown/unauthorized refusal guards (`test/perf.test.js`).
- **Under Play the Clocks of `ooo` let no copy come or go at once** (`QUEUE.md`, item 15): added `--cpu-throttle` to `tools/clocks-sweep.mjs` and Minkowski `distH < 0.02` + half-pixel `taken` bin deduplication in `src/clocks-view.js` (`20/20` clean under 6× CPU throttle).

- **Orbiflow's own name in the telemetry** (the report's decision 4; his word the same evening): `161e072`,
  and `tools/telemetry-hosts.mjs` sees after a publish that both hosts report (`ce24481`).
- **The ratchet** ((b)1, its first half): `tools/ratchet.mjs` (`f383d75`) and `test/check-baseline.json` (the
  commit after it). A change may not add a failing check.
- **One table of his screens** ((b)2, its first half): `tools/lib/devices.mjs`; `tools/contact-sheet.mjs`
  reads it (`f383d75`).
- **A commit says what it ran and what it answers** ((b)5): `.githooks/commit-msg`, turned on by `npm install`
  (`f383d75`).
- **His words before the telemetry** ((b)6): `tools/notes-telemetry.mjs` puts the device he names first
  (`f383d75`).
- **Ask once, pin the answer; the meter first** ((b)7, (b)8): rules in `AGENTS.md`, "Working without him".

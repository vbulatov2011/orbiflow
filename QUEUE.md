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

### 3. A build says when it was made, and an old tab says that it is old ((a)1)

56 or 57 of 150 of his notes were spoken at a build that was missing commits already live elsewhere; one phone
ran builds superseded more than an hour before in 59 % of its episodes, from two tabs left open. The build's
time is stamped into the page (`__ORBIFLOW_BUILD_TS__`) and is now sent as `buildTs` in episode payloads, while
nothing yet marks a build made from uncommitted changes or off main, and nothing tells an open tab that a newer
build is live.

**Done when** every episode carries the build's time (`buildTs` wired); `tools/build.mjs` marks a build from a
tree with uncommitted changes, or from a commit that is not on `origin/main`; and a tab open on an old build
shows a quiet line within a minute of a newer one going live, held by a browser check. The line's words and its
place are his to judge (principle 9: a name, not a sentence): build it, and say in the report that he has not
seen it.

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
logs `topbarGrade`/`sharpnessGrade` matching the bar.

**Done when** the telemetry logs the grade the bar shows (`topbarGrade` wired); the centre's detector is re-tuned
against his notes; ghosting has a measure that reads pixels; and the three are tried against his complaints
again, misses and false alarms both (principle 10). He judges the stills.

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

- the sphere's cross-caps `×`, `2×`, `3×` (the audit: a hemisphere whose rim is zipped to its opposite; the
  group's elements are in `src/unfold-sph.js` already);
- a handle beside a cusp or a mirror, `o∞`, `o∞∞`, `o∗∞` (`src/unfold-handle.js` takes finite cone points only);
- a handle beside a funnel, `of`, `oof`, `off` (the same engine, with an open side for the funnel's waist, as
  `src/vendor/folding/hyperbolic/kaleido.js` has one since that day);
- the hyperbolic cross-caps `23×`, `×××`.

Four cannot (`1`, `•`, `ff`, `22f`), and say why. The sliders are followed by none: a Length on the card does
not change the unfolded tile.

**Done when** `orbiflow.state().unfold` names a key on every entry of the catalogue but those four and the bad
orbifolds; each new kind is in the lists the unit tests and the browser section of that ask read (they take
theirs from `src/famous-data.js`); and the audit's page is made again from the page as it is.

[unfolding]: https://spacesheep.dev/@yaroslavvb/the-state-of-unfolding

### 14. No unfolding begins with a fade of two shapes

His words, twice: 10 Dec 2026, *"Some of the wallpaper groups: the transition is a little clunky. Make the
transition better"*, and 11 Dec 18:27, on `22×`: *"the initial transition is kind of clunky; I need to make
sure the transitions are nice at the very beginning."* Each time the surface he named got a motion (every point
of the sheet starts on the page's own figure, `src/unfold-lead.js`), and the others of its kind were left. On
Fri 11 Dec 2026, in the page's own words (`orbiflow.unfold.state().lead` at `unf=0`, over the catalogue), 22
unfoldings began with `fade` and no motion: the page's figure fades out as another shape fades in.

Nine of them got their motion that evening, in one plan (`necksPlan`): what the page draws as a ball with
necks, a mirror's rim with no corner or a funnel beside cone points and cusps (`fff`, `ff∞`, `f∞∞`, `23f`,
`222f`, `ffff`, `2f∗`, `∗∗∗`, `23∗`, and every such surface that is typed). The sheet comes up on the ball and
the ball becomes the sheet, bell into collar: with the figure out of sight the sheet inks 98.6 to 99.6 % of what
the two ink between them, where the fade's sheet shared 26 to 77 %.

Five more got theirs later that evening, after his third word on it (20:54, on `∗642`: *"The transition is
clunky. I need smooth transitions for all examples"*). `642` and `∗642` were their figure's mirror image, which
no motion reaches: a triangle is now cut the way round its signature goes, and they begin as the other pillows
and kaleidoscopes do (`defFor`, `src/vendor/folding/hyperbolic/orbifolds.js`). The hyperbolic plates with a cone
point, `2∗32`, `3∗4`, `4∗3`, start on the plate, a leaf on each half, and the plate closes like a book
(`conePlateHyp`, `src/unfold.js`; typed ones with more corners too, `2∗33`, `2∗2222`): the sheet inks 91.9 to
95.2 % of what the two ink between them and nothing beyond the plate, where the fade's shared 50 to 71 %.

Eight are left, each a figure of another kind, so each kind wants a plan of its own:

- a ball whose mirror has a corner at infinity, `22∗∞`, `333∗∞` (`necksPlan` takes a round rim only);
- the sphere's balls with two ends, `22` and `33`, and its `2∗`;
- a tube with a crown, `∗22∗`; a plate with half funnels, `∗|∗|∗`; the Klein bottle, `××`.

And one that is typed: a plate with a cone point and a corner at infinity (`3∗∞`, `2∗∞∞`). Laid on the plate,
the sheet left the plate's tail bare and ended square, because its needle stops short of the rim; so it still
fades (`conePlateHyp` refuses a corner at infinity).

The seven with handles fade too, with a motion under the fade (`handleLeadSets`). The rosettes, the friezes and
the kaleidoscopes of the sphere begin on the figure itself (`fade exact`): nothing to mend there.

**Done when** no entry of the catalogue begins with a plain fade (`lead: 'fade'`, not `leadExact`, and
`leadSeconds` the fade's own 1.5), and a browser check over the catalogue holds it. The checks for the balls
with necks and for the plates with a cone point are the pattern (`tools/check.mjs`, "no ball with necks begins
with a fade of two shapes" and "no plate with a cone point begins with a fade of two shapes": the class from the
page's own figure, the sheet's ink against the figure's), and `test/unfold-lead.test.js` holds each start to
the figure's own numbers.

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
- **A display for the lab machine** (decision 3): its runs are headless.
- **The pop meter's easing** while the picture slides under his hand: undo it, or count those pops apart
  ((a)4).
- **The words his notes left open** (decision 5; `DESIGN_PRINCIPLES.md`, "His to decide"): the mouse wheel,
  zoom or turn; Play across a change of surface; whether a soft picture may show at all on a simple print; what
  a print over its frame budget does.
- **Whether the collector's source moves here** from `animated-groups-fable`.

## Done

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

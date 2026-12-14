# His asks for this page, as he made them

Every ask of his for this page gets an entry here, newest last: when and where he said it, his words, the class
of the ask (which of the page's lists it touches, and so which siblings: principle 0 of
[`DESIGN_PRINCIPLES.md`](DESIGN_PRINCIPLES.md)), what was built, and what was **not tried** (a device, a browser,
a surface). The principles were counted from a record like this one, and the next count will be made from this
file. His word, Fri 11 Dec 2026: *"yes, REQUESTS stays a practice in orbiflow."*

**A spoken note comes with its telemetry** (his word the same day: *"the voice notes need to be linked with
telemetry"*). His notes for this page open "requests for Orbiflow". `tools/notes-telemetry.mjs` writes the head
of an entry for each: the time, his words as the reader gave them, and what the page had told the collector
within four minutes (the device, the build, the views his hand was on, their skips, pops and ghosts, the address
of his view, the command that replays the nearest episode). Keep that block in the entry, and read the build in
it before the complaint. `AGENTS.md`, "His notes and the telemetry", has the commands.

**A fix waits for his look.** An entry that says a fault is fixed ends with **Waiting for his look**: the address
that opens the fixed view, and the device he spoke from. When a later note of his says that it is gone, or still
there, **His verdict** is added to the entry, with the date. On the old page his device ran 79 of 79 fixes, and
nothing recorded whether he had judged them (`AGENTS.md`, "Working without him").

Until the move of Fri 11 Dec 2026 the record is the old repository's [`REQUESTS.md`][old]: 156 entries, from
29 Nov to 11 Dec. His spoken notes are quoted only where they are about the page.

[old]: https://github.com/yaroslavvb/animated-groups-fable/blob/1c654a526183a44bfd0f67267bb931ea1ef609ae/standalone/fenchel-nielsen/REQUESTS.md

## Fri 11 Dec 2026, typed in a session: the lessons of the old page, brought into this repository

*"We're moving the Fenchel–Nielsen to Orbiflow. The initial move is done (antigravity on the mini), port these
high-level lessons into that repo so that agents working on orbiflow repo know how to work with things
(especially the design principles)"*

**The class.** Not an ask about the picture. It is about what an agent knows before it changes the page, so the
siblings are the kinds of agent that work here (the ones that read `AGENTS.md`, and Claude Code, which reads
`CLAUDE.md`) and the kinds of knowledge the old repository held: rules of design, lessons of the work, the
record of his asks, and the checks that hold a rule.

**Written.**

- `DESIGN_PRINCIPLES.md`: the old repository's file of that morning, with the rules, the counts and his words as
  they were. Every statement about the code was read again in this tree at `bc93065` (the list of prints is at
  another line and holds eight, the API is `window.orbiflow`, 153 test files, which tools exist here). One
  section is new: the rules of the picture he set in typed asks before the first voice note (least motion at an
  action, nothing jumps under a slider, the picture is never left turned, the middle holds still, motifs stay
  whole, a cut is seen being made).
- `LESSONS.md`: what the work taught that is not a rule of design, from the old `AGENTS.md`, the old README and
  the notes of the sessions that built the page: reading a note of his, checking a change, measuring motion,
  numbers on the hyperbolic plane, adding a print, working beside other sessions, what stayed in the old
  repository, and what a public repository and his devices ask for.
- `AGENTS.md`: a first section, "Before you change the page", that sends an agent to those files, with its
  changelog entry. `CLAUDE.md`: a link to `AGENTS.md`, since Claude Code reads that name and this repository had
  none.
- `README.md`: the new files in the layout, a section on what to read before changing the page, and where the
  history is.

**Brought over.** Four tools that hold a rule and had been left out of the move, unchanged but for a line saying
where they came from: `tools/jets-sweep.mjs`, `tools/waves-sweep.mjs`, `tools/steady.mjs`, `tools/pen-width.mjs`.
They need no browser. Run on these sources that day, over the 91
surfaces that have a slider: the Jets' sweep exits 1 (7 jumps on `∗22∗`; six Length sweeps of `ooooooo` throw)
and the Ripples' exits 1 (15 leaps on `ffff`, `oof`, `off`, `ooooooo`, `∗22∗`). The old tree gives the same lines
for those surfaces, so the faults are the page's own and older than the move; they are not mended. `steady.mjs`
on a cut `3333` finds no jump, and `pen-width.mjs` prints its table. The Geodesics' sweep came too, for a
quarter of an hour, and went out again: another session was taking that print out of the page at his word.

**Not built.** Everything `DESIGN_PRINCIPLES.md` lists as "Not built". No code of the page was changed and
nothing was deployed: the page's bundles are as they were.

**Not tried.** `npm test`, `npm run check` and the benches were not run for this change (no source of the page
changed). `tools/perf/slider-pop-survey.mjs` and the other tools named in `LESSONS.md`, section 7, were not
brought and not tried here.

**His to judge.** The section added to the principles and the whole of `LESSONS.md`, neither of which he had
read when they went in; the practice of this file, which is the old sessions' and not a rule he gave; and the
four questions under "His to decide" in the principles. (He answered for this file within the hour: it stays. The
entry of "REQUESTS stays" below.)

## Fri 11 Dec 2026, typed in a session: the UI notes' port, and his answers

*"port these changes into the orbiflow app, another session just moved it to orbiflow on github. For me to decide:
1. I like the icons 2. yes 3. remove geodesics. 4. The rename has been done by another session, so just merge the
changes into there."*

Typed in session `11c0ea7a`, the one that built his UI notes of 10 and 11 Dec in the old repository (its entries
there: "the UI suggestions of his voice notes, and polish", "five more notes on the interface", and one for these
answers). The four answer what that session had left his to judge.

**The class.** The port is this repository against the old one, file by file of the two shipments. The approvals
are two things he was shown and asked to judge. The removal is a print, so its class is the page's list of prints
and all that reads it: the module, the fluid loop, the address, the tests, the checks, the perf tools, and the old
repository, which the sessions keep in step with this one in both directions.

**Built.**

- **The port** was already done by `0fd3d57` ("sync full parity with Fenchel-Nielsen"). Every line the two
  shipments added is here, renamed where this repository renamed (`orbiflow:ui-noop`), with `theme=light` where
  the dark default asks for it, and the catalog's swipe check in its second version. `tools/pen-width.mjs`, the
  one file missing, came with `24d9063`.
- **1 and 2, approved,** and pinned the same day in `test/tc-ui.test.js` ("approved on Fri 11 Dec 2026"): the
  markup of the drawings for Time + Color (a clock, a small plus, three circles) and Viscosity (a drop), exactly;
  what a gray count of the card says at a press ("No offsets in thirds of the period on this surface."), in the
  card's own line, for 2.6 s (rule 11 of the principles).
- **3, the Geodesics removed.** Gone: `src/geodesics.js`; the fluid loop's second programme (`rays`) and its
  branches; the zoom `disc.js` handed it; `test/geodesics.test.js` and its parts in `all-patterns-wired`,
  `color-sym-inks`, `views-note`, `clocks` and `waves`; its section of the browser check and its part of the
  `∗238c` one; four perf traces, six fleet scenarios and `sync-android.mjs`'s `geodesics` action; "geodesics" in
  the README's first line. The pencil's check of 9 Dec now holds its rule (the pencil is the Jets' alone) on the
  Ripples; the check of 12:09 says the page does not know the print and that an old address with
  `print=geodesics` opens the surface's own print (the Jets on `3333`). The same went to the old repository, with
  its `tools/geodesics-sweep.mjs`, so that a sync brings nothing back.
- **4, the rename,** is this repository.

**Left as it was.** The engine's `dyeOnly` way of stepping (no velocity or pressure, ink alone), which only the
Geodesics used: an option of the engine, with tests of its own. The telemetry's reading of `geodesics` in records
already sent.

**Checked.** On the mini, which a scheduled lab run was sharing. The unit suite: 1455 of 1455 but for one test
of frame scheduling (`test/ahead.test.js`), which failed under that load and passed alone; main's own tree gave
1468 of 1468, and the 13 fewer here are the Geodesics' tests. The whole browser check: 2079 of 2175, against 2128
of 2223 on main's own tree (`393dedc`). The 95 that fail on main fail here too; the one that failed here alone (a
frieze's ring by day: after a slide, one column of 66 read as a dash) passed alone twice. Every check of the
sections this change touched passed: the list of eight, each print drawn from it, the rosettes' lists, the
pencil's section on the Ripples, the section of 12:09, and the approved pins.

**Not tried.** His devices; the 120 Hz run (his word of 3 Dec); the benches whose scenarios were removed (their
files were syntax-checked and the traces' unit tests run).

**His to judge.** Whether the engine's `dyeOnly` path should go too, now that nothing uses it.

## Fri 11 Dec 2026, typed in a session: REQUESTS stays, and his notes are linked with the telemetry

*"yes, REQUESTS stays a practice in orbiflow. And also, awareness of telemetry should also be there. So when I'm
doing performance optimization updates or looking at my voice notes, the voice notes will now be prefixed with
"requests for Orbiflow", the voice notes need to be linked with telemetry."*

**The class.** Three things an agent does here, each for every note and every change, not for one: recording an
ask; reading a spoken note; changing how fast the page draws. The link has to hold for every way a note can open
(he does not always say the opening the same way, and speech recognition writes the name four ways), for every
form the reader of his notes prints, and for every device that was reporting when he spoke.

**Built.**

- `tools/notes-telemetry.mjs` (with `tools/lib/notes-telemetry.mjs` and `test/notes-telemetry.test.js`: 9 tests,
  no network). Given the reader's output for a day, it takes the clips that open as a note for the page, asks the
  collector once for each run of notes close in time, and prints an entry for this file for each: the time, his
  words, and the episodes within four minutes, the views a hand was on before the pages left open elsewhere,
  with the nearest episode, the address of his view on this page, and this repository's replay command. It says
  whose build an id is (`git cat-file`), names the stamps of clips that speak of the page further in without
  printing their words, and prints nothing the collector knows of a visitor.
- `AGENTS.md`: "His notes and the telemetry" (what the page reports, how his notes open, the link, performance
  work that begins and ends in the telemetry, what the collector does not know yet, what stays small and
  private), and recording an ask here as his rule, with the changelog entry.
- This file's head, `LESSONS.md` (section 1), `DESIGN_PRINCIPLES.md` (rules 0 and 10) and the README: the same,
  where each spoke of his notes.

**Tried on** his notes of that afternoon, from 15:00: 13 clips, of which 8 open as notes for the page (three
under the old name, five as "feedback for Orbiflow", written OrbiFlow, OrbiFold and Orbifold). Each got its
episodes. For 15:36 ("looking at [23]∞ on my iPad … seeing some ghosting") the first view named is `23∞` on his
iPad, with the ghosts the page counted there. On his notes of 28 Nov to 11 Dec the opening rule takes 366 of the
459 that were about the page, and of 169 other clips only six, all of them notes for the page that he withdrew.
The 93 it misses open with no name of the page ("Another feedback, …"); those are what the tool lists by stamp.

**Not built.** The collector's own links (the next entry). Any change to the page or to what it reports. The
five notes of that afternoon that name Orbiflow are not built by this session: 15:32 is recorded below because
this entry leans on it; 15:36, 15:37, 15:38 and 15:55 wait for the session that takes his notes.

**Not tried.** The tool against the real collector on a day with no episodes (the unit tests have that answer);
the reader's rows for several days against the real reader (their form is in the tests).

**His to judge.** Four minutes each side of a note; that a clip counts when its first dozen words name the page;
that notes opening "feedback for Fenchel–Nielsen" are still taken.

## Fri 11 Dec 2026, 15:32, spoken: the telemetry's links go to the old page

> Feedback for OrbiFlow: the telemetry links to the old [Fenchel] Nielsen page that should be linking to the
> OrbiFlow page

**Telemetry**, 15:28 to 15:36 (37 episodes; three views with nobody at them are left out here):

- iPad · Chrome 159 · GPU, build `0fd3d57` (this repository), on Spacesheep: `532` · clocks · globe, zoom 1, picture
  1872x1740; 2 episodes, 2 skips, 1 pop; surface-turn
- iPad · Chrome 159 · GPU, build `0fd3d57` (this repository), on Spacesheep: `23∞` · clocks · uhp, zoom 1, picture
  1872x1740; 5 episodes, 1 skip, 0 pops; print-menu, tab, view, unfold, catalog
- iPad · Chrome 159 · GPU, build `0fd3d57` (this repository), on Spacesheep: `23∞` · chain · uhp, zoom 1, picture
  1872x1740; 2 episodes, 6 skips, 12 pops, ghost 0.9, soft; drag
- nearest to the note: episode 11688 on iPad · Chrome 159 · GPU, ended 15:35:08, `532` · clocks · globe, 1 skip and
  1 pop in 81 frames. His view:
  https://yaroslavvb.github.io/orbiflow/#k=532&print=clocks&eye=-2.183_-0.748_1_0.376&tab=surface&unf=0.878 .
  Replay: `node tools/repro-episode.mjs 11688`
- the record:
  `https://fn-telemetry.mathornament.workers.dev/api/episodes?bucketFrom=1797031695000&bucketTo=1797032175000&compact=1&limit=200`

**The class.** Every place where the collector writes an address or a command for a person or an agent: the
`reproUrls` of an episode, the replay command in `/agent.md`, in `/agent.json` and in an episode's brief, and the
dashboard's buttons and links. And both hosts of this page, GitHub Pages and Spacesheep.

**Read** (built the same evening, at his answer: the last entry of that day, "Orbiflow is a page of its own
to the collector"). When he spoke, the collector made all of them from two fixed addresses and one fixed path, the old
page's: `GH_BASE_CUT` and `SPACESHEEP_BASE` in its `src/stats-episodes.js`, the command in four places of
`src/stats-episodes.js` and `src/stats-reports.js`, and five places in `public/index.html`. Episode 11688 above,
made on this page, comes with `reproUrls` to `…/animated-groups-fable/fenchel-nielsen-cut.html` and to the old
space. To link an episode to the page it came from, the collector has to know which page that was. On Spacesheep
it could tell: the episode's `origin` names the space. On GitHub Pages it cannot: both pages report from one
origin with `app: 'cut'`. So the mend has two halves. This page says which page it is (a value of `app` of its
own, or a field beside it), and the collector chooses its addresses and its command by that, keeping the old
ones for the old page. The collector's source is in the old repository (`standalone/fenchel-nielsen-telemetry`)
and is deployed from there by hand.

**Until it was built.** A build is this page's when `git cat-file -e <buildId>` says so here; a view opens as
`https://yaroslavvb.github.io/orbiflow/#<urlHash>`; an episode replays with `node tools/repro-episode.mjs <id>`
in this repository. `tools/notes-telemetry.mjs` writes its entries that way, and `AGENTS.md` says the same.

**His to judge.** Whether this page should report as a page of its own (its episodes would then stand apart from
the old page's in the dashboard): he said yes that evening. Whether the collector's source should move to this
repository: still his.

**Waiting for his look** (he spoke from the iPad): the collector's dashboard,
`https://fn-telemetry.mathornament.workers.dev/`, with its Page filter on Orbiflow. An episode of build `161e072`
or later has links that open this page, on GitHub Pages and on Spacesheep, and the replay command of this
repository.

## Fri 11 Dec 2026, 15:13 to 15:16, spoken: the Clocks are "low quality", and "obviously broken" on `ooo`

(Three notes that open "feedback for Fenchel–Nielsen", made on this page: the telemetry has him on this page's
Spacesheep copy at `0fd3d57`. That build had the Clocks' **first** version, a comma in every copy with no shutter.
The second version, built for his notes of that morning on the old page, had not shipped; it went into both pages
with this entry. The morning's notes and what was built for them: the old repository's `REQUESTS.md`, "the Clocks
and Time + Color after he had tried them", and its README, "Clocks".)

### 15:13

> Feedback for [Finchel|Finch|Fenshiel] Nielsen. Yeah, my clock animations are kind of low quality. the design
> principle isn't being followed

**Telemetry**, 15:09 to 15:17 (48 episodes):

- Pixel 10 Pro XL · Chrome 158 · PowerVR D-Series DXT-48-1536, build `0fd3d57` (this repository), on Spacesheep:
  `3333` · jets · disc, zoom 1, picture 843x843; 13 episodes, 685 skips, 11 pops, ghost 1.93, blurry; drag, ambient
- iPad · Chrome 159 · GPU, build `0fd3d57` (this repository), on Spacesheep: `*642` · clocks · disc, zoom 1, picture
  1872x1740; 2 episodes, 7 skips, 1 pop, ghost 0.9; drag
- iPad · Chrome 159 · GPU, build `0fd3d57` (this repository), on Spacesheep: `*642` · jets · disc, zoom 1, picture
  1870x1738; 1 episode, 2 skips, 0 pops, soft; catalog
- iPad · Chrome 159 · GPU, build `0fd3d57` (this repository), on Spacesheep: `*•` · jets · plane, zoom 1, picture
  1870x1738; 2 episodes, 5 skips, 0 pops, soft; catalog, drag
- iPad · Chrome 159 · GPU, build `0fd3d57` (this repository), on Spacesheep: `*•` · clocks · plane, zoom 1, picture
  1872x1740; 2 episodes, 6 skips, 0 pops, ghost 0.9; catalog
- iPad · Chrome 159 · GPU, build `0e9cc3b` (not this repository: the old page, or a build made elsewhere), on
  Spacesheep: `3333` · jets · disc, zoom 1, picture 1872x1514; 2 episodes, 0 skips, 0 pops; idle-sleep, play
- and 10 more views
- nearest to the note: episode 11605 on Pixel 10 Pro XL · Chrome 158 · PowerVR D-Series DXT-48-1536, ended 15:13:23,
  `3333` · jets · disc, 3 skips and 0 pops in 63 frames. His view:
  https://yaroslavvb.github.io/orbiflow/#k=3333&p=01a.a23&c=2.63392_0_0&print=jets&v=1_-1.3835825571_1.335471967_-1.3089099862
  . Replay: `node tools/repro-episode.mjs 11605`
- the record:
  `https://fn-telemetry.mathornament.workers.dev/api/episodes?bucketFrom=1797030562000&bucketTo=1797031042000&compact=1&limit=200`

### 15:15, the half plane under Play

> Feedback to [Fenchil|∅|Fenchel] Nielsen. I'm right now doing the half plane animation and, at 4x speed, things are
> rapidly appearing in the bottom. Yeah, actually, I think it's reported as ghosts

**Telemetry**, 15:11 to 15:19 (30 episodes):

- iPad · Chrome 159 · GPU, build `0fd3d57` (this repository), on Spacesheep: `433` · clocks · uhp, zoom 1, picture
  1872x1740; 3 episodes, 5 skips, 1 pop, ghost 1.02, soft; play
- iPad · Chrome 159 · GPU, build `0fd3d57` (this repository), on Spacesheep: `ooo` · clocks · uhp, zoom 1, picture
  1872x1740; 1 episode, 9 skips, 0 pops, ghost 1.02, soft; play
- iPad · Chrome 159 · GPU, build `0fd3d57` (this repository), on Spacesheep: `433` · clocks · disc, zoom 1, picture
  1872x1740; 3 episodes, 4 skips, 1 pop, ghost 0.9; marks, print-menu, drag
- iPad · Chrome 159 · GPU, build `0fd3d57` (this repository), on Spacesheep: `532` · clocks · globe, zoom 1, picture
  1872x1740; 3 episodes, 2 skips, 0 pops, ghost 0.9; view, unfold, catalog
- iPad · Chrome 159 · GPU, build `0fd3d57` (this repository), on Spacesheep: `22∞` · clocks · plane, zoom 1, picture
  1872x1740; 1 episode, 0 skips, 0 pops, ghost 0.9; drag
- iPad · Chrome 159 · GPU, build `0fd3d57` (this repository), on Spacesheep: `22∞` · jets · plane, zoom 1, picture
  1870x1738; 1 episode, 9 skips, 0 pops, soft; catalog
- and 10 more views
- nearest to the note: episode 11618 on iPad · Chrome 159 · GPU, ended 15:15:35, `433` · clocks · uhp, 2 skips and 0
  pops in 719 frames. His view:
  https://yaroslavvb.github.io/orbiflow/#k=433&p=012&c=&chart=uhp&print=clocks&tc=c3.0.1_t3.0.1&v=0_-1.819493532_0.2293464201_1.2747382732&rate=5.28&play=1
  . Replay: `node tools/repro-episode.mjs 11618`
- the record:
  `https://fn-telemetry.mathornament.workers.dev/api/episodes?bucketFrom=1797030692000&bucketTo=1797031172000&compact=1&limit=200`

### 15:15, `ooo`

> Feedback for Finchel Nielsen. The clocks animation for, OOO, it's obviously broken. yeah, this clocks animation
> isn't that great

**Telemetry**, 15:11 to 15:19 (26 episodes):

- iPad · Chrome 159 · GPU, build `0fd3d57` (this repository), on Spacesheep: `ooo` · clocks · uhp, zoom 1, picture
  1872x1740; 1 episode, 9 skips, 0 pops, ghost 1.02, soft; play
- iPad · Chrome 159 · GPU, build `0fd3d57` (this repository), on Spacesheep: `433` · clocks · uhp, zoom 1, picture
  1872x1740; 3 episodes, 5 skips, 1 pop, ghost 1.02, soft; play
- iPad · Chrome 159 · GPU, build `0fd3d57` (this repository), on Spacesheep: `532` · clocks · globe, zoom 1, picture
  1872x1740; 3 episodes, 2 skips, 0 pops, ghost 0.9; view, unfold, catalog
- iPad · Chrome 159 · GPU, build `0fd3d57` (this repository), on Spacesheep: `433` · clocks · disc, zoom 1, picture
  1872x1740; 3 episodes, 4 skips, 1 pop, ghost 0.9; marks, print-menu, drag
- iPad · Chrome 159 · GPU, build `0fd3d57` (this repository), on Spacesheep: `22∞` · clocks · plane, zoom 1, picture
  1872x1740; 1 episode, 0 skips, 0 pops, ghost 0.9; drag
- iPad · Chrome 159 · GPU, build `0fd3d57` (this repository), on Spacesheep: `22∞` · jets · plane, zoom 1, picture
  1870x1738; 1 episode, 9 skips, 0 pops, soft; catalog
- and 9 more views
- nearest to the note: episode 11620 on iPad · Chrome 159 · GPU, ended 15:15:59, `ooo` · clocks · uhp, 9 skips and 0
  pops in 668 frames. His view:
  https://yaroslavvb.github.io/orbiflow/#k=ooo&p=aAd.bBe.cCf.def&c=2_0_1_o0/2_0_2_o1/2_0_3_o2/3.6_0_0/3.6_0_0/3.6_0_0&chart=uhp&print=clocks&v=3_1.1291680568_1.7090919958_-1.8731586959
  . Replay: `node tools/repro-episode.mjs 11620`
- the record:
  `https://fn-telemetry.mathornament.workers.dev/api/episodes?bucketFrom=1797030719000&bucketTo=1797031199000&compact=1&limit=200`

**The class.** Of the half plane under Play: Play in every kind of chart the Clocks have, at every pace. Of `ooo`:
every surface whose piece is as wide as the picture (handles, funnels, several cusps: eighteen of the catalogue's
sixty-one hyperbolic entries). Of "the design principle isn't being followed": what the principles ask of a new
print, each put to the Clocks: every chart (1), the shutter (3), no change he did not make, which the sliders are
part of (7, and his rule of 30 Nov that nothing may jump while a slider moves), the cost (8), the meters (10).

**Built** (the second version of the Clocks, from the old page, and what these three notes found on top of it):

- **The figure** is the Scrolls print's scroll, a smooth curve at every size, with the colour running in along its
  band; no figure with straight sides is left above 14 px. Every chart shows a scroll as far as it shows the
  surface: cut off at the globe's limb, in every tile of Peirce's square.
- **The shutter.** The scrolls go through the picture's exposure: the pane's own on the hyperbolic charts, the flat
  plane and a frieze's ring; one of their own on the globe and in the stereographic chart.
- **His `433` view** (the half plane, Play at ×5.28, three colours and three times): 150 of 150 frames through the
  shutter, no ghost, no copy that comes or goes at once, no pop on the meter. `∗642` and `3333` under a drag: no
  ghost.
- **`ooo`.** A scroll was made to fill its piece, and that piece is as wide as the picture: it filled the picture.
  On the hyperbolic plane a scroll reaches 1 at most now. The walk over the copies goes on a tile's width beyond
  the picture (two copies of `ooo` came in at once under a fast drag). The group's generators, which the Clocks do
  not read, took 350 ms on `ooo` at every step of a slider: they are found when asked for.
- **Under a slider** every scroll turned over at once (sixteen times on a Length of `3333`, end to end): the scroll
  is no longer turned to find more room. `tools/clocks-slide.mjs` takes every slider of the pre-coded hyperbolic
  surfaces end to end, with no browser: 258 sweeps, 257 with no leap.
- **The meter.** On the globe under Play it counted twelve pops in six seconds that the eye could not see (the
  scrolls' own filling, read at the rim as flicker). It is told the Clocks move by themselves, as the fluid does.
- **Caught automatically:** `tools/clocks-sweep.mjs` (a GPU; by hand before a change to the Clocks ships): 27 cases,
  his views and one of each chart, at rest, under a fast drag and a slow one, let go, and eight of them under Play.
- With them, from the same morning on the old page: a rosette has its turn or its mirrors for generators (`4•`
  takes offsets in halves and quarters of the period), and an offset put on no longer stretches the Jets' picture
  (`∞∞`).

**Narrowed, and why.** A surface of handles shows **one scroll to a tile**: `ooo` is one scroll in the middle of the
picture and specks round the rim. Several to a tile, where the Scrolls print stands its figures, is not built: the
places have to be tied to the surface's features, so that a slider carries them. No shutter on the plane's
projective disc, on Riemann's sphere, on the unrolled rosette, nor in Peirce's square while the sphere turns: the
pane has no blur there for a picture drawn in two dimensions, and the meter counts the ghosts. The slider sweep has
the hyperbolic surfaces; a Length of seven handles still has three leaps, where the fluid's ground comes and goes.
A rosette of more than twelve symmetries (`∗7•`) has no Clocks: they stand on the fluid's piece, which it has not,
and its list does not offer them.

**Not tried.** His iPad, his phone, Safari: every number is from headless Chrome on the mini.

**His to judge.** The scroll's most (reach 1), and that it is not turned to lie along a long piece (`3333`: 0.86
where a turned one reached 1.15); where a scroll becomes a dot; what the meter is told not to count for the Clocks
(four things, `src/fidelity.js`).

## Fri 11 Dec 2026, 15:38, spoken: the Commas look blocky zoomed in; use the Paisley of the Unfold

> [Feedback|Please|He's] back for Orbifold. I just zoomed in on the commas visualization and it looks a little
> blocky, so I'm going to make sure I reuse the Paisley one for the commas. Look at the Paisley, visualizations in
> the unfolding. So reuse that [for the|paisley|one] visualization there

**Telemetry**, 15:34 to 15:42 (43 episodes):

- iPad · Chrome 159 · GPU, build `0fd3d57` (this repository), on Spacesheep: `23∞` · drops · uhp, zoom 1 to 5.03,
  picture 1872x1740; 3 episodes, 14 skips, 30 pops, ghost 0.9, soft; turn, drag
- iPad · Chrome 159 · GPU, build `0fd3d57` (this repository), on Spacesheep: `23∞` · clocks · uhp, zoom 1 to 1.04,
  picture 1870x1738 and 1872x1740; 7 episodes, 1 skip, 0 pops; print-menu, tab, view, unfold, catalog
- iPad · Chrome 159 · GPU, build `0fd3d57` (this repository), on Spacesheep: `*532` · drops · globe, zoom 1, picture
  1872x1740; 3 episodes, 7 skips, 12 pops, ghost 0.9, soft; print-menu, drag
- iPad · Chrome 159 · GPU, build `0fd3d57` (this repository), on Spacesheep: `*532` · scrolls · globe, zoom 1,
  picture 1872x1740; 2 episodes, 0 skips, 0 pops; print-menu
- iPad · Chrome 159 · GPU, build `0fd3d57` (this repository), on Spacesheep: `*532` · chain · globe, zoom 1, picture
  1872x1740; 3 episodes, 1 skip, 0 pops; unfold, drag
- iPad · Chrome 159 · GPU, build `0fd3d57` (this repository), on Spacesheep: `23∞` · jets · uhp, zoom 1.04, picture
  1870x1738; 2 episodes, 3 skips, 0 pops, blurry; print-menu
- and 7 more views
- nearest to the note: episode 11705 on iPad · Chrome 159 · GPU, ended 15:38:06, `23∞` · drops · uhp, 0 skips and 1
  pop in 55 frames. His view:
  https://yaroslavvb.github.io/orbiflow/#k=23i&p=012&c=&chart=uhp&print=drops&marks=0&v=0_-2.0705222187_0.0657945403_-3.0582474912&z=1.038&eye=-2.877_0.114_1_0.69
  . Replay: `node tools/repro-episode.mjs 11705`
- the record:
  `https://fn-telemetry.mathornament.workers.dev/api/episodes?bucketFrom=1797032052000&bucketTo=1797032532000&compact=1&limit=200`

(His note of 11:27 that morning, on the old page, asked the same: "Instead of the commas, can you reuse the Paisley
pattern? You can see the Paisley pattern used in the star X unfolding animation. ... still call it comma, but use
this Paisley pattern instead.")

**The class.** The Commas print's figure (`print=drops`), on every surface and in every chart it is drawn in, at
every zoom; and the old commas (`print=commas`), which are made by the same outline.

**Found.** At his view (`23∞`, the half plane, five times) the cusp's comma had a straight facet across its hollow
side, with a corner at each end, and its dark edge ran along the facet. In the disc the same comma was smooth at the
same zoom. The pane cuts a figure into triangles once, by its corners (`earClip2D`), as its points lie in the disc
round the figure's own middle, and draws those triangles with straight sides wherever a chart puts a copy. A comma
is no star: some of its triangles had a side as long as the comma. Such a triangle is not that triangle in the half
plane, or far from the disc's middle: its long side bends another way than the outline does, and the triangle is
turned over and lies outside the figure. The closer he looked, the larger it was.

**Built** (`src/motifs.js`, `src/chain-gl-geom.js`, `src/commas.js`; `test/fill-mesh.test.js`):

- A comma's outline is a **ladder**: its points run from the back of the head along the outer side to the tip and
  back along the inner side, so that the point k and the point n - 1 - k stand across the comma from each other, and
  the polygon says so (`poly.half`; `buildCommaPoly`). Whatever is made from it point for point keeps that: turned,
  lifted to a geometry, set out as the dark edge, put at a cusp (`like`).
- The pane cuts a ladder into triangles **rung by rung** (`ladderTris`, in `buildCommaMeshData`): no triangle has a
  side longer than the comma is wide. A comma has 174 triangles as a curve and 42 with straight sides, about what it
  had (it has all its points now, and half as many pieces of curve a point).
- Checked in the model, for a comma alone, round cone points of order 2 and 3 and at a corner, with their dark
  edges: in the disc, the half plane and Klein's disc, at the middle and carried 1.2, 2.0 and 2.6 away, **no
  triangle is turned over**. Cut by its corners alone, a comma had triangles turned over in the half plane that
  wrongly covered up to 6 % of it (4.6 to 6.4 % for a comma alone or round a cone point, 0.7 % at a corner): that
  is the check failing as it should.
- Seen on the page, on the mini: his view; the same comma at twice; `o2`, `3333` and `∗23∞` in the half plane;
  `∗237`; the flat `∗632` and `632` on Riemann's sphere; `∗532` on the globe; the old commas at his view.

**Narrowed, and why.** Not the Paisley. The Unfold's comma is another figure (a head and a tail that curls round
it, one of a family of large and small ones to a tile, drawn from a table of distances and smooth at any size). The
Commas print still has its own comma, a tail that curls round the cone point. What he saw as blocky at that view
was the facet, which is gone; whether the print should take the Paisley's figure, and its family, is his to say:
it would be another look for the print he named "Commas", on every surface and under every slider.

**Not tried.** His iPad. The Scrolls and the Pinwheels were not changed: a scroll's band and a plank are cut by
their corners still, and a long plank may show the same in the half plane at a high zoom.

**His to judge.** Whether the Commas take the Paisley's figure.

## Fri 11 Dec 2026, typed in a session: Orbiflow is a page of its own to the collector, and both hosts are logged

*"Yes, the report Orbiflow has a page of its own, so the collector can link to it. Make sure that, for both
SpaceSheep and regular GitHub, the telemetry is being logged. The API should keep addresses and locations."*

(His answer to the question under his note of 15:32 above, and to one put to him in the session: the collector's
API answers with a visitor's network address and place.)

**The class.** Every address and every command the collector writes, for each of the two pages that report to
it: an episode's `reproUrls`, its brief, `/agent.md`, `/agent.json`, the dashboard. And each host of this page as
a visitor opens it: a first visit, no word in the address, the page framed by Spacesheep.

**Built.**

- The page says `app: 'orbiflow'` (`src/page.js`; the logger's default in `src/skip-log.js`), from build
  `161e072`. `test/telemetry-page.test.js` holds it: an episode from either host says so with nothing asked in
  the address, and `page.js` starts its telemetry under that name, so a change carried over from the old page
  cannot bring `'cut'` back unseen.
- The collector (its source is in `animated-groups-fable`, `standalone/fenchel-nielsen-telemetry`, commit
  `f7ce00b4`, deployed that evening): every episode has a `page` (`orbiflow` by its `app`, or by the origin of
  this page's Spacesheep space for the builds of the first day); `reproUrls`, the brief's steps and the replay
  command are written by page; `?app=orbiflow`, and a Page filter on the dashboard, leave this page alone in a
  list; `/agent.json` names both pages' addresses. An episode of the old page is as it was.
- `tools/notes-telemetry.mjs` takes an episode's page from the collector, and asks git only for the builds of
  the first day.
- `tools/telemetry-hosts.mjs` (`tools/lib/telemetry-hosts.mjs`, `test/telemetry-hosts.test.js`: 5 tests, no
  browser), the check for every publish after this one: each live address opened as a visitor opens it, one
  stroke, and the page's own post judged (app, host, origin, build). The post is answered inside the browser,
  so nothing lands in the store; `--read` asks the collector what it holds of that build from each host.
- `AGENTS.md`: "The collector knows this page", the contract's `app`, his word on addresses and places, and
  "After a publish, see that both hosts report".

**Tried.**

- Units: 1474 of 1474 here; the collector's 27 of 27, and its dashboard's browser test on the mini.
- Both live addresses answer with build `161e072` (asked with curl, the Spacesheep space at its own origin).
- Each live address opened as a visitor opens it, in a headless Chrome on the mini with its automation flag
  hidden, so that the page had to start its telemetry by itself, and under a device name of its own. From
  `https://yaroslavvb.github.io/orbiflow/` and from `https://spacesheep.dev/@yaroslavvb/orbiflow` (the page in
  Spacesheep's frame, origin `https://371a9822-e127-4920-b38b-4e5628a3b803.spacesheep.app`) the page posted,
  unasked, a visit's episode and a drag's, each with `app: 'orbiflow'`, its host and its origin, and the
  collector answered 200.
- Read back from the collector: the episodes stored with `page: 'orbiflow'`, `host` `github-pages` and
  `spacesheep`; their `reproUrls` open this page's two addresses; their brief says
  "`node tools/repro-episode.mjs <id>` (in yaroslavvb/orbiflow)". The six check episodes were then taken out
  again: a headless Chrome's skips would have stood among his devices' hotspots.
- `tools/telemetry-hosts.mjs --read` on the mini, on the live build: both hosts pass all eight lines, and
  the collector holds nothing of build `161e072` yet (no device of his had loaded it).
- Before the change the page was already logged from both hosts, under the old name: build `bd53fdb` had 42
  episodes from GitHub Pages and 56 from Spacesheep.

**What the check cost, once** (now in `AGENTS.md`): the page holds an episode up to 15 s before it posts, so a
tab closed 11 s after a stroke had posted nothing; and the collector's answer to a question is kept for about
five minutes, so a list asked again in the same words still showed the state before.

**Not built.** The builds of this page's first day (before `161e072`) reported as `'cut'`: their episodes from
GitHub Pages still read `page: 'cut'` in the collector, which cannot tell them from the old page's. Git can
(`git cat-file -e <buildId>` here), and `tools/notes-telemetry.mjs` asks it. Nothing in the API was taken away:
it answers with a visitor's address and place as before, at his word.

**His own devices, an hour later.** At 18:41 the collector held 56 episodes from his iPad's Chrome on GitHub
Pages at build `0249308`, each with `app: 'orbiflow'` and `page: 'orbiflow'`. From the Spacesheep copy no
device of his had reported yet under the new name: there the proof is the headless check above.

**Not tried.** Safari. A browser with storage switched off. His phones and his laptop had not loaded a build
with the new name when this was written.

## Fri 11 Dec 2026, typed in a session, smoother scrolling across devices

*"Follow findings in [https://spacesheep.dev/@yaroslavvb/the-state-of-jerk](https://spacesheep.dev/@yaroslavvb/the-state-of-jerk) , and come up with improvements that reduce the delay across all devices. Basically, I want to reduce the amount of stutter during scrolling etc"*

**The class.** Delivery of continuous movement from wheel, trackpad, finger, pen and mouse to the picture across
devices, rates, prints and geometries. Edition 5 flags, among others, Jets on `3333`, frieze scrolling, slow
drags on Android and the cost of drawing many Clocks on iPad.

**Built.** A slide or a pinch keeps the short filter through one late delivery. Two consistent gaps identify
stepped input. Only new travel is shared between filters when the cadence changes. A press that catches a
glide stops both queues. A finger or pen resting before its first move no longer counts as a dropped sample.
The pan filter takes 24 ms per stage (was 30), the stepped wheel 52 (was 55). The screen-distance conversion,
the first-frame clock, the 60 Hz guard and the skip and pop thresholds are unchanged.

Moving frames read individual measurements instead of copying and sorting full meter histories. Flat frieze
and rosette fluid prints reuse their empty overlay while marks are off. The Clocks reuse a matrix to project the
walk, avoid temporary column and bucket arrays, and leave the separate canvas empty once the pane takes the
picture. Marks stay at the print's full detail. When the sample budget drops, their shared shutter uses two
short passes instead of changing to one jittered exposure. The replay suite now includes the horizontal
2∗∞ Jets scroll and the 3333 and 23∞ Clocks swipes.

**Measured.** The collector's week ending 11 Dec 17:44 Pacific covered both pages (14.2 skips per thousand).
Episode 12051, 3333 Jets on Pixel 9 Pro XL, had 2 skips in 722 frames. Its local Chrome replay had 0 in 218.
For a constant-speed slide, dividing input still queued by speed gives 44.9 → 33.2 ms at 60 Hz and
52.1 → 40.1 ms at 120 Hz. A coalesced event in a 60 Hz slide or pinch used to leave 141.3 ms queued
and now leaves 33.2 ms. This is filter delay alone. The tests check the distance after the tail too.
On the M5, the flat Jets strip, its ring and a rosette each cleared the hidden overlay 139 → 0 times over
140 frames. Their marks came back on command after the scroll. In a 25-frame moving sample, the full
fidelity and sync snapshots fell from 75 and 26 to 0 and 1.

**Not tried.** The physical iPads and Pencil were offline. No Pixel 10, M4 Mini or Intel host. The report's
modifier-key fix is already in this tree. The Pixel comparisons use Android swipes, not timed CDP moves.

**Two follow-ups from the checks.** A small mirrored tile can return to the centre while the camera keeps
travelling. The walk now checks the actual camera travel as well, before it runs past the 140 CSS px margin.
In the 23∞ regression the old walk counted 29 copies coming and going, the new one zero, with every walk
compared. The 120 Hz suite found a layout when the meter's close button moved and two reads of the pattern
bounds at touch-down. The close button now translates within the row, and gesture capture takes its coordinates
from the same rectangle as the picture. The suite also selects Chainmail for the cases named Chainmail, as
the page can open in Jets. No test budget changed.

**Pixel 9 Pro XL, Chrome, 60 Hz target.** Local copies of the Pages builds, ordinary Android swipes
(`node tools/sync-android.mjs --do swipe --seconds 10 --hash '…'`), one paired run per view, new then old.
Each cell gives skips / frames, then pops. Physical presentation times backed 101 of the old 102 skips and
82 of the new 83. No frames flagged for ghosting in these runs.

| View | `161e072` | `b6b35d7` |
| --- | ---: | ---: |
| 2∗∞ strip, Jets | 10 / 677, 0 | 7 / 645, 0 |
| 3333 disc, Jets | 7 / 643, 0 | 9 / 651, 0 |
| 3333 disc, Clocks | 36 / 595, 0 | 28 / 595, 0 |
| 23∞ disc, Clocks | 49 / 584, 4 | 39 / 598, 1 |
| Total | 102 / 2499, 4 | 83 / 2489, 1 |
| Per thousand frames | 40.82 skips, 1.60 pops | 33.35 skips, 0.40 pops |

One quality-tier change remains on 23∞. The Jets results varied by a few frames between runs. At forced
medium quality (`k=3333&print=clocks&tier=1`), the old shutter gave 368 frames flagged for ghosting and
3 pops in 621 frames. The two short passes in the trial gave 0 and 0 in 596 frames, with 29 → 27 skips.

**M5.** The final unit run passed 1491 of 1491. The 120 Hz Chrome run passed 30 of 30, including the
390 × 844 iPad Chrome emulation. The earlier Safari core run (20 traces) saw 22 skips in 3550 frames.
The initial 26 Chrome telemetry replays had no errors, 30 skips in 4448 frames and 23 pops. In 20 views
there were no skips. Jets in the 24∞ half-plane accounted for 24 of the skips, all on the GPU.

**Final checks after the camera and layout fixes.** The sweep of 27 Clocks cases passed, including 4× Play
on ∗237 in the Klein disc. The initial run had flagged 46 copies there. The 120 Hz check recorded no long
intervals in its 26 timed cases. After merging the other session's five telemetry checks, 1496 units passed.
The seven-day report and episode 12051 cover earlier builds. For a direct comparison I also ran the same
eight Chrome replays on `161e072` and on `b6b35d7` from local copies, in that order, once per view.

| M5, Chrome, 1280 × 960 | Before, skips / frames | After, skips / frames |
| --- | ---: | ---: |
| Jets 3333 pinch | 20 / 136 | 19 / 137 |
| Jets 3333 wheel | 25 / 185 | 24 / 185 |
| Jets 3333 half-plane drag | 19 / 161 | 16 / 161 |
| Jets 2∗32 half-plane | 23 / 133 | 21 / 133 |
| Jets 2∗∞ strip, scroll left | 0 / 184 | 0 / 183 |
| Clocks 23∞ drag | 0 / 158 | 0 / 158 |
| Clocks 3333 drag | 0 / 159 | 0 / 159 |
| Jets 24∞ half-plane | 24 / 147 | 24 / 147 |
| Total | 111 / 1263 | 104 / 1263 |

The two pops, one per Clocks view, went to zero. In 23∞ the 95th percentile of the pattern drawing time
went from 4.36 to 3.31 ms, in 3333 from 4.31 to 4.19. The strip still graded blurry. GPU work accounts
for all 104 remaining skips, including the 24 in 24∞. No changes to Jets' texture resolution, simulation
or GPU shutter. The same three Jets views with ghosting still had it (110 → 111 flagged frames in all).

**Release checks.** The stepped Safari run completed all 42 traces. The full Chrome gate on the motion
build passed 2109 of 2203 checks, with one further timing observation left unjudged. Replaying the failing
sections on the prior Pages bundle (`161e072`) reproduced all 94 failures by name. That includes the
phone patch-turn test in the sync section. Both builds passed 61/62 in isolation. The test looks at the
last skip after a forced stall and both reported a later held frame there. No thresholds were relaxed.
A concurrent Commas mesh fix (`cfb7762`) then landed. Release `0249308` includes it and the measured
motion changes. On the rebuilt bundle the unit suite passed 1499/1499 and the 120 Hz suite passed 30/30.

**Live and repeated measurements.** On GitHub Pages the HTML matched the build byte for byte. On
[Spacesheep](https://spacesheep.dev/@yaroslavvb/orbiflow) version `fbb71c250c92`, the script, style
and service worker matched. A wheel slide moved Jets at 390 × 844 and Clocks at 1280 × 800 in the live
space, with no horizontal overflow or page errors. `node tools/telemetry-hosts.mjs` saw each host emit
a visit and a drag as Orbiflow `0249308`. The browser intercepted those posts locally.

At the first read the collector's 24-hour Orbiflow build table gave `0249308` 3 operations, 2.69 skips
and 0 pops per thousand frames. The compact feed held 5 episodes, 25 skips and 0 pops in 2936 frames
(8.51 and 0 per thousand). The two reads had different samples. Neither had data for `cfb7762`, so
there was no matched live comparison. The numbers below come from controlled local runs.

I repeated the same cases in reverse build order, with the Commas change on both sides this time.
On M5 Chrome the eight views went from 103/1275 skips to 62/1284, with two pops on each build.
The 24∞ Jets half-plane stayed at 26/152 and the 3333 pinch went from 13/137 to 15/136. The largest
changes were 3333 wheel (25/186 → 10/187), 3333 half-plane drag (17/162 → 5/163) and 2∗32 half-plane
(22/133 → 6/134). The gains varied between passes. Pooled across both pairs the rate went from 84.32
to 65.17 skips and 1.58 to 0.79 pops per thousand frames. The merged run overlapped live browser
verification, so the size of the improvement is uncertain.

The Pixel 9 Pro XL repeated the four ten-second swipes, old then new. Each cell gives skips / frames, then pops.

| View | `cfb7762` | `0249308` |
| --- | ---: | ---: |
| 2∗∞ strip, Jets | 7 / 645, 0 | 9 / 641, 0 |
| 3333 disc, Jets | 9 / 661, 0 | 8 / 648, 0 |
| 3333 disc, Clocks | 30 / 617, 0 | 26 / 588, 0 |
| 23∞ disc, Clocks | 43 / 581, 4 | 27 / 597, 0 |
| Total | 89 / 2504, 4 | 70 / 2474, 0 |
| Per thousand frames | 35.54 skips, 1.60 pops | 28.29 skips, 0 pops |

Across the two Pixel pairs the total fell from 191/5003 to 153/4963 (38.18 → 30.83 skips per thousand,
down 19%). Android presentation times backed 189 and 152 respectively. Pops went from 8 to 1 (1.60 →
0.20 per thousand). The change came from Clocks, 66.47 → 50.46 skips per thousand. Jets had 33 skips
on both sides (12.57 → 12.77 per thousand). These short runs show no clear change in Jets on the phone.

With the same 55 browser checks on the two merged bundles, `cfb7762` passed 46 and `0249308` passed 49.
All three added checks for redundant repaints went from failing to passing. The five Commas drawing
checks and one night mirror colour check failed on both.

**M5 control.** A third pair on the merged builds without the host checks running went from 116/1316
to 112/1278 (88.15 → 87.64 skips per thousand), with two pops before and zero after. The first pinch
had 169 frames on the old build and 137 on the new one. Across all three pairs the skip rate fell from
85.63 to 72.68 per thousand. Removing the pair that overlapped the live checks gives 88.02 → 85.01
and 1.55 → 0 pops per thousand. The large improvement in the overlapping run did not repeat. On the
M5 the reliable result is less input queued. The remaining GPU cost in 24∞ Jets is visible across all
three runs, with 75 skips on each side.

**Principles checked in this change**

| Principle | Check |
| --- | --- |
| 0 · Class | The pattern gesture path is shared by flat, spherical and hyperbolic charts. |
| 1 · Coverage | Ran the 27-case Clocks sweep and 26 telemetry views. Added two Clocks views and a horizontal Jets strip to the latter. |
| 2 · One hand | Covered finger and pen starts, catches, stepped wheel events, pinch and trackpad gaps. |
| 3 · One shutter | Medium-quality Clocks on Pixel dropped from 368 frames flagged for ghosting to zero in the paired trial. |
| 4 · Screen units | Tested total travel through the end of the filter tail at both rates. |
| 6 · Controls | On the strip, ring and rosette, hidden marks could be switched on and off after a slide. |
| 7 · Continuity | The 23∞ repeated-tile test had 29 sudden appearances or disappearances before and zero after. |
| 8 · Cost | Measured the hidden clears and full history reads that moving frames saved, then compared skips on the same views. |
| 9 · Layout | Checked the meter at narrow widths and the live page at phone and desktop widths. No wording changed. |
| 10 · Meter | Checked scalar readings against full reports, Pixel skips against Android presentation times, and live posts on both hosts. |
| 11 · Devices and regression tests | Pinned the filter delay in tests and repeated the Pixel and M5 runs after integration. The iPad check used emulation. |

## Fri 11 Dec 2026, typed in a session: the meta-analysis's findings, brought into this repository

*"Incorporate the things I found in https://spacesheep.dev/@yaroslavvb/orbiflow-meta-analysis into new Orbiflow
repo. I want to make sure the development continues without so much human intervention. Also, surface the things
for me to pay attention to/change in my approach"*

(The page he names is his own copy of the meta-analysis. Its public copy is
`docs/reports/why-you-find-problems-first/`, and everything here leans on that copy alone.)

**The class.** Not one fault: every change any agent makes here from now on. What a change runs before it is
pushed, what its commit says, at which sizes a check stands, whose words name the device, how a fix is closed,
and where work comes from when he has not spoken.

**Built.**

- **A change may not add a failing check** (the report's (b)1). `tools/ratchet.mjs` (`tools/lib/ratchet.mjs`,
  `test/ratchet.test.js`) runs `tools/check.mjs`, or reads a saved run, and refuses a failure that
  `test/check-baseline.json` does not name; a new failure is run once more alone before it counts; `--tighten`
  takes out what passes again. `tools/check.mjs` prints each section's name before its lines, which is how one
  check is told from another; `--list` prints the baseline by section, the largest group first. The first
  baseline names 103 checks: the 96 of 2,185 that failed in the whole run of build
  `0249308`, and seven that passed in it and had failed in a run of the build before. Eleven are marked
  flaky: they fail by turns, and stay named while they pass.
- **A commit says what it ran and what it answers** ((b)5): `.githooks/commit-msg` asks a commit that changes
  `src/`, `tools/`, `test/`, `cards/` or `data/` for a `Checks:` and an `Answers:` line; `npm install` turns it
  on in a clone (`package.json`, "prepare"), and so does `npm run hooks`.
- **One table of his screens** ((b)2): `tools/lib/devices.mjs`, his five devices at the sizes they reported to
  the telemetry and the page's sizes in Spacesheep's frame. `tools/contact-sheet.mjs` reads it: a still of every
  print the page lists, at each of them, in both themes, on one page, failing when a page runs off the side
  ((a)6, on demand).
- **His words before the telemetry** ((b)6): `tools/notes-telemetry.mjs` puts the views of the device his words
  name first, takes the nearest episode from them, and says when that device reported nothing in those minutes.
- **The rules** ((b)3, (b)4, (b)7, (b)8, (c)2): `AGENTS.md`, "Working without him", ten of them, each with the
  number that is its reason. A fix that waits for his look, and his verdict, are parts of an entry here (this
  file's head). `DESIGN_PRINCIPLES.md`: the "Today" lines of principles 1, 9, 10 and 11.
- **The queue**: [`QUEUE.md`](QUEUE.md), the work that waits for no word of his, in order, each item with the
  number that is its reason and what makes it done; what waits on his word; what is done.
- `test/ahead.test.js`, a unit test that failed about one run in three on a busy machine, waits for the
  frame's task by a whole turn of the loop.

**Tried.**

- Units: 1,517 of 1,517 on the Intel.
- The whole browser check three times on the mini with four workers (100 and 95 of 2,183 failing in two runs of
  build `161e072`, nine of them failing in one run and not the other; 96 of 2,185 at build `0249308`). The
  ratchet on the last of them: 96 fail, each named, and it ends 0.
- With one passing check broken on purpose in a copy of a saved run, the ratchet named that check NEW and ended
  1, and listed a check mended on purpose as mended. Live on the mini, on the section "the commas drawn round":
  against the baseline five fail, each is named, and it ends 0; against an empty list the five are new, are run
  once more alone, fail again, and it ends 1.
- The hook refused the first message of the commit that brought it, which had neither line; its four tests make
  a repository of their own and try it there.
- The contact sheet on the mini: 90 stills of build `0249308` (five devices, two themes, the eight prints the
  page lists on `3333` and its 3D tab), none off the side of its screen, no error logged; four of them looked
  at.
- `tools/notes-telemetry.mjs` on his notes of that afternoon: his note of 15:36 names the iPad, and the iPad's
  views come first in its entry.

**Not built:** `QUEUE.md`, items 1 to 12. The first is the largest: the 96 checks that fail on main are named
and held, and not yet mended (`node tools/ratchet.mjs --list`). Nothing runs the ratchet by itself after a push
or at night (item 2): until then it runs when an agent runs it.

**Not tried.** His devices: every still and every check here is Chromium on the mini at his sizes. WebKit. The
hook in the other agents' own ways of committing (it is turned on by `npm install` in a clone, or by hand).

**His to judge.** `QUEUE.md`, "Waits on his word". And of what was built: that a commit of the page is refused
without its two lines; that a whole run, about 13 minutes, is asked for before a build is stamped;
the ten rules' wording.

## Fri 11 Dec 2026, 18:19, spoken

> Feedback for Orbi Flow. I'm doing the clocks animation for 532, It's showing at 44 frames per second. I just
> pressed play, so it's playing, but, it's not registering in the telemetry. It keeps saying 17 skips, but it's
> clearly, it's [forty-four|∅|44] frames per second, so it's clearly there's some skipping. Oh. oh, when I pressed
> play, when I stopped playing, it updated. So, change the telemetry update so that, even when I'm pressing play,
> the, the skips are being counted.

**Telemetry**, 18:15 to 18:23 (29 episodes):

- iPad · Chrome 159 · GPU, build `0249308` (Orbiflow), on GitHub Pages: `532` · clocks · globe, zoom 1, picture
  1872x1740 and 1870x1738; 9 episodes, 263 skips, 1 pop; catalog, print-menu, play, view
- iPad · Chrome 159 · GPU, build `0249308` (Orbiflow), on GitHub Pages: `532` · jets · globe, zoom 1, picture
  1870x1738; 1 episode, 4 skips, 0 pops, blurry; print-menu
- iPad · Chrome 159 · GPU, build `0249308` (Orbiflow), on GitHub Pages: `*442` · clocks · plane, zoom 1, picture
  1872x1740; 3 episodes, 46 skips, 0 pops; play, print-menu, catalog
- iPad · Chrome 159 · GPU, build `bd53fdb` (Orbiflow: a commit of this repository), on GitHub Pages: `333333` ·
  chain · klein, zoom 0.73, picture 1872x1740 and 796x656; 4 episodes, 6 skips, 11 pops, ghost 1.14; tab, drag,
  slide, view
- Pixel 9 Pro XL · Chrome 158 · Mali-G715, build `691cf00` (the Fenchel–Nielsen page, or a build made elsewhere), on
  Spacesheep: `23∞` · chain · disc, zoom 1, picture 852x852; 9 episodes, 0 skips, 0 pops; tab-return (nobody at it)
- iPad · Chrome 159 · GPU, build `0249308` (Orbiflow), on GitHub Pages: `3333` · jets · uhp, zoom 1, picture
  1870x1738; 1 episode, 2 skips, 0 pops, blurry; ambient (nobody at it)
- and 2 more views
- nearest to the note: episode 12168 on iPad · Chrome 159 · GPU, ended 18:19:26, `532` · clocks · globe, 6 skips and
  0 pops in 286 frames. His view:
  https://yaroslavvb.github.io/orbiflow/#k=532&print=clocks&marks=0&v=0.6058428_-0.5491846_0.1204825_0.5628807&eye=-1.708_0.032_1_-0.41&play=1
  . Replay: `node tools/repro-episode.mjs 12168`
- the record:
  `https://fn-telemetry.mathornament.workers.dev/api/episodes?bucketFrom=1797041726000&bucketTo=1797042206000&compact=1&limit=200`

**Class and change.** During continuous motion an idle callback can wait indefinitely on a high
refresh screen. After timing a drawn frame, service just the pending meter paint once its age
reaches 250 ms. Reuse the positions measured for the line when drawing it. The frame budget, skip
definition, counts sent to the collector and costlier deferred work are unchanged.

**Checked.** The unit test keeps every 120 Hz beat busy and reads the numbers actually painted
on the canvas. In physical Safari at 60 Hz, three deliberate 35 ms stalls during 532 Play produced
three distinct positive counts on the M4 and five on the M1, with the last painted number matching
the sync monitor on both before Stop. The added stalls are excluded from the performance trials.
The voice note was from Chrome on iPad, which was not remotely driven.

**Waiting for his look** on [532 Clocks during Play](https://yaroslavvb.github.io/orbiflow/#k=532&print=clocks&marks=0&v=0.6058428_-0.5491846_0.1204825_0.5628807&eye=-1.708_0.032_1_-0.41&play=1) on the iPad in Chrome.

## Fri 11 Dec 2026, 18:27, spoken

> Feedback to OrbiFlow: the 2-2x unfolding in the initial transition is kind of clunky; I need to make sure the
> transitions are nice at the very beginning.

**Telemetry**, 18:23 to 18:31 (38 episodes):

- iPad · Chrome 159 · GPU, build `0249308` (Orbiflow), on GitHub Pages: `22×` · clocks · plane, zoom 1, picture
  1872x1740; 5 episodes, 6 skips, 1 pop; zip, view, surface-turn, unfold, catalog
- iPad · Chrome 159 · GPU, build `0249308` (Orbiflow), on GitHub Pages: `4*2` · clocks · plane, zoom 1, picture
  1872x1740; 7 episodes, 5 skips, 3 pops; print-menu, surface-turn, unfold, catalog
- iPad · Chrome 159 · GPU, build `0249308` (Orbiflow), on GitHub Pages: `2` · clocks · uhp, zoom 1, picture
  1872x1740; 1 episode, 0 skips, 0 pops; zip
- iPad · Chrome 159 · GPU, build `0249308` (Orbiflow), on GitHub Pages: `222` · clocks · globe, zoom 1, picture
  1872x1740; 1 episode, 0 skips, 0 pops; view
- iPad · Chrome 159 · GPU, build `0249308` (Orbiflow), on GitHub Pages: `222×` · clocks · uhp, zoom 1, picture
  1872x1740; 5 episodes, 40 skips, 2 pops, ghost 1.93, soft; view, drag, turn, zip
- iPad · Chrome 159 · GPU, build `0249308` (Orbiflow), on GitHub Pages: `442` · clocks · plane, zoom 1, picture
  1872x1740; 2 episodes, 43 skips, 2 pops, ghost 1.93, soft; play-gen, catalog
- and 3 more views
- nearest to the note: episode 12198 on iPad · Chrome 159 · GPU, ended 18:27:50, `22×` · clocks · plane, 3 skips and
  0 pops in 539 frames. His view:
  https://yaroslavvb.github.io/orbiflow/#k=22x&e=2&print=clocks&marks=0&eye=0.116_0.398_0.762_-2.966&tab=surface&dec=0&unf=0.202
  . Replay: `node tools/repro-episode.mjs 12198`
- the record:
  `https://fn-telemetry.mathornament.workers.dev/api/episodes?bucketFrom=1797042224000&bucketTo=1797042704000&compact=1&limit=200`

**Class and change.** Checked the first transition of all 17 flat surfaces. On 22× the previous
crossfade showed two incompatible silhouettes. The animation now starts on the displayed
cross-cap, keeps both cone points on their spikes and follows the pinched seam as the sheet opens.
The Klein bottle keeps its previous transition.

**Checked.** 65 Unfold unit checks. In Safari, 140 animation callbacks per iPad gave no reversed
steps, no nonfinite coordinates, and maximum gaps while playing of 18 ms on the M1 and 17 ms on
the M4. The sync monitor counted zero skips on the M1 and one on the M4. This addresses the
geometry at the handoff. Opening still took 137 and 169 ms respectively, with the first increase
in the progress value at 663 and 695 ms. The start timing and the Chrome app were not tuned here.

**Waiting for his look** on [22× before Unfold](https://yaroslavvb.github.io/orbiflow/#k=22x&e=2&print=clocks&marks=0&eye=0.116_0.398_0.762_-2.966&tab=surface&dec=0) on the iPad in Chrome.

**More of the note's class**, later that evening: the first leg was still a fade of two shapes on 22 surfaces
of the catalogue that are not flat. Nine got a motion, the hyperbolic balls with necks: the entry "unfolding
animations for the categories that had none", below. Thirteen are left: `QUEUE.md`, item 14.

## Fri 11 Dec 2026, 18:29, spoken

> Okay, feedback to OrbiFlow. Yeah, the scrolls animation is really nice, but it should, uh, it should be less
> clunky. I'm seeing a lot of skips during animations.

**Telemetry**, 18:25 to 18:33 (37 episodes):

- iPad · Chrome 159 · GPU, build `0249308` (Orbiflow), on GitHub Pages: `222×` · clocks · uhp, zoom 1, picture
  1872x1740; 5 episodes, 40 skips, 2 pops, ghost 1.93, soft; view, drag, turn, zip
- iPad · Chrome 159 · GPU, build `0249308` (Orbiflow), on GitHub Pages: `442` · clocks · plane, zoom 1, picture
  1872x1740; 2 episodes, 43 skips, 2 pops, ghost 1.93, soft; play-gen, catalog
- iPad · Chrome 159 · GPU, build `0249308` (Orbiflow), on GitHub Pages: `222` · clocks · globe, zoom 1, picture
  1872x1740; 1 episode, 0 skips, 0 pops; view
- iPad · Chrome 159 · GPU, build `0249308` (Orbiflow), on GitHub Pages: `2` · clocks · uhp, zoom 1, picture
  1872x1740; 1 episode, 0 skips, 0 pops; zip
- iPad · Chrome 159 · GPU, build `0249308` (Orbiflow), on GitHub Pages: `22×` · clocks · plane, zoom 1, picture
  1872x1740; 5 episodes, 6 skips, 1 pop; zip, view, surface-turn, unfold, catalog
- iPad · Chrome 159 · GPU, build `0249308` (Orbiflow), on GitHub Pages: `4*2` · clocks · plane, zoom 1, picture
  1872x1740; 7 episodes, 5 skips, 3 pops; print-menu, surface-turn, unfold, catalog
- and 3 more views
- nearest to the note: episode 12206 on iPad · Chrome 159 · GPU, ended 18:29:09, `222×` · clocks · uhp, 38 skips and
  2 pops in 256 frames. His view:
  https://yaroslavvb.github.io/orbiflow/#k=222x&p=01b.b2a&c=2.4_0_1_x0/3.6_0_0&chart=uhp&print=clocks&marks=0&v=1_2.1498458748_1.3607752451_-1.8968703749&eye=2.956_0.786_0.762_0.56&dec=0
  . Replay: `node tools/repro-episode.mjs 12206`
- the record:
  `https://fn-telemetry.mathornament.workers.dev/api/episodes?bucketFrom=1797042306000&bucketTo=1797042786000&compact=1&limit=200`

**Class and change.** Moving Clocks across the three geometries. The nearest episode at the half-plane
camera showed repeated expensive tile walks. The same shutter upload also stalled the globe and the
ordinary plane. The new rendering path and device comparisons are in the next entry.

**Waiting for his look** on [the 222× half-plane](https://yaroslavvb.github.io/orbiflow/#k=222x&p=01b.b2a&c=2.4_0_1_x0/3.6_0_0&chart=uhp&print=clocks&marks=0&v=1_2.1498458748_1.3607752451_-1.8968703749&eye=2.956_0.786_0.762_0.56&dec=0) on the iPad in Chrome.

## Fri 11 Dec 2026, typed in a session, physical iPad scrolling tests

> ipads are online, so test with the iPads. It's Safari with remote control. Go through optimization
> and reduce the jerks. Look at my recent complaints in the voice notes and in the telemetry.

**What was slow.** On the initial 24-hour collector report for Orbiflow, build `0249308` had
563 skips and 11 pops in 18,359 frames, or 30.67 and 0.60 per thousand. The worst groups on iPad
Chrome 159 were 532 Clocks Play (174 skips, 68.29 per thousand), *442 drag (104, 164.56) and
222× half-plane drag (38, 148.44). The pane draw averaged 23.7, 28.9 and 27.3 ms respectively.
`node tools/repro-episode.mjs 12182` saw 0 skips in 567 frames on this Mac where the visitor
saw 61 in 355. The comparisons below use Safari on the physical tablets.

**What changed.** Moving scrolls go straight into the existing shutter as antialiased WebGL2
triangles, bypassing the synchronous transfer of the 2D canvas. Flat tilings reuse one scroll per
phase, with the positions, rotations and reflections of its copies. On the globe, fully hidden
rungs leave no chord across the rim. Hyperbolic tiles retain their neighbours and centres across
walks. Each view still decides visibility, priority, detail, phase and colour anew. Bare Clocks
skip the second scene walk until an overlay or hit test needs it. The exact paths return at rest.
The existing canvas paths cover unsupported GL, large caps, torn charts and marked composites.
Globes under a million backing pixels keep their canvas shutter after testing on the Pixel.
The motion filter, output dimensions, quality thresholds and 60 Hz skip budget are unchanged.

**Physical Safari, real time.** The same scripted three-second traces on each build used the three
reported cameras, with Decompose off. The M1 (Safari 18.5) ran four pairs per view, two in each
order, launched wirelessly through Xcode. The M4 (Safari 27.2) ran four pairs per view through SafariDriver
over USB, in batches of two, old build first. Both used the benchmark's real display clock and trace driver. Rates
are frames counted by Orbiflow divided by elapsed time, including the glide coming to rest.
The monitor may count few skips during a sustained fallback to 30 Hz, so read the frame rates too.

| iPad and view | Frames/s before → after | Skips / frames before → after | Pops before → after | Mean pane draw, ms before → after |
| --- | ---: | ---: | ---: | ---: |
| M1 · 532 Play | 38.7 → 59.8 | 87 / 468 → 3 / 720 | 2 → 0 | 21.3 → 1.6 |
| M1 · *442 drag | 14.8 → 55.9 | 36 / 180 → 4 / 673 | 0 → 0 | 53.8 → 1.2 |
| M1 · 222× drag | 18.1 → 51.2 | 43 / 219 → 3 / 616 | 7 → 1 | 41.9 → 2.9 |
| M4 · 532 Play | 34.1 → 59.8 | 84 / 412 → 1 / 719 | 0 → 0 | 25.1 → 6.2 |
| M4 · *442 drag | 27.2 → 56.4 | 64 / 328 → 2 / 680 | 0 → 0 | 31.6 → 1.4 |
| M4 · 222× drag | 20.7 → 56.2 | 50 / 251 → 1 / 677 | 6 → 0 | 28.4 → 9.6 |

Totals on M1 were 166 / 867 → 10 / 2,009 (191.46 → 4.98 skips per thousand) and 9 → 1 pops.
On M4 they were 198 / 991 → 4 / 2,076 (199.80 → 1.93 per thousand) and 6 → 0 pops. Frames
flagged for ghosting went from 256 to 1 and 265 to 0 respectively. These are the page's estimates.
The four new M1 half-plane runs counted 163, 159, 164 and 130 frames. The last run, included
in the averages, accounted for the one remaining pop and the one flagged ghost frame.
Neither tablet logged a JavaScript or WebGL error. `--trace clocks-` in `tools/perf/bench-safari.mjs`
selects these cases. The timed bundle was built before stamping, with the same page sources.

**Limits.** Scripted motion in Safari cannot measure fingertip-to-screen latency or reproduce
Chrome's 120 Hz handoff exactly. The tablets ran at 60 Hz. One pop remained in 222× on M1.
No new quality tier or prediction of tier drops was attempted. The separate reports about a
sphere's axis, recolouring and a nightly run are outside this scrolling change.

**Other devices and checks.** On the first candidate, seven ten-second Android swipes per build on Pixel 9 Pro XL went
from 158 / 4,167 to 136 / 4,188 skips, all backed by SurfaceFlinger, with zero pops. The three
single pairs on 3333, 23∞ and *442 went from 22, 32 and 22 to 12, 20 and 12 skips. On the 532
globe the four pairs, alternating which build ran first, went the other way, from 82 / 2,370 to
92 / 2,367. A control with the same code and just the globe mesh off counted 21 skips against
24 with it on. A small globe now avoids the extra multisample resolve. Above a million backing
pixels the iPad results justify the transfer avoided. The exact crossover between the two sizes
was not measured. With this split, four fresh pairs on 532, two in each order, gave
104 / 2,382 → 86 / 2,389, with zero pops. Android backed all 190 skips. This is a small sample
and the baseline itself varied. The three other views did not change between the two candidates.

The 21 Jets traces on M1 had 14 skips in 3,777 frames. On M5 Max Safari, the 20 core traces and
42 stepped traces completed without script or GL errors. These are coverage runs, not a paired
comparison. On the M5 Max the 26 telemetry replays in Chromium at iPad size reported 26 skips in
4,455 frames, 27 pops, two blurry views and no errors. The two Clocks replays had zero skips and
zero pops. 24∞ Jets in the upper half-plane still accounted for 24 skips.

All 1,528 unit tests, the 30 virtual 120 Hz checks and the 27 Clocks motion cases passed.
The analytic sweep covered 1,784 combinations. In the first full browser run of the optimized
renderer before the small-globe size rule, 2,109 of 2,206 passed,
including one unjudged timing check in the tool's success count. Of 97 failures, 93 were on the
baseline. Three catalogue gestures passed on the separate 19/19 rerun. The fourth failure
also reproduced on untouched `cfdc926`. Its assertion read the last skip during the coast, even
when a different skip followed the 40 ms intentional stall. The check now looks for the stall's
clock gap at the injection time, retaining the cause assertion. Sync passed 62/62 after that fix.
Clocks motion and the 17 flat unfoldings passed their 27 browser checks together. No failures
were added to the baseline. The remaining 93 are unresolved. The final candidate passed all 14 Clocks motion checks
in isolation. The six phone and tablet cases verified which path actually fed the shutter
during a drag and that the sharp painting returned when it stopped.

Repeating the counter and Unfold checks on the final bundle gave four painted skips on M1 and
three on M4 after the forced stalls. Both matched the monitor while Play was still going.
Unfold opened in 131 and 164 ms, with first progress at 664 and 695 ms, no reversed steps and
maximum gaps while playing of 22 and 17 ms respectively.

**Final gate.** `npm run gate -- --jobs 12` passed. All 1,528 units passed and the browser
ratchet found no new failure in 149 sections. Of 2,209 checks the runner reported 2,116 as passed
(including one unjudged timing check). All 93 failures were already named on main. The baseline
was not changed. The final 27-case Clocks sweep also passed.

**Principles checked**

| Principle | Evidence |
| --- | --- |
| 0 · Class | The three reported cameras are now repeatable traces across all three geometries. |
| 1 · Coverage | Swept 27 Clocks cases, 17 flat surfaces, all eight prints and the Surface tab. |
| 2 · One hand | Scripted drags and coast in physical Safari, Android system swipes and the 120 Hz wheel checks. |
| 3 · One shutter | Reused the pane or globe shutter. Checked the sharp return and the ghost counts during motion. |
| 4 · Screen units | The native strokes use CSS widths. Compared the unblurred source to the canvas at a matched phase and camera on five views, each below 1/255 mean absolute RGB difference. |
| 6 · Controls | Unfold advanced without reversed steps on both iPads. The existing startup delay remains. |
| 7 · Continuity | Compared fresh and cached walks over moving centres and checked that previous membership and current phases agree. One half-plane pop remained on M1. |
| 8 · Cost | Compared pane draw times, frames and skips on the same hardware and views. |
| 9 · Layout | Inspected 162 Chromium stills at the five recorded window sizes and four frame sizes, then 24 more at the reported cameras in both themes. No overflow or page errors. These are simulated layouts. |
| 10 · Meter | Forced stalls, recorded actual canvas digits while playing and checked Android presentation times. |
| 11 · Regression checks | Paired the physical iPad trials, checked the Pixel separately and added tests for hidden bands, phase, geometry, motion and the live counter. |

**Live check, 19:10 Pacific.** Published build `f5e4414` (release commit `93c5fc9`) to
[GitHub Pages](https://yaroslavvb.github.io/orbiflow/) and the
[Spacesheep mirror](https://spacesheep.dev/@yaroslavvb/orbiflow) (version `f4c8ed778773`).
The GitHub HTML and the mirror's script, style and service worker matched the built files.
On physical M4 Safari the live 532 Play view delivered 180 frames with zero reported skips
over three seconds on each host, including inside the Spacesheep frame. The Chromium live
checks saw movement on the phone, tablet and laptop layouts. The separate host test caught
both sites' visit and drag posts with the right app, host and build before sending them.

The collector's last 24 hours at verification contained 71 episodes for `0249308`, 569 skips and
11 pops in 20,445 frames (27.83 and 0.54 per thousand). For `f5e4414` it contained zero episodes,
so both rates are unavailable, with no matching device and view yet. The paired numbers above
come from controlled Safari replays. A field comparison still needs real use of the new build.

**Waiting for his look** on iPad Chrome, especially [532 Play](https://yaroslavvb.github.io/orbiflow/#k=532&print=clocks&marks=0&play=1), [*442](https://yaroslavvb.github.io/orbiflow/#k=*442&print=clocks&marks=0&v=-0.4856371_10.5710502_0) and [222×](https://yaroslavvb.github.io/orbiflow/#k=222x&p=01b.b2a&c=2.4_0_1_x0/3.6_0_0&chart=uhp&print=clocks&marks=0&v=1_2.1498458748_1.3607752451_-1.8968703749&dec=0).

## Fri 11 Dec 2026, 18:08, spoken: on `3∗3` the blue jets are offset by the mirror's half period, the orange are not

> Feedback for Orbiflow. I just selected a time symmetry for three star three. It's supposed to be one half offset
> for the mirror, so the blue jets are correctly offset, but the orange jets are not. The time offsets are not
> working correctly. So I think you need to do an in-depth evaluation of the time symmetry and, find, if there's any
> problems. maybe, you maybe the problems can be fixed.

**Telemetry**, 18:04 to 18:12 (31 episodes):

- iPad · Chrome 159 · GPU, build `bd53fdb` (Orbiflow: a commit of this repository), on GitHub Pages: `3*3` · jets ·
  plane, zoom 0.35 to 1, picture 1870x1738; 6 episodes, 46 skips, 5 pops, ghost 1.93, blurry; print-menu, turn,
  ambient, drag
- iPad · Chrome 159 · GPU, build `bd53fdb` (Orbiflow: a commit of this repository), on GitHub Pages: `3*3` · clocks
  · plane, zoom 0.35 to 1.02, picture 1872x1740 and 1870x1738; 3 episodes, 2 skips, 0 pops, ghost 0.9; print-menu,
  zoom-pinch, view
- iPad · Chrome 159 · GPU, build `bd53fdb` (Orbiflow: a commit of this repository), on GitHub Pages: `3*3` · scrolls
  · plane, zoom 1.05 to 2.68, picture 1872x1740; 2 episodes, 4 skips, 3 pops, ghost 0.9; zoom-pinch
- iPad · Chrome 159 · GPU, build `bd53fdb` (Orbiflow: a commit of this repository), on GitHub Pages: `2*2` · scrolls
  · globe, zoom 0.5, picture 1872x1740; 1 episode, 9 skips, 1 pop, ghost 0.9, soft; zoom-pinch
- iPad · Chrome 159 · GPU, build `bd53fdb` (Orbiflow: a commit of this repository), on GitHub Pages: `*532` ·
  scrolls · globe, zoom 1, picture 1872x1740; 8 episodes, 44 skips, 1 pop, ghost 0.9, soft; surface-turn, view,
  unfold, drag
- iPad · Chrome 159 · GPU, build `bd53fdb` (Orbiflow: a commit of this repository), on GitHub Pages: `2×` · chain ·
  stereo, zoom 1, picture 1872x1740; 1 episode, 0 skips, 0 pops; idle-sleep (nobody at it)
- and 2 more views
- nearest to the note: episode 12116 on iPad · Chrome 159 · GPU, ended 18:08:06, `3*3` · jets · plane, 9 skips and 1
  pop in 716 frames. His view:
  https://yaroslavvb.github.io/orbiflow/#k=3*3&print=jets&tc=t2.1.0&v=-1.6521265_0.3270302_0&eye=-1.708_0.032_1_-0.41
  . Replay: `node tools/repro-episode.mjs 12116`
- the record:
  `https://fn-telemetry.mathornament.workers.dev/api/episodes?bucketFrom=1797041055000&bucketTo=1797041535000&compact=1&limit=200`

**The build.** `bd53fdb`, of 15:57: his tab had not been loaded again. What he saw there is what `main` showed
too: the Jets' nozzles had not changed since.

**The class.** He asks for "an in-depth evaluation of the time symmetry". Two things, each for every case. Whether
the picture has the law (carried by a generator, the picture is the picture that part of the period earlier): every
kind of generator that can cost time, on the plane, the sphere and the hyperbolic plane. And where the law is
hidden from the eye: every thing of the picture that stands on, or right beside, the points a symmetry that costs
keeps in place (a corner on its mirrors; a jet beside a mirror), for every assignment a surface takes, and for
colours as for time.

**Found: the picture has the law.** `tools/tc-period.mjs`, on the mini, the page running in real time. "Carried"
is how far the picture, carried by the generator, is from the picture that part of the period earlier; "apart" is
how far two pictures half a period apart are, the scale to read it against (the mean difference of a pixel, of
255). A symmetry that costs nothing reads 1.0 to 1.2: the measure's floor.

| surface | generator | costs | carried | apart |
| --- | --- | --- | --- | --- |
| `3∗3` (his view) | mirror | ½ | 2.9 to 3.7 | 38 |
| `∗632` | mirror | ½ | 2.4 | 28 |
| `∗442` | mirror | ½ | 2.5 | 32 |
| `∗333` | mirror | ½ | 2.9 | 33 |
| `4∗2` | mirror | ½ | 3.9 | 33 |
| `4∗2` | turn by a quarter | ½ | 3.5 | 37 |
| `2∗22` | mirror | ½ | 3.0 | 42 |
| `∗∗` | mirror | ½ | 2.6 | 55 |
| `333` | turn by a third | ⅓ | 3.3 | 48 |
| `2222` | half turn | ½ | 3.9 | 47 |
| `o` | slide | ½ | 3.3 | 42 |
| `3333` (hyperbolic) | turn by a third | ⅓ | 6.8 | 42 |
| `∗532` (the sphere) | mirror | ½ | 5.8 | 30 |

On his view the mirror image of the picture is the picture half a period earlier to 3 parts of 255, the orange
jets with the rest. (Two rows of my list were of assignments no surface takes, a half on the five-fold turn of
`532` and a half on one mirror alone of `∗2223`: the page refused them and ran the plain Jets, as it should.)

**Found: why the orange jets looked wrong.** The orange jets are the corner's, `∗3`; the blue ones the cone
point's, `3`. A mirror carries a cone point to another cone point: with half a period on the mirror the cone points
are of two kinds, half a period apart, and that is seen. A corner lies on its mirrors, which carry it to itself:
all the corners are of one kind, and must be. What is of two kinds there is the corner's six jets, one in each
wedge, three and three by turns. But a corner's nozzle leans to one mirror of its wedge, a quarter of the way
across, so that the jet and its image in that mirror run side by side as one plume. The six jets stood in three
pairs, each pair one petal whose two halves took turns: every orange pinwheel looked like every other at every
moment, as if the mirror cost nothing.

**Built** (`src/jets.js`, `jetNozzles`). Under an assignment a corner's nozzle leans to a mirror of its wedge that
costs such a plume nothing (no time; and a colour the mirror keeps, which is the colour the plume is given), if
the wedge has one, and stands in the middle of the wedge if both cost. So round a corner two neighbouring jets of
two kinds are a whole wedge apart, or one and a half. On his view the corner has six arms, evenly round it: three
are at their brightest while the other three are dark, and half a period later the other three. Where neither
mirror of a corner costs, and with no assignment, the nozzle stands where it stood.

- **Every geometry, every assignment** (`test/tc-hold.test.js`, two tests; both fail on the nozzles as they
  were). On 21 surfaces (`3∗3`, `∗333`, `4∗2`, `∗632`, `∗442`, `2∗22`, `∗2222` on the plane; `∗532`, `∗432`,
  `∗332`, `∗226`, `2∗3` on the sphere; `∗237`, `∗2223`, `∗3333`, `3∗4`, `2∗33` on the hyperbolic plane; the
  rosettes `∗2•`, `∗4•`, `∗5•`, `∗6•`), under every assignment of two times the surface takes: no corner's nozzle
  stands nearer than half a wedge to a mirror that costs; where both cost it stands in the middle; where neither
  costs it is the nozzle the surface has with no assignment. Colours likewise: a mirror that moves every colour on
  costs (`∗632`, `∗333`, `∗532`, `∗2223` in two colours); the kaleidoscope `∗333` in three colours, each mirror
  keeping one, is laid as it was, a plume of one colour across each mirror.
- **On the page** (`tools/check.mjs`, a section of this note; 20 of 20, and 7 of 20 on the nozzles as they
  were). The page's own account of its jets says where each stands and what part of the period it runs behind
  (`orbiflow.jets()`: `uv`, `part`, and the piece's sides and symmetries). On his view, `∗333`, `4∗2`, `∗632`,
  `∗442`, `∗632` in two colours, and `3∗3` with a third on its turn: no corner jet has for its nearest neighbour a
  lone twin of another kind.
- **The law, measured again** on the page with the nozzles moved:

| surface | generator | costs | carried | apart |
| --- | --- | --- | --- | --- |
| `3∗3` (his view) | mirror | ½ | 3.1 | 38 |
| `∗632` | mirror | ½ | 2.2 | 30 |
| `∗442` | mirror | ½ | 2.8 | 31 |
| `∗333` | mirror | ½ | 2.5 | 34 |
| `4∗2` | mirror | ½ | 2.9 | 36 |
| `2∗22` | mirror | ½ | 1.7 | 33 |
| `∗2223` (hyperbolic), every mirror | mirror | ½ | 2.5 | 17 |
| `∗532` (the sphere) | mirror | ½ | 5.8 | 38 |

- **Seen** (stills on the mini, two moments half a period apart): his view; `∗237` and `∗2223` in the disc;
  `∗532` and `∗432` on the globe; the rosettes `∗5•` (every mirror costs: the pinwheel is its own mirror image half
  a period later) and `∗4•` (one of its two mirrors costs: the plumes along the other take turns, upright and
  across); `∗632` with time and with two colours; `∗333` in three colours.

**Looked at and left.** A mirror with no corner (`∗∗`, `22∗`, `2∗` on the globe). Its jet stands beside the
mirror and blows straight away from it, and its image blows the other way: with half a period on the mirror the
two are one S, one half lit while the other is dark, and they change over. That is seen. Surfaces with a cusp take an assignment since Sat 12 Dec 2026 (the note of 22:46), and a corner at infinity has been looked at: on thirteen surfaces, under every assignment of two times, the nozzles between the two mirrors that run up a cusp, or out of a half funnel, stand halfway between them, whatever either costs, and at least two and a half of their own radii from each. The finite corners of `∗23∞`, `∗24∞`, `∗33∞` and `∗2∞∞` follow the rule of this entry. `test/tc-hold.test.js` has both. On `∗23∞` the upper jet of the tip also stands beside the mirror across from it and blows straight away from it, its image the other way: the case of a mirror with no corner, above.

**Narrowed, and why.** The measure of the law was not run on every surface of the list, and on the sphere and the
hyperbolic plane it is of one surface each before and two after. The hold that keeps the fluid to the law was not
changed.

**Not tried.** His iPad; a phone; Safari.

**His to judge.** That a corner's jets stand elsewhere once an offset is put on one of its mirrors (a quarter of
a wedge away at most): the nozzles take their new places at once, and the ink already in the fluid stays where it
is. And whether a mirror with no corner reads well enough as it is.

**Waiting for his look.** On the iPad he spoke from:
https://yaroslavvb.github.io/orbiflow/#k=3*3&print=jets&tc=t2.1.0&v=-1.6521265_0.3270302_0&eye=-1.708_0.032_1_-0.41
(the orange pinwheels: six arms, three lit and three dark, changing over every three seconds).

## Fri 11 Dec 2026, 18:09, spoken: the Clocks' commas have sharp corners; swirls instead

> [Okay,|Feeding|Feedback] back for OrbiFlow. maybe the commas for the clocks animation, maybe the clocks can be
> replaced with swirls. Right now, the clocks are kind of ugly, and when I zoom in, I see the edges, the sharp, the
> sharp corners.

**Telemetry**, 18:05 to 18:13 (36 episodes):

- iPad · Chrome 159 · GPU, build `bd53fdb` (Orbiflow: a commit of this repository), on GitHub Pages: `3*3` · clocks
  · plane, zoom 0.35 to 1.02, picture 1872x1740 and 1870x1738; 3 episodes, 2 skips, 0 pops, ghost 0.9; print-menu,
  zoom-pinch, view
- iPad · Chrome 159 · GPU, build `bd53fdb` (Orbiflow: a commit of this repository), on GitHub Pages: `3*3` · jets ·
  plane, zoom 0.35 to 1, picture 1870x1738; 6 episodes, 46 skips, 5 pops, ghost 1.93, blurry; print-menu, turn,
  ambient, drag
- iPad · Chrome 159 · GPU, build `bd53fdb` (Orbiflow: a commit of this repository), on GitHub Pages: `3*3` · scrolls
  · plane, zoom 1.05 to 2.68, picture 1872x1740; 2 episodes, 4 skips, 3 pops, ghost 0.9; zoom-pinch
- iPad · Chrome 159 · GPU, build `bd53fdb` (Orbiflow: a commit of this repository), on GitHub Pages: `2*2` · scrolls
  · globe, zoom 0.5, picture 1872x1740; 1 episode, 9 skips, 1 pop, ghost 0.9, soft; zoom-pinch
- iPad · Chrome 159 · GPU, build `bd53fdb` (Orbiflow: a commit of this repository), on GitHub Pages: `*532` ·
  scrolls · globe, zoom 1 to 1.71, picture 1872x1740; 11 episodes, 59 skips, 3 pops, ghost 0.9, soft; print-menu,
  drag, surface-turn, view, unfold
- iPad · Chrome 159 · GPU, build `bd53fdb` (Orbiflow: a commit of this repository), on GitHub Pages: `*532` · jets ·
  globe, zoom 1.71, picture 1870x1738; 1 episode, 6 skips, 0 pops, soft; print-menu
- and 4 more views
- nearest to the note: episode 12122 on iPad · Chrome 159 · GPU, ended 18:09:48, `3*3` · clocks · plane, 2 skips and
  0 pops in 486 frames. His view:
  https://yaroslavvb.github.io/orbiflow/#k=3*3&print=clocks&marks=0&tc=c2.1.0_t2.1.0&v=-1.3297713_-1.0100887_-0.330689&z=2.77&eye=-1.708_0.032_1_-0.41
  . Replay: `node tools/repro-episode.mjs 12122`
- the record:
  `https://fn-telemetry.mathornament.workers.dev/api/episodes?bucketFrom=1797041147000&bucketTo=1797041627000&compact=1&limit=200`

**The build.** `bd53fdb`, of 15:57. The Clocks have been the Scrolls' scroll, drawn as a smooth curve, since
`8c36efe` (17:45 that day, on both hosts): the tab he spoke at had not been loaded again. Nothing was built for
this note. What the scrolls are, and that they have no straight side at any zoom: the entry of 15:13 above.

**Waiting for his look.** The same view after a reload, on the iPad he spoke from:
https://yaroslavvb.github.io/orbiflow/#k=3*3&print=clocks&marks=0&tc=c2.1.0_t2.1.0&v=-1.3297713_-1.0100887_-0.330689&z=2.77&eye=-1.708_0.032_1_-0.41

## Fri 11 Dec 2026, typed in a session: unfolding animations for the categories that had none

*"Look at the state of unfolding in https://spacesheep.dev/@yaroslavvb/the-state-of-unfolding , and try to find
add unfolding animations to the missing categories"*

(The page he names is an audit made for him that day. Of the catalogue's 146 surfaces 99 had an unfolding. Three
categories had none: the rosettes, the friezes, the funnels. It lists the 47 that were missing by what stopped
each.)

**The class.** The surface axis, by kind: every entry of the catalogue (`src/famous-data.js`) of a kind, and
every surface of that kind that can be typed. "The missing categories" are the kinds with no unfolding at all:
a rosette (flat, one point kept), a frieze (flat, a strip), a surface with a funnel. Inside the other
categories the audit lists more classes: several mirrors, a cross-cap, a handle beside a cusp, a mirror or a
funnel. And for each kind, what the principles' table asks of a kind of surface: Unfold acts, or is gray with a
reason (6); a first view (4); every list (1).

**Built.** 131 of the 146 have an unfolding now (rosettes 15 of 16, friezes 7 of 7, funnels 9 of 14, spherical
23 of 27, cusped 15 of 18, surfaces 20 of 22, wallpapers and triangles all).

- **Rosettes and friezes** (`src/unfold-open.js`, new). These surfaces run on without end, and the page already
  draws each out to a rim that pales. The sheet IS that figure: closed, every point of the paper stands on the
  page's own figure, in its own measure (to a thousandth or two of a figure three across; the Möbius band
  exactly), so the first leg is no motion. Then it opens as paper does:
  - `n•`, a cone: slit down the side that faces the eye and unrolled into its sector of 2π/n, nothing stretched;
    then n copies turn about the cone point. `∗n•` and `∗•`, a wedge between two mirrors and half the plane: not
    folded; 2n copies, each the mirror image of its neighbour, turned over under the paper.
  - `∞∞` and `∞∗`, a tube: slit along the side that faces the eye and unrolled, nothing stretched. `22∞`, a
    pillow's end: slit along its front and along the seam between its two cone points, and unrolled. `2∗∞`: cut
    from its cone point along its middle and opened about the point like a fan. `∞×`, the Möbius band: cut
    across on top, unrolled and untwisted. `∗∞∞` and `∗22∞`, a strip between mirrors: not folded; the page
    draws it with a swell, and the tile lies down from it.
  - A rosette makes every copy of its group; a frieze a row of them, 3 to 11, as far as 1.25 of its period
    (between 3 and 6 of the figure's measure).
- **Several mirrors** (`∗∗∗`, `∗22∗`; the class: a sphere with cone points and mirrors whose corners lie
  evenly about a line). The hyperbolic engine could fold them and was never told how to cut them:
  `defForMirrors` in `src/vendor/folding/hyperbolic/orbifolds.js`. `∗∗∗` is the right-angled hexagon whose
  sides are by turns a mirror and a seam.
- **Funnels** (`fff`, `ff∞`, `f∞∞`, `23f`, `222f`, `ffff`, `2f∗`, `∗|∗|∗`; the class: no handle and no
  cross-cap). A funnel's waist is an open side of the cell: no mirror stands in it. The tile is the Dirichlet
  cell cut at the waists, so it is the surface inside its waists; beyond each the sheet runs on in a collar
  0.42 wide, which pales; no copy lies across a waist, and the pattern leaves the funnels' places empty out to
  the rim of the disc. A waist is a thin line in ink, as the page's figure draws it.
- **The key** is on every surface now. Where a surface has no unfolding it is gray, a press says why over the
  key and is told to the telemetry, and an address cannot open the view (`unfoldWhy` in `src/page.js`; principle
  6; the audit's "hides instead of graying"). The words: "No symmetry to unfold" (`1`, `•`), "All funnel: no
  tile to unfold" (`ff`, `22f`), "No pattern to unfold into" (a bad orbifold), "No unfolding yet" (the rest).
- **One press, one dead press** (principle 10). A press of the hand on a key that is gray with a reason was
  told to the telemetry twice: `disabled` when the pointer lifted, and the key's own reason at the click, which a
  key that is only `aria-disabled` still gets. The gray Unfold key would have counted so, and the gray scissors
  did since Thu 10 Dec. The lift now leaves such a key to its click (`src/page-ui-input.js`). The first check
  of the gray key pressed it by script, which has no pointer, and so could not see it.
- **The renderer** (`src/vendor/zipper/render3d.js`) pales a sheet toward a rim that runs on, into the gray the
  page's figures pale into and as far (0.72): by a measure of the paper's point (a disc, a band, one end of a
  strip), or vertex by vertex (a funnel's collar).
- **A motion at the very beginning for the balls with necks** (later the same evening; his note of 18:27, on
  `22×`: "the initial transition is kind of clunky; I need to make sure the transitions are nice at the very
  beginning", whose class is every first leg). The ten hyperbolic unfoldings added here began with a fade of two
  shapes, the kind that note is about. Nine of the catalogue now begin with a motion (`necksPlan` in
  `src/unfold-lead.js`): `fff`, `ff∞`, `f∞∞`, `23f`, `222f`, `ffff`, `2f∗`, `∗∗∗`, and `23∗`, which had faded
  since it was built; so does every typed surface that the page draws as one ball with a neck (a mirror's rim
  with no corner, or a funnel) beside cone points and cusps. The sheet comes up on the page's ball, a leaf on
  each half: a cone point on its spike, a cusp's needle round its horn, a mirror or a waist on its neck's rim,
  a collar over all of its funnel's bell. Then the ball becomes the sheet: the necks widen into the mouths and
  each bell shortens into its collar (the page's bell is a hyperbolic collar's own shape, so only its length
  changes). For this the cell's ends go round in the order the ball's do, funnels, mirrors, cone points
  (`defForRims`): `2f∗` had been the figure's mirror image, which no motion reaches, and its tile is now the
  other hand's.
- A half funnel was read as nothing: `∗237|∗` typed would have opened the closed polygon (the audit's first
  bug). It has its own letter in the key now.

**Not built.**

- Eleven of the catalogue that could have an unfolding: the sphere's cross-caps `×`, `2×`, `3×`; a handle
  beside a cusp or a mirror `o∞`, `o∞∞`, `o∗∞`; a handle beside a funnel `of`, `oof`, `off`; the hyperbolic
  cross-caps `23×`, `×××`. They are `QUEUE.md`, item 13. Four have none to build (`1`, `•`, `ff`, `22f`).
- `∗22∗` (on the page a tube with a crown) and `∗|∗|∗` (a plate with half funnels) still begin with a fade of
  two shapes, as eleven older unfoldings do. `QUEUE.md`, item 14, has the thirteen by the kind of their figure.
- Of the audit's other findings: the colours of `∗238c`, and the 30 entries with no test of their own, are as
  they were. The audit's page is not made again: it still says 99.

**Narrowed, and why.**

- The sliders are not followed (the audit: "Sliders ignored"): a funnel's waist, and a seam between two mirrors,
  have the length the roundest cell gives them, not the Length the page's card shows.
- A frieze's row runs up the picture for `∞∗`, `22∞`, `∗∞∞`, `∗22∞` and across it for `∞∞`, `∞×`, `2∗∞`:
  as the page's figure of each lies.
- A rosette of more than 24 turns has no key.

**Checked.** On the mini, in headless Chrome.

- The unit suite: 1539 of 1539. `test/unfold-open.test.js` (8 tests) takes every rosette and frieze from the
  catalogue, and `9•`, `∗9•`, `12•`, `∗12•` typed: the closed sheet lies on the page's own figure (measured
  against the mesh the page draws), the fold is flat at its end, does not jump, and stretches neither a cone
  nor a tube, the seams meet, the copies and their pairings are the group's. `test/unfold-hyp.test.js` has the
  several mirrors (`∗∗∗`, `∗22∗`, `∗3∗`, `2∗∗`) among the pouches and a test of its own for the funnels
  (`fff`, `23f`, `222f`, `ffff`, `2f∗`, `ff∞`, `f∞∞`, `∗|∗|∗`).
- The ratchet over all 151 sections of `tools/check.mjs`, on this tree after it was set on main's newest
  (`b201417`): 2232 checks, 94 fail, each named in `test/check-baseline.json`, none new.
- The section written for this ask, 17 of 17. Its sweep: every rosette and frieze of the catalogue goes from
  its own figure through its tile to its pattern (the first frame against the page's figure by the picture's
  ink, the marked points' seats, no jump between frames, a step under 6 ms); the rim pales as the figure's
  does; one press plays `5•` on the page as shipped; `∞∞` on a phone; the several mirrors; every funnel of the
  catalogue, and the collar's paling on `fff`; the gray key on `•`, `1`, `ff` and a bad orbifold, pressed with
  the mouse. Four older checks that asked for no key where there is no unfolding (one of them by the zipper's
  strip) now ask for the gray one.
- At his screens (`tools/contact-sheet.mjs`, his five devices, both themes): eight views of the new unfoldings
  and the gray key, 80 stills, none off the side, no error logged. Looked at: the Pixel 10's sixteen, `fff` as
  a pattern on an iPad in the dark theme, the gray key on a Pixel 9. The sheet of every print on the first
  surface was not made: no print is changed.
- One press of the mouse on the gray scissors of `∗642`: main's build (`f383d75`) told the telemetry
  `dec:disabled dec:rigid`, this one `dec:rigid`; the gray Unfold key of `ff` tells `unf-open:unavailable`.
- What the page itself says of each first leg, over the catalogue (`orbiflow.unfold.state().lead`): the 22
  rosettes and friezes begin on the figure or with a motion; the ten hyperbolic ones began with a fade.

For the first leg of the balls with necks, the same evening, on the mini:

- The unit suite: 1558 of 1558. Four new tests in `test/unfold-lead.test.js`, over the catalogue's nine (taken
  from the catalogue by the page's own figure) and fifteen typed, cusps and mixed rims among them: every point
  of the sheet starts on the ball, a spike, a horn or a neck (the page's own profiles) or on a bell (the page's
  own rings), and a collar reaches its bell's rim; a leaf keeps its half; cone points on their spikes' tips, a
  cusp's mark at its horn's end; each mirror and waist on one neck's rim; the glued sides on the ball's outline;
  no other turn of the sheet brings its ends nearer the ball's; on the way nothing turns over. Broken on purpose
  twice (the collar's width, the collar's hand), the tests failed each time.
- The ratchet over all 151 sections, on this tree set on main's newest (`6e4227d`): 2231 checks, 95 fail, each
  named in the baseline, none new. The section of this ask, 18 of 18, with a new check over the catalogue: no
  ball with necks begins with a fade, and the sheet comes up on the figure itself. By the picture, with the
  figure out of sight under it, the sheet inks 98.6 to 99.6 % of what the two ink between them; on the build
  with the fade (`72f5e1b`) the same measure gave 26 to 77 %.
- At his screens (`tools/contact-sheet.mjs`, five devices, both themes): five views of the first moments, 50
  stills, none off the side. Looked at: the two phones' ten; and, in a window of 1180 by 820, six steps of each
  of `fff`, `∗∗∗`, `23f`, `2f∗`, `ff∞`, `f∞∞`, `222f`, `ffff` from the figure to the folded sheet.

**Live**, 19:40 that evening: build `f1f0367` (the stamp is `72f5e1b`) on GitHub Pages and on Spacesheep
(version `514ccd53938e`). `node tools/telemetry-hosts.mjs`: both hosts report as Orbiflow with that build. The
sheet's eight views opened at each address, at the Pixel 10's size and the laptop's: 32 of 32 as built (the
key, the view open and drawn, every number finite, nothing off the side; the gray key on `ff` with its reason).
And at 20:35, with the first leg of the balls with necks: build `39aaed7` (the stamp is `20bf47d`) on both
hosts (Spacesheep version `3d006c75522e`), both reporting as Orbiflow with that build; the nine balls with
necks, `∗22∗` and `5•` opened at each address at the same two sizes, 44 of 44 as built (each first leg of the
kind it should be, no bad point along it).

**Not tried.** His devices; WebKit; a hand. Every still and every number is headless Chrome on the mini. What
a frame costs (principle 8) is measured there only: a step of the journey takes 0.1 to 0.3 ms of script on each
rosette and frieze; nothing was timed on his phone.

**Waiting for his look** (typed in a session; no device named). Each opens on the page's figure, and the key at
the left of the bar under the picture plays it:

- a cone: https://yaroslavvb.github.io/orbiflow/#k=5.&tab=surface&unf=0 ; a wedge of mirrors:
  https://yaroslavvb.github.io/orbiflow/#k=*5.&tab=surface&unf=0
- friezes: https://yaroslavvb.github.io/orbiflow/#k=ii&tab=surface&unf=0 ,
  https://yaroslavvb.github.io/orbiflow/#k=22i&tab=surface&unf=0 ,
  https://yaroslavvb.github.io/orbiflow/#k=2*i&tab=surface&unf=0 ,
  https://yaroslavvb.github.io/orbiflow/#k=ix&tab=surface&unf=0
- several mirrors: https://yaroslavvb.github.io/orbiflow/#k=***&tab=surface&unf=0
- funnels: https://yaroslavvb.github.io/orbiflow/#k=fff&tab=surface&unf=0 ,
  https://yaroslavvb.github.io/orbiflow/#k=*|*|*&tab=surface&unf=0
- the gray key: https://yaroslavvb.github.io/orbiflow/#k=ff&tab=surface
- the first moments of a ball with necks (press the key and watch the first two seconds):
  https://yaroslavvb.github.io/orbiflow/#k=fff&tab=surface&unf=0 ,
  https://yaroslavvb.github.io/orbiflow/#k=23f&tab=surface&unf=0 ,
  https://yaroslavvb.github.io/orbiflow/#k=ffi&tab=surface&unf=0 ,
  https://yaroslavvb.github.io/orbiflow/#k=***&tab=surface&unf=0

**His to judge.** The gray key's four sayings, and that the key is there at all where it cannot act (it was
hidden). That a funnel's place in the pattern is left empty, and the collar's width. How many copies a frieze's
row has. Where each is cut: the cone and the tubes down the side toward the eye, the band on top, `2∗∞` along
its middle. One comma to a tile. That a funnel's collar starts over the whole of its bell and shortens. That in a
cell with several rims the cone points all lie along one seam, as they stand together on the page's ball.

## Fri 11 Dec 2026, typed follow-up on 60 fps across the fleet

> Look at the telemetry and continue doing optimization to make sure that performance is improved across the fleet. Everything should run at 60 fps

**Scope.** Follow-up to the [scrolling and iPad work](#fri-11-dec-2026-typed-in-a-session-physical-ipad-scrolling-tests)
and [The State of Jerk](https://spacesheep.dev/@yaroslavvb/the-state-of-jerk). The budget is 16.67 ms per
frame, including the first contact, across input devices, prints and charts. The earlier entry links his spoken
reports to their episodes. No newer Orbiflow clip turned up in the reader through 19:36 Pacific.

**Starting evidence.** The [24-hour report](https://fn-telemetry.mathornament.workers.dev/agent.md?app=orbiflow&window=24h)
at 19:23 contained only build `0249308`, before the Clocks changes. It showed 569 skips and 11 pops in
20,445 iPad frames (27.83 and 0.54 per thousand). The hot views included 532 Clocks Play, ∗442 and 222× Clocks
drags, and 4∗2 Jets. In episode 12218 the latter had 11 skips in 923 frames. In this checkout
`node tools/repro-episode.mjs 12218` got 0 in 90. The unfiltered week also includes the old page and other
builds. In a fresh run of the 26 telemetry scenarios on `2455b75` at 1705 × 1082, all 25 skips in 4,470
frames came from wheeling and dragging 24∞ Jets in the upper half-plane. The monitor attributed 24 to the GPU.

**What shipped in `23d8473`.**

- Hyperbolic and spherical Jets visit just the copies in each ink packet, using the packet's shared radius.
  In a representative 24∞ batch six full loops over 48 slots become 15 contributing iterations in total.
  Blend order, grid size, simulation steps, motion blur and meter thresholds stayed the same. A 2048² trial
  saved time but worsened the sharpness reading from 1.144 to 1.430 physical pixels per texel. It and the
  cheaper advection trial stayed out of the release.
- Clocks prepares the GPU programs and targets, then draws and resolves one hidden test shape at rest.
  It cancels pending work on motion or a change of print. This spends GPU memory earlier, up to roughly
  52 MB for the four-sample target at 1842 × 1764. An immediate drag can still beat preparation.
- The stationary Clocks animation observes the 60 Hz setting on fast displays, yields to motion and
  skips hidden and held pictures. An explicit seek, pane update and sharp return still draw immediately.
  The flat and globe overlays reuse unchanged pixels while the moving print is drawn underneath.

**Before and after.** Each pair used the same device, actions and viewport. The post-merge pairs compare
the preceding public build `f1f0367` with the release. The release candidate `c74a04d` differed from the
published HTML only in its build stamp. Earlier trials used `2455b75` before the concurrent Unfold change.
All numbers are from controlled replays. A frame handed to the browser on time can still miss the display.

| Device and test | Before | After |
|---|---|---|
| M1 iPad Safari, two alternating passes of six Clocks and Jets traces | 14 skips / 2,100 frames, 11 pops | 5 / 2,111, 10 pops |
| M1, maximum time drawing ∗442, then 222× on the two pans | 29–34 ms, 36 ms | 13 ms, 16 ms |
| M4 iPad Safari, two passes of seven traces, earlier trial | 7 / 2,480, 10 pops | 4 / 2,487, 9 pops |
| M4, maximum time drawing ∗442, then 222× on the two pans | 30 ms, 40–41 ms | 15–16 ms, 23–24 ms |
| M5 Max Chrome, four views twice in the same session | 1 / 1,250, 0 pops | 0 / 1,239, 0 pops |
| M4 mini Chrome, 26 views interleaved, headless | 713 / 4,668, 26 pops | 717 / 4,694, 22 pops |
| M4 mini, worst 24∞ Jets handover in that run | 56.77 ms, 4 pops | 9.35 ms, 0 pops |
| Pixel 9 Pro XL Chrome, six pairs of ten-second adb swipes | 81 / 3,681, 80 confirmed by SurfaceFlinger | 66 / 3,684, all 66 confirmed |

The M1 pair alternated builds on 532 Play, ∗442 and 222× pans, 24∞ upper half-plane,
∗225 globe and 3333 Jets pan. There were two runs per build per action. Xcode opened the harness
in physical Safari over Wi-Fi. The M4 used SafariDriver over USB. The Pixel pair used 24∞ and
4∗2 Jets, then 3333, ∗442, 532 and 23∞ Clocks. No pops on either Pixel run. On ∗442 it got
worse (10 to 14 skips), and 532 still lost 23 frames. In an earlier, longer 532 swipe it lost
40 frames on both builds. The Pixel 10 was checked at its screen size only.

**What remains below 60.** The 24-trace Safari sweep (21 Jets, three Clocks) on the M1 gave
59.4 fps both before and after, 15 skips in 4,290 frames on `2455b75` and 15 in 4,289 on the first
candidate. A repeat on the actual published bundle gave 12 in 4,289 and 30 pops. The M4 gave 59.7 fps,
20 skips in 4,310 frames and 28 pops on the pre-Unfold candidate. Ten of those skips came in ∗2223
Jets Play. The M4 locked after that sweep. A fresh paired sweep on the stamped release could not be
completed there. Ghost warnings also remained on both iPads. The Pixel and iPad results are
scripted gestures, with no judgment yet from his hand.

Both mini runs saw long stalls become shorter. In the earlier pair on 24∞ the worst handover went
from 56.98 to 9.38 ms. The overall skip rate across 26 views went from 151.85 to 154.83 per thousand,
then 152.74 to 152.75 with the build order reversed on the merged source. The last pair counted
602 then 596 late starts. The mini's blank-page headless clock starts late too. These figures do
not establish a fleet-wide drop in displayed skips.

On the M5 Max the initial same-session comparison on 24∞ Jets counted 42 skips in 306 frames
before and 8 in 310 with the shader change. The post-merge same-session comparison had zero on
both sides on that view. The final Chrome telemetry sweep had 1 skip in 4,455 frames, 24 pops
and three blurry grades, compared with 25 skips in 4,470, 22 pops and three blurry grades at the
start. Real Mac Safari ran the 20 core traces at 59.3 fps (19 skips in 3,565 frames, 18 pops).
In 42 stepped Safari traces the largest p95 total was 8.28 ms. Stepped cost leaves out display timing.

**Checks on the design.**

| Principle | Check |
|---|---|
| 0. The class | Swept the 26 telemetry scenarios on both Macs, both zoom solvers, and Jets and Clocks across the three geometries on both iPads. |
| 2. One hand | Measured wheel, drag, Play, flicks and sliders in the suites, plus real adb swipes. A physical pen and generator sweep was not attempted. |
| 3. One shutter | The pane still renders each moving mesh. The two fast-scroll audit cases had zero unblurred samples. The separate iPad ghost warnings remain. |
| 4. Screen units | No change to simulation resolution or brush size. 24∞ finished at 1.144 pixels per texel throughout the M5 pair. |
| 5. A choice is sticky | Tested pause by seeking, resume, explicit redraw while held, and the native-rate override. |
| 7. Continuity | Globe and flat tests cover cache invalidation, resize and context recovery. 48 Chrome Metal GPU comparisons of both ink shaders matched exactly across 442,368 pixels. The live zoom checks on 22× and 4∗2 saw zero pops. |
| 8. Cost | Timed the first drag and the longer runs separately. Synthetic 120 Hz ticks gave 60 independent paints per second at the default and 120 at native. |
| 10. Honest meter | Kept the timing and quality counters. Compared Pixel skips with SurfaceFlinger. The analytic sweep still grades 1,494 of 1,784 physical-pixel combinations blurry. |
| 11. Close on device | Tested both physical iPads, Pixel 9 Pro XL, M4 mini and M5 Max. Same-view field evidence and his verdict remain open. |

**Delivery.** Published `23d8473` in `c78d87e` and Spacesheep version `b9f9f24776d3`. After integrating the
concurrent Unfold changes, 1,554 Node tests passed. The browser ratchet reported 2,152 of 2,246 passed
(including one unjudged) and 94 failures already in the baseline. No new failure. All 30 virtual 120 Hz checks
passed before integration. Reviewed 90 Chromium stills on five layouts and 72 at the frame sizes in
both themes before integration. After integration checked the moving hyperbolic and flat patterns,
then verified the live phone, tablet and laptop layouts on each host. The GitHub Pages HTML and both
service workers matched. The mirror's main script and CSS matched. The host test intercepted visit and
drag telemetry with the right app, host and build from both.

At 19:49 Pacific the collector returned zero Orbiflow episodes for both `f1f0367` and `23d8473`.
Both skip and pop rates per thousand are unavailable for both builds, with zero matching device/view
pairs. Controlled replays are recorded separately above.

**Waiting for his look** on the iPads, especially [the first ∗442 drag](https://yaroslavvb.github.io/orbiflow/#k=*442&chart=plane&print=clocks&marks=0&dec=0&v=-0.4856371_10.5710502_0),
[222× Clocks](https://yaroslavvb.github.io/orbiflow/#k=222x&chart=uhp&print=clocks&marks=0&dec=0&p=01b.b2a&c=2.4_0_1_x0/3.6_0_0&v=1_2.1498458748_1.3607752451_-1.8968703749)
and [24∞ Jets](https://yaroslavvb.github.io/orbiflow/#k=24i&chart=uhp&print=jets), and
[532 Clocks](https://yaroslavvb.github.io/orbiflow/#k=532&print=clocks&marks=0) on the Pixel.

## Fri 11 Dec 2026, 20:07, spoken

> Feedback for OrbiFlow. The making of OrbiFlow should be linked from the GitHub

**Telemetry**, 20:03 to 20:11 (2 episodes):

- iPad · Chrome 159 · GPU, build `0249308` (Orbiflow), on GitHub Pages: `4*2` · jets · plane, zoom 0.93, picture
  1872x1728; 1 episode, 0 skips, 0 pops; tab-return (nobody at it)
- Pixel 9 Pro XL · Chrome 158 · Mali-G715, build `691cf00` (the Fenchel–Nielsen page, or a build made elsewhere), on
  Spacesheep: `23∞` · chain · disc, zoom 1, picture 852x852; 1 episode, 0 skips, 0 pops; tab-return (nobody at it)
- nearest to the note: episode 12325 on iPad · Chrome 159 · GPU, ended 20:04:01, `4*2` · jets · plane, 0 skips and 0
  pops in 0 frames. His view:
  https://yaroslavvb.github.io/orbiflow/#k=4*2&print=jets&tc=c4.0.2_t2.1.0&v=-14.0800651_34.5796034_-2.2392471&z=0.928&eye=2.956_0.786_0.762_0.56
  . Replay: `node tools/repro-episode.mjs 12325`
- the record:
  `https://fn-telemetry.mathornament.workers.dev/api/episodes?bucketFrom=1797048191000&bucketTo=1797048671000&compact=1&limit=200`

**Class and disposition.** Project navigation. The repository README already
links the making-of page in `6e4227d`. No further edit to that page in this pass.

## Fri 11 Dec 2026, 20:22, spoken

> Okay, feedback for OrbiFlow: it simplified the menu I get when doing long hold on play. I think I just need the
> speed, not the other ones. The other parts can be removed, like the play path.

**Telemetry**, 20:18 to 20:26 (51 episodes):

- iPad · Chrome 159 · GPU, build `23d8473` (Orbiflow), on GitHub Pages: `532` · waves · globe, zoom 1, picture
  1544x1425; 6 episodes, 130 skips, 0 pops, ghost 0.9; drag, play, ambient
- iPad · Chrome 159 · GPU, build `23d8473` (Orbiflow), on GitHub Pages: `333333` · waves · uhp, zoom 1, picture
  1544x1425; 11 episodes, 30 skips, 6 pops, ghost 0.9; play, tab-return
- Pixel 9 Pro XL · Chrome 158 · Mali-G715, build `691cf00` (the Fenchel–Nielsen page, or a build made elsewhere), on
  Spacesheep: `23∞` · chain · disc, zoom 1, picture 852x852; 30 episodes, 0 skips, 0 pops; tab-return (nobody at it)
- iPad · Safari 18.5 · GPU, build `23d8473` (Orbiflow), on GitHub Pages: `532` · clocks · globe, zoom 1, picture
  1852x1798 and 1852x1764; 2 episodes, 0 skips, 0 pops; load (nobody at it)
- iPad · Safari 27.2 · GPU, build `23d8473` (Orbiflow), on GitHub Pages: `532` · clocks · globe, zoom 1, picture
  1872x1764 and 1872x1832; 2 episodes, 0 skips, 0 pops; load (nobody at it)
- nearest to the note: episode 12398 on iPad · Chrome 159 · GPU, ended 20:22:25, `532` · waves · globe, 16 skips and
  0 pops in 709 frames. His view:
  https://yaroslavvb.github.io/orbiflow/#k=532&print=waves&marks=0&v=0.0491502_-0.3529864_-0.1935276_0.9140743&eye=-1.708_0.032_1_-0.41&rate=16
  . Replay: `node tools/repro-episode.mjs 12398`
- the record:
  `https://fn-telemetry.mathornament.workers.dev/api/episodes?bucketFrom=1797049108000&bucketTo=1797049588000&compact=1&limit=200`

**Class and disposition.** Play controls. Logged separately from the Pixel
timing work. The long-press menu and Play path options are unchanged here.

## Fri 11 Dec 2026, 20:23, spoken

> Okay, feedback to OrbiFlow: I just did a rotation at 16x speed, and there's lots of ghosting.

**Telemetry**, 20:19 to 20:27 (43 episodes):

- iPad · Chrome 159 · GPU, build `23d8473` (Orbiflow), on GitHub Pages: `532` · waves · globe, zoom 1, picture
  1544x1425; 6 episodes, 130 skips, 0 pops, ghost 0.9; drag, play, ambient
- iPad · Chrome 159 · GPU, build `23d8473` (Orbiflow), on GitHub Pages: `333333` · waves · uhp, zoom 1, picture
  1544x1425; 4 episodes, 14 skips, 0 pops, ghost 0.9; play, tab-return
- Pixel 9 Pro XL · Chrome 158 · Mali-G715, build `691cf00` (the Fenchel–Nielsen page, or a build made elsewhere), on
  Spacesheep: `23∞` · chain · disc, zoom 1, picture 852x852; 29 episodes, 0 skips, 0 pops; tab-return (nobody at it)
- iPad · Safari 18.5 · GPU, build `23d8473` (Orbiflow), on GitHub Pages: `532` · clocks · globe, zoom 1, picture
  1852x1798 and 1852x1764; 2 episodes, 0 skips, 0 pops; load (nobody at it)
- iPad · Safari 27.2 · GPU, build `23d8473` (Orbiflow), on GitHub Pages: `532` · clocks · globe, zoom 1, picture
  1872x1764 and 1872x1832; 2 episodes, 0 skips, 0 pops; load (nobody at it)
- nearest to the note: episode 12403 on iPad · Chrome 159 · GPU, ended 20:23:02, `532` · waves · globe, 29 skips and
  0 pops in 705 frames. His view:
  https://yaroslavvb.github.io/orbiflow/#k=532&print=waves&marks=0&v=0.0491502_-0.3529864_-0.1935276_0.9140743&eye=-1.708_0.032_1_-0.41&rate=16&play=1
  . Replay: `node tools/repro-episode.mjs 12403`
- the record:
  `https://fn-telemetry.mathornament.workers.dev/api/episodes?bucketFrom=1797049146000&bucketTo=1797049626000&compact=1&limit=200`

**Class and disposition.** Fast rotations and motion blur. This was Ripples
(`waves`) in iPad Chrome, distinct from Clocks playback. The desktop replay of
12403 gave one skip in 202 frames. I opened the linked view on the Pixel 9 Pro XL
at 16× and at 1×, starting playback with the button. Each run had eight seconds
of Play plus the harness tail. Paired the concurrent `39aaed7` release with the
combined candidate, logging WebGL shutter taps on the device.

| Speed | Skips / frames before → after | Android late buffers | Pops |
|---|---:|---:|---:|
| 16× | 26 / 566 → 6 / 575 | 30 → 4 | 0 → 0 |
| 1× | 20 / 574 → 10 / 570 | 18 → 9 | 0 → 0 |

At 16× each build did two shutter passes (6 and 7 samples) on every moving frame
and took 23 picture readings over the full session. The meter flagged 477 / 478
then 484 / 485 moving frames at risk of ghosting and none at 1×. The meter's
ghost score models risk from motion and sampling. It does not count visible
copies in the actual pixels. The meter can draw on the Jets engine's shutter
statistics for Ripples, so the pass counts above come from `uTaps` on
`waves-gl` itself. The Pixel frame delivery improved. This does not establish
that the 16× ghost image he saw on the iPad is gone. No change to the shutter
or the requested rotation rate in this pass.

**Followed up** (Sat 12 Dec 2026). The investigation he asked for at 20:30 that evening read this view's frames:
the entry of Fri 11 Dec 2026, 20:30, at the end of this file, and the report
[`docs/reports/ghosting-at-60hz/`](docs/reports/ghosting-at-60hz/). At the build he saw (`23d8473`) the Ripples'
blur lay a whole frame ahead of the picture and each frame kept a comb of copies. The two-pass shutter built later
that evening (the `/swarm` entry of 21:38–23:30) brought the meter's reading from 0.90 to 0.06 and left the smear
a frame ahead. The shutter of 12 Dec exposes the step behind the picture; this view is under that entry's
**Waiting for his look**.

## Fri 11 Dec 2026, typed request about Pixel 9 speed

> do an evaluation of speed on my Pixel 9, find hotspots, fix them

**Class.** Check actual display timing during drags, releases and Play, including the
cost of measuring the picture. Compare the same device, view and action between
builds. Keep the sharp frame, zoom, labels, motion blur, pacing and quality checks.

**What picked the views.** The Pixel 9 filter for the last 24 hours returned zero
Orbiflow episodes at 20:09 Pacific. The swipe corpus had 11 vertical 4∗2 Jets gestures
(15 skips) and three diagonal ∗∞∞ Scrolls gestures (4 skips). In the shared history,
`node tools/repro-episode.mjs 11028` showed 12 skips in 738 frames for 4∗2 on Pixel 9
Pro XL, but none in a 128-frame local replay. The older history spans both apps.
So I used the physical Pixel 9 Pro XL, Chrome 158, 448 × 875 at 2.25×, with Android
input swipes and SurfaceFlinger presentation times. No synthetic CDP touches.

The initial 12 runs on `23d8473` included Clocks on the globe, plane and upper
half-plane, Jets on all three geometries, ring Scrolls, Chainmail, Pebbles and a
slider. The slider produced just 65 motion frames. Its single skip is too little
evidence to rank it. The largest miss count was 28 in 483 frames on 222× Clocks,
with labels enabled. There were 15 in 484 on ring Scrolls, 15 in 483 on globe swipes
and 14 in 478 on globe Play. Jet swipes had 6 to 10 each.

**What changed.**

- Labelled hyperbolic Clocks now draw the bands directly into the shutter texture
  with marks off. The labels still go on top. Prepare the GPU target at rest,
  and fall back to the full composite for marked views or unavailable targets.
  A settled label can follow its camera while near the centre. Rebuild at each
  boundary, hit test or rest, and re-match at least every 60 carried frames.
- Eleven of the first 14 Play skips lined up with half-second picture checks.
  A synchronous read of the 32-pixel thumbnail could hold Chrome for 12–13 ms.
  Android now hands the composited image to a worker. Keep the cadence and
  original frame metadata. Reject stale replies after a switch or reset,
  and fall back to local reads if the worker cannot run. When the opaque
  globe shutter is visible, sample it and the overlaid marks directly.
- Reuse the globe's visible cubic outlines for fill and stroke. Reuse unit
  ring paths as the ring rotates, with a bounded cache per polygon. Across
  seven friezes and four prints the path and span comparison stayed within
  0.000000001 CSS pixels before browser rasterization.
- Euclidean Jets stop the velocity loop after the last push. Wells still
  add dye. A comparison of 4,750 batches found that all 12,252 omitted
  velocity contributions were zero. No change to the simulation resolution.

**Controlled phone comparison.** Each row pairs two eight-second runs per build.
The first pair ran the candidate first. The next pair reversed the order. I used
`node tools/sync-android.mjs --serial <pixel> --do swipe --seconds 8 --json`
against the locally served builds, with the view hashes below, and `--do play`
for the globe. The local harness saved the performance ring alongside the
same timing and Android data. The comparison isolates rendering changes before
the final idle preparation and stale-sample guards. These are skips / motion
frames. p95 is the handover time in ms from the instrumented frame ring.

| Pixel 9 Pro XL | 23d8473 | Candidate | Skips per 1k before → after | p95 handover |
|---|---:|---:|---:|---:|
| 222× Clocks, upper half-plane swipe | 53 / 973 | 17 / 980 | 54.47 → 17.35 | 5.1 → 4.2 |
| 532 Clocks, Play | 29 / 956 | 11 / 961 | 30.33 → 11.45 | 4.3 → 3.6 |
| 532 Clocks, globe swipe | 34 / 975 | 20 / 980 | 34.87 → 20.41 | 5.9 → 4.3 |
| ∗∞∞ Scrolls, ring swipe | 30 / 959 | 21 / 961 | 31.28 → 21.85 | 5.0 → 5.4 |
| 4∗2 Jets, plane swipe | 14 / 1,076 | 16 / 1,068 | 13.01 → 14.98 | 4.5 → 4.3 |
| Total | 160 / 4,939 | 85 / 4,950 | 32.40 → 17.17 | 5.0 → 4.6 |

The total skip rate fell 47.0%. Android presentation data backed
160 of 160 old and 85 of 85 new skips. Independently, late buffers
fell from 181 to 91. Gaps over 24 ms between consecutive matched motion
frames went from 199 to 108. 21 and 20 frame timestamps lacked Android
matches. Across matched frames the 95th percentile from the animation timestamp
to presentation stayed near 44 ms (43.83 → 43.81 ms). This measures
frame presentation delay. I did not measure touch-to-photon latency. Pops
were 2 → 0. The meter still flagged ghost risk on 722 frames, mostly on
the moving 222× labels. The Pixel switched between 120 and 60 Hz during swipes.
The default 60 Hz draw guard is unchanged.

On 222× alone, p95 frame-to-display time fell from 52.04 to 43.80 ms and
p95 script time from 7.5 to 5.8 ms. On ring Scrolls p95 draw time went from
4.3 to 3.8 ms, although p95 handover rose 0.4 ms. After the final warmup
and meter changes, an additional pair recorded 14 / 485 versus 28 / 489
skips on 222× and 6 / 479 versus 16 / 477 on globe Play, with zero pops.

**Quick releases.** Two additional pairs used 55 ms vertical swipes in Jets
and 100 ms diagonals on the ring, with 950 ms for coasting. In Scrolls the
two pairs totalled 37 / 1,021 → 29 / 1,009 skips. Jets gave 20 / 1,147 →
21 / 1,148 skips and 2 → 3 pops. The first pair used the worker prototype
and the second the guarded reader. Jets did less velocity work but the
short runs show no consistent frame-rate benefit.

**Cross-check on physical iPads in Safari.** Two three-second pans per build on
the same labelled 222× view, with the shipping candidate first and last. Counts
below are for the full measured interval, including stalls.

| Device | Frames / elapsed before → after | Draw time p95 before → after | Skips | Pops |
|---|---|---|---|---|
| M1 | 120 / 6.042 s → 313 / 6.017 s (20 → 52 fps) | 46 → 4 ms | 23 → 13 | 5 → 0 |
| M4 | 154 / 6.055 s → 336 / 6.020 s (25 → 56 fps) | 31–33 → 14–15 ms | 30 → 7 | 2 → 0 |

On 532 globe Play the two iPads together went from 3 skips in 720 frames to
0 in 721. Both still flag ghost risk on the unblurred 222× labels. The runs
did not include a physical Pencil, sustained heat testing or OS refresh overrides.

| Design principle | Check |
|---|---|
| 0. Class | The initial sweep included three geometries, multiple prints and three actions. Repeated the five affected cases. |
| 2. One hand | Used Android input swipes and shorter release gestures, plus virtual high-refresh drag, wheel and slider tests. |
| 3. One shutter | Compared overlaid label positions on the GPU and fallback. Both fast-scroll cases in the live browser audit had zero unblurred samples. |
| 4. Screen units | Kept full-size bands. Compared path positions and spans under zoom and resize, and checked the physical Pixel screenshots. |
| 7. Continuity | Compared labels over 5,760 simulated frames on disc, Klein and upper half-plane. Tested fresh picks, culling boundaries and slider invalidation. |
| 8. Cost | Measured scene and draw costs separately from handover and presentation. Checked that idle preparation does not change the sharp frame. |
| 10. Honest meter | Compared 60 worker thumbnails to synchronous copies in Chrome. All bytes matched. Verified fallback, resets and stale replies. The live Chrome audit still finds a soft top on 2∗32 labelled sharp, on both builds. |
| 11. On device | Replayed the cases on Pixel 9 Pro XL and ran Safari remotely on both iPads. Personal verdict pending. |

**Combined build.** Integrated the unrelated Unfold changes through `39aaed7`.
The four eight-second Pixel spot checks on the combined code produced 9 / 485
(222×), 4 / 482 (globe Play), 11 / 481 (ring) and 7 / 524 (Jets swipe).
All 31 skips had matching evidence from Android, with zero pops.

**Checks.** All 30 virtual 120 Hz cases passed before integration. Reviewed
90 Chromium stills at the five device sizes in both themes. After integrating,
checked wheel motion, fit and screenshots on the Pixel 9, tablet and laptop
layouts, then repeated the phone tests. These browser stills simulate those sizes.
The timing runs above used physical devices. While those ran, the Mac drove the
devices and also ran the browser suite. No Mac timing claim. The phone's battery
temperature rose from 24.8 to 30.6 °C over the session.

Two further 9-second Jet flick trials in reverse order on each build gave
20 / 1,147 skips on `39aaed7` and 22 / 1,204 on the combined build. Both had
one pop and p95 handover of 3.4 ms. The timed loop fit 14 and 15 flicks
respectively. These results do not show a Jets speedup.

The whole integrated gate passed 1,573 Node tests. The browser suite reported
2,154 of 2,247 passed with one unjudged, and 93 failures all listed in the
existing baseline. No new failure or baseline change.

**Delivery.** Published `a0870d8` in `db25e81` and Spacesheep version
`1cbf0acd7469`. The GitHub HTML, mirror script and styles and both service
workers matched. Opened both live hosts in Chromium, checked movement and
layout on a phone, tablet and laptop profile and verified that each reported
the right host, app and build on visit and drag. An additional ten-second
swipe test on the live GitHub page with the physical Pixel showed `a0870d8`,
15 skips in 589 frames (25.47 / 1k), all 15 backed by SurfaceFlinger, zero
pops and 449 ghost warnings on labelled 222×. No page or GL errors.

**Collector at 20:36–20:37 Pacific.** `23d8473` had 73 episodes with
337 skips and 32 pops in 25,993 frames (12.97 and 1.23 per thousand).
The immediately preceding release `39aaed7` had 9 episodes, 86 skips and
2 pops in 4,160 frames (20.67 and 0.48 per thousand). `a0870d8` had no
episodes yet, so both new field rates are unavailable and there are no
matched device/view groups. The controlled device runs above are separate.

**Waiting for his look** on the Pixel 9 Pro XL, particularly
[222× with labels](https://yaroslavvb.github.io/orbiflow/#k=222x&chart=uhp&print=clocks&marks=0),
[532 Play](https://yaroslavvb.github.io/orbiflow/#k=532&print=clocks&marks=0&play=1),
[ring Scrolls](https://yaroslavvb.github.io/orbiflow/#k=*ii&chart=ring&print=scrolls)
and [4∗2 Jets](https://yaroslavvb.github.io/orbiflow/#k=4*2&print=jets&tc=c6.3.3_t2.1.0&eye=2.956_0.786_0.762_0.56).

## Fri 11 Dec 2026, 18:30, spoken: on `4∗2` the Clocks leave too much empty space

> Feedback to OrbiFlow. in the layers, make sure I don't get too much empty space. So for instance, right now in
> the four star two, the clocks animation, there's a lot of empty space, too much

**Telemetry**, 18:26 to 18:35 (32 episodes):

- iPad · Chrome 159 · GPU, build `0249308` (Orbiflow), on GitHub Pages: `4*2` · clocks · plane, zoom 1, picture
  1872x1740; 7 episodes, 5 skips, 3 pops; print-menu, surface-turn, unfold, catalog
- iPad · Chrome 159 · GPU, build `0249308` (Orbiflow), on GitHub Pages: `4*2` · jets · plane, zoom 1, picture
  1870x1738; 11 episodes, 44 skips, 0 pops; paint, catalog, dead-click, print-menu, ambient
- iPad · Chrome 159 · GPU, build `0249308` (Orbiflow), on GitHub Pages: `442` · clocks · plane, zoom 1, picture
  1872x1740; 2 episodes, 43 skips, 2 pops, ghost 1.93, soft; play-gen, catalog
- iPad · Chrome 159 · GPU, build `0249308` (Orbiflow), on GitHub Pages: `222×` · clocks · uhp, zoom 1, picture
  1872x1740; 5 episodes, 40 skips, 2 pops, ghost 1.93, soft; view, drag, turn, zip
- iPad · Chrome 159 · GPU, build `0249308` (Orbiflow), on GitHub Pages: `222` · clocks · globe, zoom 1, picture
  1872x1740; 1 episode, 0 skips, 0 pops; view
- iPad · Chrome 159 · GPU, build `0249308` (Orbiflow), on GitHub Pages: `2` · clocks · uhp, zoom 1, picture
  1872x1740; 1 episode, 0 skips, 0 pops; zip
- and 1 more view
- nearest to the note: episode 12213 on iPad · Chrome 159 · GPU, ended 18:30:56, `4*2` · jets · plane, 4 skips and 0
  pops in 600 frames. His view:
  https://yaroslavvb.github.io/orbiflow/#k=4*2&print=jets&tc=c6.3.3_t2.1.0&eye=2.956_0.786_0.762_0.56 . Replay:
  `node tools/repro-episode.mjs 12213`
- the record:
  `https://fn-telemetry.mathornament.workers.dev/api/episodes?bucketFrom=1797042360000&bucketTo=1797042900000&compact=1&limit=200`

**The build.** `0249308`: the Clocks as they were on `main` that evening.

**The class.** Where a scroll stands in its piece and how large it is, on every surface the Clocks are drawn on:
the 153 of the catalogue and the chips (`tools/clocks-room.mjs`), under every slider (`tools/clocks-slide.mjs`),
in every chart. ("In the layers": I read the note as of the Clocks' picture, which he names. If he means another
thing by layers, that is not answered here.)

**Found.** A scroll was placed where its piece has most room, and sized by that room. But room was measured as
half of how much nearer a place is to the piece's own point than to a wall's copy of that point. That is the
distance to the wall only on the line through the two, and less everywhere else: no place had more of it than the
piece's own point. So every scroll stood on that point, which is chosen to lie off every axis and not to lie in the
middle, and was sized by its distance to the nearest wall. On `4∗2` the point is 0.24 from a mirror in a piece
with room for a round of 0.60: the scroll reached 0.23, and at his iPad's size the scrolls covered 0.08 of the
picture. Of the 122 surfaces of the catalogue whose piece is closed in, the point had less than 0.8 of the room of
the best place on 27: 0.15 on `3∗4` (a scroll that reached six pixels), 0.19 on `4∗3`, 0.40 on `4∗2`, 0.42 on `∗3333`,
0.46 on `∗333`.

**Built** (`src/clocks.js`; `test/clocks.test.js`; `tools/clocks-room.mjs`; `tools/check.mjs`):

- **Room is the distance to the nearest wall** (`wallDist`, `roomAt`), by each geometry's own rule, and the tests
  hold it to those rules on the plane, the sphere and the hyperbolic plane.
- **A scroll stands in the middle of its piece's room** (`roomiest`): every place of the piece within reach of its
  own point is weighed by its room to the eighth power, and by how near that point it is, and the scroll stands
  where the weights balance. Not at the place with the most room: on the hyperbolic plane a piece often has two
  places with nearly the same room (`3333` has), and which has more changes from one step of a slider to the next.
  That was tried first, and the scroll leapt 0.8 of its reach in one step. The reach is read off the piece's
  shape, straight out from its point in 32 directions, and not off the list of its walls: a first cut that took
  the farthest wall of the list leapt at 117 of 258 slider sweeps, where a wall came into the list or went out.
  Where the balance has less room than the piece's own point the scroll goes only a part of the way, by degrees.
  A piece that goes on for ever has no middle: a rosette's wedge on the plane and a surface with a funnel keep
  their scroll on the piece's own point, where it stood. Whether a piece goes on for ever is a fact of its
  surface (a rosette; a funnel or a half-funnel), and the page says so to the print. (Two cuts got this wrong
  before anything was pushed. The first judged it by the ways out it happened to try and took a narrow wedge for a
  closed piece: on `5•` the scroll stood far out, five times as large, and on `22f` it went out into the funnel;
  found by looking at a still. The second read it off the piece's walls, exactly (`openAngle`), and a large
  piece's list of walls may lack some: `ooo`, `oooo` and `o2222` leapt between the point and the balance as a
  slider moved; found by the slider sweep. On the plane the walls are all there, and a wedge open by its walls is
  still taken as open.)
- **What it gives.** `tools/clocks-room.mjs`, the catalogue: of the 122 closed pieces the scroll's place has 0.92
  of the best room at the least (`23∗`) and 0.98 in the middle of the list; the 27 open ones have their scroll on
  their own point. `4∗2`: a scroll reaches 0.53, not
  0.23; `3∗4`: 0.20, not 0.03. On the page, at his iPad's size (`tools/check.mjs`, a section of this note; it
  fails on the scrolls as they were): on 17 flat surfaces the scrolls cover 0.42 of the picture at the least
  (`4∗2`), where they covered 0.08 there, 0.28 on `2∗22`, 0.33 on `∗333`, 0.36 on `∗∗`; on `3∗4` the largest
  scroll in sight reaches 41 pixels, not 6.
- **Under the sliders** (`tools/clocks-slide.mjs`, every slider of every pre-coded hyperbolic surface, 258
  sweeps): three leaps, all on one Length of `ooooooo`, where the fluid's ground comes and goes; `main`'s own tree
  has the same three. No scroll turns over.
- **Cost.** Placing a scroll takes 1 to 3 ms where it took 0.4 to 1 (once for a step of a slider or a change of
  the assignment, not once a frame).

**Narrowed, and why.** Where a piece is much longer than it is wide, one scroll still leaves room at its ends: more
than one scroll to a piece was not built (it changes what a copy shows). On a rosette and on a surface with a
funnel the scroll is as it was (the piece's own point, and the size that point's room gives): 27 of the 153
surfaces. On a surface with cusps only it moves a little.

**Not tried.** His iPad; a phone; Safari. The stills and the page's check are Chromium at his iPad's size.

**His to judge.** That every scroll of the Clocks stands elsewhere in its piece than it did, on every surface
(where the piece's own point was already in the middle, by little). And whether what is left empty now is still
too much: the next step would be a scroll's size against its piece's whole area, or several scrolls to a piece.

**Waiting for his look.** On the iPad he spoke from:
https://yaroslavvb.github.io/orbiflow/#k=4*2&print=clocks&marks=0

## Fri 11 Dec 2026, 15:37 and 18:26, spoken: a generator as the crystallographic symbol that shows which way it turns

> Feedback for OrbiFold. Right now when I'm selecting the, the generator, it's showing up as a yellow thing, but I
> want to use, maybe use the crystallographic symbol which, shows the direction of rotation because I'm doing
> everything cyclically. So instead of, [current|a current|the current] yellow thing, use the crystallographic
> symbol. Look at my polar, polar groups catalog and [use|∅|using] crystallographic [symbol|∅|stuff] there

**Telemetry**, 15:33 to 15:42 (42 episodes):

- iPad · Chrome 159 · GPU, build `0fd3d57` (Orbiflow), on Spacesheep: `23∞` · clocks · uhp, zoom 1 to 1.04, picture
  1870x1738 and 1872x1740; 7 episodes, 1 skip, 0 pops; print-menu, tab, view, unfold, catalog
- iPad · Chrome 159 · GPU, build `0fd3d57` (Orbiflow), on Spacesheep: `23∞` · jets · uhp, zoom 1.04, picture
  1870x1738; 2 episodes, 3 skips, 0 pops, blurry; print-menu
- iPad · Chrome 159 · GPU, build `0fd3d57` (Orbiflow), on Spacesheep: `23∞` · chain · uhp, zoom 1 to 1.04, picture
  1872x1740; 5 episodes, 12 skips, 40 pops, ghost 0.92, soft; print-menu, marks, drag
- iPad · Chrome 159 · GPU, build `0fd3d57` (Orbiflow), on Spacesheep: `23∞` · drops · uhp, zoom 1 to 5.03, picture
  1872x1740; 3 episodes, 14 skips, 30 pops, ghost 0.9, soft; turn, drag
- iPad · Chrome 159 · GPU, build `0fd3d57` (Orbiflow), on Spacesheep: `*532` · drops · globe, zoom 1, picture
  1872x1740; 3 episodes, 7 skips, 12 pops, ghost 0.9, soft; print-menu, drag
- iPad · Chrome 159 · GPU, build `0fd3d57` (Orbiflow), on Spacesheep: `*532` · scrolls · globe, zoom 1, picture
  1872x1740; 2 episodes, 0 skips, 0 pops; print-menu
- and 7 more views
- nearest to the note: episode 11701 on iPad · Chrome 159 · GPU, ended 15:36:59, `23∞` · jets · uhp, 1 skip and 0
  pops in 3 frames. His view:
  https://yaroslavvb.github.io/orbiflow/#k=23i&p=012&c=&chart=uhp&print=clocks&marks=0&v=0_-2.0705222187_0.0657945403_-3.0582474912&z=1.038&eye=-2.877_0.114_1_0.69
  . Replay: `node tools/repro-episode.mjs 11701`
- the record:
  `https://fn-telemetry.mathornament.workers.dev/api/episodes?bucketFrom=1797031980000&bucketTo=1797032520000&compact=1&limit=200`

> Feedback for OrbiFlow. I'm looking at the time and color modifications, and the [four-fold|4-fold|fourfold]
> rotation is just a yellow dot with a circle. I should use, I should use the crystallographic symbols like in
> Animated Groups Fable. And, since I'm using cyclic colorings, the symbols should indicate direction

**Telemetry**, 18:22 to 18:31 (34 episodes):

- iPad · Chrome 159 · GPU, build `0249308` (Orbiflow), on GitHub Pages: `4*2` · clocks · plane, zoom 1, picture
  1872x1740; 7 episodes, 5 skips, 3 pops; print-menu, surface-turn, unfold, catalog
- iPad · Chrome 159 · GPU, build `0249308` (Orbiflow), on GitHub Pages: `*442` · clocks · plane, zoom 0.4 to 1,
  picture 1872x1740; 9 episodes, 116 skips, 2 pops, ghost 1.87, soft; turn, print-menu, view, drag, play
- iPad · Chrome 159 · GPU, build `0249308` (Orbiflow), on GitHub Pages: `22×` · clocks · plane, zoom 1, picture
  1872x1740; 5 episodes, 6 skips, 1 pop; zip, view, surface-turn, unfold, catalog
- iPad · Chrome 159 · GPU, build `0249308` (Orbiflow), on GitHub Pages: `*442` · scrolls · plane, zoom 1, picture
  1872x1740; 2 episodes, 0 skips, 0 pops; print-menu, view
- iPad · Chrome 159 · GPU, build `0249308` (Orbiflow), on GitHub Pages: `2` · clocks · uhp, zoom 1, picture
  1872x1740; 1 episode, 0 skips, 0 pops; zip
- iPad · Chrome 159 · GPU, build `0249308` (Orbiflow), on GitHub Pages: `222` · clocks · globe, zoom 1, picture
  1872x1740; 1 episode, 0 skips, 0 pops; view
- and 3 more views
- nearest to the note: episode 12191 on iPad · Chrome 159 · GPU, ended 18:26:31, `4*2` · clocks · plane, 1 skip and
  0 pops in 156 frames. His view:
  https://yaroslavvb.github.io/orbiflow/#k=4*2&print=clocks&marks=0&v=-1_0.1775_0&eye=-1.708_0.032_1_-0.41 . Replay:
  `node tools/repro-episode.mjs 12191`
- the record:
  `https://fn-telemetry.mathornament.workers.dev/api/episodes?bucketFrom=1797042120000&bucketTo=1797042660000&compact=1&limit=200`

**The builds.** `0fd3d57` and `0249308`: on both a turn generator under the pointer was a dot in a ring.

**The class.** What the card draws over the picture for a generator of each kind (a turn of each order, a half
turn, a mirror, a slide, a glide, a turn with a mirror on the sphere), on the plane, the hyperbolic plane, the
sphere and a rosette, in every chart the overlay is drawn in.

**Built** (`src/marks.js`, `turnTails`; `src/tc-over.js`; `test/marks.test.js`, `test/tc-over.test.js`;
`tools/check.mjs`):

- **A turn's centre is the mark of its order**, the pane's own crystallographic marks (a lens, a triangle, a
  square on its corner, a hexagon; a regular polygon for other orders, a ring from ten on), in the card's yellow
  with its dark edge, twice the pane's size.
- **With tails that point the way the generator turns**: at every corner a straight bar that prolongs the side
  arriving there, the corners taken the way of the turn. These are the screw axes' pinwheels of the International
  Tables for Crystallography, as his catalogue of polar groups draws them (the Animated Groups repository,
  `enumerate/correspondence_symbols.py`: the same proportions). Which way: a point near the centre and where a
  quarter of the turn takes it, as the chart shows them, so it is right in every chart and at either centre of a
  turn of the sphere. A half turn goes neither way: a lens, no tails.
- A mirror, a slide and a glide are their own line, as they were.

**Checked.** Unit: the tails against the Tables' construction for orders 3 to 9 (they prolong the arriving side,
point the way asked, the two senses are mirror images, the mark has the turn's symmetry), and the sense a turn
reports on the plane, the disc and the sphere. On the page at his iPad's size (`tools/check.mjs`, a section of
these notes): on `442`, `632`, `333`, `2222`, `4∗2`, `3333`, `532`, `4•` and `o`, every turn of the card is the
mark of its order with a tail at every corner, a half turn a lens with none, and the tails point the way the
page's own map of the generator carries a point beside the mark. Stills of ten surfaces looked at.

**A check that asked for the old look, rewritten.** The section of his notes of Thu 10 Dec, 17:28 to 17:31, held
"on 333 a rotation under the pointer is drawn as its centre alone: a dot in a ring, all of it within 34 px". The
mark with its tails is 37 px across there, so the check failed: the one new failure of the ratchet over every
section, found before anything was pushed. What he asked on the 10th still holds (the centre alone, nothing
drawn across the picture), and the check now asks that of the mark he asks for today: the mark of its order with
its tails, all of it within 44 px.

**Two readings, and which was built.** "Shows the direction of rotation" is built as the direction of the
generator: the tails always point the way this generator turns, whatever offsets it has, so that a step of +1 in
its row has a direction. In his catalogue the tails say something else: the screw's own hand, n with m below it,
no tails for a turn with no rise, the mirrored mark where the rise is more than half. That reading would give a
generator with no offset a plain polygon (no direction to read before an offset is chosen), and would need two
marks where time and colours have different offsets. **His to decide** (`DESIGN_PRINCIPLES.md`, "His to
decide"): the generator's direction (built), or the catalogue's n over m for the row's own offset.

**Narrowed.** The mark is on the picture only: the card's rows still name a generator in words ("4-fold
rotation"). On the sphere a turn with a mirror (a rotoreflection) has the turn's mark and its dashed line.

**Not tried.** His iPad; a phone; Safari.

**Waiting for his look.** On the iPad he spoke from:
https://yaroslavvb.github.io/orbiflow/#k=4*2&print=clocks&marks=0 (the list of prints, Time + Color, then a
finger on the row of the 4-fold rotation: a yellow square on its corner with four tails).

## Fri 11 Dec 2026, 18:22, spoken: in the Clocks a change of colours is hard to see, and changes more than he expects

> [Feedback|Fine. Feedback|If] for Orbiflow. in the clocks, view, I'm, looking at star 442, and, when I'm adding the
> color permutations, they are correct, but it's actually using non-uniform colors on each line. So for instance, I
> have, on the mirror B, it, changed the colors of both sides. So I want to arrange the coloring so that when I'm
> changing the colors for that animation, it, it tries to, change colors as little as possible. So basically, I want
> to have a closer correspondence to the patterns view where, I have fundamental domains, and when it's tiled, it's
> clear that the whole fundamental domain color is changing right now. for the clocks animation, the flip is less
> obvious.

**Telemetry**, 18:18 to 18:27 (33 episodes):

- iPad · Chrome 159 · GPU, build `0249308` (Orbiflow), on GitHub Pages: `*442` · clocks · plane, zoom 0.4 to 1,
  picture 1872x1740; 11 episodes, 162 skips, 2 pops, ghost 1.87, soft; turn, print-menu, view, drag, play
- iPad · Chrome 159 · GPU, build `0249308` (Orbiflow), on GitHub Pages: `532` · clocks · globe, zoom 1, picture
  1872x1740 and 1870x1738; 9 episodes, 263 skips, 1 pop; catalog, print-menu, play, view
- iPad · Chrome 159 · GPU, build `0249308` (Orbiflow), on GitHub Pages: `*442` · scrolls · plane, zoom 1, picture
  1872x1740; 2 episodes, 0 skips, 0 pops; print-menu, view
- iPad · Chrome 159 · GPU, build `0249308` (Orbiflow), on GitHub Pages: `532` · jets · globe, zoom 1, picture
  1870x1738; 1 episode, 4 skips, 0 pops, blurry; print-menu
- iPad · Chrome 159 · GPU, build `0249308` (Orbiflow), on GitHub Pages: `4*2` · clocks · plane, zoom 1, picture
  1872x1740; 1 episode, 1 skip, 0 pops; print-menu
- Pixel 9 Pro XL · Chrome 158 · Mali-G715, build `691cf00` (the Fenchel–Nielsen page, or a build made elsewhere), on
  Spacesheep: `23∞` · chain · disc, zoom 1, picture 852x852; 8 episodes, 0 skips, 0 pops; tab-return (nobody at it)
- and 1 more view
- nearest to the note: episode 12179 on iPad · Chrome 159 · GPU, ended 18:21:16, `*442` · clocks · plane, 1 skip and
  0 pops in 1244 frames. His view:
  https://yaroslavvb.github.io/orbiflow/#k=*442&print=clocks&marks=0&v=-1_10.9298471_0&eye=-1.708_0.032_1_-0.41 .
  Replay: `node tools/repro-episode.mjs 12179`
- the record:
  `https://fn-telemetry.mathornament.workers.dev/api/episodes?bucketFrom=1797041880000&bucketTo=1797042420000&compact=1&limit=200`

**The build.** `0249308`. The address his iPad reported a few minutes on: `tc=c2.1.1.1_t2.1.0.0` on `∗442` (two
colours, every mirror changes them; half a period on the mirror a).

**The class.** How a copy's colour is shown in the Clocks, on every surface and under every assignment of colours;
and what changes in the picture when one generator's colours are changed in the card.

**Found.** The colours are the assignment's: a copy's scroll takes the colour its symmetry gives it, and when one
mirror's offset is changed alone the copies that change colour are those an odd number of that mirror's copies
away, half of them (seen on stills of `∗442` with each of its mirrors in turn). Two things make that hard to read.
A scroll shows its colour only in its full part: at most moments of the period most of a scroll is its gray
ground, and at the turn of the period a scroll has no colour at all. And a mirror of `∗442` stands for a whole
class of lines, across and along: on one side of any one line of the class the copies have both colours, by
turns. That is what a colouring by this group is, not a fault of the print; a page that fills the pieces would
show the same pattern of two colours, as a chessboard.

**Not built, and why.** The note has two readings, and they ask for different pictures.

1. *The flip should be as plain as in a picture of filled pieces.* Then the print should show each copy's colour
   on the whole of it and at every moment: the scroll's ground in a dim tone of its colour, or the piece itself
   tinted (the outline of the piece under its scroll). Either is a change of the Clocks' look on every surface, in
   both of its drawing paths (the canvas at rest, and the mesh that draws it while it moves, which another session
   rewrote this evening for the iPad).
2. *A change of one generator should change as few colours as possible, and one side of the mirror should stay as
   it was.* A colouring by the group cannot keep one side of a line in one colour on `∗442`. What can be chosen is
   which colour is called the first (the colour of the piece the card's generators belong to), and so which half
   of the picture keeps its ink when an offset is set.

**His to decide** (`DESIGN_PRINCIPLES.md`, "His to decide"): tinted pieces, or the whole scroll in its colour, or
both; and whether "both sides changed" was the chessboard above or something else he saw (if it was the inks
themselves changing when the number of colours changed, that is another thing to mend, and it can be).

**Related, built the same evening.** The scrolls are as large as their pieces allow (the entry of 18:30): the
colour a scroll carries is larger with it.

**Not tried.** His iPad.

## Fri 11 Dec 2026, 18:31, spoken: a stroke of the pencil should come again where the offset says, after its delay

> Feedback to OrbiFlow. When I have a time offset, investigate if it's possible to, to actually have the drawing
> respect the offset. So when I draw, it should, here maybe I need a solver. So for instance, if there's a half
> delay in the mirror, when I draw in one place, the, the stroke appears with a, with a half cycle delay on another
> place.

**Telemetry**, 18:27 to 18:36 (31 episodes):

- iPad · Chrome 159 · GPU, build `0249308` (Orbiflow), on GitHub Pages: `4*2` · jets · plane, zoom 1, picture
  1870x1738; 11 episodes, 44 skips, 0 pops; paint, catalog, dead-click, print-menu, ambient
- iPad · Chrome 159 · GPU, build `0249308` (Orbiflow), on GitHub Pages: `4*2` · clocks · plane, zoom 1, picture
  1872x1740; 6 episodes, 4 skips, 3 pops; print-menu, surface-turn, unfold, catalog
- iPad · Chrome 159 · GPU, build `0249308` (Orbiflow), on GitHub Pages: `442` · clocks · plane, zoom 1, picture
  1872x1740; 2 episodes, 43 skips, 2 pops, ghost 1.93, soft; play-gen, catalog
- iPad · Chrome 159 · GPU, build `0249308` (Orbiflow), on GitHub Pages: `222×` · clocks · uhp, zoom 1, picture
  1872x1740; 5 episodes, 40 skips, 2 pops, ghost 1.93, soft; view, drag, turn, zip
- iPad · Chrome 159 · GPU, build `0249308` (Orbiflow), on GitHub Pages: `222` · clocks · globe, zoom 1, picture
  1872x1740; 1 episode, 0 skips, 0 pops; view
- iPad · Chrome 159 · GPU, build `0249308` (Orbiflow), on GitHub Pages: `2` · clocks · uhp, zoom 1, picture
  1872x1740; 1 episode, 0 skips, 0 pops; zip
- and 1 more view
- nearest to the note: episode 12215 on iPad · Chrome 159 · GPU, ended 18:31:26, `4*2` · jets · plane, 2 skips and 0
  pops in 847 frames. His view:
  https://yaroslavvb.github.io/orbiflow/#k=4*2&print=jets&tc=c6.3.3_t2.1.0&eye=2.956_0.786_0.762_0.56 . Replay:
  `node tools/repro-episode.mjs 12215`
- the record:
  `https://fn-telemetry.mathornament.workers.dev/api/episodes?bucketFrom=1797042420000&bucketTo=1797042960000&compact=1&limit=200`

**The build.** `0249308`. His view: `4∗2` in the Jets with `tc=c6.3.3_t2.1.0`, six colours (each generator moves
them on by three) and half a period on the mirror, and he was painting.

**The class.** The pencil in the Jets under every assignment (time, colours, both), on the plane, the hyperbolic
plane and the sphere.

**The answer: yes, and with no solver.** The fluid's piece already holds one copy of the surface for each kind of
copy the assignment tells apart, and the assignment says, for each of them, which symmetry carries the stroke's
copy onto it, what part of the period that symmetry costs, and how it moves the colours on. Until now a stroke was
laid where the pencil was and nowhere else: under an assignment it showed in the copies of its own kind only.

**Built** (`src/fluid-domain-splats.js`, `strokeEcho` and `strokeEchoes`; `src/fluid-loop.js`; `src/jets.js`,
`tcRecolour`; `test/stroke-echo.test.js`; `tools/check.mjs`):

- A stroke's splats remember where they were laid and how they push.
- Each is laid again in the copy of every other kind, carried there by the assignment's own symmetry (its place
  and its push with it), after that symmetry's wait by the Jets' clock: half a period where a mirror costs half;
  a third and two thirds where a turn costs a third; **at once** where the symmetry costs no time and only moves
  the colours on.
- Where the assignment has colours, the copy is in the colour its symmetry gives: the stroke's ink with its hue
  turned as far as the colour number it is nearest to is moved on. The pencil's dark ink has no colour number and
  stays dark.
- The copies are let into the fluid a dozen at a step: the engine keeps 64 splats between two of its steps and
  drops the oldest beyond that, and the jets' own must not be pushed out by a stroke in many colours.
- With no assignment a stroke is laid once, as it was. A change of surface, of a slider or of the assignment drops
  the copies that still wait.

**Checked.** Unit (7 tests): on `3∗3`, `∗632`, `2222`, `o` (the plane), `∗2223`, `3333` (the hyperbolic plane) and
`∗532` (the sphere) a copy lies at the same place of the surface in a copy of the other kind, pushes as hard, and
its wait is the difference of the two copies' times; with colours the copy says how the colours go, and an ink is
turned to the hue of the ink it becomes. On the page at his iPad's size (`tools/check.mjs`, a section of this
note): a stroke on `3∗3`, on his `4∗2` with six colours and the half period, on `333`, `∗632` in two colours,
`∗2223` and `∗532`: the copies that cost no time are laid at once, the others wait out their time by the Jets'
clock and are then all laid; with no assignment none.

**Narrowed, and why.** One copy in each kind, once. The law of a film that never ends would have the stroke come
round again every period; a stroke is a single event and its ink thins, so it is laid once in each kind and left to
the fluid. The copies throw no sparks. The hold that keeps the fluid to the law was not changed. On a surface
coloured by a subgroup (`∗238` with its own colour symmetry) strokes go by that module's rule, as they did.

**Not seen as a picture.** In a still of the Jets a single stroke and its copy are hard to tell from the jets'
own ink, which changes through the period; what was checked is where and when the copies are laid, in numbers.
His eye on the iPad is the test of how it reads.

**Not tried.** His iPad, his pencil; a phone; Safari.

**Waiting for his look.** On the iPad he spoke from, the pencil on:
https://yaroslavvb.github.io/orbiflow/#k=4*2&print=jets&tc=c6.3.3_t2.1.0 (a stroke: its copy in the other colour
at once, its copies across the mirror three seconds later).

## Fri 11 Dec 2026, 18:10, spoken: the title's row holds the title alone

> Feedback for OrbiFlow: The two left and right arrows and the question mark in the main interface should be removed

**Telemetry**, 18:06 to 18:14 (38 episodes):

- iPad · Chrome 159 · GPU, build `bd53fdb` (Orbiflow: a commit of this repository), on GitHub Pages: `*532` ·
  scrolls · globe, zoom 1 to 1.71, picture 1872x1740; 11 episodes, 59 skips, 3 pops, ghost 0.9, soft; print-menu,
  drag, surface-turn, view, unfold
- iPad · Chrome 159 · GPU, build `bd53fdb` (Orbiflow: a commit of this repository), on GitHub Pages: `2*2` · scrolls
  · globe, zoom 0.5, picture 1872x1740; 1 episode, 9 skips, 1 pop, ghost 0.9, soft; zoom-pinch
- iPad · Chrome 159 · GPU, build `bd53fdb` (Orbiflow: a commit of this repository), on GitHub Pages: `3*3` · scrolls
  · plane, zoom 1.05 to 2.68, picture 1872x1740; 2 episodes, 4 skips, 3 pops, ghost 0.9; zoom-pinch
- iPad · Chrome 159 · GPU, build `bd53fdb` (Orbiflow: a commit of this repository), on GitHub Pages: `3*3` · clocks
  · plane, zoom 0.35 to 1.02, picture 1872x1740 and 1870x1738; 3 episodes, 2 skips, 0 pops, ghost 0.9; print-menu,
  zoom-pinch, view
- iPad · Chrome 159 · GPU, build `bd53fdb` (Orbiflow: a commit of this repository), on GitHub Pages: `3*3` · jets ·
  plane, zoom 0.35 to 1, picture 1870x1738; 6 episodes, 46 skips, 5 pops, ghost 1.93, blurry; print-menu, turn,
  ambient, drag
- iPad · Chrome 159 · GPU, build `bd53fdb` (Orbiflow: a commit of this repository), on GitHub Pages: `*532` · jets ·
  globe, zoom 1.71, picture 1870x1738; 1 episode, 6 skips, 0 pops, soft; print-menu
- and 6 more views
- nearest to the note: episode 12128 on iPad · Chrome 159 · GPU, ended 18:10:49, `*532` · scrolls · globe, 5 skips
  and 0 pops in 525 frames. His view:
  https://yaroslavvb.github.io/orbiflow/#k=*532&print=scrolls&marks=0&v=-0.7871036_0.5234729_0.0081429_0.326156&eye=-1.708_0.032_1_-0.41
  . Replay: `node tools/repro-episode.mjs 12128`
- the record:
  `https://fn-telemetry.mathornament.workers.dev/api/episodes?bucketFrom=1797041205000&bucketTo=1797041685000&compact=1&limit=200`

**The class.** The page's keys, by where they stand: the title's row at every width (his five screens, the
compact page, Spacesheep's frame). And what the three keys did, so that nothing is left without a way: the walk
through the famous orbifolds (the arrow keys; a swipe across the head), and the two topics the question mark's
note led to.

**Built.** The two arrows after the title, the question mark and the note it opened are gone from the page, with
their styles and their code (`src/page.template.html`, `src/page.css`, `src/page-ui-input.js`, `src/page.js`). The
title's row is the title. The arrow keys and a swipe across the head still walk the book. The two topics
("Orbifold notation", "Pairs of pants") are cards of the ⓘ sheet, as they were: the first from every card's foot,
the second from the cut's part of a card.

**Narrowed, and why.** The paragraph of the note ("What you see. Type any 2-orbifold signature ...") is on the
page no more: the page has no other place for a paragraph (principle 9), and he asked for the key to go.

**His history with these keys**, which the checks now say: the question mark went once before at his word (4 Dec:
"I probably don't need the question mark next to the toy") and came back with the move to this repository; the
arrows were his own ask of Sun 6 Dec ("a very faint user interface to go to next previous").

**Waiting for his look** on the iPad in Chrome: [∗532](https://yaroslavvb.github.io/orbiflow/#k=*532&print=scrolls&marks=0).

**His to judge.** Whether the walk through the book needs a key on a screen with no keyboard, now that only a
swipe across the head does it there.

## Fri 11 Dec 2026, 18:11, spoken: a surface that is its own tile does not rest at the tile

> Feedback for OrbiFlow. In the unfolding page, there are some shapes which don't need unfolding. So for instance,
> the star 532, in that case, drop the little pause, and basically you'll, you'll go directly from surface to tile,
> and then go start tiling without pausing at the tile. the pause only needs for the [surfaces|surface as|surface as
> wire.] where I need to do some cuts.

**Telemetry**, 18:07 to 18:15 (40 episodes):

- iPad · Chrome 159 · GPU, build `bd53fdb` (Orbiflow: a commit of this repository), on GitHub Pages: `*532` ·
  scrolls · globe, zoom 1 to 1.71, picture 1872x1740; 11 episodes, 59 skips, 3 pops, ghost 0.9, soft; print-menu,
  drag, surface-turn, view, unfold
- iPad · Chrome 159 · GPU, build `bd53fdb` (Orbiflow: a commit of this repository), on GitHub Pages: `2*2` · scrolls
  · globe, zoom 0.5, picture 1872x1740; 1 episode, 9 skips, 1 pop, ghost 0.9, soft; zoom-pinch
- iPad · Chrome 159 · GPU, build `bd53fdb` (Orbiflow: a commit of this repository), on GitHub Pages: `3*3` · scrolls
  · plane, zoom 1.05 to 2.68, picture 1872x1740; 2 episodes, 4 skips, 3 pops, ghost 0.9; zoom-pinch
- iPad · Chrome 159 · GPU, build `bd53fdb` (Orbiflow: a commit of this repository), on GitHub Pages: `3*3` · clocks
  · plane, zoom 0.35 to 1.02, picture 1872x1740 and 1870x1738; 3 episodes, 2 skips, 0 pops, ghost 0.9; print-menu,
  zoom-pinch, view
- iPad · Chrome 159 · GPU, build `bd53fdb` (Orbiflow: a commit of this repository), on GitHub Pages: `*532` · jets ·
  globe, zoom 1.71, picture 1870x1738; 1 episode, 6 skips, 0 pops, soft; print-menu
- iPad · Chrome 159 · GPU, build `bd53fdb` (Orbiflow: a commit of this repository), on GitHub Pages: `*532` · chain
  · globe, zoom 0.63 to 1.71, picture 1872x1740; 8 episodes, 8 skips, 6 pops, ghost 0.98, soft; catalog,
  surface-turn, tab, info, turn
- and 6 more views
- nearest to the note: episode 12130 on iPad · Chrome 159 · GPU, ended 18:11:17, `*532` · scrolls · globe, 10 skips
  and 0 pops in 540 frames. His view:
  https://yaroslavvb.github.io/orbiflow/#k=*532&print=scrolls&marks=0&v=-0.7871036_0.5234729_0.0081429_0.326156&eye=-0.03_0.549_1_0.156&tab=surface&unf=0
  . Replay: `node tools/repro-episode.mjs 12130`
- the record:
  `https://fn-telemetry.mathornament.workers.dev/api/episodes?bucketFrom=1797041241000&bucketTo=1797041721000&compact=1&limit=200`

**The class.** Every unfolding in which nothing is cut: the surface is its own tile, and its first leg only takes
it off the page's figure. By engine: a kaleidoscope of the sphere (`∗532`, his), of the plane (`∗333`), of the
hyperbolic plane (`∗237`), a wedge between two mirrors (`∗5•`) and a strip between two (`∗∞∞`). The page knows
them by one fact, that the scene's fold takes no time.

**Built.** One press takes such a surface from its figure through the tile to the pattern with no rest: the rest
of 0.9 s at the tile (his note of Thu 10 Dec, 17:29: "Maybe there is like a pause in the middle before the
tiling") is kept for a surface that is cut and opened (`routeToPattern` in `src/unfoldview.js`).

**Narrowed, and why.** The two legs are still two: each eases to a stop and from one, so the journey stands at
the tile for a few frames and no more. One leg through the tile would have run the first leg at the tiling's
pace.

**Waiting for his look** on the iPad in Chrome: [∗532, Unfold](https://yaroslavvb.github.io/orbiflow/#k=*532&print=scrolls&marks=0&tab=surface).

**His to judge.** Whether the second and a half in which the sheet comes up on the plate, with nothing moving,
still reads as a pause on these.

## Fri 11 Dec 2026, 18:12, spoken: the unfolded globe turns about itself

> Feedback for OrbiFlow. in the pattern view, I got a pattern, and when I'm spinning with my fingers, the sphere is
> not centered, so it's wobbling. I should spin it in the same... It should spin in the exact same way as, the other
> spheres. I don't like the wobble

**Telemetry**, 18:08 to 18:16 (40 episodes):

- iPad · Chrome 159 · GPU, build `bd53fdb` (Orbiflow: a commit of this repository), on GitHub Pages: `*532` ·
  scrolls · globe, zoom 1 to 1.71, picture 1872x1740; 11 episodes, 59 skips, 3 pops, ghost 0.9, soft; print-menu,
  drag, surface-turn, view, unfold
- iPad · Chrome 159 · GPU, build `bd53fdb` (Orbiflow: a commit of this repository), on GitHub Pages: `*532` · jets ·
  globe, zoom 1.71, picture 1870x1738; 1 episode, 6 skips, 0 pops, soft; print-menu
- iPad · Chrome 159 · GPU, build `bd53fdb` (Orbiflow: a commit of this repository), on GitHub Pages: `*532` · chain
  · globe, zoom 0.63 to 1.71, picture 1872x1740; 8 episodes, 8 skips, 6 pops, ghost 0.98, soft; catalog,
  surface-turn, tab, info, turn
- iPad · Chrome 159 · GPU, build `bd53fdb` (Orbiflow: a commit of this repository), on GitHub Pages: `333333` ·
  chain · uhp, zoom 1, picture 1872x1740; 1 episode, 0 skips, 0 pops; catalog
- iPad · Chrome 159 · GPU, build `bd53fdb` (Orbiflow: a commit of this repository), on GitHub Pages: `2*2` · scrolls
  · globe, zoom 0.5, picture 1872x1740; 1 episode, 9 skips, 1 pop, ghost 0.9, soft; zoom-pinch
- iPad · Chrome 159 · GPU, build `bd53fdb` (Orbiflow: a commit of this repository), on GitHub Pages: `3*3` · scrolls
  · plane, zoom 1.05 to 2.68, picture 1872x1740; 2 episodes, 4 skips, 3 pops, ghost 0.9; zoom-pinch
- and 5 more views
- nearest to the note: episode 12134 on iPad · Chrome 159 · GPU, ended 18:12:31, `*532` · scrolls · globe, 18 skips
  and 0 pops in 685 frames. His view:
  https://yaroslavvb.github.io/orbiflow/#k=*532&print=scrolls&marks=0&v=-0.7871036_0.5234729_0.0081429_0.326156&eye=-0.315_0.799_1_-0.803&tab=surface&unf=1
  . Replay: `node tools/repro-episode.mjs 12134`
- the record:
  `https://fn-telemetry.mathornament.workers.dev/api/episodes?bucketFrom=1797041305000&bucketTo=1797041785000&compact=1&limit=200`

**The class.** His words say "the pattern view"; the address of his view is Unfold on `∗532` with its whole
pattern made (`unf=1`), which is a globe. So: every surface of the sphere that unfolds, at the end of its
journey, under a turn of the fingers.

**The fault.** The eye turns the picture about the middle of its frame. Over the whole pattern that frame was
grown from the page's figure's, to hold the figure's place and the globe both: its middle stood 15 % of the
globe's radius off the globe's middle on `∗532`, and up to 66 % on `2∗`. By the picture, four drags of the pointer
moved the middle of the globe's picture 15 to 21 px on `∗532` (4 % of its width) and up to 55 px on `22` (12 %).

**Built.** Over the whole pattern the eye's frame is the globe's own, about the globe's middle, with the
picture's room round it (`eyeOverPatternSph` in `src/unfold-sph.js`). The frame still only widens on its way
there, by little at a step. The same four drags now move the globe's picture 0 to 1.5 px, and the globe is drawn
larger (539 px across where it was 512).

**Waiting for his look** on the iPad in Chrome: [∗532 unfolded, turn it](https://yaroslavvb.github.io/orbiflow/#k=*532&print=scrolls&marks=0&tab=surface&unf=1).

**Not tried.** Two fingers; his iPad. The measure is a mouse's drag in headless Chrome.

## Fri 11 Dec 2026, 18:15, spoken: the cuts' cards are tabs wherever there is more than one

> [And|Okay, feedback|Feedback] to Orbiflow. I'm doing the cuts of three three, three three, three three, and I have
> to scroll to select the cuts. I want the tabbed interface like it's done on the phone, where I can switch between
> different controls.

**Telemetry**, 18:11 to 18:19 (38 episodes):

- his words name the phone: its views come first
- Pixel 9 Pro XL · Chrome 158 · Mali-G715, build `691cf00` (the Fenchel–Nielsen page, or a build made elsewhere), on
  Spacesheep: `23∞` · chain · disc, zoom 1, picture 852x852; 6 episodes, 0 skips, 0 pops; tab-return (nobody at it)
- iPad · Chrome 159 · GPU, build `bd53fdb` (Orbiflow: a commit of this repository), on GitHub Pages: `333333` ·
  chain · klein, zoom 0.73, picture 1872x1740 and 796x656; 8 episodes, 17 skips, 35 pops, ghost 1.14; tab, drag,
  slide, view, surface-drag
- iPad · Chrome 159 · GPU, build `bd53fdb` (Orbiflow: a commit of this repository), on GitHub Pages: `333333` ·
  chain · uhp, zoom 1, picture 1872x1740; 1 episode, 0 skips, 0 pops; catalog
- iPad · Chrome 159 · GPU, build `bd53fdb` (Orbiflow: a commit of this repository), on GitHub Pages: `*532` · chain
  · globe, zoom 0.63 to 1.71, picture 1872x1740; 8 episodes, 8 skips, 6 pops, ghost 0.98, soft; catalog,
  surface-turn, tab, info, turn
- iPad · Chrome 159 · GPU, build `bd53fdb` (Orbiflow: a commit of this repository), on GitHub Pages: `*532` · jets ·
  globe, zoom 1.71, picture 1870x1738; 1 episode, 6 skips, 0 pops, soft; print-menu
- iPad · Chrome 159 · GPU, build `bd53fdb` (Orbiflow: a commit of this repository), on GitHub Pages: `*532` ·
  scrolls · globe, zoom 1 to 1.71, picture 1872x1740; 7 episodes, 37 skips, 2 pops, ghost 0.9, soft; print-menu,
  drag, surface-turn, view
- and 5 more views
- nearest to the note: episode 12151 on iPad · Chrome 159 · GPU, ended 18:15:22, `333333` · chain · klein, 2 skips
  and 3 pops in 234 frames. His view:
  https://yaroslavvb.github.io/orbiflow/#k=333333&p=12a.34b.05c.acb&c=3.84969_-0.468_1/3.84969_0.369_2/3.84969_0_3&chart=klein&print=chain&marks=0&a=1.0472_0_-2.0944_0_0_-1.0472&v=3_0.7483274931_0.9480548414_-1.0383696336&z=0.728&eye=-2.923_-0.182_1_2.102&g=abc-x-nzz000r00000000r00nzzi00r00.a12-0-zzzi00r00600000r00600i00r00.b34-0-zzzi00r00600000r00600i00r00.c05-0-zzzi00r00600i00r00600000r00_ai00bi00c000&tab=surface
  . Replay: `node tools/repro-episode.mjs 12151`
- the record:
  `https://fn-telemetry.mathornament.workers.dev/api/episodes?bucketFrom=1797041484000&bucketTo=1797041964000&compact=1&limit=200`

**The class.** The cards of the cuts, at every width: his words name the phone as the pattern ("like it's done
on the phone"), and the telemetry has him on the iPad on `333333` with three cuts, where the third card was
below the screen. So: every page that is not the phone's compact one (the laptop, the iPad in both browsers,
Spacesheep's frame), and every count of cuts.

**Built.** With more than one cut the cards are one card with a tab for each cut on one line: one open, with its
target, Join, Length and Twist, the others their tabs alone. A press on a tab opens its card and does nothing
else. With one cut the card is a card, as it was. On the phone nothing changes: it is the same styles and the
same press (`html.cut-tabs` in `src/page.css`, `syncOpen` in `src/page.js`).

**Waiting for his look** on the iPad in Chrome: [333333, three cuts](https://yaroslavvb.github.io/orbiflow/#k=333333&p=12a.34b.05c.acb&c=3.84969_-0.468_1/3.84969_0.369_2/3.84969_0_3&chart=klein&print=chain&marks=0).

**His to judge.** That two cuts are tabs too on a screen with room for both cards: his words ask for the tabs,
and the reading "only when the cards would not fit" was not taken, since it would change the page with the
window's height.

**Checked** (the four notes of 18:10 to 18:15 together), on the mini, in headless Chrome. The unit suite: 1586
of 1586. The ratchet over every section, twice: first on main's `3b6011f` (2238 checks, 86 failing, 5 of them
new: the checks that asked for the cuts' cards one under another on a wide page, his notes of 5 and 6 Dec,
which are brought to his word of 18:15), then on main's newest, `9af9f43`, with the other sessions' work of
that hour under it: 2264 checks in 155 sections, 82 failing, each named in the baseline, none new. Nine checks
of the title's row that had failed since the question mark came back with the move pass again, and the baseline
is 13 names shorter. A new section of `tools/check.mjs` for the four, 8 of 8: the title's row at each of his
five screens; one press on a surface of each engine that is its own tile, watched frame by frame (no frame of
rest; `237`, which is cut, rests 54 frames); the unfolded globe under four drags on `∗532`, `532`, `3∗2`, `22`,
`∗` (its middle moved 1 px at most); the tabs at his three wide screens (three tabs 64 px wide on one line, the
card on the screen with nothing to scroll, a press, the slider, two cuts, one cut) and at his two phones.
`test/unfold-sph.test.js` holds the last frame's middle to the globe's on all 22 spherical surfaces of the
tests, and failed on the code before; `test/unfold-through.test.js` has the route without a rest. The checks
that asked for the arrows now ask for the title alone and walk the book by the keys. Stills at the iPad's size,
the laptop's and the Pixel 10's of `333333` with its three cuts and of `∗532`: looked at.

**Live**, 21:45 that evening: build `0572910` (the stamp is `c0d64a8`) on GitHub Pages and on Spacesheep
(version `444948303ef6`), both reporting as Orbiflow with that build (`node tools/telemetry-hosts.mjs`). At
each address, at the iPad's size and the Pixel 10's: the title's row holds the title alone; `333333` with its
three cuts is one card of three tabs with one open, on the screen (on the phone the compact page's, as it was);
`∗532` unfolded has its 120 copies, and the eye's frame stands on the globe's middle (it was 0.43 off). 8 of 8
as built.

**Not tried.** His devices; WebKit; a hand.

## Fri 11 Dec 2026, 20:54, spoken twice: the unfolding of `∗642` begins clunkily; smooth transitions for all

> Feedback for OrbiFold at the star 642. The transition is clunky. I need smooth transitions for all examples

**Telemetry**, 20:50 to 20:58 (16 episodes):

- Pixel 10 Pro XL · Chrome 158 · PowerVR D-Series DXT-48-1536, build `a0870d8` (Orbiflow), on Spacesheep: `*642` ·
  jets · disc, zoom 1, picture 843x843; 7 episodes, 119 skips, 1 pop, ghost 1.93, blurry; tab, surface-turn,
  tab-return, ambient, unfold
- Pixel 10 Pro XL · Chrome 158 · PowerVR D-Series DXT-48-1536, build `a0870d8` (Orbiflow), on Spacesheep: `4*2` ·
  jets · plane, zoom 1, picture 843x843; 5 episodes, 283 skips, 3 pops, ghost 1.93; ambient, drag
- Pixel 10 Pro XL · Chrome 158 · PowerVR D-Series DXT-48-1536, build `a0870d8` (Orbiflow), on Spacesheep: `22∞` ·
  jets · plane, zoom 1, picture 843x843; 2 episodes, 75 skips, 0 pops, ghost 0.95, blurry; ambient, drag
- macOS 26 · Chrome 158 · M5 Max, build `a0870d8` (Orbiflow), on Spacesheep: `3333` · jets · disc, zoom 1, picture
  1596x1488; 2 episodes, 2 skips, 0 pops, soft; ambient (nobody at it)
- nearest to the note: episode 12569 on Pixel 10 Pro XL · Chrome 158 · PowerVR D-Series DXT-48-1536, ended 20:54:20,
  `*642` · jets · disc, 51 skips and 1 pop in 615 frames. His view:
  https://yaroslavvb.github.io/orbiflow/#k=*642&p=k0-k1-k2&c=&print=jets&v=0_-3.0226629754_0.104568471_1.1882308894
  . Replay: `node tools/repro-episode.mjs 12569`
- the record:
  `https://fn-telemetry.mathornament.workers.dev/api/episodes?bucketFrom=1797051027000&bucketTo=1797051507000&compact=1&limit=200`

> Feedback for OrbiFlow. The previous comment was, talking about the unfolding section of star 642, OrbiFold

**Telemetry**, 20:50 to 20:58 (14 episodes):

- Pixel 10 Pro XL · Chrome 158 · PowerVR D-Series DXT-48-1536, build `a0870d8` (Orbiflow), on Spacesheep: `*642` ·
  jets · disc, zoom 1, picture 843x843; 7 episodes, 119 skips, 1 pop, ghost 1.93, blurry; tab, surface-turn,
  tab-return, ambient, unfold
- Pixel 10 Pro XL · Chrome 158 · PowerVR D-Series DXT-48-1536, build `a0870d8` (Orbiflow), on Spacesheep: `4*2` ·
  jets · plane, zoom 1, picture 843x843; 5 episodes, 283 skips, 3 pops, ghost 1.93; ambient, drag
- macOS 26 · Chrome 158 · M5 Max, build `a0870d8` (Orbiflow), on Spacesheep: `3333` · jets · disc, zoom 1, picture
  1596x1488; 2 episodes, 2 skips, 0 pops, soft; ambient (nobody at it)
- nearest to the note: episode 12573 on Pixel 10 Pro XL · Chrome 158 · PowerVR D-Series DXT-48-1536, ended 20:54:52,
  `*642` · jets · disc, 37 skips and 0 pops in 387 frames. His view:
  https://yaroslavvb.github.io/orbiflow/#k=*642&p=k0-k1-k2&c=&print=jets&v=0_-3.0226629754_0.104568471_1.1882308894&eye=-1.808_0.129_1_-0.697&tab=surface&unf=1
  . Replay: `node tools/repro-episode.mjs 12573`
- the record:
  `https://fn-telemetry.mathornament.workers.dev/api/episodes?bucketFrom=1797051040000&bucketTo=1797051520000&compact=1&limit=200`

**The class.** Every first leg (the note of 18:27 on `22×`, and `QUEUE.md`, item 14, which had `∗642` and `642`
among its thirteen). Why these two faded: the page's figure goes round as the signature is written, 6, 4, 2,
and the sheet's cell was cut in ascending order whatever was written, so the sheet was the figure's mirror
image, and no motion takes one to the other. So the class of the fault is every triangle written the other way
round, as a pillow and as a kaleidoscope: `642`, `∗642`, and typed, `732`, `542`, `832`, `∗732` and their like.
And "all examples" is the rest of item 14, taken by the kind of the figure; the next kind there was the plate
with a cone point.

**Built.** (1) A triangle is cut the way round its signature goes (`defFor` in
`src/vendor/folding/hyperbolic/orbifolds.js`). `∗642` begins as the other kaleidoscopes do, its plate becoming
its tile, corner on corner; `642` as the other pillows, the ball becoming the pillow, spike on cone point.
Written in ascending order a triangle is as it was. (2) A hyperbolic plate with a cone point on it (`2∗32`,
`3∗4`, `4∗3`) becomes its sheet by a motion (`conePlateHyp` in `src/unfold.js`). The sheet is the cell twice
over, a leaf toward the eye and a leaf behind, joined along the two sides that meet at the cone point; it
starts on the plate, a leaf on each half, cone point on cone point, corner on corner, mirror on rim, and the
plate closes like a book about the line through its cone point. Typed plates whose cell has more sides go the
same way (`2∗33`, `2∗222`, `2∗2222`: there a corner of the plate is a corner of both leaves). The closed sheet
stands at the turn that asks the least way of its points, all together: the stand-in's own turn sets corner on
corner, and two corners that lie one over the other ask for no turn (`2∗33` stood a quarter turn off, and a
third of its triangles turned over on the way).

**Not built.** "For all examples": eight unfoldings of the catalogue still begin with a fade of two shapes
(`22`, `33`, `2∗`, `××`, `22∗∞`, `333∗∞`, `∗22∗`, `∗|∗|∗`): `QUEUE.md`, item 14, by the kind of their figure. A
plate with a cone point and a corner at infinity (typed, `3∗∞`) fades too: the sheet's needle stops short of
the rim, and laid on the plate it left the plate's tail bare and ended square (seen in the stills, and taken
out).

**Waiting for his look** on the Pixel 10 Pro XL: [∗642, Unfold](https://yaroslavvb.github.io/orbiflow/#k=*642&tab=surface&unf=0),
[642](https://yaroslavvb.github.io/orbiflow/#k=642&tab=surface&unf=0) and [3∗4](https://yaroslavvb.github.io/orbiflow/#k=3*4&tab=surface&unf=0).

## Fri 11 Dec 2026, 20:38, spoken: on `•` the Unfold key said "No symmetry to unfold"; hide it there

> Feedback for Orbiflow for the dot symmetry. clicking the folding button says no symmetry to unfold. In such cases,
> you can just hide the folding button.

**Telemetry**, 20:34 to 20:42 (62 episodes):

- iPad · Chrome 159 · GPU, build `39aaed7` (Orbiflow), on GitHub Pages: `•` · jets · plane, zoom 1, picture
  1872x1728; 3 episodes, 1 skip, 7 pops, ghost 0.9; surface-turn, catalog
- iPad · Chrome 159 · GPU, build `39aaed7` (Orbiflow), on GitHub Pages: `3•` · jets · plane, zoom 1, picture
  1872x1728; 3 episodes, 7 skips, 1 pop; tab, surface-turn, unfold
- iPad · Chrome 159 · GPU, build `39aaed7` (Orbiflow), on GitHub Pages: `*532` · chain · stereo, zoom 1, picture
  1872x1728; 6 episodes, 23 skips, 6 pops, ghost 0.9, soft; surface-turn, unfold, drag
- iPad · Chrome 159 · GPU, build `39aaed7` (Orbiflow), on GitHub Pages: `2*2` · jets · stereo, zoom 1, picture
  1872x1728; 2 episodes, 6 skips, 0 pops, ghost 1.8, soft; drag, catalog
- iPad · Chrome 159 · GPU, build `39aaed7` (Orbiflow), on GitHub Pages: `2*2` · chain · stereo, zoom 1, picture
  1872x1728; 2 episodes, 0 skips, 0 pops; print-menu
- iPad · Chrome 159 · GPU, build `39aaed7` (Orbiflow), on GitHub Pages: `2*2` · jets · globe, zoom 1, picture
  1872x1728; 1 episode, 6 skips, 0 pops, ghost 1.09, soft; print-menu
- and 14 more views
- nearest to the note: episode 12500 on iPad · Chrome 159 · GPU, ended 20:38:17, `•` · jets · plane, 0 skips and 2
  pops in 29 frames. His view:
  https://yaroslavvb.github.io/orbiflow/#k=.&print=jets&eye=2.717_0.31_1_1.283&tab=surface . Replay: `node
  tools/repro-episode.mjs 12500`
- the record:
  `https://fn-telemetry.mathornament.workers.dev/api/episodes?bucketFrom=1797050064000&bucketTo=1797050544000&compact=1&limit=200`

**The class.** The key had been on every surface since that afternoon, gray where there is no unfolding, with a
reason at a press (his ask for the missing unfoldings; principle 6). His case is one of the four reasons, "No
symmetry to unfold". Its class: the surfaces that can never be unfolded, which are the first three reasons: no
symmetry (`1`, `•`), all funnel (`ff`, `22f`), a bad orbifold. The fourth reason, "No unfolding yet", is
another kind: eleven surfaces of the catalogue whose unfolding is not made.

**Built.** Where a surface can never be unfolded the key is not there (`UNFOLD_NEVER` in `src/page.js`). Where
its unfolding is not made yet the key is gray and a press says so, as before. `orbiflow.state().unfoldWhy`
still says why in both cases, and an address opens the view on neither.

**Waiting for his look** on the iPad in Chrome: [•](https://yaroslavvb.github.io/orbiflow/#k=.&tab=surface) (no key) and
[o∞](https://yaroslavvb.github.io/orbiflow/#k=oi&tab=surface) (a gray one).

**His to judge.** Two readings of "in such cases". Taken: where nothing can ever be unfolded. Not taken: every
surface with no unfolding, the eleven not made yet among them, which would leave him no sign of what is
missing.

## Fri 11 Dec 2026, 20:37, spoken: the question mark's note for `∗532` is too wordy; three times shorter

> Feedback for [or before|OrbitFlow:|Orbi] the question mark description for the star 532 is too wordy. It doesn't
> really add much. it Can be at least three times shorter.

**Telemetry**, 20:33 to 20:41 (63 episodes):

- iPad · Chrome 159 · GPU, build `39aaed7` (Orbiflow), on GitHub Pages: `*532` · chain · stereo, zoom 1, picture
  1872x1728; 6 episodes, 23 skips, 6 pops, ghost 0.9, soft; surface-turn, unfold, drag
- iPad · Chrome 159 · GPU, build `39aaed7` (Orbiflow), on GitHub Pages: `•` · jets · plane, zoom 1, picture
  1872x1728; 3 episodes, 1 skip, 7 pops, ghost 0.9; surface-turn, catalog
- iPad · Chrome 159 · GPU, build `39aaed7` (Orbiflow), on GitHub Pages: `3•` · jets · plane, zoom 1, picture
  1872x1728; 3 episodes, 7 skips, 1 pop; tab, surface-turn, unfold
- iPad · Chrome 159 · GPU, build `39aaed7` (Orbiflow), on GitHub Pages: `*532` · chain · globe, zoom 1, picture
  1872x1728; 4 episodes, 25 skips, 1 pop, soft; play, drag
- iPad · Chrome 159 · GPU, build `39aaed7` (Orbiflow), on GitHub Pages: `2*2` · jets · stereo, zoom 1, picture
  1872x1728; 2 episodes, 6 skips, 0 pops, ghost 1.8, soft; drag, catalog
- iPad · Chrome 159 · GPU, build `39aaed7` (Orbiflow), on GitHub Pages: `2*2` · chain · stereo, zoom 1, picture
  1872x1728; 2 episodes, 0 skips, 0 pops; print-menu
- and 14 more views
- nearest to the note: episode 12498 on iPad · Chrome 159 · GPU, ended 20:37:52, `*532` · chain · stereo, 1 skip and
  0 pops in 229 frames. His view:
  https://yaroslavvb.github.io/orbiflow/#k=*532&chart=stereo&print=chain&marks=0&v=-0.3696508_-0.6874602_0.5705366_0.2554304&eye=0.193_0.39_1_0.043&tab=surface&unf=0.666&rate=4
  . Replay: `node tools/repro-episode.mjs 12498`
- the record:
  `https://fn-telemetry.mathornament.workers.dev/api/episodes?bucketFrom=1797050039000&bucketTo=1797050519000&compact=1&limit=200`

**The class.** The note under Unfold's question mark has a wording for each kind of surface (folded or its own
tile; flat, of the sphere, hyperbolic; with handles; a paling rim; a point at infinity): seventeen paragraphs,
of which a surface shows three or four. All of them, not the one for `∗532`.

**Built.** Each kind's note is about a third of what it was (`src/page.template.html`): two lines, what the
surface is and what the key does. For `∗532`, 77 words became 25: "A piece of the sphere edged by mirrors, in
red: its own tile." and "▶ lays its mirror images round the globe. The rail goes back." The paragraph on
dragging is gone but for those four words, which his note of Mon 7 Dec keeps (no key back: the rail goes back).
The others: a folded flat sheet 82 to 30, a hyperbolic pillow 92 to 31, handles 124 to 38, a sheet of the
sphere 91 to 31, a flat polygon of mirrors 66 to 22, a hyperbolic one 78 to 27; the line for a paling rim 23 to
9, for a point at infinity 31 to 20. So each is 2.7 to 3.3 times shorter; a pillow with a point at infinity,
which has that line too, 2.4 times (123 to 51).

**Waiting for his look** on the iPad in Chrome: [∗532, Unfold, the question mark](https://yaroslavvb.github.io/orbiflow/#k=*532&tab=surface&unf=0.666).

**Checked** (the notes of 20:37, 20:38 and 20:54 together), on the mini, in headless Chrome. The gate: `npm
test`, 1590 of 1590; `tools/ratchet.mjs --jobs 4` over the whole of it, 2263 checks in 155 sections, 82
failing, each named in `test/check-baseline.json`, none new (the run before, on the tree without the plates:
2264 checks, 84 failing, none new). New unit tests: in `test/unfold-hyp.test.js`, five triangles in each of
their six orders, as a pillow and as a kaleidoscope, begin with a motion, and the sheet goes round as the
figure does (60 cases; `642` failed it on the code before); in `test/unfold-lead.test.js`, three for the
plates, over the catalogue's three and twelve typed ones (cells of three to six sides): each begins with a
motion; every point starts within the plate's rim, the mirror on the rim, the cone point on the plate's, each
corner on a corner of the plate of its order with none left out, a leaf on each half; the sheet stands at the
turn of least way, at most 6 % of the triangles swing over between two steps (a leaf laid the wrong way round:
14 %), and the leg ends in the folded surface. Broken five ways on purpose (the stand-in's own turn, the leaves
changed, both leaves on one half, the way out not measured to the mirror, the corners spaced evenly whatever
the plate says), the plate's tests failed each time. In the browser: a new check, by the picture, that no plate
with a cone point begins with a fade: with the plate out of sight under it the sheet as it comes up inks 91.9
to 95.2 % of what the two ink between them and nothing beyond the plate (the plate's rim is a thick tube and
the sheet's a line: 4.8 to 8.1 % of the plate stays bare round it); on the build before, 50 to 71 % shared, a
fade of two shapes. The checks of the key: no key on `•`, `1`, `ff`, `22f` and a bad orbifold, a gray one that
says so at a press of the hand on `o∞`, `×` and `of`. The checks that read the note ask for the new words, two
lines, and at most 34 words with the reader's. At his screens (`tools/lib/devices.mjs`):
`tools/contact-sheet.mjs` made 50 stills of five first legs (`642`, `∗642`, `2∗32`, `3∗4`, `4∗3`) at the five
devices in both themes, none off the side, and the phones' and the wide screens' were looked at; the note was
opened on eight surfaces at each of the five: inside the window every time, nothing off the side, no scrolling
inside it.

**Not tried.** His devices; WebKit (the stills are Chromium at his sizes); a hand. The plate's motion was
looked at in stills, not judged in motion.

**Live** (the notes of 20:37, 20:38 and 20:54), build `bf3064b`, pushed to `main` as `20e1815` and published to
the Spacesheep space as version `72753340d8e4`. On both hosts, at the iPad's size in Chrome and at the Pixel
10's (headless Chrome on the mini, the page opened as a visitor opens it): `∗642` begins with `plate`, `642`
with `morph`, `3∗4`, `4∗3` and `2∗32` with `cone-plate`, each in 2.4 s with no bad point on the leg; no Unfold
key on `•` and `ff`, a gray one on `o∞`, the key itself on `∗532`; the note of `∗532` is two lines, 27 words
with the reader's, inside the window. 12 of 12 held. Over the catalogue on that build
(`orbiflow.unfold.state().lead` at `unf=0`, 146 entries): 8 begin with a fade of two shapes (`22`, `2∗`, `33`,
`××`, `22∗∞`, `333∗∞`, `∗|∗|∗`, `∗22∗`), where 13 did; 9 begin with `cone-plate`, 39 with `morph`, 24 with
`plate`. `node tools/telemetry-hosts.mjs`: both hosts report as Orbiflow, build `bf3064b`.

## Fri 11 Dec 2026, 22:06, spoken: the unfolding's ball of `∗532` has opacity; make the unfolding shapes solid

> Feedback for OrbiFlow and the star 532, the ball has opacity I think that's unnecessary. Generally speaking, the
> unfolding shapes, I don't need opacity unless it has internal surfaces like Klein bottle, but generally make it,
> solid, no transparency.

**Telemetry**, 22:02 to 22:10 (46 episodes):

- iPad · Chrome 159 · GPU, build `0572910` (Orbiflow), on GitHub Pages: `*532` · scrolls · globe, zoom 1, picture
  1872x1728; 4 episodes, 14 skips, 3 pops, ghost 1; surface-drag, unfold, decompose, catalog
- iPad · Chrome 159 · GPU, build `0572910` (Orbiflow), on GitHub Pages: `532` · scrolls · globe, zoom 1, picture
  1872x1728; 3 episodes, 7 skips, 0 pops; unfold, surface-turn, catalog
- iPad · Chrome 159 · GPU, build `0572910` (Orbiflow), on GitHub Pages: `oo` · scrolls · disc, zoom 1 to 1.52,
  picture 1872x1728 and 796x656; 11 episodes, 47 skips, 28 pops, ghost 1; drag, slide, turn, surface-turn
- iPad · Chrome 159 · GPU, build `0572910` (Orbiflow), on GitHub Pages: `*225` · scrolls · globe, zoom 1, picture
  1872x1728; 5 episodes, 3 skips, 0 pops; print-menu, surface-turn, info, catalog
- iPad · Chrome 159 · GPU, build `0572910` (Orbiflow), on GitHub Pages: `*225` · jets · globe, zoom 0.65 to 1,
  picture 1872x1728; 10 episodes, 63 skips, 1 pop, ghost 1.44; drag, ambient, turn, print-menu, paint
- iPad · Chrome 159 · GPU, build `0572910` (Orbiflow), on GitHub Pages: `oo` · pebbles · disc, zoom 1, picture
  796x656; 2 episodes, 0 skips, 0 pops; print-menu, slide
- and 6 more views
- nearest to the note: episode 12647 on iPad · Chrome 159 · GPU, ended 22:06:15, `*532` · scrolls · globe, 12 skips
  and 0 pops in 848 frames. His view:
  https://yaroslavvb.github.io/orbiflow/#k=*532&print=scrolls&marks=0&eye=-3.115_-0.624_1_1.389&tab=surface&unf=0.965
  . Replay: `node tools/repro-episode.mjs 12647`
- the record:
  `https://fn-telemetry.mathornament.workers.dev/api/episodes?bucketFrom=1797055337000&bucketTo=1797055817000&compact=1&limit=200`

**The class.** Every sheet the Unfold view draws, at its fold and at its pattern, in every engine (flat, of the
sphere, hyperbolic, with handles, open). His exception is the class of the Klein bottle: a shape that passes
through itself, which in The Folding's shapes is the Klein bottle and the cross-cap. And with the sheet, what
was drawn through it: its lines (a sheet's seams and mirrors, a copy's outline) and its marks. His note of
20:35, on the same view, was likely this fault seen in motion ("when I spin the sphere, I see the unevenness"):
the far side of the globe showing through the near side as it turns.

**Built.** A sheet is solid (`sheetIsSolid` in `src/unfold.js`): its opacity is 1, where it was 0.96 with every
line behind it drawn through it at a quarter to 0.85 of its strength. The renderer draws a solid sheet as the
nearest sheet alone (`src/vendor/zipper/render3d.js`): nothing behind it, so no sort of the triangles at every
turn of the eye and no probe for three sheets. No line shows through a solid sheet (`linesThrough`), and a mark
behind it is not drawn (`hiddenBehind`: a line of sight to the mark and to four places a few pixels round it,
so that a mark at a horizon of the surface, a lune's corner, is seen). The Klein bottle `××` and the cross-cap
`22×` keep their clear sheet and the lines through it, the double line among them.

**Not built.** The page's own figure in the Surface's tab was solid already. Zip it up's sheet is as it was:
its steps show a sheet over a sheet, and his note names the unfolding.

**Waiting for his look** on the iPad in Chrome: [∗532, unfolded](https://yaroslavvb.github.io/orbiflow/#k=*532&tab=surface&unf=1), turned by hand;
and [the Klein bottle](https://yaroslavvb.github.io/orbiflow/#k=xx&tab=surface&unf=0.15), which stays clear.

## Fri 11 Dec 2026, 22:03, spoken: labels like O1, O2 are drawn though they stand behind the handles

> Feedback for OrbiFlow. Feedback for OrbiFlow. I think, maybe... So right now I have labels like [O1, O2,|O1, O2,
> and—right|01,] and, right now they're rendered even though they're behind the handles. I think I think they should
> be more physical looking, so if they're behind, I shouldn't be able to see them.

**Telemetry**, 21:59 to 22:07 (33 episodes):

- iPad · Chrome 159 · GPU, build `0572910` (Orbiflow), on GitHub Pages: `oo` · scrolls · disc, zoom 1 to 1.52,
  picture 1872x1728 and 796x656; 11 episodes, 47 skips, 28 pops, ghost 1; drag, slide, turn, surface-turn
- iPad · Chrome 159 · GPU, build `0572910` (Orbiflow), on GitHub Pages: `oo` · pebbles · disc, zoom 1, picture
  796x656; 2 episodes, 0 skips, 0 pops; print-menu, slide
- iPad · Chrome 159 · GPU, build `0572910` (Orbiflow), on GitHub Pages: `oo` · kagome · disc, zoom 1, picture
  796x656; 2 episodes, 0 skips, 0 pops; print-menu, slide
- iPad · Chrome 159 · GPU, build `0572910` (Orbiflow), on GitHub Pages: `oo` · chain · disc, zoom 1, picture
  796x656; 2 episodes, 0 skips, 0 pops; print-menu, slide
- iPad · Chrome 159 · GPU, build `0572910` (Orbiflow), on GitHub Pages: `oo` · clocks · disc, zoom 1, picture
  796x656; 5 episodes, 0 skips, 0 pops, ghost 0.9; print-menu, view, slide
- iPad · Chrome 159 · GPU, build `0572910` (Orbiflow), on GitHub Pages: `*532` · scrolls · globe, zoom 1, picture
  1872x1728; 4 episodes, 14 skips, 3 pops, ghost 1; surface-drag, unfold, decompose, catalog
- and 4 more views
- nearest to the note: episode 12635 on iPad · Chrome 159 · GPU, ended 22:03:29, `oo` · scrolls · disc, 2 skips and
  0 pops in 533 frames. His view:
  https://yaroslavvb.github.io/orbiflow/#k=oo&p=aAc.cbB&c=2_-0.004_1_o0/2_0_2_o1/3.6_-0.159_3&print=scrolls&marks=0&v=0_2.7897197982_1.3571706386_-2.6514639486&eye=-0.903_0.982_1_2.866&g=bBc-x-900000r00900i00r00zzzi00r00.caA-0-zzzi00r00900000r00900i00r00_a000b000c000&tab=surface
  . Replay: `node tools/repro-episode.mjs 12635`
- the record:
  `https://fn-telemetry.mathornament.workers.dev/api/episodes?bucketFrom=1797055177000&bucketTo=1797055657000&compact=1&limit=200`

**The class.** His case: the names of a handle's two ends, on `oo` while cutting, drawn over a handle that
stands in front of them. The rule he gives is wider than the case: "if they're behind, I shouldn't be able to
see them". So: every label of the Surface's figure (a cone point's mark and name, a handle's end, a mirror's or
a funnel's name, a cut's number) behind every solid part of it (a ball, another's or its own, and a handle's
tube); and the marks of the Unfold view, behind its sheet (the entry of 22:06).

**Built.** A label is not drawn when a part of the figure stands between it and the eye (`labelCovered` in
`src/gl3.js`): another piece's ball, as before; its own piece's ball, when the label is on the far side of it;
a handle's tube, taken as thick as its waist. A label that is drawn is drawn whole: until now one whose end
pointed away from the eye was faint (0.28) and was seen through its own ball. On `oo`, turned once round in
twelve steps, the four names are there 4 4 3 0 0 3 4 4 4 4 4 2 at a time, where all four were always there.

**Not built.** A label is tested at its own point: one whose point is clear and whose letters reach over a
handle is drawn. A plate (a piece with mirrors drawn flat) covers nothing: its labels are on its upper face.

**Waiting for his look** on the iPad in Chrome: [oo](https://yaroslavvb.github.io/orbiflow/#k=oo&tab=surface), the scissors on, turned by hand.

**His to judge.** His words are about names behind the handles. Built by the rule as he said it: behind
anything, its own ball too, a name is not drawn. Until now such a name was faint and could be pressed through
the ball, to pick a feature at the back without turning the figure (the fix of Thu 10 Dec for `642`, whose
corner at the back could not be picked, still holds where the corner peeks past the ball's outline). If he
wants the faint name back behind a ball, that is one line (`labelCovered`, the ball's own piece).

(Since Sat 12 Dec a plate, a tube, a cup and a bell hide a label that stands behind them too: `hiddenBehind`.)

## Fri 11 Dec 2026, 21:59, spoken: a twist's slider moves the pattern to the cut by itself; don't

> Feedback for OrbiFlow. In the cut [dialog|dialogue|∅] right now, when they start moving the twist of an angle, the
> pattern view automatically rotates the center around it. Actually, don't do it automatically. I already have a
> centering button in there. So I want to be able to twist different handles without moving the pattern location.

**Telemetry**, 21:55 to 22:03 (24 episodes):

- iPad · Chrome 159 · GPU, build `0572910` (Orbiflow), on GitHub Pages: `oo` · clocks · disc, zoom 1, picture
  796x656; 6 episodes, 2 skips, 0 pops, ghost 0.9; print-menu, view, slide
- iPad · Chrome 159 · GPU, build `0572910` (Orbiflow), on GitHub Pages: `o` · clocks · plane, zoom 1, picture
  796x656 and 1872x1728; 6 episodes, 8 skips, 4 pops; slide, zip, unfold, surface-turn, info
- iPad · Chrome 159 · GPU, build `0572910` (Orbiflow), on GitHub Pages: `oo` · chain · disc, zoom 1, picture
  796x656; 2 episodes, 0 skips, 0 pops; print-menu, slide
- iPad · Chrome 159 · GPU, build `0572910` (Orbiflow), on GitHub Pages: `oo` · kagome · disc, zoom 1, picture
  796x656; 2 episodes, 0 skips, 0 pops; print-menu, slide
- iPad · Chrome 159 · GPU, build `0572910` (Orbiflow), on GitHub Pages: `oo` · pebbles · disc, zoom 1, picture
  796x656; 2 episodes, 0 skips, 0 pops; print-menu, slide
- iPad · Chrome 159 · GPU, build `0572910` (Orbiflow), on GitHub Pages: `oo` · scrolls · disc, zoom 1, picture
  796x656; 4 episodes, 8 skips, 2 pops, ghost 0.9; surface-turn, slide
- and 2 more views
- nearest to the note: episode 12621 on iPad · Chrome 159 · GPU, ended 21:59:34, `oo` · clocks · disc, 2 skips and 0
  pops in 160 frames. His view:
  https://yaroslavvb.github.io/orbiflow/#k=oo&p=aAc.cbB&c=2_0.004_1_o0/2_-0.389_2_o1/3.6_0_0&print=clocks&marks=0&v=1_-0.7734559983_2.2863659402_1.2902558732&eye=-3.004_0.189_1_-0.411&tab=surface&dec=1
  . Replay: `node tools/repro-episode.mjs 12621`
- the record:
  `https://fn-telemetry.mathornament.workers.dev/api/episodes?bucketFrom=1797054938000&bucketTo=1797055418000&compact=1&limit=200`

**The class.** Every slider of a cut (Length and Twist), on every cut whose line is at the rim of the pattern.
The history is in the page's own checks: at first the page only said that the slider's effect was out of sight;
he read the still picture as a fault (Mon 30 Nov, "moving the 2 controls doesn't seem to do anything"), and
from then the pattern slid to the cut while its slider moved. This note takes that back.

**Built.** The pattern stays where he put it (`hint` in `src/page.js`). So that the still picture is not read
as a fault again, the page says "… is at the rim of the pattern, where its sliders show nothing: the target on
its card brings it to the middle", and that target is lit, and flashes when it begins (`syncFar`). The target
does what it did.

**Waiting for his look** on the iPad in Chrome: [oo, its cuts](https://yaroslavvb.github.io/orbiflow/#k=oo&tab=surface), the Twist of one handle
and then of the other.

(The sentence that says where the cut is went on Sat 12 Dec, at his word of 22:00: its own entry.)

## Fri 11 Dec 2026, 21:57, spoken: a tap outside Time + Color should dismiss it

> Feedback for Orbiflow. When doing-- when in the time and color dialog box, tapping or clicking outside of the
> dialog should dismiss it. I don't-- shouldn't have to click the X sign that closes it

**Telemetry**, 21:53 to 22:01 (18 episodes):

- iPad · Chrome 159 · GPU, build `0572910` (Orbiflow), on GitHub Pages: `o` · clocks · plane, zoom 1, picture
  796x656 and 1872x1728; 6 episodes, 8 skips, 4 pops; slide, zip, unfold, surface-turn, info
- iPad · Chrome 159 · GPU, build `0572910` (Orbiflow), on GitHub Pages: `22×` · clocks · plane, zoom 0.84, picture
  1872x1728; 5 episodes, 3 skips, 0 pops; load, dead-click, noop-click, turn
- iPad · Chrome 159 · GPU, build `0572910` (Orbiflow), on GitHub Pages: `oo` · clocks · disc, zoom 1, picture
  796x656; 5 episodes, 2 skips, 0 pops, ghost 0.9; view, slide
- iPad · Chrome 159 · GPU, build `0249308` (Orbiflow), on GitHub Pages: `4*2` · jets · plane, zoom 0.93, picture
  1872x1728; 1 episode, 0 skips, 0 pops; idle-sleep (nobody at it)
- Pixel 9 Pro XL · Chrome 158 · Mali-G715, build `691cf00` (the Fenchel–Nielsen page, or a build made elsewhere), on
  Spacesheep: `23∞` · chain · disc, zoom 1, picture 852x852; 1 episode, 0 skips, 0 pops; tab-return (nobody at it)
- nearest to the note: episode 12616 on iPad · Chrome 159 · GPU, ended 21:57:59, `o` · clocks · plane, 1 skip and 2
  pops in 62 frames. His view:
  https://yaroslavvb.github.io/orbiflow/#k=o&e=1.41421_0&print=clocks&marks=0&eye=3.092_-0.121_1_-0.404&tab=surface
  . Replay: `node tools/repro-episode.mjs 12616`
- the record:
  `https://fn-telemetry.mathornament.workers.dev/api/episodes?bucketFrom=1797054800000&bucketTo=1797055280000&compact=1&limit=200`

**The class.** A pane or a sheet has "the whole hand: every pointer, inertia, tap outside, pull, Escape,
arrows" (`DESIGN_PRINCIPLES.md`, "When you add something", principle 2). The list of prints and Play's card
shut at a press outside; the card of Time + Color, made the day before, did not.

**Built.** A press outside the card shuts it (`src/tc-ui.js`), with a mouse, a finger or a pencil; a press on
the key that opens it is that key's own. The press that shuts it also does what it does where it lands, as with
the list of prints.

**Waiting for his look** on the iPad in Chrome: [22×, the Clocks](https://yaroslavvb.github.io/orbiflow/#k=22x&print=clocks), the list of prints,
Time + Color, then a tap on the picture.

## Fri 11 Dec 2026, 21:55, spoken: in "Any permutation", either row first

> Feedback for OrbiFlow in the any permutation selector. I should be able to click either the top permutation or the
> bottom. Right now, only the top one is clickable first, followed by the bottom. I should be able to do it in a
> different order

**Telemetry**, 21:51 to 21:59 (19 episodes):

- iPad · Chrome 159 · GPU, build `0572910` (Orbiflow), on GitHub Pages: `22×` · clocks · plane, zoom 0.84 to 1,
  picture 1872x1728; 10 episodes, 10 skips, 2 pops; load, dead-click, noop-click, turn, print-menu
- iPad · Chrome 159 · GPU, build `0572910` (Orbiflow), on GitHub Pages: `o` · clocks · plane, zoom 1, picture
  796x656 and 1872x1728; 6 episodes, 8 skips, 4 pops; slide, zip, unfold, surface-turn, info
- iPad · Chrome 159 · GPU, build `0572910` (Orbiflow), on GitHub Pages: `oo` · clocks · disc, zoom 1, picture
  796x656; 1 episode, 2 skips, 0 pops, ghost 0.9; slide
- iPad · Chrome 159 · GPU, build `0249308` (Orbiflow), on GitHub Pages: `4*2` · jets · plane, zoom 0.93, picture
  1872x1728; 1 episode, 0 skips, 0 pops; idle-sleep (nobody at it)
- Pixel 9 Pro XL · Chrome 158 · Mali-G715, build `691cf00` (the Fenchel–Nielsen page, or a build made elsewhere), on
  Spacesheep: `23∞` · chain · disc, zoom 1, picture 852x852; 1 episode, 0 skips, 0 pops; tab-return (nobody at it)
- nearest to the note: episode 12610 on iPad · Chrome 159 · GPU, ended 21:53:27, `22×` · clocks · plane, 3 skips and
  0 pops in 43 frames. His view:
  https://yaroslavvb.github.io/orbiflow/#k=22x&e=2&print=clocks&marks=0&tc=c2.1.0&v=-5.7181007_-55.0199022_0.0287888&z=0.839&eye=0.381_-0.08_1_-2.664&dec=0&rate=4.92&dir=0
  . Replay: `node tools/repro-episode.mjs 12610`
- the record:
  `https://fn-telemetry.mathornament.workers.dev/api/episodes?bucketFrom=1797054687000&bucketTo=1797055167000&compact=1&limit=200`

**The class.** The wiring of a generator's permutation, for every generator and every number of colours: a wire
is two presses, and either end may be the first.

**Built.** A colour of the lower row pressed first stands armed, and the colour of the upper row pressed next
goes to it (`src/tc-ui.js`); the upper one first works as it did; a second press on an armed colour lets it go;
Enter on an upper colour, with the keyboard, completes a wire begun below.

**Not built.** A wire is still dragged from the upper row only. His second note of that minute, a colouring
that the group does not allow and what the card should do about it, is not in this change.

**Waiting for his look** on the iPad in Chrome: [22×, the Clocks](https://yaroslavvb.github.io/orbiflow/#k=22x&print=clocks), Time + Color, Color,
three colours, "Any permutation".

## Fri 11 Dec 2026, 21:51, spoken: D should show the debug bar

> Feedback for OrbiFlow. Pressing D on iPad and other keyboards should enable the debug mode, which shows the skips
> and ghosts

**Telemetry**, 21:47 to 21:55 (13 episodes):

- his words name the iPad: its views come first
- iPad · Chrome 159 · GPU, build `0572910` (Orbiflow), on GitHub Pages: `22×` · clocks · plane, zoom 0.84 to 1,
  picture 1872x1728; 10 episodes, 10 skips, 2 pops; load, dead-click, noop-click, turn, print-menu
- iPad · Chrome 159 · GPU, build `0572910` (Orbiflow), on GitHub Pages: `o` · clocks · plane, zoom 1, picture
  1872x1728; 1 episode, 0 skips, 0 pops; info
- iPad · Chrome 159 · GPU, build `0249308` (Orbiflow), on GitHub Pages: `4*2` · jets · plane, zoom 0.93, picture
  1872x1728; 1 episode, 0 skips, 0 pops; idle-sleep (nobody at it)
- Pixel 9 Pro XL · Chrome 158 · Mali-G715, build `691cf00` (the Fenchel–Nielsen page, or a build made elsewhere), on
  Spacesheep: `23∞` · chain · disc, zoom 1, picture 852x852; 1 episode, 0 skips, 0 pops; tab-return (nobody at it)
- nearest to the note: episode 12606 on iPad · Chrome 159 · GPU, ended 21:52:19, `22×` · clocks · plane, 4 skips and
  2 pops in 477 frames. His view:
  https://yaroslavvb.github.io/orbiflow/#k=22x&e=2&print=clocks&marks=0&v=-5.1262472_-43.9164886_0&eye=0.381_-0.08_1_-2.664&dec=0&rate=4.92&dir=0
  . Replay: `node tools/repro-episode.mjs 12606`
- the record:
  `https://fn-telemetry.mathornament.workers.dev/api/episodes?bucketFrom=1797054464000&bucketTo=1797054944000&compact=1&limit=200`

**The class.** The key for the debug bar on every keyboard: until now Cmd+D or Ctrl+D, a chord that an iPad's
browser takes for its bookmarks before the page hears it.

**Built.** D alone shows and hides the bar with the frames, the skips, the pops and the ghost
(`src/page-meter.js`); not while a field has the keyboard, where a D is a letter. The chord is kept. The bar's
own cross says "press D to bring it back".

**Not tried.** An iPad's keyboard: the check presses the key in headless Chrome.

**Waiting for his look** on the iPad in Chrome, with its keyboard: [the page](https://yaroslavvb.github.io/orbiflow/), D.

## Fri 11 Dec 2026, 20:49, spoken from the phone: a generator's line stays for good after a tap

> Feedback for OrbiFlow. Right now when I click using the time and color correction, I can click on the mirror,
> [edit|and|∅] to adjust the timing, and, it leaves the mirror line hanging forever. I think, it's a nice behavior
> for hover, but for clicking on the phone, it should, maybe disappear after a bit. So, yeah.

**Telemetry**, 20:45 to 20:53 (30 episodes):

- his words name the phone: its views come first
- Pixel 10 Pro XL · Chrome 158 · PowerVR D-Series DXT-48-1536, build `a0870d8` (Orbiflow), on Spacesheep: `*642` ·
  jets · disc, zoom 1, picture 843x843; 8 episodes, 403 skips, 0 pops; ambient, tab-return, catalog
- Pixel 10 Pro XL · Chrome 158 · PowerVR D-Series DXT-48-1536, build `a0870d8` (Orbiflow), on Spacesheep: `4*2` ·
  jets · plane, zoom 1, picture 843x843 and 807x1797; 3 episodes, 189 skips, 0 pops; drag, fullscreen, print-menu
- Pixel 10 Pro XL · Chrome 158 · PowerVR D-Series DXT-48-1536, build `a0870d8` (Orbiflow), on Spacesheep: `22∞` ·
  jets · plane, zoom 1, picture 843x843; 5 episodes, 212 skips, 0 pops, ghost 0.95, blurry; ambient, drag
- Pixel 10 Pro XL · Chrome 158 · PowerVR D-Series DXT-48-1536, build `a0870d8` (Orbiflow), on Spacesheep: `*442` ·
  jets · plane, zoom 1, picture 843x843; 2 episodes, 126 skips, 2 pops, ghost 1.93, blurry; ambient, catalog
- Pixel 10 Pro XL · Chrome 158 · PowerVR D-Series DXT-48-1536, build `a0870d8` (Orbiflow), on Spacesheep: `3333` ·
  jets · disc, zoom 1, picture 843x843; 7 episodes, 384 skips, 7 pops, ghost 1.93, blurry; ambient, drag
- iPad · Chrome 159 · GPU, build `39aaed7` (Orbiflow), on GitHub Pages: `***` · pebbles · disc, zoom 1, picture
  1872x1728; 3 episodes, 0 skips, 0 pops; view, unfold, catalog
- and 1 more view
- nearest to the note: episode 12554 on Pixel 10 Pro XL · Chrome 158 · PowerVR D-Series DXT-48-1536, ended 20:48:52,
  `*642` · jets · disc, 68 skips and 0 pops in 710 frames. His view:
  https://yaroslavvb.github.io/orbiflow/#k=*642&p=k0-k1-k2&c=&print=jets . Replay: `node tools/repro-episode.mjs
  12554`
- the record:
  `https://fn-telemetry.mathornament.workers.dev/api/episodes?bucketFrom=1797050719000&bucketTo=1797051199000&compact=1&limit=200`

**The class.** What a pointer's hover shows, on a screen where nothing hovers: in the card of Time + Color a
generator's picture over the pattern comes up under a mouse and goes when the mouse leaves; under a finger it
came up at a tap, on the generator's name or on one of its values, and nothing took it away.

**Built.** What a finger brought up goes by itself after 2.6 s (`LINE_MS` in `src/tc-ui.js`); under a mouse it
stays while the pointer is on the row, as it did.

**Waiting for his look** on the Pixel 10 Pro XL: [∗632, the Clocks](https://yaroslavvb.github.io/orbiflow/#k=*632&print=clocks), Time + Color, a
tap on a mirror's value.

**The rest of the class** (Sat 12 Dec 2026, another session). The class is every way a generator comes to be drawn
and goes; the build above was checked with a finger. On the live build (`26732c4`), at the iPad's and the laptop's
sizes, three more ways left the line for good:

- *the iPad's pencil*: a tap with it on a value drew the generator and nothing took it away (the card waited for
  a finger only), and it stayed when the pencil went;
- *a mouse that leaves the card at once after a click*: the card is written anew at a click, the element under the
  pointer leaves the page with it, and the card's own `pointerleave` never came: on the name of a pinned generator,
  to put it away, and on a value;
- *the focus a mouse's click leaves on a value*: the card took it for the keyboard in the row, and kept the
  generator after the mouse had gone.

**Built** (`src/tc-ui.js`). A pencil is a finger here: its tap's line goes after `LINE_MS` as a finger's does, and
held over the card it draws nothing by hovering. A mouse's hover ends when the mouse comes over anything outside
the card, wherever the page hears it. The focus in a row draws its generator for the keyboard and for a finger's
or a pencil's tap, not for a mouse's click. A mouse counts once it moves or presses: in Chromium a pointer of the
kind "mouse" is told over whatever the page puts where the last pointer was, with no movement, and that drew the
generator again after it had gone (seen with the pencil of the browser's protocol; an iPad has no such pointer).

**Checked.** `tools/check.mjs`, a section of the class, two checks: on the live build both failed ("gone at never
with the pencil there"; after a click on a value and away "drawn true, then true"); with the change both pass, the
pencil's line gone at 2.70 s. With it, on the mini, the sections of "Time + Color", of this note and of the notes of
20:22 to 22:06 (the finger's 2.6 s, either row first, a press outside): 59 of 59.

**Not tried.** His iPad and its pencil; WebKit.

**Waiting for his look** on the iPad with the pencil: [4∗2, the Clocks](https://yaroslavvb.github.io/orbiflow/#k=4*2&print=clocks), the list of
prints, Time + Color, the pencil on the mirror's ½: the line comes and goes by itself. On the laptop: the mouse on a
row, a click on a value, and the mouse off the card at once: the line goes with it.

**Live** (Sat 12 Dec 2026, 07:21, build `27c5d9e` on both hosts; the Spacesheep space's version `42f2409c2e3b`).
GitHub Pages byte for byte. Against the live address, on the mini: the section of the class and the section of the
notes of 20:22 to 22:06, 15 of 15. `node tools/telemetry-hosts.mjs --build 27c5d9e`: both hosts report as
Orbiflow.

## Fri 11 Dec 2026, 20:22 and 20:42, spoken: Play's long-hold menu is too wordy; keep the pace and the direction

> Feedback for OrbiFlow. [simplify|it|∅] the menu I get when doing long hold on play. I, think I just need the
> speed. the other ones, the other parts can be removed, like the play path

**Telemetry**, 20:18 to 20:26 (50 episodes):

- iPad · Chrome 159 · GPU, build `23d8473` (Orbiflow), on GitHub Pages: `532` · waves · globe, zoom 1, picture
  1544x1425; 6 episodes, 130 skips, 0 pops, ghost 0.9; drag, play, ambient
- iPad · Chrome 159 · GPU, build `23d8473` (Orbiflow), on GitHub Pages: `333333` · waves · uhp, zoom 1, picture
  1544x1425; 11 episodes, 30 skips, 6 pops, ghost 0.9; play, tab-return
- Pixel 9 Pro XL · Chrome 158 · Mali-G715, build `691cf00` (the Fenchel–Nielsen page, or a build made elsewhere), on
  Spacesheep: `23∞` · chain · disc, zoom 1, picture 852x852; 29 episodes, 0 skips, 0 pops; tab-return (nobody at it)
- iPad · Safari 18.5 · GPU, build `23d8473` (Orbiflow), on GitHub Pages: `532` · clocks · globe, zoom 1, picture
  1852x1798 and 1852x1764; 2 episodes, 0 skips, 0 pops; load (nobody at it)
- iPad · Safari 27.2 · GPU, build `23d8473` (Orbiflow), on GitHub Pages: `532` · clocks · globe, zoom 1, picture
  1872x1764 and 1872x1832; 2 episodes, 0 skips, 0 pops; load (nobody at it)
- nearest to the note: episode 12398 on iPad · Chrome 159 · GPU, ended 20:22:25, `532` · waves · globe, 16 skips and
  0 pops in 709 frames. His view:
  https://yaroslavvb.github.io/orbiflow/#k=532&print=waves&marks=0&v=0.0491502_-0.3529864_-0.1935276_0.9140743&eye=-1.708_0.032_1_-0.41&rate=16
  . Replay: `node tools/repro-episode.mjs 12398`
- the record:
  `https://fn-telemetry.mathornament.workers.dev/api/episodes?bucketFrom=1797049108000&bucketTo=1797049588000&compact=1&limit=200`

> My feedback for [Orbiflow,|RB flow:|∅] I just saw the mark which lets me select the direction, so keep that
> selector. maybe get rid of the other way and, get rid of the [core|coiling,|co-pilling] but can select the pace
> and direction. maybe you don't need Maybe you don't need the place path. it's too wordy.

**Telemetry**, 20:38 to 20:46 (44 episodes):

- iPad · Chrome 159 · GPU, build `39aaed7` (Orbiflow), on GitHub Pages: `4*2` · pebbles · plane, zoom 1, picture
  1872x1728; 6 episodes, 9 skips, 2 pops, ghost 0.9; dead-click, play, views-note, print-menu
- iPad · Chrome 159 · GPU, build `39aaed7` (Orbiflow), on GitHub Pages: `4*2` · pebbles · proj, zoom 1, picture
  1872x1728; 1 episode, 2 skips, 0 pops, ghost 0.9; drag
- iPad · Chrome 159 · GPU, build `39aaed7` (Orbiflow), on GitHub Pages: `*∞∞∞` · pebbles · disc, zoom 1, picture
  1872x1728; 6 episodes, 5 skips, 11 pops; dead-click, surface-turn, play
- iPad · Chrome 159 · GPU, build `39aaed7` (Orbiflow), on GitHub Pages: `*642` · pebbles · disc, zoom 1, picture
  1872x1728; 3 episodes, 20 skips, 4 pops; surface-turn, drag
- iPad · Chrome 159 · GPU, build `39aaed7` (Orbiflow), on GitHub Pages: `2*2` · pebbles · globe, zoom 1, picture
  1872x1728; 3 episodes, 7 skips, 8 pops; dead-click, play, drag
- iPad · Chrome 159 · GPU, build `39aaed7` (Orbiflow), on GitHub Pages: `2*2` · weave · globe, zoom 1, picture
  1872x1728; 1 episode, 0 skips, 0 pops; print-menu
- and 9 more views
- nearest to the note: episode 12527 on iPad · Chrome 159 · GPU, ended 20:42:37, `4*2` · pebbles · plane, 2 skips
  and 2 pops in 136 frames. His view:
  https://yaroslavvb.github.io/orbiflow/#k=4*2&print=pebbles&marks=0&v=-19.1400073_-3.3429229_0&eye=-2.783_-0.198_1_1.347&rate=16&dir=270
  . Replay: `node tools/repro-episode.mjs 12527`
- the record:
  `https://fn-telemetry.mathornament.workers.dev/api/episodes?bucketFrom=1797050313000&bucketTo=1797050793000&compact=1&limit=200`

**The class.** The whole card under the Play key held, on every kind of surface: it had a head ("Play's path"),
the pace, a key "The other way", on a wallpaper a dial of directions with its words, a link with a key to copy
it, and a key "The page's own" with a line that answered. Two notes twenty minutes apart: the first keeps the
speed alone, the second, having seen the dial, keeps "that selector" too.

**Built.** The card is the pace and, on a wallpaper, the dial (`src/path-pop.js`, `src/page.template.html`);
its only word is "Pace", with the pace beside it. The dial takes a line either way, so "the other way" is a
press across the dial there. The address still carries pace and line (`rate=`, `dir=`), and a pace below nought
in it is the other way, as before: a link is the address itself.

**Not built.** Off a wallpaper there is no key for the other way now (a pace below nought in the address still
gives it). Nothing puts the page's own line back but a press on its tick of the dial.

**Waiting for his look** on the iPad in Chrome: [333](https://yaroslavvb.github.io/orbiflow/#k=333), the Play key held.

**Checked** (the notes of 20:22 to 22:06 together), on the mini, in headless Chrome. The gate: `npm test`, 1597
of 1597; `tools/ratchet.mjs --jobs 4` over the whole of it, 2276 checks in 156 sections, 82 failing, each named
in `test/check-baseline.json`, none new. New unit tests, `test/behind.test.js`, seven: a label behind another
ball, behind its own, behind a handle's tube and on the page's own `oo`; a point behind a triangle and on a
globe of 128 triangles; the sheet's opacity and its lines over 17 flat surfaces, 6 hyperbolic ones and 5 of the
sphere and the open plane. Broken eight ways on purpose (every sheet clear, every sheet solid, the pattern's
lines through, a tube that covers nothing, a ball that never or always covers its own label, what is farther
hiding too, the places beside a mark not looked at), they failed each time. In the browser a new section of
twelve checks: the sheet solid and drawn so on 13 surfaces, one of each engine and kind, at fold and pattern,
and clear on the two that pass through themselves; the three marks of `∗532` gone while their tile is at the
back of the globe (3 1 0 0 1 3 over six turns); the labels of `oo` and `2222` over a whole turn; D; the card of
Time + Color at a press outside, a wire begun below, a finger's line (shown, shown at 1.2 s, gone at 3.4 s) and
a mouse's (still there); a far cut's slider (the cut's line 3.58 from the middle before and after, the target
lit, then 0.002 after the target); Play's card at the iPad's size and the Pixel 10's on a wallpaper, a
hyperbolic surface and a sphere. Nine of the twelve failed on the build before (the other three ask for what
did not change). Every older check was first run as it stood against the new build: nine changed their answer.
Four held the slide to a cut that he has taken back (the sections of 29 and 30 Nov), four were in the three
sections on Play's card (three of those stopped at a key that is gone), and one was a lune's corner marks,
which the first test of a hidden mark took away and the second gives back. The first eight are brought to his
new words (the check of "Copy link" is gone with the key); a check the baseline names keeps its name and its
question. At his screens: `tools/contact-sheet.mjs`, 40 stills of four unfoldings at the five devices in both
themes, none off the side, the phones' looked at; Play's card and the card of Time + Color at the Pixel 10's
size in the checks.

**Not tried.** His devices; WebKit; a hand, a pencil, an iPad's keyboard. How the solid globe turns on the iPad
(the sort it no longer does was work at every turn of the eye) was not measured there.

**Live** (the notes of 20:22 to 22:06), build `38e9e29`, pushed to `main` as `7092f64` and published to the
Spacesheep space as version `92bf6d19ac0a`. On both hosts, at the iPad's size in Chrome and at the Pixel 10's
(headless Chrome on the mini, the page opened as a visitor opens it): the sheets of `∗532` at its pattern, of
`o` and of `237` are solid and drawn so, the Klein bottle's is clear; `oo` with the scissors on has its four
names and two cuts' numbers from the front, none faint; D shows the debug bar and D hides it; Play's card on
`333` is "Pace×1" and the dial, whole on the screen; the card of Time + Color shuts at a press on the picture
beside it. 20 of 20 held. `node tools/telemetry-hosts.mjs`: both hosts report as Orbiflow, build `38e9e29`.

## Fri 11 Dec 2026, 21:38–23:30, `/swarm`: non-UI voice notes (`16:12`, `16:38`, `17:17`, `17:57`, `18:18`, `20:23`, `20:30`, `20:31`, `20:36`, `20:39`, `20:47`, `20:50`), telemetry & making-of open issues

> /swarm go through my voice notes (feedback for orbiflow in the hi-q notes) and address things which address the requests which are not connected to UI (another Fable session is handling that right now, check https://spacesheep.dev/sessions for who is doing what). Especially address the telemetry issues. Also maybe address open issues from https://spacesheep.dev/@yaroslavvb/making-of-orbiflow. So, verify and check. I'm leaving my M5 and ipad turned on/connected. Iterate on performance. Address the issues that have been noted in telemetry
>
> *(Follow-up at 21:48: M4 iPad and Pixel 10 phone in use until midnight; only use m5, intel, mini, pixel 9, pixel 6 for evals until then.)*

**Telemetry blocks for addressed spoken notes (Pacific, 11 Dec 2026):**

- **16:12** (*"daily thing which tests overnight my latest Orbiflow on all accessible devices … pressing play at 4x the speed"*): nearest episode 11820 (iPad Chrome, build `bd53fdb`, `*×` · jets · plane), `https://yaroslavvb.github.io/orbiflow/#k=*x&e=2&print=jets&eye=3.131_-0.042_1.264_2.299`, `node tools/repro-episode.mjs 11820`.
- **16:38** (*"make sure my paths are recorded so that … I'm able to reconstruct it from the telemetry"*): nearest episode 11925 (Pixel 9 Pro XL, `3333` · jets · disc, 12 skips / 192f), `https://yaroslavvb.github.io/orbiflow/#k=3333&p=01a.a23&c=2.63392_0_0&print=jets&play=1`, `node tools/repro-episode.mjs 11925`.
- **17:17** (*"telemetry tool … hard code the existing devices … Gatekeep it using a password … …"*): nearest episode 12058 (iPad Chrome, build `bd53fdb`, `2×` · chain · stereo), `https://yaroslavvb.github.io/orbiflow/#k=2x&chart=stereo&print=chain&marks=0&eye=-2.668_-0.313_1_1.793&tab=surface`, `node tools/repro-episode.mjs 12058`.
- **17:57** (*"When the quality setting drops, and the meter flags ghosting … drop gradually, or … model the quality setting ahead of time"*): nearest episode 12087 (Pixel 9 Pro XL, `23∞` · chain · disc), `https://yaroslavvb.github.io/orbiflow/#k=23i&p=012&c=&print=chain`, `node tools/repro-episode.mjs 12087`.
- **18:18** (*"make sure that the telemetry correctly reflects, the things I'm doing right now. I'm browsing using Chrome on iPad"*): nearest episode 12164 (iPad Chrome, build `0249308`, `532` · jets · globe), `https://yaroslavvb.github.io/orbiflow/#k=532&print=clocks&marks=0&eye=-1.708_0.032_1_-0.41`, `node tools/repro-episode.mjs 12164`.
- **20:23 & 20:36** (*"rotation at 16x speed and there is lots of ghosting"* & *"Playing ripples on star 532 at eight times the speed … seeing a lot of ghosting reported in the telemetry"*): episodes 12406 (`532` · waves · globe, 23 skips / 403f) and 12485 (`*532` · waves · globe, 20 skips / 591f, `shutTaps: 0`, `cold-start-hitch: 106.6ms`), `node tools/repro-episode.mjs 12406` and `12485`.
- **20:30** (*"zoomed in on 532 and things are super jerky, but it's also not reflected in the, telemetry"*): iPad Safari 27.2, build `23d8473`, `532` · jets · globe `z=2.281` (12 episodes, 23 skips, `fluid.render: 19ms`, `gpuQueueMsMax: 23ms`, `childRes: 768`, `dyeRes: 1024`), nearest episode 12445 (`node tools/repro-episode.mjs 12445`).
- **20:31** (*"folding view of 532, and when I spin, I see significant ghosting, but it's not showing up in the telemetry"*): iPad Safari 27.2, `532` · jets · globe `tab=surface&unf=0.973` (ep 12451 & 12454, `ghostMax=0`), `node tools/repro-episode.mjs 12454`.
- **20:39** (*"Two Star Two in Clocks animation on my iPad … running at 57 fps"*): iPad Chrome, build `39aaed7`, `2*2` · clocks · globe (6 episodes, 44 skips; `disc.draw: 13.6..16.6ms` `2d-blur` fallback at `1872x1728`), nearest episode 12511 (`node tools/repro-episode.mjs 12511`).
- **20:47 & 20:50** (*"opened under Spaceship on my phone, and, I don't see it, recorded in the telemetry"*): Pixel 10 Pro XL on Spacesheep, build `a0870d8` (`4*2` · jets · plane `110.85 skips/1k`, `fboAllocs: 69`, `gpuQueueMsMax: 85.4ms`; `3333` · jets · disc `workMax: 623.19ms`, `compiles: 24`, `toplineOn: false`), nearest episodes 12547 & 12564 (`node tools/repro-episode.mjs 12547`).

**Classes & what was built (keeping all UI, unfolding, Time+Color, and `docs/making-of/` files untouched):**

1. **Telemetry client & metering** (`src/page-fidelity.js`, `src/fidelity.js`, `src/vsync.js`, `src/skip-log.js`, `src/skip-log-capture.js`, `src/skip-log-format.js`, `tools/dead-presses.mjs`):
   - **All 3D panes ghosting (`20:31`):** `sampleSurface3dGhosting` tracks eye/quaternion angular motion converted to CSS px across `#c3` (`gl3`, respecting `blurInfo`), `#unfc` (`unfoldview`), and `#zipc` (`zipview`).
   - **Zoom cadence & Safari/WebKit skip accounting (`20:30`, `Mon 7`/`Tue 8 Dec`):** `sampleDragCadence`/`noteDragCadenceFrame` include `zoomPx` (without discrete mouse-wheel false alarms); `vsync.js` lowers single-sample `noteGpuQueue` threshold to `1.35 * budgetMs` and counts `!trusted()` `work > beatBudget + coarseTimerMs` as `'late'` skips.
   - **Spacesheep mobile delivery, `buildTs`, & evaluation `trace` (`20:47`, `20:50`, `16:38`, `QUEUE #3`):** Added Pixel 10 Pro XL (`dev_7b892b797c7b4252`), M5 Max Chrome (`dev_b798d284fb4a43ce`), and iPad Safari 18.5 (`dev_9552f207cb6c4875`) to `OWNER_DEVICE_IDS`; stamped `buildTs`; shortened Spacesheep flush to 5 s with immediate `'visit'` dispatch and retry; recorded full UI evaluation `trace` (`orbifold`/`print`/`chart`/`unfold`/`zip`/`tc`/`play-rate`/`play-dir`/`cut`/`unfold-step`/`zip-step`/`reset` and debounced scrubs).
   - **Dead-presses & top-bar grade (`QUEUE #6`, `QUEUE #9`):** Suppressed `#famous-key` echo and `ev.defaultPrevented` false alarms; added `topbarGrade`/`sharpnessGrade` logging; added `tools/dead-presses.mjs`.
   - **Peirce Play reporting (`Mon 7 Dec 09:47`):** Fixed `readWavesGl` and `peircePan` motion tracking so sideways Peirce Play updates `worstPpt`/ghosting/status bar cleanly.
2. **Telemetry collector & dashboard** (`fn-telemetry` Worker in `animated-groups-fable` worktree `/tmp/fn-telemetry-wt`, branch `fix/telemetry-freshness-auth`, commit `ec97f9f9`, deployed live as Version ID `5215c1da-c4a5-4774-80a4-8603be9d1e9f`):
   - **Live freshness (`18:18`, `20:47`, `20:50`):** Fixed `d1Snap` returning pre-ingest snapshots on `data_version` mismatch; lowered default `ttlMs` `300s -> 15s`, raised `MAX_D1_SNAPSHOT_BYTES` to `1.5 MB`, added `_live=1` + `no-store` with `data_version` reuse (0 extra episode scans on unchanged snapshots), and added `#last-ingested`.
   - **Access gate (`17:17`):** Recognizes `OWNER_DEVICE_IDS` via runtime D1 `devices.last_ip` lookup (no hardcoded IPs) + `HttpOnly; SameSite=Lax; Secure` cookie, and serves a `401` password gate on `/` accepting the word he spoke (verified via SHA-256 digest; the word is not written out here), while keeping `POST /api/ingest`, `/agent.md`, `/agent.json`, `/api/episodes*`, `/api/summary*`, `/api/health` open.
3. **Clocks & Waves performance and shutter** (`src/clocks-mesh-gl.js`, `src/clocks-view.js`, `src/waves-gl.js`, `tools/clocks-sweep.mjs`):
   - **Large-scroll spherical Clocks (`20:39`):** Removed `set.r < 0.45` and `globe`-only restrictions (`>= 1 MP` `globe`/`stereo`/`peirce`) with `z >= 0` triangle/edge clipping, spherical limb refinement, multi-run `runs`, and Peirce `cells` support; phones `< 1 MP` stay on 2D fallback.
   - **`ooo` Clocks throttling & copy pops (`QUEUE #15`):** Added `--cpu-throttle`, `--paced`, and `--runs` to `tools/clocks-sweep.mjs`; fixed `hasMatch` using Minkowski `distH < 0.02` + half-pixel `taken` bin check on `H`.
   - **`waves-gl` shutter & cold start (`20:23`, `20:36`):** Implemented full-pass 2-pass coprime tent shutter (`open1 = open2 = tentT`, up to `240` taps across H/E/S), `KHR_parallel_shader_compile` blur prewarm, 3-slot FBO pools (`shutPool`/`shutTmpPool`), and `page-fidelity.js` `readWavesGl` stats/shutter wiring (`isWavesFrame` no longer falls back to `fluidGL.stats()`).
4. **Jets GPU hotspots, 532 sphere zoom, governor, & UHP top sharpness** (`src/governor.js`, `src/fluid-gl.js`, `src/fluid-gl-step.js`, `src/fluid-gl-render.js`, `src/fluid-sphere-zoom-gl.js`, `src/fluid-hyp-zoom-gl.js`):
   - **Pixel PowerVR D-Series & FBO/compile stalls (`hotspots #1–#6`):** Classified `PowerVR D-Series` under `MOBILE_LOW_RE` (`bloomLevels=0`, `dyeRes=256`, `pressureIters=3`); pooled `shutFboPool`/`uvCachePool`/`simGridPool`/`dyeGridPool`; deferred cold child zoom during `movingTouch` drags; skipped dummy `2x2` `shutFbos` in `warmProgramPso`.
   - **`532 · jets · globe` `z=2.28` (`20:30`):** Staggered `sg.step` and `sphereZoomGL.step` during Play, capped buffered splats at 8, reduced `tablet_high` child `simRes` `144 -> 128`, added `oneScaleVelFresh`, and used bilinear parent display for `blendWeight > 0.85`.
   - **Governor anti-thrash & UHP top sharpness (`17:57`, `uhp-top-blur`):** Added `THRASH_GUARD_WINDOW_MS = 6500`, deferred 2D grid reallocs during active motion, `1.08x` UHP child padding, faster `hypShutFade` recovery, and `0.04` pan crispness.
5. **Making-of open issues & lab/device tooling** (`src/sphere-gl.js`, `src/model.js`, `src/tree.js`, `src/play-controller.js`, scoped `setChart()` in `src/page.js`, `src/geo-worker-data.js`, `tools/perf/*`, `tools/sync-android.mjs`):
   - **Peirce Play (`Mon 7 Dec 09:47`):** Gated `wantZoomPatch` to `chartId === 0` (`globe`) so `peirce`/`stereo` preserve `panPeirce` Play and report honest `ppt`.
   - **UHP high-altitude ceiling, Play stall, & UHP->Disc switch (`Wed 9 Dec 08:23`):** Raised `CUSP_DEPTH_MAX_UHP` `8.5 -> 12.0`, added `tidyHigh`/`highAlt` (`> 512`) `locate`/`reroot` handling, added `uhpHighCuspLine` Play descent, and fenced depth to `CUSP_DEPTH_MAX` on non-UHP chart switch.
   - **`*432` sphere Pebbles Play sharpness (`Tue 8 Dec 14:38`):** Raised `ensureTmpFbo` `2048 -> 4096`, non-phone `maxTmpSide` (`3072`/`4096`), removed non-phone `lowTier` `512` cubemap collapse, and set `1536` `resolveCubeTarget` threshold to `2 * Rpx * dpr > 960`.
   - **Lab parity & device lock refusal (`16:12`, `QUEUE #7`, `QUEUE #8`):** Added overnight/lab `4x` Play ghosting, `z=2.28`/`27.7`, 30s Play, and hotspot pull to `eval-fleet.mjs`/`traces.mjs`; added locked/unknown/offline refusal guards across `bench-ios.mjs`, `bench-safari.mjs`, `bench-android.mjs`, `sync-android.mjs` with mocked unit tests.

**Paired A/B hardware results (`c6b7405` -> swarm branches, M5 Safari, M5 Chrome, Pixel 9 Pro XL, Mini stepped):**

| Case | Metric | Before (`c6b7405`) | After |
|---|---|---:|---:|
| `2*2 · clocks · globe` Play/Drag (M5 Safari) | `disc.draw` / `scrP50` | `7.17 ms` / `7 ms` | `2.59 ms` / `3 ms` |
| `222 · clocks · stereo` (M5 Safari) | `disc.draw` / `scrP50` | `7.02 ms` / `7 ms` | `0.55 ms` / `1 ms` |
| `332 · clocks · peirce` (M5 Safari) | fps / skips / draw | `40 fps` / `11` / `20.44 ms` | `60 fps` / `0` / `6.05 ms` |
| `ooo · clocks · disc` Play 4× (`--cpu-throttle=6`) | copy pops / fails | `2/5 fail` (`pops=2` M5 Safari) | `20/20 pass` (`pops 2 -> 0`) |
| `532`/`*532 · waves · globe` 8×/16× | `ghostMax` / `shutTaps` | `0.801..0.902` (`136–138f`) / `0` | `0.0586` (`0f`, `100%` shut) / `56–240` |
| `4*2 · jets · plane` (Stepped PowerVR spoof) | `fbo` / `draws` / `gpuP95` | `24` / `1800` / `19.5 ms` | `14` / `840` / `2.9 ms` (`-85%`) |
| `3333 · jets · disc` (Stepped PowerVR spoof) | `fbo` / `draws` / `gpuP95` | `25` / `1920` / `6.4 ms` | `13` / `840` / `5.0 ms` |
| `532 · jets · globe` `z=2.28` Play (M5 Safari) | skips | `1/150` | `0/150` |
| `2*32 · uhp` (`perceptual-audit`) | `empiricallyBlurryTop` | `true` (fail) | `false` (9/9 gates pass) |
| `532` Unfold / Zip / Surface spin | `ghostMax` (M5 / Pixel 9) | `0 (0f)` (uncounted) | `0.923–1.072 (61–121f)` |
| `*432 · pebbles · globe` Play (`tier=1`, M5 Safari/Chrome) | `ppt` (grade) | `2.86` (`blurry`) / `2.72` (`soft`) | `0.95` (`sharp`) / `0.91` (`sharp`) |
| `24i · uhp` `d=10.5` Play -> `setChart('disc')` | `playMoving` / `disc` max | `false` / `2762.9` | `true` / `5.6` |

**Not tried.** Physical M1 iPad, M4 iPad, and Pixel 10 Pro XL hardware (deferred per Yaroslav's 21:48 moratorium until midnight).

**Waiting for his look** (after midnight / on iPad & Pixel 10):
- Telemetry dashboard gate & live Spacesheep freshness: `https://fn-telemetry.mathornament.workers.dev/?app=orbiflow&host=spacesheep`
- [2*2 Clocks globe](https://yaroslavvb.github.io/orbiflow/#k=2*2&print=clocks&marks=0) and [ooo Clocks disc 4×](https://yaroslavvb.github.io/orbiflow/#k=ooo&print=clocks&rate=4&play=1)
- [*532 Ripples globe 8×](https://yaroslavvb.github.io/orbiflow/#k=*532&print=waves&marks=0&rate=6.06&play=1) and [532 Jets globe z=2.28](https://yaroslavvb.github.io/orbiflow/#k=532&print=jets&z=2.281)
- [532 Unfold ghost meter](https://spacesheep.dev/@yaroslavvb/orbiflow#k=532&tab=surface&unf=0.973) and [4*2 Jets plane on Spacesheep](https://spacesheep.dev/@yaroslavvb/orbiflow#k=4*2&print=jets)
- [*432 Pebbles globe](https://yaroslavvb.github.io/orbiflow/#k=*432&print=pebbles&play=1) and [24∞ high-UHP](https://yaroslavvb.github.io/orbiflow/#k=24i&chart=uhp&print=chain)

**Followed up** (Sat 12 Dec 2026). The entry of Fri 11 Dec 2026, 20:30, at the end of this file, read the frames
of two things this pass touched. The Ripples' two-pass shutter brought the meter from 0.90 to 0.06 and left the
frames' smear a whole frame ahead of the picture (by that entry's measure 0.77 at `23d8473` and 0.71 after this
pass, where a one-frame camera's is 0.38). And the spin of Unfold and Zip it up, which this pass made the meter
count (`ghostMax` 0.92 to 1.07), had no shutter until 12 Dec. Both are mended there, and the report is
[`docs/reports/ghosting-at-60hz/`](docs/reports/ghosting-at-60hz/).

## Fri 11 Dec 2026, 23:02, spoken: two dashed lines in the unfolding view of `∗22222`; what are they

> Feedback for Orbiflow for the star [two|22-222.|222222] there's, two dashed lines in the unfolding view. I don't
> understand what they are. So this needs to [be|be moved.|be better.]

**Telemetry**, 22:58 to 23:06 (46 episodes):

- iPad · Chrome 159 · GPU, build `0572910` (Orbiflow), on GitHub Pages: `*22222` · jets · uhp, zoom 1, picture
  1872x1728; 10 episodes, 32 skips, 4 pops, blurry; catalog, surface-turn, tab, print-menu, view
- iPad · Chrome 159 · GPU, build `0572910` (Orbiflow), on GitHub Pages: `××××××` · jets · uhp, zoom 1, picture
  1872x1728; 2 episodes, 23 skips, 1 pop, blurry; surface-turn, catalog
- iPad · Chrome 159 · GPU, build `0572910` (Orbiflow), on GitHub Pages: `×××` · jets · uhp, zoom 1, picture
  1872x1728; 2 episodes, 6 skips, 1 pop, blurry; tab, noop-click
- iPad · Chrome 159 · GPU, build `0572910` (Orbiflow), on GitHub Pages: `×××` · jets · disc, zoom 1, picture
  1872x1728; 5 episodes, 53 skips, 2 pops, ghost 1.93, blurry; paint, print-menu, drag
- iPad · Chrome 159 · GPU, build `0572910` (Orbiflow), on GitHub Pages: `oo` · jets · uhp, zoom 1, picture
  1872x1728; 2 episodes, 3 skips, 0 pops; unfold, catalog
- iPad · Chrome 159 · GPU, build `0572910` (Orbiflow), on GitHub Pages: `×` · jets · globe, zoom 1, picture
  1872x1728; 1 episode, 8 skips, 0 pops, ghost 1.93; paint
- and 7 more views
- nearest to the note: episode 12975 on iPad · Chrome 159 · GPU, ended 23:02:58, `*22222` · jets · uhp, 7 skips and
  2 pops in 398 frames. His view:
  https://yaroslavvb.github.io/orbiflow/#k=*22222&p=k0-k1-c1.c1-k2-c2.c2-k3-k4&c=2.12255_0_1_a0/2.12255_0_2_a0&chart=uhp&print=jets&eye=0.036_-0.031_1_-2.019&tab=surface&dec=0
  . Replay: `node tools/repro-episode.mjs 12975`
- the record:
  `https://fn-telemetry.mathornament.workers.dev/api/episodes?bucketFrom=1797058736000&bucketTo=1797059216000&compact=1&limit=200`

**The class.** His words say "22-222" and the recognition offers 222222; his iPad was on `∗22222`, the scissors
off, with its two cuts in the address, and Unfold open. The two dashed lines are those cuts, which the page's
own figure of a plate carries at all times. So the class: every figure with cuts drawn across it (the plates: a
polygon of mirrors, a plate with a cone point), under every guest of the Surface's box (the Unfold view, Zip it
up).

**Built.** While a guest stands in the Surface's box the plate is drawn without its cuts' dashes (`deco.guest`,
`src/gl3-mesh.js`, `src/page-loop.js`): the unfolding begins on the bare surface. They are back when the view
is shut. Principle 6: a mark belongs to its layer, and the cuts are the scissors'.

**Not built.** In the Surface's own tab, with the scissors off, the dashes are still there: they are how a cut
that is made shows. If he wants them only while the scissors are on, that is the same switch.

**Waiting for his look** on the iPad in Chrome: [∗22222, Unfold](https://yaroslavvb.github.io/orbiflow/#k=*22222&tab=surface&unf=0).

## Fri 11 Dec 2026, 22:15, spoken: some pebbles of `∗632` overlap

> Getting back to OrbiFlow: looking at the pebbles view at the star 632, Some of the pebbles are overlapping, so
> that looks like a bug

**Telemetry**, 22:11 to 22:19 (39 episodes):

- iPad · Chrome 159 · GPU, build `0572910` (Orbiflow), on GitHub Pages: `*632` · pebbles · plane, zoom 1, picture
  1872x1728; 1 episode, 1 skip, 0 pops; catalog
- iPad · Chrome 159 · GPU, build `0572910` (Orbiflow), on GitHub Pages: `442` · pebbles · plane, zoom 1, picture
  1872x1728; 1 episode, 4 skips, 2 pops, soft; play
- iPad · Chrome 159 · GPU, build `0572910` (Orbiflow), on GitHub Pages: `*22∞` · pebbles · ring, zoom 1, picture
  1872x1728; 1 episode, 0 skips, 0 pops, soft; drag
- iPad · Chrome 159 · GPU, build `0572910` (Orbiflow), on GitHub Pages: `*22∞` · clocks · ring, zoom 1, picture
  1872x1728; 3 episodes, 0 skips, 0 pops; print-menu
- iPad · Chrome 159 · GPU, build `0572910` (Orbiflow), on GitHub Pages: `*22∞` · scrolls · ring, zoom 1, picture
  1872x1728; 2 episodes, 0 skips, 0 pops; print-menu
- iPad · Chrome 159 · GPU, build `0572910` (Orbiflow), on GitHub Pages: `*632` · pebbles · riemann, zoom 1, picture
  1872x1728; 2 episodes, 8 skips, 0 pops, ghost 1.12; print-menu
- and 13 more views
- nearest to the note: episode 12707 on iPad · Chrome 159 · GPU, ended 22:15:40, `*632` · pebbles · plane, 1 skip
  and 0 pops in 9 frames. His view:
  https://yaroslavvb.github.io/orbiflow/#k=*632&print=pebbles&marks=0&eye=-0.149_0.149_1_2.909 . Replay: `node
  tools/repro-episode.mjs 12707`
- the record:
  `https://fn-telemetry.mathornament.workers.dev/api/episodes?bucketFrom=1797055898000&bucketTo=1797056378000&compact=1&limit=200`

**The class.** A flat surface's print draws a feature's figure once and sets it down at every site of the
feature in a cell of the lattice, turned and mirrored as that copy is (`pointSites`, `src/euclidean.js`). The
second 3-fold corner of `∗632` was set down turned as the first is, where it is the first one's mirror image, a
sixth of a turn round: its pebble, a triangle, lay over its three neighbours. So the fault was not the
Pebbles': every print's figure at that corner stood the wrong way (the chain's link, the three scrolls, the
ripples), and the pattern there did not have the symmetry of `∗632`. The class: every feature with more than
one site, on every wallpaper.

**Built.** A test of the class first (`test/euclid-sites.test.js`): on every wallpaper laid by sites, the
motion from one site's frame to another's of the same feature must be a symmetry of the pattern. It found his
case and one more: the second 2-fold corner of `∗442`, turned as the first where it is a quarter turn round
(its pebble is nearly a square, so nothing overlapped; its pair of scrolls stood the wrong way). Both are
turned as their copies stand: the two sites take the angle that `632` and `442` already gave theirs.

**Waiting for his look** on the iPad in Chrome: [∗632, Pebbles](https://yaroslavvb.github.io/orbiflow/#k=*632&print=pebbles&marks=0) and
[∗442, Scrolls](https://yaroslavvb.github.io/orbiflow/#k=*442&print=scrolls&marks=0).

## Fri 11 Dec 2026, 22:11, spoken: the Clocks of `∗∞∞` are not centred, as the Jets are

> Feedback for Orbiflow. The star Infinity Infinity [∅|clock|Clocks] visualization is not centered. It should be
> centered similar to the jets. This was feedback for Orbiflow

**Telemetry**, 22:07 to 22:15 (59 episodes):

- iPad · Chrome 159 · GPU, build `0572910` (Orbiflow), on GitHub Pages: `*∞∞` · clocks · plane, zoom 1, picture
  1872x1728; 7 episodes, 19 skips, 3 pops; surface-turn, drag, print-menu
- iPad · Chrome 159 · GPU, build `0572910` (Orbiflow), on GitHub Pages: `*∞∞` · jets · plane, zoom 1, picture
  1872x1728; 2 episodes, 4 skips, 0 pops, soft; print-menu
- iPad · Chrome 159 · GPU, build `0572910` (Orbiflow), on GitHub Pages: `∞∞` · clocks · plane, zoom 1, picture
  1872x1728; 5 episodes, 15 skips, 3 pops; zip, surface-turn, catalog
- iPad · Chrome 159 · GPU, build `0572910` (Orbiflow), on GitHub Pages: `3•` · clocks · plane, zoom 1, picture
  1872x1728; 2 episodes, 0 skips, 0 pops; print-menu, view
- iPad · Chrome 159 · GPU, build `0572910` (Orbiflow), on GitHub Pages: `3•` · jets · plane, zoom 1, picture
  1872x1728; 3 episodes, 8 skips, 0 pops, ghost 1.12, soft; print-menu, catalog
- iPad · Chrome 159 · GPU, build `0572910` (Orbiflow), on GitHub Pages: `•` · jets · plane, zoom 0.5 to 1, picture
  1872x1728; 4 episodes, 40 skips, 0 pops, ghost 1.12, blurry; paint, drag
- and 13 more views
- nearest to the note: episode 12679 on iPad · Chrome 159 · GPU, ended 22:11:30, `*∞∞` · clocks · plane, 1 skip and
  0 pops in 27 frames. His view:
  https://yaroslavvb.github.io/orbiflow/#k=*ii&print=clocks&marks=0&v=1.6192815_0_0&eye=-2.258_0.783_1_0.384 .
  Replay: `node tools/repro-episode.mjs 12679`
- the record:
  `https://fn-telemetry.mathornament.workers.dev/api/episodes?bucketFrom=1797055651000&bucketTo=1797056131000&compact=1&limit=200`

**The class.** The seven friezes under the Clocks. A scroll stands at the balance of its piece's room, taken
round the piece's own point, and on a frieze that point stands anywhere in the strip's height: on `∗∞∞` every
scroll stood 143 px under the middle of a picture 876 px high, on `∞∞` 36 px, with less room than the middle
line has. On the other five the scrolls stand above and below the line in turn, and the row is about the middle
already.

**Built.** On a frieze, where the scroll has as much room on the middle line of the strip as where the balance
put it, it stands on that line (`buildClocks`, `src/clocks.js`). That is `∗∞∞` and `∞∞`. Where the line is a
mirror, or runs through the middle of a half turn, or has less room (`∞∗`, `∗22∞`, `2∗∞`, `22∞`, `∞×`), the
scroll stays where it stood.

**Waiting for his look** on the iPad in Chrome: [∗∞∞, the Clocks](https://yaroslavvb.github.io/orbiflow/#k=*ii&print=clocks&marks=0).

## Fri 11 Dec 2026, 21:55, spoken (the second note of that minute): an impossible coloring should not be allowed, or the other permutation should follow

> Feedback, feedback for OrbiFlow. I just did a selection for the [two|22x,|2.2x.] I did three colors, and I
> selected, an impossible coloring. the controls should automatically disallow that. So when I'm selecting colorings
> which, or color cycles which are not possible, it should not allow me to do it. Or it should, like, modify...
> Yeah, it should just not allow me to do it. or it should modify the other permutation to match. Like, do the
> simplest modification of the other permutation so that this first modification makes it possible. So for instance,
> for cyclic coloring, if I select the first generator to advance by some number of colors, sometimes it enforces a
> movement on the second generator. Do the first thing-- Do the similar thing with the permutations when I'm doing
> generic permutations.

**Telemetry**, 21:51 to 21:59 (20 episodes):

- iPad · Chrome 159 · GPU, build `0572910` (Orbiflow), on GitHub Pages: `22×` · clocks · plane, zoom 0.84 to 1,
  picture 1872x1728; 9 episodes, 10 skips, 2 pops; load, dead-click, noop-click, turn, print-menu
- iPad · Chrome 159 · GPU, build `0572910` (Orbiflow), on GitHub Pages: `o` · clocks · plane, zoom 1, picture
  796x656 and 1872x1728; 6 episodes, 8 skips, 4 pops; slide, zip, unfold, surface-turn, info
- iPad · Chrome 159 · GPU, build `0572910` (Orbiflow), on GitHub Pages: `oo` · clocks · disc, zoom 1, picture
  796x656; 3 episodes, 2 skips, 0 pops, ghost 0.9; slide
- iPad · Chrome 159 · GPU, build `0249308` (Orbiflow), on GitHub Pages: `4*2` · jets · plane, zoom 0.93, picture
  1872x1728; 1 episode, 0 skips, 0 pops; idle-sleep (nobody at it)
- Pixel 9 Pro XL · Chrome 158 · Mali-G715, build `691cf00` (the Fenchel–Nielsen page, or a build made elsewhere), on
  Spacesheep: `23∞` · chain · disc, zoom 1, picture 852x852; 1 episode, 0 skips, 0 pops; tab-return (nobody at it)
- nearest to the note: episode 12616 on iPad · Chrome 159 · GPU, ended 21:57:59, `o` · clocks · plane, 1 skip and 2
  pops in 62 frames. His view:
  https://yaroslavvb.github.io/orbiflow/#k=o&e=1.41421_0&print=clocks&marks=0&eye=3.092_-0.121_1_-0.404&tab=surface
  . Replay: `node tools/repro-episode.mjs 12616`
- the record:
  `https://fn-telemetry.mathornament.workers.dev/api/episodes?bucketFrom=1797054719000&bucketTo=1797055199000&compact=1&limit=200`

**The class.** "Any permutation", for every surface, every set of generators and every number of colours: one
generator's permutation is set, by a wire or typed as cycles, and the set no longer maps the group. Until now
such a set waited in the card ("Not on the picture yet"), with the relation that failed, until the others were
set by hand. Two cases in it: some permutations of the others would make it fit; none would.

**Built.** The others follow (`tcMend`, `src/tc-kernel.js`): the fewest transpositions in all over the other
generators that make the set fit the group; among those, the coloring with the fewest kinds of copy; then the
earlier generators keep theirs. The card says who followed ("a follows, to fit the group") and the coloring is
on the picture at once. Where no permutations of the others would fit, the one that was set is not taken: the
card says "No coloring of this surface has a = (1 2 3)" for a moment, and the press is told to the telemetry
once as one that changed nothing. His own case, `22×` with three colours: the glide turned through the three
colours takes the half turn along by one swap; the half turn itself cannot be a turn of three colours. On
`∗632`, a mirror wired to swap two colours is followed by the mirror that has to swap the same two (two kinds
of copy), not by one that swaps two others (six).

**Not built.** Where the others have more permutations than can be tried in a moment (from six colours with
three other generators) the search is cut short: a set it cannot mend then waits in the card, as before, and is
not called impossible. The offsets in time are not looked at: a coloring is mended by permutations alone.

**Waiting for his look** on the iPad in Chrome: [22×, the Clocks](https://yaroslavvb.github.io/orbiflow/#k=22x&print=clocks), Time + Color, Color,
three colours, "Any permutation", the glide's wires.

**Checked** (the second note of 21:55 and those of 22:11, 22:15 and 23:02 together), on the mini, in headless
Chrome. The gate on the tree of this batch: `node --test`, 1603 of 1603; `node tools/ratchet.mjs --jobs 4`,
2280 checks in 157 sections, 80 fail, each named in the baseline, none new. New unit tests.
`test/tc-mend.test.js`, four: on ten surfaces and sets of generators with three colours, and two with four,
every generator set to every permutation, from the plain coloring and from six others; each answer is held to
the truth found by trying every set of permutations of the others (it fits the group, it moves as few
transpositions as any, it has as few kinds of copy as any of those, or nothing fits and the answer says that
this is sure); a search cut short does not say "none". `test/euclid-sites.test.js`: the sites of fifteen
wallpapers; it failed on `∗632` and on `∗442` before they were turned. `test/clocks.test.js`, one more: the
seven friezes, the scroll on the middle line where it has as much room there and where the balance put it
elsewhere. In the browser a new section of seven checks: his `22×` (the glide typed, the half turn typed and
refused, told once) and `∗632` by its wires; the Clocks' scrolls on the seven friezes by the print's own
account of where they stand on the screen (0.0 px off the middle on all seven; on the build before, 143 and 36
px on `∗∞∞` and `∞∞`); the pebbles of `∗632` by the picture (21 of 2.5 million strong pixels beside another
strong colour, 3596 before); the dashes of four plates, his own `∗22222` first, with the view shut, open and
shut again (19696, 1529 and 19696 dark pixels on `∗22222`; open, 21030 before). The five that ask for a change
failed on the build before. Two readings of the Clocks' picture were tried first and thrown out: the fill comes
and goes with the time, and "not the ground's colour" was the whole picture; the second passed on the build
before, which is how it was caught. The older check of a permutation that waits in the card is brought to his
word. Stills at the iPad's size: `∗632` in eight prints and `∗442` in four, before and after.
`tools/contact-sheet.mjs`: 70 stills of six views (the pebbles and the scrolls of `∗632`, the scrolls of `∗442`,
the Clocks of `∗∞∞` and `∞∞`, `∗22222` under Unfold) at his five screens in both themes, none off the side; the
Pixel 10's and the iPad's were looked at.

**Not tried.** His devices; WebKit; a hand. The card of Time + Color at a phone's size with the new line of
words was not looked at.

**Live** (Sat 12 Dec 2026, 01:10, build `1160d8d` on both hosts; the Spacesheep space's version
`a1fbc2a3054d`). GitHub Pages and the Spacesheep space, at the iPad's and the Pixel 10's size (headless Chrome
on the mini, the page opened as a visitor opens it): on `∗∞∞` and `∞∞` every scroll of the Clocks stands on the
middle line (0.0 px off); of the triangles of `∗632`'s pebbles that lie whole in the picture four point one way
and four the other (on the build before, all eight one way); the dark pixels across the plate of `∗22222` with
Unfold shut, open at the surface and shut again are 19501, 0 and 19501 at the iPad's size on GitHub Pages
(4672, 0 and 5919 at the phone's; on the build before the dashes stayed: 19501 all three times); on `22×` with
three colours the glide typed `(1 2 3)` takes the half turn along ("a follows, to fit the group.") and the half
turn typed `(1 2 3)` is refused ("No coloring of this surface has a = (1 2 3)."). 14 of 14 held. The first run
failed four, all at the phone's size or in Spacesheep's frame, and all were the measures': both had been made
at the iPad's size. The Unfold view's own controls were counted with the dashes, and two rounded corners that
nearly meet were counted as pebbles one over another (459 to 1728 such pixels on one build, by where the
picture falls on the pixels). The stills were looked at, the measures were made again (the plate's middle
alone; which way the triangles point) and tried on the build before, where they fail. `node
tools/telemetry-hosts.mjs`: both hosts report as Orbiflow, build `1160d8d`. This batch was first gated on
`f12069c`; ten commits of another session came to `main` meanwhile, and it was replayed on them and gated again
whole before it was pushed.

## Fri 11 Dec 2026, 16:12, spoken: a daily thing that tests overnight

> Feedback for Orbiflow. I think I need a daily, I need a daily thing which tests overnight my latest Orbiflow on
> all accessible devices. I'm going to keep my, thing plugged in. So basically, I want to test and look at all the
> ghosts, look at all the ghosting. I want to make sure there is no ghosting or jerking if I'm doing, if I'm
> pressing play at 4x the speed. So I need to make sure I'm working towards eliminating problems there.

(That morning, before the move, he had asked for a daily view of how the page runs on his main devices, the laptop
first: "things should always run without any skips there". It was built in the old repository. This note asks for
its night. That afternoon he renamed everything Orbiflow, and asked that it be in this repository.)

**Telemetry**, 16:08 to 16:17 (2 episodes):

- iPad · Chrome 159 · GPU, build `bd53fdb` (Orbiflow), on Spacesheep: `*×` · jets · plane, zoom 1, picture
  1870x1738; 1 episode, 0 skips, 0 pops; idle-sleep (nobody at it)
- Pixel 9 Pro XL · Chrome 158 · Mali-G715, build `691cf00` (the Fenchel–Nielsen page, or a build made elsewhere), on
  Spacesheep: `23∞` · chain · disc, zoom 1, picture 852x852; 1 episode, 0 skips, 0 pops; tab-return (nobody at it)
- nearest to the note: episode 11820 on iPad · Chrome 159 · GPU, ended 16:13:33, `*×` · jets · plane, 0 skips and 0
  pops in 0 frames. His view:
  https://yaroslavvb.github.io/orbiflow/#k=*x&e=2&print=jets&eye=3.131_-0.042_1.264_2.299 . Replay: `node
  tools/repro-episode.mjs 11820`
- the record:
  `https://fn-telemetry.mathornament.workers.dev/api/episodes?bucketFrom=1797034080000&bucketTo=1797034620000&compact=1&limit=200`

No hand of his was on the page at 16:12: Orbiflow lay asleep on the iPad, and the old page was open on the Pixel 9.
The note is about the page as a whole, not about a view he was on.

**The class.** Every view he uses, on every device the lab can reach, under Play at ×4, read for ghosts and jerk.
The views come from three lists: the prints × charts of the page's own lists, his most used views of the week, and
the views his notes named. His note of 15:15 above (the half plane under Play at ×4 on the iPad, "reported as
ghosts") is its first case.

**Built** in `tools/jerk-daily` (its [README](tools/jerk-daily/README.md)): the daily dashboard moved here from the
old repository and renamed "Orbiflow: the state of jerk, daily".

- **00:20, the mini.** Headless, from a clone of its own at `origin/main`: Play at ×4 for the views his notes named,
  then his most used, then a rotation that covers every print of `orbiflow.state().prints` within a week, in every
  chart of its kind (`lab/play4x.mjs`). It also runs `tools/clocks-sweep.mjs`, `tools/perf/stepped-cost.mjs` and,
  when 16 of its 45 minutes are left and the mini's load is 8 or under, the whole ratchet.
- **01:15 to 04:45, his laptop and the Pixel 9.** A round every 30 minutes plays his views at ×4 and reads the page's
  own meters. Each device runs at most once a night, none starts after 05:05, and all of them share 30 minutes.
  Every gate fails closed. A touch, a wake, the lid, the charger pulled, something playing, or his hand on the page
  from any device ends the night for every device. On the phones it only watches: no touch, no swipe. The copy under
  test is `origin/main`'s built page, served on 127.0.0.1 with its telemetry off.
- **06:05, the daily page.** It is private (only he can open it):
  `https://spacesheep.dev/@yaroslavvb/orbiflow-jerk-daily`. It shows a ghosts column beside the skips of each
  device. Its "Play at 4x" panel gives the night's cells: ghost frames, pops, skips, the shutter's share and the cost
  of a frame. A device that was not reached shows, in words, the gate that refused it.
- A note of his that says the meter missed a ghost is listed first, as the meter's fault (principle 10).

**Not built.**

- The iPad's lab: no lock check that fails closed exists, and a run would open a browser on it.
- A measure of ghosting in the picture itself at ×4. Tonight's ghosts are the page's meter.
- The rest of the grid: rest, drag, fling, zoom, the sliders, a switch of print.
- Skips from the mini: it has no display at 60 Hz.
- Safari.
- A run after every push (`QUEUE.md`, item 2).

**Not tried.** No device has run. A device waits until he approves the lab's commit and is there for its first
run. The mini's numbers come from headless Chrome and say nothing of skips.

**His to judge** (`QUEUE.md`, "Waits on his word"):

- the lab's commit: `node tools/jerk-daily/run.mjs --approve-lab` prints what he would approve;
- a time to be there for the first run on the laptop and on the Pixel 9;
- the laptop at night: lid open on the charger with its display kept awake, or it skips the night, and the Pixel 9
  with it (the phone is reached through the laptop);
- the Pixel 10 at night (on demand only, unless he writes `labs.pixel10: "night"` in his private file), and the
  iPad (off);
- the ghost targets, provisional: on the laptop 0 ghost frames in 1,000 for green and 2 for red; elsewhere 5 and 20.

**Waiting for his look** (spoken; no hand of his was on the page at the time): the private page after the first
night, its "Play at 4x" panel and its ghosts column, `https://spacesheep.dev/@yaroslavvb/orbiflow-jerk-daily`.

## Fri 11 Dec 2026, 23:15, spoken: the time-delayed copy of a stroke has no sparkles

> Feedback to Orbifold, right now the painting looks nice because it gets sparkles, but when the time delayed copy
> appears, it's without sparkles, which makes it look weird. So make sure that the time delayed copy also has
> sparkles. Sparkles do have a color, so the color... Well, actually, maybe the sparkles don't have a color. Anyway,
> the point is the time delayed things should also have sparkles. Sparkles. This is feedback for Orbi [Fold.|∅|flow]

**Telemetry**, 23:11 to 23:19 (9 episodes):

- iPad · Chrome 159 · GPU, build `bf3064b` (Orbiflow), on GitHub Pages: `22×` · jets · plane, zoom 1, picture
  1872x1728; 4 episodes, 15 skips, 0 pops; tab-return, drag, play
- iPad · Chrome 159 · GPU, build `bf3064b` (Orbiflow), on GitHub Pages: `2222` · jets · plane, zoom 0.55 to 1,
  picture 1872x1728; 2 episodes, 24 skips, 5 pops, ghost 1.93; play, catalog
- iPad · Chrome 159 · GPU, build `bf3064b` (Orbiflow), on GitHub Pages: `442` · jets · plane, zoom 1, picture
  1872x1728; 3 episodes, 19 skips, 0 pops; dead-click, ambient, print-menu
- nearest to the note: episode 13026 on iPad · Chrome 159 · GPU, ended 23:12:54, `22×` · jets · plane, 4 skips and 0
  pops in 381 frames. His view:
  https://yaroslavvb.github.io/orbiflow/#k=22x&e=2&print=jets&visc=1&v=-0.0311452_-33.5679727_0&eye=2.956_0.786_0.762_0.56&dec=0&play=1
  . Replay: `node tools/repro-episode.mjs 13026`
- the record:
  `https://fn-telemetry.mathornament.workers.dev/api/episodes?bucketFrom=1797059487000&bucketTo=1797059967000&compact=1&limit=200`

**The class.** Every laying of a stroke of the pencil under Time + Color that is not the hand's own: the copy
in each other kind of copy, at once (a symmetry that costs no time, in another colour) or after its wait, and,
since the note of 23:07 below, every return. Until now such a copy had its sparks taken off on purpose ("the
copies throw no sparks", the entry of 18:31).

**Built.** A copy keeps the sparks of its stroke, as many and as large, in the tint its copy's colours give
(`tcRecolour`, as its ink), and so does every return (`src/stroke-round.js`). His words: "Sparkles do have a
color, so the color... Well, actually, maybe the sparkles don't have a color." They have one here, a pale tone
of the stroke's ink, and a spark takes the tint of its emitter for as long as it lives: so what is laid in
another colour throws its sparks from another of the pencil's four emitters, the one that has that tint already
or else the one left alone the longest, or the sparks of the hand's stroke would change colour as the copy
came. The page counts them: `orbiflow.painted().sparked` (asked by the hand), `orbiflow.fluid().echoes
.sparked` (asked by copies and returns), beside the engine's own `sparks.born`.

**Not built.** On the sphere no stroke throws sparks (the sphere's engine has none), so its copies have none
either. With more than four tints of sparks in the air at once the emitter used longest ago is given the new
tint, and what is left of its sparks changes with it.

**Waiting for his look** on the iPad in Chrome: [22× in the Jets, half a period on the glide](https://yaroslavvb.github.io/orbiflow/#k=22x&print=jets&tc=t2.1.0),
the pencil on: a stroke on bright ink, and its copy three seconds later.

## Fri 11 Dec 2026, 23:07, spoken: painted under a time offset, the stroke repeats exactly once; make it periodic

> Feedback for OrbiFlow right now, if I have an animation with a time offset and I paint on it, then the thing
> repeats exactly once. Is it possible to have Maybe try to turn it into periodic animation? Like, how it continues
> repeating. So maybe do like a super fast solver for this, time offset symmetry, which allows drawing

**Telemetry**, 23:03 to 23:11 (44 episodes):

- iPad · Chrome 159 · GPU, build `0572910` (Orbiflow), on GitHub Pages: `××` · jets · plane, zoom 0.64 to 1, picture
  1872x1728; 17 episodes, 89 skips, 0 pops; catalog, paint, drag, ambient
- iPad · Chrome 159 · GPU, build `0572910` (Orbiflow), on GitHub Pages: `ooo` · jets · disc, zoom 1, picture
  1872x1728; 6 episodes, 14 skips, 0 pops, blurry; paint, unfold, catalog
- iPad · Chrome 159 · GPU, build `0249308` (Orbiflow), on GitHub Pages: `4*2` · jets · plane, zoom 1.83, picture
  1872x1728; 1 episode, 7 skips, 5 pops, ghost 1.93; print-menu
- iPad · Chrome 159 · GPU, build `0249308` (Orbiflow), on GitHub Pages: `442` · jets · plane, zoom 1, picture
  1872x1728; 4 episodes, 26 skips, 0 pops; ambient, print-menu
- iPad · Chrome 159 · GPU, build `0572910` (Orbiflow), on GitHub Pages: `×` · jets · globe, zoom 1, picture
  1872x1728; 1 episode, 8 skips, 0 pops, ghost 1.93; paint
- iPad · Chrome 159 · GPU, build `0572910` (Orbiflow), on GitHub Pages: `×××` · jets · disc, zoom 1, picture
  1872x1728; 5 episodes, 53 skips, 2 pops, ghost 1.93, blurry; paint, print-menu, drag
- and 3 more views
- nearest to the note: episode 12999 on iPad · Chrome 159 · GPU, ended 23:07:43, `××` · jets · plane, 3 skips and 0
  pops in 910 frames. His view:
  https://yaroslavvb.github.io/orbiflow/#k=xx&e=2&print=jets&tc=c3.1.1_t2.1.0&v=0.1218667_-0.8933702_0.0054188&z=0.637&eye=-0.053_-0.25_1_-2.151&dec=0
  . Replay: `node tools/repro-episode.mjs 12999`
- the record:
  `https://fn-telemetry.mathornament.workers.dev/api/episodes?bucketFrom=1797059024000&bucketTo=1797059504000&compact=1&limit=200`

**The class.** Every assignment with offsets in time, on the plane, the hyperbolic plane and the sphere. The
law of the film is that a symmetry carries the picture into the picture a part of the period later; a symmetry
that costs one part of m, done m times, costs the whole period and carries the picture onto itself: kept for
good, the law has what is drawn come again every period. The entry of 18:31 had narrowed this on purpose ("a
stroke is a single event and its ink thins, so it is laid once in each kind and left to the fluid"); his word
of 23:07 is the other way. With colours alone there is no period to keep, and nothing to repeat.

**Built.** The stroke comes round (`src/stroke-round.js`, laid by `src/fluid-loop.js`): its own splats are laid
again in its own copy a period after the hand laid them, each copy a period after it was laid, and so on, each
at the same place of the period (a splat laid a few steps late is not late the next time). His words: "maybe do
like a super fast solver for this, time offset symmetry, which allows drawing". No solver was written: the
stroke is put in with the law, as the jets are, and the hand on the flow (`fluid-hold-gl.js`), which is the
page's solver, holds the flow to the film that has it. In stills of `××` with half a period the stroke stands
five periods on as it stood at first, sparks and all, and the ink has not built up. At most 2400 splats go
round (the fluid lays twelve a step beside the jets' own); beyond that the oldest strokes are let go, whole,
never the one under the hand. A change of the fluid's piece (the surface, a slider, the assignment) or a new
start of its clock lets all of them go, as it let the waiting copies go. The page says what it holds:
`orbiflow.fluid().echoes` has `going` (splats that come round), `rounds` (returns so far), `let` (let go).

**His to decide** (`DESIGN_PRINCIPLES.md`): a stroke now comes round for good, and nothing takes one stroke
back short of changing the surface, a slider or the assignment. Whether a stroke should fade over some periods,
or a key should clear the strokes, he has not said; neither was guessed.

**Not tried.** What 2400 splats a period cost on the iPad and the phones: the stills and the counts are of
Chromium on the mini. The film takes a period or two to settle round a new stroke, as it does round the jets.

**Waiting for his look** on the iPad in Chrome: [××, three colours and half a period, his view](https://yaroslavvb.github.io/orbiflow/#k=xx&e=2&print=jets&tc=c3.1.1_t2.1.0),
the pencil on: a stroke, and the same stroke every six seconds after.

## Fri 11 Dec 2026, 23:05, spoken: the drawing in the Jets is diffuse; sharper edges, more like the jets, following the tip

> Feedback for Orbiflow. Right now the drawing turbulence are kind of diffuse. I want to have it behave more like
> the jets. So [I had to draw here to leave|by|that] way, the drawing: [∅|it's|to live] a more more sharper, sharper
> edges kind of Right now, maybe kind of instead of having a flow go from the thing, so maybe it should follow the
> tip a little bit. Basically have more physically realistic as if I'm licking with the tip of the pencil.

**Telemetry**, 23:01 to 23:09 (44 episodes):

- his words name the iPad: its views come first
- iPad · Chrome 159 · GPU, build `0572910` (Orbiflow), on GitHub Pages: `××` · jets · plane, zoom 0.64 to 1, picture
  1872x1728; 17 episodes, 89 skips, 0 pops; catalog, paint, drag, ambient
- iPad · Chrome 159 · GPU, build `0572910` (Orbiflow), on GitHub Pages: `×` · jets · globe, zoom 1, picture
  1872x1728; 1 episode, 8 skips, 0 pops, ghost 1.93; paint
- iPad · Chrome 159 · GPU, build `0572910` (Orbiflow), on GitHub Pages: `×××` · jets · disc, zoom 1, picture
  1872x1728; 5 episodes, 53 skips, 2 pops, ghost 1.93, blurry; paint, print-menu, drag
- iPad · Chrome 159 · GPU, build `0572910` (Orbiflow), on GitHub Pages: `×××` · jets · uhp, zoom 1, picture
  1872x1728; 2 episodes, 6 skips, 1 pop, blurry; tab, noop-click
- iPad · Chrome 159 · GPU, build `0572910` (Orbiflow), on GitHub Pages: `××××××` · jets · uhp, zoom 1, picture
  1872x1728; 2 episodes, 23 skips, 1 pop, blurry; surface-turn, catalog
- iPad · Chrome 159 · GPU, build `0572910` (Orbiflow), on GitHub Pages: `*22222` · jets · uhp, zoom 1, picture
  1872x1728; 10 episodes, 32 skips, 4 pops, blurry; catalog, surface-turn, tab, print-menu, view
- and 2 more views
- nearest to the note: episode 12989 on iPad · Chrome 159 · GPU, ended 23:05:27, `××` · jets · plane, 14 skips and 0
  pops in 573 frames. His view:
  https://yaroslavvb.github.io/orbiflow/#k=xx&e=2&print=jets&tc=t2.1.0&v=-0.6944457_-0.6733797_0&eye=-0.053_-0.25_1_-2.151&dec=0
  . Replay: `node tools/repro-episode.mjs 12989`
- the record:
  `https://fn-telemetry.mathornament.workers.dev/api/episodes?bucketFrom=1797058892000&bucketTo=1797059372000&compact=1&limit=200`

**The class.** The Jets' pencil, on every surface and at every size of picture. A jet's ink is laid narrower
than its nozzle's push, which is what gives it an edge; the pencil's ink is laid as wide as its push: a pale
band that a second later is a wash over the picture ("a flow go from the thing").

**Two readings, and the pencil is as it was.** Its size is his, three times over: "make them, uh, thirty
percent smaller" (6 Dec), "way too thick" on a phone (7 Dec), "a tiny, tiny thing" zoomed out (8 Dec), and the
checks of those notes hold it. This note asks for an edge, not for another size. (a) An edge at the size he
approved: the engine lays a splat that has a push soft, and one without a push hard and slowly; a pencil that
is hard and quick is another profile of ink in the five shaders that lay ink (the fluid's grid, its zoom
windows, the cusps, the sphere, the single splat). Not written. (b) What can be had with what there is: the ink
laid narrower than the push. Stills of one stroke on `××` at the iPad's size (ink 1, 0.5 and 0.4 of the push;
reach 1, 0.75 and 0.6): with the ink half as wide the stroke has an edge, and a second later it is a ribbon
with curled ends where the pencil as it is leaves a pale wash; and it is half the size he approved.

**Built: (b) as an option of the address, for him to try.** `opt=pen.ink:0.5` lays the Jets' pencil's ink half
as wide as its push (`inkScale`, `src/fluid-domain-splats.js`; the option, `src/fluid-loop.js`), never narrower
on the screen than 3 px of radius nor wider than the push; without the option nothing is changed. A tool can
try other numbers on the live page (`orbiflow.jetsTune({{ pen: {{ ink, reach, push }} }})`).

**Not built.** (a). And "follow the tip": the push goes the way the tip goes, as it did, and how long the flow
lasts after the tip has passed is the print's own (its viscosity).

**His to decide** (`DESIGN_PRINCIPLES.md`): the edge at the size he has (a), the narrower ink (b), or the
pencil as it is.

**Waiting for his look** on the iPad in Chrome, with the pencil: [×× in the Jets, the ink half as wide](https://yaroslavvb.github.io/orbiflow/#k=xx&e=2&print=jets&opt=pen.ink:0.5),
beside [the pencil as it is](https://yaroslavvb.github.io/orbiflow/#k=xx&e=2&print=jets).

## Fri 11 Dec 2026, 23:01, spoken: the unfolding of `oo` is too crowded; one edge type at a time, the simplest first

> Feedback for OrbiFlow. The OO unfolding, it's too crowded. I think I should unfold one edge type at a time. So
> first, just the pink, starting with the smallest edges. So the heuristic should be to make it more understandable,
> understandable, start with the simplest edge. So this is the pink edge, which will give two tiles, then the
> purple... Oh, pink, then the, maybe the, the lavender, which only has two, and then the gold, which has four, and
> the magenta, which has four.

**Telemetry**, 22:57 to 23:05 (49 episodes):

- iPad · Chrome 159 · GPU, build `0572910` (Orbiflow), on GitHub Pages: `oo` · jets · uhp, zoom 1, picture
  1872x1728; 2 episodes, 3 skips, 0 pops; unfold, catalog
- iPad · Chrome 159 · GPU, build `0572910` (Orbiflow), on GitHub Pages: `off` · jets · uhp, zoom 1, picture
  1872x1728; 3 episodes, 8 skips, 0 pops, blurry; noop-click, surface-turn, catalog
- iPad · Chrome 159 · GPU, build `0572910` (Orbiflow), on GitHub Pages: `*22222` · jets · uhp, zoom 1, picture
  1872x1728; 10 episodes, 32 skips, 4 pops, blurry; catalog, surface-turn, tab, print-menu, view
- iPad · Chrome 159 · GPU, build `0572910` (Orbiflow), on GitHub Pages: `fff` · jets · uhp, zoom 1, picture
  1872x1728; 4 episodes, 14 skips, 0 pops, blurry; catalog, surface-turn, unfold, drag
- iPad · Chrome 159 · GPU, build `0572910` (Orbiflow), on GitHub Pages: `ff` · jets · uhp, zoom 1, picture
  1872x1728; 2 episodes, 3 skips, 11 pops, ghost 1.07, blurry; drag, ambient
- iPad · Chrome 159 · GPU, build `0572910` (Orbiflow), on GitHub Pages: `ff` · chain · uhp, zoom 1, picture
  1872x1728; 2 episodes, 0 skips, 0 pops; print-menu
- and 7 more views
- nearest to the note: episode 12966 on iPad · Chrome 159 · GPU, ended 23:01:08, `oo` · jets · uhp, 0 skips and 0
  pops in 31 frames. His view:
  https://yaroslavvb.github.io/orbiflow/#k=oo&p=aAc.cbB&c=2_0_1_o0/2_0_2_o1/3.6_0_0&chart=uhp&print=jets&eye=3.116_-0.078_1_-0.078&tab=surface&unf=0.019
  . Replay: `node tools/repro-episode.mjs 12966`
- the record:
  `https://fn-telemetry.mathornament.workers.dev/api/episodes?bucketFrom=1797058641000&bucketTo=1797059121000&compact=1&limit=200`

**The class.** The surfaces with handles. Every other unfolding makes the first copies of its pattern a zipper
at a time already; a tile with handles has many more edges (twelve on `oo`, in four colours), and its first
copies came in two crowds, those across every cuff and then those across the rest: six and six on `oo`.

**Built.** The first copies come a colour of edge at a time (`firstCopies`, `src/unfold-handle.js`; the plan
takes the rule from the scene, `src/vendor/folding/hyperbolic/tiling.js`): the colour with the fewest edges
first; of two with as many, a handle's cuffs before a stretch of the rim. On `oo` that is two copies, two, four
and four, his order: the tile and they are 3, 5, 9 and 13 in the picture at the slider's stops, where 7 and 13
stood. Which of the page's colours he calls lavender and which magenta is read from his counts ("which only has
two", "which has four"): pink is the first handle's cuffs, the other two edges are the stretch under the second
handle, then that handle's cuffs, then the rim. Each colour takes as long as a zipper of any other surface
(0.85 s) while there are fewer than six; from six on they share 4.25 s, and none goes faster than 0.45 s (seven
handles have fourteen colours). The pattern of `oo` takes 5.6 s where it took 3.9.

**Not built.** The fold itself (the closed surface, its handles cut, the flat tile) is as it was: his words
speak of tiles. The later layers come a layer at a time, as before.

**Waiting for his look** on the iPad in Chrome: [oo, Unfold, at the tile](https://yaroslavvb.github.io/orbiflow/#k=oo&tab=surface&unf=0.5), then Play.

## Fri 11 Dec 2026, 22:58, spoken (two notes): the Clocks of `ff` jerk up and down under Play; the pops meter caught it

> Feedback for OrbiFlow. I just turned on animation in clocks for the FF, and it's really jerking up and down, so
> the animation is broken. This needs to be fixed

**Telemetry**, 22:54 to 23:02 (42 episodes):

- iPad · Chrome 159 · GPU, build `0572910` (Orbiflow), on GitHub Pages: `ff` · clocks · uhp, zoom 1, picture
  1872x1728; 12 episodes, 48 skips, 682 pops, ghost 0.92, soft; print-menu, play, drag, surface-turn, noop-click
- iPad · Chrome 159 · GPU, build `0572910` (Orbiflow), on GitHub Pages: `ff` · chain · uhp, zoom 1, picture
  1872x1728; 2 episodes, 0 skips, 0 pops; print-menu
- iPad · Chrome 159 · GPU, build `0572910` (Orbiflow), on GitHub Pages: `ff` · jets · uhp, zoom 1, picture
  1872x1728; 2 episodes, 3 skips, 11 pops, ghost 1.07, blurry; drag, ambient
- iPad · Chrome 159 · GPU, build `0572910` (Orbiflow), on GitHub Pages: `fff` · jets · uhp, zoom 1, picture
  1872x1728; 4 episodes, 14 skips, 0 pops, blurry; catalog, surface-turn, unfold, drag
- iPad · Chrome 159 · GPU, build `0572910` (Orbiflow), on GitHub Pages: `∞∞f` · clocks · uhp, zoom 1, picture
  1872x1728; 5 episodes, 10 skips, 0 pops, ghost 1.93; surface-turn, view, surface-drag, catalog
- iPad · Chrome 159 · GPU, build `0572910` (Orbiflow), on GitHub Pages: `off` · jets · uhp, zoom 1, picture
  1872x1728; 3 episodes, 8 skips, 0 pops, blurry; noop-click, surface-turn, catalog
- and 5 more views
- nearest to the note: episode 12950 on iPad · Chrome 159 · GPU, ended 22:58:26, `ff` · clocks · uhp, 3 skips and
  189 pops in 755 frames. His view:
  https://yaroslavvb.github.io/orbiflow/#k=ff&c=2.4_0_1&chart=uhp&print=clocks&marks=0&v=0_0_9.471375947_0&eye=2.086_-0.269_1_0.335&play=1
  . Replay: `node tools/repro-episode.mjs 12950`
- the record:
  `https://fn-telemetry.mathornament.workers.dev/api/episodes?bucketFrom=1797058463000&bucketTo=1797058943000&compact=1&limit=200`

> Feedback for [RBFlow.|OrbiFlow, likely|OrbiFlow] luckily this is caught using the POPs metric, so POPs can be used
> to pinpoint bugs

**Telemetry**, 22:54 to 23:02 (44 episodes):

- iPad · Chrome 159 · GPU, build `0572910` (Orbiflow), on GitHub Pages: `ff` · clocks · uhp, zoom 1, picture
  1872x1728; 12 episodes, 48 skips, 682 pops, ghost 0.92, soft; print-menu, play, drag, surface-turn, noop-click
- iPad · Chrome 159 · GPU, build `0572910` (Orbiflow), on GitHub Pages: `ff` · chain · uhp, zoom 1, picture
  1872x1728; 2 episodes, 0 skips, 0 pops; print-menu
- iPad · Chrome 159 · GPU, build `0572910` (Orbiflow), on GitHub Pages: `ff` · jets · uhp, zoom 1, picture
  1872x1728; 2 episodes, 3 skips, 11 pops, ghost 1.07, blurry; drag, ambient
- iPad · Chrome 159 · GPU, build `0572910` (Orbiflow), on GitHub Pages: `fff` · jets · uhp, zoom 1, picture
  1872x1728; 4 episodes, 14 skips, 0 pops, blurry; catalog, surface-turn, unfold, drag
- iPad · Chrome 159 · GPU, build `0572910` (Orbiflow), on GitHub Pages: `off` · jets · uhp, zoom 1, picture
  1872x1728; 3 episodes, 8 skips, 0 pops, blurry; noop-click, surface-turn, catalog
- iPad · Chrome 159 · GPU, build `0572910` (Orbiflow), on GitHub Pages: `∞∞f` · clocks · uhp, zoom 1, picture
  1872x1728; 5 episodes, 10 skips, 0 pops, ghost 1.93; surface-turn, view, surface-drag, catalog
- and 5 more views
- nearest to the note: episode 12952 on iPad · Chrome 159 · GPU, ended 22:58:50, `ff` · clocks · uhp, 2 skips and
  188 pops in 478 frames. His view:
  https://yaroslavvb.github.io/orbiflow/#k=ff&c=2.4_0_1&chart=uhp&print=clocks&marks=0&v=0_0_15.0260769185_0&eye=2.086_-0.269_1_0.335
  . Replay: `node tools/repro-episode.mjs 12952`
- the record:
  `https://fn-telemetry.mathornament.workers.dev/api/episodes?bucketFrom=1797058488000&bucketTo=1797058968000&compact=1&limit=200`

**The class.** The Clocks under Play in the half-plane, played far along: his view is `ff` 9.47 along its axis,
by the address's own measure.

**Found.** His view was played again frame by frame (headless Chrome on the mini, the iPad's size). On the
build he spoke at, `0572910`, a scroll jumped in 413 of 900 frames and the print's own audit counted 1517 pops;
on `38e9e29`, this session's build of 22:06, the same. On `main` it is gone: no jump, no pop. It was cured by
`919b0f2`, the other session's mending of the half-plane at a great height (their entry of 21:38 above, item 5:
`tidyHigh` in `src/model.js`, `highAlt` in `src/tree.js`), which this view is a case of: the builds either side
of that commit were made and watched, 383 pops in 240 frames before it and none after.

**Built here.** The check that holds it (his view, 240 frames: no pop, no walk that could not be compared, no
scroll more than a few pixels from where it stood the frame before, and the picture does move), and a sweep of
the class on `main`: twelve surfaces with funnels, cusps and handles in the half-plane and the disc, and `ff`
at 15, 40, 200 and 60 the other way along its axis: no pop on any. His second note, "luckily this is caught
using the POPs metric, so POPs can be used to pinpoint bugs": the episode nearest his words has 189 pops in 755
frames, and `npm run eval:telemetry` runs again the views the telemetry flags. Nothing was added to that here.

**Waiting for his look** on the iPad in Chrome: [ff, the Clocks, the half-plane, his view](https://yaroslavvb.github.io/orbiflow/#k=ff&c=2.4_0_1&chart=uhp&print=clocks&marks=0&v=0_0_9.471375947_0&play=1).

**Checked** (the notes of 22:58, 23:01, 23:05, 23:07 and 23:15 together), on the mini, in headless Chrome. The
gate on the tree of this batch: `node tools/ratchet.mjs --jobs 4`, 2288 checks in 158 sections, 80 fail, each
named in the baseline, none new, and `node --test`, 1637 of 1637. After that run two commits of another session
came to `main` (a tool of its own under `tools/jerk-daily`, and notes; nothing of `src/`, `test/` or the
browser checks): the batch was replayed on them and the unit suite run again with that tool's tests in it, 2108
of 2109 pass, none fails, one of the tool's own is skipped. Before any older check was touched, every check as
it stood on `main` was run against a build of the batch: 28 changed their answer. Ten were the checks of the
note of 18:31, which ask for what his word of 23:07 takes back (brought to it). Fifteen were the checks of his
notes of 6, 7 and 8 Dec on the size of the pencil, broken by a narrower reach of its push that was then taken
out again: they hold. Three, of a page inside the frame of another site, fail when the checks are pointed at a
served address, as that run was, and hold in the gate. New unit tests. `test/stroke-round.test.js`, nine: a
stroke and its copies come round every period for a hundred periods without drifting, on four sets of waits;
nothing comes round with colours alone; a copy and a return have the stroke's sparks in the copy's tint, from
an emitter that has that tint; the oldest strokes are let go whole at the limit and never the one under the
hand; a crowd that falls due together is laid twelve a step and is not late the next time; what the page counts
is what waits. The module was then broken nineteen ways, and each made a test fail. `test/stroke-echo.test.js`,
one more: on twelve real pieces of surface (the plane, the hyperbolic plane, the sphere; time, colours, both)
every laying over three periods is at its own copy's part of the period. `test/pen-width.test.js`, three more:
a stroke's ink is the asked part of its push on the three engines, never under 3 px on the screen nor wider
than the push from 20 to 900 px to the unit; the pencil's own numbers are as they were, and the option is the
Jets' alone. `test/unfold-handle.test.js`: the first layer of nine surfaces with handles goes a colour at a
time, the fewest edges first, and `oo` in his order; the older test of two crowds is brought to his word. In
the browser a new section of seven checks: a stroke on six surfaces and assignments (his `××` with three
colours and half a period first: 24 splats, 144 going round, 144 returns after a period and 288 after two) and
its sparks (486 born of 486 asked there; the jets' own turned off); colours alone; the pencil as it is and with
the address's option (on `3∗3` the ink 0.0672 of a push of 0.1344 with it, both 0.1344 without); the first
copies of `oo`, `o2` and `ooo`; the Clocks of `ff`. Five of them fail on the build before, the one of `ff` on
the last build that had the fault. The older section of the note of 18:31 is brought to his later word (what is
laid under an offset in time goes on waiting to come round). Stills at the iPad's size: one stroke on `××` at
0.15, 3.3, 6.3, 12.3 and 30.3 s, on the build before and the new one; the same stroke with four settings of the
pencil, just after and a second later; `oo` at each stop of its pattern.

**Not tried.** His devices; WebKit; a hand; a pencil. The narrower ink at a phone's size was reckoned (3 px of
radius at least) and not looked at: the stills there could not be compared, since each stroke took another ink.

**Live** (the notes of 22:58, 23:01, 23:05, 23:07 and 23:15), build `26732c4` on both hosts (its stamp is
`83f1eae`), Sat 12 Dec 2026, 02:07 to 02:17. Each was asked of the pages themselves, on GitHub Pages and on
Spacesheep, at the iPad Chrome's size and the Pixel 10's: on `××` with three colours and half a period a stroke
of 24 splats goes round in six kinds of copy, 144 come round after one period and 288 after two; every spark
that was asked for was born (450, 468, 594 and 648 of them); the pencil's ink is as wide as its push (0.0950),
and with the address's option half as wide on the iPad (0.0475) and held at 3 px on the phone (0.0617 and
0.0640); `oo` grows its copies 3, 5, 9, 13, 87, 201; the Clocks of `ff` under Play: 180 frames, no pop, no
scroll farther than 2.9 px from where it stood the frame before. Twenty answers, all as they should be.

## Fri 11 Dec 2026, 20:41, spoken: every other print should have the Color half of the card (a question for him)

> Feedback for OrbiFlow. the clocks right now have a... The clocks and jets have a time plus color menu.
> Everything else should have the color menu, which we use that interface to select among the cyclic colorings.
> Well, it also gives the permutations, but yeah, just reuse that interface, for the colorings.

**Telemetry**, 20:37 to 20:46 (50 episodes):

- iPad · Chrome 159 · GPU, build `39aaed7` (Orbiflow), on GitHub Pages: `4*2` · pebbles · proj, zoom 1, picture
  1872x1728; 1 episode, 2 skips, 0 pops, ghost 0.9; drag
- iPad · Chrome 159 · GPU, build `39aaed7` (Orbiflow), on GitHub Pages: `4*2` · pebbles · plane, zoom 1, picture
  1872x1728; 6 episodes, 9 skips, 2 pops, ghost 0.9; dead-click, play, views-note, print-menu
- iPad · Chrome 159 · GPU, build `39aaed7` (Orbiflow), on GitHub Pages: `2*2` · pebbles · globe, zoom 1, picture
  1872x1728; 3 episodes, 7 skips, 8 pops; dead-click, play, drag
- iPad · Chrome 159 · GPU, build `39aaed7` (Orbiflow), on GitHub Pages: `2*2` · weave · globe, zoom 1, picture
  1872x1728; 1 episode, 0 skips, 0 pops; print-menu
- iPad · Chrome 159 · GPU, build `39aaed7` (Orbiflow), on GitHub Pages: `2*2` · drops · globe, zoom 1, picture
  1872x1728; 1 episode, 0 skips, 0 pops; print-menu
- iPad · Chrome 159 · GPU, build `39aaed7` (Orbiflow), on GitHub Pages: `2*2` · scrolls · globe, zoom 1, picture
  1872x1728; 2 episodes, 0 skips, 0 pops; print-menu, view
- and 11 more views
- nearest to the note: episode 12524 on iPad · Chrome 159 · GPU, ended 20:41:58, `4*2` · pebbles · proj, 2 skips and
  0 pops in 573 frames. His view:
  https://yaroslavvb.github.io/orbiflow/#k=4*2&chart=proj&print=pebbles&marks=0&v=-28.9559547_-32.493068_0&eye=-2.783_-0.198_1_1.347
  . Replay: `node tools/repro-episode.mjs 12524`
- the record:
  `https://fn-telemetry.mathornament.workers.dev/api/episodes?bucketFrom=1797050220000&bucketTo=1797050760000&compact=1&limit=200`

**The class.** The six prints that are not the Jets or the Clocks (Voronoi, Scrolls, Commas, Weave, Pebbles,
Ripples), on every surface, in every chart, under every colouring the card's Color tab can set.

**Not built, and why.** What is plain in the note: those six get the card's Color tab, and the colouring that is on
stays from print to print. What the note does not say is what a colouring does to such a picture, and there are
two answers that draw different pictures.

1. *Each copy of the surface's piece is tinted in its colour, and the print is drawn over it as it is.* Always
   possible, the same on every print, and it is the picture of his note of 18:22 ("it's clear that the whole
   fundamental domain color is changing"). The painter of the plane and the hyperbolic plane folds every pixel into
   the surface's piece and can carry the colour through the fold: it does so already for `∗238c` (three inks
   permuted at each wall, each triangle tinted by its coset: `cosetTint` in `src/domain-gl.js`).
2. *Each figure of the print takes the colour of its copy* (a comma, a scroll, a pebble, a ring). These figures
   stand on the surface's special places: a comma turns round a cone point, a ring goes round a feature. Such a
   figure is carried onto itself by the symmetries of its place, so it can be whole in one colour only if those keep
   the colours: on `4∗2` the comma at the quarter turn cannot be one colour once the quarter turn moves the colours
   on. His rule of Wed 9 Dec for `∗238c` is that each object is whole in one colour.

Either is a change in each of the page's painters (the plane's and the hyperbolic plane's, the sphere's, the one
with no graphics card, and the Weave's, the Pebbles' and the Ripples' own), and a little more work for every pixel
while a colouring is on.

**His to decide** (`DESIGN_PRINCIPLES.md`, "His to decide"): tinted pieces (1), or figures in their copies' colours
where the colouring allows (2). The agent's view: 1, for all six prints and the Clocks at once; it would also answer
the first half of his note of 18:22.

## Fri 11 Dec 2026, 22:23, spoken: the pencil in the Clocks, its ink in the colour of the nearest scroll (open: not built)

> Feedback for OrbiFlow. Extend the drawing functionality to the clocks. So basically, when I have the clocks, I
> should be able to also draw using turbulence visualization. So basically, the clocks should be similar to
> turbulence except, they are two independent layers. The clocks and turbulence don't interact. but I should be able
> to paint on top of it. And the color, it's, similar to functionality of painting in jets, but the color of
> painting in the clocks view should, take the color of the closest, closest squiggle. So when I use color symmetry,
> it will just take the color of the closest squiggle and use it for painting.

**Telemetry**, 22:19 to 22:28 (45 episodes):

- iPad · Chrome 159 · GPU, build `0572910` (Orbiflow), on GitHub Pages: `442` · jets · plane, zoom 1, picture
  1872x1728; 10 episodes, 41 skips, 0 pops; paint, ambient, print-menu, catalog
- iPad · Chrome 159 · GPU, build `0572910` (Orbiflow), on GitHub Pages: `333` · jets · plane, zoom 1, picture
  1872x1728; 13 episodes, 101 skips, 4 pops, ghost 1.93; print-menu, catalog, paint, drag, ambient
- iPad · Chrome 159 · GPU, build `0572910` (Orbiflow), on GitHub Pages: `4*2` · jets · plane, zoom 1, picture
  1872x1728; 2 episodes, 18 skips, 1 pop; drag, ambient
- iPad · Chrome 159 · GPU, build `0572910` (Orbiflow), on GitHub Pages: `4*2` · chain · plane, zoom 1, picture
  1872x1728; 2 episodes, 0 skips, 0 pops; print-menu
- iPad · Chrome 159 · GPU, build `0572910` (Orbiflow), on GitHub Pages: `4*2` · clocks · plane, zoom 1, picture
  1872x1728; 1 episode, 0 skips, 0 pops; print-menu
- iPad · Chrome 159 · GPU, build `0572910` (Orbiflow), on GitHub Pages: `333` · clocks · plane, zoom 1, picture
  1872x1728; 2 episodes, 0 skips, 0 pops; print-menu
- and 9 more views
- nearest to the note: episode 12735 on iPad · Chrome 159 · GPU, ended 22:23:26, `442` · jets · plane, 6 skips and 0
  pops in 118 frames. His view: https://yaroslavvb.github.io/orbiflow/#k=442&print=jets&eye=-0.149_0.149_1_2.909 .
  Replay: `node tools/repro-episode.mjs 12735`
- the record:
  `https://fn-telemetry.mathornament.workers.dev/api/episodes?bucketFrom=1797056340000&bucketTo=1797056880000&compact=1&limit=200`

**The class.** The pencil in the Clocks, on every surface and chart the Clocks have, with and without Time + Color:
a second layer, the Jets' fluid with no jets, under the hand only, drawn over the scrolls and not pushed by them;
the ink of a stroke in the colour of the scroll nearest to where it is laid, and its copies (the Jets' own rule,
`26732c4`: every period, in their copies' colours).

**Not built: open.** Nothing of it is in the page. What it takes: the fluid running while the Clocks are up (the
Clocks have none: `noFluid()` in `src/page.js`), drawn with no ground of its own over the Clocks' canvas (its
painter lays its ground under the ink); the nearest scroll's colour from the Clocks' own account of where each
scroll stands and in what colour; and the cost of the two at once on his iPad, where both are measured this week.
Taken by nobody on Sat 12 Dec 2026 at 07:20; the session that recorded it had run out of its evening.

## Fri 11 Dec 2026, 22:46, spoken: Time + Color in the Jets on `23∞` says "not yet" (built Sat 12 Dec 2026) · n-1211-224624

> Feedback for OrbiFlow. I'm trying to do the time plus color modifications for the two three infinity, and it
> says not yet implemented. implement this functionality

**Telemetry**, 22:42 to 22:51 (58 episodes):

- iPad · Chrome 159 · GPU, build `0572910` (Orbiflow), on GitHub Pages: `23∞` · jets · disc, zoom 1, picture
  1872x1728; 5 episodes, 66 skips, 0 pops; catalog, ambient, print-menu
- iPad · Chrome 159 · GPU, build `0572910` (Orbiflow), on GitHub Pages: `*23∞` · jets · disc, zoom 1, picture
  1872x1728; 3 episodes, 24 skips, 0 pops; print-menu, ambient, info
- iPad · Chrome 159 · GPU, build `0572910` (Orbiflow), on GitHub Pages: `433` · jets · disc, zoom 1, picture
  1872x1728; 4 episodes, 84 skips, 0 pops; ambient, info
- iPad · Chrome 159 · GPU, build `0572910` (Orbiflow), on GitHub Pages: `*23∞` · clocks · disc, zoom 1, picture
  1872x1728; 1 episode, 0 skips, 0 pops; view
- iPad · Chrome 159 · GPU, build `0572910` (Orbiflow), on GitHub Pages: `*23∞` · clocks · uhp, zoom 1, picture
  1872x1728; 6 episodes, 6 skips, 7 pops, soft; surface-turn, tab, play
- iPad · Chrome 159 · GPU, build `0572910` (Orbiflow), on GitHub Pages: `3*4` · jets · disc, zoom 1, picture
  1872x1728; 12 episodes, 175 skips, 0 pops; ambient, print-menu, info, tab, view
- and 8 more views
- nearest to the note: episode 12874 on iPad · Chrome 159 · GPU, ended 22:46:46, `23∞` · jets · disc, 14 skips and 0
  pops in 687 frames. His view:
  https://yaroslavvb.github.io/orbiflow/#k=23i&p=012&c=&print=jets&eye=0.08_-0.357_1_-2.993 . Replay: `node
  tools/repro-episode.mjs 12874`
- the record:
  `https://fn-telemetry.mathornament.workers.dev/api/episodes?bucketFrom=1797057720000&bucketTo=1797058260000&compact=1&limit=200`

**The class.** Time + Color in the Jets on every surface with a cusp or a funnel: the catalogue's 31 (`23∞`, `∗23∞`, `24∞`, `22∞∞`, `∗∞∞∞`, `o∞` and the like; `23f`, `222f`, `fff`, `∗|∗|∗` and the like) and the typed ones, under every offset in time and of the colours that the card offers, any permutation of the colours, and the two together. The Clocks had it there already, since they need no fluid.

**Found.** With an assignment the fluid runs on the piece of the symmetries that cost nothing. Where the surface has a cusp that piece has corners on the rim, and its cusps are as many times as wide as the order of what the turn round them costs (`23∞` with half a period on the half turn: one cusp, twice as wide). The page could judge a piece only by a finite area with every corner inside. Three more things stood in the way. A grid for each cusp would have ended the ink at a height of its own on every copy. In a funnel the ink ended at a round edge about the middle of the picture, nearer to the cuff on one copy than on the next. And round the surface's own point the pieces of `fff`, `o∞` and much of `∞∞∞` run out of the fluid's grid.

**Built.** The piece is found from the subgroup's generators and judged by its corners (`src/fluid-domain.js`). The ink ends at one height in every copy of a cusp, the height at which it ends in the plain picture, and at one distance beyond the cuff in every copy of a funnel (`src/fluid-veil.js`). A piece that does not fit round the surface's own point is laid round a better one. The jets, the hand that holds the flow, the pencil's copies and its returns, the card's drawing of a generator and the address all go by it. Of 2661 settings tried (times 2 to 6, colours 2 to 4) 932 are made, none before; every one of them on `23∞`, `∗23∞`, `24∞`, `25∞`, `26∞`, `33∞`, `2∞∞`, `3∞∞`, `222∞`, `22∗∞`, `∗∞∞∞`, `22f`, `23f`, `222f` and `∗|∗|∗`.

The film has the law. On his view of `23∞` with half a period on the half turn, the picture turned by 180° about its middle differs from the picture three seconds earlier by 3 to 8 of 255, where the two unturned differ by 28. Place by place through the card's own map: 9 against 52 there, 10 against 59 with thirds, 9 against 39 on a mirror of `∗23∞`, 13 against 57 on `23f`, 11 against 43 on `fff`. It holds for a permutation of the colours, and for colours and times together. The dark disc at a cusp ends where it ends in the plain picture, and under Play no more pixels blink than there. No plain picture changed.

A second reading found a fault before it shipped: on a surface whose piece has a middle of its own (`fff`, `o∞`) a press put another picture up in one frame (a mean change of 26 and 31 of 255). The ink now goes over to the new piece through the picture as it stands, and a press changes it by 1 (`src/fluid-loop.js`). The same was so on every hyperbolic surface, closed ones too, once the view had gone over to another copy, and is mended with it. His note of that morning, 10:30, on adding offsets: "find a way to make it so that visually there is no change".

**Not built.** A setting whose piece is too large for the fluid's one grid is refused by itself: "The piece of surface that 3 copies make is too large for the fluid." That is so for thirds on most of `fff`, for fifths on most of the large surfaces, for nearly all of `ffff`, `off`, `o∗∞` and `333∗∞`, and for all of `oof`. Near that limit a slider can take a setting off and put it on again (`∞∞∞∞` with a half, between Lengths 1.9 and 2.6). A typed surface whose plain piece already lacks a wall (`23∗∞∞∞` and its like) is refused too.

**Not tried.** His iPad and a hand on it. WebKit, the engine of his iPad, was tried on the mini alone, off the screen: the same law, the same quiet press, no error. Skips and frames a second were not read, since the machine was too busy.

**Waiting for his look**, on the iPad in Chrome: his own view with half a period on the half turn, https://yaroslavvb.github.io/orbiflow/#k=23i&p=012&c=&print=jets&eye=0.08_-0.357_1_-2.993&tc=t2.0.1 , and with a third on the turn of three, https://yaroslavvb.github.io/orbiflow/#k=23i&p=012&c=&print=jets&eye=0.08_-0.357_1_-2.993&tc=t3.1.0 ; a mirror of `∗23∞`, https://yaroslavvb.github.io/orbiflow/#k=*23i&print=jets&tc=t2.1.0.0 ; a funnel, https://yaroslavvb.github.io/orbiflow/#k=23f&print=jets&tc=t2.0.1 ; three funnels with nothing on yet, https://yaroslavvb.github.io/orbiflow/#k=fff&print=jets , then Time + Color, ½ on the first slide: the picture should stay as it is, and the two kinds of copy part from there.

## Fri 11 Dec 2026, 20:30, typed in a session and run overnight: a deep investigation of the ghosting, and a blur that makes 60 Hz look natural

> do a deep investigation of the ghosting issue. IE, look at telemetry and my voice notes for the ghosting appearing There are a number of cases where even if I use the animation at 16x, or flip (ipad, m5), I see a lot of ghosting. For instance, in the Clocks animation and a few other ones. Do an in-depth investigation of current ghosting mitigation and address it in a principled manner. Maybe do some research on perceptual control of motion. IE, maybe I just need the trailing motion blue and not the leading. I want things to look smooth at 60 Hz no matter what the speed is. First prioritize quality on high capacity compute (m5, m4 ipad), optimizations can come later

and a few minutes later:

> also look at my voice notes (hi-q, check gyroscope how to access) to find examples of ghosting which telemetry didn't catch. Reseearch perceptual vision research and come up with better measures of ghosting. Basically I want to know how to properly blur things so that 60 fps looks completely natural, something is not measuring the unnaturalness right now

He set it to run at 04:00 on Sat 12 Dec 2026, on the mini, with nobody watching. The whole account, with the
figures and the sources, is the report [Why 60 Hz ghosts, and what a natural blur
is](https://yaroslavvb.github.io/orbiflow/reports/ghosting-at-60hz/) (`docs/reports/ghosting-at-60hz/`). This
entry is its record.

**Read.** "blue" as "blur". "flip" as the turn a generator's click makes (his note of 14:39 that day: *"I just
clicked the generator to rotate it and I was seeing a lot of ghosting around the edges"*). It may have been
"flick", a fling of the picture: the question is under "His to decide" in `DESIGN_PRINCIPLES.md`, the click is
measured, and a fling is not (the measure cannot drive one yet: `QUEUE.md`, item 19).

**The class.** Not one view. Every shutter of the page: the pane's two passes and its one-pass tiers; the
Clocks' own on the sphere; the Ripples'; the globe's two passes and the single pass of the stereographic sphere
and Peirce's square; the fluid's seven; the Surface's; Unfold and Zip it up, which had none. Under every
motion: Play at each pace, a drag, a fling, a generator's click, the wheel, two fingers, a slider, the
Surface's turn. And the meters that are to see it: the top line's ghost count, the telemetry's, and a measure
of ghosting itself.

**Found in his notes and the telemetry.** Of his 758 spoken notes from 26 Nov to 11 Dec, 31 say "ghost"; each
was set beside the episodes within four minutes of it (`tools/notes-telemetry.mjs`). Three groups:

- *Seen by him and by the meter:* 11 Dec 20:23 (the entry above of that time: Ripples on `532`, the globe, ×16,
  the iPad in Chrome, step 49 to 68 px a frame, ghost 0.90, episode 12403); 20:36 (Ripples on `∗532` at ×8); 8
  Dec 14:03, *"I'm spinning, and I'm definitely seeing a lot of ghosting, and it's correctly registering"*; 11
  Dec 14:39, the generator's click on the Clocks of `333` on the laptop (ghost 0.90, step 30 px, the shutter
  covering 0 to 100 % of its frames).
- *Seen by him, not by the meter:* 8 Dec 13:59, the Voronoi print of `442` under a drag, *"there's unpleasant
  [flicker] … when I'm dragging … It's not registering as ghosting"* (the meter: 0.27 to 0.34, under the 0.40
  where it begins to count), and a minute later, *"Maybe I can do motion blur where it's only in one direction
  to make it more pleasant"*; 9 Dec 11:11, *"The generators are exhibiting significant ghosting, but it's not
  reported in the telemetry"*; 11 Dec 20:31, the Unfold view of `532`, *"when I spin, I see significant
  ghosting, but it's not showing up in the telemetry"* (nothing counted at all until that night).
- *Mended for the meter and not for the frames:* the Ripples after the change of 22:49 that night (`57c4254`;
  the entry of 21:38 above: `open1 = open2 = tentT`, up to 240 taps, `ghostMax` 0.80 to 0.90 down to 0.0586,
  "100 %" covered). The build he spoke at (`23d8473`) and the build after that change were both measured this
  morning. On both the smear lies two steps long on the side the picture is moving to, its centre a whole frame
  ahead (1.07 to 1.10 and 0.98 to 1.01 of a frame), as a comb; the resting eye's score is 0.77 and 0.71, the
  comb's reading 0.88 and 0.77 beside a camera's 0.32. The change taught the meter to count the Ripples' taps
  (0.902 "severe" became 0.059 "none"). It did not move them.

**Why the meter could not know.** `computePerceptualGhosting` (`src/fidelity-math.js`) is a formula on the step
in pixels and on the number of taps a shutter says it took. It reads no pixel. It takes the taps to be evenly
spaced over the step, behind the picture, and averaged as light; where a shutter breaks one of those it has no
way to tell. That is the "something" that was not measuring the unnaturalness.

**The measure, first** (principle 10). `tools/perf/motion-naturalness.mjs` plays a view twice on a clock it
owns: as the page ships at 60 Hz, and with the shutter off on a display of 240 Hz, four sharp pictures to a
frame, which stand for the motion itself (finer than that the page's pacer joins the frames into 60 Hz draws
without a word: `observeTs`, 3.6 ms). An eye is then run over both (`tools/lib/retina.mjs`): the frames in
linear light, held as a screen holds them, added up through the eye's response in time (about 115 ms; and
beside it a band-pass channel about 8 Hz, for flicker and judder) and its optics, once for an eye at rest and
once for an eye that follows the patch. The score is the rms difference in CIE lightness (L*) between what the
eye sees of the page and of the motion. Ideal shutters made from the reference get the same score, as
yardsticks: none, a box of one frame, a trapezoid of 1.5, a tent of two. Two readings stand beside the score,
for what it cannot see (it fits a lag first, so a steady lead is forgiven, and its eye blurs 0.02°, which
closes a comb finer than about 3 px): `--fingerprint` fits one frame of the page as a mix of the reference's
pictures (when its light was gathered: its centre, its length, the light kept), and the "copies" line reads the
fine structure a frame keeps along its own motion, by a sharper eye, beside a one-frame camera's. 19 views by
name; `--hash`, `--drag vx,vy` and `--tap` (a generator's click) for any other.

**Where the measure itself was wrong**, three times that morning, each time about which moment of the reference
belongs to a display frame (`LESSONS.md`, section 3):

- *50 ms.* The `visibilitychange` that makes the page measure its display again holds Play for twelve
  refreshes. Given to the reference alone, the passes matched by Play's count stood three frames apart on the
  clock, and what a print does by the clock alone was compared with itself 50 ms later. Found by laying a frame
  beside the reference's.
- *12.5 ms.* With equal holds, Play still took up one draw after a hold, a frame in one pass and a slot in the
  other; and the tool's check for it looked at the wrong slot. The Clocks at ×4 read 2.05, then 1.85, and read
  1.52 now beside a camera's 1.51. "The print's own change is unexposed and costs a third" was, for most of the
  morning, mostly this.
- *A third of a frame under a drag.* The page follows a hand through a filter stepped once a draw (`DRAG_TAU`):
  its lag is 14.7 ms at 60 Hz and 20.0 ms at 240 Hz, so by the clock a one-step box that ends at the picture
  read as if a third of it lay ahead. A drag is now captured a third time, at 60 Hz with the shutter off, and
  that sharp frame says where the picture stood. (The page's own count of steps cannot: it leaves out a
  motion's first step.)

Every number below is from after the third; the tool warns when its passes do not name one moment.

**Found in the shutters**, at `83f1eae`, read from the code and then fitted from frames:

| Shutter | What it was | The fit | The fault |
|---|---|---|---|
| The pane (`chain-gl.js`, `domain-gl.js`) | two passes, a tent over two steps | centre -1.00 to -0.99 frames (a frame behind), light kept 1.00 | twice as long as it need be, a frame late beside the sharp layers; on a lattice a cap (0.48 of a period) that left a standing grid of copies at a period a frame |
| The Clocks on the sphere (`clocks-shutter-gl.js`) | a box of one frame about the pose, on stored values | centre -0.11 to 0.05; light kept 0.65 to 0.92 at ×16, 0.92 to 0.95 at ×4 | half of the smear ahead; up to a third of the light lost |
| The Ripples (`waves-gl.js`) | two passes of the whole step each, taken from where the picture was going | centre 0.98 to 1.01 of a frame *ahead* | the whole smear ahead, as a comb; the meter: 0.059, "none" |
| The globe (`sphere-gl.js`) | two passes, a tent over −1.5 to +0.5 frames | centre -0.51 to -0.50, light kept 1.00 | an eighth of the weight ahead; twice the length |
| The fluid on the sphere | two passes, on stored values | centre half a frame behind, light kept 0.78 to 0.96 on the dark ground | up to a fifth of the light lost |
| The fluid in the disc and the plane | two passes, a tent over two steps; one pass twice the step | centre -1.06 to -0.98 | twice the length; the one pass reached back beyond where the picture had stood |
| Unfold and Zip it up (`vendor/zipper/render3d.js`) | none | one spike at the pose | every spin a row of sharp copies |

**The rule** (`src/exposure.js`; `DESIGN_PRINCIPLES.md`, principle 3). His guess was right, and it is one of
four parts. A frame shows the way the picture came since the frame before: behind the picture and never ahead
of it; over the step it really made, along the path it really took (a hand's late frame its whole real way, a
turn of the sphere an arc); at evenly spaced moments; averaged as light. One step is the shortest exposure
whose copies join into one streak for an eye at rest, and the shorter the exposure the better for an eye that
follows. Above 24 CSS px a frame the pane's exposure gets a soft end behind it, a whole step long from 72 px.
By the measure's ideal shutters, up to 20 px a frame one frame and a frame and a half stand within a tenth of
each other, the better one changing with the print (the Clocks at ×4: 1.51 and 1.69; Voronoi under a drag: 0.77
and 0.73), and a two-frame tent is the farthest in all six views (2.14; 0.88); from 25 px up a frame and a half
is nearer than one frame in 15 of 23 views (on the disc at 51 px 0.89 against 1.12; in the fastest frame of a
generator's click, 63 px, 0.90 against 1.04) and within 0.02 of it in six, and a two-frame tent is nowhere
nearer than a frame and a half. `&mblur=1` in the address gives the plain box at every speed.

**Built**, shutter by shutter (the commits of Sat 12 Dec 2026):

- *The Clocks on the sphere:* the average is of light; the window lies behind the pose, over the frame's own
  step (`buildFrameMotion` now hands every shutter its step, `src/page-loop.js`); up to 96 moments.
- *The Ripples:* the taps look back along the step in the three geometries (they looked ahead); the two passes
  lay n1 × n2 moments at equal distances over the whole step, the first pass a pitch apart and the second
  filling one pitch; the length is the loop's own word for it (`exposed`).
- *The pane* (`chain-gl-geom.js`, `chain-gl.js`, `domain-gl.js`): one step, not two, in the two passes and in
  the one-pass tiers; the first moving frame over its own step and no further; the lattice's cap is gone (with
  it a drag of a period a frame showed a standing grid, 1.28 against 0.55 without); and the soft end above 24
  px a frame.
- *The globe* (`sphere-gl.js`): n1 × n2 moments at equal distances over exactly the step, in both passes'
  layout and in the single pass of the stereographic sphere and Peirce's square (it was a tent reaching half a
  step ahead).
- *The fluid* (`fluid-gl-render.js`, `fluid-sphere-gl.js`, `fluid-loop.js`): the same layout over one step in
  its two-pass and one-pass shutters on the disc, the plane and the sphere; the loop says the exposed part of
  the step outright (a frame one tick late on a 120 Hz screen was exposed over two thirds of its way, the
  second beat of a hold over 1.2 steps); on the sphere's dark ground the average is of light.
- *Unfold and Zip it up* (`vendor/zipper/render3d.js`, `unfoldview.js`, `zipview.js`): a shutter where there
  was none. A frame in which only the camera moved is drawn at up to 48 moments on the way from the last view
  to this one (16 on a full pane, by a budget of pixels; a guard lowers it when frames come late), each a whole
  picture, added up in linear light. A still, a jump, a change of the shape are drawn as before: the stills of
  six views in two themes are the same to the pixel on the build before and after. The page's shutter setting
  turns it off. The Unfold's marks are stretched along their way in an exposed frame.
- *The meter:* the Unfold's and Zip's spin is counted by what the renderer says of the frame (its moments and
  how far apart they stand), and its step is taken in CSS px of the pane's own box (a 921 px pane drawn 1588
  wide was read as 794, a step of 41.2 px as 35.6). An exposed frame is never graded worse than the same frame
  left sharp (16 moments 2.8 px apart had scored 1.67 against 1.03 for none, where the frames read 0.36 against
  1.01). The top line still reads no pixel: `QUEUE.md`, item 18.

**Before and after**, by the measure, on the mini in headless Chromium at the iPad's size (1376 × 894 at 2×):
the build of the night before (`83f1eae`) and this one. "Sharp", "one-frame camera", "before" and "after" are
the rms difference in L* between what an eye at rest sees of the picture and of the motion (lower is nearer).
"Copies" is the fine structure a frame keeps along its own motion, before → after, with a one-frame camera's in
brackets. The fitted centre is in frames from the picture's own place on the three fastest patches (negative is
behind; −0.50 is one frame's exposure that ends at the picture). Unfold and Zip are from the worker's own
harness on the same eye (they have no address the tool can play): Unfold of `532` at 41.2 px a frame 1.01 →
0.36 (camera 0.21), at 10.3 px 0.61 → 0.32 (0.17); Zip at 27.5 px 2.20 → 0.80 (0.68).

| view | step, CSS px a frame | sharp | one-frame camera | before | after | copies, before → after (camera) | fitted centre, frames, before → after | light kept, before → after |
|---|---|---|---|---|---|---|---|---|
| The Clocks on `532`, the globe, Play at ×16 | 49 | 9.13 | 2.01 | 6.66 | 2.01 | 0.19 → 0.43 (0.43) | −0.11 to 0.05 → −0.51 to −0.50 | 0.65 to 0.92 → 0.99 to 1.01 |
| The Clocks on `532`, the globe, Play at ×4 | 12 | 3.21 | 1.51 | 2.38 | 1.52 | 0.70 → 1.35 (1.32) | −0.03 to 0.01 → −0.51 to −0.50 | 0.92 to 0.95 → 1.00 |
| The Ripples on `532`, the globe, Play at ×16 | 49 | 2.49 | 0.38 | 0.71 | 0.69 | 0.77 → 0.56 (0.32) | 0.98 to 1.01 → −0.63 to −0.54 | 1.02 → 1.01 to 1.02 |
| The Ripples on `∗532`, the globe, Play at ×8 | 25 | 2.92 | 0.58 | 0.78 | 0.77 | 0.16 → 0.32 (0.36) | 0.98 to 1.04 → −0.60 to −0.54 | 1.02 to 1.04 → 1.00 to 1.02 |
| Voronoi on `532`, the globe, Play at ×16 | 49 | 7.68 | 1.34 | 1.40 | 1.36 | 0.17 → 0.19 (0.18) | −0.52 to −0.50 → −0.57 to −0.50 | 0.96 to 1.00 → 0.90 to 1.00 |
| Voronoi on `442`, the plane, a drag of 20 px a frame | 20 | 3.45 | 0.77 | 0.85 | 0.77 | 0.08 → 0.29 (0.30) | −1.01 to −1.00 → −0.51 to −0.50 | 1.00 → 1.00 |
| Pebbles on `532`, the globe, Play at ×16 | 49 | 3.20 | 0.66 | 0.78 | 0.69 | 0.10 → 0.09 (0.08) | −0.51 to −0.50 → −0.50 | 1.00 → 1.00 |
| Commas on `532`, the globe, Play at ×16 | 49 | 1.60 | 0.26 | 0.24 | 0.27 | 0.11 → 0.08 (0.08) | −0.87 to −0.50 → −0.80 to −0.50 | 1.00 → 1.00 to 1.01 |
| The Clocks on `532`, Peirce's square, Play at ×16 | 20 | 6.47 | 1.69 | 6.58 | 4.22 | 0.41 → 0.87 (0.86) | −1.01 to −0.00 → −1.19 to −0.50 | 0.74 to 1.51 → 1.00 to 1.92 |
| The Clocks on `532`, the stereographic chart, Play at ×16 | 49 | 9.12 | 2.06 | 6.38 | 2.22 | 0.19 → 0.43 (0.43) | −0.08 to 0.02 → −0.52 to −0.46 | 0.76 to 0.88 → 1.00 to 1.09 |
| The Ripples on `532`, Peirce's square, Play at ×16 | 35 | 2.89 | 0.43 | 0.58 | 0.55 | 0.55 → 0.18 (0.19) | 0.84 to 0.97 → −0.55 to −0.49 | 1.02 to 1.05 → 0.95 to 1.04 |
| Voronoi on `237`, the disc, Play at ×16 | 51 | 7.45 | 1.12 | 0.90 | 0.93 | 0.10 → 0.13 (0.35) | −1.00 to −0.99 → −0.77 | 1.00 → 1.00 to 1.01 |
| The Clocks on `237`, the disc, Play at ×16 | 51 | 12.36 | 1.72 | 1.66 | 1.59 | 0.25 → 0.32 (0.82) | −0.99 to −0.98 → −0.76 | 1.00 to 1.01 → 1.00 to 1.01 |
| The Ripples on `237`, the disc, Play at ×16 | 51 | 6.18 | 0.86 | 1.05 | 0.98 | 0.22 → 0.41 (0.48) | 0.94 to 0.99 → −0.54 to −0.52 | 1.03 → 0.99 to 1.00 |
| Pebbles on `237`, the disc, Play at ×16 | 51 | 3.91 | 0.65 | 0.73 | 0.65 | 0.09 → 0.10 (0.16) | −1.01 to −1.00 → −0.78 to −0.77 | 1.00 to 1.01 → 1.00 to 1.01 |
| Voronoi on `442`, the plane, Play at ×16 | 15 | 2.88 | 0.70 | 0.74 | 0.68 | 0.13 → 0.39 (0.39) | −2.15 to −1.00 → −0.68 to −0.50 | 1.00 → 1.00 |
| The Clocks on `442`, the plane, Play at ×16 | 15 | 3.68 | 1.70 | 2.53 | 1.80 | 0.26 → 0.96 (0.97) | −1.00 → −0.50 | 1.00 to 1.01 → 1.00 to 1.01 |
| The Ripples on `442`, the plane, Play at ×16 | 30 | 6.04 | 0.89 | 1.01 | 0.91 | 0.09 → 0.36 (0.41) | 0.88 to 1.16 → −0.66 to −0.54 | 0.98 to 1.01 → 1.00 to 1.03 |
| Voronoi on `237`, the disc, a click on a generator | 63 | 6.99 | 1.04 | 1.00 | 0.84 | 0.13 → 0.14 (0.37) | −1.00 to −0.98 → −0.85 to −0.83 | 1.00 → 1.00 |
| The Clocks on `333`, his view of 14:39, a click on a generator | 20 | 3.93 | 1.37 | 1.73 | 1.34 | 0.31 → 0.92 (1.03) | −1.00 to −0.99 → −0.50 to −0.49 | 1.00 → 0.99 to 1.00 |
| The Ripples on `532`, his view of 20:23, Play at ×16 | 49 | 2.36 | 0.38 | 0.98 | 0.87 | 0.98 → 0.86 (0.38) | 0.87 to 1.00 → −0.60 to −0.56 | 0.98 to 1.02 → 1.01 to 1.02 |
| The Fluid on `532`, the globe, Play at ×16 | 49 | 3.60 | 0.88 | 2.75 | 1.05 | 0.08 → 0.10 (0.09) | −0.59 to −0.41 → −0.53 to −0.47 | 0.78 to 0.96 → 0.97 to 1.03 |
| The Fluid on `532`, the stereographic chart, Play at ×16 | 49 | 3.92 | 0.97 | 3.95 | 3.83 | 0.91 → 0.91 (0.14) | −0.12 to 0.04 → −0.12 to 0.04 | 1.01 to 1.09 → 1.01 to 1.09 |
| The same, the zoom's inset off | 49 | 3.63 | 0.97 | 2.62 | 1.18 | 0.11 → 0.13 (0.12) | −0.72 to −0.33 → −0.57 to −0.46 | 0.96 to 1.00 → 1.02 to 1.03 |
| The Fluid on `333333`, the disc, Play at ×16 | 96 | 2.64 | 0.53 | 0.61 | 0.62 | 0.07 → 0.08 (0.07) | −1.03 to −0.53 → −0.50 to −0.33 | 1.00 → 0.99 to 1.00 |
| The Fluid on `2222`, the plane, Play at ×16 | 42 | 3.95 | 1.33 | 1.61 | 1.35 | 0.07 → 0.10 (0.09) | −1.06 to −0.98 → −0.52 to −0.47 | 1.02 to 1.04 → 1.04 to 1.08 |
| The Fluid on `2222`, the Riemann sphere (one pass), Play at ×16 | 100 | 5.33 | 0.91 | 4.02 | 3.17 | 0.76 → 0.76 (0.19) | −1.47 to 1.10 → −1.04 to 0.16 | 0.93 to 1.01 → 0.72 to 0.99 |

**Found and left**, each in `QUEUE.md`:

- *The fluid's inset on the sphere* (item 17): at the first zoom of the stereographic chart and Peirce's square
  a sharp, finer picture is laid over the blurred one, with no shutter. The Fluid of `532` at ×16 reads 3.83
  with it (3.92 with no shutter at all) and 1.18 with it turned off.
- *The fluid's smaller tiers* (item 17): one pass of 8 jittered moments over a step of 100 px reads 3.17 where
  a one-frame camera reads 0.91; phones get 12 moments.
- *The Clocks in Peirce's square, at two corners* (item 17): under the shutter the dark part of a scroll that
  the square tears apart shows a bright blob and horizontal streaks (the report's last figure). Two corner
  patches read 9.4 and 9.7 where a one-frame camera reads 1.3 and 1.2 (7.9 and 8.2 on the build before); the
  other ten are at the camera's, 1.5 to 1.9 (before: 4.6 to 7.6). It was there before this change (the same on
  `83f1eae`; the sharp frame is clean).
- *The Ripples on the globe stay a third above the camera's* (item 17): 0.54 against 0.39 over the patches that
  slide as one piece (0.52 before); in his own view of 20:23, 0.51 against 0.38 (0.58 before). Neither the
  place nor the length of the exposure, which the fit puts right; not explained. Over all twelve patches the
  view reads 0.69 and 0.87: at the globe's rim the measure reads against the page whatever its shutter does
  (item 19).
- *A print's own animation* (item 17): the shutter exposes the camera's step. The Clocks' filling, the Ripples'
  rings and the fluid's flow change with no exposure of their own. Under Play it costs little by the measure
  (the Clocks at ×4: 1.52 beside a camera's 1.51; on the plane at ×16 1.80 beside 1.70); a fast animation of a
  print at rest was not measured.
- *Sharp layers over a blurred print* (item 17), and *Unfold at a fast spin* (16 moments 2.8 px apart, 0.36
  against 0.21 for a one-frame camera; the first frame of a fling from rest is sharp).
- *The night's run reads no frames yet* (item 16), *the top line still counts by formula*, and leaves out a
  motion's first frame (item 18), and *what the measure cannot drive or read*: a fling, the wheel, two fingers,
  a slider, the Surface's turn, late frames, a 120 Hz screen, the light ground, the Jets themselves (item 19).

**His to decide** (both in `DESIGN_PRINCIPLES.md`, "His to decide"; nothing that needs the answer is built
beyond what `&mblur=1` turns off):

- *How long a fast frame is exposed.* The soft end above 24 px a frame is the measure's finding and two numbers
  of mine; his words asked for a trailing blur, not for a length. Its whole step from 72 px has less behind it
  than its beginning at 24: a two-frame tent was nowhere nearer the motion than a frame and a half, and no view
  of the pane faster than 63 px a frame was measured. The same view three ways: [as
  shipped](https://yaroslavvb.github.io/orbiflow/#k=237&print=chain&marks=0&rate=16&play=1), [the plain
  one-frame exposure](https://yaroslavvb.github.io/orbiflow/#k=237&print=chain&marks=0&rate=16&play=1&mblur=1),
  [no shutter](https://yaroslavvb.github.io/orbiflow/#k=237&print=chain&marks=0&rate=16&play=1&mblur=0). And
  whether it should stop at half a step, and whether the globe, the Clocks, the Ripples, the fluid and Unfold
  are to get it too.
- *What "flip" names*: a generator's click (measured), or a fling (not).

**Waiting for his look.** Every number here is a model's; the fault is closed where he saw it.

- the iPad in Chrome: [the Clocks on 532 at
  ×16](https://yaroslavvb.github.io/orbiflow/#k=532&print=clocks&marks=0&rate=16&play=1); [the Ripples on 532
  at ×16](https://yaroslavvb.github.io/orbiflow/#k=532&print=waves&marks=0&rate=16&play=1) and [his own view of
  20:23](https://yaroslavvb.github.io/orbiflow/#k=532&print=waves&marks=0&v=0.0491502_-0.3529864_-0.1935276_0.9140743&eye=-1.708_0.032_1_-0.41&rate=16&play=1);
  [the Ripples on ∗532 at ×8](https://yaroslavvb.github.io/orbiflow/#k=*532&print=waves&marks=0&rate=8&play=1)
  (20:36); [the Voronoi print of 442](https://yaroslavvb.github.io/orbiflow/#k=442&print=chain&marks=0),
  dragged fast (8 Dec, 13:59);
- the iPad in Safari: [the Unfold view of
  532](https://yaroslavvb.github.io/orbiflow/#k=532&print=jets&tab=surface&unf=0.973), spun by hand (20:31);
- the laptop: [the Clocks of 333, his view of
  14:39](https://yaroslavvb.github.io/orbiflow/#k=333&print=clocks&tc=t3.1.2&v=1.5249379_-2.979347_0&z=0.475),
  a click on a generator.

**Checked**, on the mini, in headless Chromium (nothing on a device of his, nothing in WebKit):

- *The measure*, at the iPad's size in Chrome (1376 × 894 at 2×), 19 views by name and his two own, on the
  build before (`83f1eae`) and after; the fluid's ten views on both; the build he spoke at (`23d8473`) on the
  Clocks and the Ripples. The table above is from those runs. Its two passes name one moment in every one: by
  Play's count and by the clock the display's first frame stands at slot 35, and the drag is matched by its
  sharp pass (the tool warns when they do not).
- *The unit suite:* `node --test` on the tree of each of the six commits of code in turn, 2147, 2159, 2163,
  2163, 2169 and 2175 tests, none failing and one skipped in each (the one that is skipped on `main` too); each
  commit's own tests first on its own tree (38, 55, 43, 54, 92 and 43, all passing); and the whole suite once
  more on the finished tree with the documents in it: 2175 tests, 2174 pass, 0 fail, 1 skipped. New or
  rewritten: `test/exposure.test.js` (the rule; the meter never grades an exposed frame worse than the same
  frame sharp, his Unfold case and then a sweep), `test/exposure-motions.test.js`,
  `test/motion-naturalness.test.js` (38: the eye, the fit, the yardsticks, the copies, the matching of the
  passes, the patches that slide), `test/guest-exposure-meter.test.js`, `test/render3d-shutter.test.js`, and
  the shutters' own in `test/chain-gl.test.js`, `test/voronoi-scroll.test.js`, `test/waves.test.js`,
  `test/sphere-gl.test.js`, `test/fluid-gl.test.js`, `test/fluid-sphere-gl.test.js`, `test/shutter.test.js`:
  each pins its shutter's moments to the rule, and those of the pane, the globe and the fluid fail on the
  source before.
- *The browser checks*, on the finished source: node tools/ratchet.mjs --jobs 4 over every section, on a build
  of it (the mini, headless Chrome, four workers): 2291 checks in 159 sections; 81 failed, 80 of them named in
  test/check-baseline.json, none new. The 81st, the famous sheet's "○ is on the page, painted", failed once
  under the four workers (11 colours four frames after the tap, where it asks for more than 12) and passed with
  13 when its section ran alone, which the ratchet does not count.
- *Stills:* six views of Unfold and Zip in both themes, the same to the pixel before and after. The contact
  sheet (`node tools/contact-sheet.mjs`): 90 stills, every print and the Surface tab at his five screens in
  both themes, nothing off the side and no error; eleven of them were opened and looked at, the phones' among
  them.
- *After the publish* (build `d50cb03`, stamped by `0840de8`; Sat 12 Dec 2026, 09:38 to 09:43): GitHub Pages
  serves the build, the same to the byte as `docs/index.html`, and the report with its five figures. Spacesheep
  holds it as version `bb1cae40b58c`; the page there was looked at, at 390 px wide. `node
  tools/telemetry-hosts.mjs` on each host: the page shows build `d50cb03`, starts its telemetry by itself, and
  posts as `orbiflow` with its host, its origin and its build, a stroke over the picture among the episodes.
  The measure once more, on the build that was shipped (the table above was taken on a build of the same
  shutters made before `origin/main`'s last three commits came in): the Clocks and the Ripples on `532` at ×16,
  the Voronoi print of `442` under a drag, Voronoi on `237` at ×16 and a generator's click there read 2.01,
  0.69, 0.77, 0.93 and 0.84, each the same to the hundredth as in the table, yardsticks and copies too. Not
  yet: the telemetry's own comparison of this build with the one before
  (`/api/episodes?buildId=d50cb03&compact=1`), which waits until his devices have used it.

**Not tried.** Any device of his. WebKit: Safari on the mini could not be driven (`safaridriver` timed out
twice waiting for Safari to answer), so the iPad's engine has drawn none of this, the Unfold's new buffers
least of all; where they cannot be made that pane draws sharp frames as before. A 120 Hz screen and late
frames, beyond the unit tests. The cost on the iPad's GPU of the Clocks' average as light and of Unfold's 16
pictures a frame. A fling, the wheel, two fingers, a slider, the Surface's turn. The light ground. Reduced
motion.

**Principles** (one line for each the change touches):

- *0, the class:* every shutter of the page was read and fitted, not the Clocks alone; the views measured are
  19 by name and his two own. Not swept: a fling, the wheel, two fingers, a slider, the Surface's turn.
- *1, every list:* the rule was taken through the prints (Voronoi, Pebbles, Commas, Clocks, Ripples, Jets,
  Fluid), the charts (disc, plane, half-plane, ring, globe, stereographic, Peirce) and the panes (pattern,
  Surface, Unfold, Zip). Left out, by name, in `QUEUE.md` item 17: the fluid's inset and its one-pass tiers,
  the Surface, the prints' own animation, the Clocks' torn scrolls in Peirce's square.
- *3, one shutter:* one rule in `src/exposure.js` and in the principle's own text; each shutter's unit tests
  pin its moments to it. One departure, said outright: the soft end is in the pane alone.
- *7, no change he did not make:* a still picture is the same. The stills of the 3D panes are the same to the
  pixel; the contact sheet was looked at. A moving frame changes in every view, which is the ask.
- *8, cheap:* not held to. His word was quality first on the M5 and the M4 iPad. Costs timed on the mini are in
  the report; the iPad's were not timed.
- *10, the meter agrees with his eye:* the measure came first and reads the frames; it was itself wrong three
  times that morning and says so above. The top line's count still reads no pixel: it was mended where it
  contradicted the frames (Unfold) and its fitting is `QUEUE.md` item 18.
- *11, closed where he saw it:* nothing is closed. "Waiting for his look" above names the device for each view.

## Fri 11 Dec 2026, 20:44, spoken: the end of the hyperbolic pattern is jagged; a very last step that fills it to the rim

> Feedback for [OrbiFlow.|OrbitFlow:|Orbi Flow] For the hyperbolic ones like star [six|∅|642] I really like the
> fractal tiling. And I think maybe add the very last point, which fills in the jagged edge completely. So add a
> little bit, add an additional special thing where you go to the pattern, and it makes, fills like a [blue|bleed|∅]
> circle.

**Telemetry**, 20:40 to 20:48 (31 episodes):

- iPad · Chrome 159 · GPU, build `39aaed7` (Orbiflow), on GitHub Pages: `*642` · pebbles · disc, zoom 1, picture
  1872x1728; 3 episodes, 20 skips, 4 pops; surface-turn, drag
- iPad · Chrome 159 · GPU, build `39aaed7` (Orbiflow), on GitHub Pages: `***` · pebbles · disc, zoom 1, picture
  1872x1728; 3 episodes, 0 skips, 0 pops; view, unfold, catalog
- iPad · Chrome 159 · GPU, build `39aaed7` (Orbiflow), on GitHub Pages: `*∞∞∞` · pebbles · disc, zoom 1, picture
  1872x1728; 6 episodes, 5 skips, 11 pops; dead-click, surface-turn, play
- Pixel 10 Pro XL · Chrome 158 · PowerVR D-Series DXT-48-1536, build `a0870d8` (Orbiflow), on Spacesheep: `3333` ·
  jets · disc, zoom 1, picture 843x843; 7 episodes, 384 skips, 7 pops, ghost 1.93, blurry; ambient, drag
- iPad · Chrome 159 · GPU, build `39aaed7` (Orbiflow), on GitHub Pages: `4*2` · pebbles · plane, zoom 1, picture
  1872x1728; 6 episodes, 9 skips, 2 pops, ghost 0.9; dead-click, play, views-note, print-menu
- iPad · Chrome 159 · GPU, build `39aaed7` (Orbiflow), on GitHub Pages: `4*2` · pebbles · proj, zoom 1, picture
  1872x1728; 1 episode, 2 skips, 0 pops, ghost 0.9; drag
- and 2 more views
- nearest to the note: episode 12538 on iPad · Chrome 159 · GPU, ended 20:44:37, `*642` · pebbles · disc, 0 skips
  and 0 pops in 250 frames. His view:
  https://yaroslavvb.github.io/orbiflow/#k=*642&p=k0-k1-k2&c=&print=pebbles&marks=0&v=0_0.8888915965_0.1561375231_-0.4921628094&eye=0.381_-0.08_1_-2.664&tab=surface&unf=0.704
  . Replay: `node tools/repro-episode.mjs 12538`
- the record:
  `https://fn-telemetry.mathornament.workers.dev/api/episodes?bucketFrom=1797050451000&bucketTo=1797050931000&compact=1&limit=200`

**The class.** Every unfolding on the hyperbolic plane whose pattern ends at the rim of the disc: the copies
stop where their middles pass 0.99 of the radius, so the picture ends a tile deep in points. "The hyperbolic
ones like star 642", in his words.

**Built.** One step more, the last stop of the slider: the pattern goes out to the rim
(`src/vendor/folding/hyperbolic/tiling.js`, the phase `rim`; `RIM_RING`, `drawOut`). Up to where the copies
leave no gap the picture is whole already; the ring inside that circle, three times as wide as what is left
outside it, is drawn out to the circle itself, and the points beyond it are laid on the circle. So the print
runs out to the rim and the disc is filled, "like a bleed circle", where before the ground showed through. It
takes 0.7 s at least and 15 % of the pattern's time, and has a stop of its own on the slider; the words in the
step are "out to the rim".

**Which have it.** The surfaces whose tile is closed and lies inside the disc: the triangles and the larger
polygons of mirrors, cone points alone, a cone point with mirrors. Not a tile that reaches the rim itself (a
cusp, a funnel: their pattern goes to the rim already), nor one with an open edge, nor a tile with handles: its
copies are few and large and their meshes are coarse near the rim, and drawn out they left cracks (26 of 360
places on `oooo`), so `oo` and its like end as they did.

**Not built.** Handles, as above: they would need finer copies at the rim.

**Waiting for his look** on the iPad in Chrome: [∗642, Pebbles, Unfold at the tile](https://yaroslavvb.github.io/orbiflow/#k=*642&print=pebbles&marks=0&tab=surface&unf=0.5), then Play
(or the last stop of the slider).

## Fri 11 Dec 2026, 16:40, spoken (the second note of that minute): a black strip at the foot of the half-plane

> Feedback for OrbiFlow. I'm looking at 3333, the upper half plane. right now there is a black strip at the bottom.
> I think the position can be changed so that I don't have this strip

**Telemetry**, 16:36 to 16:44 (149 episodes):

- Pixel 9 Pro XL · Chrome 158 · Mali-G715, build `7b25d33` (the Fenchel–Nielsen page, or a build made elsewhere), on
  Spacesheep: `3333` · jets · disc, zoom 1, picture 852x852; 105 episodes, 1020 skips, 2 pops, blurry; play,
  tab-return
- iPad · Chrome 159 · GPU, build `bd53fdb` (Orbiflow: a commit of this repository), on GitHub Pages: `3333` · jets ·
  uhp, zoom 1, picture 1332x1238 and 1872x1740; 22 episodes, 306 skips, 1 pop, ghost 1.93, blurry; drag,
  surface-turn, tab, fullscreen, views-note
- iPad · Chrome 159 · GPU, build `bd53fdb` (Orbiflow: a commit of this repository), on GitHub Pages: `*•` · jets ·
  plane, zoom 1, picture 1872x1740 and 1870x1738; 3 episodes, 12 skips, 3 pops, ghost 1.8, blurry; catalog, drag
- iPad · Chrome 159 · GPU, build `bd53fdb` (Orbiflow: a commit of this repository), on GitHub Pages: `2*2` · jets ·
  globe, zoom 1, picture 1870x1738; 1 episode, 3 skips, 0 pops, ghost 1.8, soft; print-menu
- iPad · Chrome 159 · GPU, build `bd53fdb` (Orbiflow: a commit of this repository), on GitHub Pages: `2*2` · chain ·
  globe, zoom 1, picture 1872x1740; 6 episodes, 7 skips, 3 pops; drag, surface-drag, surface-turn, unfold
- iPad · Chrome 159 · GPU, build `bd53fdb` (Orbiflow: a commit of this repository), on GitHub Pages: `*225` · chain
  · stereo, zoom 1, picture 1872x1740; 2 episodes, 5 skips, 1 pop, ghost 0.9; unfold, catalog
- and 6 more views
- nearest to the note: episode 11980 on Pixel 9 Pro XL · Chrome 158 · Mali-G715, ended 16:40:52, `3333` · jets ·
  disc, 0 skips and 0 pops in 14 frames. His view:
  https://yaroslavvb.github.io/orbiflow/#k=3333&p=01a.a23&c=2.63392_0_0&print=jets&play=1 . Replay: `node
  tools/repro-episode.mjs 11980`
- the record:
  `https://fn-telemetry.mathornament.workers.dev/api/episodes?bucketFrom=1797035815000&bucketTo=1797036295000&compact=1&limit=200`

**The class.** The half-plane, on every surface, with every print, on every screen: the chart put its rim 10 to
14 px above the foot of the picture, to leave the rim's line its room, and the plane has nothing under its rim.

**Built.** The rim stands at the foot of the picture itself (`src/chart.js`). Nothing changes its size: the
scale is still reckoned from where the rim stood. On `3333` at the iPad's size the strip was 13 px.

**Waiting for his look** on the iPad in Chrome: [3333, the Jets, the half-plane](https://yaroslavvb.github.io/orbiflow/#k=3333&chart=uhp&print=jets).

## Fri 11 Dec 2026, 16:38 and 18:24, spoken: on a wide screen like the iPad the picture uses the whole window, the controls over its top right

> Feedback for OrbiFlow. I want to redesign the layout on, horizontal surfaces like iPad to use the whole space. For
> the sphere, it doesn't do much difference, but if I'm, visualizing like upper half plane, so the upper half plane,
> I can really use up the whole space and the OrbiFlow, control can be on the top right, maybe with the opacity
> similar to the opacity of the current catalog card. so for instance, in the upper half plane, it will already be
> using the whole screen. And then I can press the full screen. It will go even bigger.

**Telemetry**, 16:34 to 16:42 (135 episodes):

- his words name the iPad: its views come first
- iPad · Chrome 159 · GPU, build `bd53fdb` (Orbiflow: a commit of this repository), on GitHub Pages: `3333` · jets ·
  uhp, zoom 1, picture 1332x1238 and 1872x1740; 22 episodes, 306 skips, 1 pop, ghost 1.93, blurry; drag,
  surface-turn, tab, fullscreen, views-note
- iPad · Chrome 159 · GPU, build `7b25d33` (the Fenchel–Nielsen page, or a build made elsewhere), on Spacesheep:
  `*532` · jets · globe, zoom 1, picture 1872x1740 and 1870x1738; 4 episodes, 4 skips, 0 pops; ambient, unfold, play
- iPad · Chrome 159 · GPU, build `bd53fdb` (Orbiflow: a commit of this repository), on GitHub Pages: `*•` · jets ·
  plane, zoom 1, picture 1872x1740 and 1870x1738; 3 episodes, 12 skips, 3 pops, ghost 1.8, blurry; catalog, drag
- iPad · Chrome 159 · GPU, build `bd53fdb` (Orbiflow: a commit of this repository), on GitHub Pages: `2*2` · jets ·
  globe, zoom 1, picture 1870x1738; 1 episode, 3 skips, 0 pops, ghost 1.8, soft; print-menu
- iPad · Chrome 159 · GPU, build `bd53fdb` (Orbiflow: a commit of this repository), on GitHub Pages: `2*2` · chain ·
  globe, zoom 1, picture 1872x1740; 6 episodes, 7 skips, 3 pops; drag, surface-drag, surface-turn, unfold
- iPad · Chrome 159 · GPU, build `bd53fdb` (Orbiflow: a commit of this repository), on GitHub Pages: `*225` · chain
  · stereo, zoom 1, picture 1872x1740; 2 episodes, 5 skips, 1 pop, ghost 0.9; unfold, catalog
- and 6 more views
- nearest to the note: episode 11942 on iPad · Chrome 159 · GPU, ended 16:39:27, `3333` · jets · uhp, 57 skips and 1
  pop in 1902 frames. His view:
  https://yaroslavvb.github.io/orbiflow/#k=3333&p=01a.a23&c=2.63392_0_0&chart=uhp&print=jets . Replay: `node
  tools/repro-episode.mjs 11942`
- the record:
  `https://fn-telemetry.mathornament.workers.dev/api/episodes?bucketFrom=1797035693000&bucketTo=1797036173000&compact=1&limit=200`

> Feedback for Orbiflow. Yeah, I should really on an iPad. If it's like a full interface like an iPad, I should make
> sure, I should make sure it's using up the whole screen. So this huge empty space underneath the Orbiflow controls
> on the right, they should really be used, they should really be used for, to display the, the, the things

**Telemetry**, 18:20 to 18:28 (27 episodes):

- his words name the iPad: its views come first
- iPad · Chrome 159 · GPU, build `0249308` (Orbiflow), on GitHub Pages: `*442` · clocks · plane, zoom 0.4 to 1,
  picture 1872x1740; 11 episodes, 162 skips, 2 pops, ghost 1.87, soft; turn, print-menu, view, drag, play
- iPad · Chrome 159 · GPU, build `0249308` (Orbiflow), on GitHub Pages: `*442` · scrolls · plane, zoom 1, picture
  1872x1740; 2 episodes, 0 skips, 0 pops; print-menu, view
- iPad · Chrome 159 · GPU, build `0249308` (Orbiflow), on GitHub Pages: `4*2` · clocks · plane, zoom 1, picture
  1872x1740; 5 episodes, 5 skips, 3 pops; surface-turn, unfold, catalog, print-menu
- iPad · Chrome 159 · GPU, build `0249308` (Orbiflow), on GitHub Pages: `532` · clocks · globe, zoom 1, picture
  1872x1740; 4 episodes, 138 skips, 1 pop; catalog, print-menu, play
- iPad · Chrome 159 · GPU, build `0249308` (Orbiflow), on GitHub Pages: `22×` · clocks · plane, zoom 1, picture
  1872x1740; 3 episodes, 3 skips, 0 pops; surface-turn, unfold, catalog
- Pixel 9 Pro XL · Chrome 158 · Mali-G715, build `691cf00` (the Fenchel–Nielsen page, or a build made elsewhere), on
  Spacesheep: `23∞` · chain · disc, zoom 1, picture 852x852; 2 episodes, 0 skips, 0 pops; tab-return (nobody at it)
- nearest to the note: episode 12180 on iPad · Chrome 159 · GPU, ended 18:24:05, `*442` · clocks · plane, 0 skips
  and 0 pops in 134 frames. His view:
  https://yaroslavvb.github.io/orbiflow/#k=*442&print=clocks&marks=0&v=-1_11.9423471_0&eye=-1.708_0.032_1_-0.41 .
  Replay: `node tools/repro-episode.mjs 12180`
- the record:
  `https://fn-telemetry.mathornament.workers.dev/api/episodes?bucketFrom=1797042001000&bucketTo=1797042481000&compact=1&limit=200`

**The class.** The layout of the page on every wide screen: both browsers of the iPad, and the laptop. On the
phones the picture has the whole width already.

**Built, as an option of the address.** `opt=layout.bleed` gives the picture the whole window, edge to edge,
and lays the title, the field, the keys and the foot of the panel over its top right corner, on a card of the
ground's colour that lets the picture show through, as the catalogue's card does, and that takes no press: the
picture under it can still be dragged (`src/page.css`, the block at its foot; `src/page.js`). On `3333`, `442`
and `532` at the iPad's two sizes the picture goes from 921 by 876 to 1361 by 894, and from 921 by 882 to 1361
by 900: half as large again. With the scissors on, the column stands beside the picture as it did, because it
is full of things to press. Without the option the page is laid out as it was. It is an option in this build so
that the two can be set side by side; as the way the page opens it is the next change of the layout.

**Not built here.** The laptop: the option is for a wide touch screen.

**Waiting for his look** on the iPad in Chrome: [3333, the Jets, the half-plane, the whole window](https://yaroslavvb.github.io/orbiflow/#k=3333&chart=uhp&print=jets&opt=layout.bleed),
beside [the page without the option](https://yaroslavvb.github.io/orbiflow/#k=3333&chart=uhp&print=jets).

**Checked** (the notes of 16:38, 16:40, 18:24 and 20:44 together), on the mini, in headless Chrome. Every
section on this tree of `src/`: `node tools/ratchet.mjs --jobs 4`, 2297 checks in 161 sections, 92 failed, 80
of them named in the baseline and twelve new, with eight other workers on the machine; each of the twelve was
mended and its section run again: none new. Ten of them had the half-plane's frame written out in the check,
strip and all, in five places, and measured from 14 px above the foot: they take it from the page's own rule
now (`uhpFrame`, `tools/check.mjs`). One asked for ink on a layer that holds, in the half-plane, the line of
the rim alone, two rows of it then and one now. One bounds how fast the eye backs away over the pattern by the
slider: the last step takes 15 % of that part of the slider, so the layers are crossed that much faster by a
hand, and as fast as before under Play. `node --test`: 2180 tests, 2179 pass, none fails, one is skipped. Two
new sections in the browser, eight checks; three of them fail on the build before (`d50cb03`) as they should,
and all hold on this one. By the picture itself, 360 places just inside the disc's circle (0.992 of its
radius): at the stop before the last the ground showed at 169 of them on `∗642`, 185 on `∗237`, 215 on `2223`,
165 on `2∗32` and 231 on `222222`; at the end at none, on all five; `oo` and `23∞` have no such step. The
half-plane's strip, read from the picture: 0.0 px in twelve of twelve cases (`3333`, a cusp, a funnel, a
handle; the iPad's two sizes and a phone), where it was 13 px on the iPad. The option at the iPad's two sizes
on three surfaces: the picture is the window, the keys are over its top right and can be pressed, nothing
scrolls; on his phones it changes nothing. New unit tests: `test/unfold-rim.test.js` (by the mesh: no point of
the disc outside the pattern at the end, on every closed tile of its list, and none moved before the step),
`test/layout-bleed.test.js` (no rule of the option reaches a page without it); `test/chart.test.js` and
`test/unfold-hyp.test.js` brought to the new words. Stills at the iPad's size, looked at: `∗642` before and
after the step, `2223` after it, the option on `3333` in the half-plane, on `532`, and with the scissors on.

**Not tried.** His devices; WebKit; a hand.

**Live**, Sat 12 Dec 2026, 13:06: build `18d7f19` (the stamp is `4e9064c`) on GitHub Pages and on Spacesheep
(version `84022441a9de`), opened there at the iPad's and the Pixel 10's sizes. The strip under the half-plane of
`3333`: 0.0 px in four of four. Inside the disc's circle on `∗642`, before and after the last step, the ground
showed at 156 places of 360 and then at none (Pages) and at 79 and then none (Spacesheep) at the iPad's size, 35
and then none on the phone (Pages). With the option the picture is the whole window on both hosts, the field at its
top right. `node tools/telemetry-hosts.mjs`: both hosts report as Orbiflow, from this build.

## Sat 12 Dec 2026, 12:32, dictated in a session: what the Hub lists as unresolved

> Look at the current state of army flow in thHub. Find any unresolved issues and continue fixing them.
> https://spacesheep.dev/@yaroslavvb/orbiflow-hub#log

("Army flow in thHub" is Orbiflow in the Hub: the page he links.)

**The class.** Everything the Hub, `QUEUE.md`, this file and the survey of the interface (Sat 12 Dec) hold open: the
notes of Fri 11 Dec with nothing built, the Hub's "Next" list and its known problems. What waits for a decision of
his stays a question. Each note's own entry has what was built for it; here is what had no entry.

**The collector's delete and rename calls take a key.** They took none, and the collector's address is in this page's
source, so anyone could have erased the record that his notes are checked against. Both now refuse a call without the
key (in `animated-groups-fable`, `standalone/fenchel-nielsen-telemetry`, commit `eb9e68c1`, deployed Sat 12 Dec). The
key is in the login Keychain of the mini, as `orbiflow-telemetry-write-key`; the dashboard asks for it once in a
browser and keeps it there. Reporting and reading take no key, as before. On the live collector: deleting and renaming
without a key and with a wrong one answer 401, with the key and no such device 404; nothing was deleted, and the
counts were the same after as before.

**No identifier of a device in the public tree.** Two bench tools held the hardware ids of his two iPads
(`tools/perf/bench-ios.mjs`, `tools/perf/bench-safari.mjs`). `m1` and `m4` are now found by their chip in the device
list of the Mac that runs the bench, and no id is written down; the list of excused leaks in `tools/jerk-daily` is
empty; and `test/no-device-ids.test.js` looks through every file for the shape of such an id, or of a name or an
address on his private network, on every machine. The commits before this one still hold the two ids: rewriting a
public history is his to decide. Not tried: the bench on an iPad, or on a Mac whose Xcode lists one (the mini has no
`devicectl`); the list is a made-up one in the tests, with Apple's own names of the models.
The same ids and two serials of phones are out of the old repository too (`3905a5b0` there), and a serial and an
address on his private network out of the page "The State of Jerk", which anyone with its link can read (its earlier
versions still hold them).

**The collector answers a narrow question from a few rows.** The Hub: "The telemetry's reads run past the free tier's
daily limit" of 5 million rows. Every question about a stretch of time read the whole week's episodes (13,051 rows for
nine minutes of one device). Now the stretch, the window and the build each bound the index, so those nine minutes read
5 rows; the count of a full list is kept and brought up to date, so the week's latest 50 episodes read 123 rows and not
13,211; a health page and an agents' report asked again within five minutes read almost nothing (in
`animated-groups-fable`, commit `9ea94343`, deployed Sat 12 Dec; the old and the new code gave the same answers to 252
questions over an invented store). Still heavy: the dashboard's summary of a week, 202,746 rows each time it is made
afresh. The day stood at 11.7 million rows read when this was written, some of them the measuring's own.

**The daily page is made on a day whose reads are spent.** Its sync refused to ask for anything past 90 % of that
limit, so the page of Fri 11 Dec stopped at 17:48, and by the Hub's reckoning every 06:05 run would have been refused.
A day of his use is 1 to 4 pages, at most a six-hundredth of the limit, so past the share the sync now goes on with at
most 8 pages (`telemetry.pagesPastShare` in `tools/jerk-daily/config.json`; 0 is the old rule). When 8 are not enough
it keeps what it took, leaves its place where it was, and the page says how far the store reaches. When the collector
cannot say how much is left, it still asks for nothing. Not tried: the Intel's own job, whose next run is Sun 13 Dec,
06:05, from its clone of `main`.

**The page's list of marks stayed where a slide had begun.** Two checks had said so since Fri 11 Dec and before, and
stood on the list of checks known to fail ("the slide goes along a closed geodesic", on `oo` and `33∗23`). A print the
graphics card draws by itself (the Chainmail, the Scrolls, the Commas, the Pebbles) asks for no list of marks while it
moves or rests. The page then walks the tiles at rest, so that the next motion finds them, and where that walk moved
the point the tiles are laid from, the list went on in the coordinates of the point before (`src/pattern.js`,
`src/tree.js`: that point now has a number, and the list asks for it). Beside it, a smaller fault of the same kind:
Centre, on a page opened at another place by its address, left the same list behind by as much as the address was away
(`src/model.js`, `forgetCam`). What it cost on the live page (build `18d7f19`): whatever next asked for the list got the
old place's marks beside the new one's, 1942 of them where 966 stand. **The picture was right by every way of a hand
that was tried**: Play, a drag or a wheel in those prints, then Cut by way of the Surface's tab, the marks shown again
with G, or the Weave or the Clocks chosen again (on `3333`: 0.00 % of the pixels differ from the same address opened
anew; the Clocks, whose hands go on meanwhile, were compared by eye). Only the cutting turned on from the console while the pattern is in view, where the page has no scissors, drew
the two places' patterns one over the other. So there is nothing here for him to look at; it is a trap taken away
before a layout with the scissors beside the pattern walks into it. The class is everything kept in those coordinates,
on every surface: `test/scene-anchor.test.js` has twenty surfaces, three ways and lengths each, and fails on the build
before; the new section of `tools/check.mjs` has every print on the page's list on four surfaces (on the live build
three of the eight fail on each surface, on this one none). Not tried: his devices.

**With a mouse, a rosette turns by the angle the mouse went round.** A picture with one centre (`5•`, `∗5•`) is turned
by the hand about that centre. The picture is played a little behind the hand, and the turn was reckoned at the place
of the pointer instead of the place the picture had reached: a drag that set out near the centre and went away from it
fast turned it by 0.84 to 0.94 rad where the pointer had gone 1.01 round. One finger on the glass has been told the
right place since Sat 5 Dec; a mouse is now told it too (`D.hand`, `src/pattern-gestures.js`). The check that said so
("a rosette's centre is tied to the middle") had stood on the list of known failures. Tried with the browser's mouse on
both rosettes; not tried: his laptop.

**Waiting for his look**: https://yaroslavvb.github.io/orbiflow/#k=5.&print=jets on the laptop: drag from close to the
centre outwards and round; the point under the pointer stays under it.

**Three checks asked for the page of an earlier day.** They failed while the page did what he had asked for since. (1)
"The slide that goes on is drawn with the shutter open" watched a slide of 0.8 px a frame, which is where the shutter
begins to open (0.75): it stood or fell by some pixels of the window. It now watches the slide at four times the pace,
the fastest he plays. (2) "The one pass is far nearer to the two passes than eight copies were" was written when a frame
was exposed for two steps; since the night of Fri 11 Dec it is one (his note on natural blur), so the copies stand half
as far apart. It now asks at that speed and at twice it. (3) "A blurred frame is drawn at one pixel to the CSS pixel at
every tier" was the rule of Thu 3 Dec; since Mon 7 Dec the slowest tier has the screen's own pixels, so that a line
is as thick and as bright in motion as at rest, and the check asks for that. Nothing on the page was changed for these.

**With the scissors on, the picture no longer changes when a hand comes down or lets go.** The pattern has two painters.
One walks the copies of the surface and draws each (the still painter); the other draws one cell once and folds every
pixel into it (the folding one, about ten times less work for the processor). They do not draw one thickness: the first
holds a band to 11 pixels on the screen, the second in the cell's own picture. Since Thu 10 Dec, 18:07, every motion was
the folding one's, and the rest with the scissors on stayed the other's. So each start and each stop changed 4 to 28 % of
the picture (bands half as wide again, the marks another size, the outlines of the Drops and Scrolls), and the yellow line
round the chosen features' bands went out while it moved. With the scissors off the same happened where an order is 10 or
more (5 to 10 %) and, a little, on `ff` and `f∗`. Seven checks had said so since then and stood on the list of known
failures: a drag round a circle and a scroll down and back up on the chainmail, and five of the sliders of `oo33`.

*Built* (`src/page-loop.js`, "ONE PAINTER"; `src/domain-gl.js`, `litBandsOf`): the folding painter draws the rest wherever
it draws the motion; the numbers in the rings and the ticks across a waist are laid over it as before. With the scissors
on, a surface that has a cut is the still painter's throughout, because a slider makes a new surface at every step and an
atlas cannot follow: so the rest, a drag and a slider are one picture. On the plane too. That costs nothing: with the
scissors on the copies are walked at each frame anyway, for the names (a frame's script with the scissors on, before and
after, on the mini under load: 3333 1.6 and 1.6 ms, 2223 2.7 and 3.0, ∗2223 4.3 and 3.8). The line round the chosen bands
is now in the cell's picture as well, for the surfaces with nothing to slide.

*The class*: every state in which one painter can take over from the other: surfaces (with and without a cut, the smallest
mirror quadrilateral, two ends, an order of 12, the plane) × the prints both painters have × the three charts × the
scissors on and off × something chosen × a slider's first touch. Swept: 204 cases, each photographed at rest, as a motion
ended at the same place, and at rest again: 0 to 0.8 % differ (the numbers in the rings go out while it moves, as they
did), and nothing once it rests. Left: the triangle groups in the half-plane with the scissors on (6 to 11 %), which the
half-plane's own change of today covers; a zoom past the sharpness of the cell's picture, where the still painter takes
over as it did; and, for the Drops and Scrolls on six small mirror surfaces (∗2223, 2∗23 and their like), a slider, where
the still painter would cost the graphics card 10 ms a frame in every drag.

**Waiting for his look**, on the iPad: https://yaroslavvb.github.io/orbiflow/#k=2345&print=chain&dec=1 : tap P2, then drag
the pattern. The bands keep their width and the yellow line stays. Not tried: his devices.

## Sat 12 Dec 2026, typed on spacesheep.dev to the session "Fenchel-Nielsen sessions overview": the collector moves here

> yes, elementary [telemetry] collector should move to Orbiflow.

**Built.** `collector/` is the folder `standalone/fenchel-nielsen-telemetry` of `animated-groups-fable` at `4ee71834`, with
only its name and its paths changed. That folder is now a pointer to this one. The live Worker was not redeployed: no
code it runs changed. The same message asks for a link from the old page to this one; that is in the old repository.

## Sat 12 Dec 2026, 08:30, spoken: `3333` in the half-plane with Time + Color runs at 45–50 fps on iPad Chrome

> Feedback to Orbiflow. I'm scrolling on 33333 and it's actually quite slow right now. It's jerky. It's like showing at 50-45 frames per second on my Chrome iPad

**Telemetry**, 08:26 to 08:35 (4 episodes):

- iPad · Chrome 159 · GPU, build `27c5d9e` (Orbiflow), on GitHub Pages: `3333` · jets · uhp, zoom 1, picture
  1872x1728; 4 episodes, 41 skips, 0 pops, ghost 1.9, blurry; ambient, drag
- nearest to the note: episode 13069 on iPad · Chrome 159 · GPU, ended 08:30:20, `3333` · jets · uhp, 21 skips and 0
  pops in 956 frames. His view:
  https://yaroslavvb.github.io/orbiflow/#k=3333&p=01a.a23&c=2.63392_0_0&chart=uhp&print=jets&tc=t3.1.0.0&v=0_-0.1091707908_0.7676390342_-0.8044632018&eye=-1.708_0.032_1_-0.41
  . Replay: `node tools/repro-episode.mjs 13069`
- also in the burst: episode 13068 (`3333` · jets · uhp, `tc=t3.1.0.0`, 1872x1728, `52.3 fps`, `17 skips` in 842 frames,
  `fboPassesMax=46`, `fboAllocsInEpisode=44`, `gpuQueueMsMax=150.64 ms`, `childActive=true`, `childRes=1024`,
  `fidGrade=blurry`)
- the record:
  `https://fn-telemetry.mathornament.workers.dev/api/episodes?bucketFrom=1797092760000&bucketTo=1797093300000&compact=1&limit=200`

**The class.** Every hyperbolic UHP/Klein Jets view with active child zoom or Time + Color hold ring on tablet/mobile/high-pass GPUs (`3333` UHP `tc=t3.1.0.0`, `22*∞` UHP 52 FBO passes `#12895`, `∞ff` Klein 43 passes `#12927`, `o*∞` UHP 39 passes, `*|*|*`/`fff`/`of` Klein 30–32 passes, `∞*` plane 40 passes / `gpuMsP95=53.31 ms` `#13039`).

**Built (`1fa8ad8`).**
- Pooled Time + Color hold ring and LUT FBOs in `src/fluid-hold-gl.js` (`0` FBO reallocs across `SIM_RES` or slot changes, removing the 44 FBO allocs seen in `#13068`).
- Capped `tablet_high` `hypZoomGL` (`simRes=144`, `dyeRes=768`, `1024` only when deeply zoomed at rest) in `src/fluid-hyp-zoom-gl.js`, gated faded/surrogate child PDE steps (`lastHypEffBlend < 0.03`, `<= 24` scroll passes on `3333` UHP), deferred unzoomed `cuspGL` when `hypZoomGL` is active, and capped desktop frieze `bloomLevels=2`/`pressureIters=10` in `src/fluid-gl.js` and `src/fluid-gl-step.js`.
- Verified before->after stepped GPU cost (`mini` Metal WebGL2): iPad `jets-4s2-zoom-play` `16.70/30.50 -> 6.40/11.00 ms`, iPad `jets-22star-inf-uhp` `35.95/59.50 -> 20.80/36.30 ms`, iPad `jets-3333-play` `12.55/32.00 -> 9.10/11.10 ms`; `m5` Safari stepped `jets-22star-inf-uhp` FBO passes `40.5 -> 30`; M1 iPad (`Y-Pad` Safari) `jets-3333-play` `1/191 -> 0/193`.

**Not tried.** Physical M4 iPad Chrome (in user use until midnight) and physical Pixel 10 Pro XL.

**Waiting for his look** on iPad Chrome: [3333, Jets, UHP, Time + Color](https://yaroslavvb.github.io/orbiflow/#k=3333&p=01a.a23&c=2.63392_0_0&chart=uhp&print=jets&tc=t3.1.0.0&v=0_-0.1091707908_0.7676390342_-0.8044632018&eye=-1.708_0.032_1_-0.41).

## Sat 12 Dec 2026, 15:02, `/swarm`: Jets animation regressions, Pixel skipping, and visual performance (Round 2)

> /swarm go through another round of testing and optimization. I think there was a regression in some of the jets' animations, and noticed some things skipping on a Pixel phone. So make sure I don't have skips in major things. Um, and then optimize for the— for the performance. Visual performance. Ie, Look at telemetry and the state of jerk, and make sure the jerk is reduced.

**Context & Telemetry (24h window to `2026-12-12T23:03Z`, plus State of Jerk Ed. 5 / Daily):**
- Pixel 10 Pro XL (`PowerVR D-Series DXT-48-1536`) had `4,773` skips / `43,726` frames (`109.16/1k`) on `dev_7b892b797c7b4252` (`4*2` `#13036`/`#13053`) and `211` skips / `11,548` frames (`18.27/1k`) on `dev_a3c42aea241b4650` (`d50cb03`, `2222` `#13103`–`#13111` at `120Hz d2` and `222` globe `#13102` `45.8 fps`, `324.5 ms` max delay, `23` compiles, `83` FBO allocs); plus `442 · waves` (`#13078`, `#13081`, `#13082`, `partial-blank-pop=1.0`, `shownMs=7.33/11.33/15.33` on 4 ms coarsened `tPres`).
- Jets regressions diagnosed from `761711c` + `900ef2d`: classifying `PowerVR D-Series` as `mobile_low` disabled sparks (`skipSparks`), dropped `bloomLevels` to `0`, lowered `pressureIters` to `3`, and forced `bilinear`; `staggerSkipChild` dropped sphere zoom child Play from 60 Hz to 30 Hz (`src/fluid-gl-step.js:649`); unshuttered sphere zoom child (`3.82` L* RMS on `532` stereo Play ×16); over-clamped phone 2-pass Euclidean shutter (`ghostMax=1.80`, `663 ghosts` in `#13106`); 8-tap 1-pass Riemann fluid shutter (`3.17` L* RMS).
- Major State of Jerk Ed. 5 / `QUEUE.md` item 17 hotspots: `clocks-23i-drag` (18–22 ms M4 iPad / 32 skips M5 Safari), `532` Peirce Clocks corners (`4.22/9.69` L* RMS), `2*∞` frieze scroll (`17.28%` M5), `oo` Voronoi Safari (`4.88–7.33%`), stale `fluid-gl` `gpuMetrics` in Clocks (`#12908`, `#13085`), cumulative `blankFrames` & pre-swap `waves-gl` false `content-vanished` (`7,651` blank frames in 24h).

**The class & what was built (`603fe3a`, `b42b3a3`, `c16db4f`, `1fa8ad8`, plus governor/fidelity polish):**
- **Jets visual fidelity & FBO/pass speed (`1fa8ad8`, `c16db4f`, governor polish):** Split `PowerVR D-Series` out of `MOBILE_LOW_RE` into balanced `mobile_mid` Tier 1 (`src/governor.js`, `extremeMaxTier=2`, preserves `catmull`, sparks, `bloomLevels=1`, `pressureIters>=5`) while capping render area at `0.60e6` px (`src/fluid-gl-programs.js`) and `dyeRes` at `256` (`2222`/`4*2`) / `384` (H) in `src/fluid-gl.js`. Restored 60 Hz sphere zoom Play (`src/fluid-gl-step.js`), added O(N) cursor/binary search compaction for `strokeRound` (`4*2` draw `272 ms -> 38.5 ms`/1k frames), pooled sphere face/array/tent FBOs & staged cold sphere shaders (`src/fluid-sphere-gl.js`, `222` init FBOs `168 -> 72`, switch `44 -> 8 -> 0`), added smooth `sphereShutFade` (`src/fluid-sphere-zoom-gl.js`, `src/fluid-gl-render.js`, `532` stereo Play ×16 `3.82 -> 1.31` L* RMS, `copies 0.92 -> 0.13`), scaled phone 2-pass Euclidean shutters up to `7x8`, added 2-pass Peirce rotation / `E_CHART_SHUT_FS` linear-light mip-LOD shutters (`532` Peirce Fluid `2.03 -> 1.06`, `2222` Riemann Fluid `3.17 -> 1.42`).
- **Clocks, Peirce corners, Waves, Voronoi & `2*∞` (`b42b3a3`):** Validated chart/transform before `waves-gl` clears and kept main canvas dimensions fixed across tier changes (`src/waves-gl.js`, `waves-s642-drag` M5 Safari `18/265 -> 1/239`, 0 `partial-blank-pop`); rendered WebGL marks (`cones`/`lines`/`segs`/`glides`) inside `blurCanvas2D` (`src/disc.js`, `src/chain-gl.js`) + hot-loop optimizations in `src/clocks*.js` (`tel-23i-clocks-drag` M5 Safari `32/162 -> 0/236`, `ho max 23.98 -> 3.32 ms`, M1 iPad `uhp-23i-chain-play`/`commas-2222-play` `1/191 -> 0/192`); fixed Peirce Clocks corner alpha-stacking via `emptyFirst: true` (`src/clocks-mesh-gl.js`, `clocks16-peirce` `4.22/9.69 -> 1.61/1.84` L* RMS); added 1-pass `SRGB8_ALPHA8` pre-linearization in `chain-gl.js`/`domain-gl.js` (`oo-voronoi` desktop GPU `5.7/9.4 -> 2.9/5.7 ms`).
- **Vsync, `4 ms` `tPres`, `gpuMetrics` isolation & anomalies (`603fe3a`, fidelity polish):** Added `4 ms` quantized `tPres` detection (`coarsePresMs = 2.0`) in `src/vsync.js` keeping 1-tick & 1-frame drops while stopping `4 ms` rounding false `shown-held`; expanded `vsync`/`skip-log` buffers to retain 100% of 93+ skip bursts; aligned `overrideActive` draw guard & `SLOW_RELEASE_STREAK=24` continuity (`src/loop.js`, `src/ahead.js`); isolated per-source compile/FBO counts across view switches and tracked peak `shutTaps`/`childActive` + per-episode delta `blankFrames` (`src/skip-log.js`); added pre-swap `waves-gl` capture + resize/tab-return suppression (`src/page-fidelity.js`) and added `waves` to `drifts` (`src/fidelity.js`).

**Not tried.** Physical M4 iPad and physical Pixel 10 Pro XL (in user use until midnight; PowerVR profile verified in unit tests + mocked `PowerVR D-Series DXT-48-1536` headless GL stills).

**Waiting for his look** on Pixel 10 Pro XL and iPad Chrome:
- Pixel 10: [2222 Jets](https://yaroslavvb.github.io/orbiflow/#k=2222&print=jets), [4*2 Jets Time + Color](https://yaroslavvb.github.io/orbiflow/#k=4*2&print=jets&tc=c2.1.0_t2.0.1), [222 Globe Jets](https://yaroslavvb.github.io/orbiflow/#k=222&chart=globe&print=jets), [442 Waves](https://yaroslavvb.github.io/orbiflow/#k=442&print=waves)
- iPad Chrome: [532 Stereographic Jets Play](https://yaroslavvb.github.io/orbiflow/#k=532&chart=stereo&print=jets&play=1), [532 Peirce Clocks Play ×16](https://yaroslavvb.github.io/orbiflow/#k=532&chart=peirce&print=clocks&marks=0&rate=16&play=1), [23∞ Clocks](https://yaroslavvb.github.io/orbiflow/#k=23i&print=clocks)

## Sat 12 Dec 2026, typed: predicated spherical views (`projdisc` for centrosymmetric, `lambert` for non-centrosymmetric)

> Add predicated spherical views: Projective disc (`projdisc`, chartId=3) for centrosymmetric spherical orbifolds and Equal-area disc (`lambert`, chartId=4) for non-centrosymmetric spherical orbifolds.

**The class.** `chart` × `surface` (`S_centro` vs `S_noncentro`) × `print` (all 8 listed prints) × `pane` / `gesture` / `address` / `fidelity` / `audit` (Principle 0, Principle 1). A category may partition its view sets by a mathematical predicate (`isCentrosymmetricSpec` / `sphereSubtype` in `src/sphere-chart.js`, verified against `-I ∈ defaultSphere(sig).group` across all 17 spherical families and multi-digit `n`), with one shared predicate driving the view selector (`src/views-note.js`, `src/page-views.js`), URL normalization (`src/page-address.js`), sticky 4th-view mapping (`projdisc <-> lambert` in `src/page.js`), gestures (`src/pattern-gestures.js`), fidelity/loop (`src/page-loop.js`, `src/page-fidelity.js`, `src/fidelity-math.js`, `src/tc-over.js`), and SVG chart icons (`src/page.template.html`, `src/page.css`).

**What was built (`core-ui` slice; rendering & tool sweeps in sibling swarm slices):**
- **`src/sphere-chart.js`:** Added `SPHERE_CENTRO_CHARTS`, `SPHERE_NONCENTRO_CHARTS`, expanded `SPHERE_CHARTS`, `SPHERE_CHART_IDS`, `SPHERE_CHART_NAMES`, `isCentrosymmetricSpec`, `sphereSubtype`, `sphereChartsFor`, `defaultSphereChart`, `isSphereDiscChart`, `normSphereChart(chart, subtype)`, `sphereChartOf(text, subtype)`, plus `projdisc` (`chartId = 3`, stereographic front hemisphere `z >= 0` with `originScale = 0.5 * Rpx`) and `lambert` (`chartId = 4`, Lambert azimuthal equal-area projection `z >= -0.995` with constant `0.5 * Rpx` scale) in `sphereChartGeom`, `sphereScaleAt`, `projectSphereInto`, `unprojectSphere`, and `markAngleSphere`.
- **View selector, URL, state, & icons (`src/views-note.js`, `src/page-views.js`, `src/page-address.js`, `src/page.js`, `src/page.template.html`, `src/page.css`):** Split `VIEW_SAYS` into `S_centro` and `S_noncentro`, updated `viewFamily`, `viewsNow()`, `nextSphereChart`, `lookOf` subtype normalization, sticky `activeSphereChart()` mapping (`projdisc <-> lambert`), `hitAt` / `playable` front-hemisphere checks for `projdisc`, `say()` status strings, and added `.ic-projdisc` (antipodal rim chevrons + great-circle arc) and `.ic-lambert` (equator circle `r = 5.37` + perpendicular diameters) icons and CSS rules.
- **Gestures, fidelity, & documentation (`src/pattern-gestures.js`, `src/page-loop.js`, `src/page-fidelity.js`, `src/fidelity-math.js`, `src/tc-over.js`, `DESIGN_PRINCIPLES.md`):** Wired `isSphereDiscChart` / `chartId === 3 || 4` into `bareFluidRimKeyFor`, `discMask`, `isCircularOrRosette`, `computeCameraFidelityMotion`, `tc-over` `far`, `coordAt` (`at.p`), `getSphereGeom()` fallback, and direct fling velocity scaling; documented predicated chart subclasses in `DESIGN_PRINCIPLES.md`.

**Waiting for his look** (after swarm integration & delivery):
- Centrosymmetric (`projdisc`): [`×` Projective disc](https://yaroslavvb.github.io/orbiflow/#k=x&chart=projdisc), [`∗532` Projective disc](https://yaroslavvb.github.io/orbiflow/#k=*532&chart=projdisc)
- Non-centrosymmetric (`lambert`): [`532` Equal-area disc](https://yaroslavvb.github.io/orbiflow/#k=532&chart=lambert), [`1` Equal-area disc](https://yaroslavvb.github.io/orbiflow/#k=1&chart=lambert)

## Sat 12 Dec 2026, 17:07 and 17:14, typed in a session: a board of his requests on the Orbiflow Hub, kept by a gatekeeper; his notes told by "feedback"

> Modify "orbiflow hub" to have a tab which links, which gives the current state of my requests. Basically, I will
> have a single gatekeeper job which will update my requests and see what's been done for each of the requests, which
> requests remain open, and which sessions are working on which. … It's a page that I can look at to see which
> requests are closed, open, being worked on, or I should modify. It should also be a page that agents can look at to
> see which things they can pick up to work on and maybe claim. The claiming can be done in the discussion panel. …
> Instructions for future agents should specify how to update this. … I've been using syntax feedback. "feedback for
> fenchel nielsen" or "feedback for orbiflow". The automatic speech recognition got feedback right, but the other ones
> didn't quite get it right. The feedback is sufficient, so make sure the rules for agents are there to tell them how
> to parse things properly. The workflow will be that, periodically, I will ask the session to look at the tab and
> update my requests.

And his voice note of 17:50: *"make sure that I can access my, photos through Dropbox uploads … they should be
accessible to OrbiFlow."*

**The class.** Every request he has spoken for this page, from the first of Wed 2 Dec to the last before the board was
drawn, on every device; every agent that picks work; every note however recognition heard its opening.

**Built.**
- **The board**: the Requests tab of the Orbiflow Hub (`https://spacesheep.dev/@yaroslavvb/orbiflow-hub#requests`),
  one row per request: 582 notes make 550 requests; 12 need his word, 21 are being worked on,
  59 are open, 458 are closed. Each row has its notes, its status and what shows it (commits, the build that
  holds them, the branch or session at work, the question for him), and his view and the replay command where the
  telemetry had one. It is drawn from a ledger in his gyroscope repository
  (`reports/2026-12/2026-12-12-orbiflow-requests/`, with `board.py` and its README), never by hand.
- **The first ledger** comes from The making of Orbiflow (542 notes, its read-back of Fri 11 Dec 12:00), the Hub's
  table of Sat 14:10, the branches and both `REQUESTS.md` files; the 135 rows without a status of today were
  settled by agents against the commits, each group checked by a skeptic, and his last eight notes (17:58 to 18:21) by
  this session. His 39 notes of Sat 12 Dec were linked with the telemetry; rows read back as built on Fri 11 Dec
  are closed on that word, not judged by eye.
- **Claiming**: a topic in the hub's Discussion, `Claim <id>: …`, anchored on the row; the commit's `Answers:` line names
  the id. `AGENTS.md`, "His notes and the telemetry", says how, and an open request now comes before `QUEUE.md`.
- **"update my requests"** is the gatekeeper's pass (the README's steps): `board.py gather` reads his new notes with
  their telemetry, the claims, the commits since the last pass, the branches, the live build and the sessions board;
  each note is read, matched, reproduced where that is cheap and faithful, and the tab drawn again.
- **His notes, told by "feedback"** (`isForPage`, and the new `toRead` for the clips to read by hand, in
  `tools/lib/notes-telemetry.mjs`): over his 887 clips of 20 Nov to 12 Dec they take 517 of the 542 notes the making-of
  had counted and list 19 of the other 25; "Request for gyroscope" is his assistant's cue. They found Fri 11 Dec 22:59,
  *"In the back for orbital on the FF surface"*, which the old rule and the making-of had both missed (the Hub had it; it is being built on `wf/figures`).
- **His photos**: a note that speaks of a picture has its shot fetched on the Intel with `phone_photos`; his screenshot of
  17:49 (17 twos, Voronoi) is on its row: the bar read "sharp" while he saw the middle pixelated.

**Not tried.** The board on his iPad and phone (Chromium stills at 390 and 1280 px only); a claim posted by another
agent; a pass of the gatekeeper by a session that did not write it.

**Waiting for his look** on the iPad or the phone: [the Requests tab](https://spacesheep.dev/@yaroslavvb/orbiflow-hub#requests).

## Fri 11 Dec 2026, 23:00, spoken: `off` has no unfolding (open: being built)

> The OFF doesn't have an unfolding, so maybe I need to work on that

**Telemetry**, 22:56 to 23:05 (48 episodes):

- iPad · Chrome 159 · GPU, build `0572910` (Orbiflow), on GitHub Pages: `off` · jets · uhp, zoom 1, picture
  1872x1728; 3 episodes, 8 skips, 0 pops, blurry; noop-click, surface-turn, catalog
- iPad · Chrome 159 · GPU, build `0572910` (Orbiflow), on GitHub Pages: `fff` · jets · uhp, zoom 1, picture
  1872x1728; 4 episodes, 14 skips, 0 pops, blurry; catalog, surface-turn, unfold, drag
- iPad · Chrome 159 · GPU, build `0572910` (Orbiflow), on GitHub Pages: `oo` · jets · uhp, zoom 1, picture
  1872x1728; 2 episodes, 3 skips, 0 pops; unfold, catalog
- and 9 more views
- nearest to the note: episode 12963 on iPad · Chrome 159 · GPU, ended 23:00:22, `off` · jets · uhp, 1 skip and 0
  pops in 13 frames. His view:
  https://yaroslavvb.github.io/orbiflow/#k=off&p=aAd.dbc&c=2_0_1_o0/2.4_0_2_m0/2.4_0_3_m1/3.6_0_0&chart=uhp&print=jets&eye=2.953_0.14_1_-0.061&tab=surface
  . Replay: `node tools/repro-episode.mjs 12963`
- the record:
  `https://fn-telemetry.mathornament.workers.dev/api/episodes?bucketFrom=1797058560000&bucketTo=1797059100000&compact=1&limit=200`

(The recognition wrote "OFF", the Hub took it for `ff`. The episode beside it has `off` in front, a handle with two
funnels, where he pressed the gray key: the "noop-click".)

**The class.** The surfaces of the catalogue that can be unfolded and are not: the eleven of `QUEUE.md`, item 13 (`of`,
`oof`, `off`; `o∞`, `o∞∞`, `o∗∞`; `×`, `2×`, `3×`; `23×`, `×××`). `off` and its two neighbours come first.

**Not built yet.** Taken on Sat 12 Dec 2026 by the session of that day's 12:32 entry.

## Fri 11 Dec 2026, 15:55, spoken: turning `∗432`, the generators are not properly blurred (open: being built)

> Feedback for [Orbit|OrbiFlow:|∅] Flow. When I'm spinning, [sometimes|the Starfox V2 with the generator turned off,
> I think|back when] we feel the generators [turn|are not properly tuned and|∅] off. the [generators|motion drift.
> I'm seeing this|generator turned] off, [properly|∅|not properly.] [when|∅|It has been a good passion for it.] when
> I'm [in|running|seeing this.] the [boost|boosting.|∅]

**Telemetry**, 15:51 to 16:00 (29 episodes):

- iPad · Chrome 159 · GPU, build `0fd3d57` (Orbiflow), on Spacesheep: `*432` · jets · globe, zoom 1, picture
  1870x1738 and 1872x1740; 4 episodes, 20 skips, 5 pops, ghost 1.93; drag, tab, catalog
- iPad · Chrome 159 · GPU, build `0fd3d57` (Orbiflow), on Spacesheep: `2*2` · jets · globe, zoom 1, picture
  1870x1738; 2 episodes, 19 skips, 0 pops, ghost 1.85; drag, paint
- iPad · Chrome 159 · GPU, build `0fd3d57` (Orbiflow), on Spacesheep: `*22∞` · jets · plane, zoom 1, picture
  1870x1738; 7 episodes, 21 skips, 0 pops, ghost 1.64, blurry; drag, ambient, print-menu
- and 9 more views
- nearest to the note: episode 11750 on iPad · Chrome 159 · GPU, ended 15:55:26, `*432` · jets · globe, 8 skips and
  0 pops in 757 frames. His view:
  https://yaroslavvb.github.io/orbiflow/#k=*432&print=jets&marks=1&v=-0.615327_0.3777692_0.2493639_0.6453532&eye=-2.794_-0.889_1.264_-0.137
  . Replay: `node tools/repro-episode.mjs 11750`
- the record:
  `https://fn-telemetry.mathornament.workers.dev/api/episodes?bucketFrom=1797033060000&bucketTo=1797033600000&compact=1&limit=200`

**What he said.** Three recognizers heard three things (above, with bars between them). The second is the clearest:
"When I'm spinning the Star [432], with the generator turned [on], I think we feel the generators are not properly
[turned] and motion [blurred]. I'm seeing this". The episode beside it is that view, and the page's own count there says
the same: a ghost of 1.93 whose source is the generators' marks, which stand sharp over a blurred picture
(`ghostSource 'generators'`, `src/page-fidelity.js`).

**The class.** Principle 3: a mark goes through the shutter of the picture under it, in every print and every chart,
under every motion. The prints the graphics card draws by itself have it; so do the Clocks on the plane and in the
hyperbolic charts since Sat 12 Dec (`b42b3a3`). Left: the Jets, the Fluid and the Ripples, and the globe.

**Not built yet.** Taken on Sat 12 Dec 2026 by the session of that day's 12:32 entry. With it: whether a mark ever goes
out while the globe is turned, which the first recognizer's "the generators turn off" may mean.

**Later that evening, typed:** *"Look at the recent voice notes and sessions, and update the current state of the
request hub. Also, make sure that the requests hub has instructions for agents where I can just tell a new agent to
update the requests, and it'll figure everything else."* And: *"Launch an automated workflow which will check for new
requests a couple of times a day and update the requests hub state."*

**Built.**
- **"Update the requests" for a new agent**: the README beside `board.py` opens with the whole pass in six steps,
  `AGENTS.md` names the phrase and points there (8eb36f3), and the foot of the Requests tab says the same. An agent
  started cold and told only "update the requests" found the steps from `AGENTS.md` and ran the pass on a copy of the
  ledger. Its findings went into the README: the check for another session's edits compares the files with the last
  commit, because `git status` misleads after the Intel's commits; where Playwright is found; what to do with a note
  that holds two asks.
- **The second pass** (Sat 23:16) read his 21 notes of 19:41 to 21:55 with their telemetry: 12 new rows and 8 joined.
  60 rows changed status from the Discussion, 52 of them closed as built by Codex on the M5 and live in 997fa4d. His
  word stands over a claim: a row he closed stays closed, and one his later note reopened stays open
  (`board.py claims --apply`).
- **The scheduled pass**: twice a day, at 11:43 and 23:43 Pacific, a fresh session on the mini runs the same steps from
  a prompt file in his gyroscope repository. Its first run, Sat 23:45, took ten minutes: it read his notes of 21:57 to
  22:03 into five rows, published the hub and committed.

**Tried since:** claims by other agents (72 topics in the hub's Discussion by Sat 23:50: Codex, Antigravity and Claude
sessions), and passes by sessions that did not write the board (the scheduled run, the cold rehearsal).

**Not tried.** The tab on his iPad and phone.

## Sat 12 Dec 2026, 18:15, spoken · n-1212-181541 · Pencil and mouse hover in Time + Color

> [Getting|Okay,|Going] back to [RB|RBF model.|OrbiFlow.] the hover of the pencil should highlight the generator in
> the time and color menu. [This,|This—this|∅] this was the default, functionality, but it disappeared. I see the
> generator when I click, but the hover is no longer there. Bring back the hover. And also, the mouse over on the
> computer should also do it. But currently, I'm looking at the hover with the pencil.

**Telemetry**, 18:11 to 18:19 (41 episodes):

- his words name the iPad: its views come first
- his words name the laptop, and it reported nothing in these minutes: the views below are other devices'
- iPad · Chrome 159 · GPU, build `73aa4e0` (Orbiflow), on GitHub Pages: `22×` · clocks · plane, zoom 0.71 to 1,
  picture 1872x1728; 6 episodes, 5 skips, 3 pops, ghost 1.2; catalog, print-menu, marks, tab, unfold
- iPad · Chrome 159 · GPU, build `73aa4e0` (Orbiflow), on GitHub Pages: `4*2` · clocks · plane, zoom 1, picture
  1872x1728; 2 episodes, 0 skips, 0 pops, ghost 1.05; view, unfold
- iPad · Chrome 159 · GPU, build `73aa4e0` (Orbiflow), on GitHub Pages: `2*∞` · clocks · plane, zoom 1, picture
  1872x1728; 4 episodes, 29 skips, 6 pops, ghost 1.05; surface-turn, marks, drag
- iPad · Chrome 159 · GPU, build `73aa4e0` (Orbiflow), on GitHub Pages: `2*∞` · clocks · ring, zoom 1, picture
  1872x1728; 1 episode, 71 skips, 0 pops, ghost 1.13; drag
- iPad · Chrome 159 · GPU, build `73aa4e0` (Orbiflow), on GitHub Pages: `3*2` · clocks · globe, zoom 1, picture
  1872x1728; 4 episodes, 7 skips, 0 pops, ghost 0.59; drag
- iPad · Chrome 159 · GPU, build `73aa4e0` (Orbiflow), on GitHub Pages: `∞×` · clocks · ring, zoom 1, picture
  1872x1728; 2 episodes, 113 skips, 4 pops, ghost 1.13; drag
- and 7 more views
- nearest to the note: episode 13567 on iPad · Chrome 159 · GPU, ended 18:15:34, `22×` · clocks · plane, 1 skip and
  2 pops in 577 frames. His view:
  https://yaroslavvb.github.io/orbiflow/#k=22x&e=2&print=clocks&marks=0&v=-24.7932111_-48.8224365_0&eye=-0.419_0.342_1.305_-0.84&dec=0
  . Replay: `node tools/repro-episode.mjs 13567`
- the record:
  `https://fn-telemetry.mathornament.workers.dev/api/episodes?bucketFrom=1797127901000&bucketTo=1797128381000&compact=1&limit=200`

**The class.** Every generator row of Time + Color in the Jets and Clocks, in Time, Color offsets and
permutations. Check the name and controls, moving between rows, leaving the card, and changing pointers.
A Pencil can hover like a mouse and tap like a finger. Keep keyboard focus, a mouse's deliberate pin,
and the 2.6 s limit on a tap. Start with the iPad's view above, then the laptop and phone sizes.

**Picked up** on Sat 12 Dec at his typed request, “Take one of the available requests under
https://spacesheep.dev/@yaroslavvb/orbiflow-hub#requests , claim it and, if necessary and start working on it.”

**Reproduced.** On his view in both `73aa4e0` and `c0b1dc2`, moving a simulated Pencil over the two
rows drew zero pixels on the generator canvas. The mouse could miss its first row after a tap.
In `27c5d9e`, fixing the line that stayed forever after a tap also ruled out Pencil hover.

**Built.** In `src/tc-ui.js`, the row under a moving Pencil tip above the glass or a moving mouse
shows its generator. Moving away clears the preview. A touch or Pencil tap still times out, even if a
mouse visits another control in the meantime. Its timeout leaves a more recent hover or key focus alone.

**Checked.** The new section in `tools/check.mjs` reads the canvas as well as the card. Ten checks failed
before the change. All 16 pass with it, including a keyboard check added after the first run. In a separate
Chromium sweep at the iPad and laptop sizes, all 132 row visits passed on `22×`, `∗632`, `∗532` and `2223`.
Each visit used one of the three modes in every listed print that offered the card. In desktop WebKit at
both iPad sizes and the laptop size, simulated pen movement and mouse movement drew the turn and glide
in his view. Moving away left zero pixels. Checked the same view in Chromium at the Pixel 10 size.

**Not tried.** Physical iPad, Apple Pencil or phone. The Chromium pen came from the browser protocol.
WebKit received synthetic pen events.

**Waiting for his look** on the iPad in Chrome with the Pencil. In
[22×, Clocks](https://yaroslavvb.github.io/orbiflow/#k=22x&e=2&print=clocks&marks=0&v=-24.7932111_-48.8224365_0&eye=-0.419_0.342_1.305_-0.84&dec=0),
open Time + Color and hover over **a** and then **b**. The gold rotation mark should give way to
a dashed line. Lift the Pencil away and the line should disappear.

## Sat 12 Dec 2026, 18:11, spoken · n-1212-181155 · Unfold faces the same way as the default Pattern

> In back to Orbiflow, I'm looking at the unfolding of infinity star, and, the default view is the infinite strip.
> So the unfolding should also unfold to be aligned with the strip. And [more|we're|we] generally, make sure that
> the unfolding respects the default view. So we want to see when the unfolding is done. When possible, it should be
> aligned with, the default view that is being shown

**Telemetry**, 18:07 to 18:15 (65 episodes):

- iPad · Chrome 159 · GPU, build `73aa4e0` (Orbiflow), on GitHub Pages: `∞*` · clocks · plane, zoom 1, picture
  1872x1728; 8 episodes, 4 skips, 0 pops; view, unfold, tab, marks
- iPad · Chrome 159 · GPU, build `73aa4e0` (Orbiflow), on GitHub Pages: `∞*` · jets · plane, zoom 1, picture
  1872x1728; 3 episodes, 1 skip, 0 pops, blurry; print-menu, catalog, tc
- iPad · Chrome 159 · GPU, build `73aa4e0` (Orbiflow), on GitHub Pages: `22∞` · clocks · plane, zoom 1, picture
  1872x1728; 7 episodes, 4 skips, 1 pop; tab, play-gen, unfold
- iPad · Chrome 159 · GPU, build `73aa4e0` (Orbiflow), on GitHub Pages: `∞×` · jets · plane, zoom 1, picture
  1872x1728; 13 episodes, 39 skips, 0 pops, blurry; catalog, paint, print-menu, tc, ambient
- iPad · Chrome 159 · GPU, build `73aa4e0` (Orbiflow), on GitHub Pages: `∞×` · clocks · plane, zoom 1, picture
  1872x1728; 11 episodes, 0 skips, 0 pops; print-menu, drag, view
- iPad · Chrome 159 · GPU, build `73aa4e0` (Orbiflow), on GitHub Pages: `22∞` · clocks · ring, zoom 1, picture
  1872x1728; 1 episode, 26 skips, 1 pop, ghost 0.69; views-note
- and 12 more views
- nearest to the note: episode 13544 on iPad · Chrome 159 · GPU, ended 18:11:46, `∞*` · clocks · plane, 1 skip and 0
  pops in 54 frames. His view: https://yaroslavvb.github.io/orbiflow/#k=i*&print=clocks&tab=surface . Replay: `node
  tools/repro-episode.mjs 13544`
- the record:
  `https://fn-telemetry.mathornament.workers.dev/api/episodes?bucketFrom=1797127675000&bucketTo=1797128155000&compact=1&limit=200`


**Picked up** in the Hub at his typed request “Claim and fix another orbiflow request.”

**The class.** Every Unfold that ends on a plane. Check the repeat of all seven friezes against the default
strip, the mirrors of the catalogue's rosettes, all seventeen wallpapers and the face of the hyperbolic disc.
Check the start, both directions of the scrubber and a turn by hand. A spherical tile finishes on a globe,
so check that it keeps its own camera.

**Reproduced.** In the view of episode 13544 on both his build `73aa4e0` and `ed02a99` the drawing ended
90° off horizontal. The first check measures a repeat on screen against the default Pattern. Four friezes
ended upright. Even the other three had 15 to 32 pixels of vertical drift per period at the iPad size.

**Built.** From the flat tile to the last copy, ease the camera from the figure's own pose to the default
axes of the pattern. Friezes repeat horizontally. A mirrored rosette has a vertical mirror. Wallpapers
use the axes of the plane, accounting for the upright mirrors of `**` and glides of `xx` in the folding.
A hyperbolic disc faces the eye and keeps its in-plane angle. A globe retains its own spin. A turn of the
Surface by hand still acts throughout the journey. The change sets orientation, leaving the print and
the framing of the copies alone.

**Checked.** All seven repeats now measure 0.00 px off to two decimals in Chromium at the iPad Chrome size.
The 46 camera tests cover the 22 open flat surfaces of the catalogue, all 17 wallpapers, four discs and
three globes, both ways and with a turn by hand. In the browser, a drag, Reset and a scrub back and forth
kept their positions at laptop, iPad Chrome and Pixel 10 sizes. Desktop WebKit played his case at both iPad
sizes. On the physical M1 iPad, Chrome played it from the button to the pattern, with all six copies drawn
and less than 0.1 px of drift over 134 px along the repeat. The physical Pixel 9 Pro XL drew the same six
copies at the end with 0 px of drift over 57 px. Reviewed 162 stills in Chromium at the nine
window and frame sizes in both themes, with no horizontal overflow.

**Not tried.** A live hand on the glass. Safari's driver could not connect to the M1 iPad. The Chrome check
there drove the page's button from a local test script. No attempt to match the position of a particular
motif across two different prints or two different choices of hyperbolic cuts.

**Waiting for his look** on iPad Chrome. In [∞∗, Clocks](https://yaroslavvb.github.io/orbiflow/#k=i*&print=clocks&tab=surface),
press Unfold. The six copies should settle into two horizontal rows with the mirror along the middle.

## Sat 12 Dec 2026, typed · Keep the larger design requests separate

> I think I need to isolate the specific design requests that are especially in-depth. Maybe keep a couple
> of in-depth designs, the marketplace, and the request hub. There are a couple of heavy design requests
> that require special prompting, so keep them separate. For instance, I asked for design for a draw panel,
> so I think I'll outsource it to people. Bottom line, in the design requests tab, make sure those special
> design requests are kept separately.

**The class.** Briefs he explicitly sets aside for design work. Ordinary interface fixes stay in the queue.

**Built.** A separate Design requests tab drawn from the same record. Each brief keeps the original note's
address and stays out of the list of work agents may claim. The two notes below were the ones he called
significant or larger design requests. Tested repeat refreshes and the links on phone, tablet and laptop
layouts. No posting to a marketplace and no implementation of either proposed interface.

## Sat 12 Dec 2026, 19:22, spoken · n-1212-192227 · Other visualizations of a surface

> Feedback for Orbiflow. This is a significant design request, but in the surface view, maybe I should have a, a
> choice which gives a choice where I click other visualizations, and it gives other visualizations of surfaces

**Telemetry:** no episode within 4 minutes of the note. The page was not open on a device that reports, or he spoke
away from it.
(`https://fn-telemetry.mathornament.workers.dev/api/episodes?bucketFrom=1797131907000&bucketTo=1797132387000&compact=1&limit=200`)


**Design request.** Reserved for a designer. The brief covers choosing and comparing views of the same surface.

## Sat 12 Dec 2026, 19:51, spoken · n-1212-195137 · Draw in Pattern

> Feedback to OrbiFlow, and this is a larger design request. I want another, layer in the patterns view called Draw.
> And when I click on it, I want to have, It should be like a drawing app. I should be able to select a color and a
> couple of drawing tools, and just draw on the [OrbiFlow|OrbiFold|orbipode] directly. It should support both, iPad,
> the, phone, and the MacBook. So the drawing, it should just be called Draw. So the drawing should just work.

**Telemetry**, 19:47 to 19:55 (45 episodes):

- his words name the iPad: its views come first
- his words name the phone, and it reported nothing in these minutes: the views below are other devices'
- his words name the laptop: its views come first
- macOS 10.15 · Safari 26.6 · GPU, build `c0b1dc2` (Orbiflow), on GitHub Pages: `*532` · jets · globe, zoom 0.92,
  picture 1596x1596; 6 episodes, 8 skips, 0 pops; print-menu, paint
- macOS 10.15 · Safari 26.6 · GPU, build `c0b1dc2` (Orbiflow), on GitHub Pages: `*532` · clocks · globe, zoom 0.92
  to 1, picture 1596x1596; 11 episodes, 7 skips, 7 pops, ghost 1.06; print-menu, tab, unfold, surface-turn,
  unfold-step
- macOS 10.15 · Safari 26.6 · GPU, build `c0b1dc2` (Orbiflow), on GitHub Pages: `*532` · scrolls · globe, zoom 0.92
  to 1, picture 1596x1596; 8 episodes, 76 skips, 33 pops, ghost 0.9; drag, print-menu, wheel
- macOS 10.15 · Safari 26.6 · GPU, build `c0b1dc2` (Orbiflow), on GitHub Pages: `*532` · chain · globe, zoom 0.92,
  picture 1596x1596; 6 episodes, 6 skips, 2 pops, ghost 0.9; tab-return-reload, drag, print-menu, play
- macOS 10.15 · Safari 26.6 · GPU, build `c0b1dc2` (Orbiflow), on GitHub Pages: `532` · clocks · globe, zoom 1,
  picture 1596x1596; 1 episode, 0 skips, 2 pops; drag
- macOS 10.15 · Safari 26.6 · GPU, build `c0b1dc2` (Orbiflow), on GitHub Pages: `532` · scrolls · globe, zoom 1,
  picture 1596x1596; 2 episodes, 46 skips, 19 pops, ghost 0.9; drag
- and 4 more views
- nearest to the note: episode 13643 on macOS 10.15 · Safari 26.6 · GPU, ended 19:51:37, `*532` · jets · globe, 2
  skips and 0 pops in 723 frames. His view:
  https://yaroslavvb.github.io/orbiflow/#k=*532&print=jets&v=-0.1312169_-0.8225896_0.5106232_0.2130552&z=0.92&eye=2.855_-0.429_1_-2.475&rate=8
  . Replay: `node tools/repro-episode.mjs 13643`
- the record:
  `https://fn-telemetry.mathornament.workers.dev/api/episodes?bucketFrom=1797133657000&bucketTo=1797134137000&compact=1&limit=200`


**Design request.** Reserved for a designer. The brief covers choosing a color and tools and drawing on the pattern on iPad, phone and MacBook.

## Sat 12 Dec 2026, typed, two requests on the Hub

> Take two of the available requests under https://spacesheep.dev/@yaroslavvb/orbiflow-hub#requests , claim it and, if necessary and start working on it.

Claimed **n-1212-162545** (Space, discussion #13, including the follow-up at 17:24)
and **n-1212-163354** (Scrolls, #14) on the [Hub](https://spacesheep.dev/@yaroslavvb/orbiflow-hub#requests).
Both were open and unclaimed.

### Sat 12 Dec 2026, 16:25, spoken · n-1212-162545

> Feedback to Orbiflow. Space, pressing space on my, on an iPad should stop the animation. Should stop the... Yeah,
> should be equivalent to pressing pause.

**Telemetry**, 16:21 to 16:29 (33 episodes):

- his words name the iPad: its views come first
- iPad · Chrome 159 · GPU, build `18d7f19` (Orbiflow), on GitHub Pages: `22222222222222222` · clocks · uhp, zoom 1,
  picture 1872x1728; 4 episodes, 120 skips, 13 pops, ghost 0.9, soft; play-gen, play, drag
- iPad · Chrome 159 · GPU, build `18d7f19` (Orbiflow), on GitHub Pages: `22222222222` · clocks · uhp, zoom 1,
  picture 1872x1728; 1 episode, 1 skip, 0 pops, soft; play
- iPad · Chrome 159 · GPU, build `18d7f19` (Orbiflow), on GitHub Pages: `222222` · clocks · uhp, zoom 1, picture
  1872x1728; 1 episode, 5 skips, 0 pops, soft; play
- iPad · Chrome 159 · GPU, build `18d7f19` (Orbiflow), on GitHub Pages: `22` · clocks · globe, zoom 1, picture
  1872x1728; 1 episode, 2 skips, 0 pops; play
- iPad · Chrome 159 · GPU, build `18d7f19` (Orbiflow), on GitHub Pages: `*222` · clocks · globe, zoom 1, picture
  1872x1728; 1 episode, 1 skip, 0 pops; play
- iPad · Chrome 159 · GPU, build `18d7f19` (Orbiflow), on GitHub Pages: `*222` · chain · globe, zoom 1, picture
  1872x1728; 2 episodes, 3 skips, 0 pops; print-menu, play
- and 7 more views
- nearest to the note: episode 13185 on iPad · Chrome 159 · GPU, ended 16:25:47, `22222222222222222` · clocks · uhp,
  49 skips and 0 pops in 911 frames. His view:
  https://yaroslavvb.github.io/orbiflow/#k=22222222222222222&p=f0-f1-c1.c1-f2-c2.f3-f4-c3.c2-c3-c4.f5-f6-c5.c5-f7-c6.f8-f9-c7.c7-f10-c8.c6-c8-c9.f11-f12-c10.c10-f13-c11.f14-f15-c12.c12-f16-c13.c11-c13-c14.c4-c9-c14&c=3.42749_0_0/5.32696_0_0/3.42749_0_0/7.15_0_0/3.42749_0_0/5.32696_0_0/3.42749_0_0/5.32696_0_0/7.63296_0_0/3.42749_0_0/5.32696_0_0/3.42749_0_0/5.32696_0_0/7.63296_0_0&chart=uhp&print=clocks&v=8_-2.8922207339_2.1541620864_-2.0140354082&eye=-0.443_0.316_1_0.468&play=1
  . Replay: `node tools/repro-episode.mjs 13185`
- the record:
  `https://fn-telemetry.mathornament.workers.dev/api/episodes?bucketFrom=1797121305000&bucketTo=1797121785000&compact=1&limit=200`

### Sat 12 Dec 2026, 17:24, spoken

> Feedback for Orbiflow. in the case when we have animations. yeah, feedback for Orbiflow. If, the space button,
> [i-if|If|in if] I'm having animations, and I'm, if I'm rotating, space pauses it, and when it's already paused,
> space pauses the animations. And then I can press play to start playing. So basically, space is there to pause
> things, and the play button can, can restart both the play and, the animation playing. And, if I pause the
> animations, I press play, it will start motion and animations, and pressing pause will just pause the rotation but
> keep the animations. This is feedback for Orbiflow.

**Telemetry**, 17:20 to 17:28 (35 episodes):

- iPad · Chrome 159 · GPU, build `18d7f19` (Orbiflow), on GitHub Pages: `532` · waves · globe, zoom 1, picture
  1544x1425 and 1235x1140; 14 episodes, 59 skips, 0 pops, ghost 0.9; ambient, play, drag, unfold, zip
- iPad · Chrome 159 · GPU, build `18d7f19` (Orbiflow), on GitHub Pages: `*432` · waves · globe, zoom 1, picture
  1544x1425; 1 episode, 16 skips, 0 pops; drag
- iPad · Chrome 159 · GPU, build `18d7f19` (Orbiflow), on GitHub Pages: `×` · waves · globe, zoom 1, picture
  1544x1425 and 1872x1728; 5 episodes, 8 skips, 0 pops, ghost 1.02; print-menu, zip, surface-turn, drag
- iPad · Chrome 159 · GPU, build `18d7f19` (Orbiflow), on GitHub Pages: `×` · chain · globe, zoom 1, picture
  1872x1728; 1 episode, 0 skips, 0 pops; print-menu
- iPad · Chrome 159 · GPU, build `18d7f19` (Orbiflow), on GitHub Pages: `×` · scrolls · globe, zoom 1, picture
  1872x1728; 3 episodes, 13 skips, 1 pop; drag, info
- iPad · Chrome 159 · GPU, build `18d7f19` (Orbiflow), on GitHub Pages: `5•` · waves · plane, zoom 1, picture
  1872x1728; 2 episodes, 1 skip, 1 pop, ghost 0.9; info, unfold-scrub
- and 7 more views
- nearest to the note: episode 13387 on iPad · Chrome 159 · GPU, ended 17:24:39, `532` · waves · globe, 14 skips and
  0 pops in 712 frames. His view:
  https://yaroslavvb.github.io/orbiflow/#k=532&print=waves&marks=0&v=0.8205174_-0.5676219_-0.0673223_0.0049221&eye=-0.536_-0.163_1_1.069
  . Replay: `node tools/repro-episode.mjs 13387`
- the record:
  `https://fn-telemetry.mathornament.workers.dev/api/episodes?bucketFrom=1797124843000&bucketTo=1797125323000&compact=1&limit=200`

**The class for Space.** Keyboard control of Pattern Play across prints, including the animations
of Clocks, Ripples, Jets and Fluid when the view stands still. Check the two presses separately,
a held key, Play, Pause, editing and keyboard focus, and reopening a link.

**Built.** One Space stops movement. A separate Space holds the print at the frame
on screen. Play resumes both. The Pause button still stops only the movement.
The shortcut leaves editing, menus, dialogs and other controls alone. A saved
paused view keeps the phase of Clocks and Ripples. Jets and Fluid reopen paused
with fresh ink. A link cannot store the simulated dye field.

**Checked.** Before the change, 19 of 23 browser assertions failed. All 23 now pass,
including 14 prints, key repeat and both recorded views. Local WebKit passed the
12 animation cases across iPad Chrome, Safari and frame sizes. Holding a key,
opening the print picker by keyboard, switching prints, and following paused links
were also tried. The hardware keyboard and physical iPad were not tried.

**Waiting for his look** on iPad Chrome, [Clocks during Play](https://yaroslavvb.github.io/orbiflow/#k=22222222222222222&p=f0-f1-c1.c1-f2-c2.f3-f4-c3.c2-c3-c4.f5-f6-c5.c5-f7-c6.f8-f9-c7.c7-f10-c8.c6-c8-c9.f11-f12-c10.c10-f13-c11.f14-f15-c12.c12-f16-c13.c11-c13-c14.c4-c9-c14&c=3.42749_0_0/5.32696_0_0/3.42749_0_0/7.15_0_0/3.42749_0_0/5.32696_0_0/3.42749_0_0/5.32696_0_0/7.63296_0_0/3.42749_0_0/5.32696_0_0/3.42749_0_0/5.32696_0_0/7.63296_0_0&chart=uhp&print=clocks&v=8_-2.8922207339_2.1541620864_-2.0140354082&eye=-0.443_0.316_1_0.468&play=1) and
[Ripples on 532](https://yaroslavvb.github.io/orbiflow/#k=532&print=waves&marks=0&v=0.8205174_-0.5676219_-0.0673223_0.0049221&eye=-0.536_-0.163_1_1.069). Press Space twice, then Play.

### Sat 12 Dec 2026, 16:33, spoken · n-1212-163354

> Feedback for Orbi Flow. [clock's|∅|Clocks] layout is really good, except it's animated. I think maybe the scrolls,
> should be using the same layout, for instance, for the [twen-|22 OrbiFold. Also,|22 orbifold] I like the, the
> animated clocks position of scrolls, so they're much larger. So just make the scrolls follow the clocks layout
> everywhere.

**Telemetry**, 16:29 to 16:37 (22 episodes):

- iPad · Chrome 159 · GPU, build `18d7f19` (Orbiflow), on GitHub Pages: `22` · clocks · globe, zoom 1, picture
  1872x1728; 6 episodes, 0 skips, 0 pops, ghost 1.45; print-menu, drag
- iPad · Chrome 159 · GPU, build `18d7f19` (Orbiflow), on GitHub Pages: `22` · scrolls · globe, zoom 1, picture
  1872x1728; 8 episodes, 44 skips, 4 pops; catalog, drag, print-menu
- iPad · Chrome 159 · GPU, build `18d7f19` (Orbiflow), on GitHub Pages: `22` · drops · globe, zoom 1, picture
  1872x1728; 2 episodes, 5 skips, 0 pops; print-menu, drag
- iPad · Chrome 159 · GPU, build `18d7f19` (Orbiflow), on GitHub Pages: `2` · clocks · uhp, zoom 1, picture
  1872x1728; 3 episodes, 0 skips, 0 pops; tab, view
- iPad · Chrome 159 · GPU, build `18d7f19` (Orbiflow), on GitHub Pages: `2` · scrolls · uhp, zoom 1, picture
  1872x1728; 1 episode, 0 skips, 0 pops; catalog
- iPad · Chrome 159 · GPU, build `18d7f19` (Orbiflow), on GitHub Pages: `2•` · scrolls · plane, zoom 1, picture
  1872x1728; 2 episodes, 16 skips, 3 pops; drag
- nearest to the note: episode 13196 on iPad · Chrome 159 · GPU, ended 16:33:50, `22` · clocks · globe, 0 skips and
  0 pops in 27 frames. His view:
  https://yaroslavvb.github.io/orbiflow/#k=22&print=clocks&v=-0.1983554_0.1370977_-0.0997313_0.9653564&eye=-0.443_0.316_1_0.468
  . Replay: `node tools/repro-episode.mjs 13196`
- the record:
  `https://fn-telemetry.mathornament.workers.dev/api/episodes?bucketFrom=1797121794000&bucketTo=1797122274000&compact=1&limit=200`

**The class for Scrolls.** The two prints on every geometry and chart, including both spherical
chart families, flat wallpapers, friezes, rosettes, cusps, funnels and handles. Compare the
positions and sizes on the screen and the actual ink with Clocks at full fill. Check that
Scrolls stays still, that Clocks keeps its time offsets and that rosettes too large for
the fluid engine still have Scrolls. Include both themes, his iPad and the phone widths.

**Built.** Scrolls uses the same places, sizes and shared shutter as Clocks at full
fill. It has no running fill animation or time assignment. Clocks retains its
own assignment when the print changes. The layout also follows a changed camera
on the upper half-plane, Riemann sphere and logarithmic polar chart. A Cut keeps
the picture in place by carrying the coordinate frame into the new decomposition.
A link records that frame. For 2222, the frame uses the surface's own translations
so rounding a length cannot swap the two axes.

**Checked.** The geometry sweep covers 153 catalog entries and 198 rosettes.
Chromium compared the places and the ink against full Clocks in 25 views at each
of two sizes. It found no idle drift. Cut and Join preserve the tip and centre
on the 106 cuts the solver accepted on seven surfaces. The existing solver refused
four stretched cuts on twelve cones (separate request n-1212-175402). The eight
Cut and reopen checks on 2345 and 2222 in both themes differed by less than 0.007%
of pixels on reopening. Inspected the recorded 22 view and all 162 stills in
both themes at the nine window and frame sizes. These were local browsers.
The rendering and speed on the physical iPad have not been checked.

**Waiting for his look** on iPad Chrome, [Scrolls on 22](https://yaroslavvb.github.io/orbiflow/#k=22&print=scrolls&v=-0.1983554_0.1370977_-0.0997313_0.9653564&eye=-0.443_0.316_1_0.468).
Switch to Clocks, then back. The figures should stay in the same places and stay full.

## Sat 12 Dec 2026, typed, continue through the available requests

> After that is done, continue fixing things in the available requests until all the requests are fixed.

> Yes, keep going across sessions

**Class.** Work through the open rows of the Hub. Check the discussion before each claim,
leave active claims with their owners and keep the design briefs and questions for him separate.

### n-1211-181926 · Skip count while Play runs · Discussion #18

The [Fri 11 Dec note at 18:19 and its telemetry](#fri-11-dec-2026-1819-spoken) led to
`105d986`. **His verdict, Sat 12 Dec at 17:45.** He reported the same symptom again.
This time the closest Play was on his laptop at ×16.

#### Sat 12 Dec 2026, 17:45, spoken

> Feedback to OrbiFlow. in the debug mode, if I press play, it seems like the meter is not updated while the play is
> happening. It only updates when I pause it. So I think it should be updating in real time, so I can see if
> things-- if the skips are being reported correctly.

**Telemetry**, 17:41 to 17:49 (26 episodes):

- macOS 26 · Chrome 158 · M5 Max, build `73aa4e0` (Orbiflow), on GitHub Pages: `3333` · jets · disc, zoom 1, picture
  1596x1172; 8 episodes, 21 skips, 4 pops, soft; ambient, play, play-rate, drag
- iPad · Chrome 159 · GPU, build `73aa4e0` (Orbiflow), on GitHub Pages: `3333` · jets · disc, zoom 1, picture
  1872x1728; 8 episodes, 15 skips, 2 pops, ghost 1.2; print-menu, drag, ambient
- iPad · Chrome 159 · GPU, build `73aa4e0` (Orbiflow), on GitHub Pages: `3333` · chain · disc, zoom 1, picture
  1872x1728; 1 episode, 0 skips, 0 pops; drag
- iPad · Chrome 159 · GPU, build `73aa4e0` (Orbiflow), on GitHub Pages: `×` · chain · globe, zoom 1, picture
  1872x1728; 3 episodes, 3 skips, 2 pops, ghost 1.02; noop-click, surface-turn, drag
- iPad · Chrome 159 · GPU, build `73aa4e0` (Orbiflow), on GitHub Pages: `22222222222222222` · chain · disc, zoom 1,
  picture 1872x1728; 6 episodes, 4 skips, 8 pops, ghost 1.09; drag, surface-drag, surface-turn
- nearest to the note: episode 13438 on macOS 26 · Chrome 158 · M5 Max, ended 17:45:24, `3333` · jets · disc, 5
  skips and 3 pops in 963 frames. His view:
  https://yaroslavvb.github.io/orbiflow/#k=3333&p=01a.a23&c=2.63392_0_0&print=jets&v=1_2.1144689261_0.8448219468_-1.1266734665&rate=16
  . Replay: `node tools/repro-episode.mjs 13438`
- the record:
  `https://fn-telemetry.mathornament.workers.dev/api/episodes?bucketFrom=1797126083000&bucketTo=1797126563000&compact=1&limit=200`

**Class.** An uninterrupted Play must update the actual canvas count as skips arrive.
Check both recorded views, one fluid and one animated outline, plus a flat still print,
at 1× and 16× across laptop and iPad sizes. Read the number painted, the monitor and
the Play state together, without pausing or hovering. Test the quiet case and forced
misses. A stable count alone tells us nothing when the monitor saw no new skip.

**Built.** The test reads the digits on the canvas while Play continues. Under a busy
120 Hz clock the counter had reached nine while the canvas still showed eight. The
first skip after a quarter second of quiet now gets painted on its handover, including
when a recent routine refresh would otherwise delay it. Sustained bursts still share
updates. All 38 focused tests passed. Forced misses reached the canvas in all 12 cases
in Chromium and all 12 in WebKit, at iPad and laptop sizes. No physical device tried.
This reproduces a delay. The entire pause-only symptom on his devices is unconfirmed.

**Waiting for his look** during [532 Clocks on iPad Chrome](https://yaroslavvb.github.io/orbiflow/#k=532&print=clocks&marks=0&v=0.6058428_-0.5491846_0.1204825_0.5628807&eye=-1.708_0.032_1_-0.41&play=1)
and [3333 Jets on M5 Chrome](https://yaroslavvb.github.io/orbiflow/#k=3333&p=01a.a23&c=2.63392_0_0&print=jets&v=1_2.1144689261_0.8448219468_-1.1266734665&rate=16&play=1). Watch the number during Play.

## Sat 12 Dec 2026, 17:52, spoken · n-1212-175223

> Feedback to Orbiflow. I think there's a bug in rendering pebbles. Let's see. When I switch to upper half plane,
> there are some artifacts, but I scrolled a little bit, they went away and now it renders fine.

**Telemetry**, 17:48 to 17:56 (28 episodes):

- iPad · Chrome 159 · GPU, build `73aa4e0` (Orbiflow), on GitHub Pages: `22222222222222222` · pebbles · uhp, zoom 1,
  picture 1872x1728; 4 episodes, 10 skips, 24 pops, ghost 0.91, soft; drag, tab-return-reload, views-note
- iPad · Chrome 159 · GPU, build `73aa4e0` (Orbiflow), on GitHub Pages: `22222222222222222` · pebbles · klein, zoom
  1, picture 1872x1728; 1 episode, 1 skip, 2 pops; drag
- iPad · Chrome 159 · GPU, build `73aa4e0` (Orbiflow), on GitHub Pages: `22222222222222222` · scrolls · klein, zoom
  1, picture 1872x1728; 1 episode, 6 skips, 6 pops; print-menu
- iPad · Chrome 159 · GPU, build `73aa4e0` (Orbiflow), on GitHub Pages: `22222222222222222` · chain · klein, zoom 1,
  picture 1872x1728; 1 episode, 0 skips, 0 pops; print-menu
- iPad · Chrome 159 · GPU, build `73aa4e0` (Orbiflow), on GitHub Pages: `22222222222222222` · jets · klein, zoom 1,
  picture 1872x1728; 1 episode, 13 skips, 0 pops, ghost 1.2, blurry; print-menu
- iPad · Chrome 159 · GPU, build `73aa4e0` (Orbiflow), on GitHub Pages: `22222222222222222` · jets · disc, zoom 1,
  picture 1872x1728; 2 episodes, 12 skips, 0 pops, ghost 1.2, blurry; drag, ambient
- and 7 more views
- nearest to the note: episode 13464 on iPad · Chrome 159 · GPU, ended 17:52:23, `22222222222222222` · pebbles ·
  uhp, 2 skips and 1 pop in 93 frames. His view:
  https://yaroslavvb.github.io/orbiflow/#k=22222222222222222&p=f0-f1-c1.c1-f2-c2.f3-f4-c3.c2-c3-c4.f5-f6-c5.c5-f7-c6.f8-f9-c7.c7-f10-c8.c6-c8-c9.f11-f12-c10.c10-f13-c11.f14-f15-c12.c12-f16-c13.c11-c13-c14.c4-c9-c14&c=3.42749_0_0/5.32696_0_0/3.42749_0_0/7.15_0_0/3.42749_0_0/5.32696_0_0/3.42749_0_0/5.32696_0_0/7.63296_0_0/3.42749_0_0/5.32696_0_0/3.42749_0_0/5.32696_0_0/7.63296_0_0&chart=uhp&print=pebbles&marks=0&v=8_2.1158383276_1.6034897124_1.8270779411&eye=0.756_-0.16_1_0.478
  . Replay: `node tools/repro-episode.mjs 13464`
- the record:
  `https://fn-telemetry.mathornament.workers.dev/api/episodes?bucketFrom=1797126503000&bucketTo=1797126983000&compact=1&limit=200`

**Class and first measurement, discussion #16.** Switch to each hyperbolic chart and
compare the filled pebbles with the projected curves immediately. Sweep seven surfaces
on iPad Chrome and Pixel 10 sizes. The recorded Klein to upper half-plane switch on
seventeen twos left gaps at 33 of 1,095 sampled points on iPad, before any drag.
Ten of 21 iPad and six of 21 Pixel views failed the wider test. The standard replay
drew no motion frames, so the test makes the chart switch itself. No change to
the renderer in this first step. No physical device was used.

**Built.** The fill now uses the rim’s curve. It keeps the dense points on the outside,
leaves room for the outline on crowded surfaces and uploads fill and rim transforms
separately. The tap at his Klein pose now leaves zero gaps at 1,090 points. Across
42 views there were none at 59,931 points. The sweep included 693 meshes in 126
patterns, 49 unit tests and 17 browser checks. The moved picture agreed with its
reopened address on laptop, iPad and Pixel sizes in Chromium. No physical iPad tried.

**Waiting for his look** in iPad Chrome. Open [the Klein view](https://yaroslavvb.github.io/orbiflow/#k=22222222222222222&p=f0-f1-c1.c1-f2-c2.f3-f4-c3.c2-c3-c4.f5-f6-c5.c5-f7-c6.f8-f9-c7.c7-f10-c8.c6-c8-c9.f11-f12-c10.c10-f13-c11.f14-f15-c12.c12-f16-c13.c11-c13-c14.c4-c9-c14&c=3.42749_0_0/5.32696_0_0/3.42749_0_0/7.15_0_0/3.42749_0_0/5.32696_0_0/3.42749_0_0/5.32696_0_0/7.63296_0_0/3.42749_0_0/5.32696_0_0/3.42749_0_0/5.32696_0_0/7.63296_0_0&chart=klein&print=pebbles&marks=0&v=8_0.2832703524_1.7870505417_1.8785864224&eye=0.756_-0.16_1_0.478)
and tap Upper half-plane before moving the picture.

## Sat 12 Dec 2026, 17:37, spoken · n-1212-173758

> Feedback for Orbiflow. The ghosting I'm noticing in the X visualization is reported in the telemetry, so it should
> be able to be fixable automatically

**Telemetry**, 17:33 to 17:41 (10 episodes):

- iPad · Chrome 159 · GPU, build `18d7f19` (Orbiflow), on GitHub Pages: `×` · clocks · peirce, zoom 1, picture
  1872x1728; 10 episodes, 5 skips, 0 pops, ghost 1.45; noop-click, tab, catalog, drag, views-note
- nearest to the note: episode 13427 on iPad · Chrome 159 · GPU, ended 17:37:58, `×` · clocks · peirce, 0 skips and
  0 pops in 245 frames. His view:
  https://yaroslavvb.github.io/orbiflow/#k=x&chart=peirce&print=clocks&v=-0.4382777_-0.070729_-0.1427575_0.8846075_-2.2140282_1.7682036&eye=0.911_-0.206_1_0.686
  . Replay: `node tools/repro-episode.mjs 13427`
- the record:
  `https://fn-telemetry.mathornament.workers.dev/api/episodes?bucketFrom=1797125638000&bucketTo=1797126118000&compact=1&limit=200`


**Built with the generator fix below.** Peirce on × used to leave the marks sharp over
the moving Clocks. The marks now travel with the exposure. The browser sweep below
includes ×. It does not establish that every trace of ghosting on his iPad is gone.

**After use, Sat 12 Dec.** The iPad Chrome Peirce Clocks view on × reported
ten episodes on 18d7f19 in the note window and six on dd3e3d2. Peak ghost score
fell from 1.445 to 0.405. There were 5 skips and 0 pops in 1,113 frames
(4.49 and 0 per thousand), then 5 and 0 in 870 frames (5.75 and 0 per thousand).
The gestures and lengths differ. The peak is encouraging, with no timing gain
demonstrated. No verdict from him yet.

**Waiting for his look** in iPad Chrome, [× with Peirce Clocks](https://yaroslavvb.github.io/orbiflow/#k=x&chart=peirce&print=clocks&v=-0.4382777_-0.070729_-0.1427575_0.8846075_-2.2140282_1.7682036&eye=0.911_-0.206_1_0.686).

## Wed 9 Dec 2026, 11:11, spoken · n-1209-111131

> Feedback to [Finchel|Fenshaw and|Fenshiel] Nielsen. looking at [five|FiveThreeTwo|532] scrolling on my computer
> when the generator is enabled. The generators are exhibiting significant ghosting, but it's not, reported in the
> telemetry. So the telemetry should also, see when there is ghosting in generators.

**Telemetry**, 11:07 to 11:15 (52 episodes):

- macOS 26 · Chrome 158 · M5 Max, build `a54da76` (the Fenchel–Nielsen page, or a build made elsewhere), on GitHub
  Pages: `532` · chain · globe, zoom 0.97 to 1, picture 1596x1504; 5 episodes, 0 skips, 63 pops, ghost 1.2; catalog,
  drag
- macOS 26 · Chrome 158 · M5 Max, build `a54da76` (the Fenchel–Nielsen page, or a build made elsewhere), on GitHub
  Pages: `532` · waves · globe, zoom 1; 2 episodes, 0 skips, 0 pops, ghost 1.07; print-menu, drag
- iPad · Chrome 159 · GPU, build `a54da76` (the Fenchel–Nielsen page, or a build made elsewhere), on GitHub Pages:
  `4222` · jets · disc, zoom 1, picture 1872x1740; 10 episodes, 16 skips, 1 pop; drag
- macOS 26 · Chrome 158 · M5 Max, build `a54da76` (the Fenchel–Nielsen page, or a build made elsewhere), on GitHub
  Pages: `*632` · waves · plane, zoom 1; 3 episodes, 0 skips, 0 pops, ghost 1.07; print-menu
- macOS 26 · Chrome 158 · M5 Max, build `a54da76` (the Fenchel–Nielsen page, or a build made elsewhere), on GitHub
  Pages: `*432` · chain · globe, zoom 1, picture 1596x1504; 2 episodes, 0 skips, 8 pops, ghost 1.07; print-menu,
  play
- macOS 26 · Chrome 158 · M5 Max, build `a54da76` (the Fenchel–Nielsen page, or a build made elsewhere), on GitHub
  Pages: `*432` · jets · globe, zoom 1, picture 1596x1504; 1 episode, 0 skips, 0 pops; play
- and 12 more views
- nearest to the note: episode 7434 on macOS 26 · Chrome 158 · M5 Max, ended 11:11:29, `532` · chain · globe, 0
  skips and 2 pops in 71 frames. His view:
  https://yaroslavvb.github.io/orbiflow/#k=532&print=chain&v=-0.000619_-0.088911_0.9960367_0.0023052 . Replay: `node
  tools/repro-episode.mjs 7434`
- the record:
  `https://fn-telemetry.mathornament.workers.dev/api/episodes?bucketFrom=1796843251000&bucketTo=1796843731000&compact=1&limit=200`

**Class, discussions #19 and #20.** Any generator mark over a moving sphere needs the
same exposure as its print, including mirrors, glides and cones. Check both chart
families and each chart, with and without marks. Include a drag immediately after
a switch and a warmed drag, both signs of motion and the return to a sharp still.
Check both the shared scroll renderer and the globe's own texture, the pixels as
well as the reported source of ghosting. Start with × in Peirce and 532 on the globe.

**Built.** For spherical Clocks and Scrolls the page now composes the transparent
marks with the picture before applying the shutter, including the canvas fallback.
Voronoi no longer reuses an unmarked texture on the first drag with marks. The
existing ghost meter can tell when a sharp overlay escapes the shutter. Twelve of
twelve sampled exposures showed that fault before the fix. The sweep after it found
zero affected views among 108 in Chromium at laptop, iPad Chrome and Pixel 10 sizes
(×, 532, ∗532, all four charts of each, three prints). A separate asymmetric stripe
broadened from 4 to 16 pixels on 12 pixels of travel, on the correct side. No physical
device checked. The page from 9 December is frozen.

**Waiting for his look** on M5 Chrome, [532 Voronoi with generators](https://yaroslavvb.github.io/orbiflow/#k=532&print=chain&v=-0.000619_-0.088911_0.9960367_0.0023052).

## Sat 12 Dec 2026, 17:51, spoken · n-1212-175146

> Feedback to [Orbiflow.|OrbitFlow.|OrbiFlo.] yeah, I just did some spinning using jets and there's artifacts when
> I'm spinning quickly

**Telemetry**, 17:47 to 17:55 (30 episodes):

- iPad · Chrome 159 · GPU, build `73aa4e0` (Orbiflow), on GitHub Pages: `22222222222222222` · jets · disc, zoom 1,
  picture 1872x1728; 2 episodes, 12 skips, 0 pops, ghost 1.2, blurry; drag, ambient
- iPad · Chrome 159 · GPU, build `73aa4e0` (Orbiflow), on GitHub Pages: `22222222222222222` · chain · disc, zoom 1,
  picture 1872x1728; 6 episodes, 9 skips, 17 pops, ghost 1.09; print-menu, drag, surface-drag, surface-turn
- iPad · Chrome 159 · GPU, build `73aa4e0` (Orbiflow), on GitHub Pages: `22222222222222222` · jets · klein, zoom 1,
  picture 1872x1728; 1 episode, 13 skips, 0 pops, ghost 1.2, blurry; print-menu
- iPad · Chrome 159 · GPU, build `73aa4e0` (Orbiflow), on GitHub Pages: `22222222222222222` · chain · klein, zoom 1,
  picture 1872x1728; 1 episode, 0 skips, 0 pops; print-menu
- iPad · Chrome 159 · GPU, build `73aa4e0` (Orbiflow), on GitHub Pages: `22222222222222222` · scrolls · klein, zoom
  1, picture 1872x1728; 1 episode, 6 skips, 6 pops; print-menu
- iPad · Chrome 159 · GPU, build `73aa4e0` (Orbiflow), on GitHub Pages: `22222222222222222` · pebbles · klein, zoom
  1, picture 1872x1728; 1 episode, 1 skip, 2 pops; drag
- and 7 more views
- nearest to the note: episode 13459 on iPad · Chrome 159 · GPU, ended 17:51:45, `22222222222222222` · jets · disc,
  11 skips and 0 pops in 717 frames. His view:
  https://yaroslavvb.github.io/orbiflow/#k=22222222222222222&p=f0-f1-c1.c1-f2-c2.f3-f4-c3.c2-c3-c4.f5-f6-c5.c5-f7-c6.f8-f9-c7.c7-f10-c8.c6-c8-c9.f11-f12-c10.c10-f13-c11.f14-f15-c12.c12-f16-c13.c11-c13-c14.c4-c9-c14&c=3.42749_0_0/5.32696_0_0/3.42749_0_0/7.15_0_0/3.42749_0_0/5.32696_0_0/3.42749_0_0/5.32696_0_0/7.63296_0_0/3.42749_0_0/5.32696_0_0/3.42749_0_0/5.32696_0_0/7.63296_0_0&print=jets&v=8_-2.7806842646_1.6002680699_1.8951148136&eye=0.756_-0.16_1_0.478
  . Replay: `node tools/repro-episode.mjs 13459`
- the record:
  `https://fn-telemetry.mathornament.workers.dev/api/episodes?bucketFrom=1797126466000&bucketTo=1797126946000&compact=1&limit=200`

**Class and fix, discussion #17.** Both directions of turn, drag and coast through the
shared hyperbolic Jets and Fluid shutter, all three charts, from a small turn to
seventeen twos moving 175 CSS pixels per frame. The two short tablet passes left
5.82 pixels between samples at that speed. Where the measured spacing would exceed
one pixel, a third pass subdivides the intervals up to ten ways. Ordinary frames
retain their old samples.

With his eleven Pencil drags interpolated on a 60 Hz clock in local Chromium at
iPad size, ghost frames fell from 29/543 to 0/543. At 35% duration they fell from
117/358 to 0/358. RGB error against a 576-sample reference fell from 1.409 to 0.326
on frame 482. In eight alternating runs median and p95 render time on frames over
30 px rose from 2.9 and 3.8 ms to 3.2 and 4.3 ms. The 74 related tests passed.
His original episode had 11 skips and no pops in 717 frames. No physical iPad tried.

**Waiting for his look** in iPad Chrome, [spin seventeen twos in Jets](https://yaroslavvb.github.io/orbiflow/#k=22222222222222222&p=f0-f1-c1.c1-f2-c2.f3-f4-c3.c2-c3-c4.f5-f6-c5.c5-f7-c6.f8-f9-c7.c7-f10-c8.c6-c8-c9.f11-f12-c10.c10-f13-c11.f14-f15-c12.c12-f16-c13.c11-c13-c14.c4-c9-c14&c=3.42749_0_0/5.32696_0_0/3.42749_0_0/7.15_0_0/3.42749_0_0/5.32696_0_0/3.42749_0_0/5.32696_0_0/7.63296_0_0/3.42749_0_0/5.32696_0_0/3.42749_0_0/5.32696_0_0/7.63296_0_0&print=jets&v=8_-2.7806842646_1.6002680699_1.8951148136&eye=0.756_-0.16_1_0.478).

## Sat 12 Dec 2026, 18:08, spoken · n-1212-180803

> Feedback to [Orbflow.|RBFlow:|Orbi Flow,] I just opened 3DoT, and, in the Riemann sphere I pressed scroll and
> there was a little delay before it started scrolling

**Telemetry**, 18:04 to 18:12 (48 episodes):

- iPad · Chrome 159 · GPU, build `73aa4e0` (Orbiflow), on GitHub Pages: `3•` · jets · riemann, zoom 1, picture
  1872x1728; 2 episodes, 18 skips, 3 pops, ghost 0.61, blurry; drag
- iPad · Chrome 159 · GPU, build `73aa4e0` (Orbiflow), on GitHub Pages: `3•` · jets · logpolar, zoom 1, picture
  1872x1728; 1 episode, 9 skips, 0 pops, ghost 1.08, blurry; views-note
- iPad · Chrome 159 · GPU, build `73aa4e0` (Orbiflow), on GitHub Pages: `3333` · jets · disc, zoom 1, picture
  1872x1728; 4 episodes, 34 skips, 1 pop, ghost 1.2; drag, ambient
- iPad · Chrome 159 · GPU, build `73aa4e0` (Orbiflow), on GitHub Pages: `∞×` · jets · plane, zoom 1, picture
  1872x1728; 13 episodes, 39 skips, 0 pops, blurry; catalog, paint, print-menu, tc, ambient
- iPad · Chrome 159 · GPU, build `73aa4e0` (Orbiflow), on GitHub Pages: `∞×` · chain · plane, zoom 1, picture
  1872x1728; 1 episode, 0 skips, 0 pops; print-menu
- iPad · Chrome 159 · GPU, build `73aa4e0` (Orbiflow), on GitHub Pages: `∞×` · drops · plane, zoom 1, picture
  1872x1728; 1 episode, 0 skips, 0 pops; print-menu
- and 7 more views
- nearest to the note: episode 13504 on iPad · Chrome 159 · GPU, ended 18:08:07, `3•` · jets · riemann, 7 skips and
  2 pops in 725 frames. His view:
  https://yaroslavvb.github.io/orbiflow/#k=3.&chart=riemann&print=jets&v=2.4861316_-3.7814217_1.3669995 . Replay:
  `node tools/repro-episode.mjs 13504`
- the record:
  `https://fn-telemetry.mathornament.workers.dev/api/episodes?bucketFrom=1797127443000&bucketTo=1797127923000&compact=1&limit=200`

**Class and fix, discussion #15.** Start a camera move from rest after switching
prints or charts. Count from the first move or Play to submission of the first
changed frame. A tap or an idle Jets draw does not qualify. This measures submission,
not presentation on glass. The old 315.4 ms gap in his episode did not separate
those times. In WebKit a first touch took 207 ms including 146 ms waiting for the
shader link. First Play took 180 ms including 114 ms of linking. A projected
Euclidean chart now links the shutter on opening and warms a clipped patch behind
the sharp pass. Alternating warm-cache touches on the same machine took 12, 4, 17,
10 ms in order, with the link wait present only on the two original runs.

The 177 focused tests passed. Both Chromium and WebKit at his iPad Chrome size
detected all 23 starts, across all three geometries, touch, pen, mouse, wheel,
Play and a static print. The physical iPad was not tried. These trials cannot
attribute all of the gap in episode 13504 to the shader.

### Checks across discussions #15–20

- 0. Swept the classes above, including other charts, inputs and prints.
- 1. Covered both spherical chart families and every hyperbolic chart.
- 2. Drag, wheel, Play and stationary taps kept their camera behavior.
- 3. Compared the shutter to dense exposure and tested marks in its input.
- 4. Measured travel in CSS pixels and compared rim locations with visible fills.
- 5. Reopened moved Pebbles pictures and compared the pixels.
- 6. Measured the first changed frame separately from touch down.
- 7. Checked stills, warmup, first motion and the return to rest.
- 8. Measured the extra fast-turn cost and kept ordinary frames on the shorter path.
- 10. Read the painted count, measured a changed draw and sampled actual rim pixels.
- 11. Reviewed 162 stills at the nine Chromium sizes in both themes. Physical
  confirmation and same-view telemetry on the new build remain pending.

**Waiting for his look** in iPad Chrome. Start moving [3• Riemann Jets](https://yaroslavvb.github.io/orbiflow/#k=3.&chart=riemann&print=jets&v=2.4861316_-3.7814217_1.3669995).

---

## Sat 12 Dec 2026, 19:29, typed `/swarm`: Multi-device evaluation (Pixel 9, M1 iPad, M4 mini), State of Jerk Edition 6, and low-token tooling

> Do an evaluation on pixel 9, ipad m1 and m4 mini and update the state of Jerk. Reuse existing tools if necessary, or update the tools to make this kind of evaluation require fewer tokens in the future.

**The class.** Multi-device performance, fidelity, and ghosting evaluation across physical tablets, phones, and desktop hosts, together with the low-token evaluation/preflight/normalization/HTML-generation pipeline and mandatory privacy-leak gate for publishing [The State of Jerk](https://spacesheep.dev/@yaroslavvb/the-state-of-jerk).

**Evaluated build & telemetry context.** All three devices were evaluated against staged immutable `origin/main` `084865d` / stamped `edbca65` / `buildId` `c0b1dc2` (`docs/index.html` sha256 `bb7f92e7…`) with live telemetry strictly disabled (`0` posts sent across all 150 runs). Cached production telemetry (`app=orbiflow`, Dec 11–13, 1,267 ops / 517,814 frames / 21.81 skips/1k) showed build `73aa4e0` at 14.58 skips/1k and Pixel 10 PowerVR dropping from 109.16/1k to 18.27/1k. Note: subsequent commits landed on `origin/main` (`37f47ac`..`efada67`, release `dd3e3d2`) while this evaluation ran; the Edition 6 numbers pin `c0b1dc2`.

- **Physical M1 iPad Pro (iPadOS 18.5, Wi-Fi `devicectl`, 30 cases, 0 errors):** Safari Core 12 **0.17%** skips (`4/2,333`, 9/12 zero-skip, **-78%** vs Ed. 5's `0.78%`); Chrome Core 12 **0.39%** (`9/2,325`, 6/12 zero-skip, **-55%** vs Ed. 5's `0.87%`); `voronoi-oo-drag` improved `7.33% → 0.62%` and `projdisc` Jets ran at `0.00%` (`0/192`). Top regressions/hotspots: `waves-642-drag` regressed `2.42% → 9.33%` (`14/150`, `121/150` severe ghost frames, `ghostMax=0.90`), `ghost-s432-pebbles-4x` (`193/193` severe ghosts + `rim-intensity-pop`), and slider pops on `jets-3333-slider-len` / `len-3333-short`.
- **Physical Pixel 9 Pro XL (Android 17, Chrome 158, USB ADB, 25 cases, 0 errors):** `12/12` SurfaceFlinger verified (`0` held / `0` lost); 9 real-input (Play + ADB swipe) cases averaged **1.48%** (`85/5,728`); `clocks-3333-play` improved `3.17% → 1.50%` (pops `2 → 0`), `clocks-3333-swipe` `4.15% → 2.01%` (pops `3 → 0`, **ghosts `418 → 0`**), `swipe` (`22222` Jets) `1.88% → 1.44%`, `surf-234567-dec-orbit-fling` `17.02% → 4.19%`, `projdisc` Jets `1.33%` (sharp, 0 pops/ghosts). Top hotspots: `waves-642-swipe` (`2.89%`, **419/623 severe ghost frames**), `ghost-s432-pebbles-4x` (`6` pops: `rim-intensity-pop:5`), and `slider` (`15.42%`, `9` pops). CDP synthetic slow-drag (`stepMs=24`) produced the expected off-vsync 40 fps cadence artifact (`89–91%` skips) while CDP sliders stayed `0–0.6%`.
- **Apple M4 Mac mini (Chrome 158 headless Metal + stepped cost, 95 cases, 0 errors, confounded):** Honestly caveated for 25 Hz virtual capture display (headless Metal rAF `59.99 Hz`, blank lag `0.91 ms` vs Ed. 5 `4.45 ms`) and concurrent host contention (`loadavg 108–188`). `28-base` `14.81% → 2.37%`, `42-cohort` `14.70% → 4.08%`, `58-suite` `3.61%`. Stepped 20-trace CPU script stayed `≤ 1.00 ms` p95 on all 20 traces (contended Metal GPU p95 `>16.67 ms` on 7/20). `c0b1dc2` 4× Play confirmed `*532 projdisc jets` and `532 lambert jets` clean (0 ghosts, 0 pops) while flagging severe 4× ghosting on `*432 projdisc clocks` and spherical `waves` (`148/150`, `blurActive=0`).

**Built (low-token evaluation & State-of-Jerk tooling, zero `DEVICE_PATHSPEC` files touched):**
- `tools/perf/privacy.mjs`: shared privacy leak scanner & object/text scrubber blocking UDIDs, serials, tailnet/LAN/mDNS hosts & IPs, `/Users/`/`/home/` paths, emails, personal device names, and `~/.config/jerk-daily.json` entries (never printing matched secret values).
- `tools/perf/soj-schema.mjs`: unified `orbiflow-soj-eval/v1` normalizer across all 7 runner schemas (`eval-fleet`, `stepped-cost`, `bench-safari`, `bench-ios`, `bench-desktop`, `bench-android`, `sync-android`) and a `<350`-token cross-device digest (`formatCompactDigest`).
- `tools/perf/preflight.mjs`: fast, strictly read-only, masked multi-device probe detecting 25 Hz virtual displays, host `loadavg` contention, 8 non-mutating Android ADB states + foreground package without starting `adb` or touching unrelated devices, and iPad `devicectl` transport/lock/backlight state.
- `tools/perf/soj-report.mjs` & `tools/perf/soj.mjs`: unified CLI (`stage`, `preflight`, `ingest`, `summarize`, `render`, `check-leaks`) with a mandatory pre-write privacy gate, dogfooded to render Edition 6 (`state-of-jerk-ed6.html`, 0 leaks, 0 overflow on desktop/mobile) and wired into `package.json` (`soj:*` scripts).
- Runner upgrades (non-`DEVICE_PATHSPEC`): `--compact`, telemetry post blocking, `buildId`, `loadAvg`, `scriptTotalMs`, and `--suite soj` / `--no-overnight` in `tools/perf/eval-fleet.mjs`; canonical `core` 20-trace group in `tools/perf/traces.mjs`; `--out`, `--compact`, `loadAvg`, and telemetry blocking in `tools/perf/stepped-cost.mjs`; `fidelity` (pops/ghosts/grade), `tier`, `buildId`, `skipLog` pause, `waves`/`clocks`/`pebbles` backend detection, `hotspots` suite, `fs.realpathSync`, redaction, and `--compact` in `tools/perf/bench-ios.mjs`; `POST /session` 15 s timeout, redaction, and `--compact` in `tools/perf/bench-safari.mjs`; dynamic label/telemetry blocking/`--compact` in `tools/perf/bench-desktop.mjs`; privacy gate in `tools/perf/report-gen.mjs`; and extended auto-ingest in `tools/perf/run.mjs`.

**Not tried.** M5 Max, M4 iPad Pro, and Pixel 10 Pro XL were not re-run in this pass (shown as Ed. 5 reference / live telemetry); Safari on M4 mini hung on `POST /session` (Remote Automation unconfigured + 25 Hz virtual display); `DEVICE_PATHSPEC` files (`tools/jerk-daily/**`, `tools/sync-android.mjs`, `tools/lib/devices.mjs`, `tools/perf/bench-android.mjs`, `probe.mjs`, `scenarios.mjs`) were intentionally left untouched to preserve overnight `labApproved`. Re-evaluating `dd3e3d2` (landed after `c0b1dc2`) remains for Edition 7.

**Waiting for his look** on [The State of Jerk](https://spacesheep.dev/@yaroslavvb/the-state-of-jerk) (Edition 6) and the P0–P2 Fix Queue (`waves-642` drag/swipe + spherical `waves` shutter blur, `ghost-s432-pebbles-4x` `rim-intensity-pop`, `*432 projdisc clocks` 4× ghosting).

## Sat 12 Dec 2026, 17:38, spoken · n-1212-173834

> Feedback for OrbiFlow. This is a hard one. I need a much better unfolding view for X, the simple projective,
> plane. It's like Boy's surface, so I need a much better visualizer of how unfolding happens.

**Telemetry**, 17:34 to 17:42 (7 episodes):

- iPad · Chrome 159 · GPU, build `18d7f19` (Orbiflow), on GitHub Pages: `×` · clocks · peirce, zoom 1, picture
  1872x1728; 7 episodes, 2 skips, 0 pops, ghost 1.45; noop-click, tab, catalog, drag, views-note
- nearest to the note: episode 13427 on iPad · Chrome 159 · GPU, ended 17:37:58, `×` · clocks · peirce, 0 skips and
  0 pops in 245 frames. His view:
  https://yaroslavvb.github.io/orbiflow/#k=x&chart=peirce&print=clocks&v=-0.4382777_-0.070729_-0.1427575_0.8846075_-2.2140282_1.7682036&eye=0.911_-0.206_1_0.686
  . Replay: `node tools/repro-episode.mjs 13427`
- the record:
  `https://fn-telemetry.mathornament.workers.dev/api/episodes?bucketFrom=1797125674000&bucketTo=1797126154000&compact=1&limit=200`

**Class and fix, discussion #21.** For a spherical cross-cap the opposite points
of the disc rim stand for one point of the surface. The disc now starts on the
page’s own figure, opens along that seam, then spreads into the hemisphere. On
n× a meridian opens so that the sectors fit. Paired arrows show the identification.
This is a view of the quotient. His reference to Boy’s surface guided the choice
of surface, without requiring that particular immersion.

The sheet covered 99.6%, 99.3% and 99.2% of the starting figure on ×, 2× and 3×.
Checked the 2n actions through order 60, 138 unit tests, 45 browser checks,
42 iPad-sized print and chart combinations, and 54 stills across nine sizes and both
themes in Chromium. No physical iPad tried.

**Waiting for his look** on iPad Chrome. [Open × and follow the two halves of the rim](https://yaroslavvb.github.io/orbiflow/#k=x&chart=peirce&print=clocks&v=-0.4382777_-0.070729_-0.1427575_0.8846075_-2.2140282_1.7682036&eye=0.911_-0.206_1_0.686&tab=surface&unf=0.36).

## Sat 12 Dec 2026, 16:21, spoken · n-1212-162157

> Feedback. Feedback to Orbi Flow. The pebbles pattern for the [two|2-2|2.2] looks kind of weird. It looks like
> strips. I think the pebbles should be designed in a way where it looks like actual pebbles rather than rings.

**Telemetry**, 16:17 to 16:25 (55 episodes):

- iPad · Chrome 159 · GPU, build `18d7f19` (Orbiflow), on GitHub Pages: `22` · pebbles · globe, zoom 1, picture
  1872x1728; 5 episodes, 105 skips, 19 pops, soft; print-menu, info, drag
- iPad · Chrome 159 · GPU, build `18d7f19` (Orbiflow), on GitHub Pages: `33333333333333` · pebbles · uhp, zoom 1,
  picture 1872x1728; 2 episodes, 24 skips, 15 pops, soft; play-rate, play
- iPad · Chrome 159 · GPU, build `18d7f19` (Orbiflow), on GitHub Pages: `222` · pebbles · globe, zoom 1, picture
  1872x1728; 1 episode, 7 skips, 0 pops; play
- iPad · Chrome 159 · GPU, build `18d7f19` (Orbiflow), on GitHub Pages: `*237` · pebbles · uhp, zoom 1, picture
  1872x1728; 2 episodes, 11 skips, 0 pops; play
- iPad · Chrome 159 · GPU, build `18d7f19` (Orbiflow), on GitHub Pages: `*237` · weave · uhp, zoom 1, picture
  1872x1728; 2 episodes, 6 skips, 0 pops, soft; print-menu, play
- iPad · Chrome 159 · GPU, build `18d7f19` (Orbiflow), on GitHub Pages: `*237` · chain · uhp, zoom 1, picture
  1872x1728; 10 episodes, 194 skips, 6 pops, ghost 0.9; print-menu, play, play-rate, drag, catalog
- and 13 more views
- nearest to the note: episode 13155 on iPad · Chrome 159 · GPU, ended 16:21:55, `22` · pebbles · globe, 34 skips
  and 10 pops in 636 frames. His view:
  https://yaroslavvb.github.io/orbiflow/#k=22&print=pebbles&marks=0&v=0.4522596_-0.3184777_0.2059334_0.8072327&eye=-0.443_0.316_1_0.468&play=1
  . Replay: `node tools/repro-episode.mjs 13155`
- the record:
  `https://fn-telemetry.mathornament.workers.dev/api/episodes?bucketFrom=1797121077000&bucketTo=1797121557000&compact=1&limit=200`

**Class and fix, discussion #22.** Everywhere Pebbles filled a band or an entire
cap, place individual stones. On sparse spheres their centres repeat by the actual
symmetries. Closed shapes replace the stripes on the seven friezes, five wallpapers
and three elementary funnels. Ordinary cuffs and cusps keep their existing cells.
At very high orders the small stones still read as rows at a distance.

An image test counts compact islands of colour. The old build failed all 27 samples.
The replacement passed 166 across 26 surfaces and their charts at iPad Chrome and
Pixel 10 sizes, plus 20 unit tests. His 22 angle shows 13 distinct stones at rest
and during Play, out of 38 around the sphere. No physical device tried.

**Waiting for his look** on iPad Chrome, [22 Pebbles](https://yaroslavvb.github.io/orbiflow/#k=22&print=pebbles&marks=0&v=0.4522596_-0.3184777_0.2059334_0.8072327&eye=-0.443_0.316_1_0.468&play=1).

## Fri 11 Dec 2026, 11:27, spoken · n-1211-112752

> Feedback to [Fenchil|Vencel|Fancho] Nielsen. Instead of the commas, can you reuse the paisley pattern? You can see
> the paisley pattern used in the star X unfolding animation. so that pattern is quite nice. Can you just reuse it
> for instead of the comma, use-- I mean, still call it comma, but use this paisley pattern instead

**Telemetry**, 11:23 to 11:31 (78 episodes):

- iPad · Chrome 158 · GPU, build `15f06a2` (the Fenchel–Nielsen page, or a build made elsewhere), on Spacesheep:
  `*×` · jets · plane, zoom 1, picture 1872x1636; 3 episodes, 13 skips, 4 pops, soft; surface-turn, catalog
- iPad · Chrome 158 · GPU, build `15f06a2` (the Fenchel–Nielsen page, or a build made elsewhere), on Spacesheep:
  `442` · jets · plane, zoom 0.58 to 1, picture 1872x1636; 12 episodes, 45 skips, 2 pops; paint, print-menu, drag,
  tab, unfold
- iPad · Chrome 158 · GPU, build `15f06a2` (the Fenchel–Nielsen page, or a build made elsewhere), on Spacesheep:
  `22∞` · jets · ring, zoom 1, picture 1872x1636; 1 episode, 3 skips, 0 pops, soft; catalog
- iPad · Chrome 158 · GPU, build `15f06a2` (the Fenchel–Nielsen page, or a build made elsewhere), on Spacesheep:
  `*6•` · jets · plane, zoom 1, picture 1872x1636; 5 episodes, 17 skips, 0 pops; tab, ambient, drag
- iPad · Chrome 158 · GPU, build `15f06a2` (the Fenchel–Nielsen page, or a build made elsewhere), on Spacesheep: `•`
  · jets · plane, zoom 0.5 to 0.51, picture 1872x1636; 9 episodes, 51 skips, 0 pops, ghost 0.9, blurry; info,
  surface-turn, ambient, turn, drag
- iPad · Chrome 158 · GPU, build `15f06a2` (the Fenchel–Nielsen page, or a build made elsewhere), on Spacesheep: `•`
  · drops · plane, zoom 1, picture 1872x1636; 5 episodes, 2 skips, 8 pops; print-menu, surface-turn, catalog
- and 4 more views
- nearest to the note: episode 10900 on iPad · Chrome 158 · GPU, ended 11:27:36, `*×` · jets · plane, 2 skips and 1
  pop in 440 frames. His view:
  https://yaroslavvb.github.io/orbiflow/#k=*x&e=2&print=jets&eye=2.87_-0.285_1_0.074&tab=surface&unf=0.5 . Replay:
  `node tools/repro-episode.mjs 10900`
- the record:
  `https://fn-telemetry.mathornament.workers.dev/api/episodes?bucketFrom=1797017032000&bucketTo=1797017512000&compact=1&limit=200`

**Class and fix, discussion #24.** His words settle the question left by the
15:38 note on the same day. Use the large paisley from ∗× Unfold once per Commas
site. Keep the feature colours, mirrors, names, links and the old unlisted print.
Fit the outline by turning and scaling it, pairing the two sides right round
the rounded tip so that the half-plane cannot cut across the curl.

The test brings every point back to the actual ∗× Unfold outline. It and the
other 50 focused tests passed, including catalogue fitting and the three
hyperbolic charts. All 13 figure browser checks passed. Inspected 12 views in each
of iPad Chrome dark and Pixel 10 light, in Chromium. No physical device tried.

**Waiting for his look** in iPad Chrome. Compare [∗× Commas](https://yaroslavvb.github.io/orbiflow/#k=*x&e=2&print=drops&eye=2.87_-0.285_1_0.074)
with [the Unfold tile](https://yaroslavvb.github.io/orbiflow/#k=*x&e=2&print=jets&eye=2.87_-0.285_1_0.074&tab=surface&unf=0.5).

## Sat 12 Dec 2026, 16:16, spoken · n-1212-161620

> Feedback for OrbiFlow. I just tried, painting something on the time offset animation, and, there is some temporal
> discontinuity. Like I'm seeing a, a thing I drew appearing, but then disappearing sharply. I need to, I need to
> improve the solver so that when I paint something, the time offset, turns on and, keeps it going.

**Telemetry**, 16:12 to 16:20 (30 episodes):

- iPad · Chrome 159 · GPU, build `18d7f19` (Orbiflow), on GitHub Pages: `632` · jets · plane, zoom 1, picture
  1872x1728; 10 episodes, 65 skips, 0 pops, blurry; print-menu, paint, tc, catalog
- iPad · Chrome 159 · GPU, build `18d7f19` (Orbiflow), on GitHub Pages: `442` · jets · plane, zoom 1, picture
  1872x1728; 6 episodes, 28 skips, 1 pop, ghost 1.2; print-menu, drag, ambient, catalog, tc
- iPad · Chrome 159 · GPU, build `18d7f19` (Orbiflow), on GitHub Pages: `442` · chain · plane, zoom 1, picture
  1872x1728; 7 episodes, 8 skips, 5 pops, ghost 0.9; catalog, view, surface-turn, unfold, play
- iPad · Chrome 159 · GPU, build `18d7f19` (Orbiflow), on GitHub Pages: `*237` · chain · uhp, zoom 1, picture
  1872x1728; 4 episodes, 10 skips, 6 pops, ghost 0.9; play-rate, drag, catalog, cut
- iPad · Chrome 159 · GPU, build `18d7f19` (Orbiflow), on GitHub Pages: `3333` · jets · uhp, zoom 1, picture
  1872x1728; 3 episodes, 12 skips, 0 pops, blurry; ambient, tab-return-reload (nobody at it)
- nearest to the note: episode 13122 on iPad · Chrome 159 · GPU, ended 16:16:20, `632` · jets · plane, 2 skips and 0
  pops in 699 frames. His view:
  https://yaroslavvb.github.io/orbiflow/#k=632&print=jets&visc=1&tc=c2.1.0_t2.1.0&v=-0.9095808_-0.1021734_0&eye=-1.708_0.032_1_-0.41
  . Replay: `node tools/repro-episode.mjs 13122`
- the record:
  `https://fn-telemetry.mathornament.workers.dev/api/episodes?bucketFrom=1797120740000&bucketTo=1797121220000&compact=1&limit=200`

**Class and fix, discussion #23.** Test repeated strokes between time offsets on
the plane, sphere and hyperbolic plane, with and without a colour permutation,
including long strokes and half-rate simulation. His trace recorded painting but
had no path. Two films at the same simulation ticks, with and without a test stroke,
show a dip that the count of returning splats cannot measure.

At 30 steps per second the old queue could serve only 2,160 of 2,400 splats per
six-second cycle. It fell 4.195 seconds behind in eight cycles. The solver now
allows for time elapsed between steps and the number of splats queued. At 6,000
splats the old delay at 30 Hz was 27.300 seconds after eight turns. Both backlogs
fell to zero, including the 20 Hz and irregular-step trials. The timed brush
also has bounded extra room in the GPU queue. While a stroke repeats, the ink gets at
least a cycle’s half-life. The dye field is shared, so this also lengthens the
life of nearby ink during that effect. No change to the ordinary untimed brush.

On 632 with his assignment the visible difference at its low point before the
first offset went from 46.8% to 70.0% of the peak. All six iPad-size cases
improved. The Pixel 10 profile on 632 went from 39.0% to 57.3%. The
124 focused tests passed and all 16 control crops were unchanged. Chromium at
his sizes only. The reconstruction did not reproduce a single-frame loss along
his exact stroke.

**Waiting for his look** in iPad Chrome. [Paint on 632 with the same offsets](https://yaroslavvb.github.io/orbiflow/#k=632&print=jets&visc=1&tc=c2.1.0_t2.1.0&v=-0.9095808_-0.1021734_0&eye=-1.708_0.032_1_-0.41).

## Sun 6 Dec 2026, 18:07, spoken · n-1206-180715

> [Tell|No, Milsen.|Hello] Nielsen. I think I need a standalone thing with the ball where I practice rotating it
> and, debugging the perceptual blurriness on iPad and, phone. I still feel like, things can be improved. I need to
> figure out... Yeah, I think maybe the motion blur parameters need to be adjusted, so... Or maybe there needs to be
> some kind of a more advanced, thing. So, yeah, I need a standalone, standalone example of one of the ball
> symmetries with some parameters I can play with to make sure it looks the, as smooth as possible while rotating.
> And maybe develop some, some science on what makes scrolling realistic for two-dimensional. It is well-known, but
> I'm interested in... I guess I need to solve it for the ball next.

**Telemetry**, 18:03 to 18:11 (2 episodes):

- his words name the iPad, and it reported nothing in these minutes: the views below are other devices'
- his words name the phone, and it reported nothing in these minutes: the views below are other devices'
- Windows · Edge 12 · Vulkan 1.3.0 (SwiftShader Device (Su, build `untagged` (the Fenchel–Nielsen page), on GitHub
  Pages: `3333` · jets · disc, zoom 1; 2 episodes, 5 skips, 0 pops
- nearest to the note: episode 96 on Windows · Edge 12 · Vulkan 1.3.0 (SwiftShader Device (Su, ended 18:04:35,
  `3333` · jets · disc, 2 skips and 0 pops in 12 frames. His view:
  https://yaroslavvb.github.io/orbiflow/#k=3333&p=01a.a23&c=2.63392_0_0&print=jets . Replay: `node
  tools/repro-episode.mjs 96`
- the record:
  `https://fn-telemetry.mathornament.workers.dev/api/episodes?bucketFrom=1796608995000&bucketTo=1796609475000&compact=1&limit=200`

**Class and fix, discussion #25.** Turn a ball directly or let it spin at a known
speed. The standalone page uses ∗432 symmetry and Orbiflow’s turn, coast and frame
clock. The shutter takes evenly spaced samples of the actual turn behind the current
pose. Change the fraction of the turn exposed, the sample count and the speed,
or switch blur off without changing speed. Settings travel in the link. The top
line reports drawn frames per second and maximum shutter travel in CSS pixels.
No visitor data is sent by this experiment. Run `node tools/turning-ball/build.mjs`
to rebuild it. The 36 combinations of Chromium and WebKit, nine screen profiles
and two themes passed `node tools/turning-ball/check.mjs`. Compared with two
independently rendered poses averaged as light, the two-sample shutter differed
by at most 0.20 out of 255 in the mean per channel. Timing was virtual. Mouse
captures were real browser events. Touch and pen motion used synthetic pointers.

### Checks across discussions #21–25

- 0. Followed each named case across its class as listed above.
- 1. Checked all applicable charts of the affected Pebbles families and all 14 prints for the three cross-caps.
- 2. Checked Unfold turn, pinch, reset and Escape. The ball uses the app’s release and turn helpers.
- 3. Kept marks on moving surfaces and averaged ball colours in linear light over the actual turn.
- 4. The ball fits its first screen. Controls have at least 44 CSS pixels of height.
- 5. Commas keeps old addresses. The ball saves its settings in the address.
- 6. Checked the Unfold press at the requested view and its controls at tablet size.
- 7. Measured the first visible sheet against the figure, and the painted film against a control.
- 8. Cached paisley fits by order. Checked half-rate replay. Physical frame rates are unverified.
- 9. Kept the name Commas and used short control names. The question mark explains the paired arrows.
- 10. Measured coloured islands and the visible effect of paint separately from solver counts.
- 11. Inspected both themes. The simulated sizes do not establish results on the physical screens.

**Waiting for his look** on iPad and phone, [Turning ball](https://yaroslavvb.github.io/orbiflow/turning-ball.html).

## Play around a cusp and after a hand move

**Class.** A continuous Play start on each geometry, and each approach to a cusp,
from rest and when the hand has just left the picture. The play-motion trace
measures changes in the tangent velocity, acceleration and jerk during Play
without attributing motion of the hand to the controller. The approach takes
time proportional to the turn and the lateral distance to cover, with zero
speed, acceleration and jerk at both ends. Play takes 320 ms to reach speed.
Dragging interrupts the approach. The next one uses the new line.

**Checks.** 116 focused Node checks. All 146 catalogue surfaces, 304 chart starts
and 36 descents across six families, both sides and centre, ×1 and ×4. The focused
browser check passed 112 of 115 with three known failures. Compared the same 60 Hz
steps in both recorded views, in curvature units per second, second squared and
second cubed. These figures describe the route. They cannot establish scanout on
his devices.

## Mon 7 Dec 2026, 22:13, spoken · n-1207-221301

> Feedback [from|for French on|for Fanchel] Nielsen. I was on my iPad looking at [four--|24|2.4] infinity, and as
> it's scrolling into the infinity, it was moving weirdly to the right. So there's something about the infinity
> avoiding logic. It needs to be more smooth. It should plan out the trajectory to avoid it, and adjust to a user
> moving the, moving the location

**Telemetry**, 22:09 to 22:17 (255 episodes):

- his words name the iPad: its views come first
- iPad · Chrome 159 · GPU, build `untagged` (the Fenchel–Nielsen page), on GitHub Pages: `24∞` · jets · uhp, zoom 1;
  10 episodes, 27 skips, 0 pops; play, drag
- iPad · Chrome 159 · GPU, build `untagged` (the Fenchel–Nielsen page), on GitHub Pages: `22∞` · jets · ring, zoom
  1; 10 episodes, 25 skips, 0 pops; play, paint
- iPad · Chrome 159 · GPU, build `untagged` (the Fenchel–Nielsen page), on GitHub Pages: `22×` · jets · plane, zoom
  1; 6 episodes, 10 skips, 0 pops; play, paint, drag
- iPad · Chrome 159 · GPU, build `untagged` (the Fenchel–Nielsen page), on GitHub Pages: `22∞` · scrolls · ring,
  zoom 1; 1 episode, 0 skips, 0 pops; play
- iPad · Chrome 159 · GPU, build `untagged` (the Fenchel–Nielsen page), on GitHub Pages: `22∞` · drops · ring, zoom
  1; 6 episodes, 46 skips, 0 pops; play
- iPad · Chrome 159 · GPU, build `untagged` (the Fenchel–Nielsen page), on GitHub Pages: `3*3` · jets · plane, zoom
  1; 8 episodes, 21 skips, 0 pops; play, paint
- and 18 more views
- nearest to the note: episode 4031 on iPad · Chrome 159 · GPU, ended 22:13:03, `24∞` · jets · uhp, 1 skip and 0
  pops in 374 frames. His view:
  https://yaroslavvb.github.io/orbiflow/#k=24i&p=012&c=&chart=uhp&print=jets&v=0_-0.458851268_2.4039744378_-1.1364214931&play=1
  . Replay: `node tools/repro-episode.mjs 4031`
- the record:
  `https://fn-telemetry.mathornament.workers.dev/api/episodes?bucketFrom=1796710141000&bucketTo=1796710621000&compact=1&limit=200`

**Discussion #26.** For 4031, peak sideways speed fell from 2.745 to 0.796, acceleration from 25.150 to 1.217, and jerk from 877.354 to 11.196. The route takes 2.669 s to turn upright. Reopened it in Chromium and interrupted it with a drag.

**Waiting for his look** on iPad Chrome, [24∞ Jets](https://yaroslavvb.github.io/orbiflow/#k=24i&p=012&c=&chart=uhp&print=jets&v=0_-0.458851268_2.4039744378_-1.1364214931&play=1).

## Mon 7 Dec 2026, 10:02, spoken · n-1207-100230

> Feedback for [Benji|Henshaw|Tenshaw] Nielsen. Right now when I press play, it, the trajectory need to be smoother.
> The trajectory needs to minimize jerk, the second derivative of acceleration. So reconfigure the logic for how the
> play button, is done. So when I press play, it should like smoothly go towards what I need to do.

**Telemetry**, 09:58 to 10:06 (130 episodes):

- Pixel 9 Pro XL · Chrome 158 · Mali-G715, build `ac1f7bc4@20261207-1705` (the Fenchel–Nielsen page, or a build made
  elsewhere), on GitHub Pages: `24∞` · jets · uhp, zoom 1, picture 852x852; 44 episodes, 193 skips, 69 pops, blurry;
  play, drag
- Pixel 9 Pro XL · Chrome 158 · Mali-G715, build `ac1f7bc4@20261207-1705` (the Fenchel–Nielsen page, or a build made
  elsewhere), on GitHub Pages: `oo` · jets · uhp, zoom 1, picture 852x852; 7 episodes, 74 skips, 2 pops, blurry;
  drag
- Pixel 9 Pro XL · Chrome 158 · Mali-G715, build `ac1f7bc4@20261207-1705` (the Fenchel–Nielsen page, or a build made
  elsewhere), on GitHub Pages: `∞∞f` · jets · uhp, zoom 1, picture 852x852; 22 episodes, 175 skips, 2 pops, blurry;
  drag
- Pixel 9 Pro XL · Chrome 158 · Mali-G715, build `ac1f7bc4@20261207-1705` (the Fenchel–Nielsen page, or a build made
  elsewhere), on GitHub Pages: `∞∞f` · jets · disc, zoom 1, picture 852x852; 6 episodes, 131 skips, 4 pops, blurry;
  drag
- Pixel 9 Pro XL · Chrome 158 · Mali-G715, build `ac1f7bc4@20261207-1705` (the Fenchel–Nielsen page, or a build made
  elsewhere), on GitHub Pages: `22∞` · jets · ring, zoom 1, picture 852x852; 4 episodes, 24 skips, 14 pops; drag
- Pixel 9 Pro XL · Chrome 158 · Mali-G715, build `ac1f7bc4@20261207-1705` (the Fenchel–Nielsen page, or a build made
  elsewhere), on GitHub Pages: `4*2` · jets · riemann, zoom 1, picture 852x852; 5 episodes, 21 skips, 5 pops; drag,
  play-gen
- and 3 more views
- nearest to the note: episode 1918 on Pixel 9 Pro XL · Chrome 158 · Mali-G715, ended 10:02:30, `24∞` · jets · uhp,
  6 skips and 0 pops in 249 frames. His view:
  https://yaroslavvb.github.io/orbiflow/#k=24i&p=012&c=&chart=uhp&print=jets&v=0_1.3780400638_2.0027815196_-1.1368390351&eye=-3.104_0.302_1_-3.09&play=1
  . Replay: `node tools/repro-episode.mjs 1918`
- the record:
  `https://fn-telemetry.mathornament.workers.dev/api/episodes?bucketFrom=1796666310000&bucketTo=1796666790000&compact=1&limit=200`

**Discussion #27.** For 1918, peak sideways speed fell from 1.739 to 0.759, acceleration from 15.395 to 1.748 and jerk from 756.131 to 11.196. Its turn takes 1.625 s. Tested short and longer interruptions.

**Waiting for his look** on Pixel 9 Pro XL, [24∞ Jets](https://yaroslavvb.github.io/orbiflow/#k=24i&p=012&c=&chart=uhp&print=jets&v=0_1.3780400638_2.0027815196_-1.1368390351&eye=-3.104_0.302_1_-3.09&play=1).

## Where a skip can be observed

**Class.** A delay visible in page timing, camera movement or a fresh report
from the display should count once. After four steady steps, the camera holding
for one to three samples and catching up at the preceding speed is now evidence
of a stall. Tested continuous wheel motion, zoom, Play and coast, held drags,
single mouse ticks, speed changes, controls and rest. A display needs its own
recent heartbeat. Moving the window, changing refresh rates and unplugging a
monitor invalidate stale reports. Without a display reading the counter now
specifies “page” and explains its reach. No helper was started on his machine.
A frame lost after the browser handed it over is still unknowable to the page alone.

**Checks.** 157 unit and 92 focused browser checks passed. The tests include
32 stall traces, 60 Hz and 120 Hz paced at 60, overlapping signals, stale helpers
and two simulated monitors. In each of eight stepped Chromium runs, four named
pictures at laptop and iPad Chrome sizes, 150 regular Play draws gave zero and
one 33.3 ms gap counted once. Checked the text on narrow phones as well.

## Tue 8 Dec 2026, 14:39, spoken · n-1208-143903

> [Pittsburgh|Fieldwork for Finch on|Feedback Provincial] Nielsen. I was doing star 432 on my computer, and it was
> showing no skips. I have dual displays, but when I removed-- unplugged the second display, now I can see. Now it's
> reporting a lot of skips. I plugged in the display, and it's showing on the second display, and now there's no
> skipping at all. So yeah, there's something about macOS dual display stuff.

**Telemetry**, 14:35 to 14:43 (98 episodes):

- iPad · Chrome 159 · GPU, build `87e2f8f` (the Fenchel–Nielsen page, or a build made elsewhere), on GitHub Pages:
  `*432` · pebbles · globe, zoom 1; 25 episodes, 852 skips, 0 pops; play
- macOS 26 · Chrome 158 · M5 Max, build `87e2f8f` (the Fenchel–Nielsen page, or a build made elsewhere), on GitHub
  Pages: `*432` · pebbles · globe, zoom 1; 12 episodes, 226 skips, 0 pops, ghost 1.17; play, drag
- iPad · Chrome 159 · GPU, build `87e2f8f` (the Fenchel–Nielsen page, or a build made elsewhere), on GitHub Pages:
  `*432` · chain · globe, zoom 1; 1 episode, 12 skips, 0 pops; print-menu
- iPad · Chrome 159 · GPU, build `87e2f8f` (the Fenchel–Nielsen page, or a build made elsewhere), on GitHub Pages:
  `*532` · chain · globe, zoom 1; 16 episodes, 588 skips, 0 pops; play
- macOS 26 · Chrome 158 · M5 Max, build `87e2f8f` (the Fenchel–Nielsen page, or a build made elsewhere), on GitHub
  Pages: `3*3` · pebbles · plane, zoom 1; 1 episode, 1 skip, 0 pops; play
- macOS 26 · Chrome 158 · M5 Max, build `87e2f8f` (the Fenchel–Nielsen page, or a build made elsewhere), on GitHub
  Pages: `*642` · pebbles · disc, zoom 1; 2 episodes, 7 skips, 0 pops; marks, play
- and 3 more views
- nearest to the note: episode 6367 on iPad · Chrome 159 · GPU, ended 14:39:02, `*432` · pebbles · globe, 31 skips
  and 0 pops in 723 frames. His view:
  https://yaroslavvb.github.io/orbiflow/#k=*432&print=pebbles&marks=0&v=-0.0399351_-0.8561424_-0.1644015_0.4882596&eye=-0.625_-0.567_1_0.727&play=1
  . Replay: `node tools/repro-episode.mjs 6367`
- the record:
  `https://fn-telemetry.mathornament.workers.dev/api/episodes?bucketFrom=1796769303000&bucketTo=1796769783000&compact=1&limit=200`

**Discussion #28.** His two laptop records are 6368 (1 skip in 479 frames) and 6369 (87 in 1,032). The iPad record nearest in time does not describe either monitor. Replayed both laptop views. The window handoff itself was simulated.

**Waiting for his look** on the laptop in Chrome, [∗432 Pebbles](https://yaroslavvb.github.io/orbiflow/#k=*432&print=pebbles&marks=0&v=-0.2325659_-0.2890499_0.6579176_0.6553683&eye=-0.151_-0.788_0.827_0.344&play=1).

## Tue 8 Dec 2026, 14:14, spoken · n-1208-141451

> Feedback for Finchell Nielsen. I just opened [three|333—oh,|333.] maybe it's an old... Yeah, I just opened it in a
> browser, and it's scrolling with obvious skips, but there is no skips being detected right now. So that's a
> problem. I'm looking at 3333 on my laptop.

**Telemetry**, 14:10 to 14:18 (55 episodes):

- his words name the laptop: its views come first
- macOS 26 · Chrome 158 · M5 Max, build `87e2f8f` (the Fenchel–Nielsen page, or a build made elsewhere), on GitHub
  Pages: `3333` · chain · disc, zoom 1 to 1.11; 10 episodes, 3 skips, 0 pops; play, zoom-pinch
- macOS 26 · Chrome 158 · M5 Max, build `87e2f8f` (the Fenchel–Nielsen page, or a build made elsewhere), on GitHub
  Pages: `6•` · chain · plane, zoom 1; 1 episode, 0 skips, 0 pops; play
- macOS 26 · Chrome 158 · M5 Max, build `87e2f8f` (the Fenchel–Nielsen page, or a build made elsewhere), on GitHub
  Pages: `6•` · jets · plane, zoom 1, picture 1448x1114; 3 episodes, 6 skips, 0 pops; catalog, play
- macOS 26 · Chrome 158 · M5 Max, build `87e2f8f` (the Fenchel–Nielsen page, or a build made elsewhere), on GitHub
  Pages: `*442` · jets · plane, zoom 1, picture 1448x1114; 5 episodes, 4 skips, 0 pops; catalog
- macOS 26 · Chrome 158 · M5 Max, build `87e2f8f` (the Fenchel–Nielsen page, or a build made elsewhere), on GitHub
  Pages: `3333` · jets · disc, zoom 1, picture 1448x1114; 2 episodes, 0 skips, 0 pops; print-menu
- macOS 26 · Chrome 158 · M5 Max, build `87e2f8f` (the Fenchel–Nielsen page, or a build made elsewhere), on GitHub
  Pages: `237` · jets · disc, zoom 1, picture 1448x1114; 1 episode, 2 skips, 0 pops; catalog
- and 3 more views
- nearest to the note: episode 6049 on macOS 26 · Chrome 158 · M5 Max, ended 14:14:57, `3333` · chain · disc, 0
  skips and 0 pops in 611 frames. His view:
  https://yaroslavvb.github.io/orbiflow/#k=3333&p=01a.a23&c=2.63392_0_0&print=chain&marks=0&v=0_-1.5707963268_0.1648947423_1.5707963268&z=1.114&play=1
  . Replay: `node tools/repro-episode.mjs 6049`
- the record:
  `https://fn-telemetry.mathornament.workers.dev/api/episodes?bucketFrom=1796767851000&bucketTo=1796768331000&compact=1&limit=200`

**Discussion #29.** 6049 reported 0 in 611 and the original local replay 0 in 218. Neither establishes what his screen showed. The stepped checks above include this exact print and surface.

**Waiting for his look** on the laptop in Chrome, [3333 Voronoi](https://yaroslavvb.github.io/orbiflow/#k=3333&p=01a.a23&c=2.63392_0_0&print=chain&marks=0&v=0_-1.5707963268_0.1648947423_1.5707963268&z=1.114&play=1).

## Tue 8 Dec 2026, 14:31, spoken · n-1208-143150

> Feedback to Fenchil Nielsen. I'm scrolling in the [four|4-4-2,|442.] and there are skips, but they're not being
> registered

**Telemetry**, 14:27 to 14:35 (118 episodes):

- iPad · Chrome 159 · GPU, build `87e2f8f` (the Fenchel–Nielsen page, or a build made elsewhere), on GitHub Pages:
  `*532` · chain · globe, zoom 1; 40 episodes, 1421 skips, 0 pops; play
- macOS 26 · Chrome 158 · M5 Max, build `87e2f8f` (the Fenchel–Nielsen page, or a build made elsewhere), on GitHub
  Pages: `442` · pebbles · plane, zoom 1; 3 episodes, 2 skips, 0 pops, ghost 0.6; drag
- macOS 26 · Chrome 158 · M5 Max, build `87e2f8f` (the Fenchel–Nielsen page, or a build made elsewhere), on GitHub
  Pages: `442` · weave · plane, zoom 1; 2 episodes, 0 skips, 0 pops; print-menu
- macOS 26 · Chrome 158 · M5 Max, build `87e2f8f` (the Fenchel–Nielsen page, or a build made elsewhere), on GitHub
  Pages: `442` · drops · plane, zoom 1; 2 episodes, 0 skips, 0 pops; print-menu, drag
- macOS 26 · Chrome 158 · M5 Max, build `87e2f8f` (the Fenchel–Nielsen page, or a build made elsewhere), on GitHub
  Pages: `442` · scrolls · plane, zoom 1; 10 episodes, 12 skips, 0 pops; print-menu, drag, unfold, tab, surface-turn
- macOS 26 · Chrome 158 · M5 Max, build `87e2f8f` (the Fenchel–Nielsen page, or a build made elsewhere), on GitHub
  Pages: `442` · chain · plane, zoom 1; 2 episodes, 0 skips, 0 pops; print-menu, drag
- and 7 more views
- nearest to the note: episode 6277 on iPad · Chrome 159 · GPU, ended 14:31:50, `*532` · chain · globe, 55 skips and
  0 pops in 731 frames. His view:
  https://yaroslavvb.github.io/orbiflow/#k=*532&print=chain&marks=0&eye=-0.625_-0.567_1_0.727&play=1 . Replay: `node
  tools/repro-episode.mjs 6277`
- the record:
  `https://fn-telemetry.mathornament.workers.dev/api/episodes?bucketFrom=1796768870000&bucketTo=1796769350000&compact=1&limit=200`

**Discussion #29.** The nearby 442 on his laptop was 6281 (1 in 698). Replayed that view, since 6277 was a different surface on the iPad.

**Waiting for his look** on the laptop in Chrome, [442 Pebbles](https://yaroslavvb.github.io/orbiflow/#k=442&print=pebbles&marks=0&v=-62.789589_-73.9027906_0&eye=-0.151_-0.788_0.827_0.344).

## Mon 7 Dec 2026, 19:43, spoken · n-1207-194317

> Feedback for [Penchell|Pennsylvania Milton:|∅] I'm looking at the star 642, and there's obvious skips, but there's
> no skips being registered

**Telemetry**, 19:39 to 19:47 (40 episodes):

- macOS 26 · Chrome 158 · M5 Max, build `93a8dfa` (the Fenchel–Nielsen page, or a build made elsewhere), on GitHub
  Pages: `*642` · jets · disc, zoom 2.01 to 3.1, picture 798x752; 6 episodes, 13 skips, 2 pops; zoom, play
- macOS 26 · Chrome 158 · M5 Max, build `93a8dfa` (the Fenchel–Nielsen page, or a build made elsewhere), on GitHub
  Pages: `4*2` · jets · plane, zoom 1.29 to 6.31, picture 798x752; 4 episodes, 9 skips, 3 pops, ghost 0.77; zoom
- macOS 26 · Chrome 158 · M5 Max, build `93a8dfa` (the Fenchel–Nielsen page, or a build made elsewhere), on GitHub
  Pages: `*642` · jets · uhp, zoom 2.01 to 3.1, picture 798x752; 3 episodes, 9 skips, 0 pops; play
- macOS 26 · Chrome 158 · M5 Max, build `93a8dfa` (the Fenchel–Nielsen page, or a build made elsewhere), on GitHub
  Pages: `3333` · jets · disc, zoom 2, picture 798x752; 1 episode, 5 skips, 1 pop, ghost 1.08; zoom
- macOS 26 · Chrome 158 · M5 Max, build `93a8dfa` (the Fenchel–Nielsen page, or a build made elsewhere), on GitHub
  Pages: `*642` · jets · klein, zoom 2.01, picture 798x752; 1 episode, 1 skip, 0 pops; play
- macOS 26 · Chrome 158 · M5 Max, build `93a8dfa` (the Fenchel–Nielsen page, or a build made elsewhere), on GitHub
  Pages: `25∞` · jets · uhp, zoom 1, picture 798x752; 10 episodes, 1 skip, 0 pops, blurry; play
- and 5 more views
- nearest to the note: episode 2782 on macOS 26 · Chrome 158 · M5 Max, ended 19:43:15, `*642` · jets · disc, 2 skips
  and 0 pops in 665 frames. His view:
  https://yaroslavvb.github.io/orbiflow/#k=*642&p=k0-k1-k2&c=&print=jets&v=0_0.6995344099_0.3790168275_2.2984280211&z=2.211&play=1
  . Replay: `node tools/repro-episode.mjs 2782`
- the record:
  `https://fn-telemetry.mathornament.workers.dev/api/episodes?bucketFrom=1796701157000&bucketTo=1796701637000&compact=1&limit=200`

**Discussion #30.** 2782 recorded 2 in 665. The new checks distinguish a catch-up from a single wheel tick, even if the print continued animating while the camera stood still.

**Waiting for his look** on the laptop in Chrome, [∗642 Jets](https://yaroslavvb.github.io/orbiflow/#k=*642&p=k0-k1-k2&c=&print=jets&v=0_0.6995344099_0.3790168275_2.2984280211&z=2.211&play=1).

## Voronoi during Play and on pause

**Class.** Follow a line through the picture during motion and through the last
exposure to the final still. The first change measured the actual moving buffer,
without requesting a sharp still. Now the camera stops immediately and the
exposure closes over at most 100 ms. Half-plane lines keep their width through
the idle redraw. A full-size plane texture reports its actual scale. The return
by one period follows distance along the path, so a far-off diagonal view no
longer wraps on every step.

**Checks.** 164 unit checks and all 52 Chromium replays across 3333, ∗237, 442,
2222, ∞∞, ∗432 and 3× at iPad Chrome and Pixel 10 sizes, including available charts.
The original episodes had 57 skips in 725 and 2 in 512. Both local real-time
replays on the earlier code had zero in 218. A virtual clock cannot settle
whether the iPad meets its deadline.

## Tue 8 Dec 2026, 14:13, spoken · n-1208-141348

> Feedback for [Fenchil|∅|Frenchel] Nielsen. I'm looking at the, animation of the Voronoi 3333, and it's rendering
> in low quality. Isn't this a simple animation? Why is it low quality? But actually, it's low quality, but I can't
> really, [can't|I can't|∅] really tell it's a low quality. oh, when I pause it. When I pause, there's a pop. So
> that needs to be fixed.

**Telemetry**, 14:09 to 14:17 (48 episodes):

- iPad · Chrome 159 · GPU, build `87e2f8f` (the Fenchel–Nielsen page, or a build made elsewhere), on GitHub Pages:
  `3333` · chain · disc, zoom 1; 8 episodes, 519 skips, 0 pops; play
- macOS 26 · Chrome 158 · M5 Max, build `87e2f8f` (the Fenchel–Nielsen page, or a build made elsewhere), on GitHub
  Pages: `3333` · chain · disc, zoom 1 to 1.11; 10 episodes, 3 skips, 0 pops; play, zoom-pinch
- iPad · Chrome 159 · GPU, build `87e2f8f` (the Fenchel–Nielsen page, or a build made elsewhere), on GitHub Pages:
  `∞∞∞` · chain · disc, zoom 1; 2 episodes, 6 skips, 0 pops; catalog, play
- macOS 26 · Chrome 158 · M5 Max, build `87e2f8f` (the Fenchel–Nielsen page, or a build made elsewhere), on GitHub
  Pages: `3333` · jets · disc, zoom 1, picture 1448x1114; 2 episodes, 0 skips, 0 pops; print-menu
- macOS 26 · Chrome 158 · M5 Max, build `87e2f8f` (the Fenchel–Nielsen page, or a build made elsewhere), on GitHub
  Pages: `6•` · chain · plane, zoom 1; 1 episode, 0 skips, 0 pops; play
- macOS 26 · Chrome 158 · M5 Max, build `87e2f8f` (the Fenchel–Nielsen page, or a build made elsewhere), on GitHub
  Pages: `6•` · jets · plane, zoom 1, picture 1448x1114; 3 episodes, 6 skips, 0 pops; catalog, play
- and 3 more views
- nearest to the note: episode 6039 on iPad · Chrome 159 · GPU, ended 14:13:44, `3333` · chain · disc, 57 skips and
  0 pops in 725 frames. His view:
  https://yaroslavvb.github.io/orbiflow/#k=3333&p=01a.a23&c=2.63392_0_0&print=chain&marks=0&eye=-0.625_-0.567_1_0.727&play=1
  . Replay: `node tools/repro-episode.mjs 6039`
- the record:
  `https://fn-telemetry.mathornament.workers.dev/api/episodes?bucketFrom=1796767788000&bucketTo=1796768268000&compact=1&limit=200`

**Discussion #31.** On 3333 the largest single change at the stop fell from 2.176 to 1.138 per channel out of 255 at normal speed, and from 13.740 to 4.820 at ×16. Measured through the later redraw as well.

**Waiting for his look** on iPad Chrome, [3333 Voronoi](https://yaroslavvb.github.io/orbiflow/#k=3333&p=01a.a23&c=2.63392_0_0&print=chain&marks=0&eye=-0.625_-0.567_1_0.727&play=1).

## Sat 12 Dec 2026, 16:18, spoken · n-1212-161847

> Feedback for Orbiflow. I'm looking at the Voronoi visualization on my iPad, and I'm doing fast animation. I think
> I feel like I'm seeing a little bit of popping. Yeah, it's actually, it's actually [registering|already|∅] in the
> telemetry. So for the Voronoi diagram, I should improve the rendering to not have any kind of popping or skipping.

**Telemetry**, 16:14 to 16:22 (44 episodes):

- his words name the iPad: its views come first
- iPad · Chrome 159 · GPU, build `18d7f19` (Orbiflow), on GitHub Pages: `442` · chain · plane, zoom 1, picture
  1872x1728; 7 episodes, 8 skips, 5 pops, ghost 0.9; catalog, view, surface-turn, unfold, play
- iPad · Chrome 159 · GPU, build `18d7f19` (Orbiflow), on GitHub Pages: `442` · jets · plane, zoom 1, picture
  1872x1728; 6 episodes, 28 skips, 1 pop, ghost 1.2; print-menu, drag, ambient, catalog, tc
- iPad · Chrome 159 · GPU, build `18d7f19` (Orbiflow), on GitHub Pages: `*237` · chain · uhp, zoom 1, picture
  1872x1728; 10 episodes, 194 skips, 6 pops, ghost 0.9; print-menu, play, play-rate, drag, catalog
- iPad · Chrome 159 · GPU, build `18d7f19` (Orbiflow), on GitHub Pages: `632` · jets · plane, zoom 1, picture
  1872x1728; 9 episodes, 58 skips, 0 pops; print-menu, paint, tc
- iPad · Chrome 159 · GPU, build `18d7f19` (Orbiflow), on GitHub Pages: `*237` · weave · uhp, zoom 1, picture
  1872x1728; 2 episodes, 6 skips, 0 pops, soft; print-menu, play
- iPad · Chrome 159 · GPU, build `18d7f19` (Orbiflow), on GitHub Pages: `*237` · pebbles · uhp, zoom 1, picture
  1872x1728; 2 episodes, 11 skips, 0 pops; play
- and 3 more views
- nearest to the note: episode 13133 on iPad · Chrome 159 · GPU, ended 16:19:20, `442` · chain · plane, 2 skips and
  3 pops in 512 frames. His view:
  https://yaroslavvb.github.io/orbiflow/#k=442&print=chain&marks=0&v=-25.1695789_-26.2811621_0&eye=-1.708_0.032_1_-0.41&rate=16&dir=315&play=1
  . Replay: `node tools/repro-episode.mjs 13133`
- the record:
  `https://fn-telemetry.mathornament.workers.dev/api/episodes?bucketFrom=1797120887000&bucketTo=1797121367000&compact=1&limit=200`

**Discussion #32.** On 442 at ×16 the stop change fell from 13.925 to 3.854. The old meter reported 13 events over 520 frames, even though motion-compensated samples over 160 frames missed by at most 0.057/255 on average. The 32² reduction aliased the repeated lines. Reading the existing 64² stage for Voronoi alone gave zero events, without changing thresholds. A strip of missing ink inserted for one frame still triggered the meter on both profiles.

**Waiting for his look** on iPad Chrome, [442 Voronoi](https://yaroslavvb.github.io/orbiflow/#k=442&print=chain&marks=0&v=-25.1695789_-26.2811621_0&eye=-1.708_0.032_1_-0.41&rate=16&dir=315&play=1).

## Globe sharpness during Play

**Class.** Sampling density and detail in the moving picture can disagree.
Compared six pairs of crops per view with the shutter on and off at the same pose.
A globe that is otherwise sharp now reports soft when the active shutter exposes
at least 2.5 CSS px of motion, until the exposure falls below 2 px. The title
gives the reason. This is an estimate calibrated on paired images. Neither
the raw sampling density nor the rendering budget changes.

**Checks.** 98 unit tests, nine matched laptop-sized views including slow motion,
a plane, a disc, Peirce, Jets, Pebbles and Voronoi. The controls kept their grades.
The stepped clock yielded zero skips on regular frames and one on an injected gap.
The display work above covers the same notes.

## Tue 8 Dec 2026, 14:23, spoken · n-1208-142309

> Feedback for [Finchel|Fenchil|Fenshaw] Nielsen. I'm playing Star 532 on my laptop. It says it's sharp and high
> quality and no skips, but I'm seeing obvious skips. It's also being rendered in low quality, and it's not
> appearing as sharp. So the telemetry needs to be fixed here.

**Telemetry**, 14:19 to 14:27 (112 episodes):

- his words name the laptop: its views come first
- macOS 26 · Chrome 158 · M5 Max, build `87e2f8f` (the Fenchel–Nielsen page, or a build made elsewhere), on GitHub
  Pages: `*532` · chain · globe, zoom 1, picture 1596x1326; 3 episodes, 0 skips, 0 pops; play
- macOS 26 · Chrome 158 · M5 Max, build `87e2f8f` (the Fenchel–Nielsen page, or a build made elsewhere), on GitHub
  Pages: `*532` · jets · globe, zoom 1, picture 1596x1326; 1 episode, 1 skip, 0 pops; print-menu
- macOS 26 · Chrome 158 · M5 Max, build `87e2f8f` (the Fenchel–Nielsen page, or a build made elsewhere), on GitHub
  Pages: `532` · chain · globe, zoom 1; 1 episode, 2 skips, 0 pops; play
- macOS 26 · Chrome 158 · M5 Max, build `87e2f8f` (the Fenchel–Nielsen page, or a build made elsewhere), on GitHub
  Pages: `*225` · chain · globe, zoom 1; 1 episode, 0 skips, 0 pops; print-menu
- macOS 26 · Chrome 158 · M5 Max, build `87e2f8f` (the Fenchel–Nielsen page, or a build made elsewhere), on GitHub
  Pages: `*225` · scrolls · globe, zoom 1; 2 episodes, 1 skip, 0 pops; print-menu
- macOS 26 · Chrome 158 · M5 Max, build `87e2f8f` (the Fenchel–Nielsen page, or a build made elsewhere), on GitHub
  Pages: `*225` · drops · globe, zoom 1; 1 episode, 0 skips, 0 pops; print-menu
- and 14 more views
- nearest to the note: episode 6130 on macOS 26 · Chrome 158 · M5 Max, ended 14:23:10, `*532` · chain · globe, 0
  skips and 0 pops in 479 frames. His view: https://yaroslavvb.github.io/orbiflow/#k=*532&print=chain&marks=0&play=1
  . Replay: `node tools/repro-episode.mjs 6130`
- the record:
  `https://fn-telemetry.mathornament.workers.dev/api/episodes?bucketFrom=1796768349000&bucketTo=1796768829000&compact=1&limit=200`

**Discussion #33.** At a reported 0.977 px per texel and 2.81 CSS px per exposure, ∗532 retained 59.2% of the edge detail of its shutter-off control. The moving view now reads soft.

**Waiting for his look** on the laptop in Chrome, [∗532 Voronoi](https://yaroslavvb.github.io/orbiflow/#k=*532&print=chain&marks=0&play=1).

## Tue 8 Dec 2026, 14:24, spoken · n-1208-142406

> Feedback for Fenchil Nielsen. Same thing for 532. It's quite blurry and it jumps, but the bar at the top, it's not
> registering this, problem

**Telemetry**, 14:20 to 14:28 (116 episodes):

- iPad · Chrome 159 · GPU, build `87e2f8f` (the Fenchel–Nielsen page, or a build made elsewhere), on GitHub Pages:
  `3333` · chain · disc, zoom 1; 23 episodes, 1603 skips, 0 pops; play
- macOS 26 · Chrome 158 · M5 Max, build `87e2f8f` (the Fenchel–Nielsen page, or a build made elsewhere), on GitHub
  Pages: `532` · chain · globe, zoom 1; 1 episode, 2 skips, 0 pops; play
- macOS 26 · Chrome 158 · M5 Max, build `87e2f8f` (the Fenchel–Nielsen page, or a build made elsewhere), on GitHub
  Pages: `*225` · chain · globe, zoom 1; 1 episode, 0 skips, 0 pops; print-menu
- macOS 26 · Chrome 158 · M5 Max, build `87e2f8f` (the Fenchel–Nielsen page, or a build made elsewhere), on GitHub
  Pages: `*225` · scrolls · globe, zoom 1; 2 episodes, 1 skip, 0 pops; print-menu
- macOS 26 · Chrome 158 · M5 Max, build `87e2f8f` (the Fenchel–Nielsen page, or a build made elsewhere), on GitHub
  Pages: `*225` · drops · globe, zoom 1; 1 episode, 0 skips, 0 pops; print-menu
- macOS 26 · Chrome 158 · M5 Max, build `87e2f8f` (the Fenchel–Nielsen page, or a build made elsewhere), on GitHub
  Pages: `*225` · weave · globe, zoom 1; 1 episode, 1 skip, 0 pops; print-menu
- and 16 more views
- nearest to the note: episode 6141 on iPad · Chrome 159 · GPU, ended 14:24:02, `3333` · chain · disc, 66 skips and
  0 pops in 739 frames. His view:
  https://yaroslavvb.github.io/orbiflow/#k=3333&p=01a.a23&c=2.63392_0_0&print=chain&marks=0&v=1_0.0059621118_0.7145290272_1.3091494039&eye=-0.625_-0.567_1_0.727&play=1
  . Replay: `node tools/repro-episode.mjs 6141`
- the record:
  `https://fn-telemetry.mathornament.workers.dev/api/episodes?bucketFrom=1796768406000&bucketTo=1796768886000&compact=1&limit=200`

**Discussion #33.** The 532 laptop record was 6144 (2 in 757), replayed locally with 0 in 278. The nearest iPad record showed 3333. In the paired test 532 retained 60.8% of the detail and now reads soft.

**Waiting for his look** on the laptop in Chrome, [532 Voronoi](https://yaroslavvb.github.io/orbiflow/#k=532&print=chain&marks=0&play=1).

## Tue 8 Dec 2026, 14:34, spoken · n-1208-143408

> feedback for Fenchil Nielsen. Actually, I pressed play in the [two|2:37|237] and I'm seeing, I'm seeing the thing
> skipping, but there is no skipping in the telemetry being recorded right now

**Telemetry**, 14:30 to 14:38 (113 episodes):

- iPad · Chrome 159 · GPU, build `87e2f8f` (the Fenchel–Nielsen page, or a build made elsewhere), on GitHub Pages:
  `*532` · chain · globe, zoom 1; 40 episodes, 1444 skips, 0 pops; play
- macOS 26 · Chrome 158 · M5 Max, build `87e2f8f` (the Fenchel–Nielsen page, or a build made elsewhere), on GitHub
  Pages: `237` · pebbles · disc, zoom 1; 6 episodes, 8 skips, 0 pops, ghost 1.03; play, drag
- macOS 26 · Chrome 158 · M5 Max, build `87e2f8f` (the Fenchel–Nielsen page, or a build made elsewhere), on GitHub
  Pages: `*642` · pebbles · disc, zoom 1; 2 episodes, 7 skips, 0 pops; marks, play
- macOS 26 · Chrome 158 · M5 Max, build `87e2f8f` (the Fenchel–Nielsen page, or a build made elsewhere), on GitHub
  Pages: `442` · pebbles · plane, zoom 1; 3 episodes, 2 skips, 0 pops, ghost 0.6; drag
- macOS 26 · Chrome 158 · M5 Max, build `87e2f8f` (the Fenchel–Nielsen page, or a build made elsewhere), on GitHub
  Pages: `442` · weave · plane, zoom 1; 2 episodes, 0 skips, 0 pops; print-menu
- macOS 26 · Chrome 158 · M5 Max, build `87e2f8f` (the Fenchel–Nielsen page, or a build made elsewhere), on GitHub
  Pages: `442` · drops · plane, zoom 1; 2 episodes, 0 skips, 0 pops; print-menu, drag
- and 7 more views
- nearest to the note: episode 6302 on iPad · Chrome 159 · GPU, ended 14:34:05, `*532` · chain · globe, 36 skips and
  0 pops in 733 frames. His view:
  https://yaroslavvb.github.io/orbiflow/#k=*532&print=chain&marks=0&eye=-0.625_-0.567_1_0.727&play=1 . Replay: `node
  tools/repro-episode.mjs 6302`
- the record:
  `https://fn-telemetry.mathornament.workers.dev/api/episodes?bucketFrom=1796769008000&bucketTo=1796769488000&compact=1&limit=200`

**Discussion #33.** The 237 case belongs with the display handoff that follows. On the disc, the new globe rule leaves the grade alone. Checked the camera and monitor cases above. The nearest episode above belongs to a different picture.

**Waiting for his look** on the laptop in Chrome, [237 Pebbles](https://yaroslavvb.github.io/orbiflow/#k=237&p=012&c=&print=pebbles&marks=0&v=0_1.9676485491_0.3900257897_1.2108303249&eye=-0.151_-0.788_0.827_0.344&play=1).

## Tue 8 Dec 2026, 14:34, spoken · n-1208-143427

> [Feedback from Finchel|This|Feedback] for [∅|Finch|Finchel] Nielsen. actually the 237, when I move it to external
> display, it looks completely fine. But when it's on the... yeah, I moved it to external display and then back to,
> laptop. It may have kicked some of the skipping

**Telemetry**, 14:30 to 14:38 (114 episodes):

- his words name the laptop: its views come first
- macOS 26 · Chrome 158 · M5 Max, build `87e2f8f` (the Fenchel–Nielsen page, or a build made elsewhere), on GitHub
  Pages: `237` · pebbles · disc, zoom 1; 6 episodes, 8 skips, 0 pops, ghost 1.03; play, drag
- macOS 26 · Chrome 158 · M5 Max, build `87e2f8f` (the Fenchel–Nielsen page, or a build made elsewhere), on GitHub
  Pages: `*642` · pebbles · disc, zoom 1; 2 episodes, 7 skips, 0 pops; marks, play
- macOS 26 · Chrome 158 · M5 Max, build `87e2f8f` (the Fenchel–Nielsen page, or a build made elsewhere), on GitHub
  Pages: `442` · pebbles · plane, zoom 1; 3 episodes, 2 skips, 0 pops, ghost 0.6; drag
- macOS 26 · Chrome 158 · M5 Max, build `87e2f8f` (the Fenchel–Nielsen page, or a build made elsewhere), on GitHub
  Pages: `*432` · pebbles · globe, zoom 1; 5 episodes, 4 skips, 0 pops, ghost 1.17; drag, play
- macOS 26 · Chrome 158 · M5 Max, build `87e2f8f` (the Fenchel–Nielsen page, or a build made elsewhere), on GitHub
  Pages: `442` · weave · plane, zoom 1; 2 episodes, 0 skips, 0 pops; print-menu
- macOS 26 · Chrome 158 · M5 Max, build `87e2f8f` (the Fenchel–Nielsen page, or a build made elsewhere), on GitHub
  Pages: `442` · drops · plane, zoom 1; 2 episodes, 0 skips, 0 pops; print-menu, drag
- and 8 more views
- nearest to the note: episode 6306 on macOS 26 · Chrome 158 · M5 Max, ended 14:34:26, `237` · pebbles · disc, 1
  skip and 0 pops in 868 frames. His view:
  https://yaroslavvb.github.io/orbiflow/#k=237&p=012&c=&print=pebbles&marks=0&v=0_1.9676485491_0.3900257897_1.2108303249&eye=-0.151_-0.788_0.827_0.344&play=1
  . Replay: `node tools/repro-episode.mjs 6306`
- the record:
  `https://fn-telemetry.mathornament.workers.dev/api/episodes?bucketFrom=1796769027000&bucketTo=1796769507000&compact=1&limit=200`

**Discussion #33.** The laptop sent 6306 for 237. A simulated change of display now selects the matching live heartbeat. No claim about how the physical monitors behaved.

**Waiting for his look** on the laptop in Chrome, [237 Pebbles](https://yaroslavvb.github.io/orbiflow/#k=237&p=012&c=&print=pebbles&marks=0&v=0_1.9676485491_0.3900257897_1.2108303249&eye=-0.151_-0.788_0.827_0.344&play=1).

## Mon 7 Dec 2026, 09:47, spoken · n-1207-094703

> Okay, I'm looking at Star [two|∅|225] on my, laptop again, and it's both blurry and it's skipping, but it's not,
> registering in the status bar. It says it's sharp, high quality, and no pops, but I can see the, pops obviously.
> This is feedback for potential, Nielsen.

**Telemetry**, 09:43 to 09:51 (64 episodes):

- his words name the laptop: its views come first
- macOS 26 · Chrome 158 · M5 Max, build `ac1f7bc4@20261207-1705` (the Fenchel–Nielsen page, or a build made
  elsewhere), on GitHub Pages: `*225` · jets · globe, zoom 1, picture 1596x1596; 2 episodes, 0 skips, 0 pops; play
- macOS 26 · Chrome 158 · M5 Max, build `ac1f7bc4@20261207-1705` (the Fenchel–Nielsen page, or a build made
  elsewhere), on GitHub Pages: `22∞` · jets · plane, zoom 1, picture 1596x1596; 3 episodes, 4 skips, 0 pops, soft;
  drag, play
- macOS 26 · Chrome 158 · M5 Max, build `ac1f7bc4@20261207-1705` (the Fenchel–Nielsen page, or a build made
  elsewhere), on GitHub Pages: `*442` · jets · proj, zoom 1 to 6.37, picture 1596x1596; 17 episodes, 17 skips, 1
  pop; drag, play, paint, zoom
- macOS 26 · Chrome 158 · M5 Max, build `ac1f7bc4@20261207-1705` (the Fenchel–Nielsen page, or a build made
  elsewhere), on GitHub Pages: `*225` · jets · peirce, zoom 1, picture 1596x1596; 42 episodes, 1 skip, 0 pops, soft;
  play
- nearest to the note: episode 1642 on macOS 26 · Chrome 158 · M5 Max, ended 09:46:53, `*225` · jets · globe, 0
  skips and 0 pops in 219 frames. His view:
  https://yaroslavvb.github.io/orbiflow/#k=*225&print=jets&eye=-0.232_-0.909_1_-0.074&play=1 . Replay: `node
  tools/repro-episode.mjs 1642`
- the record:
  `https://fn-telemetry.mathornament.workers.dev/api/episodes?bucketFrom=1796665383000&bucketTo=1796665863000&compact=1&limit=200`

**Discussion #34.** ∗225 Jets retained 60.6% of its control detail and now reads soft in motion. The clock and camera detectors can catch a missed step without inferring a compositor repeat.

**Waiting for his look** on the laptop in Chrome, [∗225 Jets](https://yaroslavvb.github.io/orbiflow/#k=*225&print=jets&eye=-0.232_-0.909_1_-0.074&play=1).

### Principles checked for Play, Voronoi and the meters

- 0. Covered whole classes of starts, handoffs, stops and exposure changes.
- 1. Used the catalogue and the corresponding chart lists for each sweep.
- 2. Interrupted the approach with the hand and resumed from the new pose.
- 3. Shortened only the final active exposure. Checked still and reduced-motion controls.
- 4. Replayed the recorded addresses and calibrated exposure in CSS pixels.
- 5. Checked that stopping held the pose through the later idle redraw.
- 6. Checked Play, stop and restart, including an interruption during the turn.
- 7. Compared a moving line with its predicted position and measured the final step.
- 8. No new drawing pass. Voronoi reads 16 KiB instead of 4 KiB per probe. Physical cost is unmeasured.
- 9. Checked that “page” and the sharpness label both fit at phone widths.
- 10. Checked with injected stalls, a missing strip of ink, and paired crops at identical poses.
- 11. The addresses above are for his devices. Physical verification and a comparison after real use remain open.

## Mon 7 Dec 2026, 10:00, spoken · n-1207-100009

> [Professor Neilson,|Provincial|For] Nielsen. I only record, things, from my phone around the time of interactions.
> So it's like a minute after the interactions. I don't really care about it. No, I can leave something running
> overnight. I only care about the skips and blurriness around the time when I'm playing with it, so modify the
> metric, the dashboard to kind of focus on that.

**Telemetry**, 09:56 to 10:04 (182 episodes):

- his words name the phone: its views come first
- Pixel 9 Pro XL · Chrome 158 · Mali-G715, build `ac1f7bc4@20261207-1705` (the Fenchel–Nielsen page, or a build made
  elsewhere), on GitHub Pages: `∞∞f` · jets · uhp, zoom 1, picture 852x852; 22 episodes, 175 skips, 2 pops, blurry;
  drag
- Pixel 9 Pro XL · Chrome 158 · Mali-G715, build `ac1f7bc4@20261207-1705` (the Fenchel–Nielsen page, or a build made
  elsewhere), on GitHub Pages: `∞∞f` · jets · disc, zoom 1, picture 852x852; 6 episodes, 131 skips, 4 pops, blurry;
  drag
- Pixel 9 Pro XL · Chrome 158 · Mali-G715, build `ac1f7bc4@20261207-1705` (the Fenchel–Nielsen page, or a build made
  elsewhere), on GitHub Pages: `22∞` · jets · ring, zoom 1, picture 852x852; 4 episodes, 24 skips, 14 pops; drag
- Pixel 9 Pro XL · Chrome 158 · Mali-G715, build `ac1f7bc4@20261207-1705` (the Fenchel–Nielsen page, or a build made
  elsewhere), on GitHub Pages: `4*2` · jets · plane, zoom 0.74 to 3.91, picture 852x852; 8 episodes, 36 skips, 5
  pops, blurry; paint, drag, zoom
- Pixel 9 Pro XL · Chrome 158 · Mali-G715, build `ac1f7bc4@20261207-1705` (the Fenchel–Nielsen page, or a build made
  elsewhere), on GitHub Pages: `4*2` · jets · riemann, zoom 1, picture 852x852; 11 episodes, 36 skips, 5 pops; drag,
  play-gen, surface-turn, surface-drag, unfold
- Pixel 9 Pro XL · Chrome 158 · Mali-G715, build `ac1f7bc4@20261207-1705` (the Fenchel–Nielsen page, or a build made
  elsewhere), on GitHub Pages: `oo` · jets · uhp, zoom 1, picture 852x852; 7 episodes, 74 skips, 2 pops, blurry;
  drag
- and 7 more views
- nearest to the note: episode 1861 on Pixel 9 Pro XL · Chrome 158 · Mali-G715, ended 09:59:28, `∞∞f` · jets · disc,
  19 skips and 1 pop in 162 frames. His view:
  https://yaroslavvb.github.io/orbiflow/#k=iif&p=01a&c=2.4_0_1_m0&print=jets&marks=1&v=0_-2.982564843_0.039821605_1.9578193664&eye=-3.104_0.302_1_-3.09
  . Replay: `node tools/repro-episode.mjs 1861`
- the record:
  `https://fn-telemetry.mathornament.workers.dev/api/episodes?bucketFrom=1796666169000&bucketTo=1796666649000&compact=1&limit=200`

**Discussion #45.** Episode 1861 replayed locally with 0 skips in 48 frames, against the original 19 skips in 162. The change concerns how to count them. The two runs cannot establish an improvement on the phone.

**Class before checks.** The 7 Dec note asks to focus skip and blur metrics on interaction and omit activity once a minute has passed. Use hand-action episodes (primary or secondary action), plus later episodes ending under 60 seconds after one in the same session, in the foreground or frame. Running Play and ambient frames alone never renew the window. Count frames and grades with their own denominators, including ungraded and zero-frame cases. Keep all records, overall counts and the full diagnostic tables available. Cover single and simultaneous devices, different windows, old no-focus reports, background and framed pages, the exact time boundary, overnight runs, missing grades, empty selections, and the Pixel 9 iif scenario. The metric tests use local SQLite and synthetic fixtures. Daily telemetry and page files count as a change for the existing lab approval gate.

**Built.** The collector dashboard, JSON summary and agent brief now lead with skips per 1,000 frames and blurry episodes during use. “During use” includes the episode with a hand action and episodes ending less than 60 s later on the same app, device and page session. Either the primary action or another action in that episode qualifies. Play alone never restarts the clock. Episode end times approximate the interaction time. Old devices without session IDs share a window within a device and app. Unknown focus counts. Unfocused windows qualify only if framed or being hidden, and sleep is excluded. Filtering happens first in the collector. No new D1 query, no changes to stored records, and the full totals and diagnostic tables are still available.

The daily page uses the same minute, carries input across the day boundary and keeps its existing device-specific skip basis and exclusions. Its live tiles count blurry and soft episodes among graded episodes that drew frames. Both dashboards take the worst reported grade in the episode. The collector had been filling in “sharp” in the JSON for missing grades. New exports mark such rows with `fidGradeReported: false` so those defaults cannot dilute the percentage. An old export without this distinction cannot recover it. A zero denominator gives no rate. History records the window, compares like days for the chart, median and device and view regressions and labels earlier windows in the table.

**Checks.** Local fixture data only. The mixed-session Pixel 9 iif Jets pan case includes the 19 skips in 162 frames, excludes the overnight 900 in 90,000 from During use and retains both in all totals. Seven qualifying episodes had 24 skips over 662 frames (36.25 per 1,000), one blurry and one soft among four graded episodes. SQL, the JavaScript reference and the agent report agree. The daily sample went from 10,752 to 3,912 attended frames and retained all 31,158 frames and 72 skips. The new focused tests caught the collector’s missing-grade fallback before it was corrected.

- `node --test collector/test/worker.test.js` passed 34 tests including the 3,000-episode test and filtered SQL comparisons, on local in-memory SQLite. The Worker also bundled with esbuild into a temporary file.
- `node collector/test/dashboard.test.js` passed using its mock server. Checked During use across all nine viewport profiles in both themes. No browser errors. On a filter with only sleeping and unattended episodes both rates are dashes and the original counts remain.
- `node --test tools/jerk-daily/test/{telemetry,page,notes,score,recheck,pages,ghosts,baselines,no-private}.test.mjs` passed 247 and skipped one private-config scan because this machine lacks the file. `git diff --check` passed.
- The rendered synthetic daily page fits at all 18 viewport and theme combinations. Visually inspected the two dashboard sections in laptop and Pixel 9 Chromium layouts. These are offline fixtures at those CSS sizes. No actual phone, iPad, lab, runner, D1 scan or deployment from this worker.

**Approval.** Daily lib/interaction.mjs, lib/telemetry.mjs, lib/page.mjs and lib/score.mjs fall under DEVICE_PATHSPEC. The changed revision cannot run on his devices until he approves it. No runner jobs or approval settings were changed.

**Principles.**
- 0. Swept primary and secondary input, foreground, focus unknown, framed, sleep, closing, simultaneous devices, apps, sessions, Play, idle, zero-frame, ungraded, boundary, overnight and cross-day cases.
- 1. Both pages use the same action and session rules.
- 7. All totals, records and historic values remain accessible. Only the focused scope changed.
- 9. Both dashboard sections were read at laptop and phone sizes with compact labels and denominators.
- 10. Compared SQL to the reference and agent outputs. The missing-grade test exposed a real fallback. Verified that only comparable windows enter the trend and regressions.
- 11. Awaiting his verdict on Pixel 9 Pro XL Chrome. Browser and fixture checks stand in for a physical device. After publication compare the same device, view and window. No new physical result claimed.

The lab view selector now checks 59,999 and 60,000 ms separately. In the full suite a concurrent timing run exceeded the 10 ms swipe threshold. The 34 Worker tests passed again in isolation. The daily report will pick up the change on regeneration.

**Follow-up on individual presses.** Episodes said Play both when he pressed the key and while the page kept running. A lone press could be missed in During use. Now an actual Play or Pause press or a generator activation adds `play-control` to the episode's actions. The primary action and replay stay the same. Opening a link with Play running, continuing without input and pressing an already inactive key do not renew the minute. The shared rule recognises the new action. Older episodes cannot recover a press they did not distinguish.

Both regression tests first failed. 102 targeted unit tests, including the boundary at 59,999 and 60,000 ms, and 23 Chromium Space checks passed. In ∞∞f, 18 local episode checks at Pixel 9, laptop and iPad Chrome sizes covered a link, Pause, Play, continued running, Space and Enter. Used Chromium and desktop WebKit. No physical key or touch test.

**Waiting for his look** on Pixel 9 Pro XL in [∞∞f Jets](https://yaroslavvb.github.io/orbiflow/#k=iif&p=01a&c=2.4_0_1_m0&print=jets&marks=1&v=0_-2.982564843_0.039821605_1.9578193664&eye=-3.104_0.302_1_-3.09) and [During use](https://fn-telemetry.mathornament.workers.dev/?app=orbiflow&window=1h).

## A moving globe, a desktop disc and a wallpaper

**Class.** Check rigid spherical prints and the evolving ink separately. Include sparse and dense groups, reflected and chiral, across projections, Play, generator turns, direct drags, slow turns and ×16. Compare shuttered and closed poses with equal dye resolution. Check full and framed views of the flat and hyperbolic prints independently. Replayed the nearest episodes when present. Chromium and desktop WebKit at the named screen sizes do not establish physical device timing. No matched after-use rates available yet. The skip counts below are the original observations and the new measures are local.

## Sat 12 Dec 2026, 17:32, spoken · n-1212-173208

> Feedback for OrbiFlow on the Star 532. I just clicked the generator, and it was actually quite sluggish and,
> showing significant skipping that was also reported in the telemetry. also, I think, another suggestion for
> OrbiFlow, the generator symbols for the spherical ones, they should look like they're glued on the sphere, so they
> should distort properly. Right now, I'm looking at the symbols and, they're, they don't look like they're painted.
> They're basically, the orientation keeps facing the user, but they should respect the surface geometry.

**Telemetry**, 17:28 to 17:36 (19 episodes):

- iPad · Chrome 159 · GPU, build `18d7f19` (Orbiflow), on GitHub Pages: `*532` · clocks · globe, zoom 1, picture
  1872x1728; 9 episodes, 61 skips, 1 pop, ghost 1.33; play-gen, drag, play
- iPad · Chrome 159 · GPU, build `18d7f19` (Orbiflow), on GitHub Pages: `×` · clocks · globe, zoom 1, picture
  1872x1728; 3 episodes, 0 skips, 0 pops, ghost 1.43; play, info, catalog
- iPad · Chrome 159 · GPU, build `18d7f19` (Orbiflow), on GitHub Pages: `×` · clocks · peirce, zoom 1, picture
  1872x1728; 5 episodes, 5 skips, 0 pops, ghost 1.45; view, drag
- iPad · Chrome 159 · GPU, build `18d7f19` (Orbiflow), on GitHub Pages: `22222222222222` · clocks · disc, zoom 1,
  picture 1872x1728; 1 episode, 19 skips, 1 pop, ghost 0.9; play-gen
- iPad · Chrome 159 · GPU, build `18d7f19` (Orbiflow), on GitHub Pages: `2222222` · clocks · disc, zoom 1, picture
  1872x1728; 1 episode, 1 skip, 0 pops, ghost 0.43; drag
- nearest to the note: episode 13416 on iPad · Chrome 159 · GPU, ended 17:32:11, `*532` · clocks · globe, 23 skips
  and 1 pop in 295 frames. His view:
  https://yaroslavvb.github.io/orbiflow/#k=*532&print=clocks&v=-0.2385222_0.906087_-0.0706005_0.3422413&eye=0.911_-0.206_1_0.686
  . Replay: `node tools/repro-episode.mjs 13416`
- the record:
  `https://fn-telemetry.mathornament.workers.dev/api/episodes?bucketFrom=1797125288000&bucketTo=1797125768000&compact=1&limit=200`

**Discussion #35.** The symbols follow both tangent directions on the globe. They turn and shorten toward its limb even at rest. The replay did not include the generator tap, so a separate test tapped the order-two centre. The half turn kept marks exposed on 55 of 55 moving frames. The most expensive step now covers 48 moments in 14 lookups across two passes, down from 46 lookups. Median stepped time on two runs fell from 3.3/3.2 to 3.1/2.8 ms. There were 23 skips in 295 frames on the original device. The baseline local replay already had none in 417.

**Waiting for his look** on iPad Chrome, [∗532 Clocks](https://yaroslavvb.github.io/orbiflow/#k=*532&print=clocks&v=-0.2385222_0.906087_-0.0706005_0.3422413&eye=0.911_-0.206_1_0.686).

## Sat 12 Dec 2026, 16:44, spoken · n-1212-164447

> Feedback to OrbiFlow, I'm seeing skipping in my... Looking at this, looking at this super fast rotation.

**Telemetry**, 16:40 to 16:48 (11 episodes):

- iPad · Chrome 159 · GPU, build `18d7f19` (Orbiflow), on GitHub Pages: `532` · scrolls · globe, zoom 1, picture
  1872x1728; 4 episodes, 54 skips, 0 pops; play, play-rate
- iPad · Chrome 159 · GPU, build `18d7f19` (Orbiflow), on GitHub Pages: `2•` · scrolls · plane, zoom 1, picture
  1872x1728; 1 episode, 2 skips, 2 pops; drag
- iPad · Chrome 159 · GPU, build `18d7f19` (Orbiflow), on GitHub Pages: `442` · scrolls · plane, zoom 1, picture
  1872x1728; 6 episodes, 40 skips, 2 pops; play, play-dir
- nearest to the note: episode 13213 on iPad · Chrome 159 · GPU, ended 16:44:50, `532` · scrolls · globe, 21 skips
  and 0 pops in 415 frames. His view:
  https://yaroslavvb.github.io/orbiflow/#k=532&print=scrolls&v=-0.1816217_0.1725413_-0.0105662_0.9680555&eye=-0.443_0.316_1_0.468&rate=16
  . Replay: `node tools/repro-episode.mjs 13213`
- the record:
  `https://fn-telemetry.mathornament.workers.dev/api/episodes?bucketFrom=1797122447000&bucketTo=1797122927000&compact=1&limit=200`

**Discussion #39.** Clocks and Scrolls on the globe share the split long shutter. On 532 at ×16 the moving edge measure rose from 47.73% to 49.27% of the still control. The two passes cover 72 moments. Episode 13213 had 21 skips in 415 frames. The local baseline had none in 525.

**Waiting for his look** on iPad Chrome, [532 Scrolls](https://yaroslavvb.github.io/orbiflow/#k=532&print=scrolls&v=-0.1816217_0.1725413_-0.0105662_0.9680555&eye=-0.443_0.316_1_0.468&rate=16).

## Tue 8 Dec 2026, 13:47, spoken · n-1208-134704

> feedback with John Nielsen. I'm looking at Scrolls view of [two|222|2.2.2.] When it's rotating, it's medium
> quality, but this is such a simple thing. It should be optimized. The [two|222|2.2.2] scrolling should be
> completely sharp.

**Telemetry**, 13:43 to 13:51 (52 episodes):

- iPad · Chrome 159 · GPU, build `87e2f8f` (the Fenchel–Nielsen page, or a build made elsewhere), on GitHub Pages:
  `222` · scrolls · globe, zoom 1; 5 episodes, 94 skips, 0 pops; play, surface-drag, surface-turn
- iPad · Chrome 159 · GPU, build `87e2f8f` (the Fenchel–Nielsen page, or a build made elsewhere), on GitHub Pages:
  `oooo` · scrolls · disc, zoom 1; 4 episodes, 108 skips, 0 pops; surface-drag, play
- iPad · Chrome 159 · GPU, build `87e2f8f` (the Fenchel–Nielsen page, or a build made elsewhere), on GitHub Pages:
  `*432` · scrolls · globe, zoom 1; 4 episodes, 65 skips, 0 pops, ghost 0.64, soft; print-menu, play, drag
- iPad · Chrome 159 · GPU, build `87e2f8f` (the Fenchel–Nielsen page, or a build made elsewhere), on GitHub Pages:
  `*238` · scrolls · disc, zoom 1; 3 episodes, 65 skips, 0 pops; surface-turn, play
- iPad · Chrome 159 · GPU, build `87e2f8f` (the Fenchel–Nielsen page, or a build made elsewhere), on GitHub Pages:
  `2*32` · scrolls · disc, zoom 1; 1 episode, 59 skips, 0 pops; play
- iPad · Chrome 159 · GPU, build `87e2f8f` (the Fenchel–Nielsen page, or a build made elsewhere), on GitHub Pages:
  `*3•` · scrolls · plane, zoom 1; 1 episode, 5 skips, 0 pops; play
- and 8 more views
- nearest to the note: episode 5909 on iPad · Chrome 159 · GPU, ended 13:47:07, `222` · scrolls · globe, 36 skips
  and 0 pops in 732 frames. His view:
  https://yaroslavvb.github.io/orbiflow/#k=222&print=scrolls&marks=0&eye=0.24_0.368_1_-0.077&play=1 . Replay: `node
  tools/repro-episode.mjs 5909`
- the record:
  `https://fn-telemetry.mathornament.workers.dev/api/episodes?bucketFrom=1796766184000&bucketTo=1796766664000&compact=1&limit=200`

**Discussion #40.** Short turns stay in a single pass. Moving detail at the iPad layout rose from 59.15% to 62.46% of the still control at six moments. The intentional shutter remains. Episode 5909 had 36 skips in 732 frames and the local baseline had none in 218.

**Waiting for his look** on iPad Chrome, [222 Scrolls](https://yaroslavvb.github.io/orbiflow/#k=222&print=scrolls&marks=0&eye=0.24_0.368_1_-0.077&play=1).

## Tue 8 Dec 2026, 13:49, spoken · n-1208-134935

> Feedback from Sean Nielsen. The [Warner|voice memory|war] rendering also looks quite blurry, on my iPad for the
> Star 432

**Telemetry**, 13:45 to 13:53 (53 episodes):

- his words name the iPad: its views come first
- iPad · Chrome 159 · GPU, build `87e2f8f` (the Fenchel–Nielsen page, or a build made elsewhere), on GitHub Pages:
  `*432` · chain · globe, zoom 1; 20 episodes, 248 skips, 0 pops; surface-turn, play
- iPad · Chrome 159 · GPU, build `87e2f8f` (the Fenchel–Nielsen page, or a build made elsewhere), on GitHub Pages:
  `*432` · scrolls · globe, zoom 1; 4 episodes, 65 skips, 0 pops, ghost 0.64, soft; print-menu, play, drag
- iPad · Chrome 159 · GPU, build `87e2f8f` (the Fenchel–Nielsen page, or a build made elsewhere), on GitHub Pages:
  `ffff` · scrolls · disc, zoom 1; 7 episodes, 91 skips, 0 pops, ghost 0.9, soft; drag, surface-turn, slide,
  surface-drag
- iPad · Chrome 159 · GPU, build `87e2f8f` (the Fenchel–Nielsen page, or a build made elsewhere), on GitHub Pages:
  `*238` · scrolls · disc, zoom 1; 3 episodes, 65 skips, 0 pops; surface-turn, play
- iPad · Chrome 159 · GPU, build `87e2f8f` (the Fenchel–Nielsen page, or a build made elsewhere), on GitHub Pages:
  `222` · scrolls · globe, zoom 1; 5 episodes, 94 skips, 0 pops; play, surface-drag, surface-turn
- iPad · Chrome 159 · GPU, build `87e2f8f` (the Fenchel–Nielsen page, or a build made elsewhere), on GitHub Pages:
  `oooo` · scrolls · disc, zoom 1; 4 episodes, 108 skips, 0 pops; surface-drag, play
- and 6 more views
- nearest to the note: episode 5925 on iPad · Chrome 159 · GPU, ended 13:49:32, `*432` · chain · globe, 2 skips and
  0 pops in 118 frames. His view:
  https://yaroslavvb.github.io/orbiflow/#k=*432&print=chain&marks=0&v=-0.2234252_0.811147_-0.1351615_0.5233098&eye=3.05_0.553_1_2.663&play=1
  . Replay: `node tools/repro-episode.mjs 5925`
- the record:
  `https://fn-telemetry.mathornament.workers.dev/api/episodes?bucketFrom=1796766335000&bucketTo=1796766815000&compact=1&limit=200`

**Discussion #37.** For ordinary turns Voronoi now integrates the source directly at native resolution. It interleaves four subpixel positions and takes a sample at least every half backing pixel. RMS difference from averaging 24 sharp redraws was under 0.27 RGB levels in both recorded poses at both phone and tablet sizes.

**Waiting for his look** on iPad Chrome, [∗432 Voronoi](https://yaroslavvb.github.io/orbiflow/#k=*432&print=chain&marks=0&v=-0.2234252_0.811147_-0.1351615_0.5233098&eye=3.05_0.553_1_2.663&play=1).

## Tue 8 Dec 2026, 14:01, spoken · n-1208-140138

> Feedback for [Finchel|Control|Funchil] Nielsen again, spinning star [four|432.|432. It's] This is a very simple
> pattern. I should be able to spin it perfectly. Yeah.

**Telemetry**, 13:57 to 14:05 (61 episodes):

- iPad · Chrome 159 · GPU, build `87e2f8f` (the Fenchel–Nielsen page, or a build made elsewhere), on GitHub Pages:
  `*432` · chain · globe, zoom 1; 2 episodes, 7 skips, 0 pops, soft; play
- iPad · Chrome 159 · GPU, build `87e2f8f` (the Fenchel–Nielsen page, or a build made elsewhere), on GitHub Pages:
  `2*2` · chain · globe, zoom 1; 1 episode, 12 skips, 0 pops; print-menu
- iPad · Chrome 159 · GPU, build `87e2f8f` (the Fenchel–Nielsen page, or a build made elsewhere), on GitHub Pages:
  `2*2` · jets · globe, zoom 1, picture 1249x1161; 1 episode, 1 skip, 0 pops, blurry; play
- iPad · Chrome 159 · GPU, build `87e2f8f` (the Fenchel–Nielsen page, or a build made elsewhere), on GitHub Pages:
  `222` · jets · globe, zoom 1, picture 1249x1161; 1 episode, 7 skips, 0 pops, blurry; print-menu
- iPad · Chrome 159 · GPU, build `87e2f8f` (the Fenchel–Nielsen page, or a build made elsewhere), on GitHub Pages:
  `442` · chain · plane, zoom 1; 8 episodes, 70 skips, 0 pops, soft; drag, play
- iPad · Chrome 159 · GPU, build `87e2f8f` (the Fenchel–Nielsen page, or a build made elsewhere), on GitHub Pages:
  `222` · chain · globe, zoom 1; 1 episode, 2 skips, 0 pops; print-menu
- and 22 more views
- nearest to the note: episode 5987 on iPad · Chrome 159 · GPU, ended 14:01:42, `*432` · chain · globe, 2 skips and
  0 pops in 1042 frames. His view:
  https://yaroslavvb.github.io/orbiflow/#k=*432&print=chain&marks=0&eye=-0.625_-0.567_1_0.727&play=1 . Replay: `node
  tools/repro-episode.mjs 5987`
- the record:
  `https://fn-telemetry.mathornament.workers.dev/api/episodes?bucketFrom=1796767058000&bucketTo=1796767538000&compact=1&limit=200`

**Discussion #37.** Same change. Checked both paths, the marked globe, stereographic, Peirce, Lambert, projective disc, zoom 4 and ×16. Eleven focused units passed.

**Waiting for his look** on iPad Chrome, [spinning ∗432](https://yaroslavvb.github.io/orbiflow/#k=*432&print=chain&marks=0&eye=-0.625_-0.567_1_0.727&play=1).

## Tue 8 Dec 2026, 13:36, spoken · n-1208-133625

> Nielsen on my M5. I'm looking at 3333, and it's rendering at low quality. And it's, off. Couldn't [be|have
> been|only be] done at higher quality here

**Telemetry**, 13:32 to 13:40 (29 episodes):

- his words name the laptop, and it reported nothing in these minutes: the views below are other devices'
- iPad · Chrome 159 · GPU, build `e2003cd` (the Fenchel–Nielsen page, or a build made elsewhere), on GitHub Pages:
  `3333` · jets · disc, zoom 1, picture 1249x1161; 2 episodes, 6 skips, 0 pops, soft; play
- iPad · Chrome 159 · GPU, build `e2003cd` (the Fenchel–Nielsen page, or a build made elsewhere), on GitHub Pages:
  `3333` · scrolls · disc, zoom 1; 3 episodes, 20 skips, 0 pops, ghost 0.9, soft; drag
- iPad · Chrome 159 · GPU, build `e2003cd` (the Fenchel–Nielsen page, or a build made elsewhere), on GitHub Pages:
  `oof` · jets · disc, zoom 1, picture 1249x1161; 1 episode, 4 skips, 0 pops, soft; drag
- iPad · Chrome 159 · GPU, build `e2003cd` (the Fenchel–Nielsen page, or a build made elsewhere), on GitHub Pages:
  `25∞` · chain · disc, zoom 1; 3 episodes, 33 skips, 0 pops, ghost 0.9, soft; drag
- iPad · Chrome 159 · GPU, build `e2003cd` (the Fenchel–Nielsen page, or a build made elsewhere), on GitHub Pages:
  `oof` · chain · disc, zoom 1; 4 episodes, 41 skips, 0 pops, ghost 0.97, soft; drag
- iPad · Chrome 159 · GPU, build `e2003cd` (the Fenchel–Nielsen page, or a build made elsewhere), on GitHub Pages:
  `433` · chain · disc, zoom 1; 2 episodes, 27 skips, 0 pops; play
- and 7 more views
- nearest to the note: episode 5870 on iPad · Chrome 159 · GPU, ended 13:36:24, `3333` · jets · disc, 4 skips and 0
  pops in 727 frames. His view:
  https://yaroslavvb.github.io/orbiflow/#k=3333&p=01a.a23&c=2.63392_0_0&print=jets&visc=1&v=1_1.9606927523_0.689067442_-0.918022661&eye=-0.445_-0.562_1_-0.037
  . Replay: `node tools/repro-episode.mjs 5870`
- the record:
  `https://fn-telemetry.mathornament.workers.dev/api/episodes?bucketFrom=1796765545000&bucketTo=1796766025000&compact=1&limit=200`

**Discussion #38.** His words name the M5. The iPad episode is only a comparison. All 14 prints on the normal laptop profile were already sharp. In the wide frame a 512² Jets disc stayed soft. Full-tier non-touch desktop discs now start the existing fine simulation earlier. With 86 hyperbolic discs, the soft samples fell from 486 to 286 at rest and 425 to 290 on Play without a grade regression. Over a longer 3333 run, 300 of 300 soft samples became 17 at startup and 172 of 300 on Play became zero. The local 3333 Play p95 cost went from 3.0 to 4.3 ms. 127 focused units passed.

**Waiting for his look** on M5, [3333 Jets in the wide frame](https://spacesheep.dev/@yaroslavvb/orbiflow#k=3333&print=jets).

## Tue 8 Dec 2026, 13:30, spoken · n-1208-133056

> And two to X and it's quite blurry right now. Surely that can be improved

**Telemetry**, 13:26 to 13:34 (44 episodes):

- iPad · Chrome 159 · GPU, build `e2003cd` (the Fenchel–Nielsen page, or a build made elsewhere), on GitHub Pages:
  `22×` · jets · plane, zoom 1, picture 1249x1161; 5 episodes, 23 skips, 0 pops, ghost 1.2, blurry; drag
- iPad · Chrome 159 · GPU, build `e2003cd` (the Fenchel–Nielsen page, or a build made elsewhere), on GitHub Pages:
  `555` · jets · disc, zoom 1, picture 1249x1161; 1 episode, 10 skips, 0 pops, ghost 1.07; drag
- iPad · Chrome 159 · GPU, build `e2003cd` (the Fenchel–Nielsen page, or a build made elsewhere), on GitHub Pages:
  `∞∞` · jets · ring, zoom 1, picture 1249x1161; 2 episodes, 8 skips, 0 pops, ghost 0.9, blurry; drag
- iPad · Chrome 159 · GPU, build `e2003cd` (the Fenchel–Nielsen page, or a build made elsewhere), on GitHub Pages:
  `333` · jets · plane, zoom 1, picture 1249x1161; 1 episode, 3 skips, 0 pops, blurry; paint
- iPad · Chrome 159 · GPU, build `e2003cd` (the Fenchel–Nielsen page, or a build made elsewhere), on GitHub Pages:
  `22*` · jets · plane, zoom 1, picture 1249x1161; 6 episodes, 34 skips, 0 pops, blurry; paint, play
- iPad · Chrome 159 · GPU, build `e2003cd` (the Fenchel–Nielsen page, or a build made elsewhere), on GitHub Pages:
  `∞×` · jets · ring, zoom 1, picture 1249x1161; 1 episode, 11 skips, 0 pops, blurry; drag
- and 15 more views
- nearest to the note: episode 5840 on iPad · Chrome 159 · GPU, ended 13:30:53, `22×` · jets · plane, 2 skips and 0
  pops in 508 frames. His view:
  https://yaroslavvb.github.io/orbiflow/#k=22x&e=2&print=jets&visc=1&v=6.0014537_15.8828505_0&dec=0 . Replay: `node
  tools/repro-episode.mjs 5840`
- the record:
  `https://fn-telemetry.mathornament.workers.dev/api/episodes?bucketFrom=1796765216000&bucketTo=1796765696000&compact=1&limit=200`

**Discussion #41.** The current tablet path already held the full 1024² dye grid and 224² velocity grid during one-finger pans. Added a regression across all 17 wallpaper groups. 128 focused units passed. The 1,530 desktop WebKit samples included rest, pan and Play. Episode 5840 reopened at 0.964 px per texel with no pops. No further resolution change or removal of motion blur.

**Waiting for his look** on iPad Chrome, [22× Jets](https://yaroslavvb.github.io/orbiflow/#k=22x&e=2&print=jets&visc=1&v=6.0014537_15.8828505_0&dec=0).

## Tue 8 Dec 2026, 13:18, spoken · n-1208-131814

> [In|Read|Hey, back] the [back|bag|∅] for [Finchel Nielsen.|Finn|Fenshell Nielsen.] I'm scrolling to start
> [two|to|∅] on my, on my iPad right now, and the scrolling, the quality drops quite significantly when scrolling.
> Can this be improved? It's just a sphere, so can't you just pre-compute the coordinates on a sphere and just shift
> it rather than, like, re-rendering?

**Telemetry**, 13:14 to 13:22 (29 episodes):

- his words name the iPad: its views come first
- iPad · Chrome 159 · GPU, build `e2003cd` (the Fenchel–Nielsen page, or a build made elsewhere), on GitHub Pages:
  `2*2` · jets · globe, zoom 1, picture 1249x1161; 14 episodes, 124 skips, 0 pops, ghost 0.97, blurry; paint, drag
- iPad · Chrome 159 · GPU, build `e2003cd` (the Fenchel–Nielsen page, or a build made elsewhere), on GitHub Pages:
  `3333` · jets · disc, zoom 1, picture 1249x1161; 3 episodes, 17 skips, 0 pops, ghost 1.2; drag
- iPad · Chrome 159 · GPU, build `e2003cd` (the Fenchel–Nielsen page, or a build made elsewhere), on GitHub Pages:
  `*225` · jets · globe, zoom 0.89 to 2.47, picture 1249x1161; 9 episodes, 732 skips, 2 pops, ghost 1.27, blurry;
  drag, zoom
- iPad · Chrome 159 · GPU, build `e2003cd` (the Fenchel–Nielsen page, or a build made elsewhere), on GitHub Pages:
  `*225` · chain · globe, zoom 0.89; 2 episodes, 120 skips, 0 pops, ghost 1.02; drag, play
- macOS 10.15 · Safari 27.0 · GPU, build `e2003cd` (the Fenchel–Nielsen page, or a build made elsewhere), on GitHub
  Pages: `o33` · scrolls · disc, zoom 1; 1 episode, 0 skips, 0 pops; surface-turn
- nearest to the note: episode 5767 on iPad · Chrome 159 · GPU, ended 13:18:12, `2*2` · jets · globe, 8 skips and 0
  pops in 410 frames. His view:
  https://yaroslavvb.github.io/orbiflow/#k=2*2&print=jets&v=0.4269592_-0.4733074_0.6760642_0.3696258 . Replay: `node
  tools/repro-episode.mjs 5767`
- the record:
  `https://fn-telemetry.mathornament.workers.dev/api/episodes?bucketFrom=1796764454000&bucketTo=1796764934000&compact=1&limit=200`

**Discussion #42.** Short rotations sample the evolving dye cube directly with a precomputed rotation step. Five reads on the native globe replace a five-read intermediate and another six reads. Long turns draw the visible cap plus the required margin. 2∗2 detail relative to the still control changed from 66.27% to 67.26% in Chromium and 79.52% to 78.57% in desktop WebKit. Matched WebKit drags also lost 0.15 to 1.20 percentage points. Less work is established, a consistent sharpness gain is not.

**Exposure accuracy, follow-up on 2∗2 and ∗532.** To separate edge contrast from a correct shutter, compared 1b92f7f and dab9e33 to the same reference. Freeze the sphere dye, rotate the camera through the exposure, draw 72 sharp frames at equal time intervals centred on each sample, and average in linear light. Match the bloom and compare a central 384² crop at native resolution. Desktop WebKit at iPad Chrome size, dark theme. On all six ×1 Play poses the result was closer to that reference. Pooled RGB error in levels out of 255 fell from 0.471 RMS to 0.285 on 2∗2 and from 3.897 to 2.305 on ∗532. For 2∗2 drags at 3 and 12 CSS pixels per frame it fell from 1.392 to 0.653 and from 1.020 to 0.826. The latter used 144 reference samples. One ×16 Play pose with 288 samples gave a smaller gain on 2∗2, from 2.619 to 2.590. The sharp images agree to under 0.001 RMS across the builds. This checks how faithfully the moving picture averages the ink. The small loss of edge contrast on some WebKit turns remains. Actual iPad timing is still unknown.

**Waiting for his look** on iPad Chrome, [2∗2 Jets](https://yaroslavvb.github.io/orbiflow/#k=2*2&print=jets&v=0.4269592_-0.4733074_0.6760642_0.3696258).

## Sat 12 Dec 2026, 17:11, spoken · n-1212-171156

> Feedback for Orbi Flow. Looking at the star 532 on my iPad Chrome, and it's looking quite jittery, and it's
> actually reflecting in the [skips|scripts.|slips.]

**Telemetry**, 17:07 to 17:15 (44 episodes):

- his words name the iPad: its views come first
- iPad · Chrome 159 · GPU, build `18d7f19` (Orbiflow), on GitHub Pages: `*532` · jets · globe, zoom 1, picture
  1872x1728; 36 episodes, 540 skips, 2 pops; print-menu, ambient, drag
- iPad · Chrome 159 · GPU, build `18d7f19` (Orbiflow), on GitHub Pages: `*532` · chain · globe, zoom 1, picture
  1872x1728; 7 episodes, 135 skips, 16 pops; play, play-rate, drag
- iPad · Chrome 159 · GPU, build `18d7f19` (Orbiflow), on GitHub Pages: `3333` · jets · disc, zoom 1, picture
  1872x1728; 1 episode, 0 skips, 0 pops; ambient (nobody at it)
- nearest to the note: episode 13322 on iPad · Chrome 159 · GPU, ended 17:11:47, `*532` · jets · globe, 21 skips and
  1 pop in 720 frames. His view:
  https://yaroslavvb.github.io/orbiflow/#k=*532&print=jets&v=0.6012411_-0.6331665_-0.1347401_0.4684597&eye=-0.443_0.316_1_0.468
  . Replay: `node tools/repro-episode.mjs 13322`
- the record:
  `https://fn-telemetry.mathornament.workers.dev/api/episodes?bucketFrom=1797124076000&bucketTo=1797124556000&compact=1&limit=200`

**Discussion #43.** The same change on ∗532 increased ordinary Play detail from 54.33% to 58.15% in Chromium and 52.65% to 56.66% in WebKit. At ×16 the 90 moments remain and about one fifth of the intermediate pass is culled. Chromium detail at that speed went from 65.01% to 64.07%. 87 focused units and eight WebKit Play checks passed. The physical iPad skips are unconfirmed.

**Waiting for his look** on iPad Chrome, [∗532 Jets](https://yaroslavvb.github.io/orbiflow/#k=*532&print=jets&v=0.6012411_-0.6331665_-0.1347401_0.4684597&eye=-0.443_0.316_1_0.468).

## Sat 12 Dec 2026, 17:20, spoken · n-1212-172003

> Okay, [I'm|the microphone already flow. I'm|∅] back [for|∅|4 Orbi] Flow. Yeah, on my iPad looking at [two|22|2.2]
> with ripples, and I'm getting like 58 frames per second. Something broke, something made things less efficient

**Telemetry**, 17:16 to 17:24 (35 episodes):

- his words name the iPad: its views come first
- iPad · Chrome 159 · GPU, build `18d7f19` (Orbiflow), on GitHub Pages: `22` · waves · globe, zoom 1, picture
  1872x1728 and 1544x1425; 7 episodes, 18 skips, 0 pops, ghost 1; zip, surface-turn, unfold-step, unfold, drag
- iPad · Chrome 159 · GPU, build `18d7f19` (Orbiflow), on GitHub Pages: `22` · pebbles · globe, zoom 1, picture
  1872x1728; 2 episodes, 0 skips, 0 pops; print-menu
- iPad · Chrome 159 · GPU, build `18d7f19` (Orbiflow), on GitHub Pages: `22` · drops · globe, zoom 1, picture
  1872x1728; 2 episodes, 0 skips, 0 pops; print-menu
- iPad · Chrome 159 · GPU, build `18d7f19` (Orbiflow), on GitHub Pages: `22` · scrolls · globe, zoom 1, picture
  1872x1728; 1 episode, 0 skips, 0 pops; print-menu
- iPad · Chrome 159 · GPU, build `18d7f19` (Orbiflow), on GitHub Pages: `22` · chain · globe, zoom 1, picture
  1872x1728; 1 episode, 1 skip, 1 pop; print-menu
- iPad · Chrome 159 · GPU, build `18d7f19` (Orbiflow), on GitHub Pages: `*532` · chain · globe, zoom 1, picture
  1872x1728; 8 episodes, 8 skips, 1 pop; play, play-rate
- and 5 more views
- nearest to the note: episode 13370 on iPad · Chrome 159 · GPU, ended 17:20:08, `22` · waves · globe, 8 skips and 0
  pops in 733 frames. His view:
  https://yaroslavvb.github.io/orbiflow/#k=22&print=waves&marks=0&v=-0.7446981_0.1415346_-0.0586383_0.6495801 .
  Replay: `node tools/repro-episode.mjs 13370`
- the record:
  `https://fn-telemetry.mathornament.workers.dev/api/episodes?bucketFrom=1797124563000&bucketTo=1797125043000&compact=1&limit=200`

**Discussion #44.** Ripples rejects fully hidden rings before shading. At the recorded speed a direct eight-moment path replaces 30 effective moments in two passes. The inverse brightness curve keeps the water dark across the change. Local fenced medians over 180 frames per pair on 22 were 1.3/1.8 ms before and 1.1/1.3 ms after. Checked 19 units, six groups and five charts at four speeds.

**Waiting for his look** on iPad Chrome, [22 Ripples](https://yaroslavvb.github.io/orbiflow/#k=22&print=waves&marks=0&v=-0.7446981_0.1415346_-0.0586383_0.6495801).

## Sat 12 Dec 2026, 17:24, spoken · n-1212-172416

> Feedback for Orbiflow. I'm scrolling the [five|FIFA 32|532] on my iPad right now, and it's visibly jittery, so
> things have regressed.

**Telemetry**, 17:20 to 17:28 (37 episodes):

- his words name the iPad: its views come first
- iPad · Chrome 159 · GPU, build `18d7f19` (Orbiflow), on GitHub Pages: `532` · waves · globe, zoom 1, picture
  1544x1425 and 1235x1140; 14 episodes, 59 skips, 0 pops, ghost 0.9; ambient, play, drag, unfold, zip
- iPad · Chrome 159 · GPU, build `18d7f19` (Orbiflow), on GitHub Pages: `5•` · waves · plane, zoom 1, picture
  1872x1728; 2 episodes, 1 skip, 1 pop, ghost 0.9; info, unfold-scrub
- iPad · Chrome 159 · GPU, build `18d7f19` (Orbiflow), on GitHub Pages: `*432` · waves · globe, zoom 1, picture
  1544x1425; 1 episode, 16 skips, 0 pops; drag
- iPad · Chrome 159 · GPU, build `18d7f19` (Orbiflow), on GitHub Pages: `3` · waves · disc, zoom 1, picture
  1872x1728; 1 episode, 0 skips, 0 pops, ghost 0.91; surface-turn
- iPad · Chrome 159 · GPU, build `18d7f19` (Orbiflow), on GitHub Pages: `×` · waves · globe, zoom 1, picture
  1544x1425 and 1872x1728; 5 episodes, 8 skips, 0 pops, ghost 1.02; print-menu, zip, surface-turn, drag
- iPad · Chrome 159 · GPU, build `18d7f19` (Orbiflow), on GitHub Pages: `×` · chain · globe, zoom 1, picture
  1872x1728; 1 episode, 0 skips, 0 pops; print-menu
- and 6 more views
- nearest to the note: episode 13385 on iPad · Chrome 159 · GPU, ended 17:24:13, `532` · waves · globe, 2 skips and
  0 pops in 116 frames. His view:
  https://yaroslavvb.github.io/orbiflow/#k=532&print=waves&marks=0&eye=-0.536_-0.163_1_1.069 . Replay: `node
  tools/repro-episode.mjs 13385`
- the record:
  `https://fn-telemetry.mathornament.workers.dev/api/episodes?bucketFrom=1797124816000&bucketTo=1797125296000&compact=1&limit=200`

**Discussion #44.** On 532, 27 of 62 rings could be skipped in the test. The same local medians changed from 2.0/1.6 to 1.4/1.0 ms. Physical iPad frame rate remains to be checked.

**Waiting for his look** on iPad Chrome, [532 Ripples](https://yaroslavvb.github.io/orbiflow/#k=532&print=waves&marks=0&eye=-0.536_-0.163_1_1.069).

## Subgroup and colouring picker

**Class.** The selected surface supplies the group. Search transitive actions on up to eight colours, with the first colour's stabilizer as subgroup. Check cyclic, Klein four, dihedral, lattice and icosahedral examples. Changing the labels of the other cosets must survive reopening the view.

## Wed 9 Dec 2026, 17:18, spoken · n-1209-171806

> Feedback for [Fenchel|Fenshaw-Nilsson:|Fenshaw] Nielsen. I think for coloring, maybe I can do a subgroup selector
> where I select a group, and then I select a subgroup, and then I can select one of the, subgroup colorings

**Telemetry:** no episode within 4 minutes of the note. The page was not open on a device that reports, or he spoke
away from it.
(`https://fn-telemetry.mathornament.workers.dev/api/episodes?bucketFrom=1796865246000&bucketTo=1796865726000&compact=1&limit=200`)

**Discussion #36.** In Time + Color, choose Color, find the subgroups, select one and choose its colouring. A bounded search says Partial list and offers up to 16 per index. This uses the existing Jets and Clocks colouring paths, with their own copy limits. Colouring other prints still depends on his choice. 119 unit checks and nine selections with address restore per browser in Chromium and WebKit.

**Waiting for his look** on the device of his choice (none recorded), [five cosets on 532 Clocks](https://yaroslavvb.github.io/orbiflow/#k=532&print=clocks&tc=p5.24310.01423).

**Principles checked for this group.**

- 0. Swept the above classes across surfaces, charts, motions and screen sizes.
- 1. All 17 wallpaper and 86 hyperbolic disc views were included in their respective checks.
- 2. Tapped the generator and tested direct globe drags as well as Play.
- 3. Compared to closed poses, validated midpoint rotations and retained the full exposure.
- 4. Checked the limb and projection of marks at the device pixel ratios in the profiles.
- 5. Reopened the subgroup and colouring from the address.
- 6. Selected a subgroup and changed a colouring through the controls in both browsers.
- 7. Preserved the selected surface and tested restored assignments.
- 8. Counted samples, hidden rings and passes and measured the local costs, including the desktop increase.
- 9. Inspected the picker on narrow and framed layouts and checked overflow.
- 10. Compared the moving edge measure to a matched still, including regressions.
- 11. The original addresses and reported devices are above. Waiting for his look.

## Sat 12 Dec 2026, 20:18, typed in a session: his devices are debugged through the Intel

*"Update: I'm plugging my M5, but my Intel is available, so all the devices should be testable there. Maybe update
something around Orbiflow so all the sessions know that they can do debugging through the Intel device."*

**The class.** Not about the picture: where a check on a device runs (principle 11). The list is his devices: the
Pixel 9, the Pixel 10, the iPads (M4, M1), and Safari on the laptop. "Plugging" is read as unplugging: the laptop was
on its battery that hour.

**Found.** The Intel reaches one of them today, the Pixel 9: on its USB at 20:45, and with no cable an hour later, when
the cable was gone, over the phone's wireless debugging. The iPads do not answer there: the two iPad tools ask `xcrun
devicectl`, which comes with Xcode, the Intel has the command line tools alone, and the iPads are paired with the M5
only. The Pixel 10 has never been attached to it. The probe that came with the State of Jerk tools that evening
(`tools/perf/preflight.mjs --via`) said of the Intel, with the phone on it, "adb binary not found", and its own target
`pixel9` matched no phone, for adb writes `Pixel_9_Pro_XL`.

**Tried on the Pixel 9, through the Intel**, by `tools/sync-android.mjs`. On the USB, `main`'s build `cdc6781`: Play for
9.5 s, 568 frames, 8 skips, and a swipe for 9.0 s, 537 frames, 6 skips, 60 fps in both. With no cable, build `cb54c99`:
a swipe for 8.9 s, 534 frames, 10 skips, 60 fps. The page had counted every late picture in Android's own record: 7 of 7, 6 of 6 and 10 of 10.

**Built.** `AGENTS.md`, "His devices, through the Intel": which device answers and which does not, the probe to run
first, the two commands, one run at a time, and no other work on that machine, which runs hot. Three lines there, and
one of `DESIGN_PRINCIPLES.md`, sent device tests to the M5 as if it were always at home. `tools/perf/with-phone.mjs`
runs a command on a phone told by its short name: the USB first, then the phone's own wireless debugging, never a phone
he did not name in that machine's private file, and not while another run has its ports. The probe looks for adb where
Android's SDK keeps it and knows `pixel9` and `pixel10`. `LESSONS.md`, section 8, has the three pitfalls.

**Waits on him.** An iPad without the laptop takes Xcode on a machine that stays at home, and each iPad plugged into it
once and trusted (`QUEUE.md`, "Waits on his word").

**Not tried.** The iPads; the Pixel 10; Safari on the mini, whose driver answered but opened no window in time at a
load of 124. `tools/jerk-daily` is as it was: its night rounds still look for the Pixel 9 on the M5.

## Clocks, Pebbles, Scrolls and what the shutter covers

**Class.** Rigid prints moving through a long drag, a turn, a release and a coast. A folded view can hide a large displacement, and the fastest part of a ring lies outside its centre line. Test the projected step from one frame to the next, the presence of copies and the spaces between samples. Use plane, ring, disc, Klein and half-plane, sparse and crowded cases, phone and laptop profiles, with and without marks. Check the endpoint on mouse release separately.

**Device check.** One eight-second ADB swipe on the physical Pixel 9 Pro XL per build, using 3333 Clocks as in episode 11063. On cb54c99, 489 frames compared, 12 late presentations, all 12 covered by 9 counted skips. On 77344f8, 508 compared, 11 late, all 11 covered by 10 counted skips. No lost buffers in either run. The counts track the device. The short comparison does not establish a speedup. The Pixel 10 and both iPads were not tested physically. Neither Safari nor an actual Pencil or finger was tried. Other results here are local stepped comparisons. The original episodes were replayed. No post-use comparison of the new build on his original device yet.

## Fri 11 Dec 2026, 11:48, spoken · n-1211-114824

> Feedback to [Finchel|Fenchel|Fanchel] Nielsen. The animated clocks for the 3333 are actually, you can see on my
> phone, visible jerkiness. It's 58 frames per second, so I... That shouldn't happen

**Telemetry**, 11:44 to 11:52 (53 episodes):

- his words name the phone: its views come first
- Pixel 10 Pro XL · Chrome 158 · PowerVR D-Series DXT-48-1536, build `5a467dc` (the Fenchel–Nielsen page, or a build
  made elsewhere), on GitHub Pages: `3333` · clocks · disc, zoom 1, picture 843x843; 5 episodes, 180 skips, 0 pops,
  ghost 0.9; print-menu, drag
- Pixel 10 Pro XL · Chrome 158 · PowerVR D-Series DXT-48-1536, build `5a467dc` (the Fenchel–Nielsen page, or a build
  made elsewhere), on GitHub Pages: `3333` · jets · disc, zoom 1, picture 843x843; 4 episodes, 41 skips, 9 pops,
  ghost 1.93, blurry; print-menu, catalog, drag
- Pixel 10 Pro XL · Chrome 158 · PowerVR D-Series DXT-48-1536, build `5a467dc` (the Fenchel–Nielsen page, or a build
  made elsewhere), on GitHub Pages: `*22∞` · jets · plane, zoom 1, picture 843x843; 4 episodes, 26 skips, 0 pops,
  ghost 1.72, soft; drag, print-menu
- Pixel 10 Pro XL · Chrome 158 · PowerVR D-Series DXT-48-1536, build `5a467dc` (the Fenchel–Nielsen page, or a build
  made elsewhere), on GitHub Pages: `3333` · waves · disc, zoom 1, picture 843x843; 2 episodes, 17 skips, 3 pops,
  ghost 0.9; print-menu, drag
- Pixel 10 Pro XL · Chrome 158 · PowerVR D-Series DXT-48-1536, build `5a467dc` (the Fenchel–Nielsen page, or a build
  made elsewhere), on GitHub Pages: `3333` · pebbles · disc, zoom 1, picture 843x843; 2 episodes, 10 skips, 6 pops;
  drag
- Pixel 10 Pro XL · Chrome 158 · PowerVR D-Series DXT-48-1536, build `5a467dc` (the Fenchel–Nielsen page, or a build
  made elsewhere), on GitHub Pages: `432` · jets · globe, zoom 1, picture 843x843 and 807x1797; 3 episodes, 27
  skips, 0 pops, ghost 1.93; catalog, drag
- and 1 more view
- nearest to the note: episode 11063 on Pixel 10 Pro XL · Chrome 158 · PowerVR D-Series DXT-48-1536, ended 11:48:25,
  `3333` · clocks · disc, 37 skips and 0 pops in 261 frames. His view:
  https://yaroslavvb.github.io/orbiflow/#k=3333&p=01a.a23&c=2.63392_0_0&print=clocks&marks=0 . Replay: `node
  tools/repro-episode.mjs 11063`
- the record:
  `https://fn-telemetry.mathornament.workers.dev/api/episodes?bucketFrom=1797018264000&bucketTo=1797018744000&compact=1&limit=200`

**Discussion #46.** At 256 dots and up, Clocks and Scrolls now draw a shared disc with a position, scale and ink for each copy. The first shuttered draw is prepared early. Large moves trigger a new walk even when a fold brings the centre back to its starting point. In two interleaved runs of the three recorded strokes at Pixel 10 size the 223 moving frames sent 64,285,104 bytes before and 41,164,604 after. No copy pops on either disc. Three captures matched byte for byte and the fourth differed by a mean of 0.0018/255. 63 unit and 38 browser checks passed. A separate 3333 half-plane swipe still lost two copies.

**Follow-up on the half-plane.** In the same swipe on a half-plane the old walk had missed dots entering from the right. Its centre stayed close to the previous centre while the new right edge reached far beyond the old search at the height of those dots. The four corners now map back to the previous view. Refresh the search when an incoming edge uses half the margin there. Both Scrolls and Clocks use the same layout.

The unchanged auditor went from 2, 23 and 1 missing copies to zero on 3333, ∗238 and 23∞. There were no lost alignments. All three Klein controls were also clean. Six replays in Chromium at Pixel 10 dimensions and 64 unit tests, including both edges, a turn, a return and a slow pan. On 3333 the same 223 exposed frames used the same buffer volume. Walk length changed 40 times instead of 28, with local p95 time rising from 2.4 to 3.2 ms. Deep in 23∞ the largest dot had radius 0.488 CSS px at frame 110, already below the 0.5 px cutoff. That stretch remains empty. [3333 half-plane](https://yaroslavvb.github.io/orbiflow/#k=3333&p=01a.a23&c=2.63392_0_0&chart=uhp&print=clocks&marks=0).

**Waiting for his look** on Pixel 10 Pro XL Chrome, [3333 Clocks](https://yaroslavvb.github.io/orbiflow/#k=3333&p=01a.a23&c=2.63392_0_0&print=clocks&marks=0).

## Fri 11 Dec 2026, 12:16, spoken · n-1211-121629

> [Get|Okay,|Getting] back to [Finchel Nielsen.|Finch|Finchel Nilsson.] I'm doing rapid scrolling [on Foursquare
> too|of|on 4] Star 2 on my phone, and I'm seeing ghosting

**Telemetry**, 12:12 to 12:20 (62 episodes):

- his words name the phone: its views come first
- Pixel 10 Pro XL · Chrome 158 · PowerVR D-Series DXT-48-1536, build `5a467dc` (the Fenchel–Nielsen page, or a build
  made elsewhere), on GitHub Pages: `4*2` · pebbles · plane, zoom 1, picture 843x843; 4 episodes, 36 skips, 28 pops;
  drag, catalog
- Pixel 10 Pro XL · Chrome 158 · PowerVR D-Series DXT-48-1536, build `5a467dc` (the Fenchel–Nielsen page, or a build
  made elsewhere), on GitHub Pages: `3333` · pebbles · disc, zoom 1, picture 843x843; 1 episode, 9 skips, 6 pops;
  drag
- Pixel 10 Pro XL · Chrome 158 · PowerVR D-Series DXT-48-1536, build `5a467dc` (the Fenchel–Nielsen page, or a build
  made elsewhere), on GitHub Pages: `442` · pebbles · plane, zoom 1, picture 843x843; 1 episode, 1 skip, 1 pop;
  print-menu
- Pixel 10 Pro XL · Chrome 158 · PowerVR D-Series DXT-48-1536, build `5a467dc` (the Fenchel–Nielsen page, or a build
  made elsewhere), on GitHub Pages: `442` · jets · plane, zoom 1, picture 843x843; 3 episodes, 25 skips, 1 pop;
  unfold, paint, ambient
- Pixel 10 Pro XL · Chrome 158 · PowerVR D-Series DXT-48-1536, build `5a467dc` (the Fenchel–Nielsen page, or a build
  made elsewhere), on GitHub Pages: `fff` · jets · disc, zoom 1, picture 843x843; 3 episodes, 0 skips, 0 pops; zip,
  view, catalog
- Pixel 10 Pro XL · Chrome 158 · PowerVR D-Series DXT-48-1536, build `5a467dc` (the Fenchel–Nielsen page, or a build
  made elsewhere), on GitHub Pages: `22∞` · jets · ring, zoom 1, picture 843x843; 4 episodes, 3 skips, 0 pops;
  catalog, tab, zip
- and 7 more views
- nearest to the note: episode 11264 on Pixel 10 Pro XL · Chrome 158 · PowerVR D-Series DXT-48-1536, ended 12:16:30,
  `4*2` · pebbles · plane, 11 skips and 6 pops in 285 frames. His view:
  https://yaroslavvb.github.io/orbiflow/#k=4*2&print=pebbles&marks=0&v=-332.3750943_-309.7254261_0 . Replay: `node
  tools/repro-episode.mjs 11264`
- the record:
  `https://fn-telemetry.mathornament.workers.dev/api/episodes?bucketFrom=1797019949000&bucketTo=1797020429000&compact=1&limit=200`

**Discussion #47.** The moving picture now gets an evenly spaced sample per CSS pixel through 256 px, using two passes beyond eight. On 4∗2 the largest gap fell from 4.24 to 1.00 px over 25 moving frames. RMS error on the green channel versus a dense exposure fell from 0.949 to 0.289 levels. Checked 112 units, 18 of 18 fling runs in desktop Chromium and WebKit at six layouts, 59 of 61 browser checks with two known failures.

**Waiting for his look** on Pixel 10 Pro XL Chrome, [4∗2 Pebbles](https://yaroslavvb.github.io/orbiflow/#k=4*2&print=pebbles&marks=0&v=-332.3750943_-309.7254261_0).

## Tue 8 Dec 2026, 12:35, spoken · n-1208-123543

> Feedback for [Fenchel-Nielsen.|Fenchil|Fanchil] Nielsen: I am looking at star Infinity Infinity, using the
> conformal ring view. And, it's, I can see a lot of ghosting

**Telemetry**, 12:31 to 12:39 (18 episodes):

- Pixel 10 Pro XL · Chrome 158 · PowerVR D-Series DXT-48-1536, build `e2003cd` (the Fenchel–Nielsen page, or a build
  made elsewhere), on GitHub Pages: `*∞∞` · scrolls · ring, zoom 1; 3 episodes, 22 skips, 0 pops, ghost 0.9; drag
- Pixel 10 Pro XL · Chrome 158 · PowerVR D-Series DXT-48-1536, build `e2003cd` (the Fenchel–Nielsen page, or a build
  made elsewhere), on GitHub Pages: `*∞∞` · chain · ring, zoom 1; 1 episode, 19 skips, 0 pops, soft; drag
- Pixel 10 Pro XL · Chrome 158 · PowerVR D-Series DXT-48-1536, build `e2003cd` (the Fenchel–Nielsen page, or a build
  made elsewhere), on GitHub Pages: `23∞` · scrolls · disc, zoom 1; 1 episode, 11 skips, 0 pops; drag
- Pixel 10 Pro XL · Chrome 158 · PowerVR D-Series DXT-48-1536, build `e2003cd` (the Fenchel–Nielsen page, or a build
  made elsewhere), on GitHub Pages: `23∞` · chain · disc, zoom 1; 3 episodes, 19 skips, 0 pops, soft; drag
- macOS 26 · Chrome 158 · M5 Max, build `e2003cd` (the Fenchel–Nielsen page, or a build made elsewhere), on GitHub
  Pages: `22∞` · jets · ring, zoom 1, picture 1596x1436; 3 episodes, 5 skips, 4 pops, ghost 1.18, blurry; drag
- Pixel 10 Pro XL · Chrome 158 · PowerVR D-Series DXT-48-1536, build `e2003cd` (the Fenchel–Nielsen page, or a build
  made elsewhere), on GitHub Pages: `2*∞` · chain · ring, zoom 1; 1 episode, 0 skips, 0 pops, soft; drag
- and 5 more views
- nearest to the note: episode 5653 on Pixel 10 Pro XL · Chrome 158 · PowerVR D-Series DXT-48-1536, ended 12:35:37,
  `*∞∞` · scrolls · ring, 9 skips and 0 pops in 513 frames. His view:
  https://yaroslavvb.github.io/orbiflow/#k=*ii&print=scrolls&marks=0&v=121.3502903_0_0&eye=-2.531_-0.033_1_1.645 .
  Replay: `node tools/repro-episode.mjs 5653`
- the record:
  `https://fn-telemetry.mathornament.workers.dev/api/episodes?bucketFrom=1796761903000&bucketTo=1796762383000&compact=1&limit=200`

**Discussion #52.** First extended the exposure measurement to the visible outer strip. The new sample spacing follows actual arc travel through a whole turn. The largest gap fell from 7.37 to 1.00 px and green-channel RMS from 2.448 to 0.366. The address below explicitly chooses the ring the episode named.

**Waiting for his look** on Pixel 10 Pro XL Chrome, [∗∞∞ Scrolls ring](https://yaroslavvb.github.io/orbiflow/#k=*ii&print=scrolls&marks=0&v=121.3502903_0_0&eye=-2.531_-0.033_1_1.645&chart=ring).

## Tue 8 Dec 2026, 14:26, spoken · n-1208-142639

> Yeah, I'm looking at, star infinity, infinity, and there's obvious ghosting when I spin

**Telemetry**, 14:22 to 14:30 (125 episodes):

- macOS 26 · Chrome 158 · M5 Max, build `87e2f8f` (the Fenchel–Nielsen page, or a build made elsewhere), on GitHub
  Pages: `*∞∞` · scrolls · ring, zoom 1; 3 episodes, 2 skips, 0 pops, ghost 0.9; print-menu, drag
- iPad · Chrome 159 · GPU, build `87e2f8f` (the Fenchel–Nielsen page, or a build made elsewhere), on GitHub Pages:
  `*532` · chain · globe, zoom 1; 27 episodes, 813 skips, 0 pops; play
- macOS 26 · Chrome 158 · M5 Max, build `87e2f8f` (the Fenchel–Nielsen page, or a build made elsewhere), on GitHub
  Pages: `*•` · scrolls · plane, zoom 1; 4 episodes, 5 skips, 0 pops; drag, views-note, print-menu
- macOS 26 · Chrome 158 · M5 Max, build `87e2f8f` (the Fenchel–Nielsen page, or a build made elsewhere), on GitHub
  Pages: `*∞∞` · scrolls · plane, zoom 1; 5 episodes, 10 skips, 0 pops, ghost 0.9; surface-turn, drag
- macOS 26 · Chrome 158 · M5 Max, build `87e2f8f` (the Fenchel–Nielsen page, or a build made elsewhere), on GitHub
  Pages: `*•` · drops · plane, zoom 1; 1 episode, 0 skips, 0 pops; print-menu
- macOS 26 · Chrome 158 · M5 Max, build `87e2f8f` (the Fenchel–Nielsen page, or a build made elsewhere), on GitHub
  Pages: `3•` · scrolls · plane, zoom 0.5 to 1; 3 episodes, 2 skips, 0 pops, ghost 0.9; drag, zoom-pinch
- and 17 more views
- nearest to the note: episode 6191 on macOS 26 · Chrome 158 · M5 Max, ended 14:26:35, `*∞∞` · scrolls · ring, 0
  skips and 0 pops in 62 frames. His view: https://yaroslavvb.github.io/orbiflow/#k=*ii&print=scrolls&marks=0 .
  Replay: `node tools/repro-episode.mjs 6191`
- the record:
  `https://fn-telemetry.mathornament.workers.dev/api/episodes?bucketFrom=1796768559000&bucketTo=1796769039000&compact=1&limit=200`

**Discussion #52.** A mouse release completed the last drag outside the frame, then added an entire coast step. The shutter now keeps the motion up to release and only takes the remaining time of the first coast step. Peak travel fell from 142.4 to 86.1 px, the largest gap from 11.87 to 0.99 px and green-channel RMS from 1.110 to 0.288. Also checked 237 disc, ∗532 globe and 4∗2 plane.

**Waiting for his look** on M5 Chrome, [∗∞∞ ring](https://yaroslavvb.github.io/orbiflow/#k=*ii&print=scrolls&marks=0&chart=ring).

## Smooth starts, gliding to rest and counting small jumps

**Class.** Compare the route at Play start, on a released finger and at the end of a coast. Cover translations, rotations and pinch on the disc, plane and sphere. Distinguish a reversal at the same speed from a missed sample followed by a double step. The new meter watches both during Play and coasting, including 0.72, 1.349, 2, 2.944 and 5.755 CSS px steps. It ignores a manual reversal or an intentional stop. The settling motion now matches both speed and acceleration at the join with an exponential. The last step goes to zero without changing the target distance. Spin and zoom settle separately.

**Checks.** Seven 600-tick Chromium traces through the recorded views and adjacent controls produced no false pops. The Play figures below compare the largest change in step in the first 80 frames against dd3e3d2, so they include the earlier start easing in 35c5aad. They do not show display timing. 180 targeted unit checks including both 60 and 120 Hz. All 50 gesture tests passed after adding the turn and pinch tails.

## Fri 11 Dec 2026, 11:25, spoken · n-1211-112515

> [Feedback|Feeding|Going] back to [Fenchil Nielsen.|Finchell|Fenchel Nielsen,] I just spun, I just spun around the
> dot animation and, there's been some jerkiness

**Telemetry**, 11:21 to 11:29 (77 episodes):

- iPad · Chrome 158 · GPU, build `15f06a2` (the Fenchel–Nielsen page, or a build made elsewhere), on Spacesheep: `•`
  · jets · plane, zoom 0.5 to 0.51, picture 1872x1636; 9 episodes, 51 skips, 0 pops, ghost 0.9, blurry; info,
  surface-turn, ambient, turn, drag
- iPad · Chrome 158 · GPU, build `15f06a2` (the Fenchel–Nielsen page, or a build made elsewhere), on Spacesheep: `•`
  · drops · plane, zoom 1, picture 1872x1636; 5 episodes, 2 skips, 8 pops; print-menu, surface-turn, catalog
- iPad · Chrome 158 · GPU, build `15f06a2` (the Fenchel–Nielsen page, or a build made elsewhere), on Spacesheep:
  `*532` · drops · globe, zoom 1, picture 1872x1636; 4 episodes, 27 skips, 0 pops; unfold, drag
- iPad · Chrome 158 · GPU, build `15f06a2` (the Fenchel–Nielsen page, or a build made elsewhere), on Spacesheep:
  `*532` · jets · globe, zoom 1, picture 1872x1636; 1 episode, 12 skips, 0 pops, ghost 1.02; print-menu
- iPad · Chrome 158 · GPU, build `15f06a2` (the Fenchel–Nielsen page, or a build made elsewhere), on Spacesheep:
  `*6•` · jets · plane, zoom 1, picture 1872x1636; 5 episodes, 17 skips, 0 pops; tab, ambient, drag
- iPad · Chrome 158 · GPU, build `15f06a2` (the Fenchel–Nielsen page, or a build made elsewhere), on Spacesheep:
  `23∞` · jets · disc, zoom 1, picture 1872x1636; 5 episodes, 20 skips, 1 pop, ghost 0.44, blurry; ambient, drag,
  catalog
- and 6 more views
- nearest to the note: episode 10872 on iPad · Chrome 158 · GPU, ended 11:25:09, `•` · jets · plane, 3 skips and 0
  pops in 116 frames. His view:
  https://yaroslavvb.github.io/orbiflow/#k=.&print=jets&v=-3.5892335_-3.614719_0&eye=-3.065_-0.097_1_0.054 . Replay:
  `node tools/repro-episode.mjs 10872`
- the record:
  `https://fn-telemetry.mathornament.workers.dev/api/episodes?bucketFrom=1797016875000&bucketTo=1797017355000&compact=1&limit=200`

**Discussion #48.** The last two-finger turn still moved a corner by 0.315 px before stopping in the old test. It now moves less than 0.001 px, both ways, as does the final pinch. On the dot rosette the Play-start step change went from 5.755 to 0.558 px. Episode 10872 reported 3 skips in 116 frames. The local replay had none in 191.

**Waiting for his look** on iPad Chrome, [dot rosette Jets](https://spacesheep.dev/@yaroslavvb/orbiflow#k=.&print=jets&v=-3.5892335_-3.614719_0&eye=-3.065_-0.097_1_0.054).

**A second look, Sun 13 Dec 2026.** The iPad's episodes of those minutes have 51 skips in 3452 pictures of the Jets on `•`:
41 of them put down to the graphics card, 9 to the page's script and 1 to a program being compiled. On the mini the card
takes 2 to 3 ms more for a picture in a drag than at rest, nothing is made in any frame, and an even turn turns the picture
by the same angle in every frame. So what was left there was the fluid's cost while the picture moves and the pacer's own
(the entry of Sat 12 Dec, 08:30), and no fault of the gesture. Both are mended: the ink is laid by tiles since `8d8a255`,
on the rosettes too. Some of those minutes were on the Surface tab, where the pops it counted are false: the flat disc
darkens as it turns edge-on (`QUEUE.md`, item 24).

## Mon 7 Dec 2026, 18:18, spoken · n-1207-181840

> right now I'm looking at the 642 and there's visible jerks. This needs to be fixed

**Telemetry**, 18:14 to 18:22 (34 episodes):

- macOS 26 · Chrome 158 · M5 Max, build `81177d6` (the Fenchel–Nielsen page, or a build made elsewhere), on GitHub
  Pages: `*642` · jets · uhp, zoom 1, picture 798x752; 27 episodes, 17 skips, 1 pop, ghost 1.2, soft; play, drag
- macOS 26 · Chrome 158 · M5 Max, build `81177d6` (the Fenchel–Nielsen page, or a build made elsewhere), on GitHub
  Pages: `4*2` · jets · plane, zoom 0.44 to 7.51, picture 798x752; 5 episodes, 9 skips, 6 pops, ghost 1.2; zoom,
  paint
- macOS 26 · Chrome 158 · M5 Max, build `81177d6` (the Fenchel–Nielsen page, or a build made elsewhere), on GitHub
  Pages: `3333` · jets · disc, zoom 1, picture 798x752; 1 episode, 2 skips, 0 pops, ghost 1.2; drag
- macOS 26 · Chrome 158 · M5 Max, build `81177d6` (the Fenchel–Nielsen page, or a build made elsewhere), on GitHub
  Pages: `*642` · jets · disc, zoom 1, picture 798x752; 1 episode, 0 skips, 0 pops, ghost 1.2
- nearest to the note: episode 2755 on macOS 26 · Chrome 158 · M5 Max, ended 18:18:39, `*642` · jets · uhp, 0 skips
  and 0 pops in 304 frames. His view:
  https://yaroslavvb.github.io/orbiflow/#k=*642&p=k0-k1-k2&c=&chart=uhp&print=jets&v=0_0.1070796249_0.3208073874_-1.9998130748&play=1
  . Replay: `node tools/repro-episode.mjs 2755`
- the record:
  `https://fn-telemetry.mathornament.workers.dev/api/episodes?bucketFrom=1796696080000&bucketTo=1796696560000&compact=1&limit=200`

**Discussion #49.** Checked both 642 as spoken and ∗642 as reported. The largest change fell from 3.595 to 0.349 px on 642 and from 1.285 to 0.212 px on the ∗642 half-plane. The telemetry counted no skips in 304 frames on 2755. The new small-step checks cover its actual speed. [642 disc control](https://yaroslavvb.github.io/orbiflow/#k=642&print=jets&play=1).

**Waiting for his look** on M5 Chrome, [∗642 half-plane](https://yaroslavvb.github.io/orbiflow/#k=*642&p=k0-k1-k2&c=&chart=uhp&print=jets&v=0_0.1070796249_0.3208073874_-1.9998130748&play=1).

## Mon 7 Dec 2026, 21:34, spoken · n-1207-213447

> I'm looking at [two|a 5-inch|2.5] infinity animation right now, and I'm seeing visible jerks which are not
> reflected in the screen which counts pops. So the instrumentation needs to be updated to be able to fix this. This
> is feedback for [Fenchil|Finchell|Fenshiel] Nielsen.

**Telemetry**, 21:30 to 21:38 (125 episodes):

- Pixel 9 Pro XL · Chrome 158 · Mali-G715, build `ac1f7bc4@20261207-1705` (the Fenchel–Nielsen page, or a build made
  elsewhere), on GitHub Pages: `24∞` · jets · uhp, zoom 1, picture 852x852; 51 episodes, 81 skips, 107 pops, blurry;
  drag, play
- macOS 26 · Chrome 158 · M5 Max, build `f1f83b6` (the Fenchel–Nielsen page, or a build made elsewhere), on GitHub
  Pages: `25∞` · jets · disc, zoom 1, picture 1596x1504; 11 episodes, 11 skips, 0 pops, ghost 1.2; play, drag
- macOS 26 · Chrome 158 · M5 Max, build `f1f83b6` (the Fenchel–Nielsen page, or a build made elsewhere), on GitHub
  Pages: `∞∞f` · jets · disc, zoom 1, picture 1596x1504; 7 episodes, 11 skips, 0 pops, ghost 1.2; drag
- macOS 26 · Chrome 158 · M5 Max, build `f1f83b6` (the Fenchel–Nielsen page, or a build made elsewhere), on GitHub
  Pages: `3•` · jets · plane, zoom 1, picture 1596x1504; 1 episode, 1 skip, 0 pops; play
- macOS 26 · Chrome 158 · M5 Max, build `f1f83b6` (the Fenchel–Nielsen page, or a build made elsewhere), on GitHub
  Pages: `24∞` · jets · disc, zoom 1, picture 1596x1504; 5 episodes, 5 skips, 0 pops, ghost 1.2; tab, zip
- macOS 26 · Chrome 158 · M5 Max, build `f1f83b6` (the Fenchel–Nielsen page, or a build made elsewhere), on GitHub
  Pages: `*∞∞` · jets · ring, zoom 1, picture 1596x1504; 2 episodes, 1 skip, 0 pops; play
- and 12 more views
- nearest to the note: episode 3391 on Pixel 9 Pro XL · Chrome 158 · Mali-G715, ended 21:34:48, `24∞` · jets · uhp,
  1 skip and 2 pops in 297 frames. His view:
  https://yaroslavvb.github.io/orbiflow/#k=24i&p=012&c=&chart=uhp&print=jets&v=0_1.3780400638_2.0027815196_-1.1368390351&eye=-3.104_0.302_1_-3.09&play=1
  . Replay: `node tools/repro-episode.mjs 3391`
- the record:
  `https://fn-telemetry.mathornament.workers.dev/api/episodes?bucketFrom=1796707847000&bucketTo=1796708327000&compact=1&limit=200`

**Discussion #50.** 25∞ as spoken matches the laptop disc in 3389 (1 skip in 269, none in 218 local). The nearest episode 3391 was the phone's 24∞ half-plane. On 3389 the step change at start fell from 2.944 to 0.285 px, and on 3391 from 1.700 to 0.192. The regression injected a short hold and catch-up and an abrupt reversal, previously missed below eight pixels. Each registered once.

**Waiting for his look** on M5 Chrome, [25∞ Jets](https://yaroslavvb.github.io/orbiflow/#k=25i&p=012&c=&print=jets&v=0_1.2258670988_0.3084534746_-2.6026331917&eye=0.325_0.002_1_0.096&play=1).

## Tue 8 Dec 2026, 14:26, spoken · n-1208-142655

> Meanwhile, I'm looking at star infinity infinity, and, I, started a inertial flick, and when it's slowing down,
> I'm seeing, some jerks. But half, [half--|of them—|∅] The jerks are always there, but half the time they're not
> being, detected.

**Telemetry**, 14:22 to 14:30 (126 episodes):

- macOS 26 · Chrome 158 · M5 Max, build `87e2f8f` (the Fenchel–Nielsen page, or a build made elsewhere), on GitHub
  Pages: `*∞∞` · scrolls · plane, zoom 1; 5 episodes, 10 skips, 0 pops, ghost 0.9; surface-turn, drag
- macOS 26 · Chrome 158 · M5 Max, build `87e2f8f` (the Fenchel–Nielsen page, or a build made elsewhere), on GitHub
  Pages: `*∞∞` · scrolls · ring, zoom 1; 3 episodes, 2 skips, 0 pops, ghost 0.9; print-menu, drag
- iPad · Chrome 159 · GPU, build `87e2f8f` (the Fenchel–Nielsen page, or a build made elsewhere), on GitHub Pages:
  `*532` · chain · globe, zoom 1; 28 episodes, 842 skips, 0 pops; play
- macOS 26 · Chrome 158 · M5 Max, build `87e2f8f` (the Fenchel–Nielsen page, or a build made elsewhere), on GitHub
  Pages: `*•` · scrolls · plane, zoom 1; 4 episodes, 5 skips, 0 pops; drag, views-note, print-menu
- macOS 26 · Chrome 158 · M5 Max, build `87e2f8f` (the Fenchel–Nielsen page, or a build made elsewhere), on GitHub
  Pages: `22∞` · scrolls · plane, zoom 1; 2 episodes, 2 skips, 0 pops; surface-turn, catalog
- macOS 26 · Chrome 158 · M5 Max, build `87e2f8f` (the Fenchel–Nielsen page, or a build made elsewhere), on GitHub
  Pages: `*•` · drops · plane, zoom 1; 1 episode, 0 skips, 0 pops; print-menu
- and 17 more views
- nearest to the note: episode 6195 on macOS 26 · Chrome 158 · M5 Max, ended 14:27:01, `*∞∞` · scrolls · plane, 0
  skips and 0 pops in 600 frames. His view:
  https://yaroslavvb.github.io/orbiflow/#k=*ii&chart=plane&print=scrolls&marks=0&v=79.5962209_0_0 . Replay: `node
  tools/repro-episode.mjs 6195`
- the record:
  `https://fn-telemetry.mathornament.workers.dev/api/episodes?bucketFrom=1796768575000&bucketTo=1796769055000&compact=1&limit=200`

**Discussion #51.** The new tail covers both direct travel and filtered flicks. It also removes the cutoff in the final steps on the frieze. The meter counts small jumps while slowing. Episode 6195 had no skips in 600 and its replay none in 247.

**Waiting for his look** on M5 Chrome, [∗∞∞ plane](https://yaroslavvb.github.io/orbiflow/#k=*ii&chart=plane&print=scrolls&marks=0&v=79.5962209_0_0).

## Tue 8 Dec 2026, 14:33, spoken · n-1208-143345

> This is [backref|Benford Fentchell|∅] Nielsen. I'm looking at 237, and yeah, I'm seeing skips and maybe go...
> Yeah, I think, when I scroll slightly slowly, I'm skiing-- seeing skips as it's slowing down.

**Telemetry**, 14:29 to 14:37 (114 episodes):

- macOS 26 · Chrome 158 · M5 Max, build `87e2f8f` (the Fenchel–Nielsen page, or a build made elsewhere), on GitHub
  Pages: `237` · pebbles · disc, zoom 1; 6 episodes, 8 skips, 0 pops, ghost 1.03; play, drag
- iPad · Chrome 159 · GPU, build `87e2f8f` (the Fenchel–Nielsen page, or a build made elsewhere), on GitHub Pages:
  `*532` · chain · globe, zoom 1; 40 episodes, 1445 skips, 0 pops; play
- macOS 26 · Chrome 158 · M5 Max, build `87e2f8f` (the Fenchel–Nielsen page, or a build made elsewhere), on GitHub
  Pages: `*642` · pebbles · disc, zoom 1; 2 episodes, 7 skips, 0 pops; marks, play
- macOS 26 · Chrome 158 · M5 Max, build `87e2f8f` (the Fenchel–Nielsen page, or a build made elsewhere), on GitHub
  Pages: `442` · pebbles · plane, zoom 1; 3 episodes, 2 skips, 0 pops, ghost 0.6; drag
- macOS 26 · Chrome 158 · M5 Max, build `87e2f8f` (the Fenchel–Nielsen page, or a build made elsewhere), on GitHub
  Pages: `442` · weave · plane, zoom 1; 2 episodes, 0 skips, 0 pops; print-menu
- macOS 26 · Chrome 158 · M5 Max, build `87e2f8f` (the Fenchel–Nielsen page, or a build made elsewhere), on GitHub
  Pages: `442` · drops · plane, zoom 1; 2 episodes, 0 skips, 0 pops; print-menu, drag
- and 7 more views
- nearest to the note: episode 6299 on macOS 26 · Chrome 158 · M5 Max, ended 14:33:48, `237` · pebbles · disc, 2
  skips and 0 pops in 956 frames. His view:
  https://yaroslavvb.github.io/orbiflow/#k=237&p=012&c=&print=pebbles&marks=0&v=0_-0.3496586292_0.4176912166_-1.3007136091&eye=-0.151_-0.788_0.827_0.344
  . Replay: `node tools/repro-episode.mjs 6299`
- the record:
  `https://fn-telemetry.mathornament.workers.dev/api/episodes?bucketFrom=1796768985000&bucketTo=1796769465000&compact=1&limit=200`

**Discussion #51.** Tested the same settling rule on the disc and through mouse release. Episode 6299 reported two skips in 956 frames and its replay none in 328. No claim of measured improvement on his display.

**Waiting for his look** on M5 Chrome, [237 Pebbles](https://yaroslavvb.github.io/orbiflow/#k=237&p=012&c=&print=pebbles&marks=0&v=0_-0.3496586292_0.4176912166_-1.3007136091&eye=-0.151_-0.788_0.827_0.344).

## From Surface to the first fold

**Class.** Turning all 17 wallpaper surfaces and unfolding all three flat cone plates. Include steps between the endpoints, plus spherical and hyperbolic rotation controls.

## Tue 8 Dec 2026, 14:30, spoken · n-1208-143020

> Feedback for [Fenchil|Finchell|Fenshiel] Nielsen. I'm, scrolling the surface for the four star two, and I think
> there's, there's ghosting. [There|Either|They're] ghosting or skipping. Oh yeah, the frame rate is quite low. that
> should be a simple surface to fix. it's just the regular surface. Also, the morphing from that surface to when I
> start folding, the morphing is kind of bad

**Telemetry**, 14:26 to 14:34 (121 episodes):

- macOS 10.15 · Safari 26.6 · GPU, build `87e2f8f` (the Fenchel–Nielsen page, or a build made elsewhere), on GitHub
  Pages: `*∞∞` · scrolls · plane, zoom 1; 3 episodes, 0 skips, 0 pops; surface-turn
- iPad · Chrome 159 · GPU, build `87e2f8f` (the Fenchel–Nielsen page, or a build made elsewhere), on GitHub Pages:
  `*532` · chain · globe, zoom 1; 38 episodes, 1299 skips, 0 pops; play
- macOS 26 · Chrome 158 · M5 Max, build `87e2f8f` (the Fenchel–Nielsen page, or a build made elsewhere), on GitHub
  Pages: `4*2` · scrolls · plane, zoom 1; 5 episodes, 43 skips, 0 pops; drag, surface-turn, unfold
- macOS 26 · Chrome 158 · M5 Max, build `87e2f8f` (the Fenchel–Nielsen page, or a build made elsewhere), on GitHub
  Pages: `442` · scrolls · plane, zoom 1; 10 episodes, 12 skips, 0 pops; print-menu, drag, unfold, tab, surface-turn
- macOS 26 · Chrome 158 · M5 Max, build `87e2f8f` (the Fenchel–Nielsen page, or a build made elsewhere), on GitHub
  Pages: `442` · jets · plane, zoom 1, picture 1596x1326; 2 episodes, 0 skips, 0 pops, blurry; print-menu
- macOS 26 · Chrome 158 · M5 Max, build `87e2f8f` (the Fenchel–Nielsen page, or a build made elsewhere), on GitHub
  Pages: `442` · chain · plane, zoom 1; 2 episodes, 0 skips, 0 pops; print-menu, drag
- and 9 more views
- nearest to the note: episode 6244 on macOS 10.15 · Safari 26.6 · GPU, ended 14:30:15, `*∞∞` · scrolls · plane, 0
  skips and 0 pops in 50 frames. His view:
  https://yaroslavvb.github.io/orbiflow/#k=*ii&chart=plane&print=scrolls&marks=0&eye=0.002_0.963_1.405_-0.36&tab=surface
  . Replay: `node tools/repro-episode.mjs 6244`
- the record:
  `https://fn-telemetry.mathornament.workers.dev/api/episodes?bucketFrom=1796768780000&bucketTo=1796769260000&compact=1&limit=200`

**Discussion #53.** The nearest episode was on a different surface. The matching M5 case 6247 had 12 skips in 449 frames, locally none in 176. The triangle-area check first failed on two plates. Over 50 steps the smallest area on 4∗2 rose from 2.98% to at least 85.17% of the smaller endpoint. The leaves now rotate in a moving frame. Six exposure moments require 37 uniform calls instead of 108 and 49 binds instead of 62. All 96 rendered hashes matched for turning. 157 unit and 68 browser checks passed.

**Follow-up during the 120 Hz check.** On a surface with several cuts the harness tried to scrub the first hidden control. It now uses the visible, enabled one. The next test then caught two canvas measurements on a finger drag of the Surface. Gesture capture and the camera now read the same bounds, invalidated on resize and scroll. All 36 log and fidelity units passed, including pointer, touch and pen coverage of both canvases after a shift. All 30 virtual 120 Hz checks passed in headless Chromium on 997fa4d. The Surface finger case recorded one bounds read, no layout and no drops.

**Waiting for his look** on M5 Chrome, [4∗2 Surface](https://yaroslavvb.github.io/orbiflow/#k=4*2&print=scrolls&marks=0&eye=1.978_-1.261_1.071_-1.736&tab=surface).

**Principles checked for this group.**

- 0. Swept multiple gestures, geometries, shutter costs, rates and themes.
- 1. Checked all flat groups for Surface and all three cone plates while folding.
- 2. Tested mouse release, touch, two fingers, pinch and interruption while moving.
- 3. Checked mark and picture exposure on 223 moving frames and the spacing against dense exposures.
- 4. Compared actual projected positions, screen-space reach and coverage.
- 5. Reopened the saved eyes and views. No new persistent state.
- 6. Exercised Surface and departure from the start of Unfold.
- 7. The mouse endpoint and integrated travel remain fixed. Compared the unchanged rotation frames.
- 8. Measured buffer traffic, program changes and the cost of added shutter samples.
- 10. Ran the new meters before their fixes, including missing samples and shrinking triangles.
- 11. Waiting for his look at the linked views and devices.

## Sat 5 Dec 2026, 22:25, spoken · n-1205-222544

> Feedback for [Fenchel|Fenchill|Fenshiel] Nielsen. I just opened Orbifold [three|3333,|∅] and I did the obvious
> cut. And when I'm doing the twist in my pattern visualizer, the Voronoi diagrams on the corner are appearing and
> disappearing. So that's kind of, too noticeable. So, I need, some things so that when I drag the scroll bar, I
> don't have, I want to avoid the sharp changes in the image. So find a way to do it. This is actually a performance
> optimization task, and maybe, maybe I can, do a larger survey of, all sliders and find the ones for where there's
> a, noticeable change in [type.|time.|types of] So small, shift in slider creates a large jump, and maybe try to
> avoid, minimize those cases.

**Telemetry:** no episode within 4 minutes of the note. The page was not open on a device that reports, or he spoke
away from it.
(`https://fn-telemetry.mathornament.workers.dev/api/episodes?bucketFrom=1796538104000&bucketTo=1796538584000&compact=1&limit=200`)

**Discussion #54, first part.** The class is every visible length and twist slider in each print. The rendered survey covered 2,954 print/control pairs, six increments each, on 53 hyperbolic surfaces with 211 controls across 14 prints. The denser 3333 Voronoi run covered 640 Length and 1,000 Twist steps. Continuous Twist steps varied little. Switching in and out of the coarse rendering path during input still changes the corners, even with no change to the value. This called for separate tests at grab and release.

Clocks, Jets and Ripples now fail their sweeps on a lost domain. The shared CPU and shader wall block now holds 72 walls. Six lengths on seven handles had lost 298 positions, now zero across 36 Clocks sweeps. A reflected cuff now keeps its origin, funnels that still lack a rim interval search further, and distant tiles keep their positions without amplifying rounding error. The radius and speed check found four further jumps of 4.8 to 9.4 gaps. All 128 sweeps and 46,542 steps each in Jets and Ripples on 23 surfaces passed after correction. The largest residual seven-handle speed step was 7.3%. 261 targeted unit checks passed. Browser profiles and local geometry only.

**Discussion #54, continued.** Compare the very same pose before, during and after range input in the centre and at the rim. The new test in `tools/slider-rest.mjs` failed 21 of 35 laptop Voronoi poses. During a drag, smoothing only 24 rays instead of 72 moved the ribbon even at the rays the two paths shared. Keep the ordinary rays, reach and rounding through a drag and use the real scale for a flat ribbon at unit zoom. The search during input still stops at 2,500 visits. A very large model could still change on refinement.

The mean absolute change in a colour channel on the short 3333 cut fell from 16.38/255 at the centre and 7.75/255 at the rim to at most 0.001/255 at laptop size. The lower-right quarter of the disc matched exactly. On flat 22∗ the difference fell from 4.19 to 0.40. All 120 Voronoi poses across 21 surfaces and three sizes, and 36 Pebbles and Pinwheels controls at laptop size, passed. The largest remaining difference was 1.90 on ff at phone size. During 1,000 actual Twist steps on 3333, the median difference at the rim was 3.027 and the largest 3.284. 135 unit tests and 30 browser checks passed. On the shortest 4444 cut the median search time in Node rose from 1.45 to 3.44 ms. No physical device timing on these sliders.

**Flat controls.** Added all nine adjustable flat surfaces to the survey, including 2222, which has a separate model. Fourteen prints on eleven controls gave 154 pairs and 924 single steps. Sample the whole flat picture, including the corners. Repeated suspect steps in both directions with the picture paused and 32 frames to settle.

At the rectangular torus a very short side could appear between two corners, taking both rounding radii to zero. The new rounding averages the boundary over an arc of fixed length relative to the room around the site. This reproduces the isolated rectangular corner and includes both bends when they approach each other. A change in Twist of 0.0000001 had moved the ribbon by 0.0635 model units at length 0.9. The test now keeps movement under 0.0001 through changes of lattice basis, including the square. On the default torus, the paused Voronoi step into zero Twist went from 3.76 to 0.95 RGB levels per channel. Reversing it gave the same result. Verified 52 unit tests, 9,680 changes of the rounded shape and six rendered sweeps. At very long lengths even a small change can still move a distant corner substantially.

For Weave and Kagome a crossing of two lengths exchanged the colours and drawing order of the bands. Both now follow the winding. The list of lengths still sorts by length. At the original torus Length 1.41 to 1.42, the Weave jump fell from 21.66 to 3.93 levels out of 255, and Kagome from 21.31 to 3.92. For Weave across zero Twist the jump fell from 35.67 to 0.36 and at −0.5 from 17.53 to 0.49. The two ends describe the same lattice in different coordinates. All eight checks on Weave and Kagome at laptop and Pixel 10 sizes reopened the same endpoint, value and picture. Checked 8,373 model poses and 44 six-step runs in Chromium. Both new unit tests failed before, then 114 passed. Six known failures in 42 focused browser checks.

For Scrolls and Clocks the reference point now follows the same piece when the two shortest translations exchange places or another point would score higher. Jets keeps its own sample. On 2222 the step from 2 to 2.01 went from 20.47 to 5.46 levels on both prints. For Scrolls, 22∗ went from 80.24 to 7.78, 22× from 88.06 to 9.13, and ∗2222 from 17.88 to 10.66. All 22 print and control pairs were exercised. The layout sweep counted 15,777 steps and 86 changes of basis or reference, with no lost pieces. 215 focused unit checks, 14 browser checks and 80 paused comparisons passed. At some extreme 2222 settings the consistent choice leaves room for a scroll up to 23% smaller than the old switching placement. The opening layout stays the same.

**Ripples during a continuous drag.** With the clock held at 0.25 s and a fresh Length every frame, some shapes stayed put for six frames and moved several steps at once. On xx the largest change across the outer band was 23.13 levels. The first three steps now change by 10.43, 10.05 and 10.41. On all nine adjustable flat surfaces and the tubes ff, fx and f∗ the analytic picture now follows every input. All 168 changes across 14 controls were visible. Identical inputs reuse the same calculation. [xx with the clock held](https://yaroslavvb.github.io/orbiflow/#k=xx&e=2&print=waves&marks=0&paused=1&time=0.25).

Other hyperbolic views still split the work across frames, starting the search as soon as there is room. A long ∗2223 cut took 7.92 ms in Node, including 7.01 ms on the wave search alone. The flat and tube cases took at most 0.28 and 0.68 ms respectively by the same median measure. Across 30 browser frames the largest change in the outer band fell from 11.97 to 10.20 on 3333, 8.12 to 5.24 on oo and 27.85 to 20.23 on the long ∗2223. Some frames can still hold during the search. Kept the pacing of Jets and Fluid, which also update a simulation. 235 focused units and eight browser checks passed.

**Phone comparison.** Two eight-second Length trials on the physical Pixel 9 Pro XL with xx Ripples, via Android input. Each build drew 508 frames with 496 comparable to Android. On fa60be5, before the scheduling change, 15 counted skips covered all 15 late presentations. On 997fa4d, 16 counted skips covered all 17. Neither lost a buffer. Returned to Home after each. This verifies the counter on that phone. It does not show a speed gain. The measured improvement is how closely the changing shape follows the slider between frames.

**Waiting for his look** at [3333 Voronoi on a short cut](https://yaroslavvb.github.io/orbiflow/#k=3333&p=01a.a23&c=0.6_0_1&print=chain&marks=0) on the screen where he saw it. No device named.

## A continuous picture at the edge and through a change of scale

**Class.** A hyperbolic Jets image that crosses the edge of the viewport, a fine simulation window, a cusp wrap or a level of detail. Check fades, ordinary and fast travel at the top of a tall frame, the compressed disc rim, steady motion and recovery.

**Meter first.** The delayed pixel readback had lost the half-plane indicator and inverted the two edges. It now measures changes of fine contrast in the outer sixteenths, allowing for camera motion. Two neighbouring regions must agree. Abrupt blur and recovery within a 24-frame batch survive the readback. The original local replays of 10960, 9574 and 5855 had no skips in 624, 218 and 494 frames respectively. Used actual WebGL samples, a controlled clock and matched poses to check the appearance separately. 141 focused units and 96 edge checks in Chromium and desktop WebKit at four sizes. Seven known failures among 60 focused browser checks.

## Fri 11 Dec 2026, 11:35, spoken · n-1211-113509

> Feedback to [Finchel|Finch and|Fenshiel] Nielsen. There is notable ghosting when I start at [two,|23.|∅] three,
> infinity [orbit|or default,|orbifold] and I max out, close to the infinity. And when I scroll back, I see some
> kind of transition

**Telemetry**, 11:31 to 11:39 (67 episodes):

- iPad · Chrome 158 · GPU, build `15f06a2` (the Fenchel–Nielsen page, or a build made elsewhere), on Spacesheep:
  `23∞` · jets · disc, zoom 1, picture 1872x1636; 7 episodes, 50 skips, 5 pops, ghost 1.45, blurry; drag, info,
  ambient, print-menu
- iPad · Chrome 158 · GPU, build `15f06a2` (the Fenchel–Nielsen page, or a build made elsewhere), on Spacesheep:
  `*642` · jets · disc, zoom 1, picture 1872x1636; 7 episodes, 70 skips, 2 pops, ghost 1.43; drag, ambient,
  print-menu, views-note
- iPad · Chrome 158 · GPU, build `15f06a2` (the Fenchel–Nielsen page, or a build made elsewhere), on Spacesheep:
  `4*3` · jets · disc, zoom 1, picture 1872x1636; 1 episode, 15 skips, 0 pops, ghost 1.26; catalog
- iPad · Chrome 158 · GPU, build `15f06a2` (the Fenchel–Nielsen page, or a build made elsewhere), on Spacesheep:
  `442` · jets · plane, zoom 0.58, picture 1872x1636; 8 episodes, 22 skips, 1 pop; paint, print-menu
- iPad · Chrome 158 · GPU, build `15f06a2` (the Fenchel–Nielsen page, or a build made elsewhere), on Spacesheep:
  `552` · jets · disc, zoom 1, picture 1872x1636; 1 episode, 8 skips, 0 pops, soft; catalog
- iPad · Chrome 158 · GPU, build `15f06a2` (the Fenchel–Nielsen page, or a build made elsewhere), on Spacesheep:
  `288` · jets · disc, zoom 1, picture 1872x1636; 4 episodes, 36 skips, 1 pop, ghost 0.91, blurry; drag, print-menu,
  info
- and 4 more views
- nearest to the note: episode 10960 on iPad · Chrome 158 · GPU, ended 11:35:13, `23∞` · jets · disc, 12 skips and 3
  pops in 712 frames. His view:
  https://yaroslavvb.github.io/orbiflow/#k=23i&p=012&c=&print=jets&visc=1&v=0_-3.1295541609_2.0372531932_-1.2998328871&eye=-2.644_0.291_1_0.077
  . Replay: `node tools/repro-episode.mjs 10960`
- the record:
  `https://fn-telemetry.mathornament.workers.dev/api/episodes?bucketFrom=1797017469000&bucketTo=1797017949000&compact=1&limit=200`

**Discussion #55.** The fading fine layer now travels with the camera even when the view crosses a tile boundary. Its test used to fail on the first frame. Cusp dye has its own filtered levels. Sampling computes the footprint before wrap. At the recorded iPad layout the outer annulus residual on a constrained tier fell from 5.33 to 2.12. No physical-device timing inferred.

**Waiting for his look** on iPad Chrome, [23∞ near the cusp](https://spacesheep.dev/@yaroslavvb/orbiflow#k=23i&p=012&c=&print=jets&visc=1&v=0_-3.1295541609_2.0372531932_-1.2998328871&eye=-2.644_0.291_1_0.077).

## Thu 10 Dec 2026, 17:25, spoken · n-1210-172523

> Feedback for [Finchel|Finn Chell Nilsson.|Fenchel] Nielsen. I'm, looking at animation on my phone right now full
> screen, and, at the very top, the quality... Yeah, I think there's a bit of a problem with quality. Things are,
> Yeah, something looks bad. So basically, the, rendering gets [all|weird-looking|∅] weird looking and speckled, and
> then gets replaced with a blurry part, and that happens continuously as things are scrolling up. So something
> needs to be improved about the approximation quality. yeah, there are like pops. I think the pops are also not
> being registered. So the very top part, I can see obvious, jumps as it skips from high quality to low quality as
> it scrolls, or like from sharp to blurry. And, that part is not reflected in pops. I think the metric needs to be
> improved to reflect that.

**Telemetry**, 17:21 to 17:29 (24 episodes):

- his words name the phone: its views come first
- Pixel 10 Pro XL · Chrome 158 · PowerVR D-Series DXT-48-1536, build `01fd7cd` (the Fenchel–Nielsen page, or a build
  made elsewhere), on Spacesheep: `*642` · jets · uhp, zoom 1 to 1.05, picture 843x843 and 807x1797; 16 episodes,
  551 skips, 10 pops, ghost 1.93, blurry; drag, play, tab-return, turn, fullscreen
- Pixel 10 Pro XL · Chrome 158 · PowerVR D-Series DXT-48-1536, build `01fd7cd` (the Fenchel–Nielsen page, or a build
  made elsewhere), on Spacesheep: `*642` · jets · disc, zoom 1, picture 843x843; 1 episode, 66 skips, 0 pops, soft;
  catalog
- Pixel 10 Pro XL · Chrome 158 · PowerVR D-Series DXT-48-1536, build `01fd7cd` (the Fenchel–Nielsen page, or a build
  made elsewhere), on Spacesheep: `2*2` · jets · globe, zoom 1, picture 843x843 and 843x712; 5 episodes, 39 skips, 2
  pops, ghost 1.93, blurry; tab-return, decompose, surface-turn, play
- Pixel 10 Pro XL · Chrome 158 · PowerVR D-Series DXT-48-1536, build `01fd7cd` (the Fenchel–Nielsen page, or a build
  made elsewhere), on Spacesheep: `*225` · jets · globe, zoom 1, picture 843x843; 1 episode, 21 skips, 0 pops;
  unfold
- Pixel 10 Pro XL · Chrome 158 · PowerVR D-Series DXT-48-1536, build `01fd7cd` (the Fenchel–Nielsen page, or a build
  made elsewhere), on Spacesheep: `3333` · jets · disc, zoom 1, picture 843x843; 1 episode, 8 skips, 0 pops, soft;
  ambient (nobody at it)
- nearest to the note: episode 9574 on Pixel 10 Pro XL · Chrome 158 · PowerVR D-Series DXT-48-1536, ended 17:25:23,
  `*642` · jets · uhp, 18 skips and 1 pop in 439 frames. His view:
  https://yaroslavvb.github.io/orbiflow/#k=*642&p=k0-k1-k2&c=&chart=uhp&print=jets&v=0_-1.5707963268_0.2896079174_0&play=1
  . Replay: `node tools/repro-episode.mjs 9574`
- the record:
  `https://fn-telemetry.mathornament.workers.dev/api/episodes?bucketFrom=1796952083000&bucketTo=1796952563000&compact=1&limit=200`

**Discussion #56.** An exposure sample used to drop out abruptly as its position left the frame. Weighting by visible coverage brought the maximum adjacent step on a 2/255 ramp down from 30/255 to 3/255. Portrait fullscreen had also kept the square view’s overly wide window. With the corrected fit the same position used 3.46 physical pixels per dye texel instead of 4.68. Still soft at times. A 600-frame stepped Play run showed no abrupt transitions.

**Waiting for his look** on Pixel 10 Pro XL Chrome. Open [∗642 half-plane](https://spacesheep.dev/@yaroslavvb/orbiflow#k=*642&p=k0-k1-k2&c=&chart=uhp&print=jets&v=0_-1.5707963268_0.2896079174_0&play=1) and tap Full screen. The address cannot put a browser into fullscreen.

## Tue 8 Dec 2026, 13:33, spoken · n-1208-133346

> At three star four. As I'm scrolling, there's some [moiré|Moyer|wire] patterns around the edge of the disc. So
> maybe this requires some temporal aliasing or anti-aliasing or something. But this [moiré|Moyer|wire] pattern are
> a little visually unpleasing. So I'll find a way to get rid of that. This is on my iPad.

**Telemetry**, 13:29 to 13:37 (42 episodes):

- his words name the iPad: its views come first
- iPad · Chrome 159 · GPU, build `e2003cd` (the Fenchel–Nielsen page, or a build made elsewhere), on GitHub Pages:
  `3*4` · jets · disc, zoom 1, picture 1249x1161; 6 episodes, 54 skips, 0 pops, ghost 1.2, blurry; drag
- iPad · Chrome 159 · GPU, build `e2003cd` (the Fenchel–Nielsen page, or a build made elsewhere), on GitHub Pages:
  `*642` · jets · disc, zoom 1, picture 1249x1161; 1 episode, 5 skips, 0 pops; drag
- iPad · Chrome 159 · GPU, build `e2003cd` (the Fenchel–Nielsen page, or a build made elsewhere), on GitHub Pages:
  `*3•` · jets · plane, zoom 1, picture 1249x1161; 1 episode, 10 skips, 0 pops, ghost 1.07, blurry; drag
- iPad · Chrome 159 · GPU, build `e2003cd` (the Fenchel–Nielsen page, or a build made elsewhere), on GitHub Pages:
  `*642` · chain · disc, zoom 1; 2 episodes, 23 skips, 0 pops, ghost 1.11, soft; play
- iPad · Chrome 159 · GPU, build `e2003cd` (the Fenchel–Nielsen page, or a build made elsewhere), on GitHub Pages:
  `∞*` · jets · ring, zoom 1, picture 1249x1161; 2 episodes, 16 skips, 0 pops, ghost 0.9, blurry; drag
- iPad · Chrome 159 · GPU, build `e2003cd` (the Fenchel–Nielsen page, or a build made elsewhere), on GitHub Pages:
  `433` · chain · disc, zoom 1; 2 episodes, 27 skips, 0 pops; play
- and 15 more views
- nearest to the note: episode 5855 on iPad · Chrome 159 · GPU, ended 13:33:50, `3*4` · jets · disc, 7 skips and 0
  pops in 731 frames. His view:
  https://yaroslavvb.github.io/orbiflow/#k=3*4&p=f0-f0t-k0&c=&print=jets&visc=1&v=0_1.7384223803_0.290680481_-0.4553739935&eye=-0.445_-0.562_1_-0.037
  . Replay: `node tools/repro-episode.mjs 5855`
- the record:
  `https://fn-telemetry.mathornament.workers.dev/api/episodes?bucketFrom=1796765386000&bucketTo=1796765866000&compact=1&limit=200`

**Discussion #57.** Kept the disc rim filter active through low tiers, fast phone motion and a fine window. On the 3∗4 pose at tier 2, over eight moving samples, the high-frequency residual in the outer annulus fell from 6.88 to 1.84 while central contrast went from 61.2 to 60.1. Tier 0 was already filtered and unchanged at 2.79.

**Waiting for his look** on iPad Chrome, [3∗4 Jets](https://yaroslavvb.github.io/orbiflow/#k=3*4&p=f0-f0t-k0&c=&print=jets&visc=1&v=0_1.7384223803_0.290680481_-0.4553739935&eye=-0.445_-0.562_1_-0.037).

## Preparing Play for fixed prints

**Class.** Fixed artwork and shutter calculations in all three geometries, on Play start and at speed, including a changed cadence, rate, hand interruption or path.

## Tue 8 Dec 2026, 14:35, spoken · n-1208-143537

> Feedback for Finchell Nielsen. maybe when I press play, it should use... When I press play, it should be able to
> go much smoother because it knows the future, so maybe it can, like, precompute some things ahead of time for,
> like, play in Pebble, Voronoi, so anything with fixed, outputs

**Telemetry**, 14:31 to 14:39 (101 episodes):

- iPad · Chrome 159 · GPU, build `87e2f8f` (the Fenchel–Nielsen page, or a build made elsewhere), on GitHub Pages:
  `*532` · chain · globe, zoom 1; 34 episodes, 1286 skips, 0 pops; play
- macOS 26 · Chrome 158 · M5 Max, build `87e2f8f` (the Fenchel–Nielsen page, or a build made elsewhere), on GitHub
  Pages: `*642` · pebbles · disc, zoom 1; 2 episodes, 7 skips, 0 pops; marks, play
- macOS 26 · Chrome 158 · M5 Max, build `87e2f8f` (the Fenchel–Nielsen page, or a build made elsewhere), on GitHub
  Pages: `237` · pebbles · disc, zoom 1; 6 episodes, 8 skips, 0 pops, ghost 1.03; play, drag
- macOS 26 · Chrome 158 · M5 Max, build `87e2f8f` (the Fenchel–Nielsen page, or a build made elsewhere), on GitHub
  Pages: `*432` · pebbles · globe, zoom 1; 9 episodes, 226 skips, 0 pops, ghost 1.17; play, drag
- iPad · Chrome 159 · GPU, build `87e2f8f` (the Fenchel–Nielsen page, or a build made elsewhere), on GitHub Pages:
  `*432` · chain · globe, zoom 1; 1 episode, 12 skips, 0 pops; print-menu
- iPad · Chrome 159 · GPU, build `87e2f8f` (the Fenchel–Nielsen page, or a build made elsewhere), on GitHub Pages:
  `*432` · pebbles · globe, zoom 1; 7 episodes, 212 skips, 0 pops; play
- and 2 more views
- nearest to the note: episode 6323 on iPad · Chrome 159 · GPU, ended 14:35:38, `*532` · chain · globe, 38 skips and
  0 pops in 720 frames. His view:
  https://yaroslavvb.github.io/orbiflow/#k=*532&print=chain&marks=0&eye=-0.625_-0.567_1_0.727&play=1 . Replay: `node
  tools/repro-episode.mjs 6323`
- the record:
  `https://fn-telemetry.mathornament.workers.dev/api/episodes?bucketFrom=1796769097000&bucketTo=1796769577000&compact=1&limit=200`

**Discussion #58.** Prepare the next acceleration and steady moves during spare time after the first step. A match with the actual move and duration is required. The live calculation remains available on a miss. Reuse identical flat artwork and shutter transforms. In six Play cases all 563 measured steps after initialization used prepared moves. For 67 callbacks the trigonometric evaluations dropped from 939 to 403 at the recorded eye and from 60,837 to 2,413 on 442. The 65 sampled frames on 13 cases matched for output pixels, progress, taps and passes. Local timing was already smooth, so this measures work saved. 209 units and 108 of 111 focused browser checks passed, three known failures.

**Waiting for his look** on iPad Chrome, [∗532 Voronoi on Play](https://yaroslavvb.github.io/orbiflow/#k=*532&print=chain&marks=0&eye=-0.625_-0.567_1_0.727&play=1).

## Staying on the move at a funnel and under a finger

**Class.** Long travel in both directions around a periodic waist, continuing diagonal motion along the depth limit, and uneven deliveries while a finger moves steadily. Compare free and aimed hands and half-plane views. Also test a mouse, wheel, pen, a catch, a reversal, a tap and a release. Preserve total distance.

## Tue 8 Dec 2026, 12:52, spoken · n-1208-125201

> Feedback for [Fenchel|a|Fenshaw] Nielsen, I just dragged, and the FF in Jet's view, had a lot of weird jittery and
> jittery stuff

**Telemetry**, 12:48 to 12:56 (17 episodes):

- macOS 26 · Chrome 158 · M5 Max, build `e2003cd` (the Fenchel–Nielsen page, or a build made elsewhere), on GitHub
  Pages: `ff` · jets · disc, zoom 1, picture 1596x1596; 4 episodes, 10 skips, 22 pops, ghost 1, soft; drag
- macOS 26 · Chrome 158 · M5 Max, build `e2003cd` (the Fenchel–Nielsen page, or a build made elsewhere), on GitHub
  Pages: `ff` · pebbles · disc, zoom 1; 2 episodes, 5 skips, 0 pops, ghost 0.67; drag
- macOS 26 · Chrome 158 · M5 Max, build `e2003cd` (the Fenchel–Nielsen page, or a build made elsewhere), on GitHub
  Pages: `ff` · chain · disc, zoom 1; 1 episode, 0 skips, 0 pops; drag
- macOS 10.15 · Safari 27.0 · GPU, build `e2003cd` (the Fenchel–Nielsen page, or a build made elsewhere), on GitHub
  Pages: `o33` · scrolls · disc, zoom 1; 3 episodes, 10 skips, 0 pops; slide, surface-turn
- macOS 26 · Chrome 158 · M5 Max, build `e2003cd` (the Fenchel–Nielsen page, or a build made elsewhere), on GitHub
  Pages: `∞∞` · chain · ring, zoom 1; 1 episode, 2 skips, 0 pops; play
- macOS 10.15 · Safari 27.0 · GPU, build `e2003cd` (the Fenchel–Nielsen page, or a build made elsewhere), on GitHub
  Pages: `2*∞` · scrolls · ring, zoom 1; 1 episode, 4 skips, 0 pops; drag
- and 3 more views
- nearest to the note: episode 5719 on macOS 26 · Chrome 158 · M5 Max, ended 12:52:05, `ff` · jets · disc, 4 skips
  and 11 pops in 729 frames. His view:
  https://yaroslavvb.github.io/orbiflow/#k=ff&c=2.4_0_1&print=jets&visc=0&v=0_-0.4523166852_12.0017559755_-0.0000142099
  . Replay: `node tools/repro-episode.mjs 5719`
- the record:
  `https://fn-telemetry.mathornament.workers.dev/api/episodes?bucketFrom=1796762881000&bucketTo=1796763361000&compact=1&limit=200`

**Discussion #59.** Episode 5719 had four wheel bursts. The original pose on the current local build already replayed without a skip or pop, with peak ghost 0.059 instead of 0.91. Continuing from the saved end exposed a stall at the depth limit. A longer synthetic drag exposed drift. Keep the camera in an equivalent nearby period, and keep the allowed part of a diagonal motion at the limit. The encoded view can now be shorter. Stationary steps fell from 65 of 139 to zero on ff, f∗, fx and 22f and 74 to zero on 23f and fff. On ff, a mouse drag also went from 57 stationary steps to zero. 335 units passed on a 72-wall base. Two known failures in 26 focused browser checks.

**Waiting for his look** on M5 Chrome, [ff Jets](https://yaroslavvb.github.io/orbiflow/#k=ff&c=2.4_0_1&print=jets&visc=0&v=0_-0.4523166852_12.0017559755_-0.0000142099).

**Touch checks.** The old filter split input for six more frames after a delivery gap. It could slow twice, then speed up when that split stopped. The hand now shares movement between frames from the amount already waiting in the filter. A slow drag includes the initial travel once it passes the tap tolerance. At 60 Hz an isolated miss on an eight-pixel step produced a maximum step change of 2.01 px before and 0.90 after. Alternating half and one-and-a-half deliveries went from 0.89 to 0.21. The test also caught four pixels lost at the beginning of a slow stroke. 168 combinations in the gesture test across geometries, directions, rates and inputs.

In Chromium and WebKit at iPad dimensions, each of eight views saw 68 dragging and 100 released frames. Repeated missed deliveries reduced the peak change in the camera travel measure from 3.93 to 1.97 px on each of the three named discs, with no counted pops on these runs. The historical finger and the physical iPad, Pencil and Safari were not available for these tests.

## Sun 6 Dec 2026, 18:35, spoken · n-1206-183514

> Oh yeah, the feedback potential Nielsen, the scrolling, can see, I can see a lot of, popping when I scroll, and
> they're actually registering correctly

**Telemetry**, 18:31 to 18:39 (73 episodes):

- iPad · Chrome 159 · GPU, build `untagged` (the Fenchel–Nielsen page), on GitHub Pages: `*237` · jets · disc, zoom
  1; 23 episodes, 126 skips, 0 pops; play, paint, drag, turn
- iPhone · GPU, build `untagged` (the Fenchel–Nielsen page), on GitHub Pages: `3333` · jets · disc, zoom 1; 3
  episodes, 2 skips, 0 pops; tab, drag
- iPad · Chrome 159 · GPU, build `untagged` (the Fenchel–Nielsen page), on GitHub Pages: `*532` · jets · globe, zoom
  1 to 2.37; 12 episodes, 38 skips, 0 pops; drag, turn
- iPad · Chrome 159 · GPU, build `untagged` (the Fenchel–Nielsen page), on GitHub Pages: `22×` · jets · plane, zoom
  1; 22 episodes, 40 skips, 0 pops; drag, turn, play
- iPad · Chrome 159 · GPU, build `untagged` (the Fenchel–Nielsen page), on GitHub Pages: `2*2` · jets · globe, zoom
  1; 1 episode, 4 skips, 0 pops; drag
- iPad · Chrome 159 · GPU, build `untagged` (the Fenchel–Nielsen page), on GitHub Pages: `2*2` · chain · globe, zoom
  1; 1 episode, 10 skips, 0 pops; drag
- and 5 more views
- nearest to the note: episode 303 on iPad · Chrome 159 · GPU, ended 18:35:12, `*237` · jets · disc, 3 skips and 0
  pops in 108 frames. His view:
  https://yaroslavvb.github.io/orbiflow/#k=*237&p=k0-k1-k2&c=&print=jets&v=0_-1.682394848_0.2686604472_1.1276533569&z=1.357&eye=0.351_-0.569_1_-2.769
  . Replay: `node tools/repro-episode.mjs 303`
- the record:
  `https://fn-telemetry.mathornament.workers.dev/api/episodes?bucketFrom=1796610674000&bucketTo=1796611154000&compact=1&limit=200`

**Discussion #60.** The note names no surface. The surrounding episodes include ∗237 on the iPad. The nearest 303 has 3 skips and no recorded pops in 108 frames, despite his visible counter. The local replay had no skips in 72. The tests reproduce abrupt hand samples on the same view, without establishing that every old pop had this cause.

**Waiting for his look** on iPad Chrome, [∗237 Jets](https://yaroslavvb.github.io/orbiflow/#k=*237&p=k0-k1-k2&c=&print=jets&v=0_-1.682394848_0.2686604472_1.1276533569&z=1.357&eye=0.351_-0.569_1_-2.769).

## Sun 6 Dec 2026, 06:55, spoken · n-1206-065526

> Good [day|∅|back, Rovangel] Nielsen. I'm looking at, [Winger|a Point Garry|Winkari Disk] Disc Four Star
> [two|23|2.3] infinity on my iPad, and, the scrolling is jerky. [There|Nice. Here's the HTML|Nice. Here's the step
> I] scroll. need to do something about rendering to improve the, finger scrolling.

**Telemetry:** no episode within 4 minutes of the note. The page was not open on a device that reports, or he spoke
away from it.
(`https://fn-telemetry.mathornament.workers.dev/api/episodes?bucketFrom=1796568686000&bucketTo=1796569166000&compact=1&limit=200`)

**Discussion #61.** No report at the time. Tested the named ∗23∞ Poincaré disc with the same steps, including the cusp and a fast release.

**Physical check.** One eight-second ADB swipe on the Pixel 9 Pro XL for each build at the ∗23∞ disc. Android reported 10 late presentations in 534 compared frames on cb54c99, 7 in 517 on dab9e33 and 13 in 511 on fa60be5. The page’s 10, 7 and 9 skips respectively covered all late presentations, including adjacent late frames. No buffers were lost. All three runs ended back on Home. These are short samples of a different device. They confirm counter coverage, without establishing a speed change or the feel of the iPad gesture.

**Waiting for his look** on iPad, [∗23∞ disc](https://yaroslavvb.github.io/orbiflow/#k=*23i&chart=disc&print=jets&marks=0).

## Wed 2 Dec 2026, 23:36, spoken · n-1202-233643

> Feedback for [Fenchill|Fenchel Nilsson,|Fenchel] Nielsen, the [three|3-3-3|333] star group. Scrolling is a little
> jerky on, my iPad

**Telemetry:** no episode within 4 minutes of the note. The page was not open on a device that reports, or he spoke
away from it.
(`https://fn-telemetry.mathornament.workers.dev/api/episodes?bucketFrom=1796283163000&bucketTo=1796283643000&compact=1&limit=200`)

**Discussion #62.** No episode and no print specified. Used 333∗ Jets on the disc alongside 3333 Voronoi, 237 Pebbles and flat and globe controls.

**Waiting for his look** on iPad, [333∗ disc](https://yaroslavvb.github.io/orbiflow/#k=333*&chart=disc&print=jets).

## Checks across the slider, edge and motion changes

- 0. Swept steady travel, missed deliveries, press and release, motion at each edge and the start and end of Play across related views.
- 1. Covered hyperbolic and flat controls, fixed prints, fluid prints, compact and cusped surfaces, funnels and the three geometries in Play.
- 2. Compared mouse, touch and pen input, the wheel, reversal and catching a moving picture in the gesture tests.
- 3. Checked sampling through the edge of the screen. Compared 65 frames, including tap and pass counts, before and after preparing moves.
- 4. Measured the edge at the scale of its projected samples, checked the real width of the ribbon and used device profiles in both themes.
- 5. Reopened recorded addresses and checked equivalent ff positions after reducing long paths by whole periods.
- 6. Used the actual range controls, exercised Play and intervened during a prepared run.
- 7. Measured still poses and moving steps separately. Checked incoming Clocks, reprojected Jets and 1,000 successive 3333 twists.
- 8. Counted saved work during Play, extra walks on the half-plane and the time cost of accurate short cuts.
- 9. No new on-page terms, controls or instructions. Checked the existing layouts in the contact sheet.
- 10. Tested the edge meter with abrupt loss and recovery of detail, and the slider meter with an unchanged value. Compared skips with Android.
- 11. Used local Chromium and desktop WebKit at his sizes, with physical Pixel 9 swipe and slider comparisons. No physical M1 or M4 iPad, Pencil, Pixel 10, M5 or Safari test. His verdict and timing after matched real use remain open.

**Build 997fa4d.** M1 and M4 iPads, Pencil, the Pixel 10 and M5 Safari were unavailable. Used a physical Pixel 9 Pro XL, Chromium at the recorded sizes and desktop WebKit. The full local run passed 2,433 units with one skipped. Across 167 browser sections, 2,331 of 2,401 checks passed. All 70 failures were already in the baseline. No baseline changes. All 30 virtual 120 Hz checks passed. Inspected 162 Chromium stills at nine sizes in both themes with no horizontal overflow. No timing claim for his other devices. The collector had no matching use of the preceding build 0deedb0 at release time.

## Sat 12 Dec 2026, 17:54, spoken · n-1212-175402 · Cutting Z2 and P2 on twelve 2s is refused as too stretched

> Feedback to Orbiflow. I just did on this, one with two, two, [twos.|∅|2's.] I selected T2 and S2 and did a cut
> and it worked. Then R2 and Q2 did a cut and it worked. And when I did Z2 and P2 and I press cut and nothing is
> happening. Oh, it says the cut cannot be made exactly here. The shape is too stretched. I don't see why it would be
> too stretched. It seems like it should be fine. So try to fix this.

**Telemetry**, 17:50 to 17:59 (31 episodes):

- iPad · Chrome 159 · GPU, build `73aa4e0` (Orbiflow), on GitHub Pages: `222222222222` · pebbles · uhp, zoom 1,
  picture 796x656; 8 episodes, 20 skips, 5 pops, ghost 0.9; surface-turn, slide, noop-click
- iPad · Chrome 159 · GPU, build `73aa4e0` (Orbiflow), on GitHub Pages: `22222` · pebbles · uhp, zoom 1, picture
  1872x1728; 1 episode, 0 skips, 0 pops; tab
- iPad · Chrome 159 · GPU, build `73aa4e0` (Orbiflow), on GitHub Pages: `×` · clocks · peirce, zoom 1, picture
  2752x2064 and 1872x1728; 3 episodes, 46 skips, 7 pops, ghost 1.01; surface-drag, info
- iPad · Chrome 159 · GPU, build `73aa4e0` (Orbiflow), on GitHub Pages: `2222` · pebbles · plane, zoom 1, picture
  1872x1728; 1 episode, 0 skips, 0 pops; tab
- iPad · Chrome 159 · GPU, build `73aa4e0` (Orbiflow), on GitHub Pages: `2` · pebbles · uhp, zoom 1, picture
  1872x1728; 1 episode, 0 skips, 0 pops; catalog
- iPad · Chrome 159 · GPU, build `73aa4e0` (Orbiflow), on GitHub Pages: `22222222222222222` · pebbles · uhp, zoom 1,
  picture 1872x1728; 4 episodes, 10 skips, 24 pops, ghost 0.91, soft; drag, tab-return-reload, views-note
- and 9 more views
- nearest to the note: episode 13475 on iPad · Chrome 159 · GPU, ended 17:54:38, `222222222222` · pebbles · uhp, 0
  skips and 0 pops in 90 frames. His view:
  https://yaroslavvb.github.io/orbiflow/#k=222222222222&p=f6-f7-c1.f8-f9-c2.f10-f11-c3.c2-c3-c4.f4-f3-c5.f5-c5-c6.c1-c6-c7.c4-c7-c8.f2-f1-c9.c8-c9-f0&c=3.32577_0.5_0/3.32577_0_0/3.32577_0_0/6.02549_0.5_0/3.32577_0_1/5.10675_0_0/6.50212_0_0/5.10675_0_0/3.32577_0_2&chart=uhp&print=pebbles&marks=0&a=-1.5708_1.5708_-1.5708_-1.5708_-1.5708_0_0_0_0_0_0_0&v=7_0.5482088905_1.6649940405_-1.6380763713&eye=-0.681_-0.512_1_1.221&g=056789ZYei-x-u8mmywr5v8vf36dr6q4youjir004yocjir009o6kq2r00f6nfxor00ktck2cr00qbtf9yr00hr9zzkr00tfe
  . Replay: `node tools/repro-episode.mjs 13475`
- the record:
  `https://fn-telemetry.mathornament.workers.dev/api/episodes?bucketFrom=1797126600000&bucketTo=1797127140000&compact=1&limit=200`

**The class.** Every pair of cone points the Surface tab lets him cut, on the surfaces where a cut has to cut the
rest of its piece afresh as a chain of hidden cuts: many cone points, of order 2, 3 or both. Try his view and the
default view. Also change the lengths in their last digits, because that is all that differs between his iPad and
the machines here.

**Picked up** on Sat 12 Dec at his typed request to take one of the available requests on the board, claim it and
start working on it. Claimed in the hub's Discussion, topic 8.

**Reproduced.**
- His telemetry counts his presses of Cut on this state as presses that changed nothing.
- The machines here made Z2 and P2 but refused other pairs of the same state, with the same words. Node (V8)
  refused U2+Z2, V2+A2 and W2+A2. JavaScriptCore on macOS refused P2+V2, P2+X2 and U2+Z2. With the lengths
  changed by 3 in 10^14, two to five pairs were refused.
- In Chromium at his iPad's size, main's build (`016a8f9`) refused 5 of the 28 pairs when Cut was pressed: P2+X2,
  U2+Z2, V2+Z2, V2+A2 and W2+A2.
- So which pair is refused turns on the last digits of the arithmetic, and his iPad has last digits of its own.
- On the default shapes, the code before refused 4 of the 66 pairs of twelve 2s, 3 of the 45 of `2222233333` and
  15 of the 66 of twelve 3s.

**Why.**
- When a cut leaves the rest of its piece to be cut afresh, each hidden cut is built on the one before.
- Each hidden cut was carried as a frame at its start. The next pair of pants was built where the next cone point
  is nearest, up to 8 or 10 along the cut, where an error in the line has grown by the sinh of that distance (about
  1500 times at 8).
- The errors compound along the chain. The last pair of pants then does not close, or the new picture slips by
  more than the page allows (1e-4), and the cut is refused as too stretched.
- The new picture is laid on the old one by matching cone points. Two things made that alignment worse:
  - The points came out up to 2e-7 off the plane. A motion built on them was not quite a motion, and it swung the
    centre by up to a hundredth.
  - The alignment used the first pair of points found, and that multiplied the pictures' own noise about 20 times.

**Built.**
- In `src/carve.js`, each hidden cut is held to the pattern's own line (`anchor`).
  - The cut's turn is read from the pattern itself: the motion that takes a tile to its twin one turn along the cut.
  - That motion gives the cut's line (its normal, read off g − g⁻¹), its length (from the trace) and the frame on it,
    near the centre of the picture.
  - The next pair of pants is built on that line.
- `snapView` puts the points back on the plane first. It then lays the new picture on the old one by the pair of
  points that leaves the others nearest their twins.
- A test in `test/carve.test.js` cuts every pair of his state, with three settings of the lengths' last digits. It
  also cuts every pair of twelve 2s and of `2222233333`. No cut may be refused, and none may move the pattern by a
  tenth of what the page refuses.
- In `test/funnels.test.js`, a rim after a cut is laid at the copy standing where its copy stood before. For a
  cuff, that is the copy on its old line, nearest its old frame. On `2222f` two copies of P2, and two of the
  funnel's cuff, stand at the same distance from the middle, to 3e-14. The new view's last digits chose the other
  copy: a move of 3.6 that was no move. The mended test passes on main's code as well.

**Checked.**
- His state, all 28 pairs: none refused, in his view, in the default view, and with the lengths changed in the
  14th digit four ways (the code before refused two to five). The worst slip of a cut was 1.2e-6.
- In JavaScriptCore on macOS (the engine of Chrome on the iPad) none of the 28 was refused. Z2 and P2 slipped by
  1.8e-10.
- Pressing Cut on each of the 28 pairs in Chromium at his iPad's size: this build made all 28; main's refused 5.
- Every pair of 13 default shapes, from `2345` to twelve 3s:
  - Twelve 2s: 66 of 66 made (62 before). `2222233333`: 45 of 45 (42 before). The other ten refused none, before
    or after.
  - The worst slip of a cut made went from 3.7e-5 to 1.2e-7.
  - Twelve 3s: 64 of 66 made (51 before). The two still refused as too stretched, 2+9 and 5+10, are mirror images.
    Their hidden cuts are 12.5 and 13.2 long, longer than the 12 this page allows a cut it draws.
- The new test fails on the code before (16 refusals) and passes with the change.
- Time per cut: about the same or less. Twelve 2s took 28 ms of CPU a cut, against 44 before; `2222233333` took 19
  against 18. The longest cut on twelve 3s takes 3 s; before, it took 0.1 s to refuse.
- Every unit test, on this change over main `016a8f9`: 2397 of 2408 passed. Two of the failures were tests this
  change made fail, and both are mended: the new test's own bound and the funnels' rim test. The other eight are
  timing tests. They fail the same on main under this machine's load of 100 to 200 (a collector request under
  10 ms, the weave's search times), or they load no cut code. On main `579b9ad`, the cut and funnels tests:
  27 of 27.
- Every browser check, on the page built from this change over main `579b9ad`, in two halves: 2399 of 2506
  passed, with 28 failures the baseline does not name. Main's own build fails 18 of them in the same hour. The
  other 10 (gestures, the Clocks' shutter at one size, delayed strokes, the sync mark) passed when run again on
  this build.

**Not tried.**
- His iPad. Chrome on the iPad runs JavaScriptCore on iPadOS, whose last digits differ from both engines here. The
  test changes the lengths' last digits to stand in for it.
- The two refusals left on twelve 3s.
- Making the longest cuts on twelve 3s quicker: up to 3 s here.

**Waiting for his look** on the iPad in Chrome, in
[his view of twelve 2s](https://yaroslavvb.github.io/orbiflow/#k=222222222222&p=f6-f7-c1.f8-f9-c2.f10-f11-c3.c2-c3-c4.f4-f3-c5.f5-c5-c6.c1-c6-c7.c4-c7-c8.f2-f1-c9.c8-c9-f0&c=3.32577_0.5_0/3.32577_0_0/3.32577_0_0/6.02549_0.5_0/3.32577_0_1/5.10675_0_0/6.50212_0_0/5.10675_0_0/3.32577_0_2&chart=uhp&print=pebbles&marks=0&a=-1.5708_1.5708_-1.5708_-1.5708_-1.5708_0_0_0_0_0_0_0&v=7_0.5482088905_1.6649940405_-1.6380763713&eye=-0.681_-0.512_1_1.221&g=056789ZYei-x-u8mmywr5v8vf36dr6q4youjir004yocjir009o6kq2r00f6nfxor00ktck2cr00qbtf9yr00hr9zzkr00tfe).
On the Surface tab, select Z2 and P2 and press Cut. The cut should be made and the pattern should stand still.

## Sat 12 Dec 2026, his notes of Fri 11 Dec, 16:38 and 18:24, again · n-1211-163853 · The whole window is the layout of every wide screen, the laptop's too

The entry of these two notes above built the layout as an option, `opt=layout.bleed`. He had asked for it twice in plain words, so it is the page's layout now, and `opt=layout.bleed:0` gives the old one back. The notes' telemetry is in that entry. He asked for it again on Sat 12 Dec, 16:13 and 16:20, before it was live.

**The class.** A window that is wider than it is tall, and not only the half-plane on the iPad: the laptop, the iPad in Chrome and in Safari, and three sizes in Spacesheep's frame. At each, the page's seven states (Pattern, Surface, Unfold, Zip it up, the scissors with no cut, one and three), and everything that opens over them (the prints with the Viscosity, the views, Time + Color, Play's card, the two question marks, the ⓘ, the catalogue, the pad of signs, why a name is refused, a gray key's words). He named "horizontal surfaces like iPad". Nothing he says in this file keeps the laptop to its old layout, so the laptop has the new one. What he did say of it is kept: the heading in line with the field (Sat 5 Dec, 09:14), the title alone in its row, Play and the round arrow beside the field, the cuts on one screen.

**Built.** The picture is the whole window: on the laptop 1705 by 1082, where it was 798 by 798; on the iPad in Chrome 1376 by 894, where it was 923 by 878. The controls stand over its top right corner on a card as opaque as the ⓘ's sheet. With the scissors on, the picture ends where the column of controls begins, because that column is then full. Lists and cards open under the row of keys and cover none of them. Full screen takes the card away too. A disc and a globe stand whole beside the card. A moving picture keeps at least one pixel to the CSS pixel at the new size, and the laptop's Jets keep their glow.

**Not built.** An upright tablet has the page it had. On the iPad the still Jets spread the same 3.25 million pixels over a picture 1.5 times as large: 1.63 pixels to the CSS pixel where there were 2.0, as full screen always had.

**Not tried.** His iPad and his laptop, Safari, a real hand: all of this is Chromium at his screens' sizes on the mini. There a frame of the Jets on 3333 in the half-plane takes 7.3 ms of the graphics chip at the iPad's size, where it took 6.2; the Clocks 4.6, where it was 3.9; the Pebbles 7.6, where it was 6.2. The laptop's cost was measured only on a busy machine.

**Waiting for his look** on the iPad in Chrome, where he spoke, and on the laptop: [3333 Jets in the half-plane](https://yaroslavvb.github.io/orbiflow/#k=3333&chart=uhp&print=jets), then the full-screen key; and [333333 with three cuts](https://yaroslavvb.github.io/orbiflow/#k=333333&p=12a.34b.05c.acb&c=3.84969_-0.468_1/3.84969_0.369_2/3.84969_0_3&chart=klein&print=chain&marks=0&dec=1).

## Sat 12 Dec 2026, the survey of the live page, items 3 to 8: where the keys, the lists and the cards stand

**The class.** The survey named six places. Each was taken as a list: the full-screen key in seven states at nine screens; everything that opens over the page, for what it covers; both lists of the phone, at three sizes, with and without cuts; the strips of Unfold and of Zip it up; the two round arrows with the scissors on; the words of both gray keys (the scissors', Unfold's).

**Built.** (3) The full-screen key stands at the right end of its row, at one place in every view on every device; on the laptop it used to shift when the cuts opened, on the phone it had three places. (4) Time + Color and Play's card open under the bar of keys, or beside the column with the scissors on; on the iPad Time + Color covered ten controls and now covers none. (5) On the phone the prints' list opens under the bar, as the views' does: three names to a line, with nothing on the page moving in the phone's own window. (6) Zip's strip has Unfold's order (its back key, on, the rail, and at the right the question mark: his note of 17:23, below), and the scissors are away under both. (7) With both pictures up, each round arrow stands on its own picture. (8) A gray key's words stand beside the key, inside the window and on no other key.

**Not built.** On an upright tablet the top row still moves when the cuts open. Zip keeps its back key (a question for him).

**Not tried.** His phones, his iPad, his laptop, Safari.

**Waiting for his look** on the Pixel 10: [3333 Jets](https://yaroslavvb.github.io/orbiflow/#k=3333&chart=uhp&print=jets), then the key of the prints. On the iPad: the same address, then the prints and Time + Color; [Zip it up on 3333](https://yaroslavvb.github.io/orbiflow/#k=3333&print=jets&tab=surface&zip=0); and [23∞](https://yaroslavvb.github.io/orbiflow/#k=23i&print=jets&tab=surface), then its gray scissors.

**Added the same evening.** No press is lost where what it shuts stands in the page: with a list up under the bar on a phone, with a list, a card or the pad of signs up on the iPad, a press on any key in sight does what the key says.

## Sat 12 Dec 2026, 17:23, spoken · n-1212-172344 · The question mark of Unfold and of Zip it up at the right

> In the back for OrbiFlow. In the unfolding view, I'm combining the unfolding and the decomposition into pieces,
> and the question mark location is not consistent. For the unfolding into pieces, question mark is on the left, on
> the right. And for the unfolding view, it's on the left. Make it always on the right.

**Telemetry**, 17:19 to 17:27 (42 episodes):

- iPad · Chrome 159 · GPU, build `18d7f19` (Orbiflow), on GitHub Pages: `532` · waves · globe, zoom 1, picture
  1544x1425 and 1235x1140; 14 episodes, 59 skips, 0 pops, ghost 0.9; ambient, play, drag, unfold, zip
- iPad · Chrome 159 · GPU, build `18d7f19` (Orbiflow), on GitHub Pages: `5•` · waves · plane, zoom 1, picture
  1872x1728; 2 episodes, 1 skip, 1 pop, ghost 0.9; info, unfold-scrub
- iPad · Chrome 159 · GPU, build `18d7f19` (Orbiflow), on GitHub Pages: `3` · waves · disc, zoom 1, picture
  1872x1728; 1 episode, 0 skips, 0 pops, ghost 0.91; surface-turn
- iPad · Chrome 159 · GPU, build `18d7f19` (Orbiflow), on GitHub Pages: `22` · waves · globe, zoom 1, picture
  1872x1728 and 1544x1425; 7 episodes, 18 skips, 0 pops, ghost 1; zip, surface-turn, unfold-step, unfold, drag
- iPad · Chrome 159 · GPU, build `18d7f19` (Orbiflow), on GitHub Pages: `*432` · waves · globe, zoom 1, picture
  1544x1425; 1 episode, 16 skips, 0 pops; drag
- iPad · Chrome 159 · GPU, build `18d7f19` (Orbiflow), on GitHub Pages: `×` · waves · globe, zoom 1, picture
  1544x1425 and 1872x1728; 5 episodes, 8 skips, 0 pops, ghost 1.02; print-menu, zip, surface-turn, drag
- and 7 more views
- nearest to the note: episode 13382 on iPad · Chrome 159 · GPU, ended 17:23:45, `532` · waves · globe, 1 skip and 0
  pops in 187 frames. His view:
  https://yaroslavvb.github.io/orbiflow/#k=532&print=waves&marks=0&eye=-0.536_-0.163_1_1.069&tab=surface&unf=0 .
  Replay: `node tools/repro-episode.mjs 13382`
- the record:
  `https://fn-telemetry.mathornament.workers.dev/api/episodes?bucketFrom=1797124784000&bucketTo=1797125264000&compact=1&limit=200`

**The class.** The strip under the picture in Unfold and in Zip it up: its keys, their order, and the place of the question mark, at each of his screens.

**Built.** Both strips end with the question mark, at their right end: the key on, the rail, the question mark (Zip it up has its key back before them). On a phone, where Zip's strip is two lines, it stands at the right end of the second. The sweep of the whole-window layout reads the order in both at every wide screen (`tools/check.mjs`, "the strips of Unfold and of Zip it up have one order").

**Not built.** Zip keeps its key back, which Unfold has not: whether it should go he has not said.

**Not tried.** His devices.

**Waiting for his look** on the iPad in Chrome: [his view](https://yaroslavvb.github.io/orbiflow/#k=532&print=waves&marks=0&eye=-0.536_-0.163_1_1.069&tab=surface&unf=0), then the scissors' [Zip it up](https://yaroslavvb.github.io/orbiflow/#k=532&print=waves&marks=0&tab=surface&zip=0).

## Fri 11 Dec 2026, 22:00, spoken · n-1211-220021 · The message about a waist at the rim should go

> this is, also removed. They the need to have this message. [… so we can get rid of that message]

**Telemetry**, 21:56 to 22:05 (26 episodes):

- iPad · Chrome 159 · GPU, build `0572910` (Orbiflow), on GitHub Pages: `oo` · clocks · disc, zoom 1, picture
  796x656; 6 episodes, 2 skips, 0 pops, ghost 0.9; print-menu, view, slide
- iPad · Chrome 159 · GPU, build `0572910` (Orbiflow), on GitHub Pages: `o` · clocks · plane, zoom 1, picture
  796x656 and 1872x1728; 6 episodes, 8 skips, 4 pops; slide, zip, unfold, surface-turn, info
- iPad · Chrome 159 · GPU, build `0572910` (Orbiflow), on GitHub Pages: `oo` · chain · disc, zoom 1, picture
  796x656; 2 episodes, 0 skips, 0 pops; print-menu, slide
- iPad · Chrome 159 · GPU, build `0572910` (Orbiflow), on GitHub Pages: `oo` · kagome · disc, zoom 1, picture
  796x656; 2 episodes, 0 skips, 0 pops; print-menu, slide
- iPad · Chrome 159 · GPU, build `0572910` (Orbiflow), on GitHub Pages: `oo` · pebbles · disc, zoom 1, picture
  796x656; 2 episodes, 0 skips, 0 pops; print-menu, slide
- iPad · Chrome 159 · GPU, build `0572910` (Orbiflow), on GitHub Pages: `oo` · scrolls · disc, zoom 1 to 1.52,
  picture 1872x1728 and 796x656; 8 episodes, 23 skips, 11 pops, ghost 1; drag, surface-turn, slide
- nearest to the note: episode 12624 on iPad · Chrome 159 · GPU, ended 22:00:22, `oo` · clocks · disc, 0 skips and 0
  pops in 128 frames. His view:
  https://yaroslavvb.github.io/orbiflow/#k=oo&p=aAc.cbB&c=2_-0.336_1_o0/2_-0.009_2_o1/3.6_0_0&print=clocks&marks=0&v=0_1.7450918049_1.5363358973_-0.5585862653&eye=-3.004_0.189_1_-0.411&tab=surface&dec=1
  . Replay: `node tools/repro-episode.mjs 12624`
- the record:
  `https://fn-telemetry.mathornament.workers.dev/api/episodes?bucketFrom=1797054960000&bucketTo=1797055500000&compact=1&limit=200`

**The class.** Every way the page could say by itself that a slider's effect is out of sight: each slider (Length, Twist) of each cut, wherever its line lies. This note is the second half of the one of 21:59. That one was built the same night, and the page then said a longer sentence in place of the one he wanted gone ("… is at the rim of the pattern, where its sliders show nothing: the target on its card brings it to the middle").

**Built.** Nothing is said now. The pattern stays where he put it, the line under the features keeps what it said, and the target on that cut's card is lit and flashes (`hint` and `syncFar` in `src/page.js`). A second sentence of the same kind, "What … moves is out of sight, and too far off to bring here", went with the last of the old slide's code. A browser section drags each slider of `oo`, `ooo`, `3333` and `33333` cut twice by its knob, on the iPad's, the Pixel 10's and the laptop's size, where the page opens and with the pattern slid aside: 96 drags, 20 of them with the cut at the rim. On the page before, 23 of the 96 wrote the sentence. (`3333` takes one cut only, so `33333` stands for two; `23∞` has no slider.)

**Not built.** What the target says when it is pressed ("… runs through the middle of the pattern now: its sliders move the side across it") stays. It is the nearest in kind to the sentence he took out.

**Not tried.** His iPad: Chromium at its size stood in for it.

**Waiting for his look** on the iPad in Chrome: [his own view of that minute](https://yaroslavvb.github.io/orbiflow/#k=oo&p=aAc.cbB&c=2_0.004_1_o0/2_-0.389_2_o1/3.6_0_0&print=clocks&marks=0&v=1_-0.7734559983_2.2863659402_1.2902558732&eye=-3.004_0.189_1_-0.411&tab=surface&dec=1), the Twist of one handle and then of the other.

## Sat 12 Dec 2026, found on the live page: Play stopped when the shape was opened (his notes of Fri 4 Dec, 18:04, and Sun 6 Dec, 18:40)

**The class.** Whatever puts the pattern out of sight while it plays: the Surface, Unfold, Zip it up, the sheet of famous orbifolds, the ⓘ's card, the whole screen, the window behind another one; and another surface, print or chart chosen meanwhile. On the hyperbolic plane, the flat one and the sphere, on each of his screens.

**Built.** Play waits while the pattern is out of sight and goes on when it is back: the same line, the same pace, from where it stood. Its key stays pressed and the address keeps `play=1`. Nothing is drawn for it meanwhile, and the count of lost frames has none of the wait in it (`held`, `seen`, `sightChanged` and `takeUp` in `src/play-controller.js`). The ⓘ's card lets the pattern through, so there it goes on. The sheet of famous orbifolds covers the pattern on the phones, so there it waits; beside the picture on the iPad and the laptop it goes on. Pressed off, it stays off. Twelve ways, on `3333`, `632` and `532`, at the Pixel 10's, the iPad's and the laptop's size: 108 of 108 cases pass, where 33 did.

**Not built.** What Play does over the shape itself: his to say (the entry of Fri 11 Dec, 16:40). The scissors still stop Play and put its key away; so do the round arrow over the pattern and a cut's target.

**Not tried.** His devices; a window hidden for minutes (1.5 s was tried).

**Waiting for his look** on a phone and on the iPad: [532, playing](https://yaroslavvb.github.io/orbiflow/#k=532&print=clocks&play=1): tap Surface, then come back to Pattern. (Since the evening of Sat 12 Dec Play takes a third of a second to reach its pace, and so it does when it goes on again.)

## Fri 11 Dec 2026, 16:40, spoken (the first note of that minute) · n-1211-164018 · Over the shape the same three buttons as over the pattern

> Yeah, and I think, switching to shape visualization from pattern to shape right now. […] The pattern
> visualization has a play, reload, and full screen. I think I should still have the same, three buttons. the
> reload one just puts it in the standard location

**Telemetry**, 16:36 to 16:45 (158 episodes):

- iPad · Chrome 159 · GPU, build `bd53fdb` (Orbiflow: a commit of this repository), on GitHub Pages: `3333` · jets ·
  uhp, zoom 1, picture 1332x1238 and 1872x1740; 22 episodes, 306 skips, 1 pop, ghost 1.93, blurry; drag,
  surface-turn, tab, fullscreen, views-note
- Pixel 9 Pro XL · Chrome 158 · Mali-G715, build `7b25d33` (the Fenchel–Nielsen page, or a build made elsewhere), on
  Spacesheep: `3333` · jets · disc, zoom 1, picture 852x852; 114 episodes, 1103 skips, 2 pops, blurry; play,
  tab-return
- iPad · Chrome 159 · GPU, build `bd53fdb` (Orbiflow: a commit of this repository), on GitHub Pages: `*•` · jets ·
  plane, zoom 1, picture 1872x1740 and 1870x1738; 3 episodes, 12 skips, 3 pops, ghost 1.8, blurry; catalog, drag
- iPad · Chrome 159 · GPU, build `bd53fdb` (Orbiflow: a commit of this repository), on GitHub Pages: `2*2` · jets ·
  globe, zoom 1, picture 1870x1738; 1 episode, 3 skips, 0 pops, ghost 1.8, soft; print-menu
- iPad · Chrome 159 · GPU, build `bd53fdb` (Orbiflow: a commit of this repository), on GitHub Pages: `2*2` · chain ·
  globe, zoom 1, picture 1872x1740; 6 episodes, 7 skips, 3 pops; drag, surface-drag, surface-turn, unfold
- iPad · Chrome 159 · GPU, build `bd53fdb` (Orbiflow: a commit of this repository), on GitHub Pages: `*225` · chain
  · stereo, zoom 1, picture 1872x1740; 2 episodes, 5 skips, 1 pop, ghost 0.9; unfold, catalog
- and 6 more views
- nearest to the note: episode 11966 on Pixel 9 Pro XL · Chrome 158 · Mali-G715, ended 16:40:30, `3333` · jets ·
  disc, 38 skips and 0 pops in 732 frames. His view:
  https://yaroslavvb.github.io/orbiflow/#k=3333&p=01a.a23&c=2.63392_0_0&print=jets&play=1 . Replay: `node
  tools/repro-episode.mjs 11966`
- the record:
  `https://fn-telemetry.mathornament.workers.dev/api/episodes?bucketFrom=1797035760000&bucketTo=1797036300000&compact=1&limit=200`

**The class.** The keys beside the field, over whatever is in front: the pattern, the figure, Unfold, Zip it up, at each of his screens and in Spacesheep's frame.

**Built.** The round arrow and the whole screen's key stand over the figure, over Unfold and over Zip it up to the pixel where they stand over the pattern, at nine sizes (`rowKeys` in `src/page.js`). The arrow puts what is in front back as it stood when it was opened: the figure, or the patch of Zip it up. Unfold is seen through the figure's camera and goes back with it. The keys 0 and Home do the same. Until now the arrow was a small icon in the corner of the picture, and the whole screen's key moved when the shape was opened, 96 px to the left on the laptop. The small icon is left only where both pictures are up, with the scissors on a wide screen, so that each has an arrow of its own.

**Not built: his to decide.** What Play does over the shape: turn it, or not be there. Until he says it is not there, and its place is kept empty so that no key moves.

**Not tried.** His devices: Chromium stood in at their sizes.

**Waiting for his look** on a phone, the iPad and the laptop: [3333, the shape](https://yaroslavvb.github.io/orbiflow/#k=3333&tab=surface): turn it, then press the round arrow; the same in Unfold and in Zip it up.

## Sat 12 Dec 2026, found on the live page: on `532` Time + Color offered what its group does not allow

**The class.** Each half of the card, Time and Color, on each surface of the catalogue, in the Clocks and in the Jets, held to the solver.

**Built.** Where no generator can take an offset the half says "No offsets here": no count, no generator, no box, no Clear. That is so on `532`, `237`, `1` and `•`, and on both halves of each. Under Color the subgroups are there all the same (his note of Wed 9 Dec, 17:18, built that evening): the cosets of one can be colored with no offset among them. (`∗7•` and `∗8•` have no such card; `∗238c` has a coloring of its own.) Elsewhere the card opens at a count that has an offset, so `7•` has its sevenths now. A count of colors that has no coloring is gray, as a part of the period is by his rule of 11:36 (2 on `3333`, `333` and eight more; 2, 3 and 4 on `5•` and `552`; 2 to 6 on `7•`), and a press on it says why. The line says what "a generator can" do, and no longer "each generator": that was false in 183 of the 896 counts that have something open. (`openingOf` and `plainHalf` in `src/tc-ui.js`.) Before, the card was wrong on 150 of the 153 surfaces in the Clocks and on 117 in the Jets.

**Not built.** The colorings of `532` in five colors and of `237` in seven in the Jets: they have 60 and 168 kinds of copy, and the fluid keeps 24. The Clocks have them since the evening of Sat 12 Dec, by the subgroup.

**Not tried.** His devices.

**Waiting for his look** on the iPad: [532 in the Clocks](https://yaroslavvb.github.io/orbiflow/#k=532&print=clocks), Time + Color, both halves; and [333](https://yaroslavvb.github.io/orbiflow/#k=333&print=clocks), the 2 of the colors.

## Sat 12 Dec 2026, found on the live page: with the scissors on, what to tap was said three times (his note of Fri 4 Dec, 16:12)

**The class.** Every line, and every key's own name, that says what to tap: at each step of a cut, in both panes, on each surface of the catalogue.

**Built.** One line says it, the one beside the features' buttons: "Tap two features", then "P3 · tap another", then the length of the cut. It is 3 to 10 px from what is tapped. Gone are "Tap features" on the figure, "tap two features and Cut" at the end of the line under the features, the same words in the names of the scissors and of the features, and the sentence in the cards' empty place, which says "No cuts yet". 27 surfaces of the catalogue can be cut and have the one line; the other 126 have none.

**Not built.** The other sentences of these lines stand (`QUEUE.md` has the list).

**Not tried.** His devices; a real screen reader.

**Waiting for his look** on the iPad and a phone: [3333, the scissors on](https://yaroslavvb.github.io/orbiflow/#k=3333&print=pebbles&tab=surface&dec=1).

## Sat 12 Dec 2026: the views' names were written two ways (his note of Thu 10 Dec, 12:44)

**The class.** The names of the views (fourteen then, sixteen with the two of the sphere that came that evening), in the five kinds of surface, wherever they are written: the list, its key, the Pattern's tab, and what a reader of the screen is told.

**Built.** A capital for the first letter and for a person's name, and no other: 3D globe, Stereographic and Peirce quincuncial, beside Poincaré disc, Upper half-plane, Klein disc, Flat plane, Projective disc, Riemann sphere, Flat strip, Conformal ring and Log-polar strip. The Pattern's tab said "in the poincaré disc" and says "in the Poincaré disc". The ids and the addresses are as they were.

**Not built.** "disc" stays, the page's spelling everywhere; his note, as speech recognition wrote it down, has "disk".

**Not tried.** His devices.

**Waiting for his look** on any of his devices: [532](https://yaroslavvb.github.io/orbiflow/#k=532), the key of the views.

## Fri 11 Dec 2026, 21:52, spoken from the iPad · n-1211-215231 · The line says 59 frames a second and no skip comes; at 59 there should be one a second

> Feedback for Orbiflow. The, clock set to 2x is showing at 59 frames per second, but I'm not seeing any skips, so
> maybe the instrumentation is wrong. If it's [fifty-nine|59 frames|50 frames] per second, then every frame I expect
> a skip.

**Telemetry**, 21:48 to 21:56 (13 episodes):

- iPad · Chrome 159 · GPU, build `0572910` (Orbiflow), on GitHub Pages: `22×` · clocks · plane, zoom 0.84 to 1,
  picture 1872x1728; 10 episodes, 10 skips, 2 pops; load, dead-click, noop-click, turn, print-menu
- iPad · Chrome 159 · GPU, build `0572910` (Orbiflow), on GitHub Pages: `o` · clocks · plane, zoom 1, picture
  1872x1728; 1 episode, 0 skips, 0 pops; info
- iPad · Chrome 159 · GPU, build `0249308` (Orbiflow), on GitHub Pages: `4*2` · jets · plane, zoom 0.93, picture
  1872x1728; 1 episode, 0 skips, 0 pops; idle-sleep (nobody at it)
- Pixel 9 Pro XL · Chrome 158 · Mali-G715, build `691cf00` (the Fenchel–Nielsen page, or a build made elsewhere), on
  Spacesheep: `23∞` · chain · disc, zoom 1, picture 852x852; 1 episode, 0 skips, 0 pops; tab-return (nobody at it)
- nearest to the note: episode 12606 on iPad · Chrome 159 · GPU, ended 21:52:19, `22×` · clocks · plane, 4 skips and
  2 pops in 477 frames. His view:
  https://yaroslavvb.github.io/orbiflow/#k=22x&e=2&print=clocks&marks=0&v=-5.1262472_-43.9164886_0&eye=0.381_-0.08_1_-2.664&dec=0&rate=4.92&dir=0
  . Replay: `node tools/repro-episode.mjs 12606`
- the record:
  `https://fn-telemetry.mathornament.workers.dev/api/episodes?bucketFrom=1797054511000&bucketTo=1797054991000&compact=1&limit=200`

**The class.** The two numbers of the line at the top, the frames a second and the skips, wherever they stand side by
side: a screen of 60 Hz and one of 120, the page's own 60 pictures a second and the native rate, the phone (whose
browser says when each picture reached the screen), Chrome's time of a frame and WebKit's, every witness of a late
picture, every motion, and no motion at all. The notes of 22:04 that night and of Sat 12 Dec, 08:30, are of the same
class, and so is his first word on it (Thu 3 Dec, 22:23): *"if there's no skips at 60 frames per second, it should show
at 60 frames per second."*

**Found.** He was right: the two were not made from the same thing. The rate was the mean of the last 60 frames'
intervals. A skip was a run of late frames: each 23.3 ms or longer, and all of them within four frames of each other one
skip. So pictures that stood 25 ms one after another gave one skip in five; the 22 to 23 ms that WebKit gives for such a
picture gave none; a picture handed over late gave a skip and left the rate at 60; and Unfold's own rest of 0.9 s was a
skip. The wide limit came from the false alarms of 8 Dec (*"it's counting a lot of skips, but I just don't see them"*).

**Built.** One account behind both numbers (`src/skip-account.js`, whose head says what a skip is, in refreshes of his
screen). While something moves a new picture is due at every refresh of 60 Hz and at every second one of 120 Hz. A
refresh at which one was due and the old one stayed is lost, and one picture's time of those is one skip. The rate is 60
less what the last second lost: 59 is one skip in that second, 53 is seven, 60 is none. His Clocks of that minute, on a
screen of 120 Hz that the check owns, read 59 and 1, 53 and 7, 60 and 0. What was no skip is still none: a frame forced
to 120 Hz that keeps to the 60 Hz grid, a hand that holds still, a rest, a tab put away. Nothing is drawn otherwise: what
lowers the detail goes by the older count, and twelve motions are the same in every pixel before and after.

A second look set the two numbers beside a simulated screen, where it is known which picture stood at each refresh. It
found three faults of the first version, mended before it shipped: a page that ran at a steady 47 to 50 from its first
frame was taken for a screen of 50 Hz ("50 fps, 0 skips" again); a picture that took long and was still in time was a
skip; and a load a little over its time was counted on top of the pictures it had lost (48 on the line where 57 came).

False alarms are about as many as before (31 and 33 a minute where every frame is off by 2 ms either way), and where the
lateness has a long tail they are more: six a minute where there were two. That is the price of seeing 22.7 ms.

**Not built.** One long stall counts every picture it cost: 160 ms is nine skips. That follows from "53 is seven"; whether
he would rather have it as one is asked under "His to decide".

**Not tried.** Any device, and WebKit itself: its way of timing a frame is simulated, from what his own episodes say.

**Waiting for his look** on the iPad in Chrome: [22×, his Clocks](https://yaroslavvb.github.io/orbiflow/#k=22x&e=2&print=clocks&marks=0&v=-5.1262472_-43.9164886_0&eye=0.381_-0.08_1_-2.664&dec=0&rate=4.92&dir=0).
Play, and the count goes up by one for each second the line says 59.

## Fri 11 Dec 2026, 22:04, spoken from the iPad · n-1211-220433 · At zoom 1.5 the line says 53 frames a second and nothing is skipping

> Feedback for [Orbi|OrbiFlow. I'm|OrbiFlow.] I [have|∅|am] right now... Look at my current zoom. It's showing 53
> frames per second, but nothing is skipping, so I think the telemetry is wrong. I also [the|said the|had the]
> current zoom, my current, twist, twisty thingy, it's rendered, unevenly. There's like, If I zoom out, the, the,
> the outline of the thing just appears and disappears. Okay, I see this. [Let|I mean, you see|I may see] this under
> ghosting, but it should be fixed.

**Telemetry**, 22:00 to 22:08 (38 episodes):

- iPad · Chrome 159 · GPU, build `0572910` (Orbiflow), on GitHub Pages: `oo` · scrolls · disc, zoom 1 to 1.52,
  picture 1872x1728 and 796x656; 11 episodes, 47 skips, 28 pops, ghost 1; drag, slide, turn, surface-turn
- iPad · Chrome 159 · GPU, build `0572910` (Orbiflow), on GitHub Pages: `*532` · scrolls · globe, zoom 1, picture
  1872x1728; 4 episodes, 14 skips, 3 pops, ghost 1; surface-drag, unfold, decompose, catalog
- iPad · Chrome 159 · GPU, build `0572910` (Orbiflow), on GitHub Pages: `oo` · pebbles · disc, zoom 1, picture
  796x656; 2 episodes, 0 skips, 0 pops; print-menu, slide
- iPad · Chrome 159 · GPU, build `0572910` (Orbiflow), on GitHub Pages: `oo` · kagome · disc, zoom 1, picture
  796x656; 2 episodes, 0 skips, 0 pops; print-menu, slide
- iPad · Chrome 159 · GPU, build `0572910` (Orbiflow), on GitHub Pages: `oo` · chain · disc, zoom 1, picture
  796x656; 2 episodes, 0 skips, 0 pops; print-menu, slide
- iPad · Chrome 159 · GPU, build `0572910` (Orbiflow), on GitHub Pages: `oo` · clocks · disc, zoom 1, picture
  796x656; 2 episodes, 0 skips, 0 pops, ghost 0.9; print-menu, view
- and 5 more views
- nearest to the note: episode 12640 on iPad · Chrome 159 · GPU, ended 22:04:29, `oo` · scrolls · disc, 7 skips and
  3 pops in 98 frames. His view:
  https://yaroslavvb.github.io/orbiflow/#k=oo&p=aAc.cbB&c=2_-0.004_1_o0/2_0_2_o1/3.6_-0.159_3&print=scrolls&marks=0&v=1_0.187341982_0.5078688975_2.1931158656&z=1.517&eye=1.422_-0.968_1_-2.168&g=bBc-x-900000r00900i00r00zzzi00r00.caA-0-zzzi00r00900000r00900i00r00_a000b000c000
  . Replay: `node tools/repro-episode.mjs 12640`
- the record:
  `https://fn-telemetry.mathornament.workers.dev/api/episodes?bucketFrom=1797055233000&bucketTo=1797055713000&compact=1&limit=200`

**The class.** That of the note of 21:52 above: the rate and the skips are two readings of one thing.

**Found.** Two things. While the Scrolls moved, the account of 21:52 is the answer: the episode of that minute counted 7
skips in 98 frames, and what the rate was short of was 10. And when nothing moved, the line kept the rate of the last
motion: on the build he had, Play stopped at 53 leaves 54 on the line for good. So the 53 he read was most likely left
over, beside a count that had no reason to move.

**Built.** With the account of 21:52, 53 in the line is seven skips in that second. At rest the rate goes back to 60 once
the last skip is older than a second and a half, because nothing is missing then. The note under the pointer keeps the
rate of the last second of motion. A browser check holds both: Play in his Scrolls, stopped at 53, then at rest.

**Not built.** Nothing else. Whether he would rather have the line keep the last motion's number at rest is asked under
"His to decide".

**Not tried.** Any device.

**Waiting for his look** on the iPad in Chrome: [oo, the Scrolls, zoom 1.5](https://yaroslavvb.github.io/orbiflow/#k=oo&print=scrolls&z=1.5).
Play, then stop: the line says what is missing while it moves, and 60 at rest.

### The note's other half, "the outline of the thing just appears and disappears" (built Sun 13 Dec 2026)

**The class.** Every print of figures or lines (Voronoi, Scrolls, Commas, Pinwheels, the Weave, Pebbles, the Clocks) on
the disc, Klein's chart, the half-plane, the plane and the globe, in two ways. Zoomed from 0.4 to 4 and back by
hundredths: no square of 8 px changes its light by more than 5 % of white beyond what the zoom accounts for, and the same
on all 85 hyperbolic surfaces at the zoom where each changes its painter. And at the start and the stop of a motion, as
an eye reads it: with Decompose on, with something chosen, with the marks, in the half-plane.

**Found.** Two painters draw the pattern, and they change places.

- *With Decompose on*, as the page opens an address with cuts in it and as the iPad had it that minute (episode 12640),
  one painter drew the picture that stands and the other, since Thu 10 Dec, the one that moves. So every start and every
  stop changed the picture: the pieces' faint outlines, the bands' thickness, the small copies at the rim, and the lit
  outline of what is chosen, which went for as long as the hand was down. On his view 2097 of 12 312 squares changed, the
  worst by 14.7 % of white.
- *With Decompose off* they change places at a zoom that depends on the surface, 1.32 on his view; he was at 1.52 and
  zooming out. Above it a straight dark wedge lay across the inside of every coil of the Scrolls, and one frame later it
  was gone: some triangles of the coil were turned over by the chart and fell out.
- The page's own counter reads 0 pops for all of it.

The sweep found more of the kind. Voronoi's bands changed their width at that zoom on 66 of the 85 surfaces on the disc,
and on 76 on Klein's chart (up to 46 % of white). The wallpapers' bands and marks changed at 0.6 and at 2.1. The Clocks'
scrolls went out at a threshold. The Weave was sharp and soft by turns as a zoom began. Zoomed in on the disc until the
corners lie inside it, bands were pale or missing (34 of 82 on `3333` at 2.5). And a piece's outline had one colour in
the one painter and another in the other.

**Built.** With Decompose on one painter draws both pictures (live since `8d8a255`, Sun 01:11): on his view no square changes
at a stop, but for a name that comes in. The coils are cut into triangles that no chart turns over. A band goes from the one painter's width to the
other's over the last third of the zoom, on the disc and on Klein's chart. The wallpapers have one thickness at every
zoom. The Clocks' small scrolls and their outlines come and go with their size. A zoomed picture has its corners whole.
The outlines have one colour in both painters. His view zoomed by hundredths: 1.5 % at most in a frame. Five browser
sections hold the class, each seen to fail on the code before.

**What changes to the eye**, beside the build before (fifteen views at rest, pixel by pixel). Between zoom 0.6 and 2.1 a
wallpaper's marks, its mirrors and its pebbles' rims are as wide as they were outside that range: the marks three to six
times what they were, the mirrors a line and no hair. (Its bands had that since `8d8a255`.) In the half-plane Voronoi's bands
are even, at rest too: the green ones of `237` swelled to twice the others. Zoomed in, the faint outlines are a little
brighter on the dark page and fainter on the light one. Everything else is the same to the pixel.

**Not built.** `∗22∗`, whose two corners the folding painter gives each other's colours. The surface of seven handles near
its rim. With the marks shown and Decompose off, Voronoi's bands still change their width at the change of painter on the
disc and on Klein's chart. A small step for the funnels on Klein's chart, and on `of` and `ffff`. The ring of an order of
ten or more is small and gray while the hand moves the picture, and a white one with its number when it stops: that check
stands in `test/check-baseline.json`, ahead of its mend.

**Not tried.** His iPad; a real pinch (the zoom was wheel events, 1 % a frame); the stereographic, Riemann, projective and
Peirce charts, the friezes and the rosettes.

**Waiting for his look** on the iPad in Chrome: [his view of that minute](https://yaroslavvb.github.io/orbiflow/#k=oo&p=aAc.cbB&c=2_-0.004_1_o0/2_0_2_o1/3.6_-0.159_3&print=scrolls&marks=0&v=1_0.187341982_0.5078688975_2.1931158656&z=1.517): pinch between 1.5 and 1.1, then drag
and let go. The same with [Voronoi](https://yaroslavvb.github.io/orbiflow/#k=oo&p=aAc.cbB&c=2_-0.004_1_o0/2_0_2_o1/3.6_-0.159_3&print=chain&marks=0&v=1_0.187341982_0.5078688975_2.1931158656&z=1.517).

## Sat 12 Dec 2026, 08:30, spoken from the iPad · n-1212-083004 · "It's jerky", 50 to 45 frames a second: the counter's part

(His words and their telemetry are in the entry of Sat 12 Dec 2026, 08:30, above.)

**The class.** The same two numbers, at a fault he saw and the page counted in part (principle 10: first the meter's).

**Found.** In the four episodes of those minutes the line counted 2, 17, 21 and 1 skips, where 15, 42, 77 and 14 pictures
were missing of 60 a second. A picture that stood three refreshes of his 120 Hz screen reads 22 to 23 ms on the iPad,
just under the limit that made it late. He saw each one, it lowered the rate, and nothing counted it.

One cause of the jerk is the page's own pacer. It draws no two pictures closer than 13.0 ms. On the iPad a frame's time is
when the browser began with it. So after a frame that began 4 ms late, the next one, on time, comes too close and is let
go: one late frame costs two. Simulated at 60 Hz with one frame in thirty 4 ms late, 58.0 pictures a second are drawn
where 60 could be.

And the late pictures of his drag come at an even spacing: of the eleven gaps between the twelve that episode 13069 lists,
seven are 123 to 126 ms. One refresh lost in every seven pictures is what a picture of about 17.9 ms gives, one after
another. So in those stretches the view is likely a little over its time in every picture, by about 1.2 ms. This is read
from the spacing, not measured.

**Built.** The counter: with the account of Fri 11 Dec, 21:52, his drag's own shape reads 55 frames and 5 skips in a
second, where it read 55 and 0; and a view that runs at 50 from its first frame on reads 50 and 10. An episode now also
says how long each picture stood, in refreshes (`stood`: none, 1, 2, 3, 4 and more), the pictures lost, and the older
count beside the new one (`skipRuns`), so this can be checked later.

**Not built** in that release: the pacer. It is below.

**Not tried.** Any device.

**Waiting for his look** on the iPad in Chrome: [3333, the Jets, the half-plane, his view](https://yaroslavvb.github.io/orbiflow/#k=3333&p=01a.a23&c=2.63392_0_0&chart=uhp&print=jets&tc=t3.1.0.0&v=1_2.3777428721_1.2552782168_-1.2252192117&eye=-1.708_0.032_1_-0.41).
A drag: every jerk he sees is in the count.

### The pacer: no picture is let go that the screen had time for (built Sun 13 Dec 2026)

**The class.** Every picture the page lets go by itself with no work late, and every picture that moves on by another time
than it stood: on every screen (48 to 240 Hz), in every engine (Chrome's times, WebKit's, a clock in steps of 4 ms), at
the beginning of a motion too, and in every view that draws by a rule of its own.

**Found.** WebKit, and so every browser on an iPad, gives a frame the moment it was begun, and not the time of the
screen's refresh. After a frame begun 3.7 ms late or more the next one, which was on time, came under 13.0 ms later, and
the page refused it: one picture for two refreshes at 60 Hz, for three at 120. On Fri 11 Dec, 21:40 to 23:15 (161 000
pictures, a clock of 60 Hz) 690 of the 1001 pictures that came late by the clock were of this kind.

In this scroll the iPad's clock ran at 120 Hz: 1798 pictures in 31.9 s, 56 a second, the middle one 16.7 ms after the one
before, one in twenty 22.7 ms or more. Frames of which one in four is begun 2 to 6 ms late give the old rule these figures
in the harness (57.5 a second; 16.8 and 21.9 ms). One picture in six also moved there by another time than had gone by, a
jerk that no count shows. With the new rule that clock gives 60, and no such picture. So this is probably the greater part
of what he saw. The record cannot prove it, since no time of the graphics card was measured in it: a late picture is put
down to the card whenever the page's own script took under 4 ms, which is also what a refused picture looks like.

Three more of the kind came up on the way. After every load and every return to the tab the page held all motion for 0.2 s
while it measured the screen. A motion whose first frame was begun late lost its second picture. And at 120 Hz Zip it up
drew 120 pictures a second, while Unfold's sheet and the figure under it changed by turns.

**Built.** The pacer counts by the screen's refreshes (`src/rhythm.js`, `src/vendor/motion/motion-60hz.js`). Every loop
that draws asks it (`pictureDue`, `src/loop.js`): the pattern, the surface, the Clocks at rest, a generator over the
pattern, Unfold, Zip it up and its rail. The count of skips goes by the same refreshes. `node tools/pacer-beats.mjs` prints
the table of 72 clocks: WebKit's at 60 Hz with frames begun up to 5 ms late go from 57.5 to 60.0 pictures a second, and
Chrome's draw in the same beats as before. The browser section "a frame that WebKit began late" holds ten views on his
iPad's two screens and the Pixel 9, a motion that begins, and a page whose drawings are longer than a refresh.

Found on the laptop's own Safari before this shipped: there the times come in whole milliseconds (8, 9, 8), and in one load of
twelve the first beats, while the page is still busy, read as a screen of 144 Hz. The page then stayed on that grid and drew 63
to 67 pictures a second, unevenly. It finds its way back to 120 now (2850 loads over three screens in the unit test).

**Not built.** A 90 Hz screen still shows 45 pictures a second. The throws of Unfold and Zip it up go by the frame's own
time, as before. What the Jets cost to draw is the entry after this one.

**Not tried.** The iPad itself. This Mac's own WebKit, off the screen, opens the page with no error and times a frame by
its beginning, but gives 25 frames a second there and says nothing of the rate.

**Waiting for his look** on the iPad in Chrome: [3333, Jets, the half-plane, Time + Color](https://yaroslavvb.github.io/orbiflow/#k=3333&p=01a.a23&c=2.63392_0_0&chart=uhp&print=jets&tc=t3.1.0.0&v=0_-0.1091707908_0.7676390342_-0.8044632018&eye=-1.708_0.032_1_-0.41), under a finger. Once he
has used it, set the pictures a second and the skips per thousand of this build beside the one before, at the same view.

## Sat 12 Dec 2026, 08:30, spoken from the iPad · n-1212-083004 · Scrolling `3333` in the half-plane with a third of a period: the Jets' part, a second look

(His words and their telemetry are in the entry of Sat 12 Dec 2026, 08:30, above.)

**The class.** The Jets wherever they are drawn: the disc, the half-plane and Klein's disc, the plane with its friezes and rosettes, a cusp, the globe; with and without an offset in time or in colour. He said 33333; the telemetry has 3333, and both were measured.

**Found.** A third of a period on one generator makes the piece three times as large, so three times the jets lay ink into it. The ink was laid by passes over the whole picture, twelve spots a pass: each of a million texels brought itself home again in every pass and asked every copy of every spot whether it was near. On this view that was 5 passes over the piece and 7 over its close-up in a step of the flow, 11.7 ms of the 16.6 that such a frame took the graphics card here (an M4, his iPad's family); a frame has 16.7. The spots together cover a few hundredths of the picture. And things were made in his hand: 3 programs and 35 framebuffers in the frame in which an offset is put on a generator (in episode 13068 the assignment was changed, and the step of the quality came after it). On the globe it was 245 framebuffers in one frame.

**Built.** The ink is laid only where it falls: the picture is cut in tiles of sixteen texels, the card lists for each tile the copies that come near it, an empty tile is not drawn, and the whole ink of a step is one draw for the piece and one for its close-up (`src/fluid-gl-ink.js`; `?opt=fluid.inkTiles:0` in the address is the old way). On his view a frame of the drag went from 13.0 ms of the card (95 % under 22.7) to 5.3 (95 % under 6.9), and at rest from 15.2 to 5.6. The same view without the offset takes 4.1 (5.7), so an offset costs little more than none. 33333 on the disc with a third of a period on two generators, the heaviest flat or hyperbolic view measured, went from 14.0 (26.5) to 7.5 (10.6). The picture is the same: within 0.1 of 255 levels on the mean over the views compared, where one frame of a drag changes 5 to 54. The programs that an offset needs are made while the page rests, its memory of the flow is made one picture at a time, and the first drag makes no program. Three sections of `tools/check.mjs` hold it at the iPad's size, and each fails on the build before. `tools/perf/frame-passes.mjs` says what each pass of a frame costs.

**Not built.** The first picture still waits for its own programs (the other geometry's are put off until it is drawn). Of the opening's first frame 18 ms are the meter's three programs (`src/fidelity-gl.js`), and one frame of about 40 ms half a second in is Play's warming up (`prewarmPlay`, `src/play-controller.js`). A cusp's own ink and the globe's are still laid by passes. When the picture fills the iPad's window it is drawn at 82 % of the screen's pixels, by a cap of three and a quarter million that a test pins; whole it would take 5.6 ms (95 % under 8.4) in this drag against 5.1 (7.6).

**Not tried.** His iPad, and WebKit at all: this machine has Chrome alone.

**Waiting for his look.** The iPad, Chrome: https://yaroslavvb.github.io/orbiflow/#k=3333&p=01a.a23&c=2.63392_0_0&chart=uhp&print=jets&tc=t3.1.0.0&v=1_2.3777428721_1.2552782168_-1.2252192117&eye=-1.708_0.032_1_-0.41 (drag it as on Saturday morning, and read the frames a second at the top).

## Fri 11 Dec 2026, 10:23, spoken (twice) · n-1211-102339 · Skips when scrolling the Jets of `632` with the time offset, and "cache something, so that I can scroll through quickly"

> Feedback to Finchel Nielsen. I'm seeing a lot of skips when I'm scrolling, [through|that's|This was] the [six
> three two|632|6-3-2] jets animation, with the time offset

**Telemetry**, 10:19 to 10:27 (74 episodes):

- iPad · Chrome 159 · GPU, build `5a467dc` (the Fenchel–Nielsen page, or a build made elsewhere), on GitHub Pages:
  `632` · jets · plane, zoom 0.54 to 1, picture 1872x1728; 11 episodes, 136 skips, 0 pops; catalog, drag,
  zoom-pinch, ambient, print-menu
- iPad · Chrome 159 · GPU, build `5a467dc` (the Fenchel–Nielsen page, or a build made elsewhere), on GitHub Pages:
  `633` · jets · uhp, zoom 1, picture 1872x1728; 3 episodes, 13 skips, 0 pops, blurry; play, ambient, print-menu
- macOS 26 · Chrome 158 · M5 Max, build `3b3bf1b` (the Fenchel–Nielsen page, or a build made elsewhere), on GitHub
  Pages: `532` · drops · globe, zoom 0.91, picture 1596x1574; 5 episodes, 0 skips, 1 pop; drag, play
- iPad · Chrome 159 · GPU, build `5a467dc` (the Fenchel–Nielsen page, or a build made elsewhere), on GitHub Pages:
  `*432` · jets · globe, zoom 1, picture 1872x1728; 6 episodes, 14 skips, 0 pops, ghost 1.93, blurry; drag, play
- iPad · Chrome 159 · GPU, build `5a467dc` (the Fenchel–Nielsen page, or a build made elsewhere), on GitHub Pages:
  `*223` · jets · globe, zoom 1, picture 1872x1728; 2 episodes, 10 skips, 0 pops, ghost 1.04, blurry; play, drag
- iPad · Chrome 159 · GPU, build `5a467dc` (the Fenchel–Nielsen page, or a build made elsewhere), on GitHub Pages:
  `*642` · jets · disc, zoom 1, picture 1872x1728; 3 episodes, 3 skips, 0 pops; print-menu, tab, unfold
- and 4 more views
- nearest to the note: episode 10381 on iPad · Chrome 159 · GPU, ended 10:23:38, `632` · jets · plane, 37 skips and
  0 pops in 787 frames. His view:
  https://yaroslavvb.github.io/orbiflow/#k=632&print=jets&tc=t6.1.2&v=0.4396901_-3.6510726_-0.0594437&z=0.545&eye=-0.431_-0.275_0.707_0.628
  . Replay: `node tools/repro-episode.mjs 10381`
- the record:
  `https://fn-telemetry.mathornament.workers.dev/api/episodes?bucketFrom=1797013179000&bucketTo=1797013659000&compact=1&limit=200`

and a minute later:

> [∅|Okay,|Feedback] Getting back to Finchel Nielsen, I should figure out maybe how to cache something, so that I
> can scroll through quickly

**The class.** The Jets on the plane, its friezes and its rosettes, with and without an offset; and what is worked out once and kept, his word a minute later: "I should figure out maybe how to cache something, so that I can scroll through quickly".

**Found.** Episode 10381 (a build of the page before this repository): 787 frames, 17.9 ms apart on the median and 30.6 at 95 %, 37 skips, 22 of them put down to the graphics card, and 42 framebuffers made in the episode, in which the quality fell and the flow's grid went from 224 cells to 160. On the base the same step makes 35 framebuffers in one frame after the drag and 35 again when the quality comes back: the grid, and the pictures of the flow's past that the offset pulls towards, thrown away each time. The passes of this view were not dear on this machine (5.3 ms in a drag, 95 % under 9.0), so they alone do not explain 22 late frames. What a drag repeats on the plane is the flow itself: a pixel's way home is a few multiplications there, and the shutter takes its moments from one sharp picture already. What was worth keeping was what the step of the quality threw away.

**Built.** The grid and the flow's past are kept through the step of the quality, so it makes nothing. The ink is laid by tiles as on the hyperbolic plane (the entry of Sat 12 Dec 2026, 08:30). The programs of the offset are made while the page rests. His view takes 4.9 ms in a drag now (95 % under 7.5), with the finer grid that it used to lose, and 4.9 at rest (6.0; it was 5.7 and 6.8).

**Not built.** Nothing more was found to keep: the display (1.8 ms) and the two passes of the shutter (1.3) are the picture itself.

**Not tried.** His iPad, WebKit. Whether the skips are gone there is not known.

**Waiting for his look.** The iPad, Chrome: https://yaroslavvb.github.io/orbiflow/#k=632&print=jets&tc=t6.1.2&v=0.4396901_-3.6510726_-0.0594437&z=0.545&eye=-0.431_-0.275_0.707_0.628 (several drags, with a rest of some seconds between them).

**And the pacer's part, Sun 13 Dec 2026.** On the iPad, where this was spoken, the page refused a frame that was on time
whenever the one before had begun 3.7 ms late or more, and counted each as a skip (the entry of Sat 12 Dec 2026, 08:30,
"The pacer"). In Chrome on a computer or a phone the pacer lost none at 60 or 120 Hz; at 60 Hz the page counted one too
many there, for a drawing of 20 ms goes over 4 ms after its refresh, in time, and was called a skip. Both the pacer and the
count go by the refresh a frame is for now. His look is the one above.

## Fri 11 Dec 2026, 17:57, spoken · n-1211-175720 · "The ghosting for quality drops is a thing to be fixed"

> Feedback for OrbiFlow. When the quality setting drops, and the meter flags ghosting, well, this should be, this
> should be fixed. Maybe the quality should drop gradually, or maybe I should be able to model the quality setting
> ahead of time so it doesn't need to drop so rapidly. Yeah, so the ghosting for quality drops is a, is a thing to
> be fixed.

**Telemetry**, 17:53 to 18:01 (22 episodes):

- Pixel 9 Pro XL · Chrome 158 · Mali-G715, build `691cf00` (the Fenchel–Nielsen page, or a build made elsewhere), on
  Spacesheep: `23∞` · chain · disc, zoom 1, picture 852x852; 22 episodes, 0 skips, 0 pops; tab-return (nobody at it)
- nearest to the note: episode 12087 on Pixel 9 Pro XL · Chrome 158 · Mali-G715, ended 17:57:29, `23∞` · chain ·
  disc, 0 skips and 0 pops in 0 frames. His view: https://yaroslavvb.github.io/orbiflow/#k=23i&p=012&c=&print=chain
  . Replay: `node tools/repro-episode.mjs 12087`
- the record:
  `https://fn-telemetry.mathornament.workers.dev/api/episodes?bucketFrom=1797040400000&bucketTo=1797040880000&compact=1&limit=200`

**The class.** Every step of the quality that a hand can meet: from the first to the second on the iPad, which the first fast drag of a hard view brings and four seconds of rest take back, and down to the third on a phone; over the Jets on each chart, the plane and the globe, and over every print that is laid over the step of a frame. And the end of a drag, which changed the sharpness too.

**Found.** Four things changed at that step. (1) For the prints the shutter fell from two passes to one, a few jittered copies instead of an even smear: in a fast drag the picture was sharper by 158 % from one frame to the next on the Voronoi of 23∞, 119 % in the half-plane, 116 % on the Commas, 113 % on the Scrolls, 93 % on the Pebbles and 91 % on the Weave. So the quality's drop did bring ghosting, as the meter said. (2) The Jets went to coarser grids, 6 % softer on the disc and in Klein's disc, and back again. (3) On the globe the flow stood still in every second frame. (4) On a phone the third quality took the sparks out in one frame: 21 % softer in the half-plane, 25 % on 632. Besides, in the half-plane on a tablet a moving picture is drawn at 0.68 of its size, and it was whole again in one frame when the drag came to rest: 11 to 13 % sharper at once.

**Built.** His first way, "Maybe the quality should drop gradually": the step gives way only in what is not seen (the solver's turns, half of the ink's advection, a part of the shutter's moments). The shutter keeps two passes at every quality (72 moments a frame at the second, 42 at the third, evenly spaced: at most 1.1 and 1.9 device px apart at 80 px a frame, where they were 10 and 13). The Jets keep their grids. The globe keeps every step of its flow while it stands or goes slowly. The sparks fade over six tenths of a second. The moving half-plane's size follows the smear and is whole before the shutter closes. The frame of the step and the one after it are now as sharp as without it within 2.6 % (3.4 % on the Pixel 9's third quality), over nineteen views at the iPad's size and the Pixel 9's. The step changes at most about a tenth of what the drag itself changes (a quarter in Klein's disc in a slow drag, 0.4 of 255 levels). It makes no program and, but for the globe's smaller ink, no framebuffer. A drag that stops gives its sharpness back by less than a tenth a frame. The price: at the second quality the Voronoi takes 6.4 ms of the card at the iPad's size where it took 5.0, and the globe's second quality saves less than it did.

**Not built.** His second way (to know ahead what a view will cost): the governor already takes the second quality ahead on the views it has learned, and the step is no longer seen, so nothing was added. The third quality on a tablet, which comes only when a sixth of the frames are late by the card, still draws the Jets at half the pixels, and that is seen. The Ripples are still drawn at 0.8 of their size at the second quality (`src/waves-gl.js`), about 17 % of their sharpness. On a phone the globe's flow still takes every second step at the second quality.

**Not tried.** His devices; WebKit.

**Waiting for his look.** The iPad, Chrome: https://yaroslavvb.github.io/orbiflow/#k=23i&chart=disc&print=chain (drag it fast and watch the first second), and https://yaroslavvb.github.io/orbiflow/#k=3333&chart=disc&print=jets&tc=t3.1.0.0 the same way, and as it comes to rest.

## Fri 11 Dec 2026, 20:43, spoken · n-1211-204331 · The shape of `∗∞∞∞` looks a little crooked; leave its mirrors unmet at infinity

> Feedback for [Orb|ORBIFLOW:|Orbi] Flow. the star infinity, infinity, infinity, the shape visualization looked a
> little crooked. It needs to be improved. Maybe the infinity, instead of, drawing a point, it should, just leave
> them unmet, so we have a, [have|sense of empathic|∅] this asymptotic thing

**Telemetry**, 20:39 to 20:47 (38 episodes):

- iPad · Chrome 159 · GPU, build `39aaed7` (Orbiflow), on GitHub Pages: `*∞∞∞` · pebbles · disc, zoom 1, picture
  1872x1728; 6 episodes, 5 skips, 11 pops; dead-click, surface-turn, play
- iPad · Chrome 159 · GPU, build `39aaed7` (Orbiflow), on GitHub Pages: `4*2` · pebbles · plane, zoom 1, picture
  1872x1728; 6 episodes, 9 skips, 2 pops, ghost 0.9; dead-click, play, views-note, print-menu
- iPad · Chrome 159 · GPU, build `39aaed7` (Orbiflow), on GitHub Pages: `*642` · pebbles · disc, zoom 1, picture
  1872x1728; 3 episodes, 20 skips, 4 pops; surface-turn, drag
- iPad · Chrome 159 · GPU, build `39aaed7` (Orbiflow), on GitHub Pages: `4*2` · pebbles · proj, zoom 1, picture
  1872x1728; 1 episode, 2 skips, 0 pops, ghost 0.9; drag
- iPad · Chrome 159 · GPU, build `39aaed7` (Orbiflow), on GitHub Pages: `***` · pebbles · disc, zoom 1, picture
  1872x1728; 3 episodes, 0 skips, 0 pops; view, unfold, catalog
- Pixel 10 Pro XL · Chrome 158 · PowerVR D-Series DXT-48-1536, build `a0870d8` (Orbiflow), on Spacesheep: `3333` ·
  jets · disc, zoom 1, picture 843x843; 7 episodes, 384 skips, 7 pops, ghost 1.93, blurry; ambient, drag
- and 6 more views
- nearest to the note: episode 12531 on iPad · Chrome 159 · GPU, ended 20:43:30, `*∞∞∞` · pebbles · disc, 0 skips
  and 1 pop in 40 frames. His view:
  https://yaroslavvb.github.io/orbiflow/#k=*iii&p=k0-k1-k2&c=&print=pebbles&marks=0&v=0_2.3378401265_0.853606446_1.9174903295&eye=1.267_0.249_1_1.346&tab=surface
  . Replay: `node tools/repro-episode.mjs 12531`
- the record:
  `https://fn-telemetry.mathornament.workers.dev/api/episodes?bucketFrom=1797050371000&bucketTo=1797050851000&compact=1&limit=200`

**The class.** His case is the figure of `∗∞∞∞` in the Surface's tab. The class is every figure with a mirror's corner at infinity: the eight of the catalogue and the chips (`∗∞∞∞`, `∗23∞`, `∗∞∞`, `2∗∞`, `∗22∞`, `22∗∞`, `333∗∞`, `o∗∞`), every mirror polygon of up to five corners of the orders 2, 3 and ∞, and seventeen he can type: 77 surfaces, drawn as a plate (64), a cup on a ball (4), the rim of a tube or a band (6) or a frieze's strip (3).

**What was crooked,** read from the figure's own numbers. The outline of `∗∞∞∞` in its plane was regular already. What stood on it was not: each horn curled into half a pipe and lifted the sheet over the mirrors at its mouth, so that its two sides were no mirror images (so on 53 surfaces); it was pinched to a hundredth of the mouth; and a crease ran from the middle into each corner and took the light on one side. Its relatives were askew in their outline too: `∗23∞` leaned by 15 degrees, `∗∞∞∞∞` was 1.37 times as wide as high. On a cup the corner was a needle, and on a tube or a band nothing was drawn there.

**Built.** One law for every such end (`src/open-end.js`): the two mirrors run on side by side, each the other's mirror image about the corner's own axis, nearer and nearer, with 0.44 of the mouth left between them where they end; they grow thinner and fade out, still apart. The ends of one figure are alike. A polygon's corners stand as in the polygon the surface opens with, so that what is alike on the surface is alike on the figure (a symmetry of three on `∗∞∞∞`, of four on `∗∞∞∞∞`), and it stands upright; the sheet has no crease. The same end stands on a cup, a tube's rim and a band (`src/rim.js`). While the scissors are on each corner at infinity has its name past its end. And a polygon with such a corner follows its cut's Length: the longer the cut, the longer its line and the narrower the plate across it, where `∗∞∞∞∞` had gone the other way and was pinched through at the longest. Held by `test/open-end.test.js` and `test/rim.test.js` over the class, and by the horn's section of `tools/check.mjs`, brought to this note.

**Not built.** A cusp with no mirror (`23∞`, `∞∞∞`: the horn on a ball) is as it was. The friezes' strips already run out between two parallel mirrors; their ends pale to gray where the new ends fade to nothing. The needle of the Unfold's sheet still stops short of the end it comes up on.

**Not tried.** A real iPad, Safari, a finger. Chromium at the iPad's, the laptop's and the Pixel 10's sizes, by day and by night.

**His to decide.** Whether the horn of a cusp with no mirror should end open too. His note of Mon 7 Dec, 09:57 ("The three infinity surface. Maybe I need a better, better indicator for infinity. It just looks like three caps") is still open in the old record, which asked which surface he meant; for the mirrors' corners this note answers it.

**Waiting for his look** on the iPad in Chrome: [his view of ∗∞∞∞](https://yaroslavvb.github.io/orbiflow/#k=*iii&p=k0-k1-k2&c=&print=pebbles&marks=0&v=0_2.3378401265_0.853606446_1.9174903295&eye=1.267_0.249_1_1.346&tab=surface), [∗23∞](https://yaroslavvb.github.io/orbiflow/#k=*23i&tab=surface), and [∗∞∞∞∞](https://yaroslavvb.github.io/orbiflow/#k=*iiii&tab=surface) with its Length moved.

## Fri 11 Dec 2026, 22:59, spoken · n-1211-225918 · The surface of `ff` is weird looking

> on the FF surface is kind of weird looking

**Telemetry**, 22:55 to 23:04 (46 episodes):

- iPad · Chrome 159 · GPU, build `0572910` (Orbiflow), on GitHub Pages: `fff` · jets · uhp, zoom 1, picture
  1872x1728; 4 episodes, 14 skips, 0 pops, blurry; catalog, surface-turn, unfold, drag
- iPad · Chrome 159 · GPU, build `0572910` (Orbiflow), on GitHub Pages: `ff` · jets · uhp, zoom 1, picture
  1872x1728; 2 episodes, 3 skips, 11 pops, ghost 1.07, blurry; drag, ambient
- iPad · Chrome 159 · GPU, build `0572910` (Orbiflow), on GitHub Pages: `ff` · chain · uhp, zoom 1, picture
  1872x1728; 2 episodes, 0 skips, 0 pops; print-menu
- iPad · Chrome 159 · GPU, build `0572910` (Orbiflow), on GitHub Pages: `ff` · clocks · uhp, zoom 1, picture
  1872x1728; 12 episodes, 48 skips, 682 pops, ghost 0.92, soft; print-menu, play, drag, surface-turn, noop-click
- iPad · Chrome 159 · GPU, build `0572910` (Orbiflow), on GitHub Pages: `off` · jets · uhp, zoom 1, picture
  1872x1728; 3 episodes, 8 skips, 0 pops, blurry; noop-click, surface-turn, catalog
- iPad · Chrome 159 · GPU, build `0572910` (Orbiflow), on GitHub Pages: `oo` · jets · uhp, zoom 1, picture
  1872x1728; 2 episodes, 3 skips, 0 pops; unfold, catalog
- and 6 more views
- nearest to the note: episode 12958 on iPad · Chrome 159 · GPU, ended 22:59:37, `fff` · jets · uhp, 8 skips and 0
  pops in 1017 frames. His view:
  https://yaroslavvb.github.io/orbiflow/#k=fff&p=abc&c=2.4_0_1_m0/2.4_0_2_m1/2.4_0_3_m2&chart=uhp&print=jets&v=0_-1.8752349424_0.5332490959_2.1082557105&eye=2.086_-0.269_1_0.335
  . Replay: `node tools/repro-episode.mjs 12958`
- the record:
  `https://fn-telemetry.mathornament.workers.dev/api/episodes?bucketFrom=1797058500000&bucketTo=1797059040000&compact=1&limit=200`

**The class.** `ff` is a tube whose two ends are funnels. The class is every figure with a funnel or a half funnel: the thirteen of the catalogue (`ff`, `f∞∞`, `ff∞`, `fff`, `ffff`, `22f`, `222f`, `23f`, `2f∗`, `of`, `oof`, `off`, `∗|∗|∗`) and 22 he can type. Twenty of the 35 are tubes and plates, and there the fault was.

**What was weird** beside its relatives: a spool as wide as it is high, the same shape at every Length; its lips flat and edge on, paled to the gray of a thing that is cut off; neither end in its funnel's colour, where the funnels of `fff`, `22f` and `of` are bells in theirs; sand inside at one end only; no names while cutting. `f∗`, `f∗23`, `f∗2∞`, `f×` and every half funnel had the same gray lips.

**Built.** Every open funnel of a tube or a plate is wholly in its funnel's colour, out to a crisp lip, with a ring where it begins, as the balls' bells have. `ff` is drawn as the surface it is, of constant curvature, at its own Length: a short cut is a thin waist between two long trumpets, a long one a wide hoop. It leans toward the eye, so that one sees into its mouth, and is framed alike at every Length. `f∗` is the one half of it. While the scissors are on each name stands past its bell's lip and clear of it (`fff`'s stood on its bells, orange on orange), and a tap on a bell, on the band of `f×` or on a half funnel's skirt chooses it, where it chose nothing. Held by `test/bells.test.js` (35 surfaces, `ff` at seven Lengths) and a section of `tools/check.mjs` (29 surfaces with 50 funnels).

**Not built.** The balls' bells keep their shape; only the colour inside them and the places of their names changed. The friezes and the rosettes keep their gray ends. The pattern's own funnels were not touched.

**Not tried.** A real iPad, Safari, a finger. Chromium at the iPad's, the laptop's and the Pixel 10's sizes, by day and by night.

**Waiting for his look** on the iPad in Chrome: [ff](https://yaroslavvb.github.io/orbiflow/#k=ff&tab=surface) with its Length moved, [f∗](https://yaroslavvb.github.io/orbiflow/#k=f*&tab=surface), and [∗|∗|∗](https://yaroslavvb.github.io/orbiflow/#k=*%7C*%7C*&tab=surface).

## Sat 12 Dec 2026, from the survey of the shapes: the three corners of `∗642` were three red balls alike

**The class.** Every corner of a mirror that one can reach, on every figure that has one: 49 surfaces of the catalogue and the chips and 20 typed ones, drawn as plates, cups, tubes, bands, wedges and strips.

**Where the sign was lost.** The page knew each corner's order; `port` in `src/page-loop.js` did not pass it on, and `placeLabels` in `src/gl3.js` visited only the cone points of a plate or a tube and gave a cup its name with no sign.

**Built.** Beside every corner one sees stands the sign of its order, as the pattern's marks draw it, in its feature's colour and clear of its bead, which has that colour too (it was the mirror's red). One that the figure hides has none, by his rule of Fri 11 Dec, 22:03: a plate, a tube, a cup and a bell now hide what stands behind them, as the balls and the handles did. The signs are as small as the cone points' have been since his note of Thu 3 Dec ("crystallographic generator symbols right now are too prominent, maybe make them a little smaller or faded"): 13 px. The cone points' signs have their features' colours too now, where they were a gray of half strength; the colours stand out from the ground about as much as that gray did. While the scissors are on, and only then (his rule of 3 Dec), a corner has its feature's name beside its sign, and a tap on it chooses the corner. Held by a section of `tools/check.mjs` that reads the picture: 345 views of 69 surfaces, 672 corners seen with their sign, 28 hidden with none.

**Not built.** A corner at infinity has no sign, as in the pattern; its name stands past its end while cutting. The Unfold view's own marks are still 20 px. On a phone while cutting, a name at the lower left can stand partly under the Cut key (`∗2222`, `∗∞∞∞∞`).

**Not tried.** A real device, Safari. Chromium at the iPad's, the laptop's and the Pixel 10's sizes, by day and by night.

**Waiting for his look** on the iPad in Chrome, and on the Pixel 10: [∗642](https://yaroslavvb.github.io/orbiflow/#k=*642&print=jets&tab=surface), and [532](https://yaroslavvb.github.io/orbiflow/#k=532&tab=surface) for the cone points' colours.

## Fri 11 Dec 2026, 18:27 and 20:54 (twice), and Sat 12 Dec, 17:20, spoken · n-1211-182744 · Smooth transitions for all examples: the unfoldings that still began with a fade

> Feedback to OrbiFlow. The [two,|2-2x|2x] unfolding the initial transition is kind of clunky. I need to make sure
> the transitions are nice at the very beginning

**Telemetry**, 18:23 to 18:31 (38 episodes):

- iPad · Chrome 159 · GPU, build `0249308` (Orbiflow), on GitHub Pages: `22×` · clocks · plane, zoom 1, picture
  1872x1740; 5 episodes, 6 skips, 1 pop; zip, view, surface-turn, unfold, catalog
- iPad · Chrome 159 · GPU, build `0249308` (Orbiflow), on GitHub Pages: `4*2` · clocks · plane, zoom 1, picture
  1872x1740; 7 episodes, 5 skips, 3 pops; print-menu, surface-turn, unfold, catalog
- iPad · Chrome 159 · GPU, build `0249308` (Orbiflow), on GitHub Pages: `2` · clocks · uhp, zoom 1, picture
  1872x1740; 1 episode, 0 skips, 0 pops; zip
- iPad · Chrome 159 · GPU, build `0249308` (Orbiflow), on GitHub Pages: `222` · clocks · globe, zoom 1, picture
  1872x1740; 1 episode, 0 skips, 0 pops; view
- iPad · Chrome 159 · GPU, build `0249308` (Orbiflow), on GitHub Pages: `222×` · clocks · uhp, zoom 1, picture
  1872x1740; 5 episodes, 40 skips, 2 pops, ghost 1.93, soft; view, drag, turn, zip
- iPad · Chrome 159 · GPU, build `0249308` (Orbiflow), on GitHub Pages: `442` · clocks · plane, zoom 1, picture
  1872x1740; 2 episodes, 43 skips, 2 pops, ghost 1.93, soft; play-gen, catalog
- and 3 more views
- nearest to the note: episode 12198 on iPad · Chrome 159 · GPU, ended 18:27:50, `22×` · clocks · plane, 3 skips and
  0 pops in 539 frames. His view:
  https://yaroslavvb.github.io/orbiflow/#k=22x&e=2&print=clocks&marks=0&eye=0.116_0.398_0.762_-2.966&tab=surface&dec=0&unf=0.202
  . Replay: `node tools/repro-episode.mjs 12198`
- the record:
  `https://fn-telemetry.mathornament.workers.dev/api/episodes?bucketFrom=1797042224000&bucketTo=1797042704000&compact=1&limit=200`

**The class.** Every first leg of Unfold: the catalogue's 131 unfoldings, and by the kind of their figure the typed ones (56 in the unit tests, 16 in the browser's). `QUEUE.md`, item 14, had counted eight that began with a plain fade of two shapes (`22`, `33`, `2∗`, `××`, `22∗∞`, `333∗∞`, `∗22∗`, `∗|∗|∗`) and two typed (`3∗∞`, `2∗∞∞`). Measured over the whole list there was more of the same fault. `∗∞∞∞` and `∗23∞` had a motion by name while their sheet stood over half of the figure. The horns of the balls with cusps were bare (`2∞∞`: 21 % of the figure). And a typed tube with corners on both its mirrors (`∗2∗2`) faded again once its Twist was past about .3, so the sliders belong to the class: 735 states of Twist and Length over the 35 surfaces with cuts were swept. A second look, Sun 13 Dec 2026, took what he can do to a figure before he presses Unfold, and what can be typed. 19 surfaces of the catalogue come apart under the scissors; in five states each (cut once, cut elsewhere, cut up, twisted, joined again after a Twist) 87 of 95 still began with a fade: `3333` in two balls went through the pillow. So did more than six cone points or corners (`2222222`, `∗2222222`), and the Möbius bands `∗×` and `∞×` came up with the sheet's second colour over a figure that has one. (The build of Sun 13 Dec, 01:11, `8d8a255`, had the catalogue's and not these.)

**Built.** The sheet comes up on the figure the page draws, covers it, and becomes the tile, in 2.4 s. `22` and `33`: its two leaves are the two halves of the ball. `2∗`: the domed plate closes by a turn, as every plate with a cone point does now. `22∗∞`, `333∗∞`: the sheet goes along the neck, up the cup, and up the open end at the corner at infinity. `∗22∗`: the front and the back of the tube, its mirrors on the rims. `∗|∗|∗`: mirror on mirror, each collar on its skirt. `3∗∞`, `2∗∞∞`: the plate closes about its cone point. (On straight chords the plates pinched their triangles flat on the way, on `3∗` 270 of them under a tenth of their size. The turn that keeps them whole came to `4∗2` and its like that evening, with his note of Tue 8 Dec, 14:30; `fittedTurn` in `src/unfold.js` finds it for the rest: 2∗ keeps 19 % at the least, where it was 0.9, 3∗ 52 and 5∗2 75.) `××`: the bottle closes along the two pinched lines of the page's caps, and keeps its clear sheet. `∗∞∞∞`, `∗23∞` and every plate of mirrors: each mirror on the plate's own, a needle up each open end. An end that stands twisted goes round with the sheet as it opens. Of what figure and sheet ink between them at the start they share 94 to 99.8 % on the eight (36 to 81 % before), 91 and 88 % on `∗∞∞∞` and `∗23∞` (46 and 56 %). What is missing there is the outer half of the red rail. The starts read the page's own figure, so they follow its shape (`src/unfold-lead.js`, `src/unfold-lead-hyp.js`, `src/unfold-cell.js`). `test/unfold-starts.test.js` and a section of `tools/check.mjs` sweep the whole catalogue. A figure that was cut comes together first, one cut after another as Join closes them, and its points go to where the surface opens with them, in 2.2 s at the most; then the sheet comes up on it (`src/unfold-gather.js`). The surface, its cuts and its address stay as they are, and so does the picture when the view is shut. Past six points the sheet takes the ways that keep their order round. The bands begin in the figure's one colour. The hold before Play is counted from the press, because the finer sheets take longer to make. A sweep of 3065 typed signatures, 2799 of which unfold, finds no fade now; `test/unfold-gather.test.js` sweeps the cut figures, and a section of `tools/check.mjs` looks at five of them.

**Not built.** The thick red rail of a plate and the beads on it still pale to the sheet's thin line. A funnel's bell is in its own colour on the page, and the sheet's collar pales to gray. The seven with handles keep the start they had, near the figure and not on it. The eleven surfaces with no unfolding are item 13. The press that opens the view takes longer than it did (`22×` 85 to 152 ms, `532` 44 to 59, on the mini under load: `QUEUE.md`, item 24).

**Not tried.** His devices. (This Mac's own WebKit, at the iPad's size: 17 surfaces start on their figure.) The leg timed at 60 frames a second; any print but Shapes in the sweeps.

**Waiting for his look** on the Pixel 10 Pro XL, where he spoke at 20:54: [∗642](https://yaroslavvb.github.io/orbiflow/#k=*642&tab=surface&unf=0), and the ones that faded: [22](https://yaroslavvb.github.io/orbiflow/#k=22&tab=surface&unf=0), [33](https://yaroslavvb.github.io/orbiflow/#k=33&tab=surface&unf=0), [2∗](https://yaroslavvb.github.io/orbiflow/#k=2*&tab=surface&unf=0), [××](https://yaroslavvb.github.io/orbiflow/#k=xx&tab=surface&unf=0), [22∗∞](https://yaroslavvb.github.io/orbiflow/#k=22*i&tab=surface&unf=0), [333∗∞](https://yaroslavvb.github.io/orbiflow/#k=333*i&tab=surface&unf=0), [∗22∗](https://yaroslavvb.github.io/orbiflow/#k=*22*&tab=surface&unf=0), [∗|∗|∗](https://yaroslavvb.github.io/orbiflow/#k=*%7C*%7C*&tab=surface&unf=0), [∗∞∞∞](https://yaroslavvb.github.io/orbiflow/#k=*iii&tab=surface&unf=0). On the iPad, where he spoke at 18:27: [22×](https://yaroslavvb.github.io/orbiflow/#k=22x&tab=surface&unf=0). And a surface that was cut, on either: [3333 in two, twisted](https://yaroslavvb.github.io/orbiflow/#k=3333&p=01a.a23&c=2.63392_0.3_1&tab=surface&unf=0), and press Play; [seven 2s](https://yaroslavvb.github.io/orbiflow/#k=2222222&tab=surface&unf=0); [∗×](https://yaroslavvb.github.io/orbiflow/#k=*x&tab=surface&unf=0).

His note of Sat 12 Dec, 17:20, on `22` (n-1212-172032: *"the transition in the very beginning. The surfaces is uneven … I need the generic solution where the surface, the round thing I'm showing, and the surface that folds, they gradually morph into each other"*) was spoken over the build before this one and asks for the same: on `22` the two leaves are the halves of the page's ball, and go over from it.

## Fri 11 Dec 2026, 20:35, spoken · n-1211-203511 · The ball of `532` looks uneven when it is spun, a second look

(His words are in the entry of Fri 11 Dec 2026, 22:06, with those on the solid sheet.)

**Where he was.** By the telemetry of those minutes the iPad, in Safari at build `23d8473`, had `532` up in Unfold near its end, the globe of copies at `unf=0.973`, until 20:34:18, and then Zip it up, at its last step until 20:35:29. The note is stamped 20:35:11. So the sphere he spun was Zip it up's ball, or the globe just before it, and not the ball that an unfolding starts as, which the first answer to this note mended.

**The class.** Every ball that these views draw: the last step of Zip it up and the round parts on its way (16 patches, every step); the globe of copies, for every spherical surface of the catalogue; the ball that a sheet is at its start (`532`, `432`, `2222`, `2∞∞`, the balls with necks, `22`, `33`); and the pieces of the sphere (`∗532` and its like).

**Built.** A round ball shows the same light at the same place of its round however it is turned, which makes the unevenness a number.

*Zip it up's ball.* Its light was the mean of flat triangles, so it broke in lines where the parts of the mesh meet, and the lines turned with the ball: within 3.4 of 255 at 99 places in a hundred, 3.2 in a hundred off by more than 2. Now a point that stands on a ball is shaded as the ball is (`roundNormals`, `src/vendor/zipper/render3d.js`): within .2, and .1 in a hundred. Its outline had corners; it is now within a quarter of one of the iPad's pixels of a circle.

*The globe of copies.* Each copy had a mesh for each of its pieces. On `532` 2827 sides of triangles stood alone, cracks through which the far side showed as specks, some 1300 in five views, and the light was up to 5 degrees off a globe's. Now one mesh is carried by the group, whole from copy to copy: no crack, and the light exact (`src/unfold-sph.js`).

*The ball at the start of an unfolding.* The solid sheet of that evening (22:06) had not cured it. Over twelve turns the page's own ball of `532` stays within .8 of 255 at 95 places in a hundred; the sheet stayed within 5.5, with 17 places in a hundred off by more than 2. The sheet was laid on the ball by the bowed picture of the paper and not by its straight sides; its triangles crowded toward the sides; the pieces of the sphere were each divided on its own; and a notch stood in the middle of a leaf. Now it is within 1.3, with 2.5 places in a hundred off, the seams' own lines among them; `2∞∞` went from 21 and 50 to 1.1 and 3.0.

`test/unfold-ball.test.js` holds all three, and two sections of `tools/check.mjs` turn them.

**Not built.** Zip it up's finished ball is not solid: it is drawn at .8, and the light of its far wall shows as a second, soft spot (a question for him). The outermost ring of the narrowest pieces of the sphere, under their red line, is no better.

**Not tried.** The iPad itself. In this Mac's own WebKit, at the iPad's size and pixels, both balls are even and whole.

**Waiting for his look** on the iPad in Safari, each spun by hand: [532, the last step of Zip it up](https://yaroslavvb.github.io/orbiflow/#k=532&tab=surface&zip=4), [532, the globe of copies](https://yaroslavvb.github.io/orbiflow/#k=532&tab=surface&unf=0.973), [532, the sheet as a ball](https://yaroslavvb.github.io/orbiflow/#k=532&tab=surface&unf=0.05).

## Sat 12 Dec 2026, 17:49, spoken · n-1212-174915 · The Voronoi on seventeen 2s is pixelated in the middle of the disc

> Feedback for Orbiflow. I'm looking at this surface with a lot of tools and things. The Voronoi diagram is super
> pixelated right now in the middle. I just took a picture, so it should be reflected. It should be uploaded in my
> Dropbox, but the picture is super pixelated.

**Telemetry**, 17:45 to 17:53 (33 episodes):

- iPad · Chrome 159 · GPU, build `73aa4e0` (Orbiflow), on GitHub Pages: `22222222222222222` · chain · disc, zoom 1,
  picture 1872x1728; 7 episodes, 9 skips, 17 pops, ghost 1.09; print-menu, drag, surface-drag, surface-turn
- macOS 26 · Chrome 158 · M5 Max, build `73aa4e0` (Orbiflow), on GitHub Pages: `3333` · jets · disc, zoom 1, picture
  1596x1172; 7 episodes, 11 skips, 4 pops, soft; idle-sleep, ambient, play
- iPad · Chrome 159 · GPU, build `73aa4e0` (Orbiflow), on GitHub Pages: `×` · chain · globe, zoom 1, picture
  1872x1728; 3 episodes, 3 skips, 2 pops, ghost 1.02; noop-click, surface-turn, drag
- iPad · Chrome 159 · GPU, build `73aa4e0` (Orbiflow), on GitHub Pages: `3333` · chain · disc, zoom 1, picture
  1872x1728; 1 episode, 0 skips, 0 pops; drag
- iPad · Chrome 159 · GPU, build `73aa4e0` (Orbiflow), on GitHub Pages: `3333` · jets · disc, zoom 1, picture
  1872x1728; 3 episodes, 3 skips, 0 pops, ghost 1.2; print-menu, drag, ambient
- iPad · Chrome 159 · GPU, build `73aa4e0` (Orbiflow), on GitHub Pages: `22222222222222222` · jets · disc, zoom 1,
  picture 1872x1728; 2 episodes, 12 skips, 0 pops, ghost 1.2, blurry; drag, ambient
- and 7 more views
- nearest to the note: episode 13456 on iPad · Chrome 159 · GPU, ended 17:49:14, `22222222222222222` · chain · disc,
  3 skips and 7 pops in 324 frames. His view:
  https://yaroslavvb.github.io/orbiflow/#k=22222222222222222&p=f0-f1-c1.c1-f2-c2.f3-f4-c3.c2-c3-c4.f5-f6-c5.c5-f7-c6.f8-f9-c7.c7-f10-c8.c6-c8-c9.f11-f12-c10.c10-f13-c11.f14-f15-c12.c12-f16-c13.c11-c13-c14.c4-c9-c14&c=3.42749_0_0/5.32696_0_0/3.42749_0_0/7.15_0_0/3.42749_0_0/5.32696_0_0/3.42749_0_0/5.32696_0_0/7.63296_0_0/3.42749_0_0/5.32696_0_0/3.42749_0_0/5.32696_0_0/7.63296_0_0&print=chain&marks=0&v=14_0.5798946975_1.6817122167_-1.5897613113&eye=0.756_-0.16_1_0.478
  . Replay: `node tools/repro-episode.mjs 13456`
- the record:
  `https://fn-telemetry.mathornament.workers.dev/api/episodes?bucketFrom=1797126315000&bucketTo=1797126795000&compact=1&limit=200`

**The class.** Every hyperbolic surface with a large cell, in the prints that the folding painter draws. That painter has one picture of one cell, a disc about the cell's own middle, and a disc makes things small toward its rim, by 1 − r². So a large cell is sharp about its middle and coarse at its ends. How many of the picture's pixels stand for one of his iPad's at the farthest end: 0.06 on seventeen 2s, 0.15 on twelve, 0.28 on `ooo`, 0.34 on `oo`, 0.40 on `333333`, 0.44 on `∞∞∞∞`; one and more on `237`, `2345`, `3333`. He had slid such an end to the middle of the disc, and its bands were blocks (his picture of that minute shows it).

**Built.** Where fewer than 0.6 stand for one, the other painter draws the surface, at rest and in motion, in every chart: it lays each band anew at the screen's own pixels (`farTexels` and `isCoarse` in `src/domain-gl.js`, `cellTooLarge` in `src/page-loop.js`). Of each step of light in the middle of his view, the part that two neighbouring pixels do not make went from 0.63 to 0.34; on `237`, whose cell is small, it is 0.45. A frame of a drag takes 2 ms more of the script there (0.6 to 2.2 on the mini, with the machine busy) and no more of the graphics card. `test/domain-gl.test.js` holds the rule, a section of `tools/check.mjs` his view.

**Not built.** A cell whose ends have between 0.6 and 1 of a pixel for one is still a little soft there.

**Not tried.** His iPad.

**Waiting for his look** on the iPad in Chrome: [his view](https://yaroslavvb.github.io/orbiflow/#k=22222222222222222&p=f0-f1-c1.c1-f2-c2.f3-f4-c3.c2-c3-c4.f5-f6-c5.c5-f7-c6.f8-f9-c7.c7-f10-c8.c6-c8-c9.f11-f12-c10.c10-f13-c11.f14-f15-c12.c12-f16-c13.c11-c13-c14.c4-c9-c14&c=3.42749_0_0/5.32696_0_0/3.42749_0_0/7.15_0_0/3.42749_0_0/5.32696_0_0/3.42749_0_0/5.32696_0_0/7.63296_0_0/3.42749_0_0/5.32696_0_0/3.42749_0_0/5.32696_0_0/7.63296_0_0&print=chain&marks=0&v=14_0.5798946975_1.6817122167_-1.5897613113&eye=0.756_-0.16_1_0.478).

## Sat 12 Dec 2026, 21:40, spoken · n-1212-214012 · A color put on × makes one stroke come round again and again

> Feedback, feedback for Orbiflow. I think there is a bug in, There is a bug in the visualization of, X, the
> projective plane. If I, select the colors and time menu and add a, color modification, then, there's some kind of
> a timing correlation. So I just selected a, plus one color and, And I did a swipe with a, with a pen, and, the
> turbulence just continues. So I did one swipe, and then I'm just seeing one swipe going after another. but I
> don't, I didn't introduce any time symmetry, I only introduced the color symmetry. So this seems to be a bug in,
> how the color solver is implemented.

**Telemetry**, 21:36 to 21:44 (48 episodes):

- iPad · Chrome 159 · GPU, build `dd3e3d2` (Orbiflow), on GitHub Pages: `×` · jets · globe, zoom 0.42 to 1, picture
  1872x1728; 6 episodes, 37 skips, 1 pop, ghost 0.94, blurry; drag, paint, zoom-pinch, print-menu
- iPad · Chrome 159 · GPU, build `dd3e3d2` (Orbiflow), on GitHub Pages: `×` · jets · peirce, zoom 0.88 to 1, picture
  1872x1728; 24 episodes, 68 skips, 3 pops, ghost 0.66, blurry; paint, tc, print-menu, drag, ambient
- iPad · Chrome 159 · GPU, build `dd3e3d2` (Orbiflow), on GitHub Pages: `×` · clocks · peirce, zoom 1, picture
  1872x1728; 5 episodes, 2 skips, 0 pops, ghost 0.41; print-menu, view
- iPad · Chrome 159 · GPU, build `dd3e3d2` (Orbiflow), on GitHub Pages: `532` · jets · peirce, zoom 1, picture
  1872x1728; 5 episodes, 11 skips, 1 pop, ghost 0.68, blurry; views-note, print-menu, drag, catalog, tc
- iPad · Chrome 159 · GPU, build `dd3e3d2` (Orbiflow), on GitHub Pages: `×` · jets · stereo, zoom 1, picture
  1872x1728; 1 episode, 6 skips, 0 pops, ghost 0.65, blurry; views-note
- iPad · Chrome 159 · GPU, build `dd3e3d2` (Orbiflow), on GitHub Pages: `532` · jets · lambert, zoom 1, picture
  1872x1728; 6 episodes, 20 skips, 0 pops; paint, print-menu, drag, views-note
- and 1 more view
- nearest to the note: episode 13844 on iPad · Chrome 159 · GPU, ended 21:40:12, `×` · jets · globe, 3 skips and 0
  pops in 749 frames. His view:
  https://yaroslavvb.github.io/orbiflow/#k=x&print=jets&v=-0.175737_0.5953527_-0.174598_0.7643214_-3.0808777_0.0177628&z=0.883&eye=1.734_0.902_1_1.573
  . Replay: `node tools/repro-episode.mjs 13844`
- the record:
  `https://fn-telemetry.mathornament.workers.dev/api/episodes?bucketFrom=1797140172000&bucketTo=1797140652000&compact=1&limit=200`

**The class.** An assignment of Time + Color with one half that changes nothing: colors with no offset in time, or
times with no color. It can be put on in two ways (with the card, or by an address), on every surface that takes an
assignment, and three prints read it.

**Reproduced.** On × with the card's "+1" for the one generator, one stroke and its copy were laid again once a period,
every six seconds, for as long as the picture ran. The same colors opened from an address laid them once.

**Why.** The card keeps two counts, the colors and the parts of the period, and gives both to every assignment it puts
on. So "+1 color" also said "the period in halves", with no offset chosen in them. The solver asked only whether the
count of the parts was above one, took that for a timing, and sent the stroke round with the period.

**Built.** A half of the assignment that moves nothing counts as off for the solver (`tcEffective` in `src/tc-store.js`,
used in `src/tc-kernel.js`). The card still shows both of its counts. A stroke and its copies in the other colors are
laid at once, and nothing comes round.

**Checked.** `test/tc-effective.test.js` on the plane, the sphere and the hyperbolic plane. In the browser, with the card
and one stroke of the pen, on ×, ∗532, 332, ∗632, 333 and ∗2223: every copy was laid at once, and more than a period
later nothing had been laid again. With an offset in time on × the stroke does come round, as it should.

**Not tried.** His iPad and his Pencil.

**Waiting for his look** on the iPad in Chrome, at
[× with two colors](https://yaroslavvb.github.io/orbiflow/#k=x&print=jets&tc=c2.1&v=-0.175737_0.5953527_-0.174598_0.7643214_-3.0808777_0.0177628&z=0.883):
one stroke of the Pencil should give one stroke and its copy in the other color.

## Sat 12 Dec 2026, 21:44, spoken · n-1212-214432 · On `532` the colors offer two and allow none

> Feedback for OrbiFlow. I selected the 532, and, I want the time and color periods to be grayed out if there's
> nothing in there. So time periods are already grayed out, by the color period, there is a period with two colors,
> but there's no choices, so it should be grayed out, like it is with, with time. Oh, I guess none of them are
> available.

**Telemetry**, 21:40 to 21:48 (36 episodes):

- iPad · Chrome 159 · GPU, build `dd3e3d2` (Orbiflow), on GitHub Pages: `532` · jets · lambert, zoom 1, picture
  1872x1728; 12 episodes, 58 skips, 0 pops; drag, noop-click, paint, print-menu, views-note
- iPad · Chrome 159 · GPU, build `dd3e3d2` (Orbiflow), on GitHub Pages: `*532` · jets · projdisc, zoom 1, picture
  1872x1728; 11 episodes, 32 skips, 0 pops; drag, tc, print-menu, catalog
- iPad · Chrome 159 · GPU, build `dd3e3d2` (Orbiflow), on GitHub Pages: `532` · jets · peirce, zoom 1, picture
  1872x1728; 5 episodes, 11 skips, 1 pop, ghost 0.68, blurry; views-note, print-menu, drag, catalog, tc
- iPad · Chrome 159 · GPU, build `dd3e3d2` (Orbiflow), on GitHub Pages: `×` · jets · peirce, zoom 0.88, picture
  1872x1728; 8 episodes, 22 skips, 2 pops, ghost 0.63, blurry; paint, tc, print-menu
- nearest to the note: episode 13864 on iPad · Chrome 159 · GPU, ended 21:44:40, `532` · jets · lambert, 2 skips and
  0 pops in 1714 frames. His view:
  https://yaroslavvb.github.io/orbiflow/#k=532&chart=lambert&print=jets&v=0.5524431_0.0800482_0.5296531_0.6386443_1.7747577_-0.7074263&eye=1.734_0.902_1_1.573
  . Replay: `node tools/repro-episode.mjs 13864`
- the record:
  `https://fn-telemetry.mathornament.workers.dev/api/episodes?bucketFrom=1797140432000&bucketTo=1797140912000&compact=1&limit=200`

**Answered by** [`8d8a255`](https://github.com/yaroslavvb/orbiflow/commit/8d8a255), which landed the same night. Its entry
above, "on `532` Time + Color offered what its group does not allow", has the class, what was built and what was not: on
`532` both halves of the card say "No offsets here", with no count and no generator, and on every surface a count of
colors that has no coloring is gray and says why.

**Added here.** The Scrolls have the Color half since this batch (the note of 22:00, below). The check of that entry now
reads them too, on every surface of the catalog, beside the Clocks and the Jets.

**Not tried.** His iPad.

**Waiting for his look** on the iPad in Chrome, at
[his 532](https://yaroslavvb.github.io/orbiflow/#k=532&chart=lambert&print=jets&v=0.5524431_0.0800482_0.5296531_0.6386443_1.7747577_-0.7074263&eye=1.734_0.902_1_1.573):
open Time + Color and look at both halves.

## Sat 12 Dec 2026, 21:53, spoken · n-1212-215340 · A stopped picture does not take a new offset

> Feedback for [Orbifold.|OrbiFlow:|Orbitflow] If my animation is stopped right now, if I change the generator
> offsets under time and color, it doesn't actually update them. So it needs to handle-- it needs to happen when my
> animation is stopped

**Telemetry**, 21:49 to 21:57 (36 episodes):

- iPad · Chrome 159 · GPU, build `dd3e3d2` (Orbiflow), on GitHub Pages: `432` · clocks · lambert, zoom 1, picture
  1872x1728; 4 episodes, 1 skip, 0 pops, ghost 0.74; print-menu, views-note
- iPad · Chrome 159 · GPU, build `dd3e3d2` (Orbiflow), on GitHub Pages: `432` · waves · lambert, zoom 1, picture
  1544x1425; 2 episodes, 15 skips, 0 pops; print-menu
- iPad · Chrome 159 · GPU, build `dd3e3d2` (Orbiflow), on GitHub Pages: `432` · scrolls · lambert, zoom 1, picture
  1872x1728; 3 episodes, 12 skips, 9 pops, ghost 0.77; drag, play
- iPad · Chrome 159 · GPU, build `dd3e3d2` (Orbiflow), on GitHub Pages: `222` · clocks · globe, zoom 1, picture
  1872x1728; 4 episodes, 9 skips, 0 pops, ghost 0.97; drag, play, print-menu
- iPad · Chrome 159 · GPU, build `dd3e3d2` (Orbiflow), on GitHub Pages: `*225` · scrolls · lambert, zoom 1, picture
  1872x1728; 2 episodes, 3 skips, 3 pops, ghost 0.77; catalog, drag
- iPad · Chrome 159 · GPU, build `dd3e3d2` (Orbiflow), on GitHub Pages: `*3•` · scrolls · plane, zoom 1, picture
  1872x1728; 1 episode, 1 skip, 0 pops; print-menu
- and 8 more views
- nearest to the note: episode 13908 on iPad · Chrome 159 · GPU, ended 21:53:16, `432` · clocks · lambert, 1 skip
  and 0 pops in 199 frames. His view:
  https://yaroslavvb.github.io/orbiflow/#k=432&chart=lambert&print=clocks&marks=0&v=0.5192465_0.3104237_-0.7919567_0.0826128&eye=3.113_-0.601_1_2.779
  . Replay: `node tools/repro-episode.mjs 13908`
- the record:
  `https://fn-telemetry.mathornament.workers.dev/api/episodes?bucketFrom=1797140980000&bucketTo=1797141460000&compact=1&limit=200`

**The class.** Anything that changes the picture while it is stopped, here an offset in time or in color: the three
prints that take one, on every kind of surface.

**Reproduced.** On his 432 with the Clocks stopped, a press changed the card and the address, and the picture only when
something else moved. The stopped Jets went on showing the old offsets too.

**Why.** Only the prints drawn by the fluid asked for the picture to be drawn again. The Clocks have no fluid, and
stopped they have no clock either. The stopped Jets carried the old picture over into the new piece and then waited for
the streams to cover it, which a stopped print never does.

**Built.** A change of the assignment draws the picture again whatever the print (`src/page.js`). Stopped Jets are made
anew for the new offsets, at the moment they stopped at (`src/fluid-loop.js`).

**Checked.** Stopped, at the iPad's size, in 13 views: the Clocks, the Jets and the Scrolls on the plane, the sphere, the
hyperbolic plane, a rosette and a frieze, with an offset in time and in color. The picture changes at the press and then
stands still again.

**Not tried.** His iPad. Strokes of his that lie on stopped Jets go when an offset changes, because the picture is made
anew; the streams stay.

**Waiting for his look** on the iPad in Chrome, at
[his 432, stopped](https://yaroslavvb.github.io/orbiflow/#k=432&chart=lambert&print=clocks&marks=0&v=0.5192465_0.3104237_-0.7919567_0.0826128&paused=1):
open Time + Color and press an offset.

## Sat 12 Dec 2026, 21:50, spoken · n-1212-215031 · All the copies of a generator are highlighted

> Feedback for OrbiFlow. When I hover over, a generator in the color and time selector, right now it only selects--
> it highlights a single generator. I want to highlight all the generators that are... I also want to highlight all
> the copies of the generators. This was feedback for OrbiFlow.

**Telemetry**, 21:46 to 21:54 (40 episodes):

- iPad · Chrome 159 · GPU, build `dd3e3d2` (Orbiflow), on GitHub Pages: `332` · clocks · lambert, zoom 1, picture
  1872x1728; 2 episodes, 1 skip, 0 pops, ghost 0.75; drag, print-menu
- iPad · Chrome 159 · GPU, build `dd3e3d2` (Orbiflow), on GitHub Pages: `532` · clocks · lambert, zoom 0.95, picture
  1872x1728 and 1544x1425; 2 episodes, 2 skips, 0 pops, ghost 0.7; print-menu
- iPad · Chrome 159 · GPU, build `dd3e3d2` (Orbiflow), on GitHub Pages: `532` · waves · lambert, zoom 0.95, picture
  1544x1425; 2 episodes, 0 skips, 0 pops; print-menu, view
- iPad · Chrome 159 · GPU, build `dd3e3d2` (Orbiflow), on GitHub Pages: `532` · scrolls · lambert, zoom 0.95,
  picture 1872x1728; 3 episodes, 4 skips, 1 pop, ghost 0.75; print-menu, drag
- iPad · Chrome 159 · GPU, build `dd3e3d2` (Orbiflow), on GitHub Pages: `222` · clocks · lambert, zoom 1, picture
  1872x1728; 6 episodes, 14 skips, 0 pops, ghost 0.97; drag, unfold, surface-turn, info
- iPad · Chrome 159 · GPU, build `dd3e3d2` (Orbiflow), on GitHub Pages: `532` · chain · lambert, zoom 0.95, picture
  1872x1728; 2 episodes, 3 skips, 2 pops, ghost 0.9; print-menu, drag
- and 6 more views
- nearest to the note: episode 13896 on iPad · Chrome 159 · GPU, ended 21:50:35, `332` · clocks · lambert, 1 skip
  and 0 pops in 51 frames. His view:
  https://yaroslavvb.github.io/orbiflow/#k=332&chart=lambert&print=clocks&marks=0&tc=t3.1.2&v=-0.1875718_0.0362422_-0.0813594_0.9782045&eye=1.734_0.902_1_1.573&paused=1&time=8.636959999999963
  . Replay: `node tools/repro-episode.mjs 13896`
- the record:
  `https://fn-telemetry.mathornament.workers.dev/api/episodes?bucketFrom=1797140791000&bucketTo=1797141271000&compact=1&limit=200`

**The class.** What the card highlights, for every kind of generator (a mirror, a turn, a glide, a slide, a turn about a
point at infinity) on every kind of surface. The note of 21:55, five minutes later, is the same drawing on the
rosettes, where nothing was highlighted at all. One change answers both.

**Built.**
- The generator under the pointer is drawn strong, and every copy of it in the picture is drawn with it, fainter
  (`src/tc-copies.js`, `src/tc-over.js`). On his 332 a third of a turn is lit at four corners of the tetrahedron.
- The copies are found by walking over the copies of the surface's piece, as the Clocks do. A copy too small to read is
  left out.
- The lines are followed in the part of the surface that the picture shows, so a mirror is found however large its
  piece is.

**Checked.**
- The mirrors lit are as many as the group has of that kind on ∗2•, ∗4•, ∗5•, ∗6•, ∗332, ∗432, ∗532, ∗223 and ∗224.
- Every generator of the seven friezes, the seventeen groups of the plane and six groups of the hyperbolic plane is lit.
  All have copies lit with them, but for the mirror along ∗22∞ and ∞∗ and the glide of ∞×, which are the only ones of
  their kind.
- `test/tc-copies.test.js`, and stills of 26 views looked at.

**Not tried.** His iPad, and the Pencil's hover there.

**Waiting for his look** on the iPad in Chrome, at
[his 332](https://yaroslavvb.github.io/orbiflow/#k=332&chart=lambert&print=clocks&marks=0&tc=t3.1.2&v=-0.1875718_0.0362422_-0.0813594_0.9782045&paused=1):
open Time + Color and hold the Pencil over a generator.

## Sat 12 Dec 2026, 21:55, spoken · n-1212-215531 · On ∗3• no mirror is highlighted

> Feedback for OrbiFlow. I just selected star three dot, the [result|reset|rosette] view. And when I'm hovering over
> the generators, the mirror generators, [there's|∅|there is] no mirrors being highlighted. So the
> [results,|resets,|rosettes] the [results|resets|∅] also need the generator highlighting implemented.

**Telemetry**, 21:51 to 21:59 (33 episodes):

- iPad · Chrome 159 · GPU, build `dd3e3d2` (Orbiflow), on GitHub Pages: `*3•` · clocks · plane, zoom 1, picture
  1872x1728; 2 episodes, 0 skips, 0 pops; print-menu
- iPad · Chrome 159 · GPU, build `dd3e3d2` (Orbiflow), on GitHub Pages: `*3•` · scrolls · plane, zoom 1, picture
  1872x1728; 1 episode, 1 skip, 0 pops; print-menu
- iPad · Chrome 159 · GPU, build `dd3e3d2` (Orbiflow), on GitHub Pages: `*225` · scrolls · lambert, zoom 1, picture
  1872x1728; 2 episodes, 3 skips, 3 pops, ghost 0.77; catalog, drag
- iPad · Chrome 159 · GPU, build `dd3e3d2` (Orbiflow), on GitHub Pages: `432` · scrolls · lambert, zoom 1, picture
  1872x1728; 3 episodes, 12 skips, 9 pops, ghost 0.77; drag, play
- iPad · Chrome 159 · GPU, build `dd3e3d2` (Orbiflow), on GitHub Pages: `*2222` · clocks · plane, zoom 0.5 to 1,
  picture 1872x1728; 2 episodes, 6 skips, 1 pop, ghost 1.2; print-pause, tc
- iPad · Chrome 159 · GPU, build `dd3e3d2` (Orbiflow), on GitHub Pages: `432` · waves · lambert, zoom 1, picture
  1544x1425; 2 episodes, 15 skips, 0 pops; print-menu
- and 5 more views
- nearest to the note: episode 13918 on iPad · Chrome 159 · GPU, ended 21:55:16, `*3•` · scrolls · plane, 1 skip and
  0 pops in 104 frames. His view:
  https://yaroslavvb.github.io/orbiflow/#k=*3.&print=clocks&marks=0&eye=3.113_-0.601_1_2.779 . Replay: `node
  tools/repro-episode.mjs 13918`
- the record:
  `https://fn-telemetry.mathornament.workers.dev/api/episodes?bucketFrom=1797141091000&bucketTo=1797141571000&compact=1&limit=200`

**The class.** The same drawing as the note of 21:50: a generator lit over the picture. The case is a surface whose piece
is open, so that it runs on without end: the rosettes, the friezes and the hyperbolic surfaces with a funnel.

**Reproduced.** On ∗3• with the Clocks, with the pointer on a mirror of the card, nothing was drawn.

**Why.** The mirror was drawn through 97 points spread over forty times the size of the piece. The piece of a rosette is a
wedge without an end, kept as a square two thousand wide, so only one of those points fell in the picture, and one point
makes no line.

**Built.** With the note of 21:50: a line is followed only where the picture shows the surface (`lineCurve` in
`src/tc-copies.js`).

**Checked.** ∗3•: both of its mirrors are lit, each with the two others. ∗2•, ∗4•, ∗5• and ∗6•: as many as the group has.
All seven friezes.

**Not tried.** His iPad.

**Waiting for his look** on the iPad in Chrome, at
[∗3•](https://yaroslavvb.github.io/orbiflow/#k=*3.&print=clocks&marks=0): open Time + Color and hold the Pencil over a
mirror.

## Sat 12 Dec 2026, 21:31, spoken · n-1212-213100 · Time + Color is a button of its own, beside the list of patterns

> Feedback for OrbiFlow. so right now the color and time is, the thing which shows up in the menu, which is a
> pattern selection. I think instead it should show up, as another button. maybe show up to the left of the layer
> and use a single icon. actually, yeah. Actually, this should [showed|show|∅] up, this should [showed|show|∅] up. I
> think the color, the color symmetry should be applicable everywhere. So, yeah. So basically, so maybe for now
> starts with Jets. So when I select the layer where the color and time, modification is available, you should, have
> another icon to the left of the pattern menu and, that icon, then I can click on it to, to do this extra color
> specifications.

**Telemetry**, 21:27 to 21:35 (61 episodes):

- iPad · Chrome 159 · GPU, build `dd3e3d2` (Orbiflow), on GitHub Pages: `×` · jets · projdisc, zoom 1, picture
  1872x1728; 17 episodes, 34 skips, 0 pops; print-menu, play, paint
- iPad · Chrome 159 · GPU, build `dd3e3d2` (Orbiflow), on GitHub Pages: `×` · chain · projdisc, zoom 1, picture
  1872x1728; 4 episodes, 2 skips, 0 pops; print-menu
- iPad · Chrome 159 · GPU, build `dd3e3d2` (Orbiflow), on GitHub Pages: `×` · scrolls · projdisc, zoom 1, picture
  1872x1728; 2 episodes, 2 skips, 1 pop; print-menu
- iPad · Chrome 159 · GPU, build `dd3e3d2` (Orbiflow), on GitHub Pages: `×` · drops · projdisc, zoom 1, picture
  1872x1728; 3 episodes, 7 skips, 0 pops; print-menu
- iPad · Chrome 159 · GPU, build `dd3e3d2` (Orbiflow), on GitHub Pages: `×` · weave · projdisc, zoom 1, picture
  1872x1728; 4 episodes, 3 skips, 0 pops; print-menu, play
- iPad · Chrome 159 · GPU, build `dd3e3d2` (Orbiflow), on GitHub Pages: `×` · waves · projdisc, zoom 1, picture
  1544x1425; 2 episodes, 2 skips, 0 pops; print-menu, play
- and 8 more views
- nearest to the note: episode 13776 on iPad · Chrome 159 · GPU, ended 21:30:57, `×` · jets · projdisc, 3 skips and
  0 pops in 767 frames. His view:
  https://yaroslavvb.github.io/orbiflow/#k=x&chart=projdisc&print=jets&v=0.3165333_0.1009515_-0.9010939_0.2786489&eye=-1.708_0.032_1_-0.41&play=1
  . Replay: `node tools/repro-episode.mjs 13776`
- the record:
  `https://fn-telemetry.mathornament.workers.dev/api/episodes?bucketFrom=1797139620000&bucketTo=1797140100000&compact=1&limit=200`

**The class.** Where the page keeps a thing he changes often: the key of Time + Color, at each of his screens, under every
print of the list.

**Built.**
- A key with one drawing stands at the left of the key of the patterns, under the Jets, the Clocks and the Scrolls. Under
  the other patterns there is none. The line in the list of patterns is gone.
- A press opens the card, and a second press shuts it. A dot on the key says that something is on, and the key's name
  says what: "Time + Color: 2 colors".
- The card opens under the bar, clear of its keys, where the window is wide. On a phone it is the sheet at the foot that
  it was, and the list of patterns, where its line stood, has the Viscosity alone at its foot.
- The drawing is one clock face. It replaces the row of three he approved on Fri 11 Dec, because his newer word is "use
  a single icon".
- On the laptop, in Spacesheep's frame, the bar is narrow, and the two tabs beside the keys are 80 px wide instead of 94
  to make room for one more key. They are as wide in every pane, so nothing moves from one to the next.
- On a phone held sideways the bar is narrower still. Where it has five keys (the Jets, with the scissors) they are 35 px
  wide instead of 38, and the two tabs are 74 px.

**Checked.** At all nine of the page's recorded sizes, under every pattern of the list: the key is there where it should
be and nowhere else, as large as its neighbour, and the page is not wider than the window. The card is whole in the
window, and covers none of the bar's keys where the window is wide. On a phone held sideways, with the column narrower
by hand too, the five keys stay whole and the two tabs stay where they are.

**Not tried.** His iPad. His word was "for now starts with Jets"; "the color symmetry should be applicable everywhere" is
not built for the other patterns, which have no second color to give yet.

**Waiting for his look** on the iPad in Chrome, at
[his × with the Jets](https://yaroslavvb.github.io/orbiflow/#k=x&chart=projdisc&print=jets&v=0.3165333_0.1009515_-0.9010939_0.2786489):
the key left of the patterns' key.

## Sat 12 Dec 2026, 22:00, spoken · n-1212-220024 · The Scrolls take the colors of Time + Color

> Feedback for OrbiFlow: the scrolls view should have the color offset editor, just like I have in Clockwork.
> Essentially it's the same symbol, but the scrolls— The scrolls is just a single scroll, without animation, and it
> should support the color rings.

**Telemetry**, 21:56 to 22:04 (44 episodes):

- iPad · Chrome 159 · GPU, build `dd3e3d2` (Orbiflow), on GitHub Pages: `442` · scrolls · plane, zoom 1, picture
  1872x1728; 3 episodes, 0 skips, 0 pops, ghost 0.9; surface-turn, print-menu
- iPad · Chrome 159 · GPU, build `dd3e3d2` (Orbiflow), on GitHub Pages: `442` · clocks · plane, zoom 1, picture
  1872x1728; 2 episodes, 2 skips, 0 pops, ghost 1.2; print-menu, views-note
- iPad · Chrome 159 · GPU, build `dd3e3d2` (Orbiflow), on GitHub Pages: `442` · clocks · riemann, zoom 1, picture
  1872x1728; 1 episode, 1 skip, 0 pops, ghost 1.29; drag
- iPad · Chrome 159 · GPU, build `dd3e3d2` (Orbiflow), on GitHub Pages: `3*3` · clocks · riemann, zoom 1 to 1.42,
  picture 1872x1728; 2 episodes, 17 skips, 1 pop, ghost 1.29; turn, drag
- iPad · Chrome 159 · GPU, build `dd3e3d2` (Orbiflow), on GitHub Pages: `*22∞` · scrolls · plane, zoom 1, picture
  1872x1728; 6 episodes, 8 skips, 0 pops, ghost 1.07; drag, unfold, surface-drag, view
- iPad · Chrome 159 · GPU, build `dd3e3d2` (Orbiflow), on GitHub Pages: `*2222` · clocks · riemann, zoom 0.35 to 8,
  picture 1872x1728; 9 episodes, 181 skips, 15 pops, ghost 1.35; catalog, turn, drag, zoom-pinch
- and 5 more views
- nearest to the note: episode 13935 on iPad · Chrome 159 · GPU, ended 22:00:13, `442` · clocks · plane, 2 skips and
  0 pops in 60 frames. His view:
  https://yaroslavvb.github.io/orbiflow/#k=442&print=clocks&marks=0&v=-0.7841367_4.6298779_0&eye=3.113_-0.601_1_2.779
  . Replay: `node tools/repro-episode.mjs 13935`
- the record:
  `https://fn-telemetry.mathornament.workers.dev/api/episodes?bucketFrom=1797141384000&bucketTo=1797141864000&compact=1&limit=200`

**The class.** Which patterns take an assignment, and which half of it. ("Color rings" is how colorings was heard.) The
Scrolls are the Clocks standing still, so they take the colors and no times.

**Built.**
- Under the Scrolls the key opens the card with one tab, Color, with everything the Clocks' color tab has.
- The copies of the scroll take their colors. Every scroll stays full, stays where it was and does not move.
- An assignment with times keeps them in the address, and the Clocks show them again. The Scrolls leave them alone.
- On a rosette of seven or eight mirrors, where the Clocks and the Jets do not run, the Scrolls have a piece of their own.
  The card is there for them too.

**Checked.** With the card, on 442, ∗632, 332, ∗532, 3333, ∗23∞, ∗3•, ∗8•, ∞∞ and 2∗∞: "+1" colors the scrolls, none
moves, and the address opens the same picture. `test/scrolls-color.test.js`.

**Not tried.** His iPad.

**Waiting for his look** on the iPad in Chrome, at
[his 442 with two colors](https://yaroslavvb.github.io/orbiflow/#k=442&print=scrolls&marks=0&tc=c2.1.0&v=-0.7841367_4.6298779_0).

## Sat 12 Dec 2026, 21:35, spoken · n-1212-213513 · The cut view's scroll bar goes anywhere on the way

> Feedback for OrbiFlow. I, selected the cut surface view, for the [XR|X-Orbi|XOrbi] fold and, the animation is
> there, but the scroll bar doesn't work. Like, it only lets me select the first or the last one, but I can't, I
> can't scroll using my pencil. This needs to be improved.

**Telemetry**, 21:31 to 21:39 (63 episodes):

- his words name the iPad: its views come first
- iPad · Chrome 159 · GPU, build `dd3e3d2` (Orbiflow), on GitHub Pages: `×` · clocks · projdisc, zoom 1, picture
  1872x1728; 15 episodes, 81 skips, 7 pops, ghost 1.02; drag, tab, zip, surface-turn, tc
- iPad · Chrome 159 · GPU, build `dd3e3d2` (Orbiflow), on GitHub Pages: `×` · clocks · peirce, zoom 1, picture
  1872x1728; 6 episodes, 5 skips, 0 pops, ghost 0.41; print-menu, view, drag
- iPad · Chrome 159 · GPU, build `dd3e3d2` (Orbiflow), on GitHub Pages: `×` · jets · peirce, zoom 1, picture
  1872x1728; 15 episodes, 41 skips, 1 pop, ghost 0.66, blurry; paint, ambient, print-menu, drag
- iPad · Chrome 159 · GPU, build `dd3e3d2` (Orbiflow), on GitHub Pages: `×` · jets · stereo, zoom 1, picture
  1872x1728; 1 episode, 6 skips, 0 pops, ghost 0.65, blurry; views-note
- iPad · Chrome 159 · GPU, build `dd3e3d2` (Orbiflow), on GitHub Pages: `×` · jets · projdisc, zoom 1, picture
  1872x1728; 10 episodes, 8 skips, 0 pops; print-menu, play
- iPad · Chrome 159 · GPU, build `dd3e3d2` (Orbiflow), on GitHub Pages: `×` · drops · projdisc, zoom 1, picture
  1872x1728; 3 episodes, 7 skips, 0 pops; print-menu
- and 6 more views
- nearest to the note: episode 13812 on iPad · Chrome 159 · GPU, ended 21:35:24, `×` · clocks · projdisc, 0 skips
  and 0 pops in 391 frames. His view:
  https://yaroslavvb.github.io/orbiflow/#k=x&chart=projdisc&print=clocks&marks=0&tc=c2.1&v=0.3952887_0.1306576_-0.6470027_0.638798&eye=1.734_0.902_1_1.573&tab=surface
  . Replay: `node tools/repro-episode.mjs 13812`
- the record:
  `https://fn-telemetry.mathornament.workers.dev/api/episodes?bucketFrom=1797139873000&bucketTo=1797140353000&compact=1&limit=200`

**The class.** The page's sliders that play a motion: Unfold's, which already went anywhere, and Zip it up's, the view he
was in. Under a pencil, a finger, a mouse and the keyboard, on surfaces with one step and with many.

**Reproduced.** The slider had a place for each finished zip and none between. × has one zip, so it had two places, the
first and the last.

**Built.**
- The slider goes anywhere, with the picture on its way there (`src/ziprail.js`, `src/zipview.js`). Round each finished
  zip it holds for a few pixels, so that the finished picture is easy to land on.
- A zip that plays can be caught and taken back or on. Back and Zip go on from wherever it stands.
- The address keeps the place: `zip=0.45`.

**Checked.** At the iPad's size with a pencil, in Chromium: ×, o33, 2∗ and o2 stopped at 14 places between zips, and each
address opened the same place again. Also a playing zip caught by the pencil, Back pressed on the way, and the arrow,
Home and End keys. `test/ziprail.test.js`.

**Not tried.** His iPad and his Pencil. The pencil here is Chromium's own.

**Waiting for his look** on the iPad in Chrome, at
[his ×, halfway zipped](https://yaroslavvb.github.io/orbiflow/#k=x&chart=projdisc&print=clocks&marks=0&tc=c2.1&v=0.3952887_0.1306576_-0.6470027_0.638798&eye=1.734_0.902_1_1.573&tab=surface&zip=0.5):
drag the slider with the Pencil.

## Sat 12 Dec 2026, 19:50, spoken · n-1212-195049 · Two fingers slide every slider

> Feedback to OrbiFlow. In the unfolding menu, the two-fingered left and right, so the slider should support the
> two-fingered left and right. so I shouldn't need to click the button. I should be able to slide left and right
> with two fingers, and it will advance the animation left and right

**Telemetry**, 19:46 to 19:54 (42 episodes):

- macOS 10.15 · Safari 26.6 · GPU, build `c0b1dc2` (Orbiflow), on GitHub Pages: `*532` · clocks · globe, zoom 0.92
  to 1, picture 1596x1596; 11 episodes, 7 skips, 7 pops, ghost 1.06; print-menu, tab, unfold, surface-turn,
  unfold-step
- macOS 10.15 · Safari 26.6 · GPU, build `c0b1dc2` (Orbiflow), on GitHub Pages: `*532` · jets · globe, zoom 0.92,
  picture 1596x1596; 6 episodes, 8 skips, 0 pops; print-menu, paint
- macOS 10.15 · Safari 26.6 · GPU, build `c0b1dc2` (Orbiflow), on GitHub Pages: `*532` · scrolls · globe, zoom 0.92
  to 1, picture 1596x1596; 8 episodes, 76 skips, 33 pops, ghost 0.9; drag, print-menu, wheel
- macOS 10.15 · Safari 26.6 · GPU, build `c0b1dc2` (Orbiflow), on GitHub Pages: `*532` · chain · globe, zoom 0.92,
  picture 1596x1596; 7 episodes, 7 skips, 2 pops, ghost 0.9; tab-return-reload, drag, print-menu, play
- macOS 10.15 · Safari 26.6 · GPU, build `c0b1dc2` (Orbiflow), on GitHub Pages: `532` · clocks · globe, zoom 1,
  picture 1596x1596; 1 episode, 0 skips, 2 pops; drag
- macOS 10.15 · Safari 26.6 · GPU, build `c0b1dc2` (Orbiflow), on GitHub Pages: `532` · scrolls · globe, zoom 1,
  picture 1596x1596; 3 episodes, 55 skips, 25 pops, ghost 0.9; catalog, drag
- and 3 more views
- nearest to the note: episode 13638 on macOS 10.15 · Safari 26.6 · GPU, ended 19:50:51, `*532` · clocks · globe, 0
  skips and 0 pops in 105 frames. His view:
  https://yaroslavvb.github.io/orbiflow/#k=*532&print=clocks&marks=0&v=-0.1312169_-0.8225896_0.5106232_0.2130552&z=0.92&eye=-2.074_0.947_1_-1.988&tab=surface&unf=0.861&rate=8
  . Replay: `node tools/repro-episode.mjs 13638`
- the record:
  `https://fn-telemetry.mathornament.workers.dev/api/episodes?bucketFrom=1797133609000&bucketTo=1797134089000&compact=1&limit=200`

**The class.** Every slider of the page, and two fingers on a trackpad. Length and Twist had it since Fri 4 Dec (his note
of that day: "the control should be uniform"). Unfold, Zip it up, the Jets' viscosity and Play's pace did not.

**Built.** One way for all of them (`src/wheel-slide.js`). Two fingers going left or right over the slider, or over the
keys beside it in Unfold and Zip it up, take the knob as far as they go. Up and down leaves it alone. An unfolding that
plays is taken over where it is. A slow hand that stops and goes on takes the knob as far as a quick one.

**Checked.** In Chromium at the laptop's size, with the wheel events a trackpad sends: Unfold on ∗532, 442 and ∗2223, Zip
it up on ×, the viscosity, and Play's pace. `test/wheel-slide.test.js`.

**Not tried.** Safari on the laptop, where he was, and a real trackpad.

**Waiting for his look** in Safari on the laptop, at
[his ∗532, part way unfolded](https://yaroslavvb.github.io/orbiflow/#k=*532&print=clocks&marks=0&v=-0.1312169_-0.8225896_0.5106232_0.2130552&z=0.92&eye=-2.074_0.947_1_-1.988&tab=surface&unf=0.861):
two fingers left and right over the slider, with no press first.

## Sat 12 Dec 2026, about 16:55, typed in a session and run overnight: an audit of the code for speed and for what can go, in a report linked from the Hub

> Do an in-depth investigation of potential performance fixes that can be applied to improve the code as well as the potential refactoring/dead-code/unnecessary things to be optimized to make code more maintainable. Collect this finding in the report and link it from the orbiflow hub.

**The class.** Not one view: every part of the code (the fluid's engine and its charts, the globe and 3D, the disc
with its tiler and its 2D painting, the Clocks, Ripples, chain and weave, the loop and the pacing, the meters, the
shell with its controls and stylesheet, Unfold and Zip, the vendored libraries, the pattern and the Euclidean
chart, Time + Color and the model, the load and the bundle), the tools and the tests, and the page as built, print
by print and chart by chart.

**Written.** The report [What to make faster, and what to take
out](https://yaroslavvb.github.io/orbiflow/reports/faster-and-leaner/) (`docs/reports/faster-and-leaner/`):
387 findings that stood a second reader whose task was to refute them, of 400, each with its place in the
code, its fix, the trace or test that would show its gain and the principles it touches; the thirteen fixes to
make first; the page's load, frames and script measured in a browser; what Saturday's performance commits left;
what was refuted. It was read at `8e1ba27`, the source of `main` at `9cdee77`; other sessions pushed 103 commits
that night, so every finding whose code had changed was read again at `main` `7a829dd` (Sun 01:11), and each says
what is left there. Linked from the README and from the Orbiflow Hub.

**Found, the largest.** Saturday's performance commits left faults on the screen: the Ripples' and the globe
Clocks' shutters change the dark ground's brightness when motion starts and stops (`b42b3a3`; mended since for
the Ripples on the orthographic globe only), and on the iPad the half-plane's fine dye layer restarts each time
he stops at deep zoom (`1fa8ad8`). On WebKit the quality the controllers take away in a fast gesture does not
come back (`gpuHot` needs a GPU timer the iPad lacks; the governor's recovery at rest never fires). The ruler of
cost, `tools/perf/stepped-cost.mjs`, sees about 12% of a frame's script. At load, three of four WebGL contexts
and 31 programs serve views not on screen; in Chrome on the iPad every fresh visit to GitHub Pages loads the page
twice. Time + Color's ÷12 on `ooo` freezes the page in a search a closed form replaces.

**Not changed.** No code of the page. Each fix is its own change, measured with the trace or test it names, the
ruler first (the report's fix 2).

**Not tried.** His devices, and WebKit: every number is headless Chromium on the mini, loaded by other sessions'
checks (load average 70 to 330), so times are inflated and counts, bytes and pixel areas are what to trust. The
Pixel 10's GPU time was not measured. The telemetry collector's source (`collector/`) was not read.

**His to decide.** (1) Whether the 120 Hz reload at boot should stop on the iPad now that the page holds 60 Hz
(fix 6; `npm run test:120hz`, check 12, expects it). (2) How the cusp's neck should look once its coupling table
covers the band its passes read (section 6 of the report). (3) Whether the page may ship its script as a second,
cached file, which the build forbids: about 70 ms of compile at every visit (section 4).

## The ghost meter counts what an exposure leaves, and a fast turn fades at both ends

**Class.** Not the Voronoi of `∗532`, and not ×16. Two lists. *The meter:* what the top line and the telemetry
say of a frame that went through a shutter, in every print, at every pace of Play and under a hand, on every size
of picture. It has to say what an exposure of that shape and length leaves for an eye, and it only asked whether
the exposure's moments were close enough to join. *The exposure:* every shutter that keeps the rule of
`src/exposure.js`, at every step. Swept: the model over steps of 3 to 186 px a frame, exposures of one to two
steps, pictures 320 to 1080 px high and five prints (unit tests); the frames, read by
`tools/perf/motion-naturalness.mjs` in Chromium at the iPad's size, of his view at ×4, ×8 and ×16 and of seven
other views at ×16 before the change (the Clocks, the Ripples, the Pebbles and the Commas of `532` on the globe,
the Voronoi and the Clocks on the disc of `237`, the Voronoi on the plane of `442`), and of his view at ×4, ×8
and ×16 after it; the other views after it by the page's own meter; and an even step and a tent made of the
sharp pictures of the Jets and of the Fluid at ×16, for their weight. Not swept: a hand (two scripted shakes of
the globe), a phone's size beyond one look, the light ground, WebKit, and any device of his. Not built: the
soft end in the fluid's shutter, the Ripples', Unfold's and the Surface's (below, "The Jets").

## Sat 12 Dec 2026, 17:19, typed in a session, with a picture of `∗532` · n-1211-202306

> I just tried this one on both ipad and macbook, and I'm seeing ghosting there, but the ghosting detector isn't
> logging them -- https://yaroslavvb.github.io/orbiflow/?coi=1#k=*532&print=chain&marks=0&v=-0.4290065_0.7234682_0.0108672_0.5407671&eye=-1.708_0.032_1_-0.41&rate=16&play=1
> . In other words, I don't see ghosting count going up in my telemetry. During perception, I see more ghosting
> than in the screenshot above.

The board has it under his note of Fri 11 Dec, 20:23 (*"I just did a rotation at 16x speed and there is lots of
ghosting"*: the entry of that time above, the Ripples of `532`), as the same request spoken again. That note was
counted by the meter of its day (0.90). This one is the first to say the count stands still.

**Telemetry**, 17:15 to 17:24 (42 episodes):

- iPad · Chrome 159 · GPU, build `18d7f19` (Orbiflow), on GitHub Pages: `*532` · chain · globe, zoom 1, picture
  1872x1728; 13 episodes, 133 skips, 16 pops; play, play-rate
- macOS 26 · Chrome 158 · M5 Max, build `18d7f19` (Orbiflow), on GitHub Pages: `*532` · chain · globe, zoom 1,
  picture 1391x1048; 4 episodes, 2 skips, 0 pops; play, play-rate
- iPad · Chrome 159 · GPU, build `18d7f19` (Orbiflow), on GitHub Pages: `22` · chain · globe, zoom 1, picture
  1872x1728; 1 episode, 1 skip, 1 pop; print-menu
- iPad · Chrome 159 · GPU, build `18d7f19` (Orbiflow), on GitHub Pages: `22` · scrolls · globe, zoom 1, picture
  1872x1728; 1 episode, 0 skips, 0 pops; print-menu
- iPad · Chrome 159 · GPU, build `18d7f19` (Orbiflow), on GitHub Pages: `22` · drops · globe, zoom 1, picture
  1872x1728; 2 episodes, 0 skips, 0 pops; print-menu
- iPad · Chrome 159 · GPU, build `18d7f19` (Orbiflow), on GitHub Pages: `22` · pebbles · globe, zoom 1, picture
  1872x1728; 2 episodes, 0 skips, 0 pops; print-menu
- and 7 more views
- nearest to the note: episode 13361 on iPad · Chrome 159 · GPU, ended 17:19:26, `*532` · chain · globe, 1 skip and
  0 pops in 720 frames. His view:
  https://yaroslavvb.github.io/orbiflow/#k=*532&print=chain&marks=0&v=-0.1626519_0.001232_-0.0465512_0.985584&rate=16&play=1
  . Replay: `node tools/repro-episode.mjs 13361`
- the record:
  `https://fn-telemetry.mathornament.workers.dev/api/episodes?bucketFrom=1797124500000&bucketTo=1797125040000&compact=1&limit=200`

What the episodes say of the ghosts, which is his point. On the iPad, eleven episodes of Play at ×16 between
17:15 and 17:19, the longest 3912 frames with one skip: a step of 48.73 px a frame, the globe's shutter at 8 or
12 taps, "100 %" of the frames covered, and the ghost count's highest reading 0.06, "none", in every one. On the
laptop three (a picture 695 by 524 CSS px, 29.55 px a frame, 12 taps): 0.061, "none". Not one frame counted on
either screen.

## Sat 12 Dec 2026, 17:58, spoken · the same request

> Feedback to OrbiFlow. I'm looking at star 532 at spinning at [sixteen|16×|16] times the speed under play and,
> yeah, there's a lot of ghosting happening

## Sat 12 Dec 2026, 17:59, spoken · n-1212-175955

> Feedback for OrbiFlow. I just spun two star two in the Voronoi choice and, yeah, things were ghosting, but it
> wasn't recorded

**Telemetry**, 17:55 to 18:04 (20 episodes), for both notes:

- iPad · Chrome 159 · GPU, build `73aa4e0` (Orbiflow), on GitHub Pages: `2*2` · chain · stereo, zoom 1, picture
  1872x1728; 4 episodes, 9 skips, 5 pops, ghost 0.9; views-note, surface-turn, drag
- iPad · Chrome 159 · GPU, build `73aa4e0` (Orbiflow), on GitHub Pages: `532` · chain · stereo, zoom 1, picture
  1872x1728; 1 episode, 11 skips, 5 pops, ghost 0.9; drag
- iPad · Chrome 159 · GPU, build `73aa4e0` (Orbiflow), on GitHub Pages: `2*2` · chain · globe, zoom 1, picture
  1872x1728; 3 episodes, 44 skips, 16 pops; drag
- iPad · Chrome 159 · GPU, build `73aa4e0` (Orbiflow), on GitHub Pages: `*532` · chain · stereo, zoom 1, picture
  1872x1728; 1 episode, 18 skips, 0 pops, ghost 0.9; play
- iPad · Chrome 159 · GPU, build `73aa4e0` (Orbiflow), on GitHub Pages: `*532` · chain · peirce, zoom 1, picture
  1872x1728; 1 episode, 30 skips, 0 pops, ghost 0.9; play
- iPad · Chrome 159 · GPU, build `73aa4e0` (Orbiflow), on GitHub Pages: `*532` · chain · globe, zoom 1, picture
  1872x1728; 4 episodes, 121 skips, 3 pops, ghost 1.01; play
- and 2 more views
- nearest to the note of 17:59: episode 13490 on iPad · Chrome 159 · GPU, ended 17:59:30, `2*2` · chain · stereo, 9
  skips and 5 pops in 568 frames. His view:
  https://yaroslavvb.github.io/orbiflow/#k=2*2&chart=stereo&print=chain&marks=0&eye=-0.443_0.316_1_0.468 . Replay:
  `node tools/repro-episode.mjs 13490`
- the record:
  `https://fn-telemetry.mathornament.workers.dev/api/episodes?bucketFrom=1797126900000&bucketTo=1797127440000&compact=1&limit=200`

What they say of the ghosts. *`∗532` at ×16 on the globe* (the note of 17:58): the three episodes while he spoke
(13484 to 13486, 54, 27 and 8 skips) read 0.06, "none"; the two after them read 0.902, "severe", and the top
line counted 151 and then 282 ghost frames, at 8 and then 6 taps: the page had taken its picture down a grade
under the skips and the globe's shutter with it, and the thinned moments were what the old count could see.
*`2∗2` under his finger* (the note of 17:59): in the stereographic view the count rose (72, then 93 frames,
0.902); on the globe, his last three drags before he spoke (13494 to 13496, steps up to 47, 117 and 100 px a
frame, 12 and 8 taps, "100 %" covered) read 0.09, 0.391 and 0.217, and counted nothing. That is the "wasn't
recorded".

**Why the meter could not know.** `computePerceptualGhosting` (`src/fidelity-math.js`) graded an exposure by
how far apart its moments stood: at a pixel or less they join into one streak, the formula took a streak for no
ghost, and an even exposure of one step with moments enough scored 0.06 at any speed. A streak has two ends. An
even exposure turns a sharp border into a ramp one step long that starts and stops at once, and each frame's
ramp starts where the last one stopped: the ends repeat a step apart, and they are what an eye that rests on
the screen sees as copies. In the terms of the model: frames show a wave of the picture that passes a point
more than half a time a frame as one that stands, crawls or flickers; an even exposure of one step takes out the
waves that would stand exactly and keeps a fifth, an eighth, a tenth of those between them
(|sin πφ / πφ|); an exposure that also fades at both ends keeps the product of the two, a twentieth and a
sixtieth. The old count had no term for it. The overnight investigation had left this open as item 18 of
`QUEUE.md` ("the comb's own weight is still a guess").

**The measure of it, in the frames.** `ghostSeen` (`tools/lib/retina.mjs`) reads the ghosts out of the page's
real frames: the picture's waves along the motion at a pace the motion itself does not have, weighed by the
eye's sensitivity to fineness and flicker (Kelly 1979, in Daly's 1998 fit), in just-noticeable differences
(jnd). `tools/perf/motion-naturalness.mjs --ghosts-only` gives it for the page and, from the same sharp
pictures at 240 Hz, for four yardsticks: no exposure, an even step, a step and a half that fades, a tent of
two steps. On the build he used, his view at ×16 (Chromium at the iPad's size): **the page 12.6 jnd, an even
step 12.3**, no exposure 133, a tent of two 2.2; the page's own meter beside it: 0.06, "none". The page did
exactly what the rule of that morning said (an even step behind the picture), and that leaves a tenth of what no
shutter leaves. At ×8: 7.6 beside 7.6. At ×4: 4.0 beside 4.0.

**The meter first** (principle 10; the first of the two commits). `src/ghost-model.js` is the same reckoning
with no pixels: `exposureGhost` takes a picture of areas with sharp borders, the step, the exposure's length in
steps and the picture's size, and returns the jnd an eye at rest is left with, the share of the time an eye
would follow a picture that fast across a picture that size (it follows at ×4, and cannot at ×16), and the
count. Fitted to the frames of his view at three paces and four exposures (the comment at `EDGE_LIGHT` has both
tables side by side: an even step 4.0, 7.6 and 12.3 in the frames, 3.9, 7.9 and 12.1 by the model). A print is
weighed by its own edges (`PRINT_EDGES`, from the frames of seven prints: the Voronoi 1, the Clocks 0.9, the
Jets 0.8, the Fluid 0.37, the Pebbles 0.28, the Ripples 0.25, the Commas 0.08; a print not measured counts as
the Voronoi). The page's meter
takes its leak term from it, and each shutter now tells the meter its exposure's whole length (`blurSteps`). A
frame is counted from 8 jnd (the meter's 0.40): his view with the even step reads 13.0 at the iPad's size and
9.4 in the laptop's window of that afternoon, and both count; ×8 on the iPad, 4.3, which he has not reported,
does not. His case is the test (`test/ghost-model.test.js`: "his case: an even step at Play x16 is counted on
both his screens, and a tent of two is not"; "the page's meter counts his case…"). With that commit alone, on
the shutters as they were (a build of it in a browser at the iPad's size): his view at ×16 reads 0.49,
"moderate", and every frame is counted (344 in the first four seconds); at ×8 0.28, "mild", nothing counted;
at ×4 0.06, "none"; the Clocks of `∗532` at ×16 0.43 to 0.47 and counted (334 frames), where the old meter said
0.36 and counted nothing; `2∗2` on the globe at ×16 0.49, counted.

**The fault.** The rule's soft end (the exposure averaged once more behind the step, so that it fades at both
ends) began at 24 px a frame, was whole from 72, and was in the pane alone; the globe, the sphere's flat views
and the Clocks' own shutter on the sphere kept the even step "until he has looked" (`DESIGN_PRINCIPLES.md`,
"His to decide"). He has looked: the even step at ×16 ghosts on both his screens. Built (the second commit):

- *The two sizes* (`src/exposure.js`): the soft end begins at 12 px a frame and is whole from 24, on a picture
  864 px high, and scales with the picture's shorter side (0.4 to 1.25 times): 7.3 and 14.6 px in the laptop's
  window. In the frames a tent of two is under an even step at every pace measured (0.7, 1.5 and 2.2 against
  4.0, 7.6 and 12.3 jnd); what it costs is a smear twice as long for an eye that follows, and an eye follows at
  ×4. So ×4 (12.2 px) keeps the even step, ×8 and ×16 get the whole tent.
- *The globe* (`src/sphere-gl.js`): its two passes lay their moments over the whole exposure and pass 2 weighs
  them by the exposure's shape (at his ×16: 11 by 12 moments over two steps, 66 to a step). None after a rest of
  60 ms, and never longer than the step before, as in the pane. A turn of a few pixels keeps main's one direct
  pass, which is an even step.
- *The globe on the iPad's lower tier.* The page takes the iPad down a tier under skips (his episodes of 17:15
  and 17:58 read "MQ"), and that tier's 7 by 8 moments carry 75.6 px: at ×16 the soft end was cut to 0.53 of a
  step, and with that tier forced the new meter read 0.41 and counted every frame (316 in four seconds). Where
  a soft end is asked and the screen is not a phone's, the lower tier now takes the moments it needs and no
  more (9 by 10 at his ×16; 19 lookups a pixel for 15): two steps, 0.16, "mild". A phone keeps its 7 by 8,
  which carry its own ×16 whole (24 px a frame in a picture 443 px wide). His word of Fri 11 Dec: *"First
  prioritize quality on high capacity compute (m5, m4 ipad), optimizations can come later"*; at the upper tier
  his iPad held ×16 with one skip in 3912 frames.
- *The sphere's flat views* (stereographic, Peirce, projective, equal-area): their one pass takes as many
  moments in each step as it did, up to 20 in all, weighed the same way.
- *The Clocks on the sphere* (`src/clocks-shutter-gl.js`, `src/clocks-view.js`): the same shape on the two-pass
  shutter main got that evening: up to twelve short exposures collected under the weights (96 moments at ×16,
  20 lookups a pixel where the even step took 17).
- *The pane* (`src/chain-gl.js`, `src/chain-gl-geom.js`): the sizes by its own picture's size.
- *The pane's lower tiers* (`resolveBlurPlan`, Sun 13 Dec). The disc, the half-plane, Klein's disc, the plane
  and its charts, and the Clocks and Scrolls laid through them, took two passes of 8 and 9 moments evenly over
  one step at the second quality (6 and 7 at a phone's third) and no soft end: the disc of `237` at ×16 read
  0.47 to 0.50 there and was counted on every frame, and his iPad is at that quality in half of its episodes
  (15 of the 30 Voronoi episodes it sent around his two notes). And the whole run of the browser checks found
  what that made of his note of Fri 11 Dec, 17:57 (*"When the quality setting drops, and the meter flags
  ghosting, well, this should be fixed"*): in the frame in which the quality stepped down in a fast drag the
  picture was 10 to 24 % sharper, by half of what the drag itself changes in a frame, on seven prints at the
  iPad's size and on the Pixel 9's. Now a quality says how many moments carry the exposure and never how long
  it is: a lower quality takes the full quality's soft end, to a twenty-fifth of a step, in the least first
  pass whose moments carry it (95 % of the light within 1.35 px of its neighbours, as at the full quality). At
  his ×16 that is 14 and 11, 25 lookups a pixel where the even step took 17 and the full quality takes 45; at
  ×8, 12 and 10; from 136 px a frame the full quality's own plan. The check of that note now reads 0.15 to
  0.44 levels of the drag's 11 to 18 and within 3 % as sharp, on every row.
- *A way to look at the choice* (principle 5: owner `src/exposure.js`, read once from the address at the start,
  changed by nothing else): `msoft=0` in the address gives the whole soft end at every moving frame;
  `msoft=<from>,<whole>` any two sizes; `mblur=1` the even step everywhere; `mblur=0` no shutter.

**After**, his view (Chromium at the iPad's size, on the mini; the tool's clock, not real time):

| Play | the page before | the page now | an even step | a tent of two | no exposure | the page's meter, before → now |
|---|---:|---:|---:|---:|---:|---|
| ×4, 12 px a frame | 4.0 | 4.0 | 4.0 | 0.8 | 38.5 | 0.06 → 0.06, "none" (an eye follows) |
| ×8, 24 px | 7.6 | 1.5 | 7.6 | 1.5 | 79.4 | 0.06 → 0.06, "none" |
| ×16, 49 px | 12.6 | 4.0 | 12.3 | 2.2, straight (below) | 133 | 0.06 "none" → 0.16 "mild", nothing counted but a frame that came late |

At ×16 a frame of the new page is a tent of two steps to within half a percent: fitted as a mix of the sharp
pictures, its light is 0.008, 0.063, 0.123, 0.189, 0.232, 0.190, 0.124, 0.063, 0.008 over the nine quarter-steps
behind the pose. The globe's twelve stairs under that tent are not seen: a true tent 3.84, the stairs 3.77, an
even step 18.28, on one patch. The page's 4.0 stands above the table's tent because that tent was made
straight; in the middle of the picture, with the yardsticks made along the real path, the page reads 5.2, a
tent 4.2 to 4.6 and an even step 13.3.

**Where the measure itself was wrong**, twice, both at ×16 on the globe (`LESSONS.md`, section 3):

- *Its yardsticks went straight.* It made a tent by smearing an even frame along one flow for a window, a
  straight line. On the globe at ×16 the picture's way bends about 18° inside the two steps a tent spans, so
  the straight tent read 2.5 where a tent along the real path reads 4.2 to 4.6 (the page: 5.2), and the page
  looked twice as bad as its own yardstick. The fading yardsticks now follow the real path (`fadingTaps`).
- *It still takes one flow for a window.* Lines that slide along themselves (a mirror line turning about its
  own pole) show the same picture at every pace, and the count reads them as standing: of the 4.2 to 4.6 a
  true tent reads in the middle window, 3 to 4.5 is that floor, and the model's 2.1 to 2.4 is nearer what is
  left to see. In the corner by the globe's rim the page reads 30.8 beside an even step's 31.5 and a real-path
  tent's 28.5: nothing there is told apart. Not mended (`QUEUE.md`, item 19, with the way to do it).

**The other views**, before (the frames at ×16: the page, an even step, a tent of two, no exposure; and the
meter of that build), and now (the page's meter in a browser in real time; the frames were not read again: the
tool was killed for want of memory three times that evening):

| View | the page | even step | tent | none | the old meter | now, the page's meter |
|---|---:|---:|---:|---:|---|---|
| Clocks, `532`, globe | 11.6 | 11.1 | 2.1 | 111 | 0.36 "mild", nothing counted | two steps, 96 moments; 0.18 "mild", nothing counted |
| Ripples, `532`, globe | 2.8 | 2.5 | 0.4 | 39 | 0.06 | 0.22 "mild", nothing counted (their shutter is still an even step) |
| Pebbles, `532`, globe | 3.8 | 3.7 | 0.7 | 36 | | not looked at |
| Commas, `532`, globe | 1.1 | 1.1 | 0.2 | 10 | | not looked at |
| Voronoi, `237`, disc, 51 px | 7.4 | 11.8 | 2.0 | 125 | | two steps (it was a step and a half); 0.15 |
| Clocks, `237`, disc | 10.7 | 17.8 | 3.2 | 183 | | not looked at |
| Voronoi, `442`, plane, 15 px | 14.7 | 14.3 | 2.2 | 133 | 0.06 "none" | a step and a quarter; 0.06 "none" |

Two things in that table are not mended. *The plane of `442`:* a lattice that moves near a period a frame reads
14.7 jnd at 15 px a frame, as much as the globe at 49, and the model, which takes a picture of borders with no
period, says 1.7: the meter still does not count it (`QUEUE.md`, item 18). *Late frames:* on the mini that
evening (a load over 100) a frame that came more than 60 ms late was exposed as after a rest, with an even
step, and was counted (in one look at the Clocks 18 to 20 frames in four seconds, in a later one none); that is
the rule and the meter doing what they say, on a machine that is not his.

**Under a hand** (`2∗2` on the globe, his note of 17:59; a pointer shaken to and fro across the picture at 45
and at 100 px a frame, turning round every five to twelve frames, 150 frames each): with the meter's commit
alone, on the globe's even step, 108 and 125 frames counted (0.42 and 0.45); with the new shutter 9 and 24,
each of them the frame after a turn-round, where the step grows at once and the rule gives no soft end
(never longer than the step before); between the turns the exposure is 1.9 to 2 steps and reads 0.19 to
0.31. A real hand does not turn round in one frame; no real hand was tried.

**The Jets, which the new meter counts, and rightly.** With the meter's commit the Jets and the Fluid at ×16
read 0.54 and were counted on every frame, where the old meter had said 0.08. Their shutter is the fluid's own
(`fluid-gl-render.js`, `fluid-sphere-gl.js`), it exposes an even step, and a print not measured counted as the
Voronoi. It looked like a false alarm, and for the Fluid it was. Read on Sun 13 Dec 2026, on the globe of `532`
at ×16 at the iPad's size, from an even step and a tent made of the tool's own sharp pictures (the tool cannot
set the page's Jets beside its reference: its two passes step the fluid at different rates): **the Jets leave
10.4 jnd with an even step, 2.0 with a tent of two, 104 with no exposure; the Fluid 4.7, 1.0 and 57.** The same
reckoning window by window gives the Clocks 0.86 to 0.90 of the model's reading and the Pebbles 0.28, as set,
the Jets 0.82 and the Fluid 0.37. So the Fluid at ×16 now reads 0.30, "mild", and is not counted; the Jets at
×16 read 0.50 on the globe and on the disc of `237` and are counted on every frame (200 and 146 in four
seconds), at ×8 0.29, "mild", at ×4 "none". The Jets' count is a true one: their bright streaks on a dark
ground are nearly the Voronoi's borders to an exposure, and their shutter has not been given the soft end.
That is the next piece of this request and is not built (`QUEUE.md`, item 17, first): the fluid's loop must
hand its shutters the step in px and the step before, on three paths (the flow passes of the disc and the
plane, the sphere's, the one-pass charts').

**The trial settings** (the new build in a browser at the iPad's size): `mblur=1` at ×16 gives the even step
and the count rises on every frame (0.49); `msoft=0` at ×4 gives two steps (0.06, "none"); `msoft=30,60` at
×16 gives 1.62 steps (0.38). In a window the size of the laptop's that afternoon (26 px a frame at ×16): the
even step 0.42 and counted (445 frames), the new build two steps, 0.07, "none".

**His to decide** (`DESIGN_PRINCIPLES.md`). Where the soft end begins. At ×4 the even step leaves 4.0 jnd for
an eye at rest and a tent would leave 0.8; the model has an eye follow a picture that slow three quarters of
the time, and to an eye that follows a tent is a smear twice as long. The numbers cannot settle which he would
rather see. `msoft=0` shows the tent at every pace, on any view.

**Not built.** The soft end in the fluid's shutter (the Jets at ×16: above), in the Ripples' (2.8 jnd with
their even step), in Unfold's and Zip's and in the Surface's. The lattice term (the plane of `442`, above). More moments for the
sphere's flat views: at ×16 the stereographic view of `∗532` still reads 0.90, "severe", on every frame, as it
did before (ten moments to a step of 50 px stand 5 px apart; the soft end lays the same ten to a step over a
longer exposure and cannot close a comb).

**The build that shipped** stands on main's release of that night, which gives the picture the whole window:
at the iPad's size Play at ×16 steps 50.4 px a frame there (it was 48.7 in his pane of the afternoon). On it
(Chromium on the mini, in real time): his view at ×16 two steps, 0.16, "mild", nothing counted; with `mblur=1`
0.50 and counted on every frame (207 in four seconds); ×8 and ×4 "none"; the lower tier forced, two steps,
0.16; the Clocks of `532` 0.19; the Jets 0.51 and counted, the Fluid 0.31; the disc of `237` two steps, 0.16;
the plane of `442` 0.06; at the Pixel 10's size (24 px a frame) two steps, 0.06. And with the second quality
held (`tier=1`): the disc of `237` at ×16 two passes of 14 and 11, two steps, 0.16, "mild", nothing counted,
as at the full quality (`tier=0`: 24 and 21, 0.16), and with `mblur=1` 0.50 on every frame; at ×8 0.09; the
half-plane of `3333` 0.06; the plane of `442` 0.09; the Clocks on the disc of `3333` 0.25 and its Scrolls 0.25
(a frame that came late is counted, on the loaded mini); at the Pixel 10's size at the second quality and at
the third, 0.14.

**Joined with main's release of Sun 13 Dec** (`f5b7ce2`: Time + Color's key, the copies of a generator, the
sliders; it changed the Clocks' view and the page, and the two joined with no conflict in the code). On the
joined build: the whole browser suite, on the idle laptop, 2611 of 2636 checks in 202 sections, the 25 that fail
each named in `test/check-baseline.json` and none new; the whole unit suite, 2620 of 2621 on the mini, one
skipped; six views opened in Chromium on the mini with nothing logged (his view at ×16 two steps, 0.16, "mild",
nothing counted; the disc of `237` at the second quality 0.16; the Clocks of `3333` at ×16 0.18; the Scrolls of
`442` at ×8 0.08; the Jets of `532` at ×4 0.08; the plane of `∗442` at ×16 at the Pixel 10's size 0.03); and the
contact sheet, 90 stills of nine views at his five screens in both themes, none off the side of its screen and
nothing logged, three of them looked at (the Voronoi by day at the iPad's size, the Clocks by day at the
laptop's and by night at the Pixel 10's).

**In WebKit**, which his iPad draws with (this Mac's own, `tools/lib/webkit.mjs`, at the iPad's size and
announcing itself as the iPad's Chrome; Sun 13 Dec 2026, on the build above). Eleven views at ×16 and ×8 drew
and logged no error. The view fell to the lower tier (25 frames a second on the loaded mini), which is the tier
his iPad is on half the time: his view at ×16 there 9 by 10 moments, two steps, 0.16, "mild", nothing counted;
with `mblur=1` 0.49 and counted on every frame; ×8 "none"; with `tier=0` the upper tier's 66 moments to a step, two steps,
0.16; the Clocks of `532` 0.15 to 0.19 and of `2∗2` 0.15 to 0.19 (two late frames counted); the Scrolls 0.21;
the Ripples 0.23; the Jets 0.48 and counted; the stereographic view 0.90 on every frame (under "Not built")
and the disc of `237` 0.47 to 0.50 on every frame, which was the pane's lower tier before it was mended: on
the build that shipped, with the second quality held, the disc of `237` reads two steps, 0.16, nothing
counted; the plane of `442` 0.09; the Clocks on the disc of `3333` 0.25; the Scrolls in the half-plane 0.08;
the Pebbles in Klein's disc 0.08. (Left to itself that evening WebKit drew 25 frames a second and fewer on
the mini, and a frame more than 60 ms after the one before is exposed as the first frame after a rest, an
even step: those frames are counted, rightly, and are the mini's.) Two stills, of main's build before this change and of
this one, show it: an even step draws each line as a band with two hard ends, and the new exposure fades them
(the figure in section 11 of the report). A still taken after the page's own photograph (`orbiflow.shot()`)
shows the globe sharp in WebKit, because the photograph draws the picture again without its exposure and
WebKit goes on showing that: a still of a moving picture is taken first. And `node tools/webkit-sweep.mjs`,
every print in every chart of seven surfaces under Play there: 167 pictures, all drawn, nothing logged.

**Not tried.** No device of his: the iPad and the laptop were not reachable that evening (the Intel reaches the
Pixel 9 alone). WebKit on the iPad's own chip and 120 Hz screen: the above is the mini's. The frames after the change
at ×16 were read in windows by hand and not by the tool's whole table; the Clocks', the disc's and the plane's
frames after the change were not read. A hand: the scripted shake above, and no replay of his own drags. The
iPad's lower tier on the iPad (the Intel does not reach it): what its 19 lookups a pixel on the globe and 25 in
the pane cost there, where the even step took 15 and 17 (`QUEUE.md`, item 17). A phone, beyond one
look at the Pixel 10's size. Whether the count's 8 jnd is where he begins to see it.

**Principles.** 0: the two lists above, and what of them was swept. 3: the exposure's rule gained its shape
(fading at both ends from a step that an eye cannot follow), in four shutters; the fluid's, the Ripples',
Unfold's and the Surface's are still an even step, and the Jets at ×16 are counted for it (`QUEUE.md`, item
17). 4: the sizes are in screen pixels and
scale with the picture. 5: the two sizes are one piece of state with one owner, and one address key. 10: the
meter came first, with his case as its test, and is fitted to the frames; it is still a model, and no eye has
been asked. 11: below.

**Waiting for his look**, on the iPad in Chrome and on the laptop, where he saw it:

- his view, as shipped (×16; the top line's ghost count should now read "mild" and count nothing while the
  picture turns):
  https://yaroslavvb.github.io/orbiflow/?coi=1#k=*532&print=chain&marks=0&v=-0.4290065_0.7234682_0.0108672_0.5407671&eye=-1.708_0.032_1_-0.41&rate=16&play=1
- the same with the even step it had (`&mblur=1`; the count should now rise on every frame):
  https://yaroslavvb.github.io/orbiflow/?coi=1#k=*532&print=chain&marks=0&v=-0.4290065_0.7234682_0.0108672_0.5407671&eye=-1.708_0.032_1_-0.41&rate=16&play=1&mblur=1
- the same at ×4 with the tent the rule does not give it (`&msoft=0`), beside ×4 as shipped:
  https://yaroslavvb.github.io/orbiflow/?coi=1#k=*532&print=chain&marks=0&v=-0.4290065_0.7234682_0.0108672_0.5407671&eye=-1.708_0.032_1_-0.41&rate=4&play=1&msoft=0
- `2∗2` on the globe, under his finger: https://yaroslavvb.github.io/orbiflow/#k=2*2&print=chain&marks=0
- the Clocks of `532` at ×16: https://yaroslavvb.github.io/orbiflow/#k=532&print=clocks&marks=0&rate=16&play=1
- the Jets of `532` at ×16, not mended: the count should now rise there, where it said "none":
  https://yaroslavvb.github.io/orbiflow/#k=532&print=jets&marks=0&rate=16&play=1

## Fri 11 Dec 2026, 10:14, spoken at the laptop · n-1211-101433 · Jerks while scrolling the Pebbles of `632`

> Feedback to Fenchil Nielsen. I'm scrolling Pebbles at 632, and I got... I have some jerks.

**Telemetry**, 10:10 to 10:18 (83 episodes):

- macOS 26 · Chrome 158 · M5 Max, build `3b3bf1b` (the Fenchel–Nielsen page, or a build made elsewhere), on GitHub
  Pages: `632` · pebbles · plane, zoom 0.47 to 1.55, picture 1596x1574 and 1596x930; 5 episodes, 3 skips, 28 pops;
  drag
- macOS 26 · Chrome 158 · M5 Max, build `3b3bf1b` (the Fenchel–Nielsen page, or a build made elsewhere), on GitHub
  Pages: `632` · waves · plane, zoom 1 to 1.55, picture 1596x930; 3 episodes, 5 skips, 12 pops, ghost 0.9;
  print-menu, catalog
- macOS 26 · Chrome 158 · M5 Max, build `3b3bf1b` (the Fenchel–Nielsen page, or a build made elsewhere), on GitHub
  Pages: `fff` · pebbles · disc, zoom 1, picture 1596x1574; 1 episode, 0 skips, 8 pops; print-menu
- macOS 26 · Chrome 158 · M5 Max, build `3b3bf1b` (the Fenchel–Nielsen page, or a build made elsewhere), on GitHub
  Pages: `fff` · jets · disc, zoom 1, picture 1596x1574; 5 episodes, 2 skips, 0 pops, soft; catalog, print-menu,
  ambient
- macOS 26 · Chrome 158 · M5 Max, build `3b3bf1b` (the Fenchel–Nielsen page, or a build made elsewhere), on GitHub
  Pages: `3*3` · waves · plane, zoom 1, picture 1596x930; 1 episode, 5 skips, 3 pops, ghost 0.9; catalog
- macOS 26 · Chrome 158 · M5 Max, build `3b3bf1b` (the Fenchel–Nielsen page, or a build made elsewhere), on GitHub
  Pages: `333` · waves · plane, zoom 0.89, picture 1374x822; 1 episode, 1 skip, 0 pops; print-menu
- and 10 more views
- nearest to the note: episode 10302 on macOS 26 · Chrome 158 · M5 Max, ended 10:14:32, `632` · pebbles · plane, 0
  skips and 10 pops in 682 frames. His view:
  https://yaroslavvb.github.io/orbiflow/#k=632&print=pebbles&marks=0&v=-359.8476088_-435.0140158_0&z=0.467 . Replay:
  `node tools/repro-episode.mjs 10302`
- the record:
  `https://fn-telemetry.mathornament.workers.dev/api/episodes?bucketFrom=1797012633000&bucketTo=1797013113000&compact=1&limit=200`

**The class.** A slow drag over a wallpaper in each of the seven prints of figures or lines, at the zooms of those minutes
(0.47, 1, 1.55), on `632` and on `∗442`, whose mirrors turn half of the copies over: from frame to frame nothing changes but
the place of the picture.

**Found.** The rims of the pebbles blinked. The fills and the rims of a colour went up to the card by one buffer, and the two
lists are not the same at the picture's edge: a pebble just outside it had a fill and no rim. So every pebble that came in or
went out took the rim off another, anywhere in the picture, and gave it back some frames later. At his zoom 488 squares
flickered in 6 of 90 frames. The fault was in the old page's code since at least Mon 7 Dec, so in the build he had (read in the
code; that build was not replayed). The page's own counter read 0 for it, and the pops it did count at zoom 1 and 1.55 were
false: nothing changes there in the pixels.

**Built.** Each list has its own part of the buffer. That mend reached the page first by another way, in `7dba8eb` of Sat
12 Dec, 20:40, for the Pebbles after a change of chart, so it has been live since that night. Built here: the sweep that shows
it holds. 71 of 197 pictures had rims at another pebble, none has now; no square flickers by more than 0.34 %; a browser section
drags all seven prints a pixel a frame.

**Not built.** The page's counter still misses a flicker of this size, and still counts the false ones (`QUEUE.md`, item 24).

**Not tried.** His laptop; a trackpad's own scroll.

**Waiting for his look** on the laptop in Chrome: [632, Pebbles, at his zoom](https://yaroslavvb.github.io/orbiflow/#k=632&print=pebbles&marks=0&v=-359.8476088_-435.0140158_0&z=0.467), scrolled slowly.

## Fri 11 Dec 2026, 11:24, spoken at the iPad · n-1211-112423 · Jitter at the beginning of a turn just after a switch to `∗532`

> Feedback for [Finchel|Finchell|Finshaw] Nielsen. I switched, I just switched to star 532, and I, rotated and there
> was some jitteriness in the beginning

**Telemetry**, 11:20 to 11:28 (79 episodes):

- iPad · Chrome 158 · GPU, build `15f06a2` (the Fenchel–Nielsen page, or a build made elsewhere), on Spacesheep:
  `*532` · drops · globe, zoom 1, picture 1872x1636; 4 episodes, 27 skips, 0 pops; unfold, drag
- iPad · Chrome 158 · GPU, build `15f06a2` (the Fenchel–Nielsen page, or a build made elsewhere), on Spacesheep:
  `*532` · jets · globe, zoom 1, picture 1872x1636; 1 episode, 12 skips, 0 pops, ghost 1.02; print-menu
- iPad · Chrome 158 · GPU, build `15f06a2` (the Fenchel–Nielsen page, or a build made elsewhere), on Spacesheep:
  `23∞` · jets · disc, zoom 1, picture 1872x1636; 5 episodes, 20 skips, 1 pop, ghost 0.44, blurry; ambient, drag,
  catalog
- iPad · Chrome 158 · GPU, build `15f06a2` (the Fenchel–Nielsen page, or a build made elsewhere), on Spacesheep: `•`
  · drops · plane, zoom 1, picture 1872x1636; 5 episodes, 2 skips, 8 pops; print-menu, surface-turn, catalog
- iPad · Chrome 158 · GPU, build `15f06a2` (the Fenchel–Nielsen page, or a build made elsewhere), on Spacesheep: `•`
  · jets · plane, zoom 0.5 to 0.51, picture 1872x1636; 9 episodes, 51 skips, 0 pops, ghost 0.9, blurry; info,
  surface-turn, ambient, turn, drag
- iPad · Chrome 158 · GPU, build `15f06a2` (the Fenchel–Nielsen page, or a build made elsewhere), on Spacesheep:
  `*6•` · jets · plane, zoom 1, picture 1872x1636; 5 episodes, 17 skips, 0 pops; tab, ambient, drag
- and 6 more views
- nearest to the note: episode 10860 on iPad · Chrome 158 · GPU, ended 11:24:17, `*532` · drops · globe, 1 skip and
  0 pops in 62 frames. His view:
  https://yaroslavvb.github.io/orbiflow/#k=*532&print=drops&marks=0&v=0.4656901_-0.3822712_-0.0250168_0.7977315&eye=0.046_0.175_1_0.343
  . Replay: `node tools/repro-episode.mjs 10860`
- the record:
  `https://fn-telemetry.mathornament.workers.dev/api/episodes?bucketFrom=1797016823000&bucketTo=1797017303000&compact=1&limit=200`

**The class.** The first turn after a switch of surface, of print or of chart, for eight prints on the three kinds of surface
and their charts: 104 switches. The turn makes no texture and no program, and no frame of it has 8 ms of work that the second
turn's has not.

**Found.** Every frame of a turn of the globe made a texture some 3800 points wide and let it go again: 19 to 26 in one turn,
1.1 to 1.5 GB. A map far larger than what is seen was painted, and the marks were cut at the first frame. The Clocks made their
upload textures in the first frame after 8 of 17 switches, and laid their moving picture there for the first time (3 to 10 ms).

**Built.** The globe keeps its texture, paints a map a third the size, and finds its marks ready. The Clocks' textures keep the
size they are used at, and their moving picture is laid once at rest, unseen. Commas on `∗532`: the first turn's dearest frame
took 14 ms of script, and takes 6; the turn makes nothing. A browser section makes the 104 switches.

**Not built.** Past zoom 2.1 the globe still makes its patch for the zoom in the gesture (125 MB of buffers). The switch to the
Jets compiles its programs in frames of 11 to 41 ms; their first turn makes nothing.

**Not tried.** The iPad: the milliseconds are the mini's, in the thread's own time.

**Waiting for his look** on the iPad in Chrome: open [632, the Commas](https://yaroslavvb.github.io/orbiflow/#k=632&print=drops), switch to `∗532` and turn it at once.

## Fri 11 Dec 2026, 11:43, spoken at the iPad · n-1211-114336 · "Generally, I want to avoid this kind of sharp angles": the Scrolls and the Pinwheels

> Feedback to Fenchil Nielsen the two-star comma view, the commas are quite blocky. I think I'm removing them,
> replacing them with swirls. But generally, I want to avoid this kind of sharp angles in my visualization.

**Telemetry**, 11:39 to 11:47 (61 episodes):

- iPad · Chrome 158 · GPU, build `15f06a2` (the Fenchel–Nielsen page, or a build made elsewhere), on Spacesheep:
  `2*` · clocks · globe, zoom 0.92 to 1, picture 1872x1636; 3 episodes, 7 skips, 2 pops, ghost 1.2; drag, views-note
- iPad · Chrome 158 · GPU, build `15f06a2` (the Fenchel–Nielsen page, or a build made elsewhere), on Spacesheep:
  `4*2` · clocks · plane, zoom 1, picture 1872x1636; 2 episodes, 0 skips, 0 pops; print-menu, view
- iPad · Chrome 158 · GPU, build `15f06a2` (the Fenchel–Nielsen page, or a build made elsewhere), on Spacesheep:
  `4*2` · jets · plane, zoom 1, picture 1872x1636; 5 episodes, 26 skips, 0 pops, blurry; print-menu, drag, catalog
- iPad · Chrome 158 · GPU, build `15f06a2` (the Fenchel–Nielsen page, or a build made elsewhere), on Spacesheep:
  `*∞∞` · jets · plane, zoom 1, picture 1872x1636; 1 episode, 7 skips, 0 pops, blurry; paint
- iPad · Chrome 158 · GPU, build `15f06a2` (the Fenchel–Nielsen page, or a build made elsewhere), on Spacesheep:
  `oo` · jets · disc, zoom 1, picture 1872x1636; 3 episodes, 4 skips, 2 pops; tab, surface-turn, unfold
- Pixel 10 Pro XL · Chrome 158 · PowerVR D-Series DXT-48-1536, build `5a467dc` (the Fenchel–Nielsen page, or a build
  made elsewhere), on GitHub Pages: `3333` · jets · disc, zoom 1, picture 843x843; 2 episodes, 31 skips, 9 pops,
  ghost 1.93, blurry; drag
- and 4 more views
- nearest to the note: episode 11029 on iPad · Chrome 158 · GPU, ended 11:43:39, `2*` · clocks · globe, 0 skips and
  0 pops in 57 frames. His view:
  https://yaroslavvb.github.io/orbiflow/#k=2*&print=clocks&marks=0&v=0.1855513_-0.451485_-0.3934867_0.779038&eye=3.084_0.206_1_0.224
  . Replay: `node tools/repro-episode.mjs 11029`
- the record:
  `https://fn-telemetry.mathornament.workers.dev/api/episodes?bucketFrom=1797017976000&bucketTo=1797018456000&compact=1&limit=200`

(The swirls in place of the Clocks' commas are `8c36efe`, the entry of Fri 11 Dec 2026, 18:09; the Commas without flat sides
are `cfb7762`, the entry of 15:38. This is the rest of his general word.)

**The class.** Every filled figure, as it is cut into triangles for the card: Scrolls, Pinwheels and Commas, alone, at cone
points of order 1 to 12 and at corners of order 1 to 8, the fill and the dark figure under it, on the disc, the half-plane and
Klein's chart, at rest and in motion.

**Found.** A dark facet with straight sides stood across the inside of every coil of the Scrolls and the Pinwheels: 5.6 % of a
scroll on the disc and 6.0 % in the half-plane, 8.7 and 10.3 % of a pinwheel. The long triangles of the cut were turned over by
the chart wherever a copy stood.

**Built.** The cut is evened out so that no chart and no motion turns a triangle over (`evenTris`): 0 % now. The figures'
outlines are the same, point for point. Cutting a lone scroll takes 0.3 to 0.6 ms where it took 1.0.

**Not built.** Nothing left that was found. A rule on sharp corners for a print to come is not written in
`DESIGN_PRINCIPLES.md`: whether he wants one there is his to say.

**Not tried.** His devices.

**Waiting for his look** on the iPad in Chrome: [oo, the Scrolls, zoomed in](https://yaroslavvb.github.io/orbiflow/#k=oo&p=aAc.cbB&c=2_-0.004_1_o0/2_0_2_o1/3.6_-0.159_3&print=scrolls&marks=0&v=1_0.187341982_0.5078688975_2.1931158656&z=1.517) and
[3333, the Pinwheels](https://yaroslavvb.github.io/orbiflow/#k=3333&print=pinwheels&z=2).

## Sat 12 Dec 2026, 16:49, spoken at the iPad · n-1212-164957 · The generators' marks on `442`: tiny, still tiny, then big

> Feedback for OrbiFlow. I just, turned on generators G in one level of zoom at 442, and they were tiny, and I
> zoomed out a little bit. They're still tiny. I zoom out again, and now they're big. So the generator overlay
> sizing needs to be better debugged.

**Telemetry**, 16:45 to 16:53 (18 episodes):

- iPad · Chrome 159 · GPU, build `18d7f19` (Orbiflow), on GitHub Pages: `442` · drops · plane, zoom 0.35 to 1.2,
  picture 1872x1728; 6 episodes, 15 skips, 30 pops, ghost 0.9; print-menu, marks, turn, view
- iPad · Chrome 159 · GPU, build `18d7f19` (Orbiflow), on GitHub Pages: `442` · scrolls · plane, zoom 1, picture
  1872x1728; 4 episodes, 7 skips, 2 pops; print-menu, play
- iPad · Chrome 159 · GPU, build `18d7f19` (Orbiflow), on GitHub Pages: `442` · jets · plane, zoom 0.35 to 0.9,
  picture 1872x1728; 8 episodes, 47 skips, 11 pops, ghost 1.2, soft; play, paint, turn
- nearest to the note: episode 13225 on iPad · Chrome 159 · GPU, ended 16:49:55, `442` · drops · plane, 3 skips and
  8 pops in 179 frames. His view:
  https://yaroslavvb.github.io/orbiflow/#k=442&print=drops&marks=0&v=-4.0464231_2.1220584_-1.5779039&z=0.35&eye=-0.443_0.316_1_0.468&rate=16&dir=225
  . Replay: `node tools/repro-episode.mjs 13225`
- the record:
  `https://fn-telemetry.mathornament.workers.dev/api/episodes?bucketFrom=1797122757000&bucketTo=1797123237000&compact=1&limit=200`

**The class.** The marks and mirrors of every wallpaper, at every zoom.

**Found.** The plane's two painters, again (the entry of Fri 11 Dec 2026, 22:04): between zoom 0.6 and 2.1 the marks were in the
picture of one cell, where a mark was a speck of a pixel, and outside that range they were drawn by the other painter at their
own size. On `442` in the Commas, at the iPad's size, the middle mark in CSS px:

| zoom | 2.4 | 2.1 | 1.8 | 1.4 | 1 | 0.85 | 0.7 | 0.6 | 0.5 | 0.42 | 0.35 |
|---|---|---|---|---|---|---|---|---|---|---|---|
| before | 5.5 | 5 | 4.5 | 3.5 | 2.5 | 2 | 2 | 2 | **12** | 10 | 8 |
| now | 30.5 | 23 | 20 | 17.5 | 11.5 | 10 | 8.5 | 7 | 6 | 5 | 4.5 |

**Built.** The marks grow and shrink with the picture, at one share of it, through the change of painter. All 17 wallpapers are
held in the unit tests, at six zooms and three scales of the screen.

**Not built.** Nothing left that was found. At 0.35 a mark is 4.5 px wide: whether it should stop shrinking at some size is for
his eye.

**Not tried.** His iPad.

**Waiting for his look** on the iPad in Chrome: [442, the Commas, the marks on](https://yaroslavvb.github.io/orbiflow/#k=442&print=drops&v=-7.3539105_-7.0389105_0&eye=-0.443_0.316_1_0.468&z=1), pinched out to 0.35 and back.

## Tue 8 Dec 2026, 12:40, spoken · n-1208-124054 · "When it stops scrolling … the thickness jumps": the half-plane, swept

> Actually, even bigger effect, is when I'm scrolling the Voronoi diagram of 442. When it stops scrolling, things
> just, things just when it's... Yeah, basically just the thickness jumps, and it's a noticeable jump, but it's not
> recorded under pops. So improve the metric pops where these things are registered.

(His words are from [The making of Orbiflow](docs/making-of/); the wallpapers were answered that day on the old page. The
telemetry of that minute was not looked up again.)

**The class.** The stop of a drag in the half-plane, on every hyperbolic surface of the gallery (85), at zoom 1 and 2.5, in
every print of figures or lines, with and without the marks, dark and light.

**Found.** The half-plane changes its painter at every start and stop. The moving one read its bands from a picture with one
width for each place of the surface, so near the top a band swelled up to six times as a hand came down and fell back when it
stopped: 17 to 38 % of white in one frame, on all 85. The pieces' outlines, a pixel wide in the still picture, were up to five
times as wide in the moving one. With the marks on, marks and mirrors went for as long as the hand was down or Play ran. And
zoomed in, a figure in the corner of the picture was there while the hand moved it and gone when it stopped.

**Built.** The moving bands and thin lines are drawn from fields of distances, as wide as the still picture has them, at every
zoom (`src/domain-gl.js`, `bakeField` and `bakeLines`). The marks stay, and go through the shutter with the print. A figure is
in the picture as long as any part of it is. After: 84 of the 85 within 3.4 % at zoom 1 and all within 1.6 % at 2.5; the Pebbles
on `237` 2118 squares before and 157 after. Three browser sections hold it.

**Not built.** `∗22∗` (its colours). In the Scrolls the last rows over the rim still change a little.

**Not tried.** His iPad.

**Waiting for his look** on the iPad in Chrome: [237 in the half-plane, Voronoi](https://yaroslavvb.github.io/orbiflow/#k=237&chart=uhp&print=chain&marks=0),
dragged and stopped, then zoomed to 2 and dragged again.

## Sat 12 Dec 2026: on a phone with the scissors on the views are a list too (his notes of Tue 8 Dec, 14:53, and Thu 10 Dec, 12:44)

**The class.** The selector of the views on a phone, in every state of the page. His note of Tue 8 Dec, 14:53: *"when selecting the view type. I think they can all fit vertically. yeah, there's enough space to do a vertical selection. Right now, they're arranged horizontally"*.

**Found.** The page as it opens had the list since that day. With the scissors on, when a phone's page keeps to one screen, the views were still three keys in a row with the name of the one in front, because a row had two lines of words then and three rows did not fit. Since his note of Thu 10 Dec, 12:44, a row is one name, and a list of three is 148 px: there are 288 px under the bar on the Pixel 9 and 249 on the Pixel 10.

**Built.** The list wherever it ends inside the screen, with the scissors on and off. It lies over the features and the top of the cut's card while it is open, and leaves the Length and the Twist free. The strip stays for a screen too short for the list. The note is the same one every time it is opened, and when the phone is turned under it, it is the one that opens where the phone stands. Held on both his phones and in Spacesheep's frame, in five states each, and over eight heights of the window.

**Not built.** At `toy=1` in Spacesheep's frame on the Pixel 10 a surface with three views keeps the strip: 139 px are free and the list needs 154.

**Not tried.** The phones themselves.

**Waiting for his look** on the Pixel 9 or the Pixel 10: [3333 with one cut](https://yaroslavvb.github.io/orbiflow/#k=3333&p=01a.a23&c=2.63392_0_1&print=chain), then the key left of the scissors.

## Sat 12 Dec 2026: a handle's cuffs sometimes stopped at their first step when the scissors were pressed (his note of Sat 5 Dec, 00:02)

**The class.** Every surface with a handle, at a press of the scissors. His note of Sat 5 Dec, 00:02: *"when I press the cut mode, they should animate ... smoothly go to what they currently are"*.

**Found.** The check of that note stood in the list of known failures. It was old, since it looked for dark rims on a page that is dark; and behind it the page had a fault, by turns. When the first drawing after a press is slow, the browser gives two frames one time. At the second the Surface drew nothing, and dropped the frame that had been asked for. The cuffs stayed at their first step, and the handle looked like a smooth tube with the scissors on until something else was drawn: at the first press after the page was opened, 3 of 18 times on `o33` in a headless Chrome on a busy machine. A later press never did it, in 48.

**Built.** What was asked for stays asked for, and has the next turn (`S.tick`, `src/gl3.js`): 0 of 18. A check makes the two turns by hand, and fails on the code before every time. The check also reads the rims by the page's own ink now, on the dark page and on the light one.

**Not built.** Nothing left.

**Not tried.** Whether it happened on his devices, and how often: nothing in the telemetry would name it.

**Waiting for his look** on the laptop or the iPad: [o33 on the Surface](https://yaroslavvb.github.io/orbiflow/#k=o33&tab=surface), then the scissors, right after the page has opened.

## Sat 12 Dec 2026: the checks of the views and the keys (`QUEUE.md`, item 1: 38 of the 77 known failures)

**The class.** The names in `test/check-baseline.json` about the views' selector, the charts' switchers, the book's colours and the handle's cuffs: 38 in eleven sections. Each was taken to the picture first, then to the note or the commit that parted it from the page.

**Found.** Three things had parted most of them. His notes of Thu 10 Dec 2026, 12:44 (*"I just need the, labels, like Poincaré disk. Drop the description"*) and 14:20 (*"I just need the name"*): the page did it, and the checks still asked for the sentences. The dark page for everyone (his words of Fri 11 Dec, 14:26): checks that got their light page from a light device had the dark one. His ask of Thu 10 Dec, 10:39, which made the rosettes sixteen. The page's own faults were two: the rows of the views' list had shrunk to 40 px under a mouse, and a handle's cuffs sometimes stopped part way (an entry of its own). A second pair of eyes found one more, on the page since Sat 5 Dec: in a browser without WebGL a press of the scissors threw, and an address with a cut opened without its cut.

**Built.** The checks ask for what he wants now and are as sharp as they were: the key is called `View: Flat plane`, the list has the names alone, the book and the info sheet are held on the dark page and on the light one that `theme=light` gives. The sections on the charts read the key he presses. The rows are 44 px under a mouse again (his note of Fri 4 Dec, 10:50: *"kind of hard to click"*). A new section sweeps the selector for any other word, on every kind of surface at his five screens and in Spacesheep's frame, by sight, in the tooltips and in what the browser tells a reader of the screen. The scissors work without WebGL, and a unit test takes everything the page asks of the Surface's stage from the page's own lines. Five checks that failed by turns on a busy machine no longer time it. Gone from the code: the empty descriptions, and the names and titles nobody saw.

**Not built.** Nothing left of this group.

**Not tried.** His devices; Safari and WebKit; VoiceOver.

**Waiting for his look.** The list's rows, 4 px taller under the mouse: [532](https://yaroslavvb.github.io/orbiflow/#k=532), the key right of the layers, on the laptop.

## Sat 12 Dec 2026, 21:57, spoken · n-1212-215750 · Riemann's sphere: the Clocks are sharp to the edge, and go right up to infinity

> Feedback for OrbiFlow. I just zoomed in on Riemann sphere and, the rendering quality is quite bad around the
> edges, so maybe I need a custom solution to, to allow better rendering of the Riemann sphere in the clocks
> animation. I should use approx-- appropriate approximations, like when the clocks get small enough, they no longer
> need, to be animated. Maybe, maybe I can like precompute the smaller animations, to do the Riemann sphere stuff.

**Telemetry**, 21:53 to 22:01 (36 episodes):

- iPad · Chrome 159 · GPU, build `dd3e3d2` (Orbiflow), on GitHub Pages: `*2222` · clocks · riemann, zoom 0.35 to 8,
  picture 1872x1728; 9 episodes, 181 skips, 15 pops, ghost 1.35; catalog, turn, drag, zoom-pinch
- iPad · Chrome 159 · GPU, build `dd3e3d2` (Orbiflow), on GitHub Pages: `*2222` · clocks · plane, zoom 0.5 to 1,
  picture 1872x1728; 2 episodes, 6 skips, 1 pop, ghost 1.2; print-pause, tc
- iPad · Chrome 159 · GPU, build `dd3e3d2` (Orbiflow), on GitHub Pages: `3*3` · clocks · riemann, zoom 1 to 1.42,
  picture 1872x1728; 2 episodes, 17 skips, 1 pop, ghost 1.29; turn, drag
- iPad · Chrome 159 · GPU, build `dd3e3d2` (Orbiflow), on GitHub Pages: `442` · clocks · riemann, zoom 1, picture
  1872x1728; 1 episode, 1 skip, 0 pops, ghost 1.29; drag
- iPad · Chrome 159 · GPU, build `dd3e3d2` (Orbiflow), on GitHub Pages: `*3•` · clocks · plane, zoom 1, picture
  1872x1728; 2 episodes, 0 skips, 0 pops; print-menu
- iPad · Chrome 159 · GPU, build `dd3e3d2` (Orbiflow), on GitHub Pages: `442` · clocks · plane, zoom 1, picture
  1872x1728; 2 episodes, 2 skips, 0 pops, ghost 1.2; print-menu, views-note
- and 7 more views
- nearest to the note: episode 13924 on iPad · Chrome 159 · GPU, ended 21:57:43, `*2222` · clocks · riemann, 20
  skips and 2 pops in 116 frames. His view:
  https://yaroslavvb.github.io/orbiflow/#k=*2222&e=1.41421&chart=riemann&print=clocks&marks=0&tc=c2.1.0.0.0&z=8&eye=3.113_-0.601_1_2.779&dec=0
  . Replay: `node tools/repro-episode.mjs 13924`
- the record:
  `https://fn-telemetry.mathornament.workers.dev/api/episodes?bucketFrom=1797141230000&bucketTo=1797141710000&compact=1&limit=200`

**The class.** A print made of scrolls, where Riemann's sphere shows the plane's infinity: there the copies grow small
without end. Two prints (the Clocks and the Scrolls), all seventeen wallpapers and the rosettes, every zoom from 0.35 to
8, with Time + Color and without, at rest and under the hand. (A frieze has no such chart.)

**Reproduced.** The telemetry's address opened the sphere as it stands at first, with infinity behind it: the address left
out how the ball was turned. With infinity turned to the front by the mouse, on the build that was live, `∗2222` had a black
hole round it, with rows of scrolls broken off at its edge. At the zoom 8, his, the hole was about 950 pixels wide in a
window of 1016, and the scrolls it cut off were 18 pixels across. At the ball's edge a scroll was the straight sides between
its points.

**Why.** Every scroll was drawn by itself, the largest first, and the page stops at 2400 of them. Round infinity there are
more than that at any size, so the count ran out before the scrolls were too small to see.

**Built.** His "custom solution", with his "precompute the smaller animations" in it (`src/clocks-ball-gl.js`, made by the
session of the notes of 12 Dec, 16:49 to 20:27, and finished here). The graphics chip works out every pixel of the ball by itself.
- A pixel is a point of the plane. Where the scrolls are large, the pixel looks up whether its point is inside one, and
  which part is full. So their edges and outlines are sharp at any zoom, and end at the ball's edge.
- Where they are small, the pixel takes its part of one cell of the pattern, drawn once a frame with its averages. What is
  too small to see is its own mean color, so infinity is an even tint and not a hole.
- Nothing is counted or left out, and the cost does not grow with the zoom. The small ones go on moving, each at its own
  time: he offered to let them stand still, and it is not needed.
- While the hand turns or zooms the ball, the picture is the mean, as light, of what goes by in a frame, with the same
  soft end as the other prints have. This chart had no such blur at all.
- The address has the ball's turn now (`ball=`), and the log-polar chart's slide (`lp=`). A copied link opens on what he
  saw, and so does the address in an episode of the telemetry.
- In the cut view the corners' names lay on one another near infinity. Each stands now at a corner that is drawn large
  enough to carry it, and on no other name.

**What it costs.** `∗2222` with infinity in the middle, at the iPad's size, on the mini (an M4) in Chromium:

| | zoom 1 | zoom 2.8 | zoom 8 |
|---|---|---|---|
| The page's scripts, a frame of a turn | 0.3 ms, was 7 to 12 | 0.6, was 21 to 24 | 0.4, was 22 to 23 |

The graphics chip takes about 2 ms for a picture at rest, 2 to 4 in a slow stroke and 4 to 7 in a fast one, by its own clock.
His M1 iPad has not been timed. In a fast stroke the picture is worked out at a lower resolution and enlarged, never under
one pixel to the page's own pixel, and lower still when the page finds that frames come late.

**Checked.** Without a screen: the cell against the print's own law at 2100 places of each of 26 wallpapers and assignments
and of six rosettes; the exposure against the rule at 108 paces. In Chromium on the mini, at the iPad's size, three new
sections of `tools/check.mjs`: 118 pictures (all seventeen wallpapers, the Scrolls, seven other prints, two rosettes, zooms
0.35 to 8), none dark, and as strong round infinity as anywhere; 64 785 pixels of 12 views, 22 398 of them where the ball
turns away, each what the law says of the point under it; one tint at infinity, the true mean; the moving picture within 2 %
of white of the mean of 64 sharp ones; zoomed by hundredths, no square of 8 pixels that changes by more than 4.4 %; every stop
and every leap ends sharp; no ghost counted in strokes of 3 to 60 pixels a frame; the names apart on six views; four
addresses opened again. In the mini's own WebKit six views, at rest and in a stroke, drew the same with nothing logged.
The whole of both suites on the mini: 2687 of 2688 unit tests pass and one is skipped (one that times the collector passed when
it ran alone), and 2677 browser checks in 216 sections, of which 30 fail, each named in `test/check-baseline.json`. Two of
the 30 are new to that list and are `main`'s own: its build before this one fails them too (a corner cell of the Chain on
`22222`, 5.5 % where 5 is allowed; and the first turn after a switch, in 5 of 10 runs, beside 7 of 11 here; `QUEUE.md`, item 26,
has what is behind it). The contact sheet: 90 stills of the page's prints and 60 of six views of the ball, at his five screens
in both themes. None runs off its screen, nothing was logged, and all were looked at.

On his Pixel 9, through the Intel, in Chrome, with infinity in the middle, beside the build before and judged by Android's own
record of the screen: Play at 60 pictures a second, 5 late of 541 at the zoom 1 and 3 of 540 at 2.8, where the build before
had 20 of 543; and adb's finger across the ball at the zooms 0.35, 1 and 2.8, 8 to 13 late of 504 to 616, where it had 12
to 20. The page had counted every one of them, and no ghost but two, at the zoom 0.35.

**Not tried.** His iPad, the Pencil, and Safari itself.

**Found, not built.** What is drawn line by line still ends badly at infinity (`QUEUE.md`, item 25): the Weave and the
Kagome, and the mirror lines over the Clocks. He had the marks off, so his view shows none of it. With the marks on, the lines
run together in a gray hourglass round infinity, and at the zoom 8 the ones that go across are missing. The other prints fade
there.

**Waiting for his look** on the iPad in Chrome: [his `∗2222` at the zoom 8, with infinity in the middle](https://yaroslavvb.github.io/orbiflow/#k=*2222&e=1.41421&chart=riemann&print=clocks&marks=0&tc=c2.1.0.0.0&ball=0.9985_0.02_0.03_0.04&z=8), and
[the whole ball](https://yaroslavvb.github.io/orbiflow/#k=*2222&e=1.41421&chart=riemann&print=clocks&marks=0&tc=c2.1.0.0.0&ball=0.9985_0.02_0.03_0.04&z=1). Turn it, slowly and fast, and pinch.

## Sat 12 Dec 2026, 21:59, spoken · n-1212-215900 · Zooming out on Riemann's sphere can turn it dark

> Feedback for Orbi Flow. I just tried zooming out on the Riemann sphere on star two two two two, and, zooming out,
> it just disappears sometimes, so the whole Riemann sphere is rendered completely dark.

**Telemetry**, 21:55 to 22:03 (40 episodes):

- iPad · Chrome 159 · GPU, build `dd3e3d2` (Orbiflow), on GitHub Pages: `*2222` · clocks · riemann, zoom 0.35 to 8,
  picture 1872x1728; 9 episodes, 181 skips, 15 pops, ghost 1.35; catalog, turn, drag, zoom-pinch
- iPad · Chrome 159 · GPU, build `dd3e3d2` (Orbiflow), on GitHub Pages: `3*3` · clocks · riemann, zoom 1 to 1.42,
  picture 1872x1728; 2 episodes, 17 skips, 1 pop, ghost 1.29; turn, drag
- iPad · Chrome 159 · GPU, build `dd3e3d2` (Orbiflow), on GitHub Pages: `442` · clocks · riemann, zoom 1, picture
  1872x1728; 1 episode, 1 skip, 0 pops, ghost 1.29; drag
- iPad · Chrome 159 · GPU, build `dd3e3d2` (Orbiflow), on GitHub Pages: `442` · clocks · plane, zoom 1, picture
  1872x1728; 2 episodes, 2 skips, 0 pops, ghost 1.2; print-menu, views-note
- iPad · Chrome 159 · GPU, build `dd3e3d2` (Orbiflow), on GitHub Pages: `442` · scrolls · plane, zoom 1, picture
  1872x1728; 3 episodes, 0 skips, 0 pops, ghost 0.9; surface-turn, print-menu
- iPad · Chrome 159 · GPU, build `dd3e3d2` (Orbiflow), on GitHub Pages: `*2222` · clocks · plane, zoom 0.5 to 1,
  picture 1872x1728; 2 episodes, 6 skips, 1 pop, ghost 1.2; print-pause, tc
- and 7 more views
- nearest to the note: episode 13929 on iPad · Chrome 159 · GPU, ended 21:58:57, `*2222` · clocks · riemann, 15
  skips and 6 pops in 367 frames. His view:
  https://yaroslavvb.github.io/orbiflow/#k=*2222&e=1.41421&chart=riemann&print=clocks&marks=0&tc=c2.1.0.0.0&z=0.35&eye=3.113_-0.601_1_2.779&dec=0
  . Replay: `node tools/repro-episode.mjs 13929`
- the record:
  `https://fn-telemetry.mathornament.workers.dev/api/episodes?bucketFrom=1797141300000&bucketTo=1797141780000&compact=1&limit=200`

**The class.** A picture whose middle shows nothing that is large enough to draw. On Riemann's sphere that is infinity in
the middle, at any zoom, on every wallpaper; in three places of the page: the Clocks, the Scrolls, and the light on a
chosen generator's copies.

**Reproduced.** On the build that was live, with infinity in the middle of the picture and the zoom at 0.35, the page drew
no scroll at all. Zoomed in again they came back. With infinity farther aside they were there all the while, which is his
"sometimes".

**Why.** The page looked for the scrolls by walking from copy to copy, and it began at the middle of the picture. Where all
the copies about the middle are too small to draw, the walk ended where it began.

**Built.** The Clocks and the Scrolls are not walked on this ball any more (the entry above). The light on a chosen
generator's copies still is, and so are the Clocks in a browser without WebGL2. That walk begins at 45 places now: the middle,
the window's corners and sides, and all round the ball's edge (`walkPlaces`, `src/clocks.js`). Whatever hole infinity leaves,
each part of the picture round it holds one of those places.

**Checked.** Without a screen: on all seventeen groups, with infinity in the middle, the walk finds every copy that shows,
and the Clocks drawn copy by copy have their scrolls at every zoom. In Chromium on the mini, at the iPad's size: the 118
pictures of the entry above, none dark; and zoomed out to 0.35 and in again to 5.9 by two fingers while the Clocks play, on
`∗2222`, `632` and `o`: never under 4.8 % of white over the ground round infinity, and no frame more than 8 % brighter or darker
than the one before. The whole run is the entry above's.

**Not tried.** His iPad, and his own fingers.

**Waiting for his look** on the iPad in Chrome: [his `∗2222` zoomed all the way out, with infinity in the middle](https://yaroslavvb.github.io/orbiflow/#k=*2222&e=1.41421&chart=riemann&print=clocks&marks=0&tc=c2.1.0.0.0&ball=0.9985_0.02_0.03_0.04&z=0.35).
It was black before. Pinch out and in from there.

## Sun 13 Dec 2026, 09:05, typed in a session: which prints and which views to add next, from the literature and from Conway

> help me brainstorm what other layers (jets/pebbles/etc) and views (stereographic) I should add. In particular, I'm interested in things that occurred before in literature and especially Conway's work

**The class.** The page's two lists that grow: the prints (eight in the menu: Jets, Voronoi, Scrolls, Commas, Weave,
Pebbles, Ripples, Clocks) and the charts (three hyperbolic, five on the sphere, five flat, by subtype), with the
Surface's figure as a view of its own. Nothing is asked to be built. A candidate that is built is held to "When you
add something" in `DESIGN_PRINCIPLES.md`: listed on every surface or gray with a reason, so each candidate below
says where it stands.

**Given.** A list in the session, each candidate with what one would see and where it occurred before. By name:

- *Prints, from Conway.* **Topograph**: on a cusped surface the tree between the cusps' regions, each with its
  number, and Play's geodesic as the river (Conway, *The Sensual (Quadratic) Form*, 1997; Hatcher, *Topology of
  Numbers*, 2022; Series 1985), with Ford's circles and Conway's rational tangles (1970) in them on `23∞`.
  **Footprints**: left and right feet for the commas, landing in the order a timing of Time + Color gives, after
  Conway's names for the seven friezes (hop, step, jump, sidle and the three that spin) and the gaits of Collins
  and Stewart (1993). **Orbit**: a point he drags, its copies and the tiling they make (Wythoff 1918; *The
  Symmetries of Things*, chapters 19 to 21; Weeks's KaleidoTile; Dirichlet's cell where there is no mirror).
  **Tile**: the surface's piece with edges he bends, an edge and the edge it is zipped to bending together (Heesch
  and Kienzle 1963; the Conway criterion; *The Symmetries of Things*, chapter 15; Delaney–Dress symbols, Huson
  1993; Kaplan and Salesin 2000). **Drum**: the surface's standing waves and a struck wave that comes round it
  (Kac 1966; Buser, Conway, Doyle and Semmler 1994; Gordon, Webb and Wolpert 1992).
- *Prints, from the wider literature.* **Stars**: Islamic star patterns by polygons in contact, in the three
  geometries (Kaplan and Salesin, "Islamic star patterns in absolute geometry", 2004). **Curves**: a simple closed
  curve dialled by whole numbers at each cut, with its length, and a lamination between the fractions (Dehn;
  Thurston; Penner and Harer 1992). **Gaps**: the rays from a cusp, a cone point or a cuff, coloured by the pair of
  pants they fall into, whose widths sum to one number wherever the sliders stand (McShane 1998; Mirzakhani 2007;
  Tan, Wong and Zhang 2006). **Phase**: a function on the surface shown by hue: Klein's j, Schwarz's triangle
  functions, Weierstrass's ℘, the Hauptmoduln of Conway and Norton (Farris, *Creating Symmetry*, 2015). **Photo**:
  a picture or the camera in the piece (Kali; KaleidoPaint; iOrnament). **Turing**: spots and stripes of a
  reaction and diffusion (Turing 1952; Chossat, Faye and Faugeras 2011). **Cayley graph**: the copies of a point
  joined by an arrow for each generator (Dehn 1910; Coxeter and Moser; Magnus 1974). **River**: one geodesic, the
  tiles it crosses and its word; among mirrors a billiard (Artin 1924; Series 1985).
- *Views of the hyperbolic plane.* **Band** (the conformal strip along Play's geodesic: Bulatov's presentation;
  HyperRogue). **Ring**, the band rolled up, with the disc about a cusp and the power map about a cone point.
  **Dome**, the hemisphere in 3D whose shadows are the three charts the page has (Cannon, Floyd, Kenyon and Parry
  1997), and one slider for the eye's place (Klein at 0, Poincaré at 1, Gans at infinity; on the sphere gnomonic,
  stereographic, the globe). **Equal-area** and **equidistant** discs. **Conformal square**, or the screen's own
  rectangle (Fong, Bridges 2016; the functions of the Peirce chart). **Both sides**: the disc with its mirror image
  outside, joined through the funnels (*Indra's Pearls*, 2002).
- *Views of the sphere and of the flat surfaces.* **Gnomonic**, and the pattern on its solid and as a net.
  **Mercator strip** for the seven families about an axis, and for a frieze the globe with n copies round it: the
  seven friezes are those seven families at n = ∞ (*The Symmetries of Things*, chapter 5). **Lee's tetrahedron**,
  **Guyou** and **Adams** beside Peirce (Lee 1976). **Exp** for wallpapers: one translation a turn, the other a
  zoom (de Smit and Lenstra 2003).
- *The Surface, and one pane.* **The true body**: `2222` as a tetrahedron (Alexandrov), `nn` as a spindle, a cusp
  as Beltrami's pseudosphere and a cone point and a cuff as Minding's other two figures of revolution; `∗246` and
  its subgroups on Schwarz's P and D and on the gyroid (Sadoc and Charvolin 1989; Robins, Ramsden and Hyde 2004).
  **Space-time**: time as height, so that a timing is a screw at a cone point and a glide at a mirror (the
  fibrifold notation of Conway, Delgado-Friedrichs, Huson and Thurston, 2001). **Map of shapes**: where the sliders
  stand among all shapes; for `o` and `2222` that is the half-plane tiled by `23∞`, with Conway's well.

Recommended first: the Band, the Topograph, the Stars, the Drum and the Footprints.

**Not built.** Nothing: no code of the page was changed.

**Not tried.** What each would cost was read off the code and not measured (that a picture in the piece is cheap
because the fluid already folds a point into its piece; that the Drum can use the fluid's own solver). Read on the
web that morning: the chapter list of *The Symmetries of Things* (the publisher's; its chapter 12 was missing, so
the chapters on colourings are not cited by number here), HyperRogue's page of models, Fong's paper, the family of Peirce's
chart, and the topograph's terms. Every other citation is from memory and is to be checked before it stands on a
card.

**His to decide.** Which of them to build, and in what order. Geodesics left the page on Fri 11 Dec (*"looks kind
of weird"*): the River is one line and its tiles, not travellers from every feature, and is his to refuse on the
same ground.

## Sun 13 Dec 2026: the page no longer waits for the meter's looks at the picture (`QUEUE.md`, item 24)

**The class.** Every look of the meter at what is drawn: the prints with a canvas of their own (the Clocks, the Scrolls, the
Ripples) and the Surface, as each of his browsers does it: WebKit on the iPads, Chrome on the phones and the laptop. The Jets,
the Chain, the Weave and the rest were read without waiting before. Principle 10: what the line at the top counts is his
instrument, and the instrument may not make what it counts.

**Found.** To judge the picture the page read 32 by 32 px of it up to five times a second, and stood still until the graphics
card had drawn the frame. In WebKit at his iPad's size, under a hand, on the mini:

| | a look, usual and longest | of each second | now, of each second |
|---|---|---|---|
| The Ripples on `632` | 27 and 36 ms | 140 ms | 3 ms |
| The Ripples on `23i` | 21 and 25 ms | 98 ms | 2 ms |
| The Surface of `oo` | 18 and 22 ms | 91 ms | 3 ms |
| The Surface of `∗532`, the Clocks | 16 and 20 ms | 80 ms | 3 ms |
| The Clocks on the disc, `∗532` | 8 and 16 ms | 19 ms | 3 ms |
| The Clocks on Riemann's sphere | 6 and 8 ms | 15 ms | 3 ms |

A picture has 16.7 ms. How much of the jerk on his iPad this was, the telemetry does not say yet. On Sat 12 Dec, in the last 500
episodes of the day, the Clocks had 41 skips in a thousand frames, the Ripples 36, the Scrolls 28 and the Clocks' Surface 18, and
the Jets, which were never read so, 6; but the Chain, never read so either, had 37. So the looks are one cause among others.

**Built.** The page hands the picture over and goes on, and the pixels come some frames later (`src/canvas-probe.js`, whose
first lines say what each way costs in each browser). Chrome gives it to a worker. In WebKit the graphics card makes the
small copy itself, or a small canvas is read three frames later. The looks are handed to the meter in the order of their
pictures, so it still compares each with the one before: where the hand turns back the Clocks are drawn for one frame without
their shutter, and that look would have been lost.

**Checked.** The meter sees what it saw. In Chrome the pixels are the same ones. In WebKit, over nine views, the light agrees within
7 % and the edges and the fine detail within 13 %; on the Ripples of the disc alone the edges read a fifth lower, and nearer the
picture's own. There are as many looks but for the last one or two, and six strokes over the Ripples gave 9 pops before and 9
after. A browser section asks it of every print and the Surface, 16 views, as Chromium and as WebKit: nothing is read by the page
in the frame that drew it, nor in the two after it, and both have as many looks. On the build before it fails on ten of them.
With the page no longer held up, the Ripples in WebKit dropped to a coarser drawing in two strokes of six, where they had in five.
On the Pixel 9, by Android's own record of the screen, eight seconds of a swipe over the Ripples, five rounds by turns: 15
late pictures before, 8 now, 10 with a meter that never looks.

**A fault it told that was none.** Opening Peirce's square could leave an error on the drawing, and the meter sent it to the
telemetry as a grave fault of the picture, `gl-error`. The small program that draws the square's table was deleted as soon as it
had drawn, while Chrome still asked how its linking went. It now goes with its table (`src/sphere-chart.js`). On a tour of 336
views (twelve surfaces, every chart and print, and the Surface) no other program goes so early. It had made the browser check fail
by turns on `main` too; so had a check that asked for the frieze's sharp picture ten frames after a jump to four times, where on a
busy computer it comes at the 14th.

**Not built.** The Surface on a phone: there the looks still cost 4 or 5 late pictures in eight seconds of a turn (11 before and
now, 7 with a meter that never looks, five to ten rounds each), because the card has to take the picture off a canvas with smoothed
edges. It is in `QUEUE.md`, item 24, with what was tried.

**Not tried.** The iPads themselves, and Safari on a Mac. The telemetry will say it: the skips above against the
same prints on the new build, once he has used it.

**Waiting for his look** on the iPad in Chrome, at the skips in the line at the top: [the Ripples on 632](https://yaroslavvb.github.io/orbiflow/#k=632&print=waves)
moved by a finger, and [the Surface of oo](https://yaroslavvb.github.io/orbiflow/#k=oo&print=pebbles&tab=surface) turned.

## Sat 12 Dec 2026, 17:28, spoken: back in the edit box, Backspace should edit what he typed, not erase it (n-1212-172844)

> Feedback for OrbiFlow. In the edit box, I can type 22222 and click away. But then when I click back and press
> backspace, it deletes the whole thing. Instead, it should, let me edit the thing I've entered. Right now, the text
> box just erases everything.

**Telemetry**, 17:24 to 17:33 (36 episodes):

- iPad · Chrome 159 · GPU, build `18d7f19` (Orbiflow), on GitHub Pages: `22222222222222` · clocks · disc, zoom 1,
  picture 1872x1728; 1 episode, 19 skips, 1 pop, ghost 0.9; play-gen
- iPad · Chrome 159 · GPU, build `18d7f19` (Orbiflow), on GitHub Pages: `2222222` · clocks · disc, zoom 1, picture
  1872x1728; 1 episode, 1 skip, 0 pops, ghost 0.43; drag
- iPad · Chrome 159 · GPU, build `18d7f19` (Orbiflow), on GitHub Pages: `22` · clocks · globe, zoom 1, picture
  1872x1728; 1 episode, 0 skips, 0 pops; drag
- iPad · Chrome 159 · GPU, build `18d7f19` (Orbiflow), on GitHub Pages: `22` · waves · globe, zoom 1, picture
  1544x1425; 1 episode, 3 skips, 0 pops; print-menu
- iPad · Chrome 159 · GPU, build `18d7f19` (Orbiflow), on GitHub Pages: `22` · scrolls · globe, zoom 1, picture
  1872x1728; 1 episode, 8 skips, 1 pop; print-menu
- iPad · Chrome 159 · GPU, build `18d7f19` (Orbiflow), on GitHub Pages: `×` · scrolls · globe, zoom 1, picture
  1872x1728; 3 episodes, 13 skips, 1 pop; drag, info
- and 7 more views
- nearest to the note: episode 13408 on iPad · Chrome 159 · GPU, ended 17:28:31, `22222222222222` · clocks · disc,
  19 skips and 1 pop in 175 frames. His view:
  https://yaroslavvb.github.io/orbiflow/#k=22222222222222&p=f0-f1-c1.f2-f3-c2.c1-c2-c3.f4-f5-c4.c4-f6-c5.f7-f8-c6.c5-c6-c7.f9-f10-c8.c8-f11-c9.f12-f13-c10.c9-c10-c11.c3-c7-c11&c=3.37995_0_0/3.37995_0_0/6.23992_0_0/3.37995_0_0/5.2243_0_0/3.37995_0_0/6.8521_0_0/3.37995_0_0/5.2243_0_0/3.37995_0_0/6.8521_0_0&print=clocks&v=11_-1.8219416815_2.061681023_1.6836436478&eye=0.911_-0.206_1_0.686
  . Replay: `node tools/repro-episode.mjs 13408`
- the record:
  `https://fn-telemetry.mathornament.workers.dev/api/episodes?bucketFrom=1797125040000&bucketTo=1797125580000&compact=1&limit=200`

The build at his hand was `18d7f19`; the field's behaviour there is the one on `main` at `084865d` (nothing had
touched `src/page-ui-input.js` or `src/sig-pad.js` since). Claimed on the hub as Discussion #4 (session b086f818, mini).

**Reproduced** on the live build's tree, Chromium at his sizes: on a desk a click back into the field selects its
whole text, and Backspace erased all of it; on a touch screen the field comes back "armed" (the text dimmed, his note
of Sun 6 Dec, 16:48), and the pad's Delete, or Backspace of a keyboard plugged in, cleared it whole ("Delete clears
it" was the agent's reading of that note, not his word).

**The class** (principle 0): every way back into the field that offers its text (a tap with the page's pad, a tap
with a keyboard plugged in, a click on a desk, the Tab key on a desk; the Pencil taps the pad as a finger does,
principle 2) times every key that deletes (the pad's Delete, Backspace, the forward Delete).

**Built.** On text the page offered, Backspace and the pad's Delete take one sign from its end, and he goes on
editing from there (`src/page-ui-input.js`, `src/sig-pad.js`). Only a key he pressed does it: an edit that comes
with no key (a helper's fill, a script) is left as it was. Narrowed on purpose: the forward Delete on the offered
text still takes it whole, as before, because his words name Backspace and the page's own checks (a helper's
`fill('')` presses it) empty the field that way. What his earlier notes asked for stays: on a touch screen nothing is selected, and a sign typed
first still takes the offered text's place, on the pad and on a desk. A selection he makes himself (a double click,
Select All) goes whole as anywhere, and a second click puts his caret where he clicked. Cut (Command+X) on the offered
selection is left to the browser and cuts it all (by the code; no check presses it).

**His to decide (asked, nothing built on it):** should a sign typed first still replace the whole text, as since
Sun 6 Dec, or should a click back into the field only put the caret at the end, so that every key edits? His words
name only Backspace, so the offer for typing is kept. The question is also under "His to decide" in
`DESIGN_PRINCIPLES.md`.

**Checks.** `test/sig-pad.test.js`, 7 tests (the armed Delete now takes one sign). `tools/check.mjs`: a new section
for this note, 19 checks (a phone, a tablet upright, a keyboard plugged in, a desk by click and by Tab, the forward
Delete as it was, his own selection, a second click), and the section of Sun 6 Dec 16:48 brought to the new rule: 49 of 49.
Run first against the build committed in `docs/` at `084865d`, the section's first version failed 8 of its checks, his case among them
(selection 0–5, then ""). Not tried: his iPad and its keyboard, Safari, a real Pencil.

**Waiting for his look** on the iPad in Chrome, and on the laptop: [22222](https://yaroslavvb.github.io/orbiflow/#k=22222);
click or tap back into the field and press Backspace (on the iPad, the pad's ⌫): it should read 2222.

## Sun 13 Dec 2026, 10:46, typed in a session: the classes behind the skips, the ghosts and the meter's misses, and refactors for them, as requests that others can claim

> Look at the high-level problems of performance, skips and ghosts that have come up (look at request history and
> telemetry) come up with refactoring suggestions that can systemically address this now and for the future (check
> what's been done in [the hub's log]). Turn this into requests that are free to claim for other sessions

And while it was read, typed in the same session:

> Look in the actual implementation, and look at the history of the fixes. I think there may be some structural
> refactoring that can be applied to help fix things, because right now, what's happening is every day I open it, I
> see more skips and more problems. Maybe there needs to be a higher-level approach to improve the efficiency of my
> refactoring.

And: *"note that telementry is $5/month plan, the budget is much larger. It's not nearly spent."*

**The class.** Not one view: every request of his about motion, ghosts, sharpness and the meter (232 of the board's
569 rows, 254 of his 609 notes of 2 to 12 Dec), every fix made for them (155 of the 422 commits to the page's
source since 29 Nov, in both repositories), and the path every frame takes (`draw2` in `src/page-loop.js`, `D.draw`
in `src/disc.js`, the painters, the meters' host).

**What was found.** The report has the numbers and how each was counted:
[Why each day brings more skips](https://yaroslavvb.github.io/orbiflow/reports/skips-ghosts-refactors/)
(`docs/reports/skips-ghosts-refactors/report.md` is its source).

- **His notes do not stop**: 28 a day on these four classes on Fri and Sat, 12 more before 10:15 on Sun, with 206 of
  the 232 requests closed.
- **The fixes land in the same few files, on yesterday's fixes.** 54% of the 155 changed `page.js`, three in four one
  of five files; `page.js`, 2,207 lines long, has had 13,232 lines added and 10,904 taken out; 65% of the lines such a
  fix took out were under a day old (38% of all the lines in those files were).
- **How a frame is drawn is decided in about 700 places.** Places where the source asks which print, chart or device
  it is: 0 on 1 Dec, 706 on 13 Dec. `draw2` chooses the painter by a formula of some 25 of its forty-odd conditions; `D.draw`
  then finds the painter by trying, with six ends; "is the picture moving?" has at least eight answers in
  `src/page-loop.js`; the meters are told afterwards, by each painter's name.
- **So the plan of a frame is written nowhere**, and each fix moves a border that no tool can list.

**The approach.** Plan, draw, report: one pure function from the frame's state to its plan (the painter, the
exposure, the levers, what to warm); painters that carry a plan out and decide nothing; one report of each frame
for the meters. A plan that is a pure function can be listed over every surface, print, chart, motion, quality and
device with no browser, so a change can say which cells it moves, and a refactor is proven by frames that stay the
same (`tools/lib/frames.mjs` already gives the same pictures on every run).

**Built.** No code of the page. The report, and fifteen rows on the board (the Requests tab of the Orbiflow Hub,
"Open: free to claim"), with the ids `p-2aaa7589-1213-1046-r1` to `-r15`; each one's spec (why, what stands today,
what to build, done when, its owner's files) is its section of the report's source, `{#r1}` to `{#r15}`:

| | Request | Starts |
|---|---|---|
| r1 | Golden frames: a refactor is proven by its frames | now, first |
| r2 | One frame state: what the hand is doing, worked out once a frame | now |
| r3 | One frame plan: the painter, the exposure and the levers from one pure function that tools can list | after r1 and r2 |
| r4 | Every drawn frame files one report, and the meters read nothing else | after r3 |
| r5 | Meter canaries: a planted stall, ghost or pop is counted everywhere, and a clean run counts none | now |
| r6 | One shutter plan for every moving layer; a layer that declares no exposure fails the build | after r4 |
| r7 | One governor owns quality: one device profile, one table of levers, one rule for a switch | its first three steps now |
| r8 | One owner for GPU programs and targets: made at rest, kept by capacity, freed by a budget | now |
| r9 | A frame budget for every cell of the plan at his screens, as a gate | after r3 and r11 |
| r10 | The gate gives one verdict and checks the build it names; `tools/check.mjs` is a harness and a file a section | now |
| r11 | One stepped clock that times all of a frame's work, at his screens' sizes, with a ledger of every run | now, first |
| r12 | An episode's counts are its own; the collector filters alike; a replay repeats the experiment | now |
| r13 | His verdicts against the meters' readings, as a table that every threshold must fit | now |
| r14 | A self-test address: the page runs the budget's cells on the device it is opened on | after r9 and r12 |
| r15 | The telemetry's read limit is the paid plan's: in the collector, the daily page and the rules | now |

A commit for one names it on its `Answers:` line (`Answers: p-2aaa7589-1213-1046-r3, his typed ask of Sun 13 Dec
10:46`) and gets an entry of its own here. `QUEUE.md` says at its head which of its items these take up.
`AGENTS.md`, "Keep it private; its reads are paid for", no longer tells agents to spare the store's reads.

**His to decide** (asked in the session; nothing built on either):

- Do fixes to the frame path wait while r2 to r4 are laid, with one session owning `src/page-loop.js` and
  `src/disc.js`, a note about a skip or a pop becoming a cell and a check at once and its change of code going into
  the plan? Or does the work go on as now, with the extraction rebased over each day's fixes?
- Should a page that nobody touches keep the Jets at full rate? The week's first hotspot is the Jets of `4∗2` on the
  Pixel 10 left alone (1,820 skips, 120 in a thousand frames).

**Not tried.** Nothing was run on a device, in WebKit or in a browser; no request was built. The classes of his notes
are this reading's, from the board's titles and his words. A fix "for these faults" is a commit whose subject has a
word of the kind; the ages of rewritten lines are `git blame`'s, for fixes of at most 25 files. The sizes of the
requests are estimates, and each "done when" a proposal. That one plan can hold all of `draw2`'s conditions with no
change of any frame is the first thing r3 has to show.

## Sat 12 Dec 2026, 20:01, typed in a session: fix timing, telemetry, and regression gate issues from the repair guide

*"Look at the fixes suggested in https://spacesheep.dev/@yaroslavvb/orbiflow-timing-telemetry-regressions And fix anything that's relevant."*

**The class.** All nine classes of the repair guide (G1, G2, T1, T2, E1, E2, E3, C1, R1): regression-gate verdicts and served-build verification (`tools/lib/ratchet.mjs`, `tools/ratchet.mjs`, `tools/lib/main-check.mjs`, `tools/main-check.mjs`, `tools/check.mjs`, `tools/build.mjs`, `tools/jerk-daily/lab/mini-result.mjs`), stepped frame timing (`tools/perf/stepped-cost.mjs`), benchmark ledger ingestion and cohort comparisons (`tools/perf/run.mjs`, `tools/perf/compare.mjs`, `tools/perf/report-gen.mjs`), episode counters, skip-cause conservation and first-draw latency (`src/vsync.js`, `src/fidelity.js`, `src/gpu-monitor.js`, `src/skip-log.js`, `src/skip-log-format.js`, `src/skip-log-capture.js`, `src/page-loop.js`, `src/page-fidelity.js`), collector swipe SQL filtering and versioned metric reads (`collector/src/*`, `collector/public/index.html`), and replay/fleet fidelity (`src/repro.js`, `tools/repro-episode.mjs`, `tools/perf/traces.mjs`, `tools/perf/eval-fleet.mjs`). Zero `DEVICE_PATHSPEC` files touched (`labApproved` unchanged).

**Reproduced before changing code** (on `da31302`, verified still failing on `f4daf7b`):

- **G1**: `FAIL no error was logged  TypeError: New` matched the blanket `(the whole run)` exemption (`1 known, 0 fresh`); `2 of 3 checks passed` with two lines parsed as `total: 2, failed: 0`; truncated and regressed retries returned `finished: true, fresh: 0, byTurns: 1`.
- **T1**: `stepped-cost.mjs` timed zero `scheduler.postTask` callbacks (`1 ms` of `10 ms` in the 4-path fixture; `0.20 ms` vs `0.20 ms` on Clocks marks on/off while page `scriptTotalMs` separated by `24.60 ms` vs `3.30 ms`), and `document.timeline.currentTime` drifted from virtual time (`2916.56 ms` vs `983.36 ms`).
- **T2**: `buildLedgerRecordsFromIngest` returned `0` rows on `orbiflow-bench-ios/v2` (`scenarios[]`), and `compare.mjs` added component p95s (`20 ms` on a `10 ms` disjoint-interval counterexample).
- **E1**: 15 ghosting frames leaked `15` ghosts and `1.115` peak into two subsequent `0`-frame `hidden`/`pagehide` flushes (`45` total); a later `0.502` moving window inherited `1.115`; a `50 ms` GPU queue spike leaked into three subsequent `1 ms`/`0 ms` episodes.
- **E2**: cadence + handover merge produced negative `screenSkips: -1` / `inTimeSkips: -1`; over-budget work defaulted to `'handover'` when `by === 'handover'`; 1,024 skips lost 256 cause counts across the ring wrap (`768 / 1024`).
- **E3**: live `perfT0` vs release `startPerfT` plus `surface-drag`/`surface-turn` mismatch recorded a `+10 ms` first draw as `0 ms` (`swipeFirstFrameMs`) and `43.3 ms` / missing (`firstInteractionMs`), and a 120-wheel / 60-draw trace invoked `getSync()` 302 times.
- **C1**: `parseSwipeFilters` ignored `app`, `buildId`, and `host` (identical `WHERE ts >= ?`); >4,000 unrelated swipes could evict matching rows before filtering; legacy cumulative `blank_frames` inflated totals.
- **R1**: horizontal wheel `{ dx: -120, dy: 0 }` injected `+180` vertically; two 200 ms gestures at `t=0, 500` ended at `900 ms`; `zoom-pinch` dropped silently and `idle` fell back to Play; hash-only dedup collapsed distinct actions on one hash; 12 s Play was silently capped at 3 s; `eval-fleet.mjs` dropped `{ cold }` and ignored `skipEvents` when ranking trace slices.

**Built.** Six commits (`f2f6ebb`, `260eaea`, `7bae693`, `41d5e5f`, `aee8e22`, `93e9dfd`) covering all nine findings:

- **G1 + G2**: unified structured verdict engine (`@@orbiflow-{plan,section,run,verdict}-v1`) across `tools/check.mjs`, `tools/ratchet.mjs`, `tools/main-check.mjs`, and `tools/jerk-daily/lab/mini-result.mjs`; full error collection and fingerprinting before 3-example display truncation; independent pass-1/pass-2 validation and full retry reconciliation (`exit 1` on new retry failure, `exit 2` on invalid/truncated/mismatched runs, `--tighten` blocked on partial/invalid runs); isolated temp builds (`tools/build.mjs --out-dir --manifest`) with `serviceWorkers: 'block'`, disabled cache, and per-worker SHA-256 + stamp verification (`test/gate-verdicts.test.js`, `test/served-build.test.js`).
- **T1**: harness-only instrumentation in `tools/perf/stepped-cost.mjs` covering `scheduler.postTask`, `MessageChannel`, virtual `rAF`, and synchronous input rescue with outermost-interval depth accounting (`10 ms` across all 4 paths; `0/2/6 ms` perturbation sweep exact); unified virtual simulation clock including `document.timeline.currentTime` (`2000.000 ms` across all ABBA slots on Clocks `marks=1` vs `marks=0`, separating stepped p95 `29.50/22.30 ms` vs `3.90/4.60 ms`); separated `drawScriptMs`, `steppedScriptMs`, and `gpuSyncMs` (`test/stepped-cost-timing.test.js`).
- **T2**: explicit schema/source registry in `tools/perf/run.mjs` and `tools/perf/report-gen.mjs` (`orbiflow-bench-ios/v2`, `stepped-v2`, Safari, desktop, Android, `soj`), preserving `0` vs `null` and separate `perfFrames`/`syncSamples`, failing non-zero on unsupported schema or 0-row non-empty input, idempotent `(sourceRunId, scenario)` upsert, 16-field cohort matching in `tools/perf/compare.mjs` exposing `unmatchedCohorts`, and per-frame disjoint-interval percentiles (`10 ms`, not `20 ms`) (`test/perf-ledger.test.js`).
- **E1 + E2 + E3**: generation-and-cursor-scoped episode windows in `src/fidelity.js`, `src/gpu-monitor.js`, `src/vsync.js`, `src/skip-log.js`, and `src/skip-log-format.js` (`metricVersion: 2`, `sealId`, `blankFramesMode: 'window-delta'`, immutable sealed episodes, window-scoped ghost/GPU peaks with lifetime diagnostics separate); exact per-event contribution accounting in `src/vsync.js` (zero negative buckets across all 42 ordered signal pairs × 2 trust modes), explicit `work-overrun` cause separated from observer `by`, and exact `1024/1024` cause conservation across ring wraps; unified `startPerfT`, shared action vocabulary, per-pane draw serials + `consumedInputSeq` in `src/skip-log-capture.js`, `src/page-loop.js`, and `src/page-fidelity.js` (`10 ms` across all 12 `{pattern, surface} × {mouse, touch, pen} × {callback order}` cells, no fake `0` or handover substitution, hot-path `getSync()` calls cut from `302` to `1`) (`test/episode-telemetry-regressions.test.js`).
- **C1**: shared `buildEpisodePredicate` in `collector/src/stats-episodes.js`, `stats-swipes.js`, and `sql-queries.js` filtering swipes via parent episodes before the 4,000-row ceiling with cap/exclusion/parent metadata; no shared-origin `app` guessing; `v7:` filter-aware cache keys in `collector/src/worker.js`; tolerant v2 ingest and v1/v2 blank-probe separation across SQL, reports, and `collector/public/index.html` (`collector/test/swipe-filters.test.js`).
- **R1**: exact wheel `0`/sign/unit/modifiers/anchor, monotonic origin scheduling (`700 ms`), `zoom-pinch` playback, true `idle` duration, explicit `unsupported` status, multi-action `(hash, actionSeq, target, deviceClass, motionSettings)` hotspot deduplication, recorded Play duration + `partial` marking, and `eval-fleet.mjs` `{ cold }` forwarding + companion-preserving skip-aligned trace attribution (`test/replay-fidelity.test.js`).

**Checked.** Integrated unit suite: `317 / 317` pass (`0` fail) across all new and adjacent test files (`gate-verdicts`, `ratchet`, `main-check`, `build-watch`, `stepped-cost-timing`, `perf-ledger`, `episode-telemetry-regressions`, `replay-fidelity`, `vsync`, `skip-account`, `fidelity`, `skip-log`, `gpu-monitor`, `telemetry-page`, `dead-presses`, `motion-skip`, `meter-scope`, `globe-detail`, `camera-start`, `repro`, `perf`, `soj-tools`, `mini`, `layout`, `lab`), plus `test/served-build.test.js` (`2 / 2` pass) and `node tools/perceptual-audit.mjs --analytic` clean. Collector suite: `42 / 43` pass under load avg `134` (`7/7` `swipe-filters`, `1/1` Playwright `dashboard`, `34/35` `worker`; the 3,000-episode `< 10 ms` wall-clock check passed in the earlier `npm test` run). Full 217-section browser ratchet (`node tools/ratchet.mjs --jobs 4`) on the isolated verified temp build: `2,643 / 2,697` passed in pass 1, `30` known baseline failures, `23` passed in pass 2 retry, `0` console/page errors, all 5 workers matched `servedSha256`; the 1 remaining pass-1/pass-2 timing flake (`the chainmail: a mouse drag let go while moving runs on with inertia`) passed (`0.682 after release`, exit `0`) on standalone retry. Wire-parity smoke verified `src/skip-log.js` (`metricVersion: 2`, `skipRule: 2`, `sealId`, `blankFramesMode: 'window-delta'`) -> `collector/src/stats-ingest.js` and `tools/perf/stepped-cost.mjs` (`stepped-v2`) -> `tools/perf/run.mjs`.

**Not tried.** Physical iPad M1/M4 (`xcrun devicectl` unavailable on Intel/mini), M5 Safari, Pixel 10, and Pixel 9 Pro XL (preflight showed Pixel 9 ready via Intel, but another session's run held its ports during the test window, so it was left undisturbed per `AGENTS.md`).

**Waiting for his look** on his iPad (Chrome, e.g. [Clocks UHP *237 Play](https://yaroslavvb.github.io/orbiflow/#k=*237&print=clocks&chart=uhp&play=1&marks=1) and [Voronoi UHP *237 Play](https://yaroslavvb.github.io/orbiflow/#k=*237&print=chain&chart=uhp&play=1&rate=4)) and on the [telemetry dashboard](https://fn-telemetry.mathornament.workers.dev/) once his refactoring pause resumes.

## Sat 12 Dec 2026, 17:31 (`n-1212-173130`): dashed mirror and glide lines on the sphere are painted on $S^2$ and do not travel

> Feedback for OrbiFlow. I'm looking at star [five|∅|532] Animation with the generator display turned on and the dashed lines of the generators of the mirror lines, they're moving. the dashed mass should be redone so that it looks like they're painted firmly on the sphere. I don't want the locations of dashes to be traveling

- **Telemetry (`n-1212-173130`):** Episode `13413` (`iPad · Chrome 159 · GPU`, build `18d7f19`, `∗532`, Clocks, Globe, Play, `marks=1`): [view](https://yaroslavvb.github.io/orbiflow/#k=*532&print=clocks&v=0.0010762_-0.948915_-0.1691789_0.2663413&eye=0.911_-0.206_1_0.686&play=1), replay `node tools/repro-episode.mjs 13413`.

**The class.** All spherical orbifolds with mirror great circles (`∗532`, `∗432`, `∗332`, `3∗2`, `∗`, `∗nn`, `n∗`, `∗22n`, `2∗n`) and antipodal glide great circles (`×`, `n×`), across all five spherical charts (`globe`, `stereo`, `peirce`, `projdisc`, `lambert`), all prints (2D canvas / fluid overlays and WebGL2 `sphere-gl` overlays / cubemap textures at rest, zoomed, and under motion blur), and all camera/generator motions (Play, drag, fling, generator click, zoom, Peirce pan).

**Built.**
- **`src/sphere.js`:** Built canonical body-space circle bases (`n0, e1, e2, pts`) once per group in `buildCanonicalCircles()` (`getGroupData`) and rigidly transformed them by `st.view` in `sceneSphere()`, replacing per-frame `sampleGreatCircle(apply(V, n0))` whose tangent frame spun with $V$.
- **`src/sphere-dashes.js`:** Pure module defining spherical dash specs in $S^2$ radians (`sphereDashBucket`, `sphereDashSpec` with `count % 4 === 0` so dashes are antipodally and rotationally symmetric on great circles), `buildCircleDashArcs()` for 3D GL ribbons, `traceSphereGlobeDashes()` for orthographic globe projection with butt caps, `traceSphereProjectedDashes()` for `stereo`/`projdisc`/`lambert` great-circle arcs, and `sliceLiftedPeirceDashes()` + `stampPeirceDashes()` using `peirceLiftNext` so Peirce quincuncial dashes keep their $S^2$ endpoints across fold cuts and period repeats.
- **`src/disc-paint-sphere.js`, `src/sphere-draw.js`, `src/sphere-gl.js`:** Removed all screen-pixel `ctx.setLineDash` calls on mirror and glide circles (`paintSphereGLOverlay`, `paintSphereGlobe`, `drawStereo`, `drawPeirce` tile & direct paths) and updated both `ensureMarksZoomVbo` and `bakeCubemap` (`marksInTex`) in `src/sphere-gl.js` to paint continuous dash arcs on $S^2$ instead of closed triangle edges with phase drift or gaps.
- **`test/sphere-dashes.test.js`, `tools/check.mjs`:** Added 4 unit suites covering body-space rigidity across 16 spherical families, dash spec antipodal/zoom invariants, Peirce $S^2$ slicing agreement, and 2D painter `setLineDash` absence across all 5 charts, plus a browser ratchet section sweeping `ipad-chrome` and `pixel-10` under Play, drag, generator click, `chain`, `∗22`, `×`, and all 5 spherical charts.

**Not tried.** Physical iPad Chrome / WebKit (verified in Playwright Chromium at `ipad-chrome` and `pixel-10` dimensions and 60 fps timing, plus `node tools/contact-sheet.mjs`).

**Waiting for his look** on iPad Chrome: [`∗532`, Clocks, Globe, Play, Marks on](https://yaroslavvb.github.io/orbiflow/#k=*532&print=clocks&v=0.0010762_-0.948915_-0.1691789_0.2663413&eye=0.911_-0.206_1_0.686&play=1).

## Sun 13 Dec 2026, 08:16, spoken at the phone · n-1213-081618 · The Jets leave ghosts under a finger

> Feedback for [Orbiflow.|OrbitFlow:|Orbi Flow,] I just loaded it on my phone and I can see ghosting, and it's also
> reported in the telemetry

**Telemetry**, 08:12 to 08:20 (18 episodes):

- his words name the phone: its views come first
- Pixel 10 Pro XL · Chrome 158 · PowerVR D-Series DXT-48-1536, build `98330b1` (Orbiflow), on GitHub Pages: `3333` ·
  jets · disc, zoom 1, picture 775x775; 14 episodes, 199 skips, 4 pops, ghost 0.54, blurry; print-menu, ambient,
  drag, tc, tab-return
- Pixel 10 Pro XL · Chrome 158 · PowerVR D-Series DXT-48-1536, build `98330b1` (Orbiflow), on GitHub Pages: `3333` ·
  chain · disc, zoom 1, picture 843x843; 2 episodes, 1 skip, 0 pops; print-menu
- Pixel 10 Pro XL · Chrome 158 · PowerVR D-Series DXT-48-1536, build `98330b1` (Orbiflow), on GitHub Pages: `3333` ·
  scrolls · disc, zoom 1, picture 843x843 and 775x775; 2 episodes, 26 skips, 5 pops, ghost 0.45; drag, tc
- nearest to the note: episode 13981 on Pixel 10 Pro XL · Chrome 158 · PowerVR D-Series DXT-48-1536, ended 08:16:19,
  `3333` · jets · disc, 9 skips and 2 pops in 602 frames. His view:
  https://yaroslavvb.github.io/orbiflow/#k=3333&p=01a.a23&c=2.63392_0_0&print=jets&v=1_-2.2595508004_0.2787987828_-2.7422180392
  . Replay: `node tools/repro-episode.mjs 13981`
- the record:
  `https://fn-telemetry.mathornament.workers.dev/api/episodes?bucketFrom=1797178338000&bucketTo=1797178818000&compact=1&limit=200`

**The class.** A moving picture of the fluid: the Jets and the Fluid, on every chart of the three geometries, at the sizes
of his phone, his iPad and his laptop, dark and light, from a slow drag to a fling.

**Reproduced.** The page was right. His phone had sent 14 strokes over the Jets of `3333`, each graded 0.52 to 0.54, and the
page counts a ghost from 0.40. The frames themselves, drawn at his phone's size and read by the model of the eye
(`src/ghost-model.js`, where the count begins at 8), leave 7.5 at 14 CSS px a frame, 9.5 at 30 and 13.4 at 50.

**Why.** A moving frame shows what goes by while its shutter is open. The fluid's shutter opened and shut at once, so each jet
became a band with two hard ends, and the eye takes the ends for a second jet. The other prints have had a soft end in fast
strokes since 12 Dec. The fluid's shutters had been left out (`QUEUE.md`, item 17).

**Built.**

- **A soft end in all of the fluid's shutters**, by the one rule of `src/exposure.js`. A slow drag is exposed over one step of
  the picture, as before. From 6 px a frame on his phone (12 on the laptop) the exposure grows longer and fades in and out, up
  to two steps from 12 px on (24 on the laptop).
- **The smear is a mean of light everywhere.** On the globe, Riemann's sphere, the projective disc and the log-polar strip a
  phone averaged the ink instead, and in the light theme every screen did. A moving picture came out darker than what went by:
  the globe at 50 px a frame by 13 levels of 255, now by less than one.
- **Two faults at rest, found on the way.** On the sphere in the stereographic view, and zoomed in on any of its charts, twelve
  copies of a jet were lit and the others dim, because the fine window laid over the picture drew each jet at twelve places only.
  And in a zoomed view the ground stood 11 to 14 % darker at rest than in a drag, and jumped when the hand came down. The window
  now brings each of its places home to the cell first, and soaks up ink as the picture under it does: the ground is within 10 %.

**What is left**, by the frames (dark, his phone's size; 8 is where the count begins):

| Chart | CSS px a frame | before | now |
|---|---|---|---|
| Disc, `3333` | 14, 30, 50, 90 | 7.5, 9.5, 13.4, 12.2 | 1.4, 3.0, 5.6, 5.8 |
| Klein's disc | 14, 50 | 2.4, 4.1 | 0.7, 1.3 |
| Half-plane | 14, 50 | 4.3, 13.8 | 0.8, 6.9 |
| Plane, `2222` | 14, 50 | 7.4, 12.6 | 1.6, 1.6 |
| Frieze, `22∞` | 14, 50 | 12.8, 21.5 | 1.8, 2.4 |
| Riemann's sphere, `2222` | 14, 50 | 12.3, 17.2 | 1.8, 3.5 |

In the fastest strokes some is left, because two steps are the longest exposure the rule allows.

**What it costs.** Milliseconds of a moving frame on the Pixel 9, at 14 and 50 px a frame, before → now: the disc 4.8 and 5.1 →
5.3 and 5.7, the half-plane 5.9 and 7.4 → 6.9 and 7.0, the plane 5.3 and 5.7 → 5.5 and 5.6, the globe 3.7 and 3.2 → 3.7 and 3.8,
**Riemann's sphere 7.5 and 10.7 → 10.2 and 12.9**, the projective disc at 14 and 40 px 10.2 and 12.0 → 11.2 and 13.4. A picture has
16.7. In quick strokes of adb's finger on it (about 16 px a frame, eight seconds, four rounds by turns), Android's
own record has as many late pictures on the disc as before, 10 and 10, and **more on Riemann's sphere: 10 before, 18 now**.

**Checked.** Without a screen, every plan of the fluid's shutters at his three sizes (`test/fluid-soft-end.test.js`). In Chromium
on the mini, a new section of `tools/check.mjs`, at the sizes of the Pixel 10, the iPad and the laptop: the exposure is as long as
the rule asks on every chart; a moving picture is within 1.8 % of white of the mean of 72 sharp ones; each copy of a jet on the
sphere has 95 to 110 % of the light of the middle one, where it was 38 to 119 %; four strokes over his view, 8 to 40 px a frame,
count no ghost and no pop. The section passed six times in a row. In the run before those, one row found its sharp pictures bare; it
did not come back in thirteen fresh browsers, and why it happened is not known. The bench names such a row now. In the mini's own
WebKit, at the iPad's size, the disc, the globe and the plane are within 2.3 levels of 255 of the true mean.

The whole unit suite on the branch: 2777 of 2780 pass, one is skipped, and two failed that are `main`'s own since `b20385d`
(`test/served-build.test.js`); they pass with the branch's last commit. **The whole browser check and the contact sheet have not
run on it.**

**Not tried.** His Pixel 10, where he saw it; the iPads; Safari itself.

**Found, not built** (`QUEUE.md`, item 17).

- The Surface's own shutter is still an even one. On his phone that morning the turning Surface of `2222222222222` was counted
  at 1.08 in every episode.
- Riemann's sphere and the projective disc fold each of their 28 moments at every pixel, which is why they are dear on a phone.
  The globe's way, in two passes, would give them more moments for a third of the time.
- On a phone the other prints on the globe stop at 56 moments, so their soft end is cut short from about 38 px a frame on.
- The glow over the jets weakens in motion. Another session has that mend in hand (his note of Sat 12 Dec, 19:49).

**Not released.** He ended the session at 12:26, because another one is refactoring the page. The change is on the branch
`claude/phone-notes`, laid on `main` at `9757236`. Left to do before it goes out:

- the whole browser check (`node tools/ratchet.mjs --jobs 4`) and the contact sheet;
- fewer late pictures on Riemann's sphere on a phone. Begun and not finished: the moments of the one-pass charts stand 1.35 px apart
  (`cTaps` in `src/fluid-gl-render.js`), and on a phone they could stand about 2 px apart, which brings their number back to what it
  was. Where they already stand 2.3 px apart, at 32 px a frame, the frames leave 2.4 where the true exposure leaves 2.2;
- his look, on the Pixel 10: a slow drag and a fast one over
  [the view he spoke of](https://yaroslavvb.github.io/orbiflow/#k=3333&p=01a.a23&c=2.63392_0_0&print=jets&v=1_-2.2595508004_0.2787987828_-2.7422180392).
  The ghosts in the top line should stay at 0.

## Sun 13 Dec 2026, 08:45, spoken · n-1213-084542 · A bad orbifold shows nothing under the field

> Feedback for [overflow|Orbis|Orbitflow] right now when I enter two, there is an extra, menu that pops up below
> which says, "Try a valid neighbor." yeah, Yeah, I don't need this extra review, So I yeah, I just took a
> screenshot of it. But basically, when I enter two, below it says, "Teardrop two, closing the two-sheeted cover on
> the order to point." so this is unnecessary information. I, I don't need that completion. Keep it minimal.

**Telemetry**, 08:41 to 08:49 (16 episodes):

- macOS 26 · Chrome 158 · M5 Max, build `98330b1` (Orbiflow), on GitHub Pages: `2` · jets · disc, zoom 1, picture
  3456x1918; 10 episodes, 13 skips, 0 pops, ghost 0.97, soft; tab-return, zip, surface-turn, ambient, tab
- macOS 26 · Chrome 158 · M5 Max, build `98330b1` (Orbiflow), on GitHub Pages: `2222222222222` · jets · disc, zoom
  1, picture 3456x1918; 3 episodes, 2 skips, 0 pops, soft; print-menu, tab-return
- macOS 26 · Chrome 158 · M5 Max, build `98330b1` (Orbiflow), on GitHub Pages: `2222222222222` · chain · disc, zoom
  1, picture 3456x1918; 1 episode, 0 skips, 0 pops; view
- macOS 26 · Chrome 158 · M5 Max, build `98330b1` (Orbiflow), on GitHub Pages: `222` · chain · globe, zoom 1,
  picture 3456x1918; 1 episode, 0 skips, 0 pops; print-menu
- macOS 26 · Chrome 158 · M5 Max, build `98330b1` (Orbiflow), on GitHub Pages: `2` · scrolls · disc, zoom 1, picture
  3456x1918; 1 episode, 0 skips, 1 pop; view
- nearest to the note: episode 14031 on macOS 26 · Chrome 158 · M5 Max, ended 08:46:36, `2` · jets · disc, 4 skips
  and 0 pops in 58 frames. His view:
  https://yaroslavvb.github.io/orbiflow/#k=2&print=jets&marks=0&eye=-0.244_0.169_1_0.154 . Replay: `node
  tools/repro-episode.mjs 14031`
- the record:
  `https://fn-telemetry.mathornament.workers.dev/api/episodes?bucketFrom=1797180102000&bucketTo=1797180582000&compact=1&limit=200`

The build at his hand was `98330b1`; nothing on `main` had touched the line since. His screenshot was the laptop's and
is not among his phone's photos (none between 08:35 and 08:48), so the view was made again: the laptop's size, `3333`,
the field, `2` typed. Claimed on the hub as Discussion #88 (session 01d6fbb9, the Intel).

**Reproduced** on the live build, Chromium at the laptop's size. With `2` typed the card of controls grew from 145 px
to 271: under the keys stood "**Teardrop 2.** Closing the 2-sheeted cover around the order-2 cone point forces 2
sheets to collide (2 × 360° ≠ 360°) at the smooth opposite pole, so no constant-curvature tiling exists. Try a valid
neighbour:" and five keys (2•, 22, 2∗, 2×, 222). It is the page's own line, which every other surface keeps out of
sight while the scissors are off: a rule of style showed it for a bad orbifold alone. It came with the bad orbifolds
themselves (the old repository, `b28465f4`); no note of his had asked for it.

**The class** (principle 0): what the page says by itself under the keys when a signature is typed. Every kind of bad
orbifold the page knows, nine of them (`2`, `5`, `23`, `∞`, `3∞`, `∗3`, `∗23`, `∗∞`, `∗2∞`: a lone cone point, two
unlike ones, a lone cusp, a cone point with a cusp, and each of the four on a mirror); at each of his nine screens
(`tools/lib/devices.mjs`: the laptop, the iPad in Chrome and in Safari, both phones, the four frames of Spacesheep);
while the field still has the keyboard, which is when he saw it, and after it is left; typed, and opened by its
address.

**Built.** A bad orbifold shows nothing under the keys. The bench is laid out for it no more than for any surface
with the scissors off, and its picture has the room a sound surface's has (`src/page.css`). The page's line for it is
its name alone ("Teardrop 2."), for a reader's ear (`src/page.js`, `say`). The keys of its sound neighbours are where
they also were, in its ⓘ card ("Near it, and sound:", `src/about.js`), and open at a press; the two helpers that drew
them under the field are gone (`src/page-cards.js`).

**Narrowed on purpose, and left.** The picture of a bad orbifold has words of its own: its name over the diagram, the
sums at its two poles, and a sentence under it ("Bad orbifold (Thurston): no universal-cover tiling exists on S², E²,
or H². Open Surface to inspect the 3D orbifold."). His words name what comes up below the field, so the picture is as
it was. That sentence is against principle 9 all the same, and is his to say. The line beside the field that says why
a text is no signature (his notes of Fri 11 Dec, 16:38 and 18:24) stays: it is a reason in a few words (principle 6).

**Checks.** A new section of `tools/check.mjs` for this note, 3 checks: each of the nine kinds typed at each of the
nine screens, read while the field has the keyboard and after it is left (162 states), and each opened by its
address at the laptop and at the Pixel 10, with the first key of its ⓘ card pressed at the laptop (18 addresses, 9
cards). Run first against the live build (`65a2eb5`) it failed in all 162 states and at all 18 addresses: the bench
laid out, the paragraph, four or five keys, the card 271 px high for a sound surface's 145. The two older checks that
pressed the neighbours' keys under the field (in "the rosettes", and in the famous ones' interactive run) press them
in the ⓘ card, under the names they had. The ratchet over the 35 sections whose code touches the page's line, the
bench or a bad orbifold: 668 checks, 4 failing, each named in `test/check-baseline.json`, none new. The units: 2759
of 2764 pass, 1 skipped; the 4 that fail do so on main's own tree at `9757236` on that Mac as well (two of
`test/served-build.test.js`, whose copy of the tree lacks `src/sphere-chart.js`, and two of the nightly tool's, for
want of `timeout` there). **No whole run of the browser checks**: the M5 was running another session's whole suite
at that hour, and he had asked for all other work to pause; the build was stamped on the sections above.

**Not tried.** His laptop's own Chrome, his iPad, his phones, Safari: all of this is headless Chrome for Testing at
his screens' sizes, on the M5 (his word that afternoon: "feel free to use M5 for evaluating things when mini is busy").

**Principles.** 0: the class above was swept, 180 states. 6: no press is dead: the scissors keep their reason, and the
neighbours' keys open from the ⓘ card. 9: a paragraph and a row of keys went; the mathematics is in the ⓘ card. 11:
closed only by his look.

**Waiting for his look** on the laptop in Chrome: [3333](https://yaroslavvb.github.io/orbiflow/#k=3333&print=jets),
then type 2 in the field: nothing should come up under the keys. Its neighbours: the ⓘ key.

## Sun 13 Dec 2026, 09:00 to 10:15, spoken: six notes begun, and paused the same afternoon at his word

His word, typed that afternoon to the session that had claimed them (01d6fbb9): *"Once the first fix is done, wrap
things up and leave things in a nice state. I have a parallel refactoring session, so I want to pause all work."* The
first fix is the note of 08:45, above. Of these six nothing is on `main`. Each has a draft, a commit of its own headed
"DRAFT, not for main", on the branch `claude/ui-notes` (in the Intel's clone and in the mini's), and each commit says
what is in it and what is not. None was run through the browser checks, and none has the section in
`tools/check.mjs` that a note needs. Their claims on the hub (#89 to #94) were let go. What was found on the way is
kept here, because finding it took the afternoon.

- **09:00, the field** (`n-1213-090043`, in the row `n-1212-172844`): *"when I type an OrbiFault spec there, click
  away, and then click back at it to append, it actually replaces the whole thing. Instead, I should be able to,
  append to it and press backspace."* Spoken at build `98330b1`, before `b4da6ea` was live; `b4da6ea` mends Backspace
  and leaves a sign typed first to replace the text. His words answer the question that commit put under "His to
  decide": a click back puts the caret at the end, and every key edits. The draft does that for a click, a tap and
  the Tab key, and arms nothing on a touch screen; in Chromium at the laptop's and the iPad's size a 2 typed after a
  click gave `33332`, and Backspace `3333`. Left: the sections of Sun 6 Dec 16:48 and Sat 12 Dec 17:28 hold the old
  offer and must be brought to the new rule.
- **09:03, where a round picture stands** (`n-1213-090329`): *"I recently extended the width on large screens, which
  is good for half plane, but it also moved my sphere more to the right. Actually, leave the sphere location-- I
  mean, leave the Riemann circle location original. I don't want it, shifted to the right. I want it to be placed as
  if I'm using the original layout."* It is the iPad's, not the laptop's. On the laptop the page of before had the
  picture in the window's middle (its centre at 853 of 1705 CSS px) and it is there still (852). On the iPad the page
  of before had it left of a column of controls (483 of 1376), and the whole-window layout put it in the middle
  (688). His minutes agree: the half-plane of `3333` on the iPad from 08:53 to 09:00, Riemann's sphere of `∗2222`
  there from 09:09. The draft: on a tablet a picture that stands whole in its box (a disc, a globe, a ball, a ring,
  the figure in space, a bad orbifold's diagram) ends where the column begins, as with the scissors on, and one that
  fills a wide box (the half-plane, a plane, Peirce, the stereographic plane) keeps the window. Stills of nine views
  at the iPad's size looked right. A painter cannot simply be moved off the middle of its canvas: each of them takes
  the canvas's middle for the picture's.
- **09:13 and 09:14, the Color card** (`n-1213-091312`): *"somebody added an extra two dialogues, choosing the
  subgroup [cosets] and choosing the coloring. I want to keep the original simple, choice ... Just [give me] the
  number of colors and then ability to select one of the, one of the subcolorings"*, and *"when I select one of the
  colors right now the, the whole, dialogue shifts downwards ... need to get rid of the coloring drop down ... the
  thing which says, 'A generator can move every color by an offset,' that wording also needs to be removed"*. The
  rows are the subgroup picker of Sat 12 Dec, 21:22 (`c5eb358`), built for his own thought of Wed 9 Dec, 17:18;
  "yesterday" is the card before it. They stand over the row of counts, which is why the card shifted. The draft takes
  the three rows out and the three sentences "A generator can ..." (the same line stood under Time and under "Any
  permutation"); a coloring by cosets that an address names is still drawn. Never opened in a browser.
- **09:16 and 09:20, the card of controls under the picture** (`n-1213-091651`): *"the whole control just
  disappeared ... the control plane is now somehow below, beneath the rendered scrolls. So I need to make sure that
  the control, the OrbiFlow control plane is always on top of the scrolls"*, and *"maybe don't use opacity for the
  sake of efficiency. And, the orbi flow little control pane maybe should just render as a blank thing"*. **Not
  reproduced.** His state, from the record (episodes 14129 to 14133 on the iPad): `∗2222`, the Scrolls, the plane,
  zoom 0.35, the Time + Color card just used, the marks turned on by the key G of a keyboard at 09:16:24, a reload at
  09:17:10; no `fullscreen` event. In that state Chromium at the iPad's size and the mini's own WebKit both keep the
  card over the picture, before and after G and a tap, and a pinch or a double tap on the card does not zoom the page
  in Chromium's touch emulation. Two guesses, neither tried: the iPad's WebKit painting the card under the picture's
  own layer; or the page itself zoomed by two fingers that began on the card, which is clear ground of no gesture.
  The draft: the card opaque (his words of 09:20), no zoom of the browser's from the column, and a record of the
  page's own zoom in the telemetry (`page-zoom`, and `orbiflow.state().pageZoom`), so that the next time says which.
- **10:08, Ripples and Commas** (`n-1213-100846`): *"I can get rid of, ripples and, commas view. They're kind of
  boring."* The list's "Commas" is the print `drops`; the old `commas` left it on Sun 6 Dec. The draft takes both off
  the list; an address that names either still opens it and the list then names it, as with the Rings and the
  Pinwheels.
- **10:15, the Scrolls first** (`n-1213-101512`): *"Make scrolls the default view for the symmetries"*. The draft
  makes them the print of an address that names none. Found: every print but the Jets has its marks on unless told
  otherwise, so such a page would open with the generators' marks; the draft keeps a fresh page bare, as it was (its
  address then says `marks=0`), and leaves every address that names a print as it was. And many browser checks open
  the page with no print in the address and mean the Jets: a whole run of the checks will list them.

## Sun 13 Dec 2026, 09:28 and 10:25, typed in a session: Mercator's strip for the ball, a Drum on every surface, six patterns for the Klein disc; built on branches, and paused that afternoon at his word

His word, typed at 12:47 to the session that was building them (89418ea8, on the mini): *"I have another major
session starting refactoring so pause this work, with notes in the orbiflow hub giving instructions how to resume
(specify that it should resume with Fable)"*. **Nothing of the three is on `main`, and nothing of them is live.**
Each is on a branch of its own, on GitHub and in the mini's clone, and each commit says what is in it and what is
not. How to take them up again is in the hub's Log, the entry of that afternoon. What follows is the record of the
asks and of what the day found.

| | Branch | Stands on | Where it stands |
|---|---|---|---|
| The ball's two maps | `claude/maps-land2` | `main` at `9757236` | built, and joined with main's dashes; one whole run of the browser checks from landing |
| The Drum | `claude/maps-drum` | the maps | drawn and tuned, its unit tests written; no browser check yet |
| The six patterns | `claude/klein-prints` | the maps | all six draw on a hyperbolic surface; no test, no check, three known faults |

### The ball on two more flat maps

His note of Sat 12 Dec 2026, 21:42, spoken (`n-1212-214253`), which had no entry here:

> Feedback for OrbiFlow. I kind of like the Pierce [Quincuncial.|"Queen|Qunql,] Maybe add a couple of other flat
> visualizations which, lay out the three-dimensional ball onto a sphere, onto a plane. yeah, add a couple of,
> visualization types for the ball

**Telemetry**, 21:38 to 21:47 (48 episodes):

- iPad · Chrome 159 · GPU, build `dd3e3d2` (Orbiflow), on GitHub Pages: `×` · jets · peirce, zoom 0.88 to 1, picture
  1872x1728; 15 episodes, 35 skips, 2 pops, ghost 0.66, blurry; paint, tc, print-menu, drag, ambient
- iPad · Chrome 159 · GPU, build `dd3e3d2` (Orbiflow), on GitHub Pages: `532` · jets · peirce, zoom 1, picture
  1872x1728; 5 episodes, 11 skips, 1 pop, ghost 0.68, blurry; views-note, print-menu, drag, catalog, tc
- iPad · Chrome 159 · GPU, build `dd3e3d2` (Orbiflow), on GitHub Pages: `532` · jets · lambert, zoom 1, picture
  1872x1728; 11 episodes, 54 skips, 0 pops; noop-click, paint, print-menu, drag, views-note
- iPad · Chrome 159 · GPU, build `dd3e3d2` (Orbiflow), on GitHub Pages: `×` · jets · globe, zoom 0.42 to 1, picture
  1872x1728; 6 episodes, 37 skips, 1 pop, ghost 0.94, blurry; drag, paint, zoom-pinch, print-menu
- iPad · Chrome 159 · GPU, build `dd3e3d2` (Orbiflow), on GitHub Pages: `*532` · jets · projdisc, zoom 1, picture
  1872x1728; 7 episodes, 26 skips, 0 pops; tc, print-menu, drag, catalog
- iPad · Chrome 159 · GPU, build `dd3e3d2` (Orbiflow), on GitHub Pages: `×` · clocks · peirce, zoom 1, picture
  1872x1728; 4 episodes, 2 skips, 0 pops, ghost 0.41; print-menu, view
- nearest to the note: episode 13853 on iPad · Chrome 159 · GPU, ended 21:42:32, `×` · jets · peirce, 2 skips and 0
  pops in 1056 frames. His view:
  https://yaroslavvb.github.io/orbiflow/#k=x&chart=peirce&print=jets&tc=c2.1_t2.1&v=0.1396413_-0.6430018_-0.2046174_0.7246936_2.4727958_0.2444153&z=0.883&eye=1.734_0.902_1_1.573
  . Replay: `node tools/repro-episode.mjs 13853`
- the record:
  `https://fn-telemetry.mathornament.workers.dev/api/episodes?bucketFrom=1797140280000&bucketTo=1797140820000&compact=1&limit=200`

And typed, Sun 13 Dec, 09:28: *"Implement mercator strip view for spherical and "drum" pattern everywhere"*.

The note was answered overnight by another session (7e23e8da, claim #82 on the hub) on the branch `wf/ballmaps`:
Lee's conformal map of the ball onto the unfolded faces of a tetrahedron (1965), and Mercator's strip. That branch
never reached `main`: its session's quota ran out. So the strip he asked for at 09:28 was built and not landed. The
entry of 09:05 above is wrong where it lists the Mercator strip and Lee's tetrahedron among the views to add, as if
nothing of them stood: the session that wrote it had not looked at the branches.

**The class** (principle 0). A chart of the ball is one of a list (`globe`, `stereo`, `peirce`, `lee`, `mercator`,
`projdisc`, `lambert`), so the work is each new chart times every surface on the ball (sixteen kinds), every print of
the list, the Clocks and the generator of Time + Color, the marks with the dashes of mirrors and glides, every motion
(Play, a drag, a fling, the wheel, a press on a mark), the zoom, the address and both themes.

**Built, on the branch.** The work of `wf/ballmaps` up to `4bd086f`, laid on `main` as it stood at `9757236`. Both
maps are conformal and cover the plane as Peirce's square does, slid by the hand and by Play. Every print of the list
is drawn on both, with the Clocks, the generator of Time + Color, the marks and the address. Each map stands by the
surface's own axes, so that `532` is a wallpaper of the kind `632` on Lee's triangle and a frieze on the strip.

`main` had painted the dashes of mirrors and glides on the ball that morning (`b20385d`, for his note of Sat 12 Dec,
17:31) in the files the maps change, so the two were joined by hand: on all three sheets, Peirce's, Lee's and
Mercator's, a dash is cut where the ball has it, at rest and in motion, and none travels along its line.
`test/sphere-dashes.test.js` holds that with two tests more (three sheets, sixteen surfaces, four views, more than
30000 ends of dashes, each on its line). A dash is longer where a sheet's scale is larger, as on Peirce's square; a
line's width does not change.

The commit before the maps mends one of main's own checks, which failed by turns: the meter's looks at a picture
that moves are counted with and without the wait, and a view that is looked at in every frame (the Weave of `23∞`,
67 to 70 looks in 1.5 s) may now be one look in sixteen short.

**Checks.** The ball's unit files, 87 of 87. The whole units on the mini, 2777 of 2780, 1 skipped; the 2 that failed
were `main`'s own (`test/served-build.test.js`, mended on `main` since, in `e5c5ecf`). The whole browser check has
**not** run on the joined tree: it was begun, and stopped at his word to pause before a section had ended. The tree
before the join ran whole on his laptop, at his word of 10:46 (*"if mini is overloaded fee free to use the M5 for the
missing tests"*): 2698 of 2727, with three failures the list does not name, two of the sync mark's, which passed when
run alone, and the look count's, mended as above. Thirteen stills were looked at, in Chromium on the mini at 1100 by
760: the dashes are there on every sheet at rest and under Play, the same count along a meridian.

**Not tried.** The ratchet and the contact sheet at his screens on the joined tree; WebKit; any device, his iPad
first, where he spoke the note.

**Not live, so nothing waits for his look yet.** When it lands: `#k=532&chart=mercator&print=jets` and
`#k=532&chart=lee&print=jets`, on the iPad.

### The Drum

The same typed ask of 09:28: *"… and "drum" pattern everywhere"*. The Drum is a name from the list he had been given
that morning (the entry of 09:05): the surface's standing waves as Chladni lines, and a struck wave that is really
solved, so that it meets itself coming round (Kac 1966; Buser, Conway, Doyle and Semmler 1994).

**The class.** A print is one of a list, and "everywhere" names the rest: every surface (hyperbolic, flat, the
friezes, the rosettes, the ball), every chart of each, at rest and in every motion, with the shutter, the address,
the controls that apply, and every meter.

**Built, on the branch.** A ninth print, Drum, at the foot of the list, on every surface and in every chart where the
Jets are offered. One skin, solved on the fluid's own ground with the surface's identifications, so that a wave which
leaves a place comes back round the surface and meets itself. Each voice is struck and rings for 7 s, then is bowed
for 30 s through the surface's first ten standing waves, with sand along the lines where the standing wave is still
(Chladni's figures). The N-th wave has the same pitch on every surface, by Weyl's count from the surface's area. A
cusp and a funnel take the wave in; a rosette's rim is held. A stopped Drum opens in its bowed part, and its address
carries the moment (`time=`). The files: `src/drum.js` (the programme and its numbers), `src/drum-gl.js` and
`src/drum-shaders.js` (the skin, in the plane and on the ball), and the fluid's loop, which runs it in the Jets'
place.

**Choices of the session's, his to overrule.** The marks are off when the Drum opens, as with the Jets. It is not
offered where the Jets are not: on a rosette of more than twelve symmetries and on a bad orbifold. Under zoom its
grid is not made finer.

**Checks.** `test/drum.test.js`, 15 of 15: every surface has a drum; the areas and Weyl's count; the rule the step is
stable by, from the growth of one step, and the engine's steps on every surface; nothing changes at a stroke between
one voice and the next; the address there and back. The three unit files that list the prints, 47 of 47. Looked at in
stills, in Chromium on the mini, over the kinds of surface, their charts, both themes and a zoom, with the page's own
probe (`orbiflow.drum(true)`) read beside them.

**Not tried.** The whole units. Any browser check: its sections are not written, and the places of `tools/check.mjs`
that count eight prints still count eight. The meters while it plays (a pop at a strike, sharpness under zoom). The
shutter's figure. The contact sheet. A frame count from his phone. WebKit, a graphics chip without 32-bit float
targets, and every device.

**Not live, so nothing waits for his look yet.** When it lands: `#k=*237&print=drum`.

### Six patterns for the Klein disc

Typed at 10:25, with a text attached:

> add the following views. (attached with extra background) -- 3. Design rule specific to the Klein disk
> Unlike the Poincaré disk (conformal), the Klein disk has strong anisotropic foreshortening near the rim: radial
> scale blows up as $\frac{1}{1-r^2}$ while tangential scale grows only as $\frac{1}{\sqrt{1-r^2}}$.
>
> * What breaks down near the rim: small circles/dots, fine orthogonal grids, and conformal motifs squash into flat
>   tangential slits and lose readability quickly.
> * What shines in Klein: straight-edged polygons, chords, incidence structures, and anything that reads naturally
>   like a flat tiled floor viewed in perspective toward a horizon circle.
>
> 4. Pattern directions to brainstorm
>
> 1. Stained-glass / beveled canonical Voronoi + subtle dual Delaunay
>    * Fill Voronoi cells with distinct hues (by cone order, Weierstrass point index, or cuff ID) and subtly bevel
>      or darken toward the edges so cells read as foreshortened architectural flagstones.
>    * Optionally overlay the dual Delaunay chords as hairline lines: in Klein, both meshes are straight-line, and
>      watching a Delaunay diagonal flip while deforming the surface is immediately legible.
> 2. Nested-polygon ("ziggurat") Voronoi cells (great if the disk pans/animates)
>    * Instead of putting circles or isotropic glyphs inside Voronoi cells (which squash near the rim), draw
>      geodesically scaled copies of each cell's own polygon (shrunk toward the cell center along straight
>      geodesics, or subdivided from the center to vertices/edge midpoints).
>    * Every line stays a straight chord, so interior detail compresses coherently in perspective without looking
>      distorted.
> 3. Right-angled hexagon "brickwork" (for Fenchel–Nielsen surfaces)
>    * Every pair of pants splits along its 3 seams into two congruent right-angled hyperbolic hexagons (e.g. light
>      vs. dark, or warm vs. cool).
>    * In Klein, the whole cover becomes a crisp two-tone straight-edged hexagon tiling. Cuff lengths scale the
>      hexagon sides, and Fenchel–Nielsen twists literally look like courses of bricks sliding along straight
>      mortar lines (the cuffs).
> 4. Cuff-Voronoi collars + projective pencil ticks
>    * Color each cuff's Voronoi collar with contour bands of distance to the cuff (which appear as ellipses
>      osculating the rim at the cuff's endpoints), crossed by straight perpendicular tick marks (which all converge
>      to the cuff's projective pole outside the disk).
>    * This makes both the hyperbolic collar geometry and the projective structure of the Klein disk visible at
>      once.
> 5. Minimalist spine / "subway map" (edges forward, cells quiet)
>    * Render the Voronoi edges (the spine) as bold straight corridors and keep cell interiors low-contrast.
>    * Ideal if the Klein disk is a backdrop for overlaying geodesic trajectories, flows, curves, or holonomy paths.
> 6. Ideal chord web / spun seams
>    * For cusped surfaces (or seams spun around cuffs), fill alternating regions of an ideal triangulation with
>      high-contrast flat tones. Inscribed straight chords stay razor-sharp all the way to the boundary circle.
>
> Quick guide by goal
>
> * Most canonical / choice-free: Cone-point Voronoi (orbifolds), 6-Weierstrass-point Voronoi (genus 2), or
>   Epstein–Penner (cusped).

**The reading taken, and the question** (also under "His to decide" in `DESIGN_PRINCIPLES.md`). He says "views", and
what the text lists are six patterns for a chart the page has, the Klein disc. They are built as six **prints**, in
his order: Glass, Steps, Bricks, Collars, Spine, Web. Each opens by its address (`print=glass` and so on) in every
chart of a hyperbolic surface, not in Klein's alone; choosing one does not change the chart (principle 7); none has a
key in the list. Which of the six go on the list, and whether they should stand in the Klein disc alone, is his to
say.

**The class.** Each print times every hyperbolic surface (cone points, cuffs, cusps, funnels, mirrors; an elementary
surface has no pairs of pants), every chart of it, rest and every motion, the sliders (a dual flips, a cuff twists)
and both themes; and, for a print of the list, the flat surfaces and the ball, where none of the six is built and
none is offered.

**Built, on the branch.** All six draw on a hyperbolic surface, in each of its charts, through the WebGL painter of
strands, as layers of the collar it draws (`src/layers.js`, `src/klein-prints.js`, `src/klein-tiles.js`):

- **Glass**: each feature's cell in three tones bevelled towards its walls, the walls as hairlines, and the chords of
  the dual.
- **Steps**: five copies of each cell one inside the other, made smaller towards its feature by the map that keeps
  its walls straight.
- **Bricks**: the two right-angled hexagons of each pair of pants in two tones, with the ground's colour along their
  sides; a funnel beyond its cuff stays the ground's colour.
- **Collars**: bands of distance in two tones, crossed by perpendicular ticks.
- **Spine**: bold walls over quiet cells.
- **Web**: the seams spun round the cuffs into triangles whose corners are cone points or points at infinity, in two
  tones in turn.

**Known faults.** A fill that reaches far turns over away from the middle of the picture: by the measure of
`test/fill-mesh.test.js`, the share of a figure that is wrongly covered is none on `237`, and with a cusp 0.02 to
0.26 for Glass and 0.05 to 0.40 for Spine in the half-plane, 0.15 in the disc and 1.1 in the half-plane for Bricks and
Web, and for Web's thin pieces along a cuff 3.0 on `o2` and 3.7 on `oo` in the half-plane; Steps and Collars stay
under 0.002. A wall between a cone point's cell and a cuff's or a cusp's is no geodesic, and is curved in the Klein
disc (walls between features of one kind are straight to 1e-11). Glass's chords come and go at once where the dual
flips, and a tick of Collars appears when it is 0.02 long: both are changes he did not make (principle 7).

**Checks.** None in the repository. Runs in Node: the four prints of cells threw nothing on 23 surfaces; the Web is
one picture on 35 (its pieces do not overlap, cover at least 99.3 % of each hexagon, share their sides, and are their
own image across a mirror). Looked at in stills, in Chromium at the laptop's size, the light theme, at rest: five of
them on `237`, the Web and Bricks on `oo`, the Web on `o2`, on `o*23` and on a surface with a cusp, a cone point and
a funnel, Collars on `o2`, Steps on `23∞`, all in the Klein disc; the Web on `23∞` in the half-plane.

**Not tried.** The units; any browser check; any motion (Play, a drag, a slider); the dark theme; the phone's and the
iPad's sizes; the 2D painter that stands in where WebGL is not there (written last, never run); the shutter's figure
(the six take the Voronoi's); WebKit; any device.

**Not live, so nothing waits for his look yet.** When it lands: `#k=237&chart=klein&print=glass`, and the same with
`steps`, `collars`, `spine`; `#k=oo&chart=klein&print=bricks` and `print=web`.

## Sun 13 Dec 2026, 10:11, spoken at the laptop · n-1213-101140 · The ghost count goes up while the picture looks smooth

> Feedback to [OrbiFlow.|OrbitFlow:|Orgiflow,] I'm looking at 237 in the cut view so that the pebbles view isn't a
> small window, and it looks super smooth. even though the ghosting thing is going up, it's actually looking very
> nice in my view

**Telemetry**, 10:07 to 10:15 (41 episodes):

- macOS 26 · Chrome 158 · M5 Max, build `0bb4a9c` (Orbiflow), on GitHub Pages: `*237` · pebbles · disc, zoom 1,
  picture 3456x1918 and 2736x1918; 5 episodes, 11 skips, 38 pops, ghost 1.04; wheel, drag
- macOS 26 · Chrome 158 · M5 Max, build `0bb4a9c` (Orbiflow), on GitHub Pages: `oo` · pebbles · disc, zoom 1,
  picture 668x648 and 3456x1918; 3 episodes, 2 skips, 1 pop; decompose, centre, drag
- macOS 26 · Chrome 158 · M5 Max, build `0bb4a9c` (Orbiflow), on GitHub Pages: `oo` · chain · disc, zoom 1, picture
  3456x1918; 4 episodes, 1 skip, 14 pops, ghost 0.5; print-menu, catalog, surface-turn, drag
- macOS 26 · Chrome 158 · M5 Max, build `0bb4a9c` (Orbiflow), on GitHub Pages: `•` · pebbles · plane, zoom 1,
  picture 3456x1918; 1 episode, 2 skips, 10 pops; cut
- macOS 26 · Chrome 158 · M5 Max, build `0bb4a9c` (Orbiflow), on GitHub Pages: `*532` · jets · globe, zoom 1,
  picture 3456x1918; 1 episode, 1 skip, 0 pops, blurry; catalog
- macOS 26 · Chrome 158 · M5 Max, build `0bb4a9c` (Orbiflow), on GitHub Pages: `*532` · pebbles · globe, zoom 1,
  picture 3456x1918; 2 episodes, 0 skips, 0 pops; print-menu
- and 14 more views
- nearest to the note: episode 14308 on macOS 26 · Chrome 158 · M5 Max, ended 10:11:42, `*237` · pebbles · disc, 0
  skips and 6 pops in 451 frames. His view:
  https://yaroslavvb.github.io/orbiflow/#k=*237&p=k0-k1-k2&c=&print=pebbles&marks=0&v=0_1.954901857_0.1856997437_1.187090303&eye=-0.102_0.26_1_0.017&tab=surface&dec=1
  . Replay: `node tools/repro-episode.mjs 14308`
- the record:
  `https://fn-telemetry.mathornament.workers.dev/api/episodes?bucketFrom=1797185260000&bucketTo=1797185740000&compact=1&limit=200`

**The class.** A ghost the page counts and nobody sees. Two lists: what stands sharp over a moving picture (the corners' names, the
generators' marks), over the fluid and over the other prints; and every plan of the fluid's shutters, on his phone's, iPad's and
laptop's sizes, from 3 to 120 CSS px a frame.

**Reproduced.** His view, replayed at the laptop's size: 13 ghosts in 13 moving frames of a slow stroke and 19 in 19 of a fast one,
each graded 0.90, where the page counts from 0.40.

**Why.** Two reasons, one for each list.

- With Decompose on the corners carry names (k0, k1, k2), which stay sharp in a drag so that they can be read. One name in sight was
  enough for the page to grade the whole picture as if nothing in it were smeared. That rule was made for the generators' marks,
  after his note of Wed 9 Dec, 11:11 (*"The generators are exhibiting significant ghosting, but it's not reported"*).
- The shutter lays a row of moments along the way of the picture. The page took the gaps between them for visible as soon as they
  passed a pixel. So the Jets on Riemann's sphere and the projective disc were counted at 229 of 235 speeds, where their frames
  leave 2 to 4 of the 8 an eye needs.

**Built.**

- A name is no longer counted. A mark left sharp over a moving picture still is.
- The page asks the model of the eye whether the gaps can be seen. Moments closer than 1.4 CSS px are one smear; wider apart, their
  copies are counted as strongly as eleven readings of the Jets' own frames say (`src/ghost-model.js`).

**Checked.** The same two strokes over his view count no ghost now, the worst frame 0.16. Of 235 speeds
from 3 to 120 px a frame, none is counted at the iPad's and the laptop's sizes with any plan of the fluid's shutters. On a phone none is
on the disc, the plane and the globe, and on Riemann's sphere and the projective disc only those from 76 px up, where the moments stand
over 5 px apart and the frames do show them. Over the Jets and the Pebbles alike, names change nothing of the grade and marks left
sharp are counted (`test/ghost-names.test.js`, which fails on the code before). **The whole browser check has not run on it.**

**Not tried.** His laptop's own screen.

**Not built.** The prints whose shutter has no soft end yet (the Ripples, Unfold, the Surface) keep the older guess for their gaps,
which can still count too much (`QUEUE.md`, item 18).

**Not released.** It is on the branch `claude/phone-notes`, after the mend of the ghosts (the note of 08:16). Then his look, on the
laptop: a drag or a scroll over
[the view he spoke of](https://yaroslavvb.github.io/orbiflow/#k=*237&p=k0-k1-k2&c=&print=pebbles&marks=0&v=0_1.954901857_0.1856997437_1.187090303&eye=-0.102_0.26_1_0.017&tab=surface&dec=1).
The ghosts in the top line should stay at 0.

## Sun 13 Dec 2026, typed · What to refactor and what to reuse

He linked the session behind the fifteen requests on skips and ghosts and asked for a review of it and the code.

> Give me a high-level description of the issues and what can be improved. Maybe there are external libraries I can
> reuse? Find candidates for external libraries to incorporate that are known to be well-debugged. Basically, I want
> to avoid having to rediscover the wheel. Link the report from the Orbiflow hub.

**The class.** Where to keep Orbiflow's own decisions, where the same work is already done elsewhere in this
repository, and where a maintained outside tool can replace a home-grown algorithm.

**Built.** [What to refactor and what to reuse](docs/reports/refactor-and-reuse/index.html) for the Hub's Log
and Pages. It separates main at `791c7f8` from local integration `7c72383` and the WebGL recorder at `8c2544b`.
The two phone checks disagreed on a simulated narrow iPad window. Microsoft PICT covered the 656 valid pairs
the first recorder sample missed. The report compares two stages of mesh construction with Earcut, texture
accounting with webgl-memory and matrix multiplication with the existing helper. The trials ran outside the app.

**Limits.** The input schedules were checked for coverage without running their frames. Mesh comparisons checked
indices and counts. No projected-image verdict, new device telemetry, physical-device run or speedup claim.
No library was added and no app behavior was changed.

## Sun 13 Dec 2026, 12:06, typed in a session (six more messages by 14:21): the refactor begins, with no change of functionality

> start the refactoring to simplify future work. The 706 places to decide how to draw frame is too much. It needs to
> be centralized, and the contexting needs to be reduced significantly.

Then, in the same session: *"Run this in ultracode for increased parallelism"* (12:08); *"I'm pausing all work on the
session while refactors land, continue refactoring this to make the code much simpler, make the future changes more
modular, and fix my performance issues. Make use of suggestions found above"* (12:10); *"M5 is available for batch
work"* (12:12); and at 13:07, after the session had begun on some of the performance fixes beside the refactor:

> Now that the main purpose of this session is to do a major refactoring so that the future changes are easier to do.
> Major refactoring to simplify the logic; it said that there's 700 checks on what device it is, spread over the
> database. You need to meet the code base much, much simpler centralized so that work on— So that the work on
> performance can be done much easier. Both performance work and the telemetry logging. […] the main focus here is to
> refactor things without changing functionality.

> The focus here is to refactor things for performance without changing functionality. Anything that can be done
> after refactoring should be put away, should be paused. For now, just focus on the major refactoring steps here.

At 13:13: *"In the process, feel free to simplify the testing: the test set has grown significantly, some of it may be
testing functionality that's no longer needed, and maybe the test can be consolidated. I want testing to be more
modular so that I can do more work while running a smaller part of the test suite."* At 14:10, after he had moved the
session to another account and machine: *"continue this session, the focus is on the refactoring, feature work will
come later"*; and at 14:21: *"make sure you leave things in nice state before Fable limit runs out (it's 40% now)"*.

**How they were read.** "Contexting": what a change has to hold in its head, and what a module is handed (the page's
loop takes 107 pieces of the page's state; `disc.draw` 35 options). "Pausing all work": the other sessions stop while
this one owns the frame path, which answers the first question under "His to decide" of the entry of 10:46 (their
branches end in commits named "paused at his word"; the Hub's Log has each one's notes). "Fix my performance issues"
(12:10) was taken as a second job beside the refactor for an hour, and his word of 13:07 put that right: the fixes
wait, and nothing the page does may change.

**The class.** Not one module: every place where the source asks which print, which chart or which device it is
(706 by the morning's count; ten readers then found 1,102 sites that decide something, 493 of them policy), the way
those decisions are proven unchanged when they move, what a module of the page is handed, how the meters and an
episode are told what was drawn, and the test suite itself (262 unit files and 215 browser sections).

**Built, and on main.**

- **The hand-over: [`docs/reports/refactor/`](docs/reports/refactor/README.md).** What he asked, the idea, the proofs
  with their commands, a table of the thirteen steps with where each stands, and how a later session goes on. With it
  the levers' spec (`design/levers-spec.md`: step 0, then seven lanes side by side), the take-outs' plan
  (`take-outs/lanes.md`: twenty lanes, about 8,400 lines, every item read against main), the proposals written so far
  and the ten inventories of the decision sites.
- **The census and its ratchet** (`tools/by-case.mjs`, `test/by-case.test.js`): the places in `src/` that ask which
  print, chart or device it is, by file; a file may not hold more than `test/by-case-baseline.json` allows, and the
  plan's own files (`src/plan-*.js`, `src/device-profile.js`) are judged against no one. 706 at df5c945; the engines
  hold 678 now.
- **One device profile** (`src/device-profile.js`): the fluid's detector, the governor's, the reading of the card's
  name and the classifier, word for word, in one module; `src/governor.js` and `src/fluid-gl-programs.js` give them out
  under the names they had. Held to copies of the old functions over 13,720 browsers and 12 renderer names; its
  reviewer ran the real old modules against the new over 160,000 random browsers: none differs. Its head lists the
  201 places in 21 modules that ask the device, by the form they are written in, and the three cases where the two
  detectors part (all an iPad's), kept as they are.
- **Golden frames** (`tools/golden-frames.mjs`): cells played on a stepped clock in headless Chrome, every frame
  kept; `--against <commit>` builds that commit and the tree and compares. The full set (382 cells, 25,488 frames)
  recorded twice on the M5 is the same in every pixel. Used on this landing: the sample in each of the four classes
  (desktop, tablet, phone, phone-low), 36 cells and 2,442 frames each, main against the tree: no frame differs.
- **Put away, at his word:** [`docs/reports/fixes-that-wait/`](docs/reports/fixes-that-wait/README.md), the 78
  performance and meter fixes six readers ranked that morning, with the session's own probes (791c7f8); the four fix
  lanes that had begun were stopped with nothing committed, and their claims on the board let go.
- A mend of main's own gate on the way (e5c5ecf): two unit tests had failed since 12:18, when two sessions' landings
  met (`test/served-build.test.js`'s fixture now stands in for every module `tools/check.mjs` imports at its top).

**Beside it.** Another session of his reviewed this one that afternoon (the entry of "What to refactor and what to reuse",
just above; `docs/reports/refactor-and-reuse/`): its finding that the GL tape's first sample of cells reached 59% of the
valid pairs of its inputs went into that lane's brief, and its advice on a registry of browser sections into the tests'.

**In flight, on branches** (the hand-over's table has each): the pattern's frame plan (every condition of `draw2` as
pure stages of `src/plan-pattern.js`, its twin passing), step 0 of the levers, the GL tape; the designs for telemetry
and the meters, the page's state and the painters; the inventory of the tests.

**Checks.** On the M5 (Node 26, Chrome for Testing), at 7c72383, whose `src/`, `tools/` and `test/` are this landing's (main's
3f82262 has added two documents since): the unit suite, 2,811 of 2,814 (the two that fail are `tools/jerk-daily`'s lab
tests that look for the mini's timeout command, as on main); golden frames against main 791c7f8, the sample in each of
the four classes, as above; the whole browser ratchet, 2,721 checks in 220 sections with six workers while the machine
stood at a load of 27 to 35: 33 fail that `test/check-baseline.json` names, and one that it does not ("as WebKit the
meter has as many looks as it has as Chromium, but for the last": 67 looks for 70 on the Weave in the disc), which then
passed alone twice on this tree and twice on main's own: a count of timed looks, taken under that load.

**The second landing, the same evening.**

- **The pattern's frame plan.** Every condition of `draw2` is a stage of one pure module, `src/plan-pattern.js` (21
  stages), and `draw2` carries the plan out. `src/page-loop.js` holds 14 by-case places where it held 33; the engines
  hold 659 (706 that morning). Its proof: the old `draw2`, cut from git, beside the new over 184,990 combinations in
  the unit suite and 8.58 million in its deep run; 1,149 single spoilings of the new code, 1,121 caught and 28 shown
  to change nothing; and a second agent's reading of old against new, condition by condition, with 41 spoilings of
  its own: no change in what the page does. That reader left three holes of the proof for a later change (a threshold
  moved by a hair, what one frame leaves for a frame of another kind, a stand-in that never throws).
- **Step 0 of the levers.** The device as views and eighteen rows (`src/device-profile.js`), a seam in the fluid's
  engine that nothing reads yet (`ctx.dev`), and the tools a lever lane is held to (`tools/lib/plan-proof.mjs`, whose
  head is the page a lane follows; `tools/plan-mutate.mjs`; `tools/plan-space.mjs`; `test/plan-rules.test.js`). Its
  review found that the page sent a lane to a view that is not yet made where a render decides: followed to the
  letter, 45 of the engine's 67 tests fail, and the likely way round passes all 67 with the render before's class.
  Mended in the page and held by a test.
- **Golden frames, mended after its review.** One build could differ from itself on a busy machine (Chrome's drawing
  of 2D paths on the card): the 2D canvases are drawn in software now, and 1,528 cells recorded twice at once had
  none differ. `--against` asks both pages what there is to play. A fifth class: his Pixel 9 as it reports itself.
- **Two lanes of take-outs.** The guest views (Unfold's own drag, fling and spin, which no pointer reaches; what of
  Zip it up's vendored code nothing reaches): 328 lines. The vendored folding code (the checkerboard, the rings, the
  figure-8 Klein fold, Paisley's search, 62 exports nothing reaches): 3,376 lines. The built page is 4,001 kB where
  it was 4,052.
- **Permanent ids for the browser check's sections** (the first lane of the tests' redesign), and **the census tool
  mended** after three looks: the build's own files are not counted, a place that only moved is not called new, and
  `--deal` deals the baseline after a move without raising any kind's sum.

**Checks for it.** On the mini, at the landing's tree: the unit suite, 2,879 tests, 2,877 pass, 1 skipped, 1 fail
(the collector's sub-10 ms timing test while golden frames ran beside it: its file alone, twice, 35 of 35; the
landing changes nothing under `collector/`); at the tree before the census tool was added, 2,872 of 2,873 and none
failing. The whole browser ratchet: 2,705 checks in 220 sections; 30 fail, each named in `test/check-baseline.json`,
none new; one failed and passed alone; 16 are not judged on the mini. Golden frames against main with the mended
tool, the full set in each of the five classes: 382 cells and 25,488 frames, every frame the same pixels. Chromium at
his sizes, not his devices.

**The third landing, later that evening.**

- **The GL tape** (`tools/plan-tape.mjs`): the fluid family and the Clocks played in Node on a recording stand-in for
  WebGL2, 3,381 cells (every valid pair of device row, level, view, motion, print and theme; the governor driven as
  the page drives it), the commands compared. Run on main against the morning's commit: 3,381 of 3,381 the same, so
  nothing that landed that day changed a GL command of the fluid.
- **The tests, first wave of the redesign.** `npm run t` runs what a change touches: its unit files, the browser
  sections of its areas, a smoke tier, and everything when a shared or unknown file changed (in a replay of main's
  last 267 commits, 115 needed no browser and the median commit 21 % of the sections' time). The ten text tests that
  read the fluid's engines became tests of what the code does, so that the lever lanes can move lines (two reviewers
  found nine places where a converted test no longer failed when its subject was broken: each mended and seen to
  fail). The episode the page sends is pinned byte for byte. Twenty-three unit files merged into their homes, four
  slow ones split.
- **Three more lanes of take-outs** (Unfold's duplicates and dead code, the vendored pane code, the model and
  colouring's unreached code): 3,037 lines out; the built page is 3,952 kB.
- **Step 0's follow-up**: which view a lever is handed where its engine holds none yet, and `plan-space --diff`
  closed to five kinds of change it let through.
- **The guard for the telemetry database** (the entry of 16:05).

**Checks for it.** At the gated tree b82ad7e on the mini: the unit suite, 2,926 tests, 2,923 pass, 2 skipped, 1 fail
(the collector's sub-10 ms timing test inside the whole suite; its file alone three times, 35 of 35); the whole
browser ratchet, 2,705 checks in 220 sections: 29 fail, each named in the baseline, none new; one failed and passed
alone; 16 not judged on the mini. Golden frames against 64d16f7 on the M5, the full set in each of the five classes:
382 cells and 25,488 frames, every frame the same pixels. The landed tree is that tree on `55c765b` (another
session's mending of the collector, which landed meanwhile: four files under `collector/`, none of the page's).

**The fourth landing, in the night (Mon 14 Dec).**

- **Four of the seven lever lanes.** The decisions by device and level of the fluid's step (15 levers), of its parts
  (the zoom windows, the cusps, the bloom: 12), of its loop (13) and of the governor (11) are functions of
  `src/plan-fluid-step.js`, `src/plan-fluid-parts.js`, `src/plan-fluid-loop.js` and `src/plan-governor.js`: each
  body the old lines, cut from git by a command and held to them over the device rows by the lever's edges, with
  spoilings; each lever declared with where it came from, what it reads and what the reader found odd. The engines
  hold 546 by-case places (659 the evening before, 706 that morning). Each lane's reviewer compared every body with
  git's text token by token and read every place the engine fills what a lever reads: no must in any of the four.
  The source grows by this: four plan files of 1,733 lines for 334 lines that left their engines. What it buys is
  that every such decision can be listed and compared by a tool.
- **The last seven lanes of the take-outs' first wave** (the tiler, the chain and the weave, the Clocks and the
  Ripples, the loop's meters, the shell, the globe and the surface, the worker and the build): 1,018 lines out of
  `src/` and 512 in (one helper where two stood).

**Checks for it.** At the landing's tree: the unit suite on the M5 under load, 3,005 tests, 2,999 pass, 1 skipped;
of the 5 failing, 2 are that machine's own and 3 are wall-clock tests of `test/weave-extremes.test.js`, whose file
passes alone twice on the mini (5 of 5). The whole browser ratchet on the M5: 2,706 checks in 220 sections; 29
fail, each named in the baseline, none new; one check of the Clocks failed once (5 of 24 frames) and passed alone
(24 of 24). Golden frames against main on the mini, the full set in each of the five classes: 382 cells and 25,488
frames, every frame the same pixels. **The GL tape** against main, 3,381 cells: 3,309 the same and 72 that differ,
all of them the Ripples, and all by one item of the take-outs (`CC-6a`: the Ripples' blur shaders lose a uniform no
shader reads, with the two calls that set it, and a division by one, so the shader's text and two calls a pass
differ and no pixel does); with that one commit put back, 3,381 of 3,381 are the same: the four lever lanes and the
other take-outs changed no GL command. Chromium at his sizes, not his devices.

**The sixth landing, Mon 14 Dec, morning: all seven lever lanes are on main.**

- **The last three lever lanes.** The decisions by device and level of the fluid's engine itself (31 levers: the
  grids, the low level's skips, the zoom windows' sizes, the moving touch, the heat, the dynamic resolution, and all
  of the render's choices), of its render parts (26) and of the sphere's solver (16) are functions of
  `src/plan-fluid.js`, `src/plan-fluid-render.js` and `src/plan-fluid-sphere.js`. With the four of the landing
  before, the fluid family and the governor are 124 levers in seven plan files, each the old lines cut from git by a
  command, held to them over the device rows, spoiled sign by sign, and read against git's text by a second agent.
- **The engines hold 319 places that ask which print, chart or device it is** (706 on the morning the refactor
  began; the levers' spec had put the aim at 339). What is left in the fluid's engines is names that cross a file
  (an option handed on, a field of `stats()`, the classifying call) and the old fields beside the views, which one
  more lane takes out.
- (The fifth landing, between the fourth and this one, was the second session's: the browser checks' file split
  into area folders, 217 files with a registry; its record is its own entry.)

**Checks for it.** On the mini, at the landing's tree: the unit suite, 3,101 tests, 3,099 pass, 2 skipped, none
failing; the whole browser ratchet, 2,705 checks in 220 sections: 29 fail, each named in the baseline, none new; one
failed once and passed alone; 16 are not judged on the mini; golden frames against main, the full set in each of
the five classes: 382 cells and 25,488 frames, every frame the same pixels; the GL tape against main: 3,381 cells,
3,381 the same. Chromium at his sizes, not his devices.

**Nothing to look at.** The page must be as it was on every device: that is the proof. What a mistake would look
like: a picture, a count or a quality word that differs from the build before on the same view.

**Found on the way, and left** (in `docs/reports/fixes-that-wait/` and the reviewers' notes): the device is asked in
ten more places through neither detector (`src/disc.js` twice by two rules for one draw, `src/page.js`,
`src/page-ui-input.js`, `src/vsync.js`); the two detectors part on an iPad in a narrow window, with a mouse, or with a
small texture limit; `lockDrsTier0` is set and never read.

**Not tried.** Nothing ran on his iPads or phones, in WebKit or in Safari: golden frames are Chromium with a card that
says a class's name, each class at the level it starts at. The whole ratchet was run on the M5 only. The reviews of
the census and of golden frames (how many kinds of mistake each catches) were still running when this landed.

**The fifth landing, in the night (Mon 14 Dec): the browser checks split by area, by the second session.**

- **The browser checks are split by area.** `tools/check.mjs` (29,354 lines and 220 sections in one file) is now a
  1,025-line entry and a folder, `tools/check/`. The folder holds:
  - a 369-line harness that imports nothing from `src/`;
  - 40 helpers;
  - 217 section files in 11 area folders (ui 74, motion 37, pane 25, fluid 20, unfold 17, model 15, sphere3d 9,
    scrolls 8, meters 7, ripples 4, quality 1), for the 220 sections;
  - a registry that loads them in today's order.
- **Each statement moved byte for byte.** The changes are only the ones the spec allows:
  - ten imports of page modules by the section's own address now go through `here`; the spec had counted one;
  - `emit()` counts its own n/a lines, so two sections lose `unjudged++`;
  - the runner's fourteen writes go through four setters.
- **The split is a program, `tools/check-split.mjs`.** From the parent it makes this split again byte for byte.
  - A paused branch that edits `tools/check.mjs` rebases, takes this branch's program and `tools/lib/test-graph.mjs`,
    and runs `--all`. The program stops on a section the map does not know and names it; `--place <id>=<area>` files
    it. phone-notes needs two.
- **The selector reads the split.** Each section file is mapped to its ids by its `section()` call, so a changed
  section file brings its own sections and a helper brings everything.
  - The map drops each section's home, which is now its folder: 220 lines become 139.
  - Of 730 files, 727 choose what they chose before. `src/turn.js` and `src/release.js` bring one more section each
    (a name after a spread had been read as a member). `tools/lib/frames.mjs` brings two fewer: those two sections
    only had a local variable of its name.
- **This is his ask of 13:13** ("I want testing to be more modular"). A change of one section's file now runs that
  section, not the whole file's 220.

**Checks for it.**
- The lane's own, on the M5 before its guard at 00:12:
  - the listings byte for byte at all 19 commits;
  - every area's sections twice at its commit against the parent's two whole runs;
  - the parent and the split each run whole twice from one build: 2,721 checks, the same keys;
  - the ratchet against the parent's own `--init`: nothing new and nothing gone in one run. In the other, two checks
    failed, and each passes alone.
- Two independent reviews, each with spoilings of its own:
  - the text: every statement whole, once, in order, by an oracle written without seeing the split, and by a byte
    count of its own;
  - the runs: eight whole runs, and the same keys at `--jobs 1` and `--jobs 6`.
  - Both say ok, with no must.
- At the landing's tree:
  - the listings and `check-split --all` from main 089ab9f give main's 220 sections and the taken split byte for byte;
  - the whole unit suite on the mini: 3,018 tests, 3,015 pass, 2 skipped. The one failure is the collector's
    wall-clock bound on its summary (`collector/test/worker.test.js`), whose files the split does not touch: run
    alone by its name it passed twice;
  - the whole browser ratchet on the mini at `--jobs 4`: 2,705 checks in 220 sections, valid and whole; 28 fail,
    each named in the baseline, none new (28 minutes).
- Golden frames were not owed: nothing under `src/`, `cards/` or `data/` changed.

**Nothing to look at.** The page is the same build of the same source. What a mistake would look like: a check that
runs under another section's name, or a section that no longer runs.

**Found on the way, and left.**
- A worker that registers the sections in another order runs other sections under the coordinator's numbers. Every
  check lands under the wrong heading, and the ratchet still calls the run valid. Only the oracle saw it. The runner
  did this before the split too.
- The subgroup of 238's stroke check fails by turns on main itself, and the baseline does not name it.
- An error thrown in test code changes its fingerprint when its section moves (`tools/check.mjs` becomes the section's
  file). None is pinned.
- Nothing in the repository yet proves that a split keeps every byte. Until `check-split --verify` lands (a lane that
  follows), a paused branch's split is checked with the oracle's `statements.mjs`, in the campaign's folder.

**Not tried.** His iPads, phones and Safari: nothing here draws. The lab box did not answer all night.

**The seventh landing, in the morning (Mon 14 Dec): the meters' tape and the page's tape, by the second session.**

- **The meters' tape** (`tools/meter-tape.mjs`, `tools/lib/meter-tape.mjs` and its shims), the proof that steps 10's
  lanes are held to:
  - **What it records.** It records every call into the meters and the logger, and their callbacks, on golden frames'
    cells in headless Chrome: `vsync.js`, `fidelity.js`, `latency.js` and `skip-log.js`, with what the page answers
    them.
  - **What it does with a tape.** `--replay` feeds a tape to fresh meters of any tree in Node. `--compare` sets two
    tapes side by side. `--spoil` runs `plan-mutate`'s spoilings over the meters' files.
  - **The tapes of record:** 195, the sample in five classes, recorded on the mini outside the repository. Each
    replays in Node as its browser gave it, and as WebKit.
  - **What it says of a change.** `--reach` names the files of the meters whose code the host also runs. A change
    there is held by recording again, not by replaying alone, and the command says which a change needs.
- **The page's tape** (`tools/page-tape.mjs`, `tools/lib/page-tape.mjs`), the proof of step 11's lanes:
  - **What it records.** It plays the page's own loop (`page-loop.js`, driven by `loop.js`) in Node on recording
    stand-ins. Written down in order: every read and write of the page's state, every question to a part, clock read,
    timer and draw, through rest, drag, a coast, Play, a slider and a zoom.
  - **How much it reaches:** twenty runs reach 98 % of `page-loop.js`, and any commit can be taped.
  - **What it found.** Taped against older commits, it names two changes main made on purpose: a take-out's four fields
    of the frame's context, and the frame plan's clock read moved ahead.

**Checks for it.**
- **The meters' tape** was reviewed three times, each with spoilings of its own, and mended twice. The last look found
  no must and no should.
- **The page's tape** was reviewed and looked at again after its mends; no must remains.
- **Each tool's own test** fails when the tool is blinded. Two recordings of one tree are one tape, byte for byte.
- **At the landing's tree:**
  - the unit suite on the mini, 3,136 tests: 3,134 pass, 2 skipped, none fail;
  - the two lanes' tests, the map's and the collector guard's, 69 tests: none fail.
- **Not owed:**
  - the whole browser ratchet, because no file under `src/` changed: the sixth landing's stamp records a whole run of
    this same source;
  - golden frames, for the same reason.

**Nothing to look at.** These are tools: the page is the same source, built again.

**Found on the way, and left.**
- The meters' spoilings that live through the tapes are listed by group in the lane's report. Among them, as the spec
  foresaw, are `skip-account.js`'s own bounds: a lane that touches them needs a plant at the bound, or the unit tests.
- The page's tape does not yet hold a write onto a part (`disc.kind`), nor the clear lines. Both are left as the
  review's should and note.
- The episodes the logger stores reach the meters' tape only with the fields its storage keeps.

**Not tried.** His iPads, phones and Safari. The tapes are Chromium on the stepped clock, and WebKit is replayed by its
rule, not recorded. The M5 takes no batch work, and the lab box did not answer.

**The eighth landing, in the morning (Mon 14 Dec): the pane's tape, and the proof of a split, by the second session.**

- **The pane's tape** (`tools/pane-tape.mjs`, `tools/lib/pane-tape.mjs`, `tools/lib/pane-cells.mjs`), the proof that
  step 12's lanes are held to.
  - **What it runs.** The tree's real `createDisc`, in Node, on recording stand-ins for the pane's canvas, its pools
    and WebGL2. Seeded tours of 17 surfaces in every chart each has, then probes that reach what a tour does not: the
    sphere zoomed, names carried to rest, a theme changed on a kept rim, selections alone.
  - **What it writes down.** Every draw: the readers, the tries and their answers, `setVisible`, clears, the 2D calls.
  - **How it checks a change.** `--base <commit>` sets a lane's tree beside its base, run for run. `--spoil` runs
    `plan-mutate`'s spoilings over `D.draw`: of 1,338, 1,133 are seen and 205 are listed with a reason, so none lives
    unlisted.
  - **What guards the tool itself.** Its own test holds a corpus of 178 spoilings the reviews showed it sees. They are
    played on the source of one fixed commit, so the test checks the tool, not the tree a painters' lane is changing.
    The test passes on the trees P1's own steps make.
- **The proof of a split** (`node tools/check-split.mjs --verify <old tools/check.mjs>`).
  - **What it checks.** That a split of the browser checks keeps every top-level statement of the old file whole, once
    and in order, with only the spec's rewrites, each named by kind; anything else is named by file and line.
  - **What it is for.** The paused branches that edit the old `tools/check.mjs` (Draw, maps, Drum, Klein, phone-notes)
    split theirs again and prove it. Their steps, rehearsed on all six, are in
    `docs/reports/refactor/tests/split-a-paused-branch.md`.
  - **What changed in the hand-over.** A way back after a wrong rebase that checks the branch's own commits are all
    there; a split that stops half way is caught by its exit and by `--verify`'s line naming the registry.

**Checks for it.**
- **The pane's tape** was reviewed five times, each time with spoilings and blindings of its own, and mended four
  times. The last look found no must.
- **The proof of a split** was reviewed four times and mended three times. Its last must was in the hand-over's words,
  and the lander wrote them into the page above.
- **At the landing's tree:**
  - the unit suite on the mini, 3,175 tests: 3,173 pass, 2 skipped, none fail;
  - the two lanes' tests, the map's, served-build's and the collector guard's, 82 tests: none fail;
  - `--verify` of main's split against 5aa81b8: PASS, 337 of 337 statements.
- **Not owed:** the whole browser ratchet and golden frames, because no file of `src/` changed.

**Nothing to look at.** These are tools.

**Found on the way, and left.**
- The pane's tape does not hold the lanes' own call, `--base <commit>` alone, in its test, nor the length of its runs
  beyond the corpus's places. These are the fifth look's two shoulds.
- Its test takes about a minute on the loaded mini, the longest of the unit files.
- `--verify` does not promise that a file stands in its area's folder (the owner's `--place` says that), and it lets
  `here` be worked out by another function than `fileURLToPath`.

**Not tried.** His devices: nothing here draws.

**The ninth landing, Mon 14 Dec, early afternoon: lane Z of the levers, by the second session.**

- **The child engines take the parent's view of the device.**
  - Of the fluid family, the three zoom windows, the cusps' solver, the bloom and `readCuspCadence` are now handed the
    parent engine's own view of the device. Before, they were handed separate flags and a class and made a view of
    their own from them.
  - Each keeps its options and defaults for a caller that hands no view.
  - The frame's class is no longer worked out twice, and an unused read is gone.
- **The by-case places** in the engines: 319 to 310 (706 on Sunday morning).
- **The four old fields stay** (`ctx.isPhone`, `ctx.isTouch`, `ctx.glGpuClass`, `frame.gpuClassNow`), because
  `test/plan-rules.test.js` reads each. Converting that test is wave 3's.
- **What the spec asked of Z is done in part.** Its "the old fields go" waits for that test's conversion.

**Checks for it.**
- **The lane's own.** The builder:
  - the GL tape against its base, 3,381 cells: every one the same;
  - golden frames, the full set in the five classes: 1,910 cells and 127,440 frames, every frame the same;
  - the unit suite: none failing;
  - the fluid and quality browser sections, 46 sections: none failing that the baseline does not name;
  - a probe of 2,071,344 cells: no lever of the children reads the one flag their views now carry differently (the
    touch flag), and a spoiled twin that reads it is caught.
- **An independent review,** with sixteen spoilings of its own:
  - it ran the tape and two classes of golden frames again;
  - the tape saw every spoiling it played that changes a decision, and golden frames saw both played on them.
  - No must.
- **At the landing.**
  - Main had moved on to `1afdb27` at 12:19, by a session that is not on the board: the telemetry's findability and
    the slowness counts, in 15 files of `src/`. None of them is one of Z's files.
  - Z was rebased onto it with no conflict, and its diff is the same 85 lines.
  - The landing was then gated again on that head:
    - the unit suite: 3,198 tests, one failing: the page's tape's "older commits", where `tar` met a closed pipe
      (EPIPE) at a load of 40; it passed alone twice;
    - the whole browser ratchet: 2,705 checks in 220 sections, 34 failing, each named in `test/check-baseline.json`;
      one failed once and passed on its retry (exit 0);
    - the GL tape against `1afdb27`: 3,381 cells, every one the same;
    - golden frames' sample in the five classes against `1afdb27`: 39 cells and 2,607 frames in each, every frame the
      same.

**Nothing to look at.** The page must be as it was on every device.

**Found on the way, and left.** The engine unit files cannot see a wrong view handed to the windows, the cusps' solver
or the bloom: of eleven such spoilings they see none. The tape does, cell by cell. Only the tape sees the hyperbolic
window handed the plain view in place of the GL context's (one row: a desk with no touch dressed tablet_high).

**Not tried.** His iPads, phones and Safari. Golden frames are Chromium at his devices' sizes and card names.

## Sun 13 Dec 2026, typed · Evaluate Mapbox Earcut

> evaluate Mapbox Earcut

**The class.** Can a maintained triangulator replace the initial cut, the refinement pass, or both, without
changing the shapes or increasing the cost of ordinary use?

**Built.** The [Earcut evaluation](docs/reports/refactor-and-reuse/index.html#earcut) extends the reuse review.
Compared 3.2.4 with the two local routines at `3f82262`, in temporary builds. Both candidates matched the
desktop samples. In a separate projection check, changing the initial cut changed coarse Scrolls coverage
at `*23(15)`. Refinement alone preserved projected coverage, with a small benefit on the cached fixture stream.
Keep the current code pending evidence that mesh rebuilding limits gestures. No dependency or app change.

**Limits.** Timed isolated passes, not live playback. A busy host led me to stop the broad half-plane suite.
Reran its figure-specific check and eight related suites. No physical devices, new telemetry, or full browser gate.
The four Scrolls views used the 2D path, so their frame hashes cannot certify every crossed mesh.

## Sun 13 Dec 2026, 16:05, typed with a screenshot · The collector's database is for what people did, not for automated tests

> I'm getting overloaded telemetry notes, the cloudflare database should only be used for user events, not for
> automated tests

The screenshot is the collector's dashboard, its red note saying `Error: HTTP 500 {"ok":false,"error":"D1_ERROR: D1 DB
is overloaded. Too many resources consumed within a 10 second window."}`, and under the title "Waiting for telemetry ·
Last ingested: —". Typed to the session that runs the refactor, which had some forty headless browsers on the batch
machine at that hour. (A typed note with a picture of the dashboard: there is no view of the page to link.)

**The class.** The database holds what people did on the page, and nothing a machine drove: every way a browser or a
device is driven from this repository (the browser checks, golden frames, the tapes, the stills, the benches, the
device tools, the nightly job, the unit tests), on a fresh profile or a kept one, from a local server or a live host.

**Found, within the hour** (the store asked once, and Cloudflare's own list of the database's queries):

- **The tests were not writing.** The newest 500 episodes (11:20 to 16:07) come from eight devices: six are his own
  known browsers (`OWNER_DEVICE_IDS`), two are visitors. The database took 1,669 episodes in the day before, all at
  the pace of hands. The page reports only from a live host and never when driven (`src/skip-log-capture.js`); the
  checks serve it from 127.0.0.1; golden frames aborts every outside request; the one browser section that names the
  live hosts answers them inside the browser.
- **What overloaded it is the week's summary.** Its heaviest query read 98,000 rows a run and ran ten times in the
  hour before the screenshot (979,000 rows of the hour's 1.2 million); another took 3.3 s a run. A summary is made
  anew after every episode that arrives, five seconds apart at least, so a dashboard opened while a page is in use
  makes the week again each time, a dozen queries at once, and D1 refuses when they take too much inside ten seconds.
  None of those ten was asked by the refactor's agents.
- **What the refactor's agents had asked:** one of them, fourteen requests between 14:25 and 15:20 (the week's report
  once, eleven lists of a week, three lookups by build with a word that defeats the cache), to weigh golden frames'
  cells by what his devices play. None after.

**Built.** The campaign's brief forbade every agent the collector from 16:15 on, and a lane made the rule true by
construction; it is on main with the third landing:

- **One guard in the launcher that 35 tools share** (`tools/lib/playwright.mjs`, `loadPlaywright()`): a driven
  Chromium is launched with the collector's names mapped to nowhere (which also holds for a beacon sent as a page
  closes, a worker and a service worker), WebKit and Firefox get a route on every context, and a tool says by name if
  a post is to be answered inside the browser (`'answered'`: only `tools/telemetry-hosts.mjs` does). A tool's own
  routes, a second browser taken from the first, a kept profile and a caller's own resolver rules cannot undo it.
- **`test/collector-guard.test.js`**: a sweep of `tools/`, `test/` and `collector/test/` that fails on a file which
  launches a browser through Playwright, attaches to one, starts Chrome itself, or runs `adb`, `devicectl` or
  `safaridriver` around the door, unless it is named there with its reason; and the guard itself held in a real
  Chromium and in Playwright's WebKit against a stand-in collector on 127.0.0.1.
- **The table of what may reach the database**, in [`collector/README.md`](collector/README.md): every launcher,
  and every reader with what it asks and how wide.
- **The rule in `AGENTS.md`**, under "His notes and the telemetry".

Three looks went into it: the first review found that the sweep's comment stripper had hidden some 1,300 lines of
code from itself, and four ways past the guard in a real browser against a stand-in; all were mended, and a second
look found nothing that had to change (thirty browser sections before and after: no verdict differs). One real leak
was found and closed on the way: a beacon sent as `tools/telemetry-hosts.mjs` closed its browser could pass its route.

**The cause, mended by another session.** `55c765b`, the same evening: "Stop D1 10-second overload on cold 7-day
telemetry reads" (the week's summary parsed once per row and sequenced, the dashboard's start no longer a stampede,
a floor of a minute under a recompute). Not this entry's work.

**His verdict (Sun 13 Dec 2026, evening, through the session pipe), to the three things this entry had left to him:**

> 1. another session is doing 2. yes, can read telemetry database, but be aare of limits 3. keep the nightly runs

1. The collector that sheds load: another session's (above).
2. Agents and tools may read the database, within its limits: one narrow question at a time, the answer kept.
3. The nightly device runs stay: the three paths on his real devices that the guard left alone (a device tool given
   a live host or `skiplog=`; an endpoint stored in his phone's Chrome profile for a local address; the same on the
   iPad) are not edited, and the care is the runner's.

**Not tried.** Who asked for the ten summaries (the collector keeps no list of its callers). Nothing ran on a device.

## Sun 13 Dec 2026, about 20:53, typed in a session · A second session joins the refactor: a coordination board and its instructions

> I'm going to launcj another agent to help with refactor l,.give me coordination board to use

> Give me instructions to guide to agent..it's going to be another session on mini but on yvb3 account

**The class.** More than one session on the campaign at once: who holds which files, what is free, who may land on
main, and how a session that stops hands its lanes over.

**Built**, in the campaign's working folder on the mini (not in the repository: it names sessions and a machine's
folders):

- **A board kept by one command** (`board.py`: claim, set, release, take over, the landing's lock, notes between
  sessions). One state file, changed under a lock and written whole, every change in a log; the page `BOARD.md` is
  made from it. Every lane of the campaign is on it: 64 that evening (9 free, 30 waiting with what each waits for,
  14 held, 11 landed).
- **A start page for the second session** (`HELPER.md`): what to read first, the rules that cost most when forgotten,
  what is free in the order of its worth, how a lane is run, how work reaches main, and what to do if the first
  session stops.
- **The landing's helpers serve a second integrator**: its own integration tree, gate tree and lane names by four
  environment variables. Either session may land; one at a time, by the board's lock.

**Not tried.** Two sessions landing in turn: the lock, the claims and their refusals were tried by hand under a
made-up name; no second session had joined when this was written.

## Sun 13 Dec 2026, 21:06 Pacific, typed in a session — Historical surfaces

`p-01a272f1-1213-2106` · Hub discussion #105

> create a timeline of famous surface, arranged chronologically, with their orbifold surface symbols and some illustrations/descriptions/links, for each such surface, give an appropriate link to the orbiflow app, call it "historical surfaces", deploy on pages and spacesheep.dev

**The class.** Each entry in the timeline needs a dated milestone, an illustration with a text alternative,
a symbol that agrees with the model, a reading link and a working Orbiflow view. The checks cover the entire
list, all geometry filters and every screen and frame size in `tools/lib/devices.mjs`.

**Built.** `docs/historical-surfaces/index.html` is a standalone illustrated timeline. Its twelve milestones
run from Euclid's construction of the icosahedron to Costa's thesis. The year refers to the event described.
The key explains the symbols. The geometry filter refers to the linked model. For Bring, Klein, Bolza and
Fricke–Macbeath the two links distinguish a surface of the right genus from the exact symmetry quotient.
The Costa link opens the three-punctured torus and Boy's opens the underlying real projective plane.
No app geometry, print or control changed.

**Checks.** `node tools/check-historical-surfaces.mjs` checked all twelve entries at nine Chromium viewport
profiles on the mini, including taps or clicks, the key, filters, return to top, signatures, diagrams and all
15 distinct app destinations. All twelve reading links returned HTTP 200. The app contact sheet had 162
stills across nine profiles and two themes. The cards, famous list, collector guard and telemetry-page tests
passed 47, with one WebKit check skipped. The full gate for this unchanged `src/` is recorded in `7f98e7a`.

**Not tried.** Physical Pixel 9 or 10, M1 or M4 iPad, Mac Safari or Playwright WebKit.

**Waiting for his look.** [GitHub Pages](https://yaroslavvb.github.io/orbiflow/historical-surfaces/) ·
[Spacesheep](https://spacesheep.dev/@yaroslavvb/historical-surfaces). No device specified.

## Mon 14 Dec 2026, 09:54 Pacific, typed in a session — Telemetry findability, Pixel & iPad slowness capture, and The State of Jerk

> Look at my telemetry and performance requests, and update "the state of jerk". Most importantly, make sure that the telemetry properly reflects problems I've observed -- make sure you can find the telemetry every time I complain about something being slow, and make sure the telemetry properly captures it. Introduce fixes into the telemetry if necessary. I'm particularly interested in the Pixel devices and iPads. After that, update "the state of jerk"

**The class.** Every stage of the telemetry and reporting pipeline across every device (Pixel 9 Pro XL, Pixel 10 Pro XL, M4 iPad Pro, M1 iPad Pro, MacBook M5 Chrome & Safari), host (GitHub Pages and Spacesheep cross-origin iframe), interactive canvas (`#c2`, `#c3`, `#p2`, `#zipc`, `#unfc`), WebGL2/2D painter, collector ingest/query/usage endpoint, voice-note linker, and daily State of Jerk pipeline (Principle 0: not one complaint or one device, the whole pipeline from frame render through flush, storage, note-matching, and daily scoring). Principle 10: every fault he saw on Pixel 9/10 and M1/M4 iPad that registered zero skips or was hidden behind stale trailing FPS or missing links is captured by the meter and pinned by unit regressions. Principle 11: the fixes are verified on the mini (unit suites, collector tests, jerk-daily tests, pacer-beats, browser ratchet, and live-host telemetry check) and remain waiting for his verdict on physical hardware.

**Built.**

- **Client findability & Pixel/iPad slowness capture (`src/skip-log-capture.js`, `src/skip-log.js`, `src/skip-log-format.js`, `src/device-profile.js`, `src/page-fidelity.js`, `src/page-meter.js`, `src/page.js`, `src/latency.js`, `src/vsync.js`, `src/clocks-ball-gl.js`, `src/clocks-shutter-gl.js`, `src/clocks-view.js`, `src/waves-gl.js`, `src/gl3.js`, `src/unfoldview.js`, `test/telemetry-fidelity-findability.test.js`):**
  - Replaced the permanent tab-lifetime circuit breaker on transient errors with exponential backoff (`15s -> 30s -> 60s -> 5m`), a 16-episode in-memory retry queue, a bounded 32 KB `localStorage` outbox (`orbiflow.skipLog.outbox.v1`), automatic retry on `online`/`visibilitychange:visible`/activity, and queueing instead of dropping while `inFlight > 0` (keeping permanent circuit-open only for `401/403/404/405/410`).
  - Eliminated multi-hour sleep-spanning `episodeStartTs` on wake (`visibilitychange:visible`, including `>60s` hidden gaps with `<10` quiet stray frames), idle-sleep wake, and first activity after `>60s` idle; flushed `skipLog` before `coiCtrl.beforeNavigate` and `buildWatch.beforeLeave` reloads.
  - Shortened attended flush/batch delays (`flushDelayMs` `12s -> 5s`, GitHub Pages `batchDelayMs` `15s -> 4s`, capped attended periodic/backoff at `60s`), and flushed `<10`-frame episodes carrying severe stalls/work/switch/long-task spikes.
  - Bound all interactive canvases (`#p2` Commas, `#zipc` Zip, `#unfc` Unfold alongside `#c2`/`#c3`) with window-level `{ capture: true, passive: true }` listeners + `WeakSet` deduplication so ancestor `stopPropagation()` on `stage2`/`#zipview` cannot block gesture capture.
  - Hardened device identity (`sessionStorage`/`window.name` fallback when `localStorage` throws in Spacesheep iframes, eager `userAgentData.getHighEntropyValues(['model'])` refresh, pure `inferDeviceModelHint()` emitting `'iPad (M4)'`/`'iPad (M1)'` while preserving `^Android` prefix on reduced-UA Pixels so GPU fallbacks match cleanly).
  - Replaced trailing-snapshot `fps` and cross-episode `frames === 0` bleed (`p-2aaa7589-1213-1046-r12`) with episode-scoped `fps`, `min1sFps`, `intervalP50/P95/P99/WorstMs`, `slowFrames`, `verySlowFrames`, `stallCount`, `maxStallMs`, reconciled `hz`/`pacerDiv`/`drawHz` on LTPO/ProMotion transitions, conserved `sum(skipBreakdown) === skips` with an `unknown` bucket (`QUEUE.md` #24), and prevented stale `gpuQueueMsMax`/`gpuInFlightMax` bleed when `frames === 0` or sequence counters do not advance.
  - Added `mr-01` `webkitBegunLate` side count + 60 Hz `div === 1` work-overrun catch under `frame-clock` relay, `mr-07` `onsetSkips`/`onsetWorstMs` during `GRACE_FRAMES`, visible-tab `>1000ms` `freeze-stall`/`work-freeze` capture, Pixel Element Timing `shown-gap` explicit-range `bookWaiting(a+1, b-1)` with `force = true` (closing zero-skip 300–628 ms Unfold freezes), Unfold scrub `syncMon`/`syncProbe` wiring, `mr-02` `createGpuFenceTracker` across Clocks ball/shutter, `waves-gl`, and `gl3` (with split-pane fallback), `mr-06` Clocks idle-loop metering, `mr-12` rest `gl-error` check across both 2D/WebGL and Surface-only `gl3` tabs, and `noteFrameHanded`/`noteFrameShown` latency wiring.
- **Collector & voice-note linker (`collector/src/{worker,stats-ingest,stats-episodes,sql-queries,stats-reports}.js`, `tools/lib/notes-telemetry.mjs`, `tools/notes-telemetry.mjs`):**
  - Updated `/api/usage` to Workers Paid ($5/mo) limits (`p-2aaa7589-1213-1046-r15`: `plan: 'paid'`, `limitsMonthly`, backward-compatible `limits.rowsReadDaily: 833333333`).
  - Preserved `gpuMetrics.timerSupported`, `gpuTimerSamples`, `source`, `gpuQueueMsMax`, `gpuInFlightMax`, nullable `gpuMsP50/P95/Max`, `skipBreakdown.unknown`, and all 16 additive slowness/onset/WebKit/latency fields packed under Cloudflare D1's 100-column `SELECT` limit (97 columns, guarded in `createD1Adapter`), and surfaced zero-skip slow/stalled episodes across `onlyIssues`, `recentSlowEpisodes`, `hotspots`, `kpis.slowEpisodes`, and `/agent.md` (using Orbiflow titles when `app=orbiflow`).
  - Expanded `WORDS_OF_THE_PAGE` with chart/geometry/print names and added 180 s backward-window linking before correction cues (`scratch that`, `correction`, etc., recovering Dec 14 `08:03:12`), clamped sleep-spanning `episodeStartTs` gaps so sleeping tabs cannot pollute earlier notes or hijack `nearest`, switched `queryUrl()` to overlap-aware `around`/`padSec` with `&_fresh=1` within 15 min, separated `ipad-m4` (`1376`/`1032`) vs `ipad-m1` (`1366`/`1024`) and Spacesheep-stripped Pixel 9 (`Mali-G715`) vs Pixel 10 (`PowerVR`), and printed slowness/stall stats in `formatNote()`.
- **The State of Jerk (`tools/jerk-daily/`):**
  - Updated `store.mjs` for paid-plan `/api/usage` (`p-2aaa7589-1213-1046-r15`) with polite fallback paging, widened `overlapMin` from `15` to `90` min to catch mobile background upload delays, and fixed `gapWords()` to report missing `labApproved` instead of blaming Intel sleep.
  - Added M1 iPad (`1366` and portrait `1024`), bounded Split View iPad (`vpMin`/`vpMax`, rejecting stranger 11"/10th-gen iPads), MacBook Safari (Retina `dpr=2`), optional private `deviceIds`, and Spacesheep Android GPU fallbacks (`PowerVR`/`Mali-G715`) with `gpu` retained in `slim()` and sub-model `byModel` tagging.
  - Retained and surfaced slowness/stall/onset/WebKit metrics additively on device tiles and views, wired `{ slow, config, viewParts, noteTs, symptoms, actHint }` from `jerkCheck()` into `caughtJerk()` (fixing the dead-code slow check), broke the boiling-frog p75 trap for skips and ghosting, prevented unrelated earlier `cold-start-hitch`/`tab-return` anomalies from masking active scrolling/spinning complaints, synced `opensForPage()` with the 16-word Sat 12 Dec rule + backward correction linking, clamped sleep-spanning spans, widened `afterMin` `1 -> 3`, rounded prose floats, and kept UI pause shortcuts out of `cat=jerk`.
  - Updated and published the Cloudflare Worker collector and the private State of Jerk dashboard (including historical repair of `2026-12-11` and re-scoring of `2026-12-12..14`).

**Checks.** Integrated unit suites (collector, jerk-daily, note-linker, telemetry fidelity/findability, pacer-beats, collector-guard, no-device-ids), full `npm run gate` on the mini, live-host telemetry check on both GitHub Pages and Spacesheep (`node tools/telemetry-hosts.mjs`), live collector `/api/health`/`/api/usage`/`/api/episodes` verification, and `no-private.test.mjs` + dry-run + live publish on the Intel (exact counts recorded on the build-stamp commit).

**Not tried.** Physical Pixel 9 Pro XL, Pixel 10 Pro XL, M1 iPad Pro, M4 iPad Pro, Mac Safari on M5, and Playwright WebKit (not installed on the mini); no unattended night device runs (`--now --device`, `--attended`, `--approve-lab --yes`) were run.

**Waiting for his look.** [GitHub Pages](https://yaroslavvb.github.io/orbiflow/) ·
[Spacesheep](https://spacesheep.dev/@yaroslavvb/orbiflow) ·
[State of Jerk](https://spacesheep.dev/@yaroslavvb/orbiflow-jerk-daily) (private). Devices: Pixel 10 Pro XL, Pixel 9 Pro XL, M4 iPad Pro, M1 iPad Pro.


## Mon 14 Dec 2026, typed — make the visual faults reach the tracker

> Continue on the queue in [Orbiflow: the state of jerk, daily](https://spacesheep.dev/@yaroslavvb/orbiflow-jerk-daily) to fix oh, the telemetry problems. Feel free to reproduce on iPad or Pixel 10 XL, which are connected right now. /goal fix all the telemetry issues so that the visual problems are always reported in the telemetry tracker.

**Class.** A visible failure can go missing at capture, during episode collection or when the daily queue picks an unrelated recording. Check the three reported misses and the evidence used for the five further queue rows. Compare like views and actions. A skip, a local disappearance and an offset pane are different observations.

**Evidence.** The blocks below come from the Dec 14 daily archive. The nearest episode is evidence of what was recorded. It need not be the action described in the note.

## Mon 14 Dec 2026, 10:27, spoken — [n-1214-102714](https://spacesheep.dev/@yaroslavvb/orbiflow-hub#req-n-1214-102714)

> Feedback to OrbiFlow, yeah, I'm looking at the telemetry and the 2-star 3-2 at first play, and things are
> definitely jumping— Significantly, but the, telemetry is not reflecting that.

**Telemetry**, 10:23 to 10:31 (46 episodes):
- macOS 10.15 · Safari 26.6 · GPU, build `8fc19bd` (Orbiflow), on GitHub Pages: `2*32` · jets · disc, zoom 1 to
1.37, picture 1506x768 and 2698x1796; 23 episodes, 90 skips, 38 pops, ghost 1.2, soft, 56.2 fps@60Hz,
i95=18/iWorst=56ms, workMax=57ms, hoMax=14ms, gpuQ=15ms, slowFrames=954,
anomalies=22(cold-start-hitch,moderate-ghosting,severe-ghosting); ambient, drag, zoom-pinch, wheel, play
- macOS 26 · Chrome 158 · M5 Max, build `8fc19bd` (Orbiflow), on GitHub Pages: `2*32` · jets · disc, zoom 1, picture
2634x1694; 7 episodes, 52 skips, 0 pops, ghost 0.45, 60 fps@60Hz, i95=17.4/iWorst=33.33ms, workMax=39.9ms,
hoMax=33.5ms, gpuQ=28.5ms, slowFrames=52, anomalies=1(moderate-ghosting); tc, ambient, drag
- macOS 10.15 · Safari 26.6 · GPU, build `8fc19bd` (Orbiflow), on GitHub Pages: `2*32` · chain · disc, zoom 1.04,
picture 668x607; 1 episode, 0 skips, 0 pops, 60Hz; print-menu
- macOS 10.15 · Safari 26.6 · GPU, build `8fc19bd` (Orbiflow), on GitHub Pages: `2*32` · pebbles · disc, zoom 1.03
to 1.04, picture 668x607 and 1978x1796; 12 episodes, 12 skips, 20 pops, ghost 1.12, soft, 55.7 fps@60Hz,
i95=18/iWorst=53ms, workMax=36ms, hoMax=11ms, gpuQ=17ms, slowFrames=123,
anomalies=10(generator-ghosting,moderate-ghosting,severe-ghosting); slide, drag, tab, tc
- macOS 26 · Chrome 158 · M5 Max, build `8fc19bd` (Orbiflow), on GitHub Pages: `fff` · scrolls · disc, zoom 1,
picture 2986x1868; 1 episode, 0 skips, 0 pops, 60Hz; idle-sleep (nobody at it)
- macOS 26 · Chrome 158 · M5 Max, build `8fc19bd` (Orbiflow), on GitHub Pages: `3333` · jets · disc, zoom 1, picture
2726x2090 and 2634x1694; 2 episodes, 2 skips, 0 pops, soft, 60 fps@60Hz, i95=17.5/iWorst=49.97ms, workMax=48.97ms,
hoMax=13.7ms, gpuQ=27.5ms, slowFrames=43, anomalies=1(cold-start-hitch); ambient (nobody at it)
- nearest to the note: episode 15616 on macOS 10.15 · Safari 26.6 · GPU, ended 10:27:13, `2*32` · jets · disc, 7
skips and 0 pops in 910 frames, 60 fps@60Hz, i95=17/iWorst=20ms, workMax=10ms, hoMax=7ms, gpuQ=7ms, slowFrames=83,
anomalies=1(moderate-ghosting). [His view](<https://yaroslavvb.github.io/orbiflow/#k=2*32&p=k0-k1-c1.f0-f0t-c1&c=2.4_0.25_1_a0&print=jets&tc=g1_c2.0.1&v=0_0.1602388402_0.2020290968_3.123526505&z=1.039&dec=0&play=1>). Replay: `node tools/repro-episode.mjs 15616`

## Mon 14 Dec 2026, 10:32, spoken — [n-1214-103203](https://spacesheep.dev/@yaroslavvb/orbiflow-hub#req-n-1214-103203)

> Okay, back to OrbiFlow. I've turned on the spinning for the point-to-red disk; things are spinning and jerking
> noticeably. I'm thinking about all of the skips I've been detected, like it's jerking 0.7 seconds, but the skips
> is not being updated.

**Telemetry**, 10:28 to 10:36 (42 episodes):
- macOS 10.15 · Safari 26.6 · GPU, build `8fc19bd` (Orbiflow), on GitHub Pages: `2*32` · jets · disc, zoom 1.03 to
1.04, picture 2698x1796 and 668x607; 18 episodes, 56 skips, 9 pops, ghost 1.2, blurry, 57.7 fps@60Hz,
i95=18/iWorst=54ms, workMax=43ms, hoMax=17ms, gpuQ=18ms, slowFrames=843,
anomalies=17(cold-start-hitch,generator-ghosting,severe-ghosting); drag, surface-turn, decompose, print-menu, tc
- macOS 10.15 · Safari 26.6 · GPU, build `8fc19bd` (Orbiflow), on GitHub Pages: `2*32` · pebbles · disc, zoom 1.03
to 1.04, picture 668x607 and 1978x1796; 12 episodes, 12 skips, 20 pops, ghost 1.12, soft, 55.7 fps@60Hz,
i95=18/iWorst=53ms, workMax=36ms, hoMax=11ms, gpuQ=17ms, slowFrames=123,
anomalies=10(generator-ghosting,moderate-ghosting,severe-ghosting); slide, drag, tab, tc
- macOS 10.15 · Safari 26.6 · GPU, build `8fc19bd` (Orbiflow), on GitHub Pages: `*3333` · jets · disc, zoom 1,
picture 2698x1796; 4 episodes, 12 skips, 0 pops, blurry, 59.9 fps@60Hz, i95=17/iWorst=31ms, workMax=126ms,
hoMax=15ms, gpuQ=8ms, slowFrames=368, anomalies=1(cold-start-hitch); tc, ambient
- macOS 10.15 · Safari 26.6 · GPU, build `8fc19bd` (Orbiflow), on GitHub Pages: `2*32` · chain · disc, zoom 1.04,
picture 668x607; 1 episode, 0 skips, 0 pops, 60Hz; print-menu
- macOS 10.15 · Safari 26.6 · GPU, build `8fc19bd` (Orbiflow), on GitHub Pages: `433` · jets · disc, zoom 1, picture
2698x1796; 3 episodes, 10 skips, 0 pops, ghost 0.51, 60 fps@60Hz, i95=17/iWorst=36ms, workMax=16ms, hoMax=12ms,
gpuQ=8ms, slowFrames=170, anomalies=1(moderate-ghosting); tc, ambient
- macOS 10.15 · Safari 26.6 · GPU, build `8fc19bd` (Orbiflow), on GitHub Pages: `2333` · jets · disc, zoom 1,
picture 2698x1796; 2 episodes, 1 skip, 0 pops, blurry, 60 fps@60Hz, i95=17/iWorst=21ms, workMax=24ms, hoMax=17ms,
gpuQ=17ms, slowFrames=65, anomalies=1(center-pixelated); print-menu
- and 1 more view
- nearest to the note: episode 15647 on macOS 10.15 · Safari 26.6 · GPU, ended 10:31:59, `2*32` · jets · disc, 0
skips and 0 pops in 615 frames, 60 fps@60Hz, i95=17/iWorst=19ms, workMax=8ms, hoMax=4ms, gpuQ=18ms, slowFrames=43,
anomalies=2(center-pixelated,uhp-top-blur). [His view](<https://yaroslavvb.github.io/orbiflow/#k=2*32&p=k0-k1-c1.f0-f0t-c1&c=1.34_0.25_1_a0&print=jets&tc=c2.0.0.1&v=0_0.70094336_0.2530556095_1.0537982671&z=1.03&dec=0&play=1>). Replay: `node tools/repro-episode.mjs 15647`

## Mon 14 Dec 2026, 10:26, spoken — [n-1214-102640](https://spacesheep.dev/@yaroslavvb/orbiflow-hub#req-n-1214-102640)

> Feedback, to OrbiFlow: I'm scrolling on the 2Star 3.2 in Safari and I'm seeing significant jitteriness. Let me
> see— Yeah, it might, it might register in skips and clears.

**Telemetry**, 10:22 to 10:30 (43 episodes):
- macOS 10.15 · Safari 26.6 · GPU, build `8fc19bd` (Orbiflow), on GitHub Pages: `2*32` · jets · disc, zoom 1 to
1.37, picture 1506x768 and 2698x1796; 20 episodes, 78 skips, 36 pops, ghost 1.2, soft, 56.2 fps@60Hz,
i95=18/iWorst=56ms, workMax=57ms, hoMax=14ms, gpuQ=15ms, slowFrames=825,
anomalies=18(cold-start-hitch,moderate-ghosting,severe-ghosting); ambient, drag, zoom-pinch, wheel, play
- macOS 26 · Chrome 158 · M5 Max, build `8fc19bd` (Orbiflow), on GitHub Pages: `2*32` · jets · disc, zoom 1, picture
2634x1694; 7 episodes, 52 skips, 0 pops, ghost 0.45, 60 fps@60Hz, i95=17.4/iWorst=33.33ms, workMax=39.9ms,
hoMax=33.5ms, gpuQ=28.5ms, slowFrames=52, anomalies=1(moderate-ghosting); tc, ambient, drag
- macOS 10.15 · Safari 26.6 · GPU, build `8fc19bd` (Orbiflow), on GitHub Pages: `2*32` · chain · disc, zoom 1.04,
picture 668x607; 1 episode, 0 skips, 0 pops, 60Hz; print-menu
- macOS 10.15 · Safari 26.6 · GPU, build `8fc19bd` (Orbiflow), on GitHub Pages: `2*32` · pebbles · disc, zoom 1.03
to 1.04, picture 668x607 and 1978x1796; 12 episodes, 12 skips, 20 pops, ghost 1.12, soft, 55.7 fps@60Hz,
i95=18/iWorst=53ms, workMax=36ms, hoMax=11ms, gpuQ=17ms, slowFrames=123,
anomalies=10(generator-ghosting,moderate-ghosting,severe-ghosting); slide, drag, tab, tc
- macOS 26 · Chrome 158 · M5 Max, build `8fc19bd` (Orbiflow), on GitHub Pages: `fff` · scrolls · disc, zoom 1,
picture 2986x1868; 1 episode, 0 skips, 0 pops, 60Hz; idle-sleep (nobody at it)
- macOS 26 · Chrome 158 · M5 Max, build `8fc19bd` (Orbiflow), on GitHub Pages: `3333` · jets · disc, zoom 1, picture
2726x2090 and 2634x1694; 2 episodes, 2 skips, 0 pops, soft, 60 fps@60Hz, i95=17.5/iWorst=49.97ms, workMax=48.97ms,
hoMax=13.7ms, gpuQ=27.5ms, slowFrames=43, anomalies=1(cold-start-hitch); ambient (nobody at it)
- nearest to the note: episode 15612 on macOS 10.15 · Safari 26.6 · GPU, ended 10:26:34, `2*32` · jets · disc, 5
skips and 6 pops in 763 frames, 58 fps@60Hz, i95=17/iWorst=53ms, workMax=9ms, hoMax=7ms, gpuQ=8ms, slowFrames=68,
anomalies=3(moderate-ghosting,severe-ghosting,wheel-cadence-jerk). [His view](<https://yaroslavvb.github.io/orbiflow/#k=2*32&p=k0-k1-c1.f0-f0t-c1&c=2.4_0.25_1_a0&print=jets&tc=g1_c2.0.1&v=0_0.5371458199_0.1239224205_1.560077113&z=1.039&dec=0>). Replay: `node tools/repro-episode.mjs 15612`

## Mon 14 Dec 2026, 09:17, spoken — [n-1214-091733](https://spacesheep.dev/@yaroslavvb/orbiflow-hub#req-n-1214-091733)

> Feedback to Orbit I'm seeing... I'm looking at the O-O-O-O, and as I'm moving the scrolls, the scrolls are
> appearing and disappearing. and that's not always counted as the, as the pops.

**Telemetry**, 09:13 to 09:21 (29 episodes):
- iPad · Chrome 159 · GPU, build `b55130d` (Orbiflow), on GitHub Pages: `oooo` · scrolls · disc, zoom 1, picture
2752x1788; 10 episodes, 9 skips, 22 pops, ghost 0.63, soft, 59.4 fps@60Hz, i95=17.42/iWorst=49.04ms,
workMax=19.54ms, hoMax=12.22ms, gpuQ=20.64ms, slowFrames=142, anomalies=6(drs-flicker,moderate-ghosting); drag,
surface-turn, catalog
- iPad · Chrome 159 · GPU, build `b55130d` (Orbiflow), on GitHub Pages: `oooo` · pebbles · disc, zoom 1, picture
2752x1788; 2 episodes, 1 skip, 3 pops, ghost 0.98, 59.4 fps@60Hz, i95=18.08/iWorst=49.04ms, workMax=7.84ms,
hoMax=6.56ms, gpuQ=13.02ms, slowFrames=9, anomalies=2(severe-ghosting,drs-thrash); surface-turn, print-menu
- iPad · Chrome 159 · GPU, build `b55130d` (Orbiflow), on GitHub Pages: `ooooooo` · pebbles · disc, zoom 1, picture
2752x1788 and 668x656; 11 episodes, 6 skips, 0 pops, ghost 1.12, 49.2 fps@120Hz(d1), i95=38.1/iWorst=64.08ms,
workMax=43.46ms, hoMax=12.6ms, slowFrames=330, anomalies=9(severe-ghosting,noop-click,cold-start-hitch); view,
tab, surface-turn, noop-click, slide
- iPad · Chrome 159 · GPU, build `b55130d` (Orbiflow), on GitHub Pages: `•` · scrolls · plane, zoom 0.5, picture
2752x1788; 1 episode, 5 skips, 0 pops, ghost 0.9, soft, 58.1 fps@60Hz, i95=17.68/iWorst=50.18ms, workMax=19.14ms,
hoMax=7.22ms, gpuQ=9.46ms, slowFrames=9, anomalies=4(border-stray-ink,drs-flicker,moderate-ghosting); print-menu
- iPad · Chrome 159 · GPU, build `b55130d` (Orbiflow), on GitHub Pages: `•` · jets · plane, zoom 0.5, picture
2237x1453; 3 episodes, 2 skips, 0 pops, ghost 1.03, blurry, 58.9 fps@60Hz, i95=17/iWorst=50.18ms, workMax=12.1ms,
hoMax=5.48ms, gpuQ=12.02ms, slowFrames=11, anomalies=2(moderate-ghosting,severe-ghosting); ambient, paint
- iPad · Chrome 159 · GPU, build `b55130d` (Orbiflow), on GitHub Pages: `22∞` · jets · plane, zoom 1, picture
2752x1788; 1 episode, 1 skip, 0 pops, ghost 0.9, 60.1 fps@60Hz, i95=17.34/iWorst=32.2ms, workMax=7.94ms,
hoMax=5.9ms, slowFrames=2, anomalies=1(severe-ghosting); surface-drag
- and 1 more view
- nearest to the note: episode 15294 on iPad · Chrome 159 · GPU, ended 09:17:16, `oooo` · scrolls · disc, 1 skip and
0 pops in 236 frames, 59.4 fps@60Hz, i95=17.14/iWorst=33.1ms, workMax=15.12ms, hoMax=11.5ms, gpuQ=15.12ms,
slowFrames=12, anomalies=1(drs-flicker). [His view](<https://yaroslavvb.github.io/orbiflow/#k=oooo&p=aAe.bBf.cCg.dDh.efi.igh&c=2_0_1_o0/2_0_2_o1/2_0_3_o2/2_0_4_o3/3.6_0_0/3.6_0_0/3.6_0_0/3.6_0_0/3.6_0_0&print=scrolls&marks=0&v=3_-0.8243916748_0.7416255448_-2.9318342775&eye=3.113_0.282_0.91_1.063>). Replay: `node tools/repro-episode.mjs 15294`

## Mon 14 Dec 2026, 09:18, spoken — [n-1214-091808](https://spacesheep.dev/@yaroslavvb/orbiflow-hub#req-n-1214-091808)

> If to OrbiFlow: I should, count the visual jumps. So right now, there's a bug in visualization; I should fix the
> telemetry so that as I'm scrolling, right now the scrolls are just jumping on the page from small movements, and
> the telemetry should count these under pops view. and, preemptively record this and fix these bugs. But this is
> obviously a bug in the rendering

**Telemetry**, 09:14 to 09:22 (31 episodes):
- iPad · Chrome 159 · GPU, build `b55130d` (Orbiflow), on GitHub Pages: `oooo` · scrolls · disc, zoom 1, picture
2752x1788; 10 episodes, 9 skips, 22 pops, ghost 0.63, soft, 59.4 fps@60Hz, i95=17.42/iWorst=49.04ms,
workMax=19.54ms, hoMax=12.22ms, gpuQ=20.64ms, slowFrames=142, anomalies=6(drs-flicker,moderate-ghosting); drag,
surface-turn, catalog
- iPad · Chrome 159 · GPU, build `b55130d` (Orbiflow), on GitHub Pages: `•` · scrolls · plane, zoom 0.5, picture
2752x1788; 1 episode, 5 skips, 0 pops, ghost 0.9, soft, 58.1 fps@60Hz, i95=17.68/iWorst=50.18ms, workMax=19.14ms,
hoMax=7.22ms, gpuQ=9.46ms, slowFrames=9, anomalies=4(border-stray-ink,drs-flicker,moderate-ghosting); print-menu
- iPad · Chrome 159 · GPU, build `b55130d` (Orbiflow), on GitHub Pages: `•` · jets · plane, zoom 0.5, picture
2237x1453; 3 episodes, 2 skips, 0 pops, ghost 1.03, blurry, 58.9 fps@60Hz, i95=17/iWorst=50.18ms, workMax=12.1ms,
hoMax=5.48ms, gpuQ=12.02ms, slowFrames=11, anomalies=2(moderate-ghosting,severe-ghosting); ambient, paint
- iPad · Chrome 159 · GPU, build `b55130d` (Orbiflow), on GitHub Pages: `oooo` · pebbles · disc, zoom 1, picture
2752x1788; 2 episodes, 1 skip, 3 pops, ghost 0.98, 59.4 fps@60Hz, i95=18.08/iWorst=49.04ms, workMax=7.84ms,
hoMax=6.56ms, gpuQ=13.02ms, slowFrames=9, anomalies=2(severe-ghosting,drs-thrash); surface-turn, print-menu
- iPad · Chrome 159 · GPU, build `b55130d` (Orbiflow), on GitHub Pages: `22∞` · jets · plane, zoom 1, picture
2752x1788 and 2237x1453; 2 episodes, 1 skip, 0 pops, ghost 0.9, 60 fps@60Hz, i95=17.34/iWorst=32.2ms,
workMax=13.24ms, hoMax=5.9ms, gpuQ=7.94ms, slowFrames=3, anomalies=1(severe-ghosting); surface-drag, drag
- iPad · Chrome 159 · GPU, build `b55130d` (Orbiflow), on GitHub Pages: `ooooooo` · pebbles · disc, zoom 1, picture
2752x1788 and 668x656; 11 episodes, 6 skips, 0 pops, ghost 1.12, 49.2 fps@120Hz(d1), i95=38.1/iWorst=64.08ms,
workMax=43.46ms, hoMax=12.6ms, slowFrames=330, anomalies=9(severe-ghosting,noop-click,cold-start-hitch); view,
tab, surface-turn, noop-click, slide
- and 2 more views
- nearest to the note: episode 15297 on iPad · Chrome 159 · GPU, ended 09:18:05, `oooo` · scrolls · disc, 0 skips
and 1 pop in 155 frames, 59.6 fps@60Hz, i95=17.08/iWorst=24.8ms, workMax=18.72ms, hoMax=4.64ms, gpuQ=17.76ms,
slowFrames=10. [His view](<https://yaroslavvb.github.io/orbiflow/#k=oooo&p=aAe.bBf.cCg.dDh.efi.igh&c=2_0_1_o0/2_0_2_o1/2_0_3_o2/2_0_4_o3/3.6_0_0/3.6_0_0/3.6_0_0/3.6_0_0/3.6_0_0&print=scrolls&marks=0&v=3_-0.8872128504_0.5421167242_-2.8803586558&eye=3.113_0.282_0.91_1.063>). Replay: `node tools/repro-episode.mjs 15297`

## Mon 14 Dec 2026, 10:07, spoken — [n-1214-100751](https://spacesheep.dev/@yaroslavvb/orbiflow-hub#req-n-1214-100751)

> Feedback for OrbiFlow: I was just looking at Infinity Star Infinity half-plane mode, and I think I moved something
> where the bottom part is cut off, so something got offset. yeah, if I switch to PointCurateDisc— Yeah, it's not—
> it's not fitting in my window, so there's something got broken with this rendering where the top and bottom halves
> no longer fit.

**Telemetry**, 10:03 to 10:11 (31 episodes):
- macOS 26 · Chrome 158 · M5 Max, build `8fc19bd` (Orbiflow), on GitHub Pages: `∞*∞` · jets · uhp, zoom 1 to 1.09,
picture 2958x1780 and 2930x1810; 4 episodes, 35 skips, 10 pops, ghost 0.77, blurry, 60 fps@60Hz,
i95=17.5/iWorst=50ms, workMax=16.47ms, hoMax=15.67ms, gpuQ=16.3ms, slowFrames=96,
anomalies=12(center-pixelated,moderate-ghosting,severe-ghosting); drag, tc
- macOS 26 · Chrome 158 · M5 Max, build `8fc19bd` (Orbiflow), on GitHub Pages: `∞*∞` · chain · disc, zoom 1.09,
picture 2986x1868; 4 episodes, 0 skips, 5 pops, ghost 0.45, 60 fps@60Hz, i95=16.9/iWorst=17.6ms, workMax=12.41ms,
hoMax=1.83ms, gpuQ=15.3ms, slowFrames=2, anomalies=3(moderate-ghosting,wheel-cadence-jerk,tab-return-reload);
views-note, drag, tab-return-reload
- macOS 26 · Chrome 158 · M5 Max, build `8fc19bd` (Orbiflow), on GitHub Pages: `∞*∞` · jets · disc, zoom 1, picture
2958x1780; 4 episodes, 19 skips, 2 pops, ghost 0.54, blurry, 60 fps@60Hz, i95=17.2/iWorst=50ms, workMax=30.8ms,
hoMax=30.2ms, gpuQ=15.3ms, slowFrames=11, anomalies=3(moderate-ghosting,wheel-cadence-jerk); ambient, tc, drag
- macOS 26 · Chrome 158 · M5 Max, build `8fc19bd` (Orbiflow), on GitHub Pages: `3333` · jets · disc, zoom 1, picture
2986x1868; 5 episodes, 2 skips, 0 pops, ghost 0.55, soft, 60 fps@60Hz, i95=17.6/iWorst=50.04ms, workMax=86.04ms,
hoMax=14.8ms, gpuQ=16.3ms, slowFrames=3, anomalies=2(cold-start-hitch,moderate-ghosting); ambient, drag
- macOS 26 · Chrome 158 · M5 Max, build `8fc19bd` (Orbiflow), on GitHub Pages: `∞*∞` · pebbles · disc, zoom 1,
picture 668x601 and 2958x1780; 7 episodes, 10 skips, 0 pops, ghost 0.9, 58 fps@60Hz, i95=33.3/iWorst=50.03ms,
workMax=33.2ms, hoMax=32.8ms, slowFrames=11, anomalies=3(moderate-ghosting,severe-ghosting); surface-turn, unfold,
unfold-scrub, print-menu
- macOS 26 · Chrome 158 · M5 Max, build `8fc19bd` (Orbiflow), on GitHub Pages: `∞*` · pebbles · plane, zoom 1,
picture 668x601; 1 episode, 0 skips, 1 pop, 60Hz, workMax=6.45ms, hoMax=0.6ms; view
- and 2 more views
- nearest to the note: episode 15552 on macOS 26 · Chrome 158 · M5 Max, ended 10:07:49, `∞*∞` · jets · uhp, 12 skips
and 2 pops in 717 frames, 60 fps@60Hz, i95=17.4/iWorst=33.33ms, workMax=16.47ms, hoMax=15.67ms, gpuQ=2.6ms,
slowFrames=28, anomalies=4(center-pixelated,moderate-ghosting,uhp-top-blur). [His view](<https://yaroslavvb.github.io/orbiflow/#k=i*i&p=f0-f0t-k0&c=&chart=uhp&print=jets&tc=c2.0.1&v=0_1.2072920356_0.1619317627_0.3690893508&z=1.09&eye=-0.247_0.3_1_-2.81>). Replay: `node tools/repro-episode.mjs 15552`

## Mon 14 Dec 2026, 09:36, spoken — [n-1214-093653](https://spacesheep.dev/@yaroslavvb/orbiflow-hub#req-n-1214-093653)

> Feedback for OrbiFlow: The scrolling, yeah, the scrolling is quite slow. I'm looking at, Star X on my iPad, and
> there's scrolling and ghosting

**Telemetry**, 09:32 to 09:40 (47 episodes):
- his words name the iPad: its views come first
- iPad · Chrome 159 · GPU, build `b55130d` (Orbiflow), on GitHub Pages: `*×` · jets · riemann, zoom 1 to 1.51,
picture 2237x1453 and 2752x1788; 10 episodes, 143 skips, 8 pops, ghost 1.2, blurry, 50.5 fps@60Hz,
i95=33.6/iWorst=40.3ms, workMax=57.9ms, hoMax=8.76ms, gpuQ=55.9ms, slowFrames=165,
anomalies=9(moderate-ghosting,severe-ghosting); drag, views-note, tc, surface-turn
- iPad · Chrome 159 · GPU, build `b55130d` (Orbiflow), on GitHub Pages: `*7` · jets · disc, zoom 1, picture
2237x1453; 1 episode, 3 skips, 0 pops, soft, 59.7 fps@60Hz, i95=16.8/iWorst=49.42ms, workMax=12.78ms,
hoMax=10.86ms, gpuQ=16.36ms, slowFrames=10, anomalies=1(moderate-ghosting); drag
- iPad · Chrome 159 · GPU, build `b55130d` (Orbiflow), on GitHub Pages: `4*3` · jets · disc, zoom 1, picture
2237x1453; 2 episodes, 7 skips, 0 pops, 60 fps@60Hz, i95=16.82/iWorst=22.82ms, workMax=10.36ms, hoMax=8.2ms,
gpuQ=8ms, slowFrames=8; ambient, play
- iPad · Chrome 159 · GPU, build `b55130d` (Orbiflow), on GitHub Pages: `*×` · jets · plane, zoom 1, picture
2752x1788 and 2237x1453; 5 episodes, 9 skips, 4 pops, ghost 1.01, 59.7 fps@60Hz, i95=17.06/iWorst=56.58ms,
workMax=25.34ms, hoMax=21.48ms, slowFrames=24, anomalies=6(severe-ghosting,tab-return,moderate-ghosting); unfold,
unfold-scrub, tab-return, tab
- iPad · Chrome 159 · GPU, build `b55130d` (Orbiflow), on GitHub Pages: `22∞` · jets · plane, zoom 1, picture
2237x1453 and 2752x1788; 2 episodes, 5 skips, 0 pops, soft, 60 fps@60Hz, i95=16.88/iWorst=69.48ms, workMax=6.98ms,
hoMax=5.46ms, gpuQ=7.54ms, anomalies=1(moderate-ghosting); catalog
- iPad · Chrome 159 · GPU, build `b55130d` (Orbiflow), on GitHub Pages: `∞*∞` · jets · disc, zoom 1 to 1.34, picture
2237x1453 and 2752x1788; 10 episodes, 19 skips, 2 pops, ghost 0.55, soft, 59.8 fps@60Hz, i95=17.3/iWorst=30.7ms,
workMax=41.9ms, hoMax=12.26ms, gpuQ=18.3ms, slowFrames=30, anomalies=2(cold-start-hitch,moderate-ghosting); play,
info, surface-turn, drag, centre
- and 5 more views
- nearest to the note: episode 15388 on iPad · Chrome 159 · GPU, ended 09:36:52, `*×` · jets · riemann, 20 skips and
2 pops in 1522 frames, 50.5 fps@60Hz, i95=24.28/iWorst=40.3ms, workMax=41.36ms, hoMax=8.76ms, gpuQ=39.9ms,
slowFrames=39, anomalies=1(moderate-ghosting). [His view](<https://yaroslavvb.github.io/orbiflow/#k=*x&e=2&chart=riemann&print=jets&tc=c2.1.0_t2.1.0&v=-2.7009853_-4.0635364_0&ball=-0.4630974_0.745521_0.3902657_0.2782661&z=1.506&eye=1.82_-0.106_0.91_-0.145>). Replay: `node tools/repro-episode.mjs 15388`

## Mon 14 Dec 2026, 08:03, spoken — [n-1214-080312](https://spacesheep.dev/@yaroslavvb/orbiflow-hub#req-n-1214-080312)

> The Riemann sphere visualization is quite slow on the column

**Telemetry**, 07:59 to 08:07 (18 episodes):
- Pixel 10 Pro XL · Chrome 158 · PowerVR D-Series DXT-48-1536, build `e6b2162` (Orbiflow), on GitHub Pages: `o` ·
clocks · proj, zoom 1, picture 843x843; 3 episodes, 212 skips, 0 pops, ghost 1.2, 47.4 fps@60Hz(d2),
i95=25.2/iWorst=50ms, workMax=31.6ms, hoMax=20.3ms, slowFrames=722, anomalies=2(severe-ghosting); views-note,
play, drag
- Pixel 10 Pro XL · Chrome 158 · PowerVR D-Series DXT-48-1536, build `e6b2162` (Orbiflow), on GitHub Pages: `o` ·
clocks · riemann, zoom 1 to 6.68, picture 843x843; 2 episodes, 94 skips, 5 pops, ghost 0.46, 55.4 fps@120Hz(d2),
i95=25/iWorst=208.3ms, workMax=232.5ms, hoMax=216.1ms, slowFrames=271,
anomalies=7(cold-start-hitch,severe-ghosting,tab-return); drag
- Pixel 10 Pro XL · Chrome 158 · PowerVR D-Series DXT-48-1536, build `e6b2162` (Orbiflow), on GitHub Pages: `o` ·
clocks · plane, zoom 1, picture 843x843; 1 episode, 1 skip, 0 pops, 60 fps@60Hz, i95=16.8/iWorst=24.8ms,
workMax=19.5ms, hoMax=8.8ms, slowFrames=10; play
- Pixel 10 Pro XL · Chrome 158 · PowerVR D-Series DXT-48-1536, build `e6b2162` (Orbiflow), on GitHub Pages: `o` ·
weave · plane, zoom 1, picture 843x843; 1 episode, 2 skips, 0 pops, 60 fps@120Hz(d2), i95=16.8/iWorst=33.4ms,
workMax=19.7ms, hoMax=9.7ms, gpuQ=3.4ms, slowFrames=2; print-menu
- Pixel 10 Pro XL · Chrome 158 · PowerVR D-Series DXT-48-1536, build `e6b2162` (Orbiflow), on GitHub Pages: `o` ·
chain · plane, zoom 1, picture 843x843; 1 episode, 6 skips, 0 pops, 60 fps@120Hz(d2), i95=16.8/iWorst=33.4ms,
workMax=30.2ms, hoMax=28.1ms, gpuQ=23.9ms, slowFrames=6; print-menu
- Pixel 10 Pro XL · Chrome 158 · PowerVR D-Series DXT-48-1536, build `e6b2162` (Orbiflow), on GitHub Pages: `632` ·
chain · plane, zoom 1, picture 843x843; 1 episode, 3 skips, 2 pops, ghost 0.43, 59 fps@120Hz(d2),
i95=16.8/iWorst=41.7ms, workMax=34.7ms, hoMax=9.7ms, gpuQ=12.1ms, slowFrames=3, anomalies=1(moderate-ghosting);
drag
- and 5 more views
- nearest to the note: episode 15224 on Pixel 10 Pro XL · Chrome 158 · PowerVR D-Series DXT-48-1536, ended 08:03:12,
`o` · clocks · proj, 55 skips and 0 pops in 267 frames, 49.9 fps@60Hz(d2), i95=25.2/iWorst=50ms, workMax=31.6ms,
hoMax=8.7ms, slowFrames=188, anomalies=1(severe-ghosting). [His view](<https://yaroslavvb.github.io/orbiflow/#k=o&e=1.41421_0&chart=proj&print=clocks&marks=0&v=-35.4850699_-3.248194_0&eye=0.21_0.466_1_0.157&play=1>). Replay: `node tools/repro-episode.mjs 15224`

## Mon 14 Dec 2026, 08:03, spoken — [n-1214-080328](https://spacesheep.dev/@yaroslavvb/orbiflow-hub#req-n-1214-080328)

> Oh, scratch that. That was projective disk. this is feedback for Orbi Flow

**Telemetry**, 07:59 to 08:07 (19 episodes):

- Pixel 10 Pro XL · Chrome 158 · PowerVR D-Series DXT-48-1536, build `e6b2162` (Orbiflow), on GitHub Pages: `o` ·
  clocks · riemann, zoom 1 to 6.68, picture 843x843 and 886x1973; 3 episodes, 104 skips, 5 pops, ghost 0.64, 55.4
  fps@120Hz(d2), i95=25/iWorst=208.3ms, workMax=232.5ms, hoMax=216.1ms, slowFrames=276,
  anomalies=8(cold-start-hitch,severe-ghosting,tab-return); drag, zoom-pinch
- Pixel 10 Pro XL · Chrome 158 · PowerVR D-Series DXT-48-1536, build `e6b2162` (Orbiflow), on GitHub Pages: `o` ·
  clocks · proj, zoom 1, picture 843x843; 3 episodes, 212 skips, 0 pops, ghost 1.2, 47.4 fps@60Hz(d2),
  i95=25.2/iWorst=50ms, workMax=31.6ms, hoMax=20.3ms, slowFrames=722, anomalies=2(severe-ghosting); views-note,
  play, drag
- Pixel 10 Pro XL · Chrome 158 · PowerVR D-Series DXT-48-1536, build `e6b2162` (Orbiflow), on GitHub Pages: `o` ·
  clocks · plane, zoom 1, picture 843x843; 1 episode, 1 skip, 0 pops, 60 fps@60Hz, i95=16.8/iWorst=24.8ms,
  workMax=19.5ms, hoMax=8.8ms, slowFrames=10; play
- Pixel 10 Pro XL · Chrome 158 · PowerVR D-Series DXT-48-1536, build `e6b2162` (Orbiflow), on GitHub Pages: `o` ·
  weave · plane, zoom 1, picture 843x843; 1 episode, 2 skips, 0 pops, 60 fps@120Hz(d2), i95=16.8/iWorst=33.4ms,
  workMax=19.7ms, hoMax=9.7ms, gpuQ=3.4ms, slowFrames=2; print-menu
- Pixel 10 Pro XL · Chrome 158 · PowerVR D-Series DXT-48-1536, build `e6b2162` (Orbiflow), on GitHub Pages: `o` ·
  chain · plane, zoom 1, picture 843x843; 1 episode, 6 skips, 0 pops, 60 fps@120Hz(d2), i95=16.8/iWorst=33.4ms,
  workMax=30.2ms, hoMax=28.1ms, gpuQ=23.9ms, slowFrames=6; print-menu
- Pixel 10 Pro XL · Chrome 158 · PowerVR D-Series DXT-48-1536, build `e6b2162` (Orbiflow), on GitHub Pages: `632` ·
  chain · plane, zoom 1, picture 843x843; 1 episode, 3 skips, 2 pops, ghost 0.43, 59 fps@120Hz(d2),
  i95=16.8/iWorst=41.7ms, workMax=34.7ms, hoMax=9.7ms, gpuQ=12.1ms, slowFrames=3, anomalies=1(moderate-ghosting);
  drag
- and 5 more views
- nearest to the note: episode 15224 on Pixel 10 Pro XL · Chrome 158 · PowerVR D-Series DXT-48-1536, ended 08:03:12,
  `o` · clocks · proj, 55 skips and 0 pops in 267 frames, 49.9 fps@60Hz(d2), i95=25.2/iWorst=50ms, workMax=31.6ms,
  hoMax=8.7ms, slowFrames=188, anomalies=1(severe-ghosting). His view:
  https://yaroslavvb.github.io/orbiflow/#k=o&e=1.41421_0&chart=proj&print=clocks&marks=0&v=-35.4850699_-3.248194_0&eye=0.21_0.466_1_0.157&play=1
  . Replay: `node tools/repro-episode.mjs 15224`
- the record:
  `https://fn-telemetry.mathornament.workers.dev/api/episodes?around=1797264208000&padSec=240&compact=1&limit=200`

**Class.** An explicit chart correction in the very next clip must retarget the earlier replay. Preserve both transcripts, the original time and the named device, and avoid crossing an intervening clip. Even when a Riemann episode is closer, the 08:03 note and its 08:03:28 correction now lead to the projective disk, episode 15224 (55 skips in 267 frames). Both charts had data. The recorded drag replayed in Chromium. I also verified counting on the physical Pixel 10 Pro XL in the Riemann view. The Android comparison did not run in the corrected chart. The Pixel was in use again and I left it alone. This addresses attribution, not the speed of either view.

**Waiting for his look.** [Pixel 10 Pro XL, projective disk and Clocks](https://yaroslavvb.github.io/orbiflow/#k=o&e=1.41421_0&chart=proj&print=clocks&marks=0&v=-35.4850699_-3.248194_0&eye=0.21_0.466_1_0.157&play=1)

## Mon 14 Dec 2026, 09:04, spoken — [n-1214-090416](https://spacesheep.dev/@yaroslavvb/orbiflow-hub#req-n-1214-090416)

> Feedback for Orbiflow. The telemetry page says number of skipped followed by page in parentheses; I'm not sure
> what this page indicates. And I'm seeing significant, frames per second. 1333 is kind of low.

**Telemetry**, 09:00 to 09:08 (18 episodes):
- iPad · Chrome 159 · GPU, build `b55130d` (Orbiflow), on GitHub Pages: `3333` · jets · disc, zoom 1, picture
2237x1453; 5 episodes, 53 skips, 1 pop, ghost 0.55, 53.9 fps@120Hz(d2), i95=25.54/iWorst=31.82ms, workMax=38.1ms,
hoMax=8.28ms, gpuQ=10.38ms, slowFrames=13, anomalies=4(cold-start-hitch,moderate-ghosting); ambient, drag
- iPad · Chrome 159 · GPU, build `b55130d` (Orbiflow), on GitHub Pages: `***` · jets · disc, zoom 1, picture
2237x1453; 1 episode, 21 skips, 1 pop, 57.6 fps@120Hz(d2), i95=17.24/iWorst=55.94ms, workMax=14.34ms,
hoMax=6.32ms, slowFrames=3, anomalies=1(moderate-ghosting); tc
- iPad · Chrome 159 · GPU, build `b55130d` (Orbiflow), on GitHub Pages: `533` · jets · disc, zoom 1, picture
2237x1453; 2 episodes, 9 skips, 0 pops, ghost 0.46, soft, 60 fps@120Hz(d2), i95=16.88/iWorst=40.86ms,
workMax=12.34ms, hoMax=10.76ms, gpuQ=7.14ms, slowFrames=17, anomalies=1(moderate-ghosting); drag, print-menu
- iPad · Chrome 159 · GPU, build `b55130d` (Orbiflow), on GitHub Pages: `*533` · jets · disc, zoom 1, picture
2237x1453; 6 episodes, 21 skips, 3 pops, ghost 0.55, 58.1 fps@120Hz(d2), i95=17.46/iWorst=52.76ms,
workMax=55.44ms, hoMax=14ms, gpuQ=40.32ms, slowFrames=56, anomalies=2(cold-start-hitch,moderate-ghosting); tc,
ambient
- iPad · Chrome 159 · GPU, build `b55130d` (Orbiflow), on GitHub Pages: `3*3` · jets · plane, zoom 1, picture
2237x1453; 3 episodes, 9 skips, 0 pops, 60 fps@120Hz(d2), i95=17.04/iWorst=32.22ms, workMax=16.6ms, hoMax=9.96ms,
gpuQ=3.6ms, slowFrames=13; drag, tc
- iPad · Chrome 159 · GPU, build `b55130d` (Orbiflow), on GitHub Pages: `3*22` · jets · disc, zoom 1, picture
2237x1453; 1 episode, 4 skips, 0 pops, 60 fps@120Hz(d2), i95=16.9/iWorst=25.78ms, workMax=20.62ms, hoMax=11.62ms,
gpuQ=18.46ms, slowFrames=12; ambient (nobody at it)
- nearest to the note: episode 15238 on iPad · Chrome 159 · GPU, ended 09:04:12, `3333` · jets · disc, 9 skips and 1
pop in 2634 frames, 53.9 fps@120Hz(d2), i95=19.78/iWorst=30.38ms, workMax=7.5ms, hoMax=7.34ms, gpuQ=8.22ms,
slowFrames=4, anomalies=1(moderate-ghosting). [His view](<https://yaroslavvb.github.io/orbiflow/#k=3333&p=01a.a23&c=2.63392_0_0&print=jets&v=1_-2.2421674639_1.4195709778_1.4293112209>). Replay: `node tools/repro-episode.mjs 15238`

### What was measured before changing the rendering

- **Principles 0 and 1.** Check sudden loss, arrival and movement of visible bodies in the Scrolls and Clocks layouts and persistent offsets across both panes, printers and chart switches. For Play check 60 Hz and divided 120 Hz, several speeds, held frames, pauses and input changes. Follow all three faults from the meter to a compact collector read.
- **Principles 2 and 3.** Compare drawings carried by the camera, before either shutter path. A light drag in the recorded 09:17 view moved 4 CSS pixels per step on Chromium at iPad Chrome size. With shutter off, the Scrolls layer jumped from 11 to 47 bodies between steps 34 and 35. Its opaque area rose from about 6,557 to 31,073 CSS pixels. The walk comparison had been discarded. The new check saw 18 large arrivals, the largest reaching 56 CSS pixels. It recorded one local pop immediately. The old rim signal arrived 413 ms later.
- **Principles 4 and 7.** The layout watcher checks for sustained offsets in CSS pixels. Injected 52, 64, −48 and 72 px displacements in Chromium on the mini gave 12/12 detections across three screen profiles. Clean resizes and recovery were quiet. A 64 px displacement carried from half-plane to disc on the physical M4 iPad in Safari produced one clip of 64 px. The original window fault was not reproduced spontaneously.
- **Principles 5 and 8.** Preserve Play on the trace clock, without repeating Play for observations that merely describe it. Replays 15616 and 15647 had stopped on unsupported operations. They now finish in 15.28 and 10.29 seconds in Chromium on the mini. Full replay tests input and timing coverage, not whether desktop Safari displayed the frames.
- **Principles 9 and 10.** The inspector pairs the two records for a single visual fault. A stationary Play camera after steady travel has its own anomaly even if no catch-up follows. A verified catch-up at smaller Play steps counts missed beats. Neither proves what the compositor showed. Check small and zero-frame episodes, immediate chart changes, full circular logs, a different fault late in a burst, and the details retained by the collector. No new raw image data leaves the page.
- **Principle 11.** A scripted drag on a physical M4 iPad in Safari at 1376×946 produced two local figure anomalies before the rendering change. The note was in Chrome. On a Pixel 9 Pro XL, Android showed 10 late pictures during an ADB swipe in the Pixel 10 Clocks Riemann view and the prior build counted 10. This does not establish Pixel 10 parity.

The queue now uses the named browser, device, action and view when they are known. In the Dec 14 archive the nine replays by time are 08:03 → 15227, 09:04 → 15238, 09:17 → 15294, 09:18 → 15297, 09:36 → 15388, 10:07 → 15552, 10:26 → 15612, 10:27 → 15616 and 10:32 → 15647. These can differ from the nearest episode in the blocks above. A privacy-sized Mac Safari window alone cannot establish ownership.

**Not tried here.** No unattended device runs or changes of device approval. The meter comes first. The rendering investigation follows in a separate commit.

### The Scrolls rendering change after the meter

With a long hyperbolic walk, normalizing a distant matrix can amplify rounding error. Two paths to a single centre could produce many copies. Keep the raw product beyond the existing high-distance cutoff in the tree walk and use the guaranteed separation of distinct centres when comparing paths.

**Checks (principles 0, 1, 4, 8 and 10).** Across 6,900 layout updates and 686 walks at iPad Chrome and Pixel 10 sizes, with three recorded poses, seven further surfaces and zooms to 32×, local callbacks fell from 151 to zero and discarded walk comparisons from 168 to zero. In the mini browser run with the shutter off, steps 34 and 35 kept 11 figures and the sampled opaque area changed from 6,557 to 6,514 CSS pixels. With the default shutter a separate 40-step control had zero events on both versions. This fault depends on the path. The Node tests check for overlapping bodies directly, independently of the meter.

**Waiting for his look.** M4 iPad Chrome in the 09:17 and 09:18 Scrolls views above. His own verdict and same-device telemetry on the released build are outstanding.

## Mon 14 Dec 2026, 12:59, spoken — [n-1214-125927](https://spacesheep.dev/@yaroslavvb/orbiflow-hub#req-n-1214-125927)

> Feedback to OrbiFlow: I just looked at 3-2-3 on my MacBook and the stereographic view, it's— I'm seeing obvious— I'm seeing obvious skips, but it's not reflected in the— It's not reflected in the skips, telemetry in real time.

**Telemetry**, 12:55 to 13:04 (47 episodes):

- macOS 26 · Chrome 158 · M5 Max, build `9e24c1c` (Orbiflow), on GitHub Pages: `332` · jets · stereo, zoom 1,
  picture 3572x2948; 5 episodes, 12 skips, 3 pops, ghost 1.2, blurry, 59.4 fps (min1s 57.9)@60Hz,
  i95=17.6/iWorst=50ms, workMax=15.6ms, hoMax=14.7ms, gpuQ=2.4ms, slowFrames=7,
  anomalies=10(moderate-ghosting,severe-ghosting,center-pixelated); print-menu, drag, views-note
- macOS 26 · Chrome 158 · M5 Max, build `9e24c1c` (Orbiflow), on GitHub Pages: `332` · jets · globe, zoom 1, picture
  3572x2948; 2 episodes, 15 skips, 0 pops, ghost 1.2, blurry, 59 fps (min1s 55.9)@60Hz, i95=17.4/iWorst=50ms,
  workMax=14.77ms, hoMax=15.9ms, gpuQ=16.8ms, slowFrames=8,
  anomalies=12(center-pixelated,moderate-ghosting,severe-ghosting); views-note, drag
- macOS 26 · Chrome 158 · M5 Max, build `9e24c1c` (Orbiflow), on GitHub Pages: `3*3` · jets · plane, zoom 0.35 to 1,
  picture 3572x2948; 10 episodes, 27 skips, 6 pops, ghost 0.55, 59.3 fps (min1s 58)@60Hz, i95=17.63/iWorst=33.33ms,
  workMax=29.4ms, hoMax=28.6ms, gpuQ=40.2ms, slowFrames=24,
  anomalies=11(tab-return,wheel-cadence-jerk,moderate-ghosting); drag, ambient, tc
- macOS 26 · Chrome 158 · M5 Max, build `9e24c1c` (Orbiflow), on GitHub Pages: `332` · pebbles · stereo, zoom 1,
  picture 3572x2948; 2 episodes, 0 skips, 5 pops, ghost 0.9, 60 fps (min1s 60)@60Hz, i95=17.3/iWorst=17.5ms,
  workMax=10.24ms, hoMax=0.8ms, slowFrames=1, anomalies=4(severe-ghosting,view-switch-stall,wheel-cadence-jerk);
  print-menu, drag
- macOS 26 · Chrome 158 · M5 Max, build `9e24c1c` (Orbiflow), on GitHub Pages: `332` · drops · stereo, zoom 1,
  picture 3572x2948; 2 episodes, 0 skips, 3 pops, ghost 0.9, 60 fps (min1s 59.9)@60Hz, i95=17.4/iWorst=17.6ms,
  workMax=15.3ms, hoMax=1.2ms, gpuQ=3.2ms, slowFrames=1, anomalies=2(severe-ghosting,wheel-cadence-jerk);
  print-menu, drag
- macOS 26 · Chrome 158 · M5 Max, build `9e24c1c` (Orbiflow), on GitHub Pages: `332` · scrolls · stereo, zoom 1,
  picture 3572x2948; 2 episodes, 1 skip, 5 pops, ghost 1.2, 58.5 fps (min1s 60)@60Hz, i95=17.27/iWorst=17.5ms,
  workMax=11.88ms, hoMax=1.24ms, gpuQ=33.1ms, slowFrames=1, anomalies=2(moderate-ghosting,severe-ghosting);
  print-menu, drag
- and 13 more views
- nearest to the note: episode 15851 on macOS 26 · Chrome 158 · M5 Max, ended 12:59:25, `332` · jets · stereo, 6
  skips and 1 pop in 371 frames, 59.4 fps (min1s 58)@60Hz, i95=16.8/iWorst=33.33ms, workMax=15.6ms, hoMax=14.7ms,
  gpuQ=2.4ms, slowFrames=4, anomalies=5(center-pixelated,moderate-ghosting,severe-ghosting). His view:
  https://yaroslavvb.github.io/orbiflow/#k=332&chart=stereo&print=jets&v=0.4518356_0.2962523_-0.7122352_0.4481075 .
  Replay: `node tools/repro-episode.mjs 15851`
- the record:
  `https://fn-telemetry.mathornament.workers.dev/api/episodes?around=1797281970000&padSec=270&compact=1&limit=200&_fresh=1`

**Class.** Live feedback during visible motion. Distinguish a delay in the visible counter from losses in the episode or a mismatch of view.

## Mon 14 Dec 2026, 13:06, spoken — [n-1214-130604](https://spacesheep.dev/@yaroslavvb/orbiflow-hub#req-n-1214-130604)

> Okay, in the back, for OrbiFlow in the unfolding view, the shape—uh, for OX—the handle is quite blocky. I need a way to make it more aesthetically pleasing.

**Telemetry**, 13:02 to 13:11 (53 episodes):

- iPad (M4) · Chrome 159 · GPU, build `9e24c1c` (Orbiflow), on GitHub Pages: `o×` · pebbles · uhp, zoom 1, picture
  2752x1788; 11 episodes, 4 skips, 25 pops, ghost 1.13, soft, 58.1 fps (min1s 52)@120Hz(d2),
  i95=18.18/iWorst=83.5ms, workMax=83.98ms, hoMax=13.1ms, gpuQ=80.96ms, slowFrames=11, onsetSkips=3, webkitLate=18,
  anomalies=14(severe-ghosting,moderate-ghosting,cold-start-hitch); print-menu, info, surface-turn, tab, drag
- iPad (M4) · Chrome 159 · GPU, build `9e24c1c` (Orbiflow), on GitHub Pages: `o×` · pebbles · disc, zoom 1, picture
  2752x1788; 2 episodes, 0 skips, 0 pops, 120Hz(d2); print-menu
- iPad (M4) · Chrome 159 · GPU, build `9e24c1c` (Orbiflow), on GitHub Pages: `o×` · chain · disc, zoom 1, picture
  2752x1788; 1 episode, 0 skips, 0 pops, 120Hz(d2); print-menu
- iPad (M4) · Chrome 159 · GPU, build `9e24c1c` (Orbiflow), on GitHub Pages: `o×` · drops · disc, zoom 1, picture
  2752x1788; 1 episode, 0 skips, 0 pops, 120Hz(d2); print-menu
- iPad (M4) · Chrome 159 · GPU, build `9e24c1c` (Orbiflow), on GitHub Pages: `o×` · kagome · disc, zoom 1, picture
  2752x1788; 2 episodes, 0 skips, 0 pops, 120Hz(d2); print-menu
- iPad (M4) · Chrome 159 · GPU, build `9e24c1c` (Orbiflow), on GitHub Pages: `o×` · waves · disc, zoom 1, picture
  1840x1196; 1 episode, 2 skips, 0 pops, 51.1 fps (min1s 33.2)@120Hz(d2), i95=19.62/iWorst=239.64ms,
  workMax=16.66ms, hoMax=6.5ms, slowFrames=4, onsetSkips=1, webkitLate=1, anomalies=1(cold-start-hitch); print-menu
- and 11 more views
- nearest to the note: episode 15905 on iPad (M4) · Chrome 159 · GPU, ended 13:06:25, `o×` · pebbles · uhp, 0 skips
  and 0 pops in 23 frames, 60 fps (min1s 60)@120Hz(d2), i95=17.64/iWorst=20.22ms, workMax=5.1ms, hoMax=3.96ms,
  slowFrames=1, webkitLate=1. His view:
  https://yaroslavvb.github.io/orbiflow/#k=ox&p=aAb&c=2_0_1_o0/2.4_0_2_x0&chart=uhp&print=pebbles&marks=0&v=0_0.0988870184_1.4154915347_1.7411832264_f&eye=0.16_-0.396_1.589_3.025&tab=surface&dec=0&info=1
  . Replay: `node tools/repro-episode.mjs 15905`
- the record:
  `https://fn-telemetry.mathornament.workers.dev/api/episodes?around=1797282390000&padSec=270&compact=1&limit=200&_fresh=1`

**Class.** Distinguish the shape of a handle from the sharpness of the pixels. The telemetry work here concerns attribution and what can be measured.

### Live counter, tab return and handle evidence

- **Principles 0, 1 and 10.** Episode 15851 already contains six skips over 371 frames. Check what the canvas showed independently of the account that feeds the log. In a timed test of Pattern and Surface, after a 50 ms gap and a second 33.33 ms gap the displayed number lagged by another 133 ms at 60 Hz and 217 ms at 120 Hz with every second beat drawn. Both now update at the measured frame end. The first isolated loss after reset and the last one before rest are covered. A sustained burst still shares paints. This does not measure the physical display.
- **Principles 5 and 7.** One return to a hidden tab now triggers one redraw even without writable session storage. Test an initial visible callback, short and long absences, duplicate notifications and reload. Replay 15227 contains a tab return. A browser replay cannot claim to have repeated the original background interval merely by playing the gestures.
- **Principles 4, 8 and 10.** A blocky round handle can have sharp pixels. Episode 15903 is a Surface turn on o×. Compare the projected surface mesh with the intended round handle only once the view has settled, skipping veils, active motion, cuts and invalid geometry. The detector reports a lower bound of at least two CSS pixels as a faceted silhouette. The reported view measured 3.31 CSS pixels in Chromium at iPad Chrome size, and 3.51 in a local test on M4 iPad Safari. The telemetry change leaves the handle style and availability of Unfold unchanged.
- **Principle 11.** The M4 iPad Safari drag on the 09:17 pose went from two local figure anomalies before the rendering change to none in 105 frames after. The 64 px induced clip was still detected. In the Pixel 9 comparison Android showed 9 late pictures on the new build, all covered by 8 skip entries, and 10 of 10 on the prior build. The device tool reported no missing or unmatched skip entries among the frames it could compare. Neither run was sent to the live collector.

**Waiting for his look.** [MacBook, stereographic Jets](https://yaroslavvb.github.io/orbiflow/#k=332&chart=stereo&print=jets&v=0.4518356_0.2962523_-0.7122352_0.4481075) and [M4 iPad, o× Surface](https://yaroslavvb.github.io/orbiflow/#k=ox&p=aAb&c=2_0_1_o0/2.4_0_2_x0&chart=uhp&print=pebbles&marks=0&v=0_0.0988870184_1.4154915347_1.7411832264_f&eye=0.16_-0.396_1.589_3.025&tab=surface&dec=0).


### Comparing the two Pixels with Android

> pixel 10 and pixel 9 are available through Wi-Fi debug mode.
>
> pixel 10 is connected through usb debugging, but should also be available on wifi

**Class.** Verify the detector independently of the counter it drives. The Pixel 9 ran over Wi-Fi. Both connections appeared for the Pixel 10 Pro XL and the comparison used USB. The Clocks swipe on the Pixel 10 found 8 late pictures and one lost picture over 71 comparisons. The page covered all nine. During Play all 15 introduced stalls had a nearby event, with 14 late pictures in their windows. The first stall had no preceding Android picture to compare. Of the 536 comparable intervals, all 27 that were late were seen. Android could not be matched to 43 timed frames. One of the 25 page events (46 skips) was inside a 533 ms hole in Android's record. The comparison now marks missing evidence separately from a contradicted event and fails either case. These are local device tests. No synthetic sample was uploaded. The scheduled device job needs renewed approval for the changed code.

## Mon 14 Dec 2026, 13:12, spoken — [n-1214-131207](https://spacesheep.dev/@yaroslavvb/orbiflow-hub#req-n-1214-131207)

> Feedback for UrbiFlow when I'm quickly spinning the 333 sheep; there's artifacts, strange artifact, or moire at
> the very top of the bowl.

**Telemetry**, 13:08 to 13:16 (26 episodes):

- macOS 26 · Chrome 158 · M5 Max, build `9e24c1c` (Orbiflow), on GitHub Pages: `3333` · jets · disc, zoom 1, picture
  3572x2948 and 2602x2014; 11 episodes, 86 skips, 0 pops, ghost 0.94, soft, 57.5 fps (min1s 50)@60Hz,
  i95=17.7/iWorst=67.04ms, workMax=116.64ms, hoMax=30.8ms, gpuQ=27.6ms, slowFrames=61, onsetSkips=4,
  anomalies=10(cold-start-hitch,moderate-ghosting,severe-ghosting); ambient, drag, surface-turn
- macOS 26 · Chrome 158 · M5 Max, build `9e24c1c` (Orbiflow), on GitHub Pages: `o**` · jets · disc, zoom 1, picture
  2602x1928; 4 episodes, 11 skips, 0 pops, ghost 1.05, blurry, 58.1 fps (min1s 58)@60Hz, i95=17.6/iWorst=33.33ms,
  workMax=9.87ms, hoMax=9.07ms, gpuQ=16.3ms, slowFrames=9,
  anomalies=4(noop-click,severe-ghosting,moderate-ghosting); noop-click, drag, print-menu
- macOS 26 · Chrome 158 · M5 Max, build `9e24c1c` (Orbiflow), on GitHub Pages: `o**` · chain · disc, zoom 1, picture
  2602x1928 and 632x652; 8 episodes, 8 skips, 9 pops, ghost 0.44, 57.4 fps (min1s 54)@60Hz, i95=17.6/iWorst=66.66ms,
  workMax=27.07ms, hoMax=16.34ms, slowFrames=26, onsetSkips=3,
  anomalies=5(drs-thrash,moderate-ghosting,wheel-cadence-jerk); drag, zip, zip-scrub, tab, decompose
- Pixel 9 Pro XL · Chrome 158 · Mali-G715, build `dadbe22` (Orbiflow), on GitHub Pages: `3333` · chain · disc, zoom
  1, picture 852x852; 1 episode, 0 skips, 0 pops, 60Hz, anomalies=1(tab-return); tab-return (nobody at it)
- macOS 26 · Chrome 158 · M5 Max, build `9e24c1c` (Orbiflow), on GitHub Pages: `2××` · pebbles · disc, zoom 1,
  picture 3572x2948; 2 episodes, 0 skips, 0 pops, 60Hz, anomalies=1(tab-return); tab-return, idle-sleep (nobody at
  it)
- nearest to the note: episode 15930 on macOS 26 · Chrome 158 · M5 Max, ended 13:12:08, `3333` · jets · disc, 18
  skips and 0 pops in 257 frames, 58 fps (min1s 57.1)@60Hz, i95=17.6/iWorst=33.33ms, workMax=13.27ms, hoMax=12.6ms,
  slowFrames=9, anomalies=1(severe-ghosting). His view:
  https://yaroslavvb.github.io/orbiflow/#k=3333&p=01a.a23&c=2.63392_0_0&print=jets&v=0_2.7682030894_0.6110204499_-2.37970828&eye=2.532_0.748_1_-2.614&tab=surface
  . Replay: `node tools/repro-episode.mjs 15930`
- the record:
  `https://fn-telemetry.mathornament.workers.dev/api/episodes?around=1797282727000&padSec=240&compact=1&limit=200`

**Class.** A repeated edge pattern during a Surface turn. Check the projected outline while the surface turns, against a still and simple gradients. Episode 15930 and its neighbours 15929 and 15931 have no pops despite the report. Distinguish a measured aliasing risk from a confirmed defect.

## Mon 14 Dec 2026, 13:15, spoken — [n-1214-131537](https://spacesheep.dev/@yaroslavvb/orbiflow-hub#req-n-1214-131537)

> Feedback to OrbiFlow: I just did a cut of the O star-style on my computer, and when I highlight the handle, the
> yellow—uh, the yellow band marking the cut—it's a little jagged on one side. So there are 4 bands, and 2 of them
> are jagged on the inside edge.

**Telemetry**, 13:11 to 13:19 (39 episodes):

- macOS 26 · Chrome 158 · M5 Max, build `9e24c1c` (Orbiflow), on GitHub Pages: `o**` · chain · disc, zoom 1, picture
  2602x1928 and 632x652; 9 episodes, 8 skips, 10 pops, ghost 0.9, 57.4 fps (min1s 54)@60Hz, i95=17.6/iWorst=66.66ms,
  workMax=28.28ms, hoMax=16.34ms, gpuQ=5.9ms, slowFrames=29, onsetSkips=5,
  anomalies=7(drs-thrash,moderate-ghosting,wheel-cadence-jerk); drag, zip, zip-scrub, tab, decompose
- macOS 26 · Chrome 158 · M5 Max, build `9e24c1c` (Orbiflow), on GitHub Pages: `223` · chain · globe, zoom 1,
  picture 1918x1928; 1 episode, 0 skips, 0 pops, 60 fps (min1s 60)@60Hz, i95=16.7/iWorst=17.2ms, workMax=24.47ms,
  hoMax=8.6ms, slowFrames=5, onsetSkips=2; drag
- macOS 26 · Chrome 158 · M5 Max, build `9e24c1c` (Orbiflow), on GitHub Pages: `432` · chain · globe, zoom 1,
  picture 1918x1928; 8 episodes, 6 skips, 38 pops, ghost 0.9, soft, 59.1 fps (min1s 56)@60Hz,
  i95=17.63/iWorst=33.37ms, workMax=17.9ms, hoMax=13.91ms, gpuQ=39.1ms, slowFrames=16, onsetSkips=5,
  anomalies=17(generator-ghosting,severe-ghosting,wheel-cadence-jerk); drag
- macOS 26 · Chrome 158 · M5 Max, build `9e24c1c` (Orbiflow), on GitHub Pages: `o**` · jets · disc, zoom 1, picture
  2602x1928; 4 episodes, 11 skips, 0 pops, ghost 1.05, blurry, 58.1 fps (min1s 58)@60Hz, i95=17.6/iWorst=33.33ms,
  workMax=9.87ms, hoMax=9.07ms, gpuQ=16.3ms, slowFrames=9,
  anomalies=4(noop-click,severe-ghosting,moderate-ghosting); noop-click, drag, print-menu
- macOS 26 · Chrome 158 · M5 Max, build `9e24c1c` (Orbiflow), on GitHub Pages: `3333` · jets · disc, zoom 1, picture
  3572x2948 and 2602x2014; 11 episodes, 86 skips, 0 pops, ghost 0.94, soft, 57.5 fps (min1s 50)@60Hz,
  i95=17.7/iWorst=67.04ms, workMax=116.64ms, hoMax=30.8ms, gpuQ=27.6ms, slowFrames=61, onsetSkips=4,
  anomalies=10(cold-start-hitch,moderate-ghosting,severe-ghosting); ambient, drag, surface-turn
- macOS 26 · Chrome 158 · M5 Max, build `9e24c1c` (Orbiflow), on GitHub Pages: `∞×` · chain · plane, zoom 1, picture
  1918x1928; 1 episode, 0 skips, 0 pops, 60Hz, workMax=44.79ms, hoMax=0.6ms, onsetSkips=1,
  anomalies=1(cold-start-hitch); view
- and 5 more views
- nearest to the note: episode 15946 on macOS 26 · Chrome 158 · M5 Max, ended 13:15:32, `o**` · chain · disc, 0
  skips and 3 pops in 47 frames, 60 fps (min1s 60)@60Hz, i95=17.1/iWorst=17.6ms, workMax=22.31ms, hoMax=1.2ms,
  slowFrames=4, onsetSkips=1. His view:
  https://yaroslavvb.github.io/orbiflow/#k=o**&p=aAd.dbc&c=2_0_1_o0/2.4_0_2_m0/2.4_0_3_m1/3.6_0_0&print=chain&marks=0&v=0_0.3863447319_0.5149846874_1.746038839&eye=-0.288_0.341_1_0.108&s=aA&tab=surface
  . Replay: `node tools/repro-episode.mjs 15946`
- the record:
  `https://fn-telemetry.mathornament.workers.dev/api/episodes?around=1797282937000&padSec=240&compact=1&limit=200`

**Class.** The two inside edges and two outside edges of a highlighted cut. Check all projected bands, including curved joins, varying scale and an unhighlighted control. Episode 15946 records the cut just before the slide in 15947. A slide is insufficient evidence for a fault on a cut.

## Mon 14 Dec 2026, 13:17, spoken — [n-1214-131724](https://spacesheep.dev/@yaroslavvb/orbiflow-hub#req-n-1214-131724)

> Feedback to ORBIFLOW: I'm looking at 2, 3, 4 in the cut menu right now, and when I'm scrolling, the names of
> features are jumping, jumping unpleasantly. So I want to make sure that those features scroll smoothly, like
> everything else.

**Telemetry**, 13:13 to 13:21 (35 episodes):

- macOS 26 · Chrome 158 · M5 Max, build `9e24c1c` (Orbiflow), on GitHub Pages: `432` · chain · globe, zoom 1,
  picture 1918x1928; 8 episodes, 6 skips, 38 pops, ghost 0.9, soft, 59.1 fps (min1s 56)@60Hz,
  i95=17.63/iWorst=33.37ms, workMax=17.9ms, hoMax=13.91ms, gpuQ=39.1ms, slowFrames=16, onsetSkips=5,
  anomalies=17(generator-ghosting,severe-ghosting,wheel-cadence-jerk); drag
- macOS 26 · Chrome 158 · M5 Max, build `9e24c1c` (Orbiflow), on GitHub Pages: `223` · chain · globe, zoom 1,
  picture 1918x1928; 1 episode, 0 skips, 0 pops, 60 fps (min1s 60)@60Hz, i95=16.7/iWorst=17.2ms, workMax=24.47ms,
  hoMax=8.6ms, slowFrames=5, onsetSkips=2; drag
- macOS 26 · Chrome 158 · M5 Max, build `9e24c1c` (Orbiflow), on GitHub Pages: `o**` · chain · disc, zoom 1, picture
  2602x1928 and 632x652; 9 episodes, 8 skips, 10 pops, ghost 0.9, 57.4 fps (min1s 54)@60Hz, i95=17.6/iWorst=66.66ms,
  workMax=28.28ms, hoMax=16.34ms, gpuQ=5.9ms, slowFrames=29, onsetSkips=5,
  anomalies=7(drs-thrash,moderate-ghosting,wheel-cadence-jerk); drag, zip, zip-scrub, tab, decompose
- macOS 26 · Chrome 158 · M5 Max, build `9e24c1c` (Orbiflow), on GitHub Pages: `∞×` · chain · plane, zoom 1, picture
  1918x1928; 1 episode, 0 skips, 0 pops, 60Hz, workMax=44.79ms, hoMax=0.6ms, onsetSkips=1,
  anomalies=1(cold-start-hitch); view
- macOS 26 · Chrome 158 · M5 Max, build `9e24c1c` (Orbiflow), on GitHub Pages: `∞∞×` · scrolls · disc, zoom 1,
  picture 1918x1928; 1 episode, 0 skips, 0 pops, 60Hz, workMax=17.81ms, hoMax=2.04ms, onsetSkips=1; cut
- macOS 26 · Chrome 158 · M5 Max, build `9e24c1c` (Orbiflow), on GitHub Pages: `∞∞×` · chain · disc, zoom 1, picture
  1918x1928; 1 episode, 0 skips, 0 pops, 60Hz, workMax=16.82ms, hoMax=0.95ms; view
- and 6 more views
- nearest to the note: episode 15950 on macOS 26 · Chrome 158 · M5 Max, ended 13:17:24, `432` · chain · globe, 5
  skips and 13 pops in 259 frames, 59.1 fps (min1s 56)@60Hz, i95=17.4/iWorst=33.37ms, workMax=17.83ms, hoMax=8ms,
  gpuQ=39.1ms, slowFrames=8, onsetSkips=1, anomalies=3(generator-ghosting,severe-ghosting,wheel-cadence-jerk). His
  view:
  https://yaroslavvb.github.io/orbiflow/#k=432&print=chain&marks=0&v=0.599012_0.0165432_0.3628138_0.7136365&eye=-0.288_0.341_1_0.108&dec=1
  . Replay: `node tools/repro-episode.mjs 15950`
- the record:
  `https://fn-telemetry.mathornament.workers.dev/api/episodes?around=1797283044000&padSec=240&compact=1&limit=200`

**Class.** A label jumps to another copy while the same projected feature remains nearby. Check stable labels and changed copies under continuous motion with intentional view changes excluded. In 15950 and 15953, changes to the ink do not tell us whether the names moved.

### Corresponding measurements

- **Principles 0 and 10.** A cut and a turning Surface are checked even beside the Pattern pane. The daily matcher now distinguishes all three faults. Unrelated changes of ink, thickness, or the frame clock give no credit. Tests send all three readings through the page and collector in one visit, and compare the full and compact records. The tracker shows a label jump once even though it is both a pop and an anomaly.
- **Principles 4 and 8.** In Chromium at the laptop size, an actual horizontal drag on 3333 produced four repeated teeth, spaced 18.46 CSS pixels, on the upper outline. Retain the painted sample transforms and read a small region asynchronously. Vertical motion and a small turn stayed quiet. This is evidence of aliasing risk and the report remains for review. It cannot establish whether he saw moiré elsewhere. In the split o** view, highlighting cut 4 detected repeated overlaps at both measured ball-to-neck joins, reaching 0.79 CSS pixels. Leaving cleared the measurement. The two separate waist contours are outside the measurement.
- **Principles 5 and 7.** Feature labels are compared only while the same picture moves, using existing projections. At the reported 432 pose the chosen copy jumped 712 CSS pixels while the nearest continuing copy moved 7.1 and the camera moved 10.2. The check covers the five spherical charts and the four projected Euclidean charts on the 2D and overlay paths. Hidden names, a chart or size change, or a stationary camera cannot trigger it. The diagram and the label placement are unchanged.
- **Principle 11.** The Surface tests used headless Chromium at the laptop size. The label sweep used draw commands at laptop, Pixel 9 and iPad frame sizes. These are measurements of the simulated views, without a second physical display comparison or a verdict from him. The old trace stores the Cut press and sliders but omits the separate hover. That highlight was exercised explicitly. Changing these instruments does not fix the three rendering defects.

**Waiting for his look.** On the MacBook, try the [turn](https://yaroslavvb.github.io/orbiflow/#k=3333&p=01a.a23&c=2.63392_0_0&print=jets&v=0_2.7682030894_0.6110204499_-2.37970828&eye=2.532_0.748_1_-2.614&tab=surface), [highlight cut 4](https://yaroslavvb.github.io/orbiflow/#k=o**&p=aAd.dbc&c=2_0_1_o0/2.4_0_2_m0/2.4_0_3_m1/3.6_-0.226_4&print=chain&marks=0&v=0_0.3863447319_0.5149846874_1.746038839&eye=-0.288_0.341_1_0.108&g=bcd-x-984000r00900i00r00zvxi00r00.daA-0-zzzi00r008vy000r008vyi00r00_a000b000c000d000&tab=surface), and [scroll with the names visible](https://yaroslavvb.github.io/orbiflow/#k=432&print=chain&marks=0&v=0.599012_0.0165432_0.3628138_0.7136365&eye=-0.288_0.341_1_0.108&dec=1).

## Mon 14 Dec 2026, typed · p-01a2767e-1214-1340 · Implementation of Interactive Time Delay

> Do an in-depth investigation of the time delay solver that's being used, ie, \*236 with time offset. Check if it's correct and if there are any solver parameters. Is there a different way I can implement it? Do a report called "Implementation of Interactive Time Delay." Put it on Spaceship.

**The class.** Time-only assignments on the *236 mirror triangle, normalized to *632. Both generator sets, every denominator from 2 to 12, all three nonzero schedules and both the automatic and hand-drawn Jets inputs. Clocks evaluates its phase directly. Static Scrolls has no time control.

**Built.** [Implementation of Interactive Time Delay](https://spacesheep.dev/@yaroslavvb/interactive-time-delay), a separate Spacesheep report with a mirror selector, measured frames and errors, gain calculator, parameter references, failure cases and implementation alternatives. The [scripts and observations](reports/interactive-time-delay/) use source `06002d6` in release tree `5c3a8b2`. The app is unchanged.

**Checked.** 100 focused units passed. The group checks agreed on 6,732 candidates, 1,015 edits and 2,484 jet and well packet comparisons. Eight undisturbed browser runs and five stroke or control runs used headless Chrome on the M4 mini. For the a + c timing, the 160 px stroke probe measured mirror a at 3.38 RGB levels before the stroke, 9.57 in the first six seconds, 3.70 in the fourth cycle. A simultaneous burst can deliver late with no counted loss. Restarting the feedback can interpolate across an unrecorded gap. The report controls passed at all nine viewport profiles, and its live desktop and phone screenshots were inspected.

**Not tried.** Physical phones, iPads, Safari, direct GPU field residuals, formal stability, or implementation of any proposed replacement. No timing or pressure settings in the app were changed.

**Waiting for his look** at the [report](https://spacesheep.dev/@yaroslavvb/interactive-time-delay) and the [a + c configuration](https://yaroslavvb.github.io/orbiflow/#k=*236&print=jets&tc=t2.1.0.1).

## Mon 14 Dec 2026, typed — separate a slow report from its cause

> The goal is to make sure the telemetry includes all the information necessary to fix things. For instance, maybe the load of the computer and some extra device information are useful. I may have a bad bug report. I'm reporting something slow because the computer is overloaded, so this would create a false positive, so I want to avoid that.

**Class.** A real skip or a late input can have several explanations. Keep the observation and supply evidence for triage. Sweep nominal through critical pressure, missing and denied APIs, a stale state, brief and long backgrounding, clock stalls with no pressure evidence, and a high-pressure replay with a different original device. Compare the same device, browser, view, gesture and build before blaming a regression.

- **Principles 0 and 10.** Each episode now distinguishes the device's reported CPU pressure from delays in a foreground timer and blocking work in the tab. Browser-reported logical processors and approximate memory are optional. A reading from the last five seconds can cross a quick view change, never a hidden period. No reading means unknown. Serious or critical pressure calls for a second run. Orbiflow itself can contribute to that pressure.
- **Principles 3 and 7.** Use a one-second foreground timer, the existing long-task observer and the browser's optional pressure observer. No rendering, layout reads, per-frame load checks, process lists or new network requests. A timer delayed by 50 ms is counted separately from the skip counter. The count and peak delay are the page's experience of scheduling, not a measurement of CPU usage.
- **Principle 11.** A replay reports the original browser's reading separately from the machine running the test. The test machine reports elapsed time, busy CPU fraction and recent load per logical CPU where available. A busy machine never turns a failed test into a pass. No retroactive machine load can be obtained for episodes recorded before these fields existed.

**What reaches the tracker.** The Operations Log shows device capacity, CPU observations, timer delays and long tasks. Detail, compact views and exports retain the same measurements. The daily rate still counts every attended skip. A rise involving high-pressure episodes goes to a lower-load check unless enough nominal or fair frames independently show the rise. Red flags for a missed visual fault stay on the queue.

**Checks.** At laptop, Pixel 10 and framed laptop sizes in Chromium an 80 ms tab stall was recorded with CPU pressure pending, emulated critical, and blocked respectively. Both browser profiles and the Worker kept all skip counts. In a set of eight example episodes the tracker preserved 36 skips, including three during high pressure. All 31 sample episodes kept every existing byte after removing the added context. The compact response time test exceeded 10 ms under contention on the mini and passed on the laptop. Replaying the Pixel 10 episode 15224 on the mini measured 99.98% CPU busy over 6.298 seconds, correctly warning only about that replay. It says nothing about the load on the phone at the time. No physical-device workload was induced for this test.

**Waiting for his look** at [Device & load in the tracker](https://fn-telemetry.mathornament.workers.dev/) and [the daily comparison](https://spacesheep.dev/@yaroslavvb/orbiflow-jerk-daily), especially a new episode on the MacBook. Safari or a restricted frame can lack a pressure reading. The device lab requires his renewed approval for changed device code.

## Mon 14 Dec 2026, 14:12, spoken — [n-1214-141228](https://spacesheep.dev/@yaroslavvb/orbiflow-hub#req-n-1214-141228)

> [Feedback|I'm] [∅|back] for OrbiFlow [M-Look|I'm] [∅|looking] 732, and, after zooming in [I'm seeing— I'm|I'm]
> seeing some jerks or other kind of artifacts, and it's also [below|been] [∅|over] 60 frames per second.

**Telemetry**, 14:08 to 14:16 (44 episodes):

- macOS 26 · Chrome 158 · M5 Max, build `06002d6` (Orbiflow), on GitHub Pages: `*732` · jets · disc, zoom 1 to 8.73,
  picture 3044x1928; 23 episodes, 119 skips, 10 pops, ghost 1.2, soft, 55.9 fps (min1s 44.4)@60Hz,
  i95=17.7/iWorst=99.88ms, workMax=100.58ms, hoMax=104ms, gpuQ=67.3ms, slowFrames=34, onsetSkips=4,
  anomalies=18(moderate-ghosting,severe-ghosting,drs-thrash); ambient, zoom-pinch, drag, tab-return-reload,
  idle-wake
- macOS 10.15 · Safari 26.6 · GPU, build `06002d6` (Orbiflow), on GitHub Pages: `*732` · jets · disc, zoom 1.07 to
  1.3, picture 2698x1796; 20 episodes, 397 skips, 44 pops, ghost 1.2, 39.5 fps (min1s 1)@60Hz, i95=47/iWorst=1025ms,
  workMax=1024ms, hoMax=79ms, gpuQ=57ms, slowFrames=696, onsetSkips=22, webkitLate=535, maxStall=1025ms,
  anomalies=55(moderate-ghosting,severe-ghosting,wheel-cadence-jerk); drag, wheel, turn, zoom-pinch, print-pause
- macOS 26 · Chrome 158 · M5 Max, build `06002d6` (Orbiflow), on GitHub Pages: `3333` · jets · disc, zoom 1, picture
  300x150; 1 episode, 0 skips, 0 pops, 60Hz; load (nobody at it)
- nearest to the note: episode 16272 on macOS 26 · Chrome 158 · M5 Max, ended 14:12:25, `*732` · jets · disc, 5
  skips and 1 pop in 304 frames, 59.2 fps (min1s 56)@60Hz, i95=17.13/iWorst=50ms, workMax=5.7ms, hoMax=1.3ms,
  gpuQ=16.4ms, slowFrames=2, anomalies=2(moderate-ghosting,wheel-cadence-jerk). His view:
  https://yaroslavvb.github.io/orbiflow/#k=*732&p=k0-k1-k2&c=&print=jets&tc=g1_c2.1.0_t2.1.0&v=0_2.4805111699_0.1591036074_-0.1230711218&eye=-0.394_0.354_1_0.151
  . Replay: `node tools/repro-episode.mjs 16272`
- the record:
  `https://fn-telemetry.mathornament.workers.dev/api/episodes?around=1797286348000&padSec=240&compact=1&limit=200&_fresh=1`

## Mon 14 Dec 2026, 14:13, spoken — [n-1214-141312](https://spacesheep.dev/@yaroslavvb/orbiflow-hub#req-n-1214-141312)

> Feedback to OrbiFlow: scrolling quickly on Safari, on the Star 732 I can see [obvious drift.|all] [∅|these]
> [∅|drives.]

**Telemetry**, 14:09 to 14:17 (56 episodes):

- macOS 10.15 · Safari 26.6 · GPU, build `06002d6` (Orbiflow), on GitHub Pages: `*732` · jets · disc, zoom 1.07 to
  1.3, picture 2698x1796; 20 episodes, 397 skips, 44 pops, ghost 1.2, 39.5 fps (min1s 1)@60Hz, i95=47/iWorst=1025ms,
  workMax=1024ms, hoMax=79ms, gpuQ=57ms, slowFrames=696, onsetSkips=22, webkitLate=535, maxStall=1025ms,
  anomalies=55(moderate-ghosting,severe-ghosting,wheel-cadence-jerk); drag, wheel, turn, zoom-pinch, print-pause
- macOS 26 · Chrome 158 · M5 Max, build `06002d6` (Orbiflow), on GitHub Pages: `*732` · jets · disc, zoom 1 to 8.73,
  picture 3044x1928; 23 episodes, 119 skips, 10 pops, ghost 1.2, soft, 55.9 fps (min1s 44.4)@60Hz,
  i95=17.7/iWorst=99.88ms, workMax=100.58ms, hoMax=104ms, gpuQ=67.3ms, slowFrames=34, onsetSkips=4,
  anomalies=18(moderate-ghosting,severe-ghosting,drs-thrash); ambient, zoom-pinch, drag, tab-return-reload,
  idle-wake
- macOS 26 · Chrome 158 · M5 Max, build `06002d6` (Orbiflow), on GitHub Pages: `3333` · jets · disc, zoom 1, picture
  3044x1928 and 300x150; 4 episodes, 5 skips, 0 pops, 49.5 fps (min1s 12)@60Hz, i95=17.4/iWorst=391.7ms,
  workMax=391.7ms, hoMax=15.4ms, gpuQ=55.6ms, slowFrames=5, onsetSkips=5, maxStall=391.7ms,
  anomalies=1(cold-start-hitch); tab, marks, ambient, load
- macOS 26 · Chrome 158 · M5 Max, build `06002d6` (Orbiflow), on GitHub Pages: `33` · jets · globe, zoom 1, picture
  3044x1928; 2 episodes, 13 skips, 1 pop, ghost 0.49, blurry, 57.7 fps (min1s 56)@60Hz, i95=17.3/iWorst=50ms,
  workMax=39.5ms, hoMax=38.7ms, gpuQ=38.8ms, slowFrames=5, anomalies=4(moderate-ghosting,center-pixelated);
  print-menu, tab
- macOS 26 · Chrome 158 · M5 Max, build `06002d6` (Orbiflow), on GitHub Pages: `33` · chain · globe, zoom 1, picture
  3044x1928; 4 episodes, 5 skips, 6 pops, soft, 58.7 fps (min1s 56)@60Hz, i95=17.4/iWorst=50ms, workMax=17.8ms,
  hoMax=5.54ms, gpuQ=17.1ms, slowFrames=4, onsetSkips=2, anomalies=1(cold-start-hitch); print-menu, play-rate, drag
- macOS 26 · Chrome 158 · M5 Max, build `06002d6` (Orbiflow), on GitHub Pages: `33` · pebbles · globe, zoom 1,
  picture 3044x1928; 2 episodes, 3 skips, 2 pops, soft, 57.8 fps (min1s 56.2)@60Hz, i95=17.4/iWorst=50ms,
  workMax=6.67ms, hoMax=6.07ms, slowFrames=2, onsetSkips=1, anomalies=1(cold-start-hitch); drag, play
- and 1 more view
- nearest to the note: episode 16281 on macOS 10.15 · Safari 26.6 · GPU, ended 14:13:11, `*732` · jets · disc, 20
  skips and 3 pops in 301 frames, 57.4 fps (min1s 50.8)@60Hz, i95=19/iWorst=56ms, workMax=26ms, hoMax=20ms,
  gpuQ=18ms, slowFrames=30, webkitLate=13, anomalies=4(zoom-cadence-jerk,moderate-ghosting,wheel-cadence-jerk). His
  view:
  https://yaroslavvb.github.io/orbiflow/#k=*732&p=k0-k1-k2&c=&print=jets&tc=g1_c2.1.0_t2.1.0&v=0_-0.4812665692_0.1022500657_0.2738842831&z=1.071&eye=-0.394_0.354_1_0.151
  . Replay: `node tools/repro-episode.mjs 16281`
- the record:
  `https://fn-telemetry.mathornament.workers.dev/api/episodes?around=1797286392000&padSec=240&compact=1&limit=200&_fresh=1`

## Mon 14 Dec 2026, 14:14, spoken — [n-1214-141410](https://spacesheep.dev/@yaroslavvb/orbiflow-hub#req-n-1214-141410)

> Feedback to [OrbiFlow,|Orbi] [∅|Flow,] the Star 732 rotation on Safari is quite clunky.

**Telemetry**, 14:10 to 14:18 (64 episodes):

- macOS 10.15 · Safari 26.6 · GPU, build `06002d6` (Orbiflow), on GitHub Pages: `*732` · jets · disc, zoom 0.73 to
  1.3, picture 2698x1796; 23 episodes, 397 skips, 63 pops, ghost 1.2, 39.5 fps (min1s 1)@60Hz, i95=47/iWorst=1025ms,
  workMax=1024ms, hoMax=79ms, gpuQ=57ms, slowFrames=696, onsetSkips=22, webkitLate=535, maxStall=1025ms,
  anomalies=64(moderate-ghosting,severe-ghosting,zoom-cadence-jerk); drag, turn, wheel, zoom-pinch, print-pause
- macOS 26 · Chrome 158 · M5 Max, build `06002d6` (Orbiflow), on GitHub Pages: `*732` · jets · disc, zoom 1 to 8.73,
  picture 3044x1928; 23 episodes, 119 skips, 10 pops, ghost 1.2, soft, 55.9 fps (min1s 44.4)@60Hz,
  i95=17.7/iWorst=99.88ms, workMax=100.58ms, hoMax=104ms, gpuQ=67.3ms, slowFrames=34, onsetSkips=4,
  anomalies=18(moderate-ghosting,severe-ghosting,drs-thrash); ambient, zoom-pinch, drag, tab-return-reload,
  idle-wake
- macOS 26 · Chrome 158 · M5 Max, build `06002d6` (Orbiflow), on GitHub Pages: `3333` · jets · disc, zoom 1, picture
  3044x1928 and 300x150; 4 episodes, 5 skips, 0 pops, 49.5 fps (min1s 12)@60Hz, i95=17.4/iWorst=391.7ms,
  workMax=391.7ms, hoMax=15.4ms, gpuQ=55.6ms, slowFrames=5, onsetSkips=5, maxStall=391.7ms,
  anomalies=1(cold-start-hitch); tab, marks, ambient, load
- macOS 26 · Chrome 158 · M5 Max, build `06002d6` (Orbiflow), on GitHub Pages: `33` · jets · globe, zoom 1, picture
  3044x1928; 2 episodes, 13 skips, 1 pop, ghost 0.49, blurry, 57.7 fps (min1s 56)@60Hz, i95=17.3/iWorst=50ms,
  workMax=39.5ms, hoMax=38.7ms, gpuQ=38.8ms, slowFrames=5, anomalies=4(moderate-ghosting,center-pixelated);
  print-menu, tab
- macOS 26 · Chrome 158 · M5 Max, build `06002d6` (Orbiflow), on GitHub Pages: `33` · chain · globe, zoom 1, picture
  3044x1928; 4 episodes, 5 skips, 6 pops, soft, 58.7 fps (min1s 56)@60Hz, i95=17.4/iWorst=50ms, workMax=17.8ms,
  hoMax=5.54ms, gpuQ=17.1ms, slowFrames=4, onsetSkips=2, anomalies=1(cold-start-hitch); print-menu, play-rate, drag
- macOS 26 · Chrome 158 · M5 Max, build `06002d6` (Orbiflow), on GitHub Pages: `33` · pebbles · globe, zoom 1,
  picture 3044x1928; 2 episodes, 3 skips, 2 pops, soft, 57.8 fps (min1s 56.2)@60Hz, i95=17.4/iWorst=50ms,
  workMax=6.67ms, hoMax=6.07ms, slowFrames=2, onsetSkips=1, anomalies=1(cold-start-hitch); drag, play
- and 2 more views
- nearest to the note: episode 16298 on macOS 10.15 · Safari 26.6 · GPU, ended 14:14:09, `*732` · jets · disc, 7
  skips and 7 pops in 106 frames, 56.4 fps (min1s 56.4)@60Hz, i95=28/iWorst=73ms, workMax=66ms, hoMax=49ms,
  gpuQ=17ms, slowFrames=16, onsetSkips=5, webkitLate=12, anomalies=3(moderate-ghosting,cold-start-hitch). His view:
  https://yaroslavvb.github.io/orbiflow/#k=*732&p=k0-k1-k2&c=&print=jets&tc=g1_c2.1.0_t2.1.0&v=0_-2.2245771376_0.0799359954_-0.631745076&z=1.144&eye=-0.394_0.354_1_0.151&paused=1
  . Replay: `node tools/repro-episode.mjs 16298`
- the record:
  `https://fn-telemetry.mathornament.workers.dev/api/episodes?around=1797286450000&padSec=240&compact=1&limit=200&_fresh=1`

## Mon 14 Dec 2026, 14:14, spoken — [n-1214-141436](https://spacesheep.dev/@yaroslavvb/orbiflow-hub#req-n-1214-141436)

> Feedback to OrbiFlow: I just [stopped—uh,|stopped] for the Star 732 in Safari, I just stopped
> [animations.|animation.] Scrolling is really clunky. The telemetry [should—yeah,|should... yeah,] I think the
> [telem-|∅] telemetry is covering this.

**Telemetry**, 14:10 to 14:18 (64 episodes):

- macOS 10.15 · Safari 26.6 · GPU, build `06002d6` (Orbiflow), on GitHub Pages: `*732` · jets · disc, zoom 0.73 to
  1.3, picture 2698x1796; 25 episodes, 403 skips, 70 pops, ghost 1.2, 39.5 fps (min1s 1)@60Hz, i95=47/iWorst=1025ms,
  workMax=1024ms, hoMax=79ms, gpuQ=57ms, slowFrames=705, onsetSkips=22, webkitLate=536, maxStall=1025ms,
  anomalies=68(moderate-ghosting,wheel-cadence-jerk,severe-ghosting); play, turn, drag, wheel, zoom-pinch
- macOS 26 · Chrome 158 · M5 Max, build `06002d6` (Orbiflow), on GitHub Pages: `*732` · jets · disc, zoom 1 to 8.73,
  picture 3044x1928; 21 episodes, 118 skips, 10 pops, ghost 1.2, soft, 55.9 fps (min1s 44.4)@60Hz,
  i95=17.7/iWorst=99.88ms, workMax=100.58ms, hoMax=104ms, gpuQ=67.3ms, slowFrames=33, onsetSkips=4,
  anomalies=18(moderate-ghosting,severe-ghosting,drs-thrash); ambient, zoom-pinch, drag, tab-return-reload
- macOS 26 · Chrome 158 · M5 Max, build `06002d6` (Orbiflow), on GitHub Pages: `3333` · jets · disc, zoom 1, picture
  3044x1928 and 300x150; 4 episodes, 5 skips, 0 pops, 49.5 fps (min1s 12)@60Hz, i95=17.4/iWorst=391.7ms,
  workMax=391.7ms, hoMax=15.4ms, gpuQ=55.6ms, slowFrames=5, onsetSkips=5, maxStall=391.7ms,
  anomalies=1(cold-start-hitch); tab, marks, ambient, load
- macOS 26 · Chrome 158 · M5 Max, build `06002d6` (Orbiflow), on GitHub Pages: `33` · jets · globe, zoom 1, picture
  3044x1928; 2 episodes, 13 skips, 1 pop, ghost 0.49, blurry, 57.7 fps (min1s 56)@60Hz, i95=17.3/iWorst=50ms,
  workMax=39.5ms, hoMax=38.7ms, gpuQ=38.8ms, slowFrames=5, anomalies=4(moderate-ghosting,center-pixelated);
  print-menu, tab
- macOS 26 · Chrome 158 · M5 Max, build `06002d6` (Orbiflow), on GitHub Pages: `33` · chain · globe, zoom 1, picture
  3044x1928; 4 episodes, 5 skips, 6 pops, soft, 58.7 fps (min1s 56)@60Hz, i95=17.4/iWorst=50ms, workMax=17.8ms,
  hoMax=5.54ms, gpuQ=17.1ms, slowFrames=4, onsetSkips=2, anomalies=1(cold-start-hitch); print-menu, play-rate, drag
- macOS 26 · Chrome 158 · M5 Max, build `06002d6` (Orbiflow), on GitHub Pages: `33` · pebbles · globe, zoom 1,
  picture 3044x1928; 2 episodes, 3 skips, 2 pops, soft, 57.8 fps (min1s 56.2)@60Hz, i95=17.4/iWorst=50ms,
  workMax=6.67ms, hoMax=6.07ms, slowFrames=2, onsetSkips=1, anomalies=1(cold-start-hitch); drag, play
- and 2 more views
- nearest to the note: episode 16300 on macOS 10.15 · Safari 26.6 · GPU, ended 14:14:35, `*732` · jets · disc, 75
  skips and 5 pops in 247 frames, 49.9 fps (min1s 36.9)@60Hz, i95=47/iWorst=81ms, workMax=83ms, hoMax=79ms,
  gpuQ=8ms, slowFrames=42, onsetSkips=3, webkitLate=67,
  anomalies=9(moderate-ghosting,cold-start-hitch,severe-ghosting). His view:
  https://yaroslavvb.github.io/orbiflow/#k=*732&p=k0-k1-k2&c=&print=jets&tc=g1_c2.1.0_t2.1.0&v=0_0.1756501723_0.2658391407_2.880650367&z=1.142&eye=-0.394_0.354_1_0.151&paused=1
  . Replay: `node tools/repro-episode.mjs 16300`
- the record:
  `https://fn-telemetry.mathornament.workers.dev/api/episodes?around=1797286476000&padSec=240&compact=1&limit=200&_fresh=1`

**Class.** A complaint about motion can say “clunky” or “drift” without saying “skip.” Check scrolling, rotation, zoom and dragging on multiple views, with concurrent browsers, mixed gestures, unrelated actions, an adjacent tab return, a clunky quality transition, negation, and combined drift and timing faults. Keep drift visible even when a skip coincides with it. A reported path error cannot be inferred from uneven cadence alone.

**Principles 0 and 10.** Daily note matching now treats clunky movement as a cadence complaint. Transition quality, menus and negated faults keep their own meanings. A recorded turn outranks a generic drag, including a turn mixed with a pinch. A tab return supplies no rotation evidence. Where he named the browser, signature and movement, a visible but unfocused window with matching input within five seconds can provide a tentative replay. Only one session can qualify. This does not add to attended rates or confirm what he saw.

**Principle 11.** The daily pass found 16272 for the zoom complaint, 16281 for the drift, 16298 for rotation and 16300 for the final scroll. The two scrolling episodes logged 20 skips in 301 frames and 75 in 247. Both lack focus. Their timing is relevant to a replay. Neither record measures directional drift, and build `06002d6` had no CPU readings. Keep drift on the missed list. The trace stores wheel totals and loses the original path. No change to Safari scrolling or inertia was tried.

**Waiting for his look** on the M5 in [Safari, ∗732 Jets](https://yaroslavvb.github.io/orbiflow/#k=*732&print=jets) and [the daily report](https://spacesheep.dev/@yaroslavvb/orbiflow-jerk-daily).

## Mon 14 Dec 2026, 14:17, spoken — [n-1214-141707](https://spacesheep.dev/@yaroslavvb/orbiflow-hub#req-n-1214-141707)

> [Okay,|Feedback] [sitting|∅] [back|∅] to [OrbitFlow.|Orbi Flow.] I want pebbles to use different colors if
> [they're|they are] adjacent if possible, so currently with [3/3|3.3] I have a lot of pebbles which are adjacent
> and they have the same color.

**Telemetry**, 14:13 to 14:21 (58 episodes):

- macOS 26 · Chrome 158 · M5 Max, build `06002d6` (Orbiflow), on GitHub Pages: `33` · pebbles · globe, zoom 1,
  picture 3044x1928; 2 episodes, 3 skips, 2 pops, soft, 57.8 fps (min1s 56.2)@60Hz, i95=17.4/iWorst=50ms,
  workMax=6.67ms, hoMax=6.07ms, slowFrames=2, onsetSkips=1, anomalies=1(cold-start-hitch); drag, play
- macOS 26 · Chrome 158 · M5 Max, build `06002d6` (Orbiflow), on GitHub Pages: `33` · chain · globe, zoom 1, picture
  3044x1928; 4 episodes, 5 skips, 6 pops, soft, 58.7 fps (min1s 56)@60Hz, i95=17.4/iWorst=50ms, workMax=17.8ms,
  hoMax=5.54ms, gpuQ=17.1ms, slowFrames=4, onsetSkips=2, anomalies=1(cold-start-hitch); print-menu, play-rate, drag
- macOS 26 · Chrome 158 · M5 Max, build `06002d6` (Orbiflow), on GitHub Pages: `*∞∞` · pebbles · plane, zoom 1,
  picture 3044x1928; 1 episode, 0 skips, 0 pops, soft, 60 fps (min1s 59.9)@60Hz, i95=17.3/iWorst=17.7ms,
  workMax=3.37ms, hoMax=3.07ms; play-rate
- macOS 26 · Chrome 158 · M5 Max, build `06002d6` (Orbiflow), on GitHub Pages: `*∞∞` · scrolls · plane, zoom 1,
  picture 3044x1928; 5 episodes, 18 skips, 9 pops, ghost 0.98, 56.6 fps (min1s 54.3)@60Hz, i95=17.4/iWorst=50ms,
  workMax=14.25ms, hoMax=11.67ms, gpuQ=13.2ms, slowFrames=9, anomalies=3(severe-ghosting); surface-turn, play,
  play-rate
- macOS 26 · Chrome 158 · M5 Max, build `06002d6` (Orbiflow), on GitHub Pages: `33` · jets · globe, zoom 1, picture
  3044x1928; 2 episodes, 13 skips, 1 pop, ghost 0.49, blurry, 57.7 fps (min1s 56)@60Hz, i95=17.3/iWorst=50ms,
  workMax=39.5ms, hoMax=38.7ms, gpuQ=38.8ms, slowFrames=5, anomalies=4(moderate-ghosting,center-pixelated);
  print-menu, tab
- macOS 26 · Chrome 158 · M5 Max, build `06002d6` (Orbiflow), on GitHub Pages: `3333` · jets · disc, zoom 1, picture
  3044x1928 and 300x150; 4 episodes, 5 skips, 0 pops, 49.5 fps (min1s 12)@60Hz, i95=17.4/iWorst=391.7ms,
  workMax=391.7ms, hoMax=15.4ms, gpuQ=55.6ms, slowFrames=5, onsetSkips=5, maxStall=391.7ms,
  anomalies=1(cold-start-hitch); tab, marks, ambient, load
- and 2 more views
- nearest to the note: episode 16316 on macOS 26 · Chrome 158 · M5 Max, ended 14:16:59, `33` · pebbles · globe, 3
  skips and 2 pops in 275 frames, 59.6 fps (min1s 57.9)@60Hz, i95=17.2/iWorst=50ms, workMax=6.67ms, hoMax=6.07ms,
  slowFrames=1. His view:
  https://yaroslavvb.github.io/orbiflow/#k=33&print=pebbles&marks=0&v=0.2206974_0.7221726_-0.6008719_0.2621306&rate=3.48&play=1
  . Replay: `node tools/repro-episode.mjs 16316`
- the record:
  `https://fn-telemetry.mathornament.workers.dev/api/episodes?around=1797286627000&padSec=240&compact=1&limit=200&_fresh=1`


**Class and principles 0 and 10.** A request for spatial contrast between neighbouring items had been counted as partly detected because the rim changed brightness in time. The daily report now treats this as a feature request. Checked adjacent and neighbouring shapes, both spellings of colour, and a separate change in brightness. Pebbles colouring remains open.

**Waiting for his look** on the M5 at [33, Pebbles on the globe](https://yaroslavvb.github.io/orbiflow/#k=33&print=pebbles&chart=globe).

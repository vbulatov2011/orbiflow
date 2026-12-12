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

**Read, not built.** The collector makes all of them from two fixed addresses and one fixed path, the old
page's: `GH_BASE_CUT` and `SPACESHEEP_BASE` in its `src/stats-episodes.js`, the command in four places of
`src/stats-episodes.js` and `src/stats-reports.js`, and five places in `public/index.html`. Episode 11688 above,
made on this page, comes with `reproUrls` to `…/animated-groups-fable/fenchel-nielsen-cut.html` and to the old
space. To link an episode to the page it came from, the collector has to know which page that was. On Spacesheep
it could tell: the episode's `origin` names the space. On GitHub Pages it cannot: both pages report from one
origin with `app: 'cut'`. So the mend has two halves. This page says which page it is (a value of `app` of its
own, or a field beside it), and the collector chooses its addresses and its command by that, keeping the old
ones for the old page. The collector's source is in the old repository (`standalone/fenchel-nielsen-telemetry`)
and is deployed from there by hand.

**Until then.** A build is this page's when `git cat-file -e <buildId>` says so here; a view opens as
`https://yaroslavvb.github.io/orbiflow/#<urlHash>`; an episode replays with `node tools/repro-episode.mjs <id>`
in this repository. `tools/notes-telemetry.mjs` writes its entries that way, and `AGENTS.md` says the same.

**His to judge.** Whether this page should report as a page of its own (its episodes would then stand apart from
the old page's in the dashboard), and whether the collector's source should move to this repository.

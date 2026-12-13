# The meters and the telemetry: the spec

*The judge's, Sun 13 Dec 2026, of `proposal-meters-steps.md` and `proposal-meters-end.md`. Lines are main's at `791c7f8`. Nothing in the repository was changed.*

**What was chosen.** The steps proposal's order: a tape of the meters' doors first, recorded with no line of `src/` changed; then the readers, the host's memory and the episode's table, a group a commit; the painters last, as their files come free. The end proposal's end: a record of the frame that imports nothing, readers in a file that empties, one feed into the meters that runs in Node, one table of an episode's fields.

**Overruled.** The end's taps in `src/`: they share `page-fidelity.js` and `fidelity.js` with the take-outs' `loop-meters`, so the tape is made in a copy of the tree. The end's `plan-meters.js` of the reducers' rules by print and chart: they are r2's answers to "does the print move by itself", and would get two homes. The steps' lane G: it changes what golden frames reads while every lane is proven by it. **Kept from the end:** `normalizeCause` merged into `classifySyncCause` (one text).

## 1. The end state

| Module | Exports | Body |
|---|---|---|
| `src/frame-report.js` (new, imports nothing) | `BASE`, `FRAME` (each field and its default), `createFrameReport()`, `clearFrameReport(r)`, `exposureOf(part, blurNow)`, `levelOf(part)`, `PAINTERS` | the record, and the two readings every meter shares |
| `src/frame-gather.js` (new, empties at Z) | `READERS` (each with `from` and `odd`), a `gather<Painter>(part, painter)` for each painter, `surfacePart`, `chartFlags`, and the five helpers of `page-fidelity.js:21-135`, moved whole | the host's reads of the painters, word for word |
| `src/meters.js` (new, pure but for `env`) | `createMeters(env)` → `{ frame(r), record(stream, t, pace), endStreak(stream) }`; the host's memory as `*Next(prev, r)` | `afterFrameFidelity`'s calls into the meters, in today's order |
| `src/episode-fields.js` (new, pure) | `FIELDS`, `SUMS`, `ENTRY_ORDER`, `createEpisode()`, `entryOf(ep, ctx)`, `storedOf(entry)` | the logger's 121 `let`s and its entry, a group at a time |
| each painter | `report(part)` | what it drew, in the record's words |
| `tools/meter-tape.mjs` (new) | `--record`, `--replay`, `--compare`, `--spoil` | the proof |

**The record**, kept between frames and cleared, never made anew: `{ t, pace, dtSec, view, moved, pattern, surface }`. `view` (`{ kind, chart, print, discMask, hypDisc, uhp, circular }`) and `moved` (today's `camMotion` and slide flags) are the host's until r2 gives them. A pane's part, `null` when it did not draw:
- `by`: the painter's word as today (`renderPath()` or the card's `source`); `canvas`: what a look reads; `drew`: today's `drew*` flags;
- `exposure`: `{ active, taps, passes, jitter, steps }`, each painter's own defaults (the fluid's 8 taps among them); `outside`: `{ marks, names, cones, unblurred }`;
- `level`: `{ ppt, simPpt, scale, source, canvasW, canvasH, dyeRes, reduced, why }`; `card`: the painter's GPU metrics object as today, or `null`.

`exposureOf` gives the ghost count's `blurActive, blurTaps, blurPasses, blurJitter, blurSteps, unblurredMarks`; `levelOf`, `sampleMetrics`' argument.

**A row:** `'gpuMetrics.shutTaps': { from: 'src/skip-log.js:111,662,735,770', read: 'card.shutTaps', sum: 'most', round: 'whole', stored: true }`. `SUMS`: `last`, `most`, `least`, `since` (the episode before), `ever`, `list`, `start`; a field built from several names its `build`. `ENTRY_ORDER` is today's key order, every doubled pair kept.

**At the end** a painter knows what it drew and nothing of the meters. `page-fidelity.js` is wiring: it makes the report, gathers, calls `meters.frame`; `afterFrameFidelity`, `recordFrame`, `endStreak` and `isMobileFidelityDevice` keep their names and arguments, so `page-loop.js` and `page.js` are not touched. The reducers are unchanged. `skip-log.js` decides when an episode ends and keeps the transport and the gestures; it names no field. Words as the levers' spec: `BASE` (the main commit a lane branches from), `from`, the old text as body, `Next`, `odd`, a re-export for what moves whole.

## 2. The lanes

A lane holds the files named, its tests and its `test/legacy/` file, nothing else. Commits carry `Answers: p-2aaa7589-1213-1046-r4` and `Checks:` with each count; proofs run where the levers' spec runs its own. **A proof that fails: stop and report the first difference; never adjust the proof, a tape, a test or a tolerance.** Five tests read these files as text (`fidelity.test.js:2926`, `pebbles-3star3.test.js:258-261`, `scrolls-and-black.test.js:168`, `page-ui-camera.test.js:18,41`, `skip-log.test.js:2815`): one that fails is reported, not edited; its conversion is r1's.

**"The same", by tool:**
- **tape:** every call on a reducer, the logger and the governor (arguments, answer, the callbacks inside it, nested); every episode's JSON byte for byte; `sync.get()` and `fidelity.get()` at the end.
- **twin:** `tools/lib/plan-proof.mjs`: the old lines cut from `git show <BASE>:` beside the new code over seeded cells; every value `===`, and the watch sees the same painter methods asked as often, in order. Then `tools/plan-mutate.mjs` on the new file: each spoiling fails, or is listed with its reason.
- **frames:** `tools/golden-frames.mjs --sample`, four classes, against `BASE`: no frame or fact differs, tolerance 0.
- **units:** the reference's failures and no other. **GL tape:** `tools/plan-tape.mjs --base <BASE>`: the same.

Every effect on the page keeps its place in the order, through `env` (`fstate` flags cleared, `camAcc.resetFidelity`, `decSlideSettleFrames`, `lodGov.justRestored`, `disc.clearGlFrameDrawn`). A read with an effect is made once, where and when it is today: `governor.snapshot()`, `consumeTransitions()`, `pollGlProbe()`, the two `windowMax`.

### Wave 0, now: no file of `src/`

**T `meter-tape`** (`plan/meter-tape`, from `claude/frame-plan`). Owns `tools/meter-tape.mjs`, `tools/lib/meter-tape.mjs`, `tools/lib/meter-tape-shims/` and `test/meter-tape.test.js`. Reads golden frames' cells and player, `tools/build.mjs` and `src/`.
1. **The recorder.** The tree is taken by `git archive` into a folder of its own; there `vsync.js`, `fidelity.js`, `latency.js`, `skip-log.js` and, once it exists, `meters.js` each become `*.real.js` beside a shim that re-exports it and wraps its factory (the steps architect's `shim_*.mjs` and `tape_lib.mjs` are the head start). The copy is built and played on golden frames' cells on the stepped clock. Recorded, nested: every call into the meters and their callbacks; the logger's questions to the page and its timers; the answers of the tracker's GL pipe and of `_readSamplesSince`, which no JSON carries. The browser's kind is an input.
2. `--replay <tape> --src <tree>`: fresh meters from that tree, in Node, fed the tape; the first difference printed. `--compare`.
3. `--spoil`: plan-mutate's spoilings over `vsync.js`, `skip-account.js`, `fidelity.js`, `skip-log-format.js`.
4. **Tapes of record:** the sample in four classes with plants (a late beat; handovers 4, 9 and 14 ms late; a 22 ms drawing), also replayed as WebKit; in a folder the integrator names, recorded again at each lane's `BASE`.

Proof: its test (a scripted host replays with no difference; three spoiled replays each named at their first call; two recordings of one build are one tape). Done when: every cell of the sample, replayed in Node, gives what its browser gave; `--spoil`'s survivors listed with reasons.

**E0 `episode-pin`** (`plan/episode-pin`). Owns `test/episode-entry.test.js` and its fixture: the logger run on a stand-in clock and transport, its episodes byte for byte, keys in order. Done when: it passes on main and fails on three spoiled copies of `skip-log.js`.

### Wave 1: once `loop-meters`, step 0's tools, T and E0 have landed

**R `meter-readers`** (`plan/meter-readers`). Owns `src/frame-report.js`, `src/frame-gather.js`, `src/page-fidelity.js`, `test/frame-report.test.js` and `test/legacy/meter-readers.mjs`.
1. `frame-report.js`; nothing calls it yet. Proof: units.
2. `page-fidelity.js:21-135` moves whole into `frame-gather.js` and is re-exported. Proof: units, frames.
3. The readers, a group a commit, each called where its lines stood, under the same condition (about 280 lines): exposure `:626-633`, `:637-653`, `:661-668`; card `:394-438`; level `:486-491`, `:502-525`, `:860-864`; surface `:252-295`; the chart's flags `:681-692`, `:799`, `:876`. Proof: twin, tape, frames, units.

Done when: every read of a painter in the host is a call into `frame-gather.js`.

**E1 `episode-card`** (`plan/episode-card`), beside R. Owns `src/episode-fields.js`, `src/skip-log.js`, `test/episode-fields.test.js`, `test/legacy/episode-card.mjs`.
1. The unused `round1OrNull` import out. Proof: the built page byte for byte but its stamp.
2. The card's 11 fields (`:110-111`, `:654-664`, `:715-739`, `:770-771`) as rows; 3. the other 26 `ep*`, a group a commit. Proof: twin (old lines beside rows, seeded streams), E0, every tape of record replayed through the lane's tree.

Done when: no `ep*` is named outside the table.

### Wave 2

**H `meter-feed`** (`plan/meter-feed`), after R. Owns `src/meters.js`, `src/page-fidelity.js`, `test/meters.test.js` and `test/legacy/meter-feed.mjs`.
1. The host's memory becomes `*Next(prev, r)` functions: `:297-329`, `:533-583`, `:592-602`, `:694-698` and `:843-868` (18 `prev*`, about 130 lines). The host keeps the memory and the effects. Proof: twin, tape, units.
2. `createMeters(env)`: `afterFrameFidelity`'s calls into the meters, the logger and the governor become `frame(r)`, in their order. The four meters are still made where they are (`page-meter.js:89,119,135`, `page-fidelity.js:921`) and handed in. Proof: tapes of `BASE` and lane, call for call; the lane's tape replayed from its frame reports through `meters.frame` in Node gives its own calls; frames; units.

Done when: `afterFrameFidelity` gathers, then calls `meters.frame(r)`.

**E2 `episode-entry`** (`plan/episode-entry`), after E1, beside H. Owns `src/episode-fields.js`, `src/skip-log.js`, `src/skip-log-format.js`, `test/legacy/episode-entry.mjs`. As rows, a group a commit: 1. the totals since the episode before (17 `lastReported*`); 2. the worst-ofs (22 `episode*`); 3. the fields `formatFidelityAndDiagnostics` shares (`skip-log-format.js:765`); 4. the entry (`skip-log.js:1369-1391`) and `compactReportForStorage` (`skip-log-format.js:385-412`) from the rows; 5. `normalizeCause` calls `classifySyncCause`. Proof each step: twin, E0, the tapes replayed. Done when: every name of a sealed episode has a row.

### Wave 3: as the painters' files come free

**P `painter-reports`** (`plan/painter-reports`), after H, one commit a painter: `unfoldview.js` and `zipview.js`; `gl3.js`; `waves-gl.js`; `fluid-gl.js` with `fluid-loop.js`; `chain-gl.js`; and `disc.js`, which hands on to the painter that drew.
Each gains `report(part)`, its reader's lines as body; the reader in `frame-gather.js` becomes `p.report(part)`. A read with an effect stays the host's. The Clocks stay read through the pane's override (`page.js:2009-2018`) until step 6 (shell-02). Proof: the tape (`meters.frame`'s reports, field for field, before and after); the GL tape for GL painters; frames; units.

**Z `meters-close`** (`plan/meters-close`), after P. Owns `src/frame-gather.js`, `src/meters.js`, `src/frame-report.js`, `test/frame-report.test.js`. The legacy readers go; a painter in `PAINTERS` without `report` fails `npm test`, and those still read by adapter are listed (the list may only shrink); the feed's branches by painter become reads of the part where the tape shows no value moving. Proof: tape, frames, units; then the integrator's `by-case --tighten`. Done when: the meters' host names no painter.

### Wave 4, which may be put off; still the refactor

- **Lk `meter-looks`:** `page-meter.js` into `meter-line.js` and `meter-looks.js`, word for word; `createPageMeter` a façade with the same returns. Proof: tape, frames, units.
- **Lv `meter-levers`:** the looks' cadences by device (`page-meter.js:386-437`, `:586`; `page-fidelity.js:769-788`) as `src/plan-meters.js`, in the levers' words and proofs.

## 3. Who holds what

| File | Meters lane | Also held by | Meters may start |
|---|---|---|---|
| T's and E0's new files | T, E0 | nobody | now |
| `page-fidelity.js` | R, then H | `loop-meters` (wave 1); `telemetry-audit` (paused, 4 lines); r2's readers (not begun) | after `loop-meters` lands; r2 after H |
| `skip-log.js` | E1, then E2 | `loop-meters`; `telemetry-audit` (30 lines) | after `loop-meters` |
| `skip-log-format.js` | E2 | `loop-meters` | after `loop-meters` |
| `frame-report.js`, `frame-gather.js`, `meters.js`, `episode-fields.js` | R, E1, H, E2, Z | nobody | with their lane |
| `page-meter.js` | Lk | nobody | after Z |
| `unfoldview.js`, `zipview.js` | P | `guest-views` (wave 1) | after it |
| `gl3.js` | P | `globe-and-surface` (wave 1), `page-loop-governor-leftovers` (wave 2) | after both |
| `waves-gl.js` | P | `clocks-waves` (wave 1), `waves-shaders` (wave 2) | after both |
| `fluid-gl.js`, `fluid-loop.js` | P | levers A, F and their Z; `fluid` (wave 2) | after all |
| `chain-gl.js` | P | `chain-weave` (wave 1), `disc-painters` (wave 2) | after both |
| `disc.js` | P | r3 (`D.draw`), `disc-painters` (wave 2) | after both |

No meters lane writes `clocks-view.js`, `page.js`, `page-loop.js`, `plan-pattern.js`, `governor.js`, the reducers, golden frames' files or `tools/build.mjs`.

Side by side: T and E0 with everything; R with E1; H with E2; P's commits with one another. When `telemetry-audit` resumes, it rebases onto E2.

## 4. What stays where it is

Every rule (skip account, pacer, pop and ghost thresholds, `exposure.js`, `ghost-model.js`, `fidelity-math.js`, governor). The episode on the wire (names, doubled pairs, order, `METRIC_VERSION`, device keys) and the collector. `page-api.js`'s `sync.get()`, `blurInfo()`, `lodState()`, `renderPath()`, which the checks and golden frames read. `page-loop.js:1362-1364`'s `blurNow` and the host's answers to "is it moving" (r2's, r3's). `isMobileFidelityDevice` (`plan/pattern` reads it). `governor.sample`, `perf.js`, `skip-log-capture.js`, the transport.

## 5. The risks, and how each would be seen

1. **A read with an effect moved or doubled** (`governor.snapshot()` can switch the level): the twin's watch; the tape's tier events.
2. **Order is behaviour** (`onPop` fires inside a look; the logger reads the grade then): the tape's nesting.
3. **The entry's bytes**: E0; the tapes' episodes.
4. **A tape sees only what its frames hold** (in the end architect's trial a spoiled `LATE_SHARE` of `skip-account.js` passed): `--spoil`'s survivors; the plants.
5. **A report filed at draw differs from the host's read after it**: P's tape, report by report.
6. **Chromium on a stepped clock**, no WebKit timing, no card: replayed as WebKit; what only a device says is named not tried.
7. **The logger's own timers**: the tape owns them; a miss cuts an episode elsewhere.
8. **Cost**: `tools/perf/stepped-cost.mjs` on two cells, reported, not a gate.

## 6. Seen, left as it is

A fluid shutter that reports no taps counts 8, the Ripples' and the pane's 0 (`page-fidelity.js:630-632`). `fboPasses` is rounded at the end, `shutTaps` first. Every pop tells the logger twice (`page-meter.js:141`, and `:257` or `page-fidelity.js:720`). `govSnap.isPhone` does not exist (`:165`). `page-meter.js:290`'s disc flag can be overwritten by the spreads at `:305`, `:358`. The ball's frames are named `2d-blur` (mr-05); `PRINT_EDGES` knows 7 prints. The Clocks' loop (`clocks-view.js:1500`) and the colouring's (`tc-over.js:414`) tell no meter (mr-06). The card's error check can never run (`page-meter.js:513`, mr-12). `skip-log-capture.js` imports `round1OrNull` unused. The take-outs' list of text tests names one reader of `page-fidelity.js`; there are five.

## 7. After the refactor

**Cut out, each a change:** an episode that names its painter (a new field, r4's last "done when"); r5's canaries and the two loops filing reports; every oddity of section 6; golden frames reading the report.

**The fixes that wait, each then one place:** mr-01 and mr-07, `vsync.js` and a row; mr-02 and mr-05, the ball's `report()`; mr-03, mr-10 and mr-12, the looks; mr-04, a span round `meters.frame`; mr-06, two `report` calls; mr-11, `createEpisode`. mr-08 (`loop.js`) and mr-09 (`play-controller.js`) are not the meters'. The reducers' rules by print and chart wait for r2's `plan-print.js` and `plan-chart.js`.

## 8. Checked, read, not read

Checked by script; all hold: `afterFrameFidelity`'s 318 lines; the host's 36 `let`s, 18 `prev*`; the lines quoted in it; the logger's 121 `let`s (17, 22, 37); `shutTaps`' four places; the five tap sites; `:571`; the entry's 79 keys and 6 spreads (the end's 115 not recounted); the cause classifiers, one text but for names, alike on 8,454 events; the double pop; `:305`, `:358`; mr-12; `snapshot()` → `maybeProbeGl()`, no `isPhone`; every painter line quoted; the five text tests; nothing outside `src/` imports `skip-log-format.js`; golden frames' facts come through `window.orbiflow`; `plan/pattern` leaves `afterFrame` alone.

Read: the brief, both proposals, `spec.md`, `takeout/lanes.md`, `page-fidelity.js:137-915`, `meters-readbacks.md:61-160`, the report's section 5 and r1 to r4. Not read: the inventories, `skip-log-capture.js` and the collector beyond grep, the end architect's scripts. No browser, build or unit suite ran.

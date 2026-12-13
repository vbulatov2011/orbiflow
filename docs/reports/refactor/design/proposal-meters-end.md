# One frame report: the simplest end

*Architect's proposal for the meters and the telemetry, Sun 13 Dec 2026. Line numbers are main's at `791c7f8`. Nothing in the repository was changed.*

## 1. The claim

The meters are reducers already: `vsync.js`, `fidelity.js`, `latency.js` and `skip-log.js` take calls, a clock and answers; what is tangled is the host between them and the painters (`afterFrameFidelity`: 318 lines, 114 reads of the page, 25 members of the painters' objects, 38 calls into the meters and the log) and the logger's 121 variables. So the end is three small pure modules, one record of a drawn frame, one door to the meters and one table of an episode's fields, and no meter's rule is rewritten to reach it. After it a painter is one `report()`, a field is one row, and a meter is mended in its own file against a tape, in Node, in a second.

## 2. The modules

| Module | Exports | What it is |
|---|---|---|
| `src/frame-report.js` (new, imports nothing) | `FRAME` (each field, its default), `PAINTERS`, `exposureOf(r)`, `levelOf(r)` | The record. The loop's: `t, pace, pane, phase`. `view`. Who drew: `painter, canvas, target`. Exposure: `shutter` and `over` (a second layer's), each `{ on, taps, passes, jitter, steps }`; `outside` (marks, names). `level` (`ppt, simPpt, scale, reduced, source`). `moved`. `card`. `changes` |
| each painter | `report(r)` | What it drew last. The pane hands on to the painter that drew, the fluid's loop to the fluid or the Ripples; the Clocks add `over`; the stage, Unfold and Zip file their own |
| `src/meters.js` (new; pure but for `env`: clock, storage, send) | `createMeters(env)` → `beat, handed, frame(report), ended, shown, screen, look(pixels, report), still, rest, reset, read(), seal(reason)` | The monitor, the tracker, the latency meter and the episode, made and wired in one place; `frame` is today's feed |
| `src/episode-fields.js` (new, pure) | `FIELDS`, `OVER`, `createEpisode()`, `storedForm()` | A row: the names in the episode, where it is read (`frame.card.shutTaps`, `sync.skips`, `view.sig`), how summed, how printed, whether storage keeps it |
| `src/plan-meters.js` (new; the spec's kind) | `LEVERS`: the tracker's rules by print and chart, the looks' cadences by device | `plan-space` lists them |
| `src/meter-line.js`, `src/meter-looks.js` | the line from `read()`; when and how the picture is looked at, by `report.canvas` | `page-meter.js`, in two |
| `tools/meter-tape.mjs` | `--record --replay --compare --spoil` | the proof |

**May still know.** A painter: what it drew, its shutter, scale, target, its card's monitor; no meter, episode or other painter. The loop: that a pane drew. A meter: the report, the events' times, its own state; no DOM, no painter's name (the tracker keeps its GPU readback; its bytes are taped as they come back). The logger: when an episode is sealed, the gestures, the transport; no field's name.

## 3. Three examples

**A painter: four shapes of one record.** Today, `src/page-fidelity.js:628, :630, :661`:

```js
const bInfo = (paneBridge.on && pane?.state().glInfo) ? pane.state().glInfo : (wBlur || disc.blurInfo?.());
const fluidTaps = flStats ? (flStats.flowTaps?.effective || flStats.flowTaps?.n2 || flStats.shut?.taps || 8) : (wBlur ? (wBlur.effectiveTaps || wBlur.blurTaps || wStats?.shutTaps || 0) : 0);
blurTaps: (fstate.fluidShutNow || wBlur) ? fluidTaps : (bInfo ? (bInfo.effectiveTaps || bInfo.blurTaps || 0) : 0),
```

After: each painter files `r.shutter = { on, taps, passes, jitter, steps }` with its own defaults; `meters.js` says `fidelity.sampleGhosting({ …, ...exposureOf(r) })`.

**A field: one row.** Today, `src/skip-log.js:111, :662, :735` (put back at `:770`):

```js
let epCuspCount = 0, epBloomLevels = 0, epShutTaps = 0, epRenderW = 0, epRenderH = 0, …
if (Number.isFinite(Number(gm.shutTaps)) && Number(gm.shutTaps) >= 0) epShutTaps = Math.max(epShutTaps, Math.round(Number(gm.shutTaps)));
cuspCount: epCuspCount, bloomLevels: epBloomLevels, shutTaps: epShutTaps,
```

After: `[['gpuMetrics.shutTaps'], 'frame.card.shutTaps', 'max, whole', asIs],`. Of an episode's 115 top names, by my reading: 51 stand as they are at the flush, 31 are counts or extremes since the episode before, 14 the session's, 9 lists, 3 the start, 7 built from several (those keep a builder, named in the row).

**A meter: a stream.** Today, `src/page-fidelity.js:597, :654, :825`, three of the 38:

```js
if (activeDraw) { recordFrame('pattern', t, ctx.pace); lastActiveAt = t; idleTicks = 0; }
const ghostRes = fidelity.sampleGhosting({ stepPx: ghostStepPx, zoomPx: camMotion.zoomPx, t, … });
skipLog?.noteFrameRendered?.(gpuMFrame, { pane: 'pattern', ...seqMeta });
```

After: `meters.frame(pane.report(r))` on the page; `for (const [k, a] of tape) meters[k](...a)` in Node.

## 4. The lanes

- **T, the tape.** Owns the tool, `tools/lib/meter-tape.mjs`, `test/meter-tape.test.js`, and five lines of tap: where each of the four is made (`page-meter.js:89, :119, :135`, `page-fidelity.js:921`) and at the tracker's GL pipe (`fidelity.js:212`). The tap is inert unless a tool sets it; it writes every call into the four, the clocks they read, the answers and timers they get, nested as called. Plants on the stepped clock: a late beat, a handover 4, 9 and 14 ms late, a drawing of 22 ms.
- **R, the record.** Owns `frame-report.js`, `frame-gather.js`, `meters.js`, `page-fidelity.js`, `page-meter.js`. `afterFrameFidelity` (:586-903) and `recordFrame` (:331) are cut word for word into gather (every read of a painter, a function a painter: `p.report ? p.report(r) : legacy.p(r)`) and feed (every call into a meter, in today's order). The record is kept, not made, each frame. About 700 lines, 39 sites; the 76 lines that name a painter or a print's family then stand in two files, reads apart from calls.
- **E, the episode.** Owns `episode-fields.js`, `skip-log.js`, `skip-log-format.js`. Step 1: the sums (:491-775) and flush's building (:1119-1391) leave the logger as they stand, as `seal(s)`: 121 variables, about 700 lines. Step 2, in that pure file only: rows, a group a commit. `normalizeCause` and `classifySyncCause` are one text (compared): one stays.
- **L, the levers.** Owns `plan-meters.js`, `test/legacy/plan-meters.mjs`, `fidelity.js`, `fidelity-math.js`, `ghost-model.js`. The spec's move, about 24 sites: the answers to "moves by itself", the Scrolls' shutter, the fluid's pop channels, the disc's and the half-plane's rules, `PRINT_EDGES`; odd ones as found.
- **H, the host.** Owns `page-meter.js`, `meter-line.js`, `meter-looks.js`, and `plan-meters.js` after L. The line apart from the looks, about 700 lines; the looks' four cadences by device as levers.
- **P, the painters.** Pane: `disc.js`, `chain-gl.js`, `domain-gl.js`, `sphere-gl.js`. Fluid: `fluid-gl.js`, `waves-gl.js`, `fluid-loop.js`. 3D: `gl3.js`, `unfoldview.js`, `zipview.js`. Clocks: `clocks-view.js`. Each adds `report()`, and `frame-gather.js` takes it with no edit: 25 members read by name become four functions.
- **Z, the close.** Owns `frame-gather.js`, `meters.js`, `test/frame-report.test.js`. Legacy adapters out; a name of `PAINTERS` without `report` fails; the feed's branches by painter become reads of what the report offers; `by-case --tighten`.

## 5. The proof of each lane

All on the M5; counts on `Checks:`.

- **T**: two records of one build on the stepped clock are one text. A tape replayed in Node reads what its browser read at the end: `sync.get()`, `fidelity.get()`, every episode, field for field. `--spoil` (plan-mutate's way, over `vsync.js`, `skip-account.js`, `fidelity.js`, `skip-log-format.js`): a copy that still compares names a tape that is missing. Tapes: the golden sample in four classes with the plants; live Chromium and Playwright's WebKit (Play ×16 on `∗532`'s globe, the Jets of `3333`, a drag in the half-plane).
- **R**, **H**: the recorded stream: base's and lane's stepped tapes, no line differing. Golden frames, the sample, four classes, facts counted: none differ. The unit suite: the reference's failures and no other.
- **E**: in Node, every tape through base's and lane's logger: each sealed episode and stored form the same text. `test/skip-log.test.js` unedited. Step 2 adds: every name of a sealed episode has a row.
- **L**: the spec's proof 1 (legacy cut from git, the grid, `plan-mutate`); the tapes through both trackers.
- **P**: a twin in the stepped browser: adapter and `report()` each fill a record every frame, compared; the fluid and the Ripples also on `tools/plan-tape.mjs`. Golden frames and tapes as R.
- **Z**: both feeds are pure: every tape through each, in Node. The census falls; `npm run gate`.

## 6. The order

0. **T**, alone, pushed: every lane's base. **The first landing is T, then R**: after R the meters are fed from one record, and a tape is the calls of `meters`.
1. **R**, **E** step 1 and **L** side by side: no file shared.
2. **H** and **E** step 2; **P** as files come free: `unfoldview.js` and `zipview.js` now, the rest after the levers wave and r3's owner.
3. **Z**.

R leaves `page-loop.js` alone: `afterFrameFidelity` keeps its name and arguments. With r2, `r.moved` is the frame state; with r3, `r.plan`.

## 7. Left where it is

- Every rule: the skip account, the pacer, the pop and ghost thresholds, `exposure.js`, the governor.
- The episode on the wire: every name, both of each doubled pair, their order, `METRIC_VERSION`, the device keys. The collector (9,906 lines, columns of its own).
- `page-api.js`'s `sync.get()`, `blurInfo()`, `lodState()`, `renderPath()`: the checks and golden frames read them.
- `page.js:2009-2018`, the Clocks' override of the pane's answers (shell-02's).
- The fixes that wait, each then one place: mr-01, mr-07 `vsync.js` and a row; mr-02, mr-05 the ball's `report()`; mr-03, mr-10, mr-12 `meter-looks.js`; mr-04 a span round `meters.frame`; mr-06 two loops call it; mr-11 the seal.

## 8. The risks

- **Order is behaviour.** A reordered call moves when an episode is cut. Seen: a stepped tape's lines.
- **Reads with effects**: `consumeTransitions()`, `pollGlProbe()`, the two `windowMax` (they leave marks). Gather reads each once, where it is read today. Seen: episodes' ghost and cause fields.
- **A read in mid-call.** `onPop` fires inside `sampleCanvasPixels` before the anomalies are judged, and the logger reads the grade then: hence the nesting. A record with a method (`card._readSamplesSince`, `skip-log.js:571`) does not pass through JSON: its answers are taped. Seen: T's replay against its browser.
- **A tape sees what its frames hold.** In the trial one spoiled constant of three passed. Seen: `--spoil`'s survivors.
- **Text-reading tests**: `test/pebbles-3star3.test.js:260`, `skip-log.test.js:2815`, `scrolls-and-black.test.js:168` fail when text moves. Reported; r1's to convert.
- **Adapters that stay.** P waits for others' files. Seen: Z's test lists them.
- **Cost**: the feed must not allocate more than today. Seen: the ruler on `meters.frame`.

## 9. Seen, left as it is

- A shutter that says nothing counts as 8 taps (the fluid) or one jittered pass (`page-fidelity.js:630-632`).
- Every pop tells the logger twice: `page-meter.js:141`, and `:257` or `page-fidelity.js:720`.
- `page-fidelity.js:165`: `govSnap.isPhone` does not exist.
- `page-meter.js:290`: the disc flag is overwritten at `:305` and `:358`.
- The ball's frames are named `2d-blur`; `PRINT_EDGES` knows 7 of 14 prints; `geodesics` in `skip-log-format.js:414`.
- The Clocks' loop (`clocks-view.js:1500`) and the colouring's (`tc-over.js:414`) tell no meter.
- `page-meter.js:513`: the card's error check cannot run.

## Tried, read, not run

In `scratchpad/design/`, seconds of Node each, on the repository's own modules:

- `me_try_exposure.mjs`: today's lines, cut by number, against painters' records and `exposureOf`: 300,000 cells, none differs; a spoiled default, 8,426.
- `me_try_table.mjs`: eleven rows beside the real logger: 39,000 values, none differs.
- `me_try_tape.mjs`: a miniature `createMeters` over the real four, 2,991 made-up frames with faults planted: 12,531 events, 1.9 KiB a frame; replayed from its text, the monitor's state, the tracker's and nine episodes of 913 values are the same text, at 40,000 events a second. Spoiled `GRACE_FRAMES` and `LATE_SHARE` of `vsync.js` were seen; `skip-account.js`'s `LATE_SHARE` was not.

Read whole: the twelve meter files, the report's sections 3 to 7, `meters-readbacks.md`, the spec and its three proposals, the meters' inventory. In part: the painters' answers, `skip-log-capture.js`, the collector, `plan-pattern.js`. Not run: a browser, the unit suite, a build, a device.

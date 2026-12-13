# One frame report, in the smallest safe steps

*An architect's proposal for r4, Sun 13 Dec 2026, at `791c7f8`. The repository is unchanged. What was read and tried: section 10.*

## 1. The claim

What the meters ask each painter by name becomes one record of the frame, `src/frame-report.js`: first the host's own lines, moved there as they stand; then each painter writing its part when it draws. An episode's fields become rows of one table (name, read from, summed how, printed how), a group of fields a commit. Before either, a tape of the meters' doors, recorded with no line of `src/` changed and replayed in Node in under a second, holds every step to the same calls, counts and episodes.

## 2. The modules

| Module | Exports | Its body |
|---|---|---|
| `src/frame-report.js` | `createFrameReport()`: one record kept between frames, `{ t, pace, pattern, surface }`; a part is `{ by, exposure: { active, taps, passes, jitter, steps }, detail: { scale, ppt, simPpt, why }, sharp, card, moved }`. Its readers of today: `readExposure`, `exposureOf`, `sharpLayers`, `cardOf`, `detailOf`, `surfacePart`, `chartFlags`. `REPORT`: each field's `from` and `odd` | lines of `page-fidelity.js`, cut at `BASE` |
| `src/frame-watch.js` | `detailNext`, `spinNext`, `streakNext`: `(prev, part)` gives the next memory and what to tell the meters | the host's memory: 18 `prev*` of its 36 `let`s |
| `src/episode-fields.js` | `FIELDS` (the rows), `SUMS` (since the last episode, most, last, ever, worst, list), `ENTRY_ORDER` | `skip-log.js`'s 121 `let`s (lines 82–131), a group at a time |
| `tools/meter-tape.mjs` | `--record` (golden frames' cells, stepped Chromium), `--replay <tape> --src <tree>`, `--compare` | new |

Words as the spec's: `BASE`, `from`, the old text as body, `Next`, `odd`, re-exports.

**What each part may still know.** A painter: what it drew, in the report's words; no meter, no episode. The host (`page-fidelity.js`, `page-meter.js`): the report's fields and, after M3, no painter's name. The reducers (`fidelity.js`, `vsync.js`, `skip-account.js`) stay as they are: their times are arguments, or one clock that a tape sets. `skip-log.js`: when an episode ends, and transport; no field's name.

## 3. Three examples

**A meter's read.** Today the ghost count's exposure is put together from four shapes, by the painter's name (`src/page-fidelity.js:628-630, 661`):

```js
const bInfo = (paneBridge.on && pane?.state().glInfo) ? pane.state().glInfo : (wBlur || disc.blurInfo?.());
const flStats = (!isWavesFrame && fstate.fluidShutNow && fluid.stats) ? fluid.stats() : null;
const fluidTaps = flStats ? (flStats.flowTaps?.effective || flStats.flowTaps?.n2 || flStats.shut?.taps || 8) : (wBlur ? (wBlur.effectiveTaps || wBlur.blurTaps || wStats?.shutTaps || 0) : 0);
blurTaps: (fstate.fluidShutNow || wBlur) ? fluidTaps : (bInfo ? (bInfo.effectiveTaps || bInfo.blurTaps || 0) : 0),
```

After M1 the host says `const ex = exposureOf(readExposure(env), blurNow);` and `blurTaps: ex.taps`. After M3 each painter writes `part.exposure`, and `readExposure` goes.

**A field of telemetry.** `shutTaps` stands in four places of `src/skip-log.js`: declared `:111`, summed `:662`, printed `:735`, reset `:770`:

```js
if (Number.isFinite(Number(gm.shutTaps)) && Number(gm.shutTaps) >= 0) epShutTaps = Math.max(epShutTaps, Math.round(Number(gm.shutTaps)));
```

After: one row, `['shutTaps', 'card.shutTaps', 'most, whole']`.

**A painter.** The Clocks tell the meters of their shutter by replacing two of the pane's methods from outside (`src/page.js:2010-2018`):

```js
disc.blurInfo = () => { const b = info.call(disc), taps = clocksView.shuttered(); if (!taps) return b; … };
disc.renderPath = () => (clocksView.shuttered() ? '2d-blur' : way.call(disc));
```

A new painter must also be taught to `activeGpuMetrics` (`page-fidelity.js:394-438`), the marks' rule (`:652`), `lodState` (`disc.js:1215-1260`) and the probe's canvas (`page-meter.js:322-329`). After M3: `clocksView.report(part)`, the same numbers, one function.

## 4. The lanes

A lane holds the files named, its test and its `test/legacy/` file, and nothing else.

**M0, instruments: no file of `src/`.**
- **T, the tape.** `tools/meter-tape.mjs`, `tools/lib/meter-tape.mjs`, `test/meter-tape.test.js`. It builds a copy of the tree with `fidelity.js`, `vsync.js`, `latency.js`, `skip-log.js` and `page-fidelity.js` wrapped (in Node: `module.registerHooks`), and records, nested as they happened, every call on a reducer, the logger and the governor, each callback into the host, and each question asked of the page.
- **E0, the entry's pin.** `test/episode-entry.test.js` and its fixture: a scripted run's episodes byte for byte, and the entry's keys in order.

**M1.**
- **R, the readers.** `src/frame-report.js`, `src/page-fidelity.js`. Lines 21-135 (standing alone: moved whole, re-exported), 252-295, 386-438, 486-491, 502-525, 626-633, 637-653, 681-692 and their copies at 799 and 876: about 280 lines, 11 of that file's 21 inventory sites. The host calls each reader where its lines stood, under the same condition.
- **E1, the card's fields.** `src/episode-fields.js`, `src/skip-log.js`. Eleven fields named four times each (`:110-111`, `:654-664`, `:715-739`, `:770-771`) become 11 rows and 5 ways of summing; then the other 26 `ep*`.

**M2.**
- **H, the host's memory.** `src/frame-watch.js`, `src/page-fidelity.js`. Lines 297-329, 533-583, 592-602, 694-698, 843-868: about 130. `afterFrameFidelity`, 318 lines, keeps the wiring.
- **E2, the entry.** `src/episode-fields.js`, `src/skip-log.js`, `src/skip-log-format.js`. A group a commit: the meters' totals since the last episode (17 `lastReported*`), the worst-ofs (22 `episode*`), the 30 fields `formatFidelityAndDiagnostics` shares; last the entry (`skip-log.js:1369-1391`: about 83 named keys, 6 spreads) and the stored copy (`skip-log-format.js:385-412`), both from the rows.

**M3, once r2, r3 and the levers have left the painters' files: one lane, a commit a painter, through each file's owner.**
- **P.** `disc.js:1210-1267`, `chain-gl.js:1671-1682`, `waves-gl.js:1191-1192`, `fluid-gl.js:272-280`, `clocks-view.js:1559-1564`, `gl3.js:1491`, `render3d.js`, `page.js:1994-2018` and its three `recordFrame` calls (`:317`, `:846`, `:934`), `page-loop.js:1362-1364` and its two copies, `page-meter.js:322-329`. Each painter fills its part as it draws; its reader in `frame-report.js`, and the host's call of it, go.
- **G**, after P. `tools/lib/golden.mjs`: the frames' facts come from the report.

## 5. The proof of each lane

- **T**: its own test. A scripted host replays with no difference; three spoiled replays are each named at their first call; two recordings of one build are one tape.
- **R, H**: (1) the function: `tools/lib/plan-proof.mjs` cuts the old lines from `git show <BASE>`; old against new over seeded cells, with a watch that no painter is asked oftener; `tools/plan-mutate.mjs` on the new file. (2) The tape before and after: the host's calls on the reducers and the governor, call for call. (3) The unit suite, no test edited.
- **E1, E2**: the function (old lines beside the rows, over seeded streams); E0's bytes; the tape's episodes, field for field and in key order; the collector's own tests fed those episodes.
- **P**: the tape (the host's questions gone, the reducers' calls the same); golden frames `--compare`: no frame, no fact; `tools/plan-tape.mjs` for the GL painters.
- **G**: golden records: the same facts on every cell.

## 6. The order

M0 now, beside step 0 and the levers' wave: it shares no file with them. M1: R beside E1. M2: H beside E2. M3 after r3, then the census: the host names no painter. Through M1 and M2 `page-fidelity.js` has one owner: the device lane's sites there (`:161-173`) and r2's flags come before or after.

Each fix that waits then has one place: mr-02, mr-05 and mr-06 are a painter's `report`; mr-01, mr-04 and mr-07 a reducer and a row; mr-03 the report's canvas.

## 7. Left where it is

- The reducers' rules by print and chart (`fidelity.js` 19 sites, `fidelity-math.js` 12, `vsync.js` 7): one place each already; their tables wait for `plan-print.js` and `plan-chart.js`.
- `page-meter.js` until M3: the line, when a look is taken, the sync monitor's host.
- The host's own answers to "is it moving" (`:182-188`, `:223-226`, `:609`, `:764-768`, `:995-999`): r2's record replaces them.
- Rules by device (`:770-788`, `page-meter.js:390-392`, `:586`): the levers'.
- `governor.sample` where it stands; `perf.js`; `skip-log-capture.js`; the transport; the collector and its own list of fields; every field an episode states twice.

## 8. The risks, and how each would be seen

1. **A painter asked at another moment, or oftener.** One read has an effect: `governor.snapshot()` may set the level when it first finds the card (`governor.js:343-357`; asked at `page-fidelity.js:164`). The twin's watch; the tape's list of the host's questions.
2. **An episode's key order or a doubled field changes**, and the collector misreads. E0's bytes; the collector's tests.
3. **A callback reaches the logger at another point of a call** (a pop inside a look). The tape is nested: a callback or question that comes elsewhere is the first difference.
4. **The tape is Chromium on a stepped clock**: no WebKit timing, no GPU timer, no card. The browser's kind is the tape's input: old and new are replayed as WebKit too. What only a device says is not tried.
5. **The logger acts by itself**, on timers and pointer events. The tape owns the timers and records the events; a miss shows at the first episode, cut elsewhere.
6. **Tests import these names from `page-fidelity.js` or read its text** (`fidelity.test.js:2926`, `pebbles-3star3.test.js:258`, `skip-log.test.js:2815`). Re-exports stay; a text test that fails is reported, not edited.
7. **Cost.** The record is kept between frames; `tools/perf/stepped-cost.mjs` on two cells, base and lane.

## 9. Seen, left as it is

- `normalizeCause` (`skip-log-format.js:193-233`) is `classifySyncCause` (`vsync.js:65-105`) written twice: the same 41 lines but for one name.
- A fluid shutter that says no taps is taken for 8; the Ripples' and the pane's for 0.
- Two maxima among the card's sums: `fboPasses` the largest value, rounded at the end; `shutTaps` the largest rounded value.
- The check for a card's error can never run (`page-meter.js:513`, mr-12). The ball is reported as `2d-blur` (mr-05); the Clocks' own loop and the colouring's tell no meter (mr-06).
- The inventory's fourteen entries stand as found (`meters.json`, `deadOrContradictory`): among them five answers to "a print that moves by itself".

## 10. Read, not read, tried

Read whole: `page-fidelity.js`, `page-meter.js`, `fidelity.js`, `vsync.js`, `skip-log.js`, `skip-log-format.js`, `exposure.js`, `ghost-model.js`, the meters' inventory, `spec.md`, the three proposals, `meters-readbacks.md`, the report's sections 3 to 5 and r1 to r7. In part: `skip-account.js`, `fidelity-math.js`, `page-loop.js` (`afterFrame`), the painters' reporting lines, the take-outs' items for these files. By their exports only: `skip-log-capture.js`, `gpu-monitor.js`, `canvas-probe.js`, `perf.js`. Not read: the meter rows of the `page` and `pane` inventories; the collector beyond one field's path. No browser, build or unit suite ran.

Tried, in `scratchpad/design/meters-steps/`, in Node:

- `tape_try.mjs`: the page's own `createPageFidelity` on stand-ins, 150 frames on a clock the script steps, its four doors recorded through redirected imports. 3,994 entries; replayed into fresh reducers and a fresh logger: 3,770 answers, none differs; the same 5 skips, 2 pops, 40 ghost frames and grade; two episodes, 714 values, none differs, key order kept. Three spoiled replays (one frame's exposure, the browser's kind, one late handover untold) were each named at their first call. 0.6 s. The first replay failed on a question the logger asks while it is made: the nesting found it.
- `twin_exposure.mjs`: lines 626-671 cut from git, beside `exposureOf` and `sharpLayers`, 300,000 seeded cells: none differs, no painter asked oftener; two spoiled copies differ in 17,063 and 4,114.
- `twin_fields.mjs`: the card's eleven fields as rows, 60,000 episodes: none differs; a spoiled row, 37,021.

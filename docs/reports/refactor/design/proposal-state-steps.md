# The page's state and the frame's state, in the smallest safe steps (state / steps)

*Sun 13 Dec 2026, main `791c7f8`. Built on the cut-off architect's trials, each re-run here against main
(`S/design/state-steps2/`); only what re-ran is given.*

## 1. The claim

Every binding of `page.js` that another module reads or writes (76 of its 103 `let`s) moves, by a tool and not by
hand, into seven sealed records of one object `page` (view, hand, choice, figure, layout, pane, parts). Each receiving
file then reads `page.hand.glide` where it called `getGlide()`, one file a lane, and the dead getter and setter keys
leave the bags last. The frame's state grows from the `fstate` record that already exists: the loop's own answers to "is
the picture moving?" move word for word into plain stages that write named fields, so each form is answered once, at
its old moment, and every later reader reads that field. No form is merged on the way.

## 2. Modules and exports

| Module | Exports | Holds |
|---|---|---|
| `src/page-state.js` (new) | `createPageState()` | seven `Object.seal`ed records frozen in one object; a new piece of state is one field |
| `src/plan-frame-state.js` (new; `plan-*` so the census counts it) | `createFrameState()`, `frameGate(page, live, lodGov, out)`, `frameAfterStep(…)`, `frameFluidHand(…)`, `frameEnd(…)`, `frameKeepGoing(…)` | `fstate`'s 21 fields moved whole, plus about 20 named answers; the stages' bodies are the old lines |
| `tools/page-tape.mjs`, `tools/lib/page-tape.mjs` | the page's loop in Node on recording stand-ins; `--against <commit>` | the proof of this design |
| `tools/state-move.mjs`, `tools/lib/state-move.mjs` | the mover: `page` mode and `reader <file> <factory…>` mode, each with `--check` | the move as a program |
| `tools/state-census.mjs` | names handed to each `create*`, getter and setter keys of one binding, keys no receiver reads | a ratchet that may only fall |

A stage is a plain function, not a generator. `live` holds the pane's, Play's and the fluid's questions, built once, and
the old `||` and `&&` keep the order of asking and the short cuts. No allocation is added to a frame. A test's `live`
answers from a table and records each question.

A part may still know its own memory, the `page` record, and the page's functions that do work (`ensureGeoFresh`,
`fluidy`, `isDark`: 31 of `createPageLoop`'s names), which stay names.

## 3. Three examples

**The bag** (`src/page.js:1449`, `:1462`, `:1463`):
```js
getModel: () => m, getFeats: () => feats, getFeatAt: () => featAt, getPrint: () => print,
getSc: () => sc, setSc: (v) => { sc = v; }, getScStale: () => scStale, setScStale: (v) => { scStale = v; },
getDirty2: () => dirty2, setDirty2: (v) => { dirty2 = v; }, getDirty3: () => dirty3, setDirty3: (v) => { dirty3 = v; },
```
After `records`: `getModel: () => page.view.m`, …, and `page` added to the bag. After `read-loop`, `page-loop.js` reads
`page.view.m` and writes `page.pane.dirty2 = false`. After `bags`, the keys are gone. `createPageLoop` falls from 109
names to 53: `page`, 14 parts, 31 functions that do work, and 7 others.

**The gate** (`src/page-loop.js:1312`, `:1316`, `:1321`):
```js
const patAnim = getPhases().length > 0 || !!getGlide() || !!playCtrl.getPlay() || disc.moving() || disc.holding() || !!getPendingSlide() || fluidRunning;
const needRestSnap = !patAnim && (lastFrameBlurred || lastFrameReproj);
const isAutonomous = !getPendingSlide() && (!!getGlide() || !!playCtrl.getPlay() || disc.isAutonomous() || (surfActive && st3.autonomous)) && !disc.hasHand();
```
After: `frameGate(page, live, lodGov, fstate)` with the same text, `getGlide()` read as `page.hand.glide` and
`disc.moving()` asked as `live.moving()`. It writes `fstate.patAnim`, `fluidDirty`, `patDirty`, `needRestSnap`,
`surfActive`, `surfWant`, `isAutonomous` and `hasRealWork`, and `beforeFrame` reads them back as consts.

**After the hand's step** (`src/page-loop.js:1498-1500`):
```js
fstate.keepMoving = phases.length > 0 || gliding || swiping || playing;
const heldGrace = disc.holding() && (performance.now() - getMovedAt() < 48);
fstate.restSnap = !didMove && !fstate.zoomChanged && !heldGrace && (lastFrameBlurred || lastFrameReproj || lodGov.justRestored);
```
After: `frameAfterStep`, `heldGrace` a field too, the clock read where it is now and handed in. The meters already read
`fstate.restSnap` (`page-fidelity.js:186`, `:561`); they gain the loop's own `heldGrace` and `patAnim`.

Not "once at the frame's start": the gate asks `disc.moving()` before `input.step` (`:1312`), draw2 again after (`:809`),
and a coast that ends this frame answers differently. `rest :810` takes the frame's `t1`; `:760`, `:1499`, `:1586` read
`performance.now()` there and then. One snapshot would change a timing rule.

## 4. The lanes

Counts are from the mover and its census, re-run here on `791c7f8`.

| Lane | Owns | Does | Moves |
|---|---|---|---|
| `page-tape` | `tools/page-tape.mjs`, `tools/lib/page-tape.mjs`, `test/page-tape.test.js` | every read, write, question, draw and timer in order, over 43 frames (rest, drag, coast, Play, slider, zoom) | nothing in `src/` |
| `state-move` | `tools/state-move.mjs`, `tools/lib/state-move.mjs`, `tools/state-census.mjs`, their tests and baseline | the trials' `move-page`, `move-reader`, `scope`, `state_count` as tools; a parser in `devDependencies` (the trials used Node's internal acorn) | nothing in `src/` |
| `records` | `src/page.js`, `src/page-state.js`, the tests that pin a rewritten line of `page.js` | 76 bindings into seven records; `let x = v` becomes `page.rec.x = v` where it stood; `page` joins each of the 28 bags | 1,378 references, 286 writes, 36 declarations |
| `frame-gate` | `src/page-loop.js`, `src/plan-frame-state.js`, its test, `test/legacy/frame-state.mjs` | a commit each: `fstate` moved whole; the gate `:1311-1322`; after the step `:1498-1500`; the fluid's hand `:1540-1553`; the end `:1373`, `:1382`; draw2 stores planPhase's `movingOverlay`, `rest` | about 30 lines |
| `read-loop` | `src/page-loop.js` | getters and setters (here 41 and 16) become field reads and writes | 115 reads, 47 writes |
| `read-input` | `src/page-ui-input.js` | five factories, 15 and 13 | 44 reads, 22 writes |
| `read-api` | `src/page-api.js` | 20 and 2 | 42 reads, 4 writes |
| `read-scene` | `src/page-scene.js` | 14 | 29 reads |
| `read-play` | `src/play-controller.js` | 8 | 67 reads |
| `read-fidelity` | `src/page-fidelity.js` | 15 and 1; its 3 optional calls, 6 guards, 5 passed on are left | 50 reads |
| `read-fluid-loop` | `src/fluid-loop.js` | 6 | 39 reads |
| `read-small` | `page-pane.js`, `page-views.js`, `page-cards.js`, `clocks-view.js`, `tc-over.js`, `tc-ui.js` | 17 and 1 | 49 reads, 1 write |
| `bags` | `src/page.js` | every key no receiver reads leaves its bag; the census baseline is tightened | about 170 keys of 737 |

`disc.js` and `gl3.js` each take one getter that is never called plainly. They are left.

## 5. The proof of each lane

- **`page-tape`**: the same tape twice on one tree; a copy with two reads swapped differs (the trial: at line 11 of
  5,424, over 43 frames).
- **`state-move`**: the trials' checks as tests: the output parses; un-moving gives the old text (1,454 places); no
  moved name is left free; esbuild's renamer as second witness (not installed here). A reader's moved text equals the
  old with exactly the listed calls replaced. The census equals its baseline.
- **`records`**, **every `read-*`**: the mover's `--check`; the unit suite; the page tape against the lane's base (the
  trial: the same, line for line); golden frames `--sample`, four classes, none differing; by-case unchanged.
  `read-fidelity` adds the meters' recorded stream if landed.
- **`frame-gate`**: a twin. `test/legacy/frame-state.mjs` cuts each old line from `git show <BASE>:src/page-loop.js` by
  number and compares it with the stage over the product of its inputs' edges (the trial, re-run: 20 answers, 3,410
  cells, none differing). Then `tools/plan-mutate.mjs`: 153 of 154 spoilings noticed. The survivor (`keepGoing`, `> 0`
  made `> 1`) shows the grid lacks one phase: add that edge. Then the tape (order of asking, clock reads), the units,
  golden `--sample`.
- **`bags`**: the census falls by the keys removed; tape, units, golden `--sample`.

A failed proof stops the lane and is reported, never adjusted.

## 6. Order, wave by wave

- **Wave 0, now**: `page-tape` beside `state-move`; no shared file, `src/` only read.
- **Wave 1**: `records`, after the take-outs' `shell` and `page-loop-governor-leftovers` (they hold `page.js`); beside
  it `frame-gate`, after `plan/pattern` and `page-loop-governor-leftovers` (`page-loop.js`). The mover runs afresh on
  the lane's starting tree, never rebased.
- **Wave 2**, after `records`: the eight `read-*` lanes side by side, each when its file is free:

  | Lane | Waits for |
  |---|---|
  | `read-loop` | `frame-gate` |
  | `read-input` | the take-outs' `shell` and `page-loop-governor-leftovers` |
  | `read-play` | the take-outs' `globe-and-surface` |
  | `read-fidelity` | the meters' lanes on `page-fidelity.js` and the take-outs' `loop-meters` |
  | `read-fluid-loop` | the levers' lane F |
  | `read-small` | the take-outs' `clocks-waves` and `model-tc-pattern`, and the painters' Clocks lane |

  `read-api` and `read-scene` wait on no other lane.
- **Wave 3**: `bags`, after every `read-*` lane it removes keys for. It can land in parts.

A test file that pins the text of two lanes' files is mended by the later lane.

## 7. What is left where it is

- The 27 `let`s no other module touches; the functions that do work (questions, not state).
- Forms asked outside a frame, which cannot read its state: `page-loop.js:403` (governor's rest timer), `:791`, `:1178`
  (warm timers), `page.js:1391` (Play's warm), `:1976` (Clocks' `paneAnimating`), `page-ui-input.js:575`.
- The meters' forms (`page-fidelity.js:186`, `:225`, `:561`, `:568`): the meters' lanes', which may read the new fields.
  draw2's forms: `plan-pattern.js`'s. `shell-08`'s seam (`invalidate2` owning `dirty2`): after.

## 8. Risks

1. **A `let` read before its line ran** threw; a field gives `undefined`. Seen: the mover lists references reachable from
   a closure handed out before the declaration; units, tape.
2. **A sealed record throws on an unlisted field.** Seen: the mover checks every `page.r.f =`; units, tape, golden.
3. **A question asked in another order, or a short cut lost** (`holding()` reads the clock). Seen: the tape, at the
   first line out of place.
4. **Pinned text**: 24 test files read `page.js` as text, 14 `page-loop.js`. Seen: the unit suite; mended in the commit.
5. **Cost**: a closure's slot becomes a load from a fixed-shape record. Seen: stepped cost of the four classes before
   and after; then skips per thousand frames by build in the telemetry.
6. **Branches** (`claude/ui-notes`, `phone-notes`) change `page.js`. Seen: the mover's check fails; re-run the mover,
   never mend by hand.

## 9. Seen, left as it is

- One rest test, three clocks: `t1` at `:810`, `performance.now()` at `:760`, `:1499`, `:1586`.
- `rest :810` equals `restS :760` on every cell, as `:696` equals `:1156`, but each pair reads at different moments: a
  merge needs the twin and the tape.
- The others really part: `patAnim` and `movingOverlay` in 180 of 13,824 states of the hand; `rest` and `restNow` in 32.
- `dirty2` is written through closures handed to 13 factories, `dirty3` to 9; six more bindings from two or three.
- A frame asks `play.getPlay` 6 times, `disc.moving` 4, and reads the clock up to 12 times.
- `page-fidelity.js:335` guards `getFstate` with `typeof`, though it is always handed.

## What I read, what I did not

I read all five task files. In `spec.md` I read sections 1 and 3 and the headings. I scanned `proposal-meters-steps.md`,
`-meters-end.md` and `-painters-end.md` for their claims on the page's files. I read `S/takeout/lanes.md`'s table and the
`shell` lane, and shell-08. I read `page-loop.js` lines 106-140, 305-335, 398-404, 1305-1325, 1372-1400, 1494-1502 and
1578-1590; the bag at `page.js:1446-1473` and lines 1391 and 1976; and `plan-pattern.js`'s exports and questions on
`plan/pattern`.

I re-ran here, against main: `move-page`, `move-reader` on all 15 receiving files, `tape.mjs`, `forms.mjs`, `twin.mjs`,
and my `writers.mjs` and `setters.mjs` over `state_count.json`.

I did not read: the whole of `page.js` or `page-loop.js`, the other page files beyond the mover's counts, the
inventories' JSON, `docs/reports/skips-ghosts-refactors/report.md`, `fixes-that-wait/`, or the other take-out JSON.
I ran no unit suite, build or browser.

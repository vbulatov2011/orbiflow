# The page's state and the frame's state: the spec

*The judge's, Sun 13 Dec 2026, of `proposal-state-steps.md` and `proposal-state-end.md`. Lines are main's at `791c7f8`. Nothing in the repository was changed.*

**What was chosen.** The end's end: six sealed records, one table of fields, a frame record whose answers are named, a census that may only fall. My own order, safer than both: a façade of accessors over today's `let`s first (nothing moves, so never two copies; a `let` read too early still throws); then each receiver reads the record; then the bags lose their keys; the storage moves last. The page behaves as today after every lane, so the work can stop at any wave's end.

## 1. The end state

| Module | Exports | Holds |
|---|---|---|
| `src/page-state.js` (new, imports nothing) | `BASE`, `PAGE`, `createPageState(src?)` | `PAGE`: a frozen row a field, `glide: { rec: 'hand', from: 'src/page.js:158', init: null }`. `createPageState()` gives `page`: sealed records `view`, `choice`, `hand`, `figure`, `layout`, `pane`, frozen together; with `src` (the façade) each field is the accessor `src` has for it (a row without one throws), else its `init`. **A new piece of state is one row.** |
| `src/frame-state.js` (new, imports nothing) | `BASE`, `FRAME_STATE`, `createFrameState()`, `gate`, `afterStep`, `drawn`, `keep` | `fstate`'s 21 fields moved whole (`page-loop.js:311-333`; the meters read these names, three test files build it as a literal), plus sub-records `gate`, `step`, `end`, made once. `FRAME_STATE`: each field's and stage's `from`, each stage's `writes`, and `elsewhere` (§5), every other form of "is the picture moving?" with its home. |
| `tools/page-tape.mjs`, `tools/lib/page-tape.mjs` | `--record`, `--against <commit>` | the loop's proof (§3, T1) |
| `tools/state-move.mjs`, `tools/lib/state-move.mjs`, `tools/state-census.mjs` | modes `facade`, `reader <file>`, `bags`, `store`, `pins`, each with `--check`; the census: names each call hands, getter and setter keys, keys nobody reads, each field's writers | the move as a program; a ratchet |

The fields are split as in the trial (`S/design/state-steps2/out/page-state.js`) without its `parts`: the eight made objects (`disc`, `fluid`, `pageLoop`, five more) stay `let`s handed by name; moving them rewrites 326 references for no state and breaks a pin (`page-ui-camera.test.js:52`). So 68 of the 76 `let`s reached from the bags become fields.

**A stage** is the old lines verbatim, in the levers' words: `function gate(s, ask, out)`, a preamble binding the names the lines leave free (`const { t, lastFrameBlurred, lastFrameReproj, lodGov } = s; const { getPhases, getGlide, …, playCtrl, disc, fluid, stage } = ask;`), the lines, then `out.patAnim = patAnim; …`. `ask` is built once with the loop: the real functions and parts, or recording stand-ins in a test (`afterStep`'s holds `performance`, so its clock is read where it is today). `s` and `out` are records the loop keeps: no allocation is added to a frame.

| Stage | Lines at `791c7f8` | Writes |
|---|---|---|
| `gate` | `beforeFrame` 1311-1322 | `gate.fluidRunning`, `patAnim`, `fluidDirty`, `patDirty`, `needRestSnap`, `st3`, `surfActive`, `surfWant`, `isAutonomous`, `hasRealWork` |
| `afterStep` | `input.step` 1498-1500 | `keepMoving`, `restSnap` (as today), `step.heldGrace` |
| `drawn` | `afterFrame` 1373-1374 | `end.fluidActiveNow`, `end.activeDraw` |
| `keep` | `afterFrame` 1382-1383 | `end.surfKeep`, `end.keepGoing` (`_endInfo.keepGoing` copies it) |

The gate's answers live under `gate.`: `fstate.fluidRunning` and `fstate.animating` exist already, written only in frames that run (`:1356-1357`). Each answer is worked out once, at its old moment, under a name that says the moment.

**At the end** `createPageLoop` takes `page`, its 14 parts, its functions that do work and seven others: 53 names, from 109. The page's own parts (`page-loop.js`, `page-fidelity.js`, `play-controller.js`, `page-scene.js`, `page-api.js`, `page-ui-input.js`, `page-pane.js`, `page-views.js`, `page-cards.js`, `tc-ui.js`) read `page.hand.glide` and write `page.pane.dirty2`. The engines keep their narrow getters (`fluid-loop.js` 6, `clocks-view.js` 2, `tc-over.js` 2, `disc.js` 1, `gl3.js` 1): the review's "pass the settings it needs, without forwarding the page's mutable state". Chart, print and zoom are `page`'s fields, the level the governor's: the frame record copies none, since a copy at the frame's start is read at another moment than today.

## 2. Where each proposal was overruled

- **Both, order:** both move the storage first (1,378 references in one commit). Here it goes last, behind a generated façade: a `let` read too early keeps throwing until then, the readers are proven against today's exact semantics, and two of the three pins it breaks belong to lanes landed by then.
- **The brief, "once at the frame's start":** the code decides. The gate asks `disc.moving()` before `input.step` steps a coast, draw2 after: one early snapshot changes a painter where a coast ends.
- **End, `plan-frame.js`:** the levers' spec keeps that name for r3, the frame *plan*; the report names r2's module `frame-state.js`. It decides nothing about drawing, so it is no `plan-*` file. **End, `FRAME`:** the meters' `frame-report.js` exports one.
- **End, `parts`:** a bag of every object, against the review, and a part could be read before it is made. **End, `page-ask.js`:** kept, as wave 5, so each reader lane makes one kind of change.
- **Both, the fluid's hand (`:1540-1553`) moved:** it stays. `pebbles-3star3.test.js:267-268` pins `movingTouchNow` and `swipingNow` word for word in two take-out lanes' file, and its answers have one reader.
- **Both, draw2's forms in the frame record:** draw2 also runs outside a frame (`page.js:1616`, `page-api.js:53`, `page-loop.js:1243`), so a field would hold another moment's answer. They stay `plan-pattern.js`'s named results, listed in `elsewhere`.
- **Steps, `read-fluid-loop` and the painters in `read-small`:** dropped (the review's line). **Steps' trial, generators:** plain functions over the old text, in the levers' words. **End, hand-kept writers:** computed by the census.

## 3. The lanes

Every commit carries `Checks:` (each count, what no run reached) and `Answers: p-2aaa7589-1213-1046-r2` (one frame state; shell-08). `BASE` is the main commit a lane branches from. **When a proof fails, stop and report the first difference. Never adjust a proof, a tape, a test or a baseline.**

**"The same", by tool.**
- *tape*: the lane's page tape against its `BASE`, line for line: every read and write of page state (by field, through a key or the record), question to a part, clock read, draw with its arguments, and timer, in order, over rest, drag, a coast that ends, Play that stops, a slider, a zoom.
- *mover*: `--check`: un-moving gives `BASE`'s text; no moved name is left free; a reader's text is the old with exactly the listed calls replaced.
- *twin*: `tools/lib/plan-proof.mjs`: the old lines cut by number from `git show <BASE>:`, free names bound to recording stand-ins, beside the stage over the product of every answer's edges (booleans both ways; `phases` 0, 1; `now - movedAt` 47, 48, 49; `lastActiveAt` 0 and recent; `idleTicks` 1, 2, 3). Every written value `===`; the questions heard alike in order and count. Then `tools/plan-mutate.mjs src/frame-state.js`: each spoiling fails, or is listed with its reason.
- *frames*: `tools/golden-frames.mjs --sample`, four classes, against `BASE`: none differ, tolerance 0. *units*: the reference's failures, no other. *census*: its baseline, or lower by what the lane says.

### Wave 0, now: no file of `src/`

**T1 `page-tape`** (`plan/page-tape`). Owns `tools/page-tape.mjs`, `tools/lib/page-tape.mjs`, `test/page-tape.test.js`. Reads `src/page-loop.js`, `src/loop.js`, `src/model.js`; head start `S/design/state-steps2/tape.mjs`. Proof: a tree taped twice is one tape. Three spoiled copies (two reads swapped; a `||` short cut lost; a clock read moved) are each named at their first line. Done when it runs `--against` any commit.

**T2 `state-move`** (`plan/state-move`). Owns the three tools, `tools/lib/state-move.mjs`, `test/state-move.test.js`, `test/state-census.baseline.json`, and `acorn` and `acorn-walk` in `devDependencies` (the trials needed `node --expose-internals`). Head start: `S/design/state-steps2/` (`move-page.cjs`, `move-reader.cjs`, `scope.cjs`), `S/design/state-steps/pins.cjs`. Proof: on `791c7f8`, `store` with the parts left moves 68 with identity true, and `pins` finds the two of §3 S; `--check` fails on three spoiled outputs. Done when the census baseline is committed.

### Wave 1

**F `page-facade`** (`plan/page-facade`), after T2 and the take-outs `shell` and `page-loop-governor-leftovers`. Owns `src/page.js`, `src/page-state.js`, `test/page-state.test.js`.
1. `page-state.js` with `PAGE` for the 68 fields; nothing calls it. Proof: units.
2. `state-move facade` writes `const page = createPageState({ get glide() { return glide; }, set glide(v) { glide = v; }, … })` before the first bag that takes it (`createPaneBridge`, `:420`; `let`s stand as late as `:1738`, and an accessor, like today's getters, is never called before its `let` has run), and adds `page` to the ten page parts' bags, not the engines'. Proof: tape, frames, units. `page-state.test.js`: the records hold exactly `PAGE`; every `page.<rec>.<f>` read or written in `src/` is a row of that record.

**G `frame-state`** (`plan/frame-state`), after T1, `plan/pattern` and `page-loop-governor-leftovers`; beside F. Owns `src/page-loop.js`, `src/frame-state.js`, `test/frame-state.test.js`, `test/legacy/frame-state.mjs`. A commit each:
1. `createFrameState()` and `FRAME_STATE`; `const fstate = createFrameState()`. Proof: units, tape, frames.
2. `gate`, then 3. `afterStep`, then 4. `drawn` and `keep`. `beforeFrame` reads back `const { … } = fstate.gate`, and the rest of each function is untouched. Proof of each: twin, spoilings, tape, frames, units.

Done when `FRAME_STATE` lists every form of the eight, with its home.

### Wave 2, after F: the readers, side by side

`state-move reader <file>`: `getX()` becomes `page.<rec>.x`, `setX(v)` `page.<rec>.x = v`; the keys leave the destructure and `page` joins it. A getter passed on, guarded with `typeof` or called optionally stays, listed. Proof: mover, frames, units; tape for `read-loop`.

| Lane (`plan/<lane>`) | File | Also waits for |
|---|---|---|
| `read-loop` | `page-loop.js` | G |
| `read-input` | `page-ui-input.js` (five factories) | nothing more |
| `read-api` | `page-api.js` | nothing |
| `read-scene` | `page-scene.js` | nothing |
| `read-small` | `page-pane.js`, `page-views.js`, `page-cards.js`, `tc-ui.js` | nothing more |
| `read-play` | `play-controller.js` | take-out `globe-and-surface` |
| `read-fidelity` | `page-fidelity.js` | the meters' R and H |

### Wave 3: B `bags` (`plan/bags`), after every reader of a bag

`src/page.js`: every key nobody reads leaves its bag, about 170 of them. Proof: census lower by exactly those keys; tape, frames, units. It may land a bag at a time.

### Wave 4: S `page-store` (`plan/page-store`), after B

Owns `src/page.js`, `src/page-state.js` and two pinned lines, `test/tc-ui.test.js:183` (`dirty2 = true`) and `test/all-patterns-wired.test.js:320` (`print.kind`, `m.st`), whose files the take-outs `shell` and `model-tc-pattern` held in wave 1. One commit of `state-move store`: each moved `let` goes; a literal initializer becomes its row's `init`, a computed one (`flagsSnap = getFlags()`, `:286`) stays an assignment where it stood; references become fields; the façade goes, so a `let` and its accessor leave in the commit that makes the field; the two pins take the mover's rename, nothing else. Any other failing test: stop. Proof: mover (tests too), tape, frames, units, `by-case` unchanged. Done when `page.js` holds no moved `let`.

### Wave 5, which may be put off; still the refactor

**Q `page-ask`** (`plan/page-ask`), after S: the questions whose bodies read only the record (`fluidy`, `strandy`, `woven`, `styleOf`, `isFrieze`, `isRosette`, `activeChart`, `activeSphereChart`, `viewOf`, `cutNo`, `isFeat` and the like) move whole to `src/page-ask.js` as `f(page, …)`, imported by the readers; their keys leave the bags. Proof: a twin of each over print kinds, model kinds and charts; frames; units.

## 4. Files against lanes

| File | State lane | Also held by | State may start |
|---|---|---|---|
| T1's and T2's files, `package.json` | T1, T2 | nobody | now |
| `src/page.js` | F, B, S (one at a time) | take-outs `shell` (w1), `page-loop-governor-leftovers` (w2); painters' P3 (`:1991-2019`, no state in it) | after both take-outs; P3 lands between state lanes, never during one |
| `page-state.js`, `frame-state.js`, their tests | F, S; G | nobody | with the lane |
| `src/page-loop.js` | G, then `read-loop` | `plan/pattern` (draw2, `:1583-1605`); `page-loop-governor-leftovers`; painters read it | after both |
| `page-ui-input.js` | `read-input` | `shell`, `page-loop-governor-leftovers` | after F |
| `page-views.js`, `page-cards.js`, `tc-ui.js` | `read-small` | `shell`; `tc-ui.js` also leftovers | after F |
| `page-api.js`, `page-scene.js`, `page-pane.js` | readers | nobody | after F |
| `play-controller.js` | `read-play` | `globe-and-surface` (w1) | after F and it |
| `page-fidelity.js` | `read-fidelity` | `loop-meters` (w1); the meters' R, then H; `telemetry-audit` (paused) | after F and H |
| the two pinned tests | S | `shell`, `model-tc-pattern` (w1) | after B |

No state lane writes `plan-pattern.js`, `governor.js`, any `fluid-*.js`, `disc.js`, `gl3.js`, `clocks-view.js`, `tc-over.js`, `page-meter.js`, the meters' files or `skip-log*.js`; no levers lane holds a state lane's file. The painters' "`read-small` waits for C" falls away: `clocks-view.js` is not read here. Side by side: T1 with T2, F with G, the readers together.

## 5. What stays where it is

- The 27 `let`s no other module touches; the eight parts.
- Functions that do work (`flushSlide`, `stepGlide`, `ensureGeoFresh`; `shown2`, `shown3`, which read `wideMq` and `shortSide()`; `marksOn`, which asks `fluid.hasDomain()`), and callbacks that write (`onKnobsRefresh` `:495`, `onPan`, `onChange`): they stay keys.
- `FRAME_STATE.elsewhere`, each form in its home: draw2's four (`plan-pattern.js`); the meters' `page-fidelity.js:186`, `:225`, `:561`, `:568`, `:609`; those asked outside a frame, `page-loop.js:403`, `:791`, `:1178`, `page.js:1391`, `:1976`, `page-ui-input.js:575`; the fluid's hand, `:1540-1553`.
- shell-08's seam (1), `invalidate2` owning the dirty flags: each write pairs with `markDirty()` its own way (`page.js:2027`, `:2094`, `:2138`), so it is a later step with its own frame counts. shell-02 is the painters' P3.

## 6. Risks, and how each would be seen

1. **A field read before its line ran** (S only): a `let` threw, a field gives its `init`. Seen by: the mover lists references reachable from closures handed out before the declaration; tape; units.
2. **A field missing from `PAGE`**: a sealed record throws on a write, gives `undefined` on a read. Seen by: `page-state.test.js`; the reader mode refuses a getter it cannot map.
3. **A question asked in another order, or a short cut lost** (`holding()` reads the clock). Seen by: the twin's questions heard; the tape.
4. **`fstate` made twice** (`page.js:310` writes `pageLoop.fstate.drewSurface3`). Seen by: units, tape.
5. **Pinned text**: S's two lines, known in advance; anything else stops the lane.
6. **Cost**: an accessor read where a getter was called; a field load after S. Seen by: `tools/perf/stepped-cost.mjs` on two cells, reported, not a gate; then skips per 1,000 frames by build.
7. **Branches editing `page.js`** (`claude/ui-notes`, `phone-notes`): re-run the mover, never mend by hand.

## 7. Seen, left as it is

`rest :810` and `restS :760` are one function read at two clocks. Forms that part, of 327,680 cells (`forms.mjs` re-run): `patAnim`/`movingOverlay` 5,120, `activeDraw`/`patAnim` 23,584, `needRestSnap`/`restSnap` 46,592. `fstate.animating` and `fluidRunning` are written only in frames that run. `page-fidelity.js:335` guards `getFstate` with `typeof`, though it is always handed. `dirty2` is assigned 32 times in `page.js` and by closures of 11 bags; `dirty3` 20 and 6. `clearGlide` goes to two bags (`:1376`, `:2117`); `getSphereChart` is a question named as a getter (`:1453`); `isGuestOpaque3` and `schedulePlayWarm` are read through `deps.` (`page-loop.js:798`, `:1186`, `:1523`). On `plan/pattern` draw2 makes three closures a call (`:628`).

## 8. After the refactor

Merging forms (with the twin's table and golden frames); asking `moving`, `holding`, `play` once a frame; `invalidate2`; the engines' getters made settings; the `typeof` guard; the review's library trials (Earcut, webgl-memory), nothing built. A fix that waits and touches the page's state is then one field or one stage.

## 9. Checked, read, not read

**Confirmed at `791c7f8`** (my scripts, in the judge's scratchpad): `createPageLoop` destructures 107 names from a bag of 109; `fstate`'s 21 fields; `:1312`, `:1316`, `:1321`, `:1498-1500`, `:760`, `:809-810`, `:1585-1586` word for word; 103 `let`s in 47 statements; 186 getter and setter keys; 76 `let`s reached from the bags (the end's 75 is one short); `page-fidelity.js:186`, `:335`, `:561`, `:568`, `:609`; `page.js:286`, `:495`, `:1284`, `:1391`, `:1658`, `:1976`; `page-ui-input.js:575`; `plan/pattern` leaves 1305-1580; the pin run (31 test files read these texts, 3 pins break). **Wrong:** `glide` is assigned on 12 lines, not 8; the steps' `:1462` is `:1461`; the governor's rest is `:403`; inline closures of 11 bags write `dirty2`, not 13 (named functions not counted). Both proposals missed the `pebbles-3star3` pin and draw2's calls from outside a frame. **Not re-run:** the mover's 1,378/286/36, the twin's 3,410 cells, the 153 of 154 spoilings, the per-frame call counts.

**Read:** the task files, both proposals, `spec.md`, `spec-meters.md`, `spec-painters.md` (§0, §3-4), `takeout/lanes.md`, shell-02, shell-08, the review's §01 and §04, the report's r2-r4, parts of `page-loop.js` (100-350, 690-815, 1290-1610) and `page.js` (1440-1480, 1972-2022), `plan-pattern.js`'s stages. **Not read:** the rest, the inventories, `fixes-that-wait/`. No unit suite, build or browser was run.

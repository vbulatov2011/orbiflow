# The page's state and the frame's state, by the simplest end (state / end)

*Sun 13 Dec 2026, main `791c7f8`. Takes the steps proposal's tools and counts; differs in the end.*

## 1. The claim

A later change reads two tables, not 737 names: `PAGE` (`src/page-state.js`), a row per piece of page state with its
old line and its writers, and `FRAME` (`src/plan-frame.js`), a row per answer of the frame with its stage, clock, old
line and readers. Every `create*` of the page takes `{ page, parts }` plus local options, and imports the questions
that are pure in the record (`fluidy`, `activeChart`) from `src/page-ask.js`. "Is the picture moving?" becomes one table
of named answers, each worked out once at its old moment. It is not one boolean at the frame's start, because the code
asks it at moments that really differ.

## 2. Modules and exports

| Module | Exports | Holds |
|---|---|---|
| `src/page-state.js` (new) | `PAGE` (frozen table), `createPageState()` | Rows like `hand: { glide: { from: 'src/page.js:158', writers: ['page.js'], via: ['disc.js', 'play-controller.js'] } }`. `createPageState()` builds six sealed records (`view`, `choice`, `hand`, `figure`, `layout`, `pane`) and `parts`, frozen together. A new piece of state is one row. |
| `src/page-ask.js` (new) | `fluidy(page)`, `strandy`, `woven`, `figured`, `styleOf`, `isFrieze`, `isRosette`, `activeChart`, `activeEuclidChart`, `activeSphereChart`, `viewOf`, `cutNo`, `isFeat` | The page's questions whose bodies read only its state (`page.js:197-230`, `:521-537`), moved whole, with `print.kind` read as `page.choice.print.kind` |
| `src/plan-frame.js` (new; the spec's name for r3's module, and the census counts `plan-*.js`) | `FRAME` (table), `createFrame()`, `frameGate`, `frameAfterStep`, `frameFluidHand`, `frameEnd` | `fstate`'s 21 fields (`page-loop.js:311-333`) moved whole, plus every form of "moving / at rest" as a named field. Each stage's body is the old text, its questions handed in as `ask` |
| `tools/page-tape.mjs`, `tools/state-move.mjs`, `tools/state-census.mjs` | as in the steps proposal | the proof, the mover, and a census that may only fall |
| `test/page-state.test.js` | — | Every write of `page.<rec>.<f>` in `src/` is by a listed writer; every `FRAME` field by one stage. |

A part may still know its own memory between frames (`lodGov`, `lastFrameBlurred`), the records, and the questions
that read the DOM or ask a painter. Those stay functions, in `parts`: `shown2`/`shown3` read `wideMq.matches` and
`shortSide()` (`page.js:661-663`), and `marksOn` asks `fluid.hasDomain()` (`:224`). No part keeps a getter or a setter
of page state. `disc.moving()`, `disc.holding()` and `playCtrl.getPlay()` stay questions: `holding()` reads the clock,
and `planPhase` on `plan/pattern` already yields them as questions. `FRAME` holds one field per moment each is asked.

## 3. Three examples

**A piece of state read by the loop.** Today `glide` is a `let` at `page.js:158`, written on 8 lines there, three of
them in callbacks handed to `disc.js` (`onPan`, `onTurn`, `onZoom`) and one in `clearGlide`, handed to Play. It is read
through `getGlide` keys handed to `page-loop.js` (`:142`), `page-fidelity.js` and others, so each reader needs a key
and a destructure. After: one row of `PAGE.hand` (with `via: ['disc.js', 'play-controller.js']`), and reads of
`page.hand.glide`.

**The gate** (`page-loop.js:1312`, `:1316`, `:1321`):
```js
const patAnim = getPhases().length > 0 || !!getGlide() || !!playCtrl.getPlay() || disc.moving() || disc.holding() || !!getPendingSlide() || fluidRunning;
const needRestSnap = !patAnim && (lastFrameBlurred || lastFrameReproj);
const isAutonomous = !getPendingSlide() && (!!getGlide() || !!playCtrl.getPlay() || disc.isAutonomous() || (surfActive && st3.autonomous)) && !disc.hasHand();
```
After: `frameGate(page, mem, ask, frame)` holds these lines in order, reads `page.hand.glide` and `ask.moving()`, and
writes eight fields (`patAnim` ... `hasRealWork`). `beforeFrame` keeps its returns and effects and reads the fields.

**At rest, asked four times** (`page-loop.js:760`, `:810`, `:1586`; and `restSnap` at `:1500`):
```js
const restS = !disc.moving() && !disc.holding() && !glide && !playCtrl.getPlay() && !pendingSlide && performance.now() - movedAt >= NAME_REST;
const rest = !disc.moving() && !disc.holding() && !glide && !playCtrl.getPlay() && !pendingSlide && t1 - movedAt >= NAME_REST;
const restNow = !disc.moving() && !getGlide() && !playCtrl.getPlay() && !getPendingSlide() && nowT - getMovedAt() >= NAME_REST;
```
After: rows of `FRAME` (`restSphere`, `rest`, `restOverlay`, `restSnap`), each naming its stage and its clock. The
meters read `frame.restSnap`, as they already read `fstate.restSnap` (`page-fidelity.js:186`, `:561`). Whoever later
merges two of these reads two rows side by side, with the twin's verdict.

## 4. The lanes

| Lane | Owns | Does | Moves |
|---|---|---|---|
| `page-tape` | `tools/page-tape.mjs`, `tools/lib/page-tape.mjs`, test | The loop's reads, writes, questions, draws, timers in order, on stand-ins | nothing in `src/` |
| `state-move` | `tools/state-move.mjs`, `tools/lib/state-move.mjs`, `tools/state-census.mjs`, tests | The mover and census; the census emits `PAGE`'s writers | nothing in `src/` |
| `records` | `src/page.js`, `src/page-state.js`, `src/page-ask.js`, `test/page-state.test.js`, tests that pin `page.js`'s text | (1) `PAGE`, `createPageState()`. The mover rewrites the 75 handed bindings to fields in one commit (the `let` is gone in the same commit, so no two copies), and each initializer stays where it stood (`page.pane.flagsSnap = getFlags();`, `:286`). Bag keys read the fields; `page` and `parts` join each bag. (2) The pure questions move to `page-ask.js`; `page.js` keeps `const fluidy = () => fluidyOf(page)`. (3) `parts` is filled as each part is made, with the hoisted work functions (`flushSlide` `:1658`, `stepGlide` `:1284`). | 1,378 references, 286 writes, 36 declarations (the mover's count); about 15 questions |
| `frame-record` | `src/page-loop.js`, `src/plan-frame.js`, `test/plan-frame.test.js`, `test/legacy/frame.mjs` | `fstate` moves whole into `createFrame()`; four stages are cut from `beforeFrame` (`:1311-1322`), `input.step` (`:1496-1500`), `fluid.step` (`:1540-1553`), `afterFrame` (`:1373-1383`); draw2's forms (`:696`, `:760`, `:809-810`, `:1156`, `:1586`) are stored into named fields where they stand. | about 40 lines; 20 fields added |
| `read-loop`, `read-input`, `read-api`, `read-scene`, `read-play`, `read-fidelity`, `read-fluid-loop`, `read-small` | one receiving file each (the steps proposal's split) | Getters become `page.*` reads, setters become writes, work functions become `parts.*`, and the pure questions are imported | the mover's counts, summed: 435 reads, 74 writes (loop 115/47, input 44/22) |
| `bags` | `src/page.js` | Each of the 28 calls becomes `{ page, parts, ...local }`; every key no receiver reads leaves. Callbacks that write (`onKnobsRefresh`, `page.js:495`; `onChange`, `:306`) stay keys, named in `PAGE`'s `via`. | 737 names fall to at most 306 (`se_left.mjs`; the views' DOM elements and options stay, e.g. `createZipView`'s 18); `createPageLoop`'s 109 fall to at most 17, and to 2 once its 14 made objects are read from `parts` |

## 5. The proofs

- `page-tape`: the same tape twice on one tree; a copy with two reads swapped differs.
- `state-move`: un-moving gives the old text; no moved name is left free; the census equals its baseline.
- `records` and every `read-*`: the mover's `--check`; the unit suite; the page tape against the lane's base, line
  for line; golden frames `--sample`, four classes, none differing; by-case unchanged. For `page-ask`, also a twin
  (`tools/lib/plan-proof.mjs`) of each old question from `BASE`, over print kinds by model kinds by charts.
- `frame-record`: a twin of each old line from `BASE` over its inputs' edges (the steps proposal's trial: 20 answers,
  3,410 cells, none differing); spoilings (`tools/plan-mutate.mjs`); the tape (order of questions and clock reads);
  units; golden `--sample`; the meters' recorded stream if landed.
- `bags`: the census falls by exactly the keys removed; tape, units and golden frames `--sample`.

A failed proof stops the lane, unadjusted.

## 6. Order

- **Wave 0, now:** `page-tape` beside `state-move`.
- **Wave 1:** `records` (it waits for the take-outs' `shell` and `page-loop-governor-leftovers`, which hold
  `page.js`), beside `frame-record` (it waits for `plan/pattern` and `page-loop-governor-leftovers`, which hold
  `page-loop.js`). **The first landing is `records` commit (1) alone:** `PAGE`, the records, and the bags reading the
  fields. No receiver changes, and from then on a new piece of state is one row.
- **Wave 2:** the eight `read-*` lanes side by side, each when its file is free (`read-loop` after `frame-record`,
  `read-fidelity` after the meters' lanes, `read-fluid-loop` after levers F, `read-play` after `globe-and-surface`).
- **Wave 3:** `bags`, one call at a time.

This fits the other session's review (§01, §04, by `design2.where.md`'s summary): `FRAME` is its "observe" step;
merging two answers is a decision of its own, later.

## 7. Left where it is

- The 27 `let`s no other module touches stay `let`s.
- Forms asked outside a frame stay as written: the governor's rest timer (`page-loop.js:402`), the warm timers,
  Play's warm (`page.js:1391`), the Clocks' `paneAnimating` (`:1976`). The rest test inside `input.step` (`:1492`)
  gets a `FRAME` row.
- The meters' forms (`page-fidelity.js:186`, `:561`, `:568`, `:609`) get their `FRAME` rows from the meters' lanes.
- draw2's conditions stay in `plan-pattern.js`; only `planPhase`'s results are stored.
- Merging forms, and `dirty2`'s owner (shell-08), come after the refactor.

## 8. Risks

1. **A part read before it is made**: `parts.x` destructured before `x` is filled gives `undefined`. Seen by: the
   mover allows destructuring only parts filled before the call's line; units; tape.
2. **A `let` read before its line ran** threw, and now gives `undefined`. Seen by: the mover lists the references
   reachable from closures handed out before the declaration.
3. **A sealed record throws on a field it does not list.** Seen by: `test/page-state.test.js` and the mover.
4. **A question asked in another order, or a short cut lost.** Seen by: the tape, at its first line out of place.
5. **Text pins** (24 tests read `page.js` as text, 14 `page-loop.js`). Seen by: the unit suite; mended in the same
   commit.
6. **Cost**: a closure slot becomes a fixed-shape record load. Seen by: stepped cost, then skips per 1,000 frames by build.

## 9. Seen, left as it is

- `rest` (`:810`) and `restS` (`:760`) are one expression read at two clocks. `patAnim` and `movingOverlay` differ in
  180 of 13,824 states of the hand (the steps proposal's twin).
- 26 fields are written from more than one file: `dirty2` from 4 (51 writes), and `scStale`, `collarFor` and
  `toyAsked` from 3 each.
- `choice.sel` is changed in place (`push`/`splice`), which a scan for `=` cannot see, so `PAGE` names it by hand.
- `page-fidelity.js:335` guards `getFstate` with `typeof`; it is always handed. `fstate.animating` copies `patAnim`.

## 10. The trial, and what I read

**Trial:** `S/design/se_writers.mjs` scans the steps proposal's mover output (`state-steps2/out/*.moved.js`) for writes
of `page.<rec>.<f>`. It found 77 fields: 50 written from one file, 26 from several, 1 not written there. Every setter
that `state_count.json` lists as handed out shows its write in the receiver, except `knobsSnap`: it is written in
`page.js`'s callback `onKnobsRefresh` (`:495`), which `page-fidelity.js` calls. So a text scan builds `PAGE`'s writers;
only callbacks (`via`) and in-place changes need a hand. `se_counts.mjs`: 28 calls, 737 names, 186 getter or setter
keys, 75 of 103 bindings handed out.

**Read:** the task files; `proposal-state-steps.md`; `spec.md` §1-2; parts of `page-loop.js` (106-345, 694-812,
1154-1158, 1290-1590); `page.js`'s question definitions; `plan-pattern.js` (`plan/pattern`) lines 1-60 and `planPhase`;
grep of `page-fidelity.js` and `meters-readbacks.md`. **Not read:** the rest of those files; the other receivers (I rely
on the mover's counts); the inventories; the report's r2-r6; `refactor-and-reuse`; the take-outs' JSON. No unit suite,
build or browser was run.

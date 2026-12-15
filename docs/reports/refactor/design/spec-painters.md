# The pane's painters: the spec

*The judge's, Sun 13 Dec 2026, of `proposal-painters-steps.md` and `proposal-painters-end.md`, at main `791c7f8`.
Nothing in the repository was changed.*

## 0. What was read and checked

Read whole: both proposals, `spec.md`, `spec-meters.md`, `takeout/lanes.md`, `src/disc.js`, `page.js:1960-2036`,
`clocks-view.js:1520-1609`, `chain-gl.js:1583-1760`, `plan-pattern.js` (`plan/pattern`), the review's 01 and 04.
Faces only: `domain-gl.js`, `waves-gl.js`, `fluid-loop.js`. Not read: `sphere-gl.js`, the 2D painters, the Clocks'
GL files, the inventory.

Checked and holding: `D.draw` is 509-1068 (560 lines); `createDisc` has 27 `let`s; `D.draw`'s own `let`s are all in
the plane's body (784-786, 1027); seam f is 883-946, `lodState` 1215-1260; the Clocks' block, `page.js:1993-2019`, is
the only replacement of `disc`'s methods; `zoom-render.test.js:450-456` pins eight strings of `disc.js`, and
`clocks-warm.test.js:419-420` one line of the block (`:2016`); chain-gl refuses 8, 6 and 3 ways and has 17 `last…`
variables; `renderSphere` clears the anchor before it can refuse; `blurOnsetRamp` passes 0.02 at 1.645 px; ten lines
outside the disc compare a path's name. Corrected: `lastRenderPath` has 15 writes and a declaration, 13 in `D.draw`.
Re-run by my own script: the steps architect's cut of the four worlds, `D.draw` 77 lines, 20,000 cells, 0 differ, 87
tapes. Its cells have empty scenes and a large screen: no mark, name or phone rule is exercised. The end architect's
80,000-cell twin was not re-run.

## 1. What was chosen, and where each proposal was overruled

**Chosen.** The steps proposal's order: the pane's tape first; `D.draw` cut inside `disc.js`, its worlds moved as
they stand; then the choosing into one pure stage and the bodies into rows; `page.js`'s replacements last. The end
proposal's end: one face for every painter, one registry, one plan beside `plan-pattern.js`, one record of what the
pane drew, the Clocks a row. The review of 14:21 agrees ("decide once, then record what ran"): the globe's fallback is
the first decision moved (P2, step 2), its two phone rules named, each for the choice it controls, and left as they
are.

**The end proposal, overruled:**
- `D.draw(plan, scene)` with draw2 asking the pane's plan: draw2 keeps handing `o`, and `D.draw` asks `planPane`.
  `page-loop.js` is the frame plan's, the questions that make the folding pass stay where they are, and three tests
  call `D.draw(o)`.
- `host-record` and faces inside `chain-gl.js`, `domain-gl.js`, `clocks-view.js`, `waves-gl.js`: take-outs and the
  meters' P hold them. A face is a row of adapters over today's members; the Clocks' row is the one addition.
- A re-shaped record read at draw time: the record renames the thirteen lets, and readers ask chain-gl when asked.
- Rows `clocks` and `scrolls`: one row, as the module is one.
- `pane-tests`: no step moves the eight pinned strings out of `disc.js`; take-out 15 converts them first.

**The steps proposal, overruled:**
- The `last…` lets become one record, `drew`, in one commit the tape proves.
- `plan-painter.js` is `plan-pane.js`: `plan-pattern.js` already has a stage `planPainter`.
- A guest interface and `D.setUnder`: the Clocks are a row, registered by `disc.painters.add`.
- `clocks-register` missed `clocks-warm.test.js:419-420`: that commit converts it.

## 2. The end state

| Module | Exports | Holds |
|---|---|---|
| `src/plan-pane.js` (new, pure; imports `ask`, `settle` from `./plan-pattern.js`) | `BASE` (`'791c7f8'`), `ROWS`, `planPane(v)` (a `function*`, with `planPane.asks`), `planOverlay(v, d)` | every condition of `D.draw` that chooses a row or what #c2 keeps, word for word |
| `src/pane-painters.js` (new) | `createPainters()` → `{ add, get, list }`, `checkRow` | the registry; it chooses nothing |
| `src/pane-report.js` (new) | `DREW`, `createDrew`, `clearDrew`, `blurInfoOf(d, chain)`, `lodStateOf(bi, d)` | the record; `D.blurInfo`'s and `D.lodState`'s bodies |
| `src/disc-uhp-collar.js` (new, pure) | `uhpCollarInfo(o, sc, byF, n, RIB, usedGL, cache)` | seam f |
| `src/disc.js` | as today, and `D.painters` | the draw's head, the walk, the bodies as rows, the 2D layer and its rim |
| `src/clocks-view.js` | adds `painter({ setOn })` | `page.js:1994-2018`'s lines |

**`ROWS`**, `{ name, path, layer }`, `path` being the word `renderPath()` and the telemetry keep. On #c2: `bad`,
`sphere-2d`, `2d`, `flat-2d`, `pool` (the shutter's picture shown as it is after a refusal), all `'2d'`. On chain-gl's
canvas: `sphere-gl`; `folding` (`'domain-gl'`); `strands-gl` (`'chain-gl'`); `mesh`, `2d-blur` (`'2d-blur'`);
`reproject` (`'reproj'`). Under the pane: `clocks`.

**A row**: `{ name, path, layer, caps(), draw(plan, f, d), drew(), warm(plan), release() }`. `caps` has no effect;
`draw` gives true, or false with `d.why` (the folding pass's ten reasons; chain-gl's `null`); `drew` is today's
`chainGL.blurInfo()` or folding result; `warm` today's warmer or `null`; `release` `null`. The `clocks` row adds
`lend: { into, mesh }`, `drew(b)` (`page.js:2011-2016`, `b` handed in) and `path(p)` (`:2018`).

**`planPane(v)`** → `{ world, tries, last, under }`: `world` is `bad`, `sphere`, `projected` or `plane`; `tries` the
rows asked in turn; `last` the row that draws when all said no; `under` `'clocks'` or `null`. It yields only questions
that have effects. **`planOverlay(v, d)`** → `'rim'` or `'full'` (`disc.js:597`, `:724`, `:975-993`).

**`DREW`**: `painter`; `could`, each row that said no with its `why`; and the thirteen lets renamed: `renderPath`,
`patScale`, `usedRimOnly`, `unblurredMarks`, `lod`, `drsTier`, `coarseCollar`, `domainOpts`, `domainInfo`,
`markStats`, `pendingMarkStats`, `shownRef`, `commaStats`. Kept, and cleared each draw. `c2RimKey`
stays a `let`. The meters' lane P reads `DREW` for `disc.js`'s `report(part)`.

**At the end** `D.draw(o)` is about 80 lines: its head (`:510-545`, `:650-669`, the `clocks` row's lend), `planPane`,
the walk, the row's `draw`. A row knows its engine, never another row; `page.js` registers and replaces nothing. A new
painter is a row and a line of `planPane`.

## 3. The lanes

Each commit carries `Checks:` (each count, and what no run reached: the iPads, Safari, his phones) and `Answers:
p-2aaa7589-1213-1046-r3`. **The same**: *tape*, every question, try, `setVisible`, clear and reader's answer, in
order; *twin*, `tools/lib/plan-proof.mjs` against the old lines cut from `git show 791c7f8:src/disc.js`, every value
`===`, the questions in order; *frames*, `tools/golden-frames.mjs` `--record` then `--compare` against the commit the
lane branched from, `--sample`, four classes, tolerance 0; *units*, the reference's failures and no other. **A failed proof stops the
lane: report the first difference; never adjust a proof, tape, test or tolerance.**

**Asked where they are, in every step** (an effect, or an answer about the last try): `withZoomStep` (`:544`), once a
draw, B too, and in `reprojectGL` with its undo; `ensureDomainGLPass` (`:693`, `:806`), which makes the folding pass;
`canRender` (`:706`), which memoises and probes; `syncChainGLSize`; `prep2DPool` and `underPaint` before
`blurCanvas2D`; every try, a refusal included (`renderSphere` clears the anchor first; a refused `blurCanvas2D`
resets what `blurInfo()` reads); `chainGL.blurInfo()` after its try; the Clocks' `isOn()` before the draw, overlay,
`setOn` and `sync` after; draw2's `chainGL()`, `canReprojectGL()`, `lodInfo()`. Free to become facts: `isReady()`,
`isActive()`, the flags, the phone rules' reads; but `canUseChainGL`, which walks the collar, stays where it is.

### Wave 0, now

**T `pane-tape`** (`plan/pane-tape`, from `claude/frame-plan`). Owns `tools/pane-tape.mjs`, `tools/lib/pane-tape.mjs`,
`tools/lib/pane-cells.mjs`, `test/pane-tape.test.js`; reads `src/`; head start: `S/design/ps_*.mjs`,
`painters-end-twin.mjs`.
1. The recorder: `createDisc` of a tree (a folder, or a commit) on recording stand-ins for #c2, the pools and WebGL2;
   the tries answered by the cell's script through `D.getChainGL()` and `D.setDomainGLPass`. Recorded per draw: the
   list above, `D`'s ten readers, `setUhpCollarForTiles`'s argument, a Clocks stand-in's calls.
2. Cells in sequence on one pane: `3333`, `*632`, `2222`, a frieze and `532` with marks, selections, names, rings,
   previews; zoom runs; a rim key revisited; `screen` and `matchMedia` both ways; `redrawGL`, `reprojectGL` and
   draw2's second draw. Seeded.
3. `--record`, `--compare`, `--spoil` (`tools/plan-mutate.mjs` over `disc.js:509-1068`, once step 0 lands).

Proof: two tapes of main are one; a swapped `setVisible` and `ps2_cut.mjs`'s five spoilings are seen. Done when every
spoiling of `D.draw` is seen or listed with its reason.

Asked of golden frames' owner: `--no-webgl2`. Until then the 2D paths rest on the tape, and `Checks:` says so.

### Wave 1, once T has landed

**P1 `disc-cut`** (`plan/disc-cut`). Owns `src/disc.js`, `src/disc-uhp-collar.js`, `src/pane-report.js`, their tests,
`test/legacy/disc-cut.mjs`. A commit each:
1. The four worlds into inner functions (`drawBad` 548-557, `drawSphere` 562-637, `drawProjected` 672-781,
   `drawPlane` 784-1067), two spaces less, nothing else; their 3, 7, 23 and 30 names come from one frame record `f`
   the disc keeps and fills; `D.draw` returns their call. Tape (three seeds of 20,000 cells), units.
2. Seam f to `uhpCollarInfo`, which returns what `disc.js` hands `setUhpCollarForTiles`. Twin over half-plane scenes
   with collars, commas and weaves; tape; units.
3. In `drawPlane`: seam e (784-881) to `tryPlaneGL(o, f)`, `usedGL`, `glWeave`, `glCommas` riding in `f`; g
   (948-1009) to `planeRimOnly`; h (1010-1067) to `drawPlane2D`. In `drawProjected`, 692-746 to `tryProjectedGL`.
   Tape, units.
4. The thirteen lets become `drew` (123 references). Tape, units.
5. `blurInfoOf` and `lodStateOf`, still called through `D` (the Clocks' answer reaches `lodState`). Twin over the six
   paths by the record's fields and chain-gl's answers; tape; units.

Done when `D.draw` is its head and four calls, no `let last…` is left, and frames are the same.

**C `clocks-row`** (`plan/clocks-row`), beside P1, after take-out `clocks-waves`. Owns `src/clocks-view.js`
(additions), `test/clocks-row.test.js`, `test/legacy/clocks-row.mjs`. `painter({ setOn })` returns the `clocks` row;
#c2 is handed to its `draw`; `page.js` untouched. Proof: twin of `drew(b)` and `path(p)` against `page.js:2010-2018`
over a stand-in's taps, steps, passes and marks, its questions in order; units `clocks`, `clocks-warm`.

### Wave 2

**P2 `pane-walk`** (`plan/pane-walk`), after P1; step 2 once `plan/pattern` is on main. Owns `src/disc.js`,
`src/plan-pane.js`, `src/pane-painters.js`, their tests, `test/legacy/pane-walk.mjs`, and one commit in
`tools/lib/pane-tape.mjs`.
1. Each body and try a row; `drew.renderPath` written from the row's `path` where it was written; the tape's seam
   becomes `painters.add`. Tape, units.
2. The sphere first: `sphere-gl` tried, `sphere-2d` last; the phone rules named `phoneForGlobeDraw` (573-576) and
   `phoneForGlobeWarm` (1159), word for word, in `disc.js`. Twin of `planPane` against the old `createDisc` kept as
   legacy; tape; frames of the sphere's cells.
3. Bad, the projected charts, the plane, a world a commit, with `planOverlay`; refusals go on `drew.could`. Twin,
   tape, frames.
4. The `under` slot: the head takes the row's lend when `caps()` says on; its `draw` runs after the world, writing
   onto `o` as today; `D.blurInfo` and `D.renderPath` fold `drew(b)` and `path(p)`; with no row, `o.underPaint` is
   taken as handed (`test/chain-gl.test.js:708-786`). Tape with the Clocks stand-in, units.

Done when no condition in `D.draw` chooses a row, and frames are the same.

### Wave 3

**P3 `clocks-register`** (`plan/clocks-register`), after P2, C and take-outs `shell`, `globe-and-surface`,
`page-loop-governor-leftovers`. Owns `page.js:1991-2019` and `clocks-warm.test.js:419-420`. The block becomes
`disc.painters.add(clocksView.painter({ setOn: clocksSync }))`; the pinned line becomes a test of `drew(b)`. Proof: a
tape cell turning to the Clocks mid-run; frames of the Clocks and Scrolls on the disc, half-plane, Riemann's sphere
and globe, dragged and played; units.

### Wave 4, which may wait

**R `ripples-row`** (`plan/ripples-row`), after lever F and take-outs `fluid` and `waves-shaders`. A `ripples` row
over `createWavesGL`'s members, still drawn by `fluid-loop.js` at `:1069` and `:1168`, through it: drawing them from
the pane would move GL calls in time. Proof: the GL tape's Ripples cells; units `waves`.

## 4. Files against lanes

| File | Painters lane | Also held by | Painters may start |
|---|---|---|---|
| T's files | T | nobody | now |
| `src/disc.js` | P1, then P2 | take-out `disc-painters` (wave 2), then the meters' P | now: no lever lane or first-wave take-out holds it |
| `plan-pane.js`, `pane-painters.js`, `pane-report.js`, `disc-uhp-collar.js` | P1, P2 | nobody | with their lane |
| `src/plan-pattern.js` | read (P2 imports `ask`, `settle`) | the frame plan | P2 step 2, once it is on main |
| `src/clocks-view.js` | C (adds) | take-out `clocks-waves`; the state's `read-small` waits for C | after `clocks-waves` |
| `src/page.js:1991-2019` | P3 | take-outs `shell`, `page-loop-governor-leftovers`; the state's `records` | after both take-outs; before `records`, or by its owner |
| `test/clocks-warm.test.js` | P3 (two lines) | take-out `globe-and-surface` | after it |
| `src/fluid-loop.js`, `src/waves-gl.js` | R | lever F; take-outs `clocks-waves`, `fluid`, `waves-shaders`; the meters' P | after all of them |
| `page-loop.js`, `chain-gl.js`, `domain-gl.js`, `sphere-gl.js`, the 2D painters, golden frames' files | read | the frame plan; take-outs 6, 7, 11, 14, 15, 16; the meters' P; the state's `frame-gate` | never written |

Side by side: T with everything; P1 with C; then P2, P3, R in turn. No lever lane holds a file T to P3 write.
Take-out `disc-painters` runs after P2 and reads its lines again; its `disc-02` deletes `D.setDomainGLPass`, which
the tape no longer uses by then.

**What happened (Mon 14 Dec 2026, the twelfth landing).** The take-out lane `disc-painters` ran before P1, not after
P2. Its `disc-02` deleted `D.setDomainGLPass`, so from that landing the pane tape's `pass` steps hand nothing ("pass
not handed"). A tape across that commit parts there by design. The tape's list of spoilings that change nothing
(`CHANGES_NOTHING`) now skips itself, because `D.draw`'s text changed. P1, or the pane tape's owner, rebuilds that
list with `node tools/pane-tape.mjs --spoil` and gives the scripted painter its seam through `painters.add`.

## 5. What stays where it is

- Every engine's insides (`createChainGL`, 1,784 lines; `createClocksView`, 1,230), the shaders, the charts'
  mathematics, the pane's onsets, scales and taps.
- `D.draw(o)` and every member of `D`, with its answer; `redrawGL` and `reprojectGL` stay doors of their own.
- draw2's conditions (`plan-pattern.js`); the ten lines outside the disc that compare a path's name (r4's).
- The 2D layer, its rim and `c2RimKey`, the names' tags, the shown lists.

## 6. Risks, and how each would be seen

1. **A body's `return`** leaves only the body. Seen by the tape.
2. **#c2 cleared in another frame**: `setVisible`, `resetBaseCtx` and the rim key keep their order. Seen by the
   tape's clears and `test/chain-gl.test.js:708`.
3. **A question asked earlier, later or more often**: a compile in another frame. Seen by the twin and the tape.
4. **A refusal's effects lost or doubled** (the anchor, the blur's meta). Seen by the readers on the tape.
5. **An object a frame**: `f`, `drew`, `could` are kept. Counted by `tools/perf/stepped-cost.mjs`, not a gate.
6. **The Clocks' calls reordered, or `o` no longer written**: draw2's second draw spreads the first's `underPaint`
   (`page-loop.js:1123`). Seen by the tape's Clocks stand-in.
7. **The tape misses a case.** Seen by `--spoil`'s listed survivors; frames close each wave.

## 7. After the refactor

- draw2 hands the pane's plan, if the frame plan's owner wants it; then r3's capabilities by each painter's pure rule
  in place of trying, a cell at a time with its diff.
- chain-gl's reasons for its refusals, and its 17 `last…` as one record.
- One phone rule for drawing and warming the globe (`disc-13`), beside the governor's on the device profile: the
  review's narrow iPad, his to decide.
- The fixes that wait: SC2, SC9, SC11 rows of `planPane`; SC3, cw-01, cw-03 a row's `warm`; mr-02, mr-05, mr-06 fields
  of `DREW` (the end proposal's mapping, unchecked).
- A frame's id joining `DREW` to the GPU timing; an episode naming its painter: the meters'.
- The review's library trials (Earcut, webgl-memory): nothing built.

## 8. Seen, left as it is

Checked by me:
- `lodState().renderPath` and `renderPath()` differ under the Clocks' sphere shutter (`page-fidelity.js:508`, `:646`).
- A refused ring shutter with no guest paints the picture twice (`disc.js:759`, `:779`).
- The globe's phone rule for drawing (`:573-576`) is not the warming's (`:1159`).
- `ensureDomainGLPass()` (`:806`) runs on frames that pass `useDomainGL: false`; `canUseChainGL` runs twice a draw.
- A 2D shutter wanted from 1.5 px (`:1015`) is refused below about 1.65 px (`chain-gl.js:1596`).
- `D.chainGL()` (`page-loop.js:1109`) says the GL canvas is shown, not that this frame's folding painter drew.
- draw2's second draw inherits `underPaint`, `underMesh` and `sphereOverlay` written onto the first's `o`.
- `setDomainGLPass`, `renderDomainGL` and `invalidateDomainGL` have no caller.

From the end proposal, unchecked: a frame drawn twice spends its zoom step in the first draw; the onsets 1.5, 0.75,
0.01 px; three tables of scale.

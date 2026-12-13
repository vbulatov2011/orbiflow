# The pane's painters, in the smallest safe steps

*Architect (painters × steps), Sun 13 Dec 2026, at main `791c7f8`. Read whole: `D.draw` and the readers (`src/disc.js:509-1068`, `:1087-1294`), `page.js:1974-2019`, `clocks-view.js:1535-1575`, the end proposal, the spec, take-out lanes 15 and 16, `plan/pattern`'s files, plan-tape's cells. Faces only: `chain-gl.js`, `domain-gl.js:1699-1720`, `waves-gl.js`, `fluid-loop.js:305-311`. Not read: `sphere-gl.js`, the 2D painters, the Clocks' GL files, the inventory's 265 sites. Nothing in the repository changed; no suite, build or browser ran.*

## 1. The claim

`D.draw` is cut inside `disc.js` first: its four worlds become inner functions of `createDisc`, moved as they stand behind a preamble that binds `D.draw`'s locals, which I tried on main (560 lines to 77, 20,000 cells the same). Only then does the choosing leave for a pure `planPane` beside `plan-pattern.js`, and the Clocks' three replacements leave `page.js` for one guest slot, each a commit of its own that the pane tape and a twin prove. No engine file (`chain-gl.js`, `domain-gl.js`, `sphere-gl.js`, `waves-gl.js`, the Clocks' GL) is edited: a painter's face is a row of adapters over the members it has today.

## 2. The modules

| Module | Exports | Wave |
|---|---|---|
| `src/disc.js` | as today; inside: `drawBad`, `drawSphere`, `drawProjected`, `drawPlane`, then `choosePlaneGL`, `planeRimOnly`, `drawPlane2D`, `tryProjectedGL`; later `D.setUnder(guest)` | P1, P2 |
| `src/disc-uhp-collar.js` (new, pure) | `uhpCollarInfo(o, sc, byF, n, RIB, usedGL, cache)`: lines 883-946 word for word | P1 |
| `src/pane-report.js` (new, pure) | `lodStateOf(bi, lastRenderPath, lastPatScale, lastDrsTier, lastLod, lastCoarseCollar)`: `D.lodState`'s body | P1 |
| `src/pane-painters.js` (new) | `PAINTERS`: rows `{ name, path, world, layer, caps, draw, drew, warm, release }`; `createPainters()` → `{ add, get, list }` | P2 |
| `src/plan-painter.js` (new, pure) | `planPane(v)`: a generator, as `plan-pattern.js`'s, yielding the questions that have effects; returns `{ world, tries, last }` | P2 |
| `src/clocks-view.js` | adds `guest({ sync, overlay })` → `{ isOn, into, mesh, after, blurInfo, renderPath }`: `page.js:1994-2018` moved | P1 |

Rows: `bad`; `sphere-gl`, `sphere-2d`; `folding` (domain-gl), `strands-gl`, `mesh`, `2d-blur`, `pool-as-is`, `2d`. `path`: the old name the telemetry keeps. `caps` is today's question (`isReady`, `canRender`), `draw` today's call, `drew` today's `blurInfo()` or the domain result, `warm` today's `warmDomainGL`/`warmSphereMarks`/`prepareGLTargets`; `release` is `null` (no painter releases today).

**What each may know.** A body: the closure's canvases, pools and `last…` lets. A row: its engine and its arguments, never another row. `planPane`: plain facts and the answers it asked for. `page.js`: registers the guest.

## 3. Three examples

**The bad orbifold** (`src/disc.js:547-557`). Today:

```js
if (o.kind === 'B') {
  tags.list = []; tags.fresh = false; tags.picked = true; tags.force = false;
  lastDomainOpts = null; lastDomainInfo = null;
  if (chainGL) chainGL.setVisible(false);
  lastRenderPath = '2d';
  ...
  spherePainter.paintBad(ctx, { o, W, H, cx, cy, Rpx, dark, ground, ink });
  return;
}
```

After (P1, step 1): `if (o.kind === 'B') { return drawBad(o, { dark, ground, ink }); }`, and `function drawBad(o, { dark, ground, ink }) {` holds the same nine lines, two spaces less indented.

**The Clocks** (`src/page.js:1994-2018`). Today `page.js` replaces three methods:

```js
const paneDraw = disc.draw, under = (g) => clocksView.paintInto(g);
disc.draw = (o) => {
  if (o && clocksView.isOn()) { o.underPaint = under; o.underMesh = clocksView.paintMesh; }
  const r = paneDraw.call(disc, o);
  ...
  clocksSync(); clocksView.sync(o);
disc.renderPath = () => (clocksView.shuttered() ? '2d-blur' : way.call(disc));
```

After: these lines stand in `clocks-view.js`'s `guest` (P1); `disc.js` holds a slot whose `D.draw`, `D.blurInfo` and `D.renderPath` do in the same order what the wrapper did (P2); `page.js` says `disc.setUnder(clocksView.guest({ sync: clocksSync, overlay: $('c2') }))` (P3). With no guest set, `D.draw` takes `o.underPaint` as handed, as `test/chain-gl.test.js:709-786` hands it.

**The level of detail** (`src/disc.js:1215-1260`). Today `D.lodState` reads five lets and `D.blurInfo()`. After: `D.lodState = () => lodStateOf(D.blurInfo() || {}, lastRenderPath, lastPatScale, lastDrsTier, lastLod, lastCoarseCollar)`; the body moves whole, its parameters named as the lets were. It still calls `D.blurInfo()` through `D`, so the Clocks' answer still reaches it.

## 4. The lanes

| Wave | Lane | Owns | Does | Moves |
|---|---|---|---|---|
| P0 | `pane-tape` | `tools/pane-tape.mjs`, `tools/lib/pane-cells.mjs`, `tools/lib/pane-stand.mjs`, `test/pane-tape.test.js` | the scratch harness (`S/design/ps_harness.mjs`, `ps_route.mjs`, `ps_cells.mjs`) made a tool: real `createDisc` on recording stand-ins, cells played in sequence on one pane | no source |
| P1 | `disc-cut` | `src/disc.js`, `src/disc-uhp-collar.js`, `src/pane-report.js`, their tests, `test/legacy/disc-791c7f8.mjs` | steps 1-5 of section 6 | 560 lines into 4 bodies, then 8; 64 + 46 lines to two modules |
| P1 | `clocks-guest` | `src/clocks-view.js`, `test/clocks-guest.test.js` | `guest()`: page.js's 25 lines copied in, page.js untouched | additive |
| P2 | `pane-walk` | `src/disc.js`, `src/pane-painters.js`, `src/plan-painter.js`, their tests | steps 6-8 | the choosing sites at 572, 692, 753-756, 807, 828-840, 866, 1015-1020; 16 writes of `lastRenderPath` read from rows |
| P3 | `clocks-register` | 27 lines of `src/page.js`, by its holder | the block goes; one call | 3 replaced methods |

## 5. The proofs

- **`pane-tape`**, built first, a proof of the design's own. The cut-off architect's 447 spoilings of `D.draw` (`S/design/ps_mutants.out.json`): 263 seen, 184 not: 68 marks, selections, names, rings (the cells' scenes are empty), 39 arguments handed to a painter (the stand-ins record none), 29 seam f, 8 a zoom step, 7 a rim key revisited, 5 the globe's phone rule. Done when every spoiling of seams a to e, g, h is seen or listed by hand as equivalent: real scenes of `3333`, `*632`, `2222`, a frieze and `532` with marks, selections and names; each painter call's arguments digested; zoom runs; revisits; `screen` and `matchMedia` stubbed both ways.
- **`disc-cut`**, each commit: the pane tape, three seeds of 20,000 cells, the same as `BASE`; the unit suite (`chain-gl`, `zoom-render`, `scrolls-and-black` run `createDisc`). Steps 2 and 3 add twins (`tools/lib/plan-proof.mjs`): `uhpCollarInfo` over real half-plane scenes with collars, commas and weaves; `lodStateOf` over the six paths × `lastPatScale` × `lastDrsTier` × `lastLod` × `lastCoarseCollar` × a grid of `bi`. At the lane's end: golden frames `--sample`, the four classes, and once with WebGL2 withheld.
- **`clocks-guest`**: a twin of `guest()`'s `blurInfo` and `renderPath` against `page.js:2010-2018` from git, over taps, steps, passes, marks.
- **`pane-walk`**: the old `D.draw` kept as legacy and run on the same stand-in beside `planPane`: the questions asked and their order, the rows tried, each `setVisible`, each clear of `#c2`, and the six readers afterwards. Golden frames `--sample`, four classes, and with WebGL2 withheld.
- **`clocks-register`**: a pane-tape cell turning to the Clocks mid-run, a guest stand-in recording `isOn`, `setOn`, `sync`, `sphereOverlay` in order; golden frames of the Clocks and Scrolls on the disc, half-plane, Riemann's sphere and globe, dragged and played.

**Asked where they are today**, in every step: `withZoomStep` (544) once a draw, before any world, B too, and in `reprojectGL` with its undo; `ensureDomainGLPass` (693, 806), which makes the folding pass, at 806 before `useDomainGL` is read; `canRender` (706), which memoises the domain and probes formats; `isReady` (807), last of its chain; `syncChainGLSize` (707, 808) only when folding is tried; `prep2DPool` (757, 1031) and `underPaint` before `blurCanvas2D`; `chainGL.blurInfo()` after the draw (593, 877); the Clocks' `isOn()` before the draw, `sphereOverlay`, `setOn`, `sync` after; `D.chainGL()` asked by draw2 after the draw (`page-loop.js:1109`).

## 6. The order

Before P1: take-out lane 15 (`disc-painters`) holds `disc.js` and waits; it runs after P2 and reads its lines again (its own rule). Lane 9 (`clocks-waves`) lands before `clocks-guest`.

- **P0**: `pane-tape` alone. It needs no source file, so it may start now.
- **P1**, side by side: `disc-cut` and `clocks-guest`. `disc-cut`, a commit each: (1) the four worlds into inner functions, nothing else; (2) seam f to `disc-uhp-collar.js`; (3) `lodState` to `pane-report.js`; (4) in `drawPlane`, seam e to `choosePlaneGL(o, f, out)` (`out.usedGL`, `glWeave`, `glCommas`), then g to `planeRimOnly` (true where `D.draw` returned), then h to `drawPlane2D`; (5) in `drawProjected`, 692-746 to `tryProjectedGL`.
- **P2**: `pane-walk`: (6) the rows, each a body or a try of P1 registered by name, `lastRenderPath` written from the row's `path`; (7) the conditions to `planPane`, the bodies walking `plan.tries`, a refusal pushed on `out.could`; (8) `D.setUnder`.
- **P3**: `clocks-register`, by whoever holds `page.js` once take-outs `shell` and lane 16 have landed.

No lever lane holds these files. The frame plan holds `page-loop.js` only (`plan/pattern` changes it, `plan-pattern.js` and its test): draw2 goes on handing `useDomainGL`, `planPane`'s first condition.

## 7. Left where it is

- Every engine's insides: `createChainGL` (1,784 lines) and `createClocksView` (1,230), the folding pass, the sphere painter, the 2D painters. A reason at each of chain-gl's refusals (blurCanvas2D 8, reproject 6, renderSphere 3) comes later, in `chain-gl.js`.
- The Ripples: drawn by `fluid-loop.js` (`:305`, `:1069`), lane F's file. Their row waits for F; the GL tape's `waves` cells prove it then.
- The `last…` lets stay lets: gathering them into one record is a rename of 16 variables over about 150 sites, for after.
- draw2's conditions (plan-pattern's); the readers outside the disc that compare a path's name (r4's); the warmers stay `D` members.

## 8. Risks

- **A body's `return`.** It now leaves only the body; `D.draw` must `return body(...)`. Seen by the pane tape (tried: a spoiled body differs in 52 to 284 of 4,000 cells).
- **A local rebound in a body.** `D.draw`'s top-level locals before 784 are all `const`; `usedGL`, a `let` read across e, g, h, rides in `out`. The tape sees it.
- **An object a frame.** The preamble's literal allocates per draw: pass one frame record the disc keeps and fills, as the spec's `s` and `out`. Counted on the stepped clock.
- **No guest set.** Tests hand `underPaint` and `underMesh` themselves: the unit suite.
- **The pane tape is no card**: golden frames close each wave.

## 9. Seen, left as it is

- `lodState().renderPath` reads `lastRenderPath`; `disc.renderPath()` is replaced by the Clocks: they differ while the Clocks' sphere shutter is on (`page.js:2018`, `disc.js:1217`).
- After a refused ring shutter with no guest the picture is painted twice: into the pool (759), then again (779).
- The globe's phone rule differs between drawing (573-576: the screen, or a coarse pointer and the window) and warming (1159: the window only).
- `ensureDomainGLPass()` (806) runs on frames that pass `useDomainGL: false`.
- `canUseChainGL(o.collar)` is walked twice in one draw (807, 828).
- From the end proposal, not checked by me: the 2D shutter's onset 1.5 px (1015) against chain-gl's 1.65 (1596); a frame drawn twice spends its zoom step in the first draw.

## What was tried

`S/design/ps2_cut.mjs` cuts main's own `D.draw` into four inner functions by script (preambles bind 3, 7, 23 and 30 names), serves it to Node from memory, and runs it through the earlier harness's cells against `route()`. 20,000 cells, main and the cut: 0 differ, 0 threw, 87 distinct tapes each, the same paths and leaves. `D.draw` becomes 77 lines. One spoiling in each moved body is still seen: 284, 267, 53, 52 and 161 of 4,000 cells differ. Not tried: steps 2-8, real scenes, a browser.

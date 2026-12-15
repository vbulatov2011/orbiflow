# The pane's painters: the simplest end

*Architect's proposal, Sun 13 Dec 2026, at main `791c7f8`. Read whole: `src/disc.js`, `plan-pattern.js` (uncommitted, in its worktree), the pane inventory, the audit's disc-01, shell-02, CC-X1, CC-X2, the fixes that wait. Read for their faces and for where they give up: `chain-gl.js`, `domain-gl.js`, `clocks-view.js`, `waves-gl.js`, `page.js`, draw2. Not read line by line: `sphere-gl.js`, the 2D painters, the Clocks' three GL files. No repository file changed; no test, build or browser ran.*

## 1. The claim

Every painter of the pane gets one face of five members and one row of one table, and the pane keeps one record of what was drawn. Which painters to try, in what order, and what stands when one cannot, is one pure stage beside `plan-pattern.js`; `D.draw` makes its view, walks the list and files the record, and holds no condition that chooses. A new painter, a mend of one, or a new field of telemetry then reads the table, the stage and one painter (about 300 lines), where today it reads `D.draw`'s 560 lines, three methods `page.js` replaces from outside, and nineteen lines that compare a painter's name.

## 2. The modules

| Module | Exports |
|---|---|
| `src/plan-painter.js` (new, pure; `ask` and `settle` are plan-pattern's) | `planPane(view)` → `{ world, painters, last, lastFrom, hide, under }`; `planOverlay(view, drew)` → `rim`, `full` or `kept`; `PATHS`: each painter's old name, which the telemetry keeps |
| `src/pane-painters.js` (new) | `PAINTERS`, thirteen rows (name, layer, engine); `createPainters(host)` → `{ add, answers, draw, drew, warm, release }`; `checkPainter` |
| `src/pane-report.js` (new, pure) | `DREW`, the record: `painter`, `could` (who could not, and why), `shutter`, `marks`, `scale`, `rimOnly`, `under`; today's answers made from it: `pathOf`, `blurInfoOf`, `lodInfoOf`, `lodStateOf`, `overUnder` |
| `src/disc.js` | `D.view(o)`, `D.draw(plan, scene)`, `D.painters` |
| every painter | `caps(view, q)`: one answer, with no effect on the picture or the record; `draw(plan, scene, out)`: true, or false with `out.why`; `drew()`; `warm(plan)`; `release()`. A guest also has `lend` (`into`, `mesh`) |

The rows. On the pane's GL canvas: `folding` (domain-gl), `strands-gl`, `mesh`, `2d-blur`, `sphere-gl`, `reproject` (all chain-gl). On its 2D canvas: `2d`, `flat-2d`, `sphere-2d`, `bad`. Under it: `clocks` and `scrolls` (one module), `ripples` (waves-gl).

**What each may still know.** A painter: its GL, its caches, the chart's mathematics, the lists it is handed. Not another painter, the fallback, the print's name, the device, a meter. `disc.js`: canvases, sizes, charts, names, the 2D layer and its rim. `chain-gl.js`: the GL host (context, canvas shown or hidden, pools, shutter passes, probe, timer). `page.js` registers, and replaces nothing.

Of the fixes that wait, SC2, SC9 and SC11 become rows of `planPane`; SC3, cw-01 and cw-03 become `warm(plan)`, handed the plan of the frame that will move; mr-02, mr-05 and mr-06 fields of `DREW`, set in one painter.

## 3. Three examples

**The choice** (`src/disc.js:807`, `:848`, `:1057`):

```js
if (o.useDomainGL !== false && !hasAnyWeave && (!hasAnyCommas || !!flag('commas.gl')) && (!hasAnyCollar || canUseChainGL(o.collar)) && domainGLPass && domainGLPass.render && (!domainGLPass.isReady || domainGLPass.isReady())) {
if (usedGL) lastRenderPath = 'chain-gl';
lastRenderPath = '2d';
chainGL.setVisible(false);
ctx.drawImage(pat2d, 0, 0, W, H);
```

After:

```js
// plan-painter.js
if (v.useDomainGL !== false && !v.weave && (!v.commas || v.commasGl) && (!v.collar || v.collarGL) && (yield 'folding.ready')) painters.push('folding');
return done({ world: 'plane', painters, last: '2d', lastFrom: 'pool' });
// disc.js
for (const name of plan.painters) { if (P[name].draw(plan, scene, out)) break; out.could.push(name, out.why); }
```

**The Clocks** (`src/page.js:1995`, `:1997`, `:2004`, `:2018`):

```js
disc.draw = (o) => {
o.underPaint = under;
clocksSync(); clocksView.sync(o);
disc.renderPath = () => (clocksView.shuttered() ? '2d-blur' : way.call(disc));
```

After: `disc.painters.add(clocksView.painter)`. The plan says `under: 'clocks'`; `mesh` and `2d-blur` ask its `lend`; the walk ends with `P[plan.under].draw(plan, scene, out)`, which is today's `sync`; `pathOf` holds the last line.

**What was drawn** (`src/disc.js:1211`, `src/page.js:2016`, `src/page-fidelity.js:652`):

```js
const base = lastDomainInfo || (chainGL && chainGL.isActive && chainGL.isActive() && chainGL.blurInfo ? chainGL.blurInfo() : { blurActive: false, … });
return { ...b, blurActive: true, blurTaps: taps, effectiveTaps: Math.max(1, Math.floor(taps / steps)), … };
|| (marksVisibleNow && (!blurNow || (pathForGhost !== 'sphere-gl' && !bInfo?.drewCones)))
```

After: `painters.drew()` is the one record; `D.blurInfo = () => blurInfoOf(painters.drew())` answers the old readers until r4 takes them.

## 4. The lanes

| Lane (wave) | Owns | Does | Moves |
|---|---|---|---|
| `pane-tests` (0) | `test/zoom-render.test.js`, `test/clocks-warm.test.js` | pinned source text becomes tests of behaviour | 8 strings of `disc.js`, 1 of `page.js` |
| `pane-tape` (0) | the pane's script of `tools/plan-tape.mjs`; one switch of golden frames, WebGL2 withheld | `createDisc` and its engines on recording stand-ins for WebGL2 and the 2D canvas | no source |
| `pane-choice` (1) | `src/disc.js`, the three new modules | section 6, cuts 1 to 4 | 13 `let`s to one record; 171 lines; 29 choosing sites; 16 writes of the path to one |
| `host-record` (1) | `src/chain-gl.js` | 17 `last…` variables become one record; a reason at every `return false` | no line that draws |
| `clocks-face`, `ripples-face`, `folding-face` (1) | `src/clocks-view.js`; `src/waves-gl.js`; `src/domain-gl.js` | the face over what stands: `sync`, `warmAtRest`, `why`; `render`, `scheduleWarm`; `canRender`, `isCrisp`, `isCoarse`, `render`'s ten reasons | old members stay: the tests call them |
| `pane-walk` (2) | `src/disc.js`, `src/pane-painters.js` | each body becomes a painter, a commit a world; then the walk | 420 lines; `D.draw` from 560 to about 40 |
| `clocks-under` (3) | 27 lines of `src/page.js`, by whoever holds that file | Clocks and Scrolls registered; the block goes | 3 replaced methods |
| `plan-joins` (3) | `src/page-loop.js`, by plan-pattern's owner; one line of `src/fluid-loop.js` | draw2 asks `planPane` through `painters.answers` and hands the plan; reprojection and warming go through the registry; `ripples` registered | `useDomainGL`'s three values; the 5 sites that try |

## 5. The proof of each lane

Cells are named as the golden tool's `--list` names them.

- `pane-tests`: each new test fails on a spoiled copy.
- `pane-tape`: two tapes of main are equal; a swapped `setVisible` is seen.
- `pane-choice`: twins against the old lines, cut by script from `git show 791c7f8:src/disc.js`: `lodStateOf` and `blurInfoOf` over paths, scales and steps; the collar radii over real half-plane scenes; `planPane` and `planOverlay` as in section 10, the old `createDisc` kept as legacy. The tape of every painter. Golden frames with their facts (painter, shutter, scale, detail): the sample as desktop, tablet and phone, and once with WebGL2 withheld.
- `host-record` and the faces: their unit tests, unedited; the tape of chain-gl's five painters, of the Clocks' four ways, of the Ripples.
- `pane-walk`, a commit each: that world's tape and cells. Bad: `23-any-any-rest`. Sphere: `star532-globe-chain-drag`, `star532-stereo-chain-zoom`. Flat: `star2222-riemann-chain-drag`, the sample's frieze cells. Plane: `237-disc-pebbles-play16`, `3333-uhp-chain-drag`, `3333-disc-chain-slider`, the sample's Weave and Kagome.
- `clocks-under`: a twin of `overUnder` against `page.js:2010-2018`; a tape whose print becomes Clocks in mid-run; `3333-uhp-scrolls-dragfast`, `3333-disc-clocks-zoom8`, `star2222-riemann-scrolls-play1`, the Clocks on a globe.
- `plan-joins`: plan-pattern's own twin; every cell; `237-disc-chain-dragfast` as a phone (reprojection).

## 6. The order

Wave 0 first. Wave 1's five lanes run side by side, and `pane-choice` alone is the first landing. Then `pane-walk`; then wave 3's two, side by side. The lever lanes may have `waves-gl.js` and `domain-gl.js` after wave 1, `chain-gl.js` after wave 2, `clocks-view.js` after wave 3.

`D.draw`'s cuts, each provable alone:

1. The record of what the last frame drew, its four readers as views.
2. Seam f, the half-plane's collar radii (64 lines). It stays after the painter: it reads who drew.
3. Seam a with the lists of what is shown: `D.view(o)`, once a draw.
4. The conditions that choose, read from `planPane`. The bodies stand.
5. The bodies: b, c, d, then e, g, h.
6. The Clocks; then the plan from draw2.

Inside every cut `setVisible`, `resetBaseCtx` and the writes of `c2RimKey` keep their order, line for line.

**Asked when they are today.** The folding painter's questions make its pass at the first of them (two programs, a buffer) and keep the cell: they stay steps of the plan. `renderSphere` makes its pass at its first call. `renderSphere` and `blurCanvas2D` clear the sharp anchor before they know whether they can draw. `withZoomStep` reads the clock and notes the zoom once in every draw, and in every reprojection tried. `clocksView.isOn()` is asked before the pane draws; `setOn` and `sync` come after. `disc.chainGL()`, `canReprojectGL()` and `lodInfo()` answer for the last draw, so they are asked after it.

## 7. Left where it is

- The insides of `createChainGL` (1,784 lines) and `createClocksView` (1,230): their records and faces only. The shutter's cut (after CC-5) and the Clocks' ways come later, each by its tape.
- Chart mathematics and shaders. The pane's levers (onsets, scales, taps): the lever lanes'.
- draw2's conditions: plan-pattern's. The ten lines outside the disc that compare a name: r4's, on today's views.
- `redraw`, the probe and the GPU timer, on the host. The Jets and the guest pane: no row yet.
- The 2D painters' layers, the rim, Kagome's twin: the take-out lane's.

## 8. Risks

- **#c2 cleared in another frame.** Seen in the tape's count of `clearRect` a frame, and in `test/chain-gl.test.js:708`.
- **A question asked earlier or more often**: a compile in another frame. Seen in the twin, which compares the questions and their order.
- **A stale answer made fresh.** `blurInfo` after a fluid's skipped overlay answers for the frame before; its view must too. Seen in the golden facts.
- **A record made every frame.** `view`, `plan` and `out` are kept and filled; counted on the ruler's stepped clock.
- **Tests hand `D.draw` part of a bag.** `D.view` takes what they give; the unit suite says.
- **Take-out disc-02 removes `setDomainGLPass`**, the twin's only seam for a scripted painter: it waits for `painters.add`.
  (It did not wait: the take-out lane `disc-painters` landed it before P1, in the twelfth landing of Mon 14 Dec 2026.
  `spec-painters.md`, section 4, says what follows from that.)

## 9. Seen, left as it is

- A 2D shutter wanted from 1.5 px (`disc.js:1015`) is refused up to 1.65 px (`chain-gl.js:1596`): the frame is shown sharp from the pool, at 0.55 to 0.75 of the screen's pixels.
- After a refused ring shutter with no guest the picture is painted twice (`disc.js:759`, `:779`).
- `page-loop.js:1109` asks whether the GL canvas is shown, not whether the folding painter drew; `:695` takes the same for "the sphere painter can".
- A frame drawn twice has spent its zoom step in the first draw.
- `lodState().renderPath` and `disc.renderPath()` differ while the Clocks' sphere shutter is on (`page-fidelity.js:508`, `:646`).
- Warming and drawing disagree: the phone's rule (`disc.js:573`, `:1159`), the folding painter's options (`:1107`), the Clocks' marks (SC3).
- Dead: four members of the disc (disc-02), the screen program's warm-up, `getBlurTarget`'s fifth argument.
- The onsets 1.5, 0.75 and 0.01 px; three tables of scale.

## 10. What was tried

`scratchpad/design/painters-end-twin.mjs` runs main's own `createDisc` on stand-ins, with chain-gl's `render`, `blurCanvas2D` and `renderSphere` and the folding pass replaced by scripted ones that only answer "drew" or "could not", and sets each draw against a `planPane` of forty lines that never sees the disc. 80,000 seeded cells (eight views; collar, weave, figures; fluid, guest, the Clocks' hooks; four speeds; marks, selection, names, flags; the painters' answers). Compared: the painters tried and their order, the questions asked of the folding painter, the final path, every `setVisible`, the pool's picture after a refused shutter, rim-only. None differs. There are 36 outcomes; the longest is `folding > strands-gl > 2d-blur`, ending on the pool's picture. A plan spoiled by one number (the 2D shutter's onset, 1.5 to 0.5 px) differs in 198 of 20,000. 3% of the draws stopped in a 2D painter on the stand-in scene: their tries and questions were still compared, and 0.7%, cut before a 2D shutter, were not judged. It taught three facts a plan must be handed: the chart as normalised, whether names are owed (the pane's memory), whether a guest painted under. Not tried: an edited `disc.js`, real scenes, the Clocks' own module, a browser.

# The take-outs and merges, in lanes

Written Sun 13 Dec 2026, 13:24, by the reader that orders the take-outs (step 8 of the refactor). Nothing in the
repository was changed.

What was read: section 7 of last night's audit (134 rows, `scratchpad/audit-7.txt`); the ten readers' lists beside this
file (207 items, each read by its reader at main `df5c945`); and the code of today, main at `791c7f8`.
The lanes are also data: `lanes-work/plan.py` holds them and checks the rules of section 2 (`python3 lanes-work/plan.py`).

**Handed over, Sun 13 Dec 2026, 15:50 (the integrator).** The tests' spec (`tests/spec-tests.md`, lane `pins-first`) takes
three things out of this plan's second wave, because the lever lanes may not edit tests and these text tests would
stop them: **fluid-99** in lane `fluid` (the 37 assertions on source text), **fluid-99's part in lane
`waves-shaders`** (the six text assertions at `test/waves.test.js:407`), and **lane `disc-painters`' lines of
`test/zoom-render.test.js`**. The lanes `fluid`, `waves-shaders` and `disc-painters` do not begin those items; they
take the files as `tests/pins-first` leaves them. Also from that spec: sw-28 (the tools lane's part of
`tools/check.mjs`) waits for the tests' lane `ids` and goes with its lane `split`; sw-37 (`test/_gl-mock.js`) stays
with take-out lane `fluid`, and the tests' lane `stand-ins` adopts it after.

His word since the readers read (13:10, quoted in commit `791c7f8`): "The focus here is to refactor things for
performance without changing functionality. Anything that can be done after refactoring should be put away, should be
paused." So a lane here holds dead code and exact duplicates only. What a reader listed that would change what the
page does, or only make it faster, is in section 5 under "Waits with the fixes".

## 1. The lists against today's code

Main moved while this was written: from `df5c945` (the readers') to `afbe7d0` (12 commits; 51 files of src, tools,
test and collector), then to `791c7f8` (four commits: the built page, one test, and documents). So every item was
read again, four ways:

1. For each of the 51 changed files, the count of every name before and after: a name's count can change nowhere else.
2. The readers' own scans run again on today's tree (`dead3.mjs`, `unused-imports.mjs`).
3. By hand, every item that cites a changed file.
4. Every `import` and `export … from` statement that names an export a lane deletes (`lanes-work/importers.py`):
   a module fails to link on a name that is gone, even one it never uses.

What came of it:

- **Nothing a reader called dead has gained a user.** Dead bindings 137 to 139, unused imports 37 to 40 (in 23 files),
  re-exports nobody imports through 47 to 47.
- **New since the readers read** (commit `b20385d`, the sphere's dashes, and the telemetry commits):
  `stampPeirceStroke` in `src/sphere-draw.js` (1023-1042, 20 lines) has no caller; `src/disc-paint-sphere.js` imports
  `norm3` and no longer uses it; the new `src/sphere-dashes.js` is a fifth private copy of `dot3`, `cross3`, `norm3` and
  `xform3`; `src/repro.js` exports `SUPPORTED_REPRO_OPS`, which nothing reads; `src/skip-log.js` and
  `src/skip-log-capture.js` import `round1OrNull` and do not use it. The first three are in the lanes; the last two are
  left to the meters' step, whose files they are.
- **Three corrections to the readers' lists.**
  - CC-3b says nobody imports the colour helpers through `src/chain-gl-geom.js`. `src/chain-gl-layers.js:8-15` does
    (`rgbToLin`, `parseHexRgb`, `safeHexRgb`, in an import of several lines), and so do three tests. That re-export goes
    only as R2-08 has it: the importers pointed at `gl-math.js` first.
  - sw-22 lists `compileShader` and `createProgram` of `src/gl-utils.js` as dead. `src/fluid-gl-programs.js:10,12`
    re-exports them, so they go in the commit that cuts that list (fluid-10, wave 2), not before.
  - sw-22 lists `isMirrorDouble` of `src/tree.js` as dead. `src/model.js` still names it in an import it does not use
    (pt-01b removes that): the two are different lanes' files, so tree.js's line waits for wave 2.
- **Two pairs of rows that pull against each other.** disc-03 takes the word `export` off `DOMAIN_MAX_FOLD_STEPS`
  (`src/domain-gl.js:27`), and disc-07 moves the CPU mirrors, which take it as a default, to test/support, from where
  they must import it: it stays exported. fluid-03b takes `export` off `SCREEN_TO_QPIC_GLSL`
  (`src/fluid-shaders-display.js:582`), and sw-33 has `waves-gl.js` import it: it stays exported too.
- **Lines that moved** in the changed files (the readers' numbers are `df5c945`'s):

  | Item | Then | Today |
  |---|---|---|
  | fluid-01, the key `wantDomain: false` | page-loop.js:662 | :666 |
  | lm-01, the one call of `noteMotion` | page-loop.js:1478 | :1489 |
  | lm-08e, the `__FN_BUILD__` fallback | page-fidelity.js:927 | :948 |
  | lm-08e, the second read of the build time | skip-log.js:807-808 | :1261-1263 |
  | lm-05, the second list of ten input types | vsync.js:1029 | :1289 |
  | shell-04, the three `prefers-color-scheme` blocks | page.css:9, 509, 674 | :9, 505, 670 |
  | shell-07, the line with two live and two dead selectors | page.css:454 | :450 |
  | uv-02, `pointer-events: none` on the guests | page.css:825, 836 | :821, 832 |
  | shell-04, `mq` and `onMq(mq, theme)` | page.js:95, 2096 | :95, 2098 |
  | shell-05, escHtml inside attribute values | page-cards.js:17, 153 | :138 only (`triesHtml` is gone) |
  | g3d-04, `GLOBE_SHADE_GLSL` in the two chart shaders | sphere-gl.js:1283, 1464 | :1284, 1465 (3,134 lines now) |
  | g3d-05, g3d-07 | sphere.js:986, sphere-draw.js:82 | :1043, :83 |

- **Changed shape.** sw-17: `tools/perf/stepped-cost.mjs` got a stepped clock of its own with unit tests on main
  (T1, `260eaea`), and plan/ruler rewrote `tools/lib/stepped-page.mjs` and `stepped-cost.mjs` the same day; which
  clock is the one to keep is no longer the readers' answer. sw-28: `tools/check.mjs` is 29,354 lines and 215 sections.
  sw-21: `fmtSignedDelta` is no longer exported, and still has no caller.
- **Four rows of the audit no reader took** ("Load and bundle", "Measured in the browser"). The `MATH_CACHE` slot is
  still replaced and still in no template (`tools/build.mjs:33`, `:249`): in the lanes as `audit-LB1`. Stripping GLSL
  comments and indentation at build (about 12 KB gzipped by the audit's own check; `--charset=utf8` buys nothing) is a
  build pass to add: it waits with the fixes. The compile pumps are fluid-13; the mesh sanity walk is g3d-11.

## 2. The rules the lanes are held to

1. **A lane owns files, and no two lanes of one wave touch a file.** Checked by script over every item's files. An id
   can stand in more than one lane: each lane has the part of it that is in its own files.
2. **Wave 1 touches none of the levers wave's files**: `src/page-loop.js`, `src/disc.js`, `src/governor.js`,
   `src/fluid-gl-programs.js`, every `src/fluid-*.js`, `src/sphere-gl.js`; nor what the foundations hold
   (`tools/lib/stepped-page.mjs`, `tools/perf/stepped-cost.mjs` and `traces.mjs`, the golden-frame and by-case files,
   `src/device-profile.js`, `src/plan-pattern.js`).
3. **No step changes what the page does.** Each step names its proof:
   - `bundle`: source only (esbuild drops it already), so the built page comes out byte for byte, but for its stamp;
   - `same`: the page gets smaller, or the same code comes from one place: golden frames against origin/main with none
     differing, and the GL tape the same;
   - `tape`: as `same`, but GL calls go or a shader's text changes by design, so the tape differs in the way the step
     says and in no other;
   - `units`: tests or tools only.
   A lane marked "may change a frame" edits code that draws; its section names the views to compare.
4. **Inside a lane the steps are in order**: names and dead code first, then what goes with its tests, then merges. A
   merge names its helper's file and the lane that owns it; where the other half is in the levers wave's files, the
   helper is made in wave 1 and adopted in wave 2.
5. **A deleted export takes every import of it along, in the same commit.** The cross-lane cases are scheduled
   (section 1). A unit test outside a lane's files that fails for a lane's change is a reason to stop and report, not to
   edit it.
6. **Generated files are the integrator's.** `src/geo-worker-data.js` bundles 46 source files, so nearly every lane
   changes what it should hold: no lane commits it but `worker-and-build`, and it is made again after each lane lands
   (`node tools/build-geo-worker.mjs`). The same for `docs/`. `src/famous-data.js` is `model-tc-pattern`'s (a unit test
   compares it with its generator).
7. **38 source files are read as text by unit tests** (`lanes-work/texttests.json`). When a pinned line has to move,
   the assertion becomes a test of what the code does, in the same commit.
8. **No device code**: `tools/jerk-daily` (but its tests and the mini's own files), `tools/sync-android.mjs`,
   `tools/perf/bench-android.mjs`, `tools/lib/devices.mjs`, `src/signature.js`, `src/kinds.js`. No lane touches them.
9. **Numeric copies that differ on purpose stay** (LESSONS.md, section 4): tilesWithin's flat tolerance, weave's
   widened one, the fluid's fold tolerances, the three disc-to-hyperboloid clamps, the two ray tolerances, h2.js's
   distance, the two axis-angle rotations and tc-over's gap (each differs from its twin in the last bit), the gcds
   that answer 1 for (0, 0).
10. **The fix lanes are gone.** The four that had begun (the Scrolls' walk, mesh and warm-up with the pop
    meter and the ball; the top line at 120 Hz; the governor's way back; WebKit's late frames) were stopped with
    nothing committed (`791c7f8`): their files are as on main.


## 3. Wave 1: beside the levers wave (6,183 lines, twelve lanes)

All twelve can run at once, beside the levers wave. 4,788 of the lines are vendored code. By proof: 991
lines are in steps whose built page must come out byte for byte (`bundle`), 5,066 in steps where the page changes
(nearly all of it by getting smaller), 126 in tests and tools.
What leaves the shipped page: about 142 KB of worker string, about 68 KB of minified vendored code (the audit's
measurements), 6.5 KB of catalogue and 3 KB of stylesheet.

The last column says where a lane's files are also the ground of a later step of the refactor (5: meters and
telemetry; 6: page state; 7: painters). Such a lane lands before that step begins, or after it and read again.

| Lane | Lines | Items | Files | May change a frame | Also the ground of |
|---|---|---|---|---|---|
| `vendor-folding` | 2,912 | 5 | 20 | yes | nothing |
| `vendor-pane` | 1,653 | 8 | 10 | yes | nothing |
| `guest-views` | 315 | 3 | 12 | no | nothing |
| `unfold` | 206 | 7 | 8 | yes | nothing |
| `model-tc-pattern` | 272 | 14 | 24 | no | nothing |
| `tiler` | 237 | 7 | 10 | no | nothing |
| `chain-weave` | 83 | 10 | 23 | yes | step 7 (painters): chain-gl.js, chain-gl-layers.js, disc-paint-2d.js, euclid-draw.js |
| `clocks-waves` | 35 | 4 | 6 | yes | step 7 (painters): clocks-view.js, waves-gl.js |
| `loop-meters` | 206 | 11 | 13 | no | step 5 (meters and telemetry): fidelity.js, page-fidelity.js, skip-log.js, skip-log-format.js, vsync.js, perf.js |
| `shell` | 121 | 10 | 15 | yes | step 6 (page state): page.js, page-ui-input.js |
| `globe-and-surface` | 88 | 8 | 15 | yes | step 7 (painters): disc-paint-sphere.js, sphere-draw.js |
| `worker-and-build` | 55 | 4 | 8 | no | nothing |
| **all** | **6,183** | | | | |

### 1. `vendor-folding`: 2,912 lines, may change a frame

Owns: `src/vendor/folding/domain.js`, `src/vendor/folding/folds/crosscap.js`, `src/vendor/folding/folds/index.js`, `src/vendor/folding/folds/roll.js`, `src/vendor/folding/geom.js`, `src/vendor/folding/groups.js`, `src/vendor/folding/hyperbolic/h3.js`, `src/vendor/folding/hyperbolic/orbifolds.js`, `src/vendor/folding/hyperbolic/tiling.js`, `src/vendor/folding/mesh.js`, `src/vendor/folding/palette.js`, `src/vendor/folding/pattern.js`, `src/vendor/folding/patterns/paisley.js`, `src/vendor/folding/replicate.js`, `src/vendor/folding/sdf.js`, `src/vendor/folding/shapes.js`, `src/vendor/folding/timeline.js`.

New files of its own: `test/paisley-pinned.test.js`, `test/folding-mesh-ident.test.js`, `test/folds-golden.test.js`.

| Step | Item | Lines | Proof | What |
|---|---|---|---|---|
| 1 | uv-01 | 780 | same | Paisley's search, the hole tile and their helpers; glyph, shapeOf, decimate, place, WINNERS, GROWN stay. 20.9 KB minified. |
| 2 | uv-05 | 550 | same | checkerboard, rings, registry, fillPrint; printFor keeps paisley and null. 7.9 KB. (The renderer's modes 1 and 2 are wave 2, lane hands.) |
| 3 | uv-06 | 300 | same | = sw-07. Figure-8 Klein fold, round2, spec, twist, stem; TUNE.klein.density stays. 5.5 to 6.3 KB. |
| 4 | uv-04 | 885 | same | the wavy cut: domain.js first (a plain cut, 585 lines), mesh.js as a second commit behind the byte-for-byte mesh test. 12.0 KB measured and about 6 more. |
| 5 | uv-13 | 397 | bundle | = the folding part of sw-10, sw-09 (groups.js' eight geom names) and sw-14 (tiling.js dist). |

Frames to compare: Unfold of each of the 17 flat groups from the tile to the pattern (the mesh); xx and 22x, *x and the Möbius band (the folds); the Commas print (glyph). In node first: buildMesh byte for byte for the 17 groups, fold.at(t) over a grid of t.

### 2. `vendor-pane`: 1,653 lines, may change a frame

Owns: `src/vendor/motion/ideal.js`, `src/vendor/motion/ios-120hz.js`, `src/vendor/motion/motion-60hz.js`, `src/vendor/motion/pattern-ext.js`, `src/vendor/motion/pattern-gl.js`, `src/vendor/psu.js`, `src/vendor/sym/domains.js`, `src/vendor/sym/orbifold.js`, `src/vendor/sym/pairs.js`.

New files of its own: `test/ideal-live.test.js`.

| Step | Item | Lines | Proof | What |
|---|---|---|---|---|
| 1 | pt-13a | 700 | same | plane and sphere branches, outline and note, trace, auto-play and timing API, read-back. About 15.5 KB with pt-13b. Then read again what nothing reaches: vendor/sym/motifs.js and pairs.js have no other importer. |
| 2 | pt-13b | 190 | same | the pane's own drag, release and coast, which the page's capture listener keeps from starting. |
| 3 | pt-05 | 25 | same | merge, in the same change as pt-13a: one buildKleinNorms and discToKlein (keep pattern-gl.js's), one scalesOf(area). |
| 4 | lm-02 | 599 | same | = sw-08. After pt-13a (four of its nine live names lose their caller). All source but one call at load (GH_BASE). |
| 5 | lm-03 | 31 | same | eInv, tapPhase, FLOW_FS, restore, blitSharp; the three shader comments that name tapPhase stay as they are (shader text). |
| 6 | sw-10 | 80 | bundle | the motion, psu and sym part: psuBoostTo0, psuRotate, psuRotAtX, psuAxisOfTrans; seven domains; fval; pairCss. |
| 7 | sw-29 | 8 | same | setAutoRelock, dismissBanner, stopProbe. Not setAuto120Ready: the auto120 mode is his to decide. |
| 8 | sw-34 | 20 | same | merge: ideal.js takes psuNorm, psuInv, psuMul from psu.js, where the bodies are the same (LESSONS 4). |

Frames to compare: The Pattern pane on a hyperbolic surface with a handle, Commas print: its pixels in GL and in the 2D fall-back (more than 32 tiles, or WebGL2 withheld), before and after; pane.state() unchanged; a pointerdown on #p2 leaves the pane's V alone.

plan/pattern, as it stands, is src/plan-pattern.js and page-loop.js: it does not touch the vendored pane.

### 3. `guest-views`: 315 lines, no frame can change

Owns: `src/api.js`, `src/unfoldview.js`, `src/vendor/zipper/geo/features.js`, `src/vendor/zipper/geo/layouts.js`, `src/vendor/zipper/geo/vec.js`, `src/vendor/zipper/render3d.js`, `src/vendor/zipper/stage.js`, `src/vendor/zipper/turning.js`, `src/vendor/zipper/zipper/engine.js`, `src/vendor/zipper/zipper/moves.js`, `src/vendor/zipper/zipper/view.js`, `src/zipview.js`.

| Step | Item | Lines | Proof | What |
|---|---|---|---|---|
| 1 | uv-02 | 118 | same | = sw-01b. Unfold's own drag, fling and spin; 11 listeners. |
| 2 | uv-03 | 190 | same | = the zipper part of sw-10, sw-09, sw-14. Only stage.js's 43 lines ship. stage.stopAll and both theme listeners stay. |
| 3 | uv-08 | 7 | same | merge: one pageShutter, exported from api.js (owner: this lane); smooth from unfold-handle.js. The two hex parsers stay. |

Checks: The browser sections on Unfold and on Zip it up; test/pacer-beats and test/wheel-slide (which pins one line of unfoldview.js that stays). What goes is code no pointer reaches.

Unit tests that read its files as text: wheel-slide, ziprail.

### 4. `unfold`: 206 lines, may change a frame

Owns: `src/unfold-handle.js`, `src/unfold-hyp.js`, `src/unfold-open.js`, `src/unfold-sph.js`, `src/unfold.js`, `src/vendor/folding/hyperbolic/print.js`.

New files of its own: `src/unfold-copies.js`, `test/unfold-print-hash.test.js`.

| Step | Item | Lines | Proof | What |
|---|---|---|---|---|
| 1 | uv-13 | 33 | bundle | printSd, darkShare. |
| 2 | uv-16 | 1 | bundle | __test only; journey.js and countsFor are left (tests use them). |
| 3 | sw-14 | 1 | bundle | the unused import EDGE_XRAY. |
| 4 | uv-14 | 9 | same | merge: qmul from turn.js (bit-identical). |
| 5 | uv-07 | 30 | same | merge: bakeDiscs moves into hyperbolic/print.js (helper's file; owner: this lane), bakePrint calls it. The bucket grid's fault stays in it: mending it changes texels. |
| 6 | disc-09-mat3 | 12 | same | merge, this file's share: its mul3 loop is hyp.js mul. |
| 7 | uv-10 | 120 | same | = sw-26. Merge, last: src/unfold-copies.js (new; owner: this lane) and growEyeWay in unfold-handle.js. |

Frames to compare: Unfold on one s: and one e: surface from the tile to the pattern (uv-10); the hyperbolic print's texture byte for byte, by a hash of tex.data for the keys of test/unfold-hyp.test.js (uv-07).

### 5. `model-tc-pattern`: 272 lines, no frame can change

Owns: `src/bad.js`, `src/describe.js`, `src/euclid-chart.js`, `src/famous-data.js`, `src/flat.js`, `src/model.js`, `src/pane.js`, `src/pattern.js`, `src/tc-copies.js`, `src/tc-group.js`, `src/tc-kernel.js`, `src/tc-over.js`, `src/tc-store.js`, `test/all-patterns-wired.test.js`, `test/describe.test.js`, `test/euclid-chart.test.js`, `test/famous-103-e2e.test.js`, `test/famous.test.js`, `test/half-funnels.test.js`, `test/high-genus.test.js`, `test/ideal-corners.test.js`, `test/model.test.js`, `test/smooth.test.js`, `tools/build-famous.mjs`.

| Step | Item | Lines | Proof | What |
|---|---|---|---|---|
| 1 | pt-01a | 16 | bundle | tcRev, tcPhaseOf, permOk, CUT_INK, ordersOf, nameOf, coneAt, conePointFlat, gcd. |
| 2 | pt-01b | 8 | bundle | ten unused imports, sixteen unused re-exports. |
| 3 | sw-22 | 3 | bundle | dot3, TAU, TAU. |
| 4 | shell-06 | 0 | bundle | the word export on lastFail. |
| 5 | pt-07a | 3 | bundle | unused import and re-exports. |
| 6 | pt-04 | 1 | bundle | two doc blocks onto their declarations. |
| 7 | pt-06a | 110 | bundle | euclidVisible, projJacobian, riemannJacobian with their tests. |
| 8 | pt-01c | 5 | bundle | the describe.js half: its test takes deficitOf from signature.js. (famous.js's half is wave 2.) |
| 9 | pt-02 | 2 | same | the aka field (6.5 KB raw in every load) and the families' about sentences (2.0 KB): shipped, read by nothing. |
| 10 | pt-10a | 41 | same | collarsH; six tests ported to rims(). |
| 11 | pt-10b | 9 | same | merge: clip is sphere.js clipHalfPlane with eps 0 (pattern.js imports sphere.js already). The two ray helpers stay apart. |
| 12 | disc-08-tile-walk | 2 | same | merge, this file's share: TileSet.slack at the two hand-inlined sites. |
| 13 | pt-07b | 55 | same | = this part of disc-09 and sw-35. Merge onto hyp.js mul, apply, det (not edited); the five vector lines live in tc-group.js (owner: this lane). |
| 14 | pt-09 | 17 | same | merge: fixOf and gapOf in tc-group.js, tcFresh and tcHalves in tc-store.js (owner: this lane). tc-over's gap subtracts in another order and keeps its own, so no last bit moves; not onto hyp.js dist. (tc-ui.js's share is wave 2.) |

Checks: test/tc-carry, tc-copies, tc-over, tc-kernel, model, pattern and the six tests ported from collarsH to rims(). Every merge here is the same arithmetic in the same order; time scene() with tools/perf/bench-kernels.mjs (CPU time), before and after pt-07b and disc-08.

Unit tests that read its files as text: tc-hold.

src/famous-data.js is generated: this lane alone regenerates it (node tools/build-famous.mjs). signature.js and kinds.js are device code: not touched.

### 6. `tiler`: 237 lines, no frame can change

Owns: `src/carve.js`, `src/collars-h.js`, `src/domain-gl.js`, `src/figure.js`, `src/hyp.js`, `src/pants.js`, `src/tree.js`, `test/domain-gl.test.js`.

New files of its own: `test/support/domain-gl-reference.js`, `test/tile-walk-parity.test.js`.

| Step | Item | Lines | Proof | What |
|---|---|---|---|---|
| 1 | disc-03-dead-helpers | 10 | bundle | sameEnd, lineGap, carve's nameOf and standOn, eleven un-exports. DOMAIN_MAX_FOLD_STEPS keeps its export: the mirrors of disc-07 take it as a default, and once in test/support they import it. |
| 2 | disc-04-unused-imports | 3 | same | = this part of sw-14: unused imports, three scratch arrays (they ship: a few bytes). |
| 3 | sw-22 | 1 | bundle | sameView. (isMirrorDouble waits for wave 2: model.js, another lane's, still names it in an import.) |
| 4 | sw-14 | 1 | bundle | unused imports unitLn, horo. |
| 5 | disc-07-domain-mirrors | 216 | bundle | the CPU mirrors of the domain shaders move to test/support/domain-gl-reference.js: out of the shipped module, not out of the repository. |
| 6 | sw-04 | 0 | bundle | = sw-12. Merge, first half: hyp.js tidyInto gets the bit-exact body (helper's file hyp.js; owner: this lane). fluid-domain.js drops its copy in wave 2. |
| 7 | disc-08-tile-walk | 6 | same | merge: TileSet.slack(cz) at the six hand-inlined sites; the parity test the comments promise, over a signature sweep. The loops stay. |

Checks: The unit suite, and the walks timed with tools/perf/bench-kernels.mjs (CPU time), before and after. What changes is names, imports, where test code lives, and TileSet.slack, which is the same number bit for bit.

Unit tests that read its files as text: pebbles-3star3, served-build.

### 7. `chain-weave`: 83 lines, may change a frame

Owns: `src/chain-gl-geom.js`, `src/chain-gl-layers.js`, `src/chain-gl-shaders.js`, `src/chain-gl.js`, `src/chart.js`, `src/commas.js`, `src/disc-paint-2d.js`, `src/euclid-draw.js`, `src/euclidean.js`, `src/weave.js`, `src/weaving.js`, `test/arcs.test.js`, `test/chart.test.js`, `test/commas-round.test.js`, `test/outline-ink.test.js`, `test/pebble-rims.test.js`, `test/pebbles-3star3.test.js`, `test/scrolls-and-black.test.js`, `test/tiers.test.js`, `test/voronoi-scroll.test.js`, `test/vsync.test.js`.

New files of its own: `test/funnel-view.test.js`, `test/tap-mats.test.js`.

| Step | Item | Lines | Proof | What |
|---|---|---|---|---|
| 1 | CC-3 | 0 | bundle | the word export on twelve names. |
| 2 | CC-3b | 2 | bundle | commas.js:580 and chain-gl.js's exposureSpan, rampedMotion. NOT chain-gl-geom.js's colour re-export as CC-3b has it: chain-gl-layers.js and three tests import through it (R2-08 mends that). |
| 3 | sw-14 | 2 | bundle | unused imports EDGE_MIN, invMove. |
| 4 | shell-06 | 1 | bundle | the uhpBorelStep alias. |
| 5 | CC-H2 | 8 | bundle | the re-export list and FLOW_CHART_SHADER; tests point at chain-gl-geom.js and chain-gl-shaders.js. (The createChainGpuTimer wrapper is wave 2: test/fidelity.test.js is another lane's.) |
| 6 | disc-12-reexport-injected | 0 | same | first half: the test imports from disc-paint-2d.js; euclid-draw.js reads its own imports, not o.roundKeep. |
| 7 | R2-08 | 22 | same | merge: weaving.js on hyp.js's products and weave.js kitOf (exported; owner: this lane); three gcds onto tc-group.js's; Feet.add; the colour shim. euclidean.js is in the worker's bundle: mind what a new import pulls in. |
| 8 | R2-06 | 8 | same | merge, first half: fillPlaneTapMats in chain-gl-geom.js (helper's file; owner: this lane), used by chain-gl.js. The fluid adopts it in wave 2. |
| 9 | disc-05-funnel-view | 15 | same | merge: funnelView(G, n, out) in chart.js (helper's file; owner: this lane), no allocation. |
| 10 | CC-5 | 25 | same | merge: setDiscBlurUniforms and applyPlannedBlur, the uniform calls in today's order; the plane pass stays. |

Frames to compare: A moving frame of a collar print on the Poincaré disc (fast disc), the half-plane and Klein (chart pass), a Euclidean print (plane) and Time + Color's reprojected frame (CC-5, R2-06); funnels of an o-surface in GL and with WebGL2 withheld, disc, half-plane and Klein (disc-05); a weave and its clearances (R2-08).

Unit tests that read its files as text: funnels, pebbles-3star3, served-build.

The by-device inventory marks chain-gl.js:499, :644, :650 and :720, inside the passes that CC-5 and R2-06 rework: if the levers wave reaches chain-gl.js, those two steps wait for it.

### 8. `clocks-waves`: 35 lines, may change a frame

Owns: `src/clocks-ball-gl.js`, `src/clocks-view.js`, `src/clocks.js`, `src/waves-gl.js`, `src/waves.js`, `test/waves.test.js`.

| Step | Item | Lines | Proof | What |
|---|---|---|---|---|
| 1 | CC-3 | 0 | bundle | the word export on eight names. |
| 2 | CC-6a | 6 | tape | dead arithmetic at the three blur outputs, the unread uDpr. |
| 3 | disc-09-mat3 | 17 | same | merge, this file's share: invH and mdot are hyp.js's. |
| 4 | CC-1 | 12 | same | merge: one cubicPiece for smoothRun and limbRun; a hot path. |

Frames to compare: Clocks and Scrolls on the disc, the globe and Riemann's sphere (the limb): the frames, and the time to build a frame's paths (CC-1). Ripples moving on each chart: CC-6a changes no pixel (a division by 1.0, a uniform with no location), but its three shader texts and two uniform calls a frame leave the GL tape.

Unit tests that read its files as text: waves.

None of the by-device inventory's 45 sites in clocks-view.js is in CC-1's lines (265 to 346).

### 9. `loop-meters`: 206 lines, no frame can change

Owns: `src/ahead.js`, `src/fidelity-gl.js`, `src/fidelity.js`, `src/loop.js`, `src/page-fidelity.js`, `src/perf.js`, `src/skip-log-format.js`, `src/skip-log.js`, `src/smooth.js`, `src/vsync.js`, `test/fidelity.test.js`, `test/perf.test.js`, `test/skip-log.test.js`.

| Step | Item | Lines | Proof | What |
|---|---|---|---|---|
| 1 | sw-20 | 92 | units | the test that runs twice. |
| 2 | lm-08a | 13 | bundle | = sw-13 with lm-04. |
| 3 | lm-04 | 14 | same | getSharedPacer, two wrappers, lastHandover, unread ctx fields, two deferral alternatives. |
| 4 | lm-08b | 42 | same | span, lastFrame, gpuStats, totalCount (and countTotal's writes), stageId, summarizeValues. |
| 5 | lm-08e | 2 | same | = the fallbacks of shell-03f and sw-23: __FN_BUILD__, the window.fn alternative in perf.js, the second read of the build time. window.fn itself stays. |
| 6 | lm-08f | 2 | bundle | DEFAULT_DASHBOARD_URL and the unused second door; the keys' values unchanged. |
| 7 | lm-08c | 8 | same | recentPops and frameRing, read by two test lines. fidelity.get() has one field fewer in the console: say so. |
| 8 | lm-05 | 1 | same | merge: RESCUE_INPUT_TYPES exported from ahead.js (owner: this lane); both flushes stay. |
| 9 | lm-10d | 9 | same | merge, first half: perf.js exports readRealNow and readLocationPart (owner: this lane); fluid-loop.js and governor.js adopt them in wave 2. |
| 10 | lm-06 | 8 | same | merge: prevOf and nextOf, scalar, no allocation. |
| 11 | lm-09 | 15 | same | merge: one resolver; the veiled and opaque cases kept. |

Checks: test/loop, perf, skip-log, fidelity, ahead, vsync, smooth and pebble-edge, whole. What goes is unread members, wrappers and a doubled test; the two merged readers keep their cases.

Unit tests that read its files as text: fidelity.

The meters are the measure of these refactors: the episode's shape is not touched (lm-11). Branch telemetry-audit (2 commits not on main) changes page-fidelity.js, skip-log.js and test/skip-log.test.js.

### 10. `shell`: 121 lines, may change a frame

Owns: `src/about.js`, `src/emblem.js`, `src/float-place.js`, `src/page-cards.js`, `src/page-ui-input.js`, `src/page-views.js`, `src/page.css`, `src/page.js`, `src/path-pop.js`, `src/prints.js`, `src/slide.js`, `src/tc-ui.js`, `src/wheel-route.js`, `test/slide.test.js`, `test/tc-ui.test.js`.

| Step | Item | Lines | Proof | What |
|---|---|---|---|---|
| 1 | shell-03a | 3 | bundle | altHeld, metaHeld, shiftHeld. |
| 2 | shell-03b | 27 | bundle | slideThrough and its test. |
| 3 | shell-06 | 5 | bundle | the orphaned and the doubled doc comment, four un-exports. |
| 4 | shell-12 | 0 | bundle | the word export, in the files this lane opens anyway. |
| 5 | shell-11 | 3 | same | NAME_REST, NOOP_GPU, four names never read, ORIGIN. |
| 6 | shell-03c | 11 | same | eleven dependencies nobody reads: page.js stops handing them over; page-loop.js's six names go in wave 2. |
| 7 | sw-29 | 2 | same | return keys nothing reads (count them again: tests read some). |
| 8 | shell-04 | 20 | same | three prefers-color-scheme blocks no state reaches, mq and onMq: the redraw on a change of the system's scheme, which changes nothing, goes with them. |
| 9 | shell-07 | 25 | same | dead classes, fifteen [hidden] rules; in :450 only the two [hidden] selectors. |
| 10 | shell-09 | 25 | same | merge, last: dismissOutside in float-place.js (owner: this lane), each popup's rule kept; the sign pad's copy left out. |

Frames to compare: The contact sheet at his sizes in both themes, and ?theme=light on a dark system (shell-04, shell-07); the print list as a drawer on the phone, the views note, the path card, the Time + Color card (shell-09).

Unit tests that read its files as text: all-patterns-wired, chart-icons, clocks-warm, clocks, commit-msg-hook, exposure, famous, fidelity, layout-bleed, one-scale, page-ui-camera, pattern-gestures, robustness, round-plate, scrolls-color, served-build, skip-log, slide, tc-ui, telemetry-page, views-note, viscosity, waves, wheel-slide.

Branches not on main change these files: claude/ui-notes (a draft: page.css, page.js, page-ui-input.js, page-views.js, tc-ui.js) and origin/claude/phone-notes (page.css, page-ui-input.js). 18 unit tests read page.js as text and 13 page.css: a pinned line that moves is that test's to mend, in the same commit.

### 11. `globe-and-surface`: 88 lines, may change a frame

Owns: `src/disc-paint-sphere.js`, `src/fidelity-math.js`, `src/gl-math.js`, `src/gl3-mesh.js`, `src/gl3.js`, `src/play-controller.js`, `src/sphere-chart.js`, `src/sphere-dashes.js`, `src/sphere-draw.js`, `src/sphere-marks.js`, `src/sphere.js`, `test/clocks-warm.test.js`, `test/sphere-chart.test.js`, `test/sphere.test.js`.

New files of its own: `test/gl-math.test.js`.

| Step | Item | Lines | Proof | What |
|---|---|---|---|---|
| 1 | g3d-05 | 4 | bundle | encodeSphere. |
| 2 | g3d-08 | 4 | bundle | defaultSphereChart. |
| 3 | g3d-07 | 9 | bundle | markAngleSphereCompat. |
| 4 | new-01 | 20 | bundle | stampPeirceStroke (1023-1042): left without a caller by b20385d, after the readers read. |
| 5 | g3d-09 | 3 | bundle | unused imports (peirceLiftNext, qangle, sub, and since b20385d norm3 in disc-paint-sphere.js), un-exports, the re-export one test used, two doc comments. |
| 6 | lm-10b | 16 | same | gl3's own pacer, frame request and reset listener. loop.js's onPacerReset goes in wave 2. |
| 7 | g3d-01 | 30 | same | merge: gl-math.js is the one home for dot3, cross3, norm3, apply3, transpose3, rodrigues (helper's file; owner: this lane). sphere-dashes.js is a fifth copy since b20385d. sphere-draw.js keeps xform3 as a re-export until wave 2 (euclid-draw.js imports it), and gl3-mesh.js goes on exporting dot, cross and norm (sphere-gl.js and unfold-projective.js import them). sphere-gl.js adopts in wave 2. |
| 8 | R2-04 | 2 | same | merge, first half: wrapPeirceDelta(d) in sphere-chart.js (owner: this lane), used in fidelity-math.js. |

Frames to compare: The Surface: drag, wheel, Play on the globe, Unfold and Zip over it (lm-10b makes pacer and loop required options of the stage). The vector helpers are the same bits: test/sphere, sphere-chart, sphere-dashes, play-controller.

Unit tests that read its files as text: fluid-gl, round-plate.

None of the by-device inventory's sites in gl3.js (13) or play-controller.js (27) is in the lines this lane edits.

### 12. `worker-and-build`: 55 lines, no frame can change

Owns: `src/geo-worker-client.js`, `src/geo-worker-data.js`, `src/geo-worker.js`, `test/geo-worker.test.js`, `tools/build.mjs`, `tools/check-part.mjs`, `tools/perf/report-gen.mjs`, `tools/perf/scenarios.mjs`.

| Step | Item | Lines | Proof | What |
|---|---|---|---|---|
| 1 | fluid-01 | 14 | same | 142.6 KB out of the page (72 % of the worker's string; 3.4 % of today's docs/index.html), measured by the reader at df5c945 with one esbuild run each. The key wantDomain: false at page-loop.js:666 goes in wave 2. |
| 2 | pt-01a | 5 | same | = this part of fluid-11 and sw-29: emitStale, notifySync, requestFast. |
| 3 | sw-21 | 34 | units | check-part.mjs, SCENARIO_BY_ID, fmtSignedDelta. Not the two by-hand harnesses, not the jerk-daily exports. |
| 4 | audit-LB1 | 2 | bundle | the MATH_CACHE slot no template holds (build.mjs:33, :249 today): a row of the audit no reader took. |

Checks: test/geo-worker.test.js rewritten to rims; node tools/build-geo-worker.mjs --check; the built page's size before and after. The worker's domain path is never asked for.


## 4. Wave 2: what waits (2,022 lines, eight lanes)

Four wait for the levers wave's files (`fluid`, `globe-gl`, `disc-painters`, `page-loop-governor-leftovers`); three
for files a wave 1 lane holds (`pacer`, `hands`, `waves-shaders`); one for the foundations' tools (`tools`). Every row
is read again first: the levers wave will have moved what these rows cite.

| Lane | Lines | Items | Files | May change a frame |
|---|---|---|---|---|
| `fluid` | 602 | 27 | 39 | yes |
| `globe-gl` | 55 | 5 | 3 | yes |
| `disc-painters` | 203 | 9 | 14 | yes |
| `page-loop-governor-leftovers` | 44 | 12 | 14 | no |
| `pacer` | 55 | 2 | 9 | yes |
| `hands` | 45 | 2 | 7 | yes |
| `waves-shaders` | 58 | 3 | 2 | yes |
| `tools` | 960 | 4 | 26 | no |
| **all** | **2,022** | | | |

### 13. `fluid`: 602 lines, may change a frame

Owns: `src/fidelity-math.js`, `src/fluid-bloom-gl.js`, `src/fluid-cusp-gl.js`, `src/fluid-domain-splats.js`, `src/fluid-domain.js`, `src/fluid-gl-cusps.js`, `src/fluid-gl-ink.js`, `src/fluid-gl-programs.js`, `src/fluid-gl-render.js`, `src/fluid-gl.js`, `src/fluid-hold-gl.js`, `src/fluid-hyp-zoom-gl.js`, `src/fluid-loop.js`, `src/fluid-quality.js`, `src/fluid-shaders-common.js`, `src/fluid-shaders-display.js`, `src/fluid-shaders-sim.js`, `src/fluid-sparks-gl.js`, `src/fluid-sphere-gl.js`, `src/fluid-sphere-shaders.js`, `src/fluid-sphere-zoom-gl.js`, `src/fluid-veil.js`, `src/fluid-zoom-core.js`, `src/fluid-zoom-gl.js`, `src/gl-utils.js`, `src/jets.js`, `test/fluid-cusp-gl.test.js`, `test/fluid-gl.test.js`, `test/fluid-hyp-zoom-gl.test.js`, `test/fluid-sphere-gl.test.js`, `test/fluid-sphere-zoom-gl.test.js`, `test/fluid-zoom-gl.test.js`, `test/one-scale.test.js`, `test/paint-pick.test.js`, `test/pen-width.test.js`, `test/stroke-echo.test.js`, `test/tc-hold.test.js`.

New files of its own: `src/fluid-flags.js`, `test/_gl-mock.js`.

| Step | Item | Lines | Proof | What |
|---|---|---|---|---|
| 1 | fluid-99 | 0 | units | FIRST, unless the levers wave has done it: 37 assertions on source text become tests of what the code does (= the fluid part of R2-H1). |
| 2 | sw-37 | 0 | units | one mock WebGL2 in test/_gl-mock.js (new; owner: this lane): 800 to 1,000 test lines; before fluid-13. |
| 3 | fluid-10 | 24 | bundle | 28 re-exports nobody imports through. |
| 4 | sw-22 | 15 | bundle | compileShader and createProgram, in the same commit as fluid-10: fluid-gl-programs.js re-exports them, so they cannot go before its list does. |
| 5 | fluid-03b | 0 | bundle | the word export on 40 names; the four defineFlag calls stay. SCREEN_TO_QPIC_GLSL (fluid-shaders-display.js:582) keeps its export: lane waves-shaders imports it (sw-33). |
| 6 | fluid-11 | 14 | same | unused imports, bindings named once, members nobody reads. |
| 7 | R2-03b | 12 | same | effectivePpt on the three children. |
| 8 | R2-01 | 2 | same | the hyp child's maxDyeRes. |
| 9 | fluid-02 | 29 | tape | the cusp's seep. The tape loses a program on the first cusped view and three uniform calls a dye pass; two shaders lose a block that never ran. |
| 10 | fluid-03a | 1 | tape | the unreachable return (one shader's text). |
| 11 | R2-03a | 11 | tape | cubeUnit, cubeDir, uSimTime, bakedMrtKey, shutFade (the sphere's sim and dye shaders lose 12 lines of text). |
| 12 | fluid-09b | 3 | same | = R2-07 and the three lines of sw-15. Merge: src/fluid-flags.js (new; owner: this lane). |
| 13 | sw-05 | 12 | same | merge: the three setTuning wrappers read st.multiscale. |
| 14 | fluid-09a | 8 | same | merge: stepShutFade in fluid-zoom-core.js; per frame as today, not per second. |
| 15 | fluid-09c | 40 | same | merge: runSplatChunks in fluid-zoom-core.js; caps and flush order kept. |
| 16 | sw-04 | 25 | same | merge, second half: hyp.js tidyInto (exact since wave 1) and invInto replace the private copies. |
| 17 | lm-10d | 5 | same | merge, second half: readRealNow from perf.js. |
| 18 | fluid-14 | 30 | same | merge onto gl-math.js (wave 1's home). |
| 19 | R2-04 | 15 | same | merge, second half: gl-math.js mul3 into scratch, wrapPeirceDelta. The axis-angle rotation stays fluid-sphere-gl's own: euclid-chart's differs in the last bit. |
| 20 | sw-34 | 25 | same | merge, second half: psuToSO21 from vendor/psu.js, if the bodies are the same. |
| 21 | fluid-06 | 120 | same | = sw-02. Merge: E_CHART_SHUT_FS built from one block with DISPLAY_E_FS, in fluid-shaders-display.js, both strings character for character as today; 4.9 KB of shader text. |
| 22 | R2-06 | 17 | same | merge, second half: chain-gl-geom.js fillPlaneTapMats (wave 1); fillFlowTapMatsH takes an offset. |
| 23 | R2-10 | 54 | tape | merge: the globe's screen setup exported from fluid-sphere-shaders.js; the child keeps its exact Peirce branch. The child's shader text changes in its white space only. |
| 24 | sw-38 | 40 | tape | merge: INK_SHADE_GLSL in fluid-shaders-common.js; mag and lod stay arguments (shader text). |
| 25 | R2-05 | 10 | same | merge, low: drawFullscreen in gl-utils.js without a shared viewport cache. |
| 26 | fluid-12 | 30 | same | merge: createLruPool in gl-utils.js; each pool keeps its own cap. |
| 27 | fluid-13 | 60 | same | = sw-27 and the audit's row p1. Merge, LAST, one pump a commit: createProgramQueue in gl-utils.js; when each program is begun and taken as today, so the tape is the same. |

Frames to compare: Jets on every geometry. By item: a cusped view (*23i, 2*i3) for fluid-02; the Euclidean charts still and moving for fluid-06 and sw-38 (first a hash of both shader strings, before and after); globe, stereographic, projective disc and Lambert with the child window on for R2-10; the hyperbolic and the sphere child for fluid-09c; the first frames after a load and after a change of view for fluid-13 (the section 'nothing is made in the hand').

Unit tests that read its files as text: fluid-gl, fluid-sphere-gl, one-scale, pen-width, tc-hold, viscosity, waves.

One lane, because seven of its merges put a helper in one fluid file and use it in another. Its deletions split cleanly by file if two builders are wanted (the 2D files; the sphere and the zoom children). origin/claude/phone-notes (not on main) changes fluid-sphere-gl.js, fluid-sphere-shaders.js, fluid-sphere-zoom-gl.js, fluid-zoom-core.js. fluid-04 (the UHP child plan by device) and fluid-07, R2-02 (the step and render policy) are the levers wave's own work.

### 14. `globe-gl`: 55 lines, may change a frame

Owns: `src/sphere-gl.js`, `test/sphere-gl.test.js`, `tools/globe-detail.mjs`.

| Step | Item | Lines | Proof | What |
|---|---|---|---|---|
| 1 | g3d-14 | 0 | units | FIRST: 37 text assertions become tests of numbers (the sizes lifted out of render() are by-device rules: the levers wave may have done this). |
| 2 | g3d-10 | 20 | same | bakeCount, cacheHits, cacheSize, which nothing reads. |
| 3 | g3d-04 | 1 | tape | SRGB_GLSL in place of GLOBE_SHADE_GLSL in the two chart shaders (40 lines of GLSL fewer in each as compiled), the unread uInvSpan. |
| 4 | g3d-13 | 9 | same | sampleArc is sphere-draw.js sampleArcS2 with N = 8; the two walks and the marks' lists wait for the split. |
| 5 | g3d-01 | 25 | same | merge, second half: transpSO3, rodriguesSO3, xform3 from gl-math.js. |

Frames to compare: A spherical figure in the stereographic, Peirce, projective and equal-area charts, still and turning, with the path still sphere-gl (g3d-04: a wrong edit drops the charts to the 2D painter and retries the compile every frame).

Unit tests that read its files as text: sphere-gl.

### 15. `disc-painters`: 203 lines, may change a frame

Owns: `src/chain-gl-layers.js`, `src/chain-gl.js`, `src/chart.js`, `src/disc-paint-2d.js`, `src/disc-paint-sphere.js`, `src/disc.js`, `src/domain-gl.js`, `src/euclid-draw.js`, `src/sphere-draw.js`, `test/fidelity.test.js`, `test/gpu-monitor.test.js`, `test/pebbles-3star3.test.js`, `test/zoom-render.test.js`.

New files of its own: `src/kagome-geom.js`.

| Step | Item | Lines | Proof | What |
|---|---|---|---|---|
| 1 | disc-14-source-text-tests | 0 | units | FIRST: the two tests that pin source text become tests of behaviour (25 test lines). |
| 2 | g3d-01 | 3 | bundle | the xform3 re-export left for euclid-draw.js in wave 1. |
| 3 | disc-02-dead-api | 12 | same | four disc members nothing calls, then the pass's invalidateCache. |
| 4 | disc-12-reexport-injected | 6 | same | second half: the re-export and the four injected helpers. |
| 5 | CC-H2 | 3 | same | second half: the createChainGpuTimer wrapper. |
| 6 | disc-13-createdisc-repeats | 15 | same | merge: clearTags, forgetDomain, prepPools, isCompatSphere. NOT the one isPhone for warm and draw: it changes which variant is warmed in one case, so it waits with the fixes. |
| 7 | disc-15-resolve-chart-geom | 14 | same | merge: chartGeomAt in chart.js (owner: this lane); chain-gl's dead branch goes. |
| 8 | disc-06-rim | 20 | same | merge: RIM_INK and strokeRim in disc-paint-2d.js, rimKeyOf in disc.js (owner: this lane). mixHex is left (two rules, one level apart). sphere-gl.js's one rim literal is left over. |
| 9 | CC-H1 | 130 | same | = sw-25. Merge, LAST, behind golden stills of the weave in both paths: src/kagome-geom.js (new; owner: this lane), writing into the callers' buffers; the GL copy's travel LOD stays an option the 2D path does not take. |

Frames to compare: #c2's clears and the render path at H disc, half-plane and Klein, E plane, ring and projected, S globe and projdisc; the rim on each, and a switch of print on projdisc and lambert with the marks off (disc-06); Kagome on the disc, the half-plane, Klein and the Euclidean charts in GL and with WebGL2 withheld, at his sizes (CC-H1).

Unit tests that read its files as text: funnels, pebbles-3star3, served-build.

disc.draw's own split (disc-01) is the levers wave's and step 7's ground.

### 16. `page-loop-governor-leftovers`: 44 lines, no frame can change

Owns: `src/famous.js`, `src/gl3.js`, `src/governor.js`, `src/page-loop.js`, `src/page-ui-input.js`, `src/page.js`, `src/tc-ui.js`, `src/tree.js`, `test/famous-103-e2e.test.js`, `test/famous-desktop-swipe.test.js`, `test/famous.test.js`, `test/figure-ext.test.js`, `test/governor.test.js`, `test/round-plate.test.js`.

| Step | Item | Lines | Proof | What |
|---|---|---|---|---|
| 1 | lm-01 | 5 | same | = R2-01. The Play guards nobody passes, deleted with playing: true in three test calls. (Wiring them instead changes tiers during Play: that waits with the fixes.) |
| 2 | shell-03c | 6 | same | second half: the six names page.js no longer hands over. |
| 3 | lm-08f | 1 | bundle | the unused import apply. |
| 4 | fluid-01 | 1 | same | the key wantDomain: false. |
| 5 | sw-29 | 10 | same | createPageLoop's return keys nothing reads (count them again). |
| 6 | sw-22 | 1 | bundle | isMirrorDouble, once model.js no longer imports it (wave 1, pt-01b). |
| 7 | R2-H1 | 0 | units | EYE0 imported, not matched as text; the coarse-mesh choice by GPU class as an exported pure function with its own test. |
| 8 | g3d-03 | 3 | same | hex3 is gl-math.js parseHexRgb for the page's colours; buildExtendedMesh from gl3-mesh.js. |
| 9 | R2-04 | 2 | same | merge, second half: wrapPeirceDelta. |
| 10 | sw-06 | 5 | same | merge: readLocationPart from perf.js. |
| 11 | pt-01c | 7 | same | merge, second half: sigTextOf from signature.js. |
| 12 | pt-09 | 3 | same | merge, second half: tcFresh and tcHalves from tc-store.js. |

Checks: test/governor.test.js whole, and the units that read page-loop.js and page.js as text. Nothing the page does changes.

Unit tests that read its files as text: all-patterns-wired, clocks-warm, clocks, commit-msg-hook, episode-telemetry-regressions, exposure-motions, exposure, fidelity, fluid-gl, layout-bleed, one-scale, robustness, round-plate, scrolls-color, served-build, skip-log, slide, tc-ui, telemetry-page, viscosity, waves, wheel-slide.

R2-12a (one device classification) is done in plan/device (src/device-profile.js). page-loop.js's own split and the page.js state object (shell-08, lm-x1) are steps 5 and 6 of the refactor, not take-outs.

### 17. `pacer`: 55 lines, may change a frame

Owns: `src/loop.js`, `src/vendor/motion/motion-60hz.js`, `test/clocks.test.js`, `test/loop.test.js`, `test/pacer-beats.test.js`, `test/skip-account.test.js`, `test/stepped-cost-timing.test.js`, `test/vsync.test.js`, `tools/pacer-beats.mjs`.

| Step | Item | Lines | Proof | What |
|---|---|---|---|---|
| 1 | lm-10b | 10 | same | second half: onPacerReset, which only gl3's dead branch used. |
| 2 | lm-10c | 45 | same | merge, alone: the fast step-up becomes an option of createMotionPacer; the numbers stay exactly (6.5-10.5 ms, 14-20 ms, 3 beats up, 24 down). |

Frames to compare: Pacing on every surface: node tools/pacer-beats.mjs --beside <the old tree>, test/pacer-beats, loop, vsync, clocks, skip-account, stepped-cost-timing, and the browser section 'a frame that WebKit began late'. No device tried: the iPads and the Pixel by name.

Waits for wave 1's loop-meters and vendor-pane, which hold these two files, not for the levers wave.

### 18. `hands`: 45 lines, may change a frame

Owns: `src/pattern-gestures.js`, `src/release.js`, `src/turn.js`, `src/vendor/zipper/render3d.js`, `test/pattern-gestures.test.js`, `test/release.test.js`, `test/turn.test.js`.

| Step | Item | Lines | Proof | What |
|---|---|---|---|---|
| 1 | uv-05 | 20 | tape | second half, about 20 lines: the surface shader's modes 1 and 2 and their uniforms, which no print sets since wave 1. |
| 2 | shell-01 | 25 | same | = sw-03 and pt-14. Merge, step A only: flingVelocity in release.js (owner: this lane) with tailPeak, lockY, max as options, each caller passing today's rule. Step B (the Pencil coasts on the Pattern) changes what a hand does: it waits with the fixes. |

Frames to compare: Unfold on one flat and one hyperbolic surface (the renderer's shader loses modes 1 and 2: its text changes, its pixels must not); a flick on each chart of the Pattern and in the 3D views, by test/pattern-gestures, turn, release, 3d-inertia-pick and motion-naturalness.

Unit tests that read its files as text: served-build.

Waits for wave 1's guest-views (render3d.js) and vendor-folding (uv-05), not for the levers wave.

### 19. `waves-shaders`: 58 lines, may change a frame

Owns: `src/waves-gl.js`, `test/waves.test.js`.

| Step | Item | Lines | Proof | What |
|---|---|---|---|---|
| 1 | fluid-99 | 0 | units | the six text assertions of test/waves.test.js:407. |
| 2 | CC-6b | 28 | same | merge: one blurShader for the three charts, each chart's own output kept as it is (the light pairs, CC-4, wait with the fixes). |
| 3 | sw-33 | 30 | tape | merge, this file's share: worstWallGLSL, overWallXYGLSL and SCREEN_TO_QPIC_GLSL, which the fluid's shader modules export today, where the text is the same. |

Frames to compare: Ripples moving on each chart of H, E and S, and the globe: the three built blur shaders character for character as today (CC-6b); each shared snippet against the copy it replaces before it is folded (sw-33: the Ripples cap the walls at 48, the fluid at 72).

Unit tests that read its files as text: waves.

Waits for wave 1's clocks-waves (waves-gl.js) and, for sw-33, for the fluid's shader modules to stand still.

### 20. `tools`: 960 lines, no frame can change

Owns: `test/motion-naturalness.test.js`, `tools/check.mjs`, `tools/clocks-sweep.mjs`, `tools/contact-sheet.mjs`, `tools/jitter-120hz-check.mjs`, `tools/lib/frames.mjs`, `tools/lib/playwright.mjs`, `tools/lib/png.mjs`, `tools/lib/stepped-page.mjs`, `tools/paint-continuity.mjs`, `tools/perceptual-audit.mjs`, `tools/perf/bench-ios.mjs`, `tools/perf/bench-safari.mjs`, `tools/perf/eval-fleet.mjs`, `tools/perf/ghosting-metric.mjs`, `tools/perf/jets-fidelity-audit.mjs`, `tools/perf/motion-naturalness.mjs`, `tools/perf/play-all-views-gate.mjs`, `tools/perf/probe.mjs`, `tools/perf/stepped-cost.mjs`, `tools/perf/verify-telemetry-pops.mjs`, `tools/repro-episode.mjs`, `tools/skip-log-server.mjs`, `tools/tc-period.mjs`, `tools/webkit-sweep.mjs`.

New files of its own: `tools/lib/serve.mjs`.

| Step | Item | Lines | Proof | What |
|---|---|---|---|---|
| 1 | sw-19 | 170 | units | merge: one PNG decoder in tools/lib/png.mjs (owner: this lane). |
| 2 | sw-18 | 40 | units | merge: probe.mjs exports the iOS detectBackend and summarizeSubsystems. Six WebGL2 labels in desktop and Android reports change (they become right): say so. |
| 3 | sw-36 | 400 | units | merge: tools/lib/serve.mjs (new; owner: this lane) and launchChrome in tools/lib/playwright.mjs, each tool keeping its flags. Not the device code: sync-android.mjs, perf/bench-android.mjs, jerk-daily. |
| 4 | sw-17 | 350 | units | merge, read again: main got a clock with unit tests inside stepped-cost.mjs on Sun 13 Dec (T1, 260eaea) and plan/ruler rewrote tools/lib/stepped-page.mjs and stepped-cost.mjs the same day (the integrator keeps of it what T1 lacks). Which clock is kept is no longer the readers' answer. |

Checks: The numbers the tools give: run each tool once before and after. bench-ios needs an iPad: not tried.

Waits for the foundations' tools (the ruler, golden frames, the GL tape) to land. tools/check.mjs's split (sw-28: 29,354 lines, 215 sections today) comes after this lane, alone, when no branch holds an edit of it (origin/claude/phone-notes adds 141 lines).


## 5. What is in no lane

**Waits with the fixes** (his word of 13:10: each changes what the page does, or only makes it faster). They belong
beside the 78 of `docs/reports/fixes-that-wait/`:

| Item | What it would do | Why it is not a take-out |
|---|---|---|
| fluid-05 = R2-11 | five flag-off programs off the fluid's idle warm-up: 33.8 K characters of GLSL not compiled after load | a speed-up at load; no line goes, five `when` gates come |
| g3d-11, and the audit's row p3 | the 3D mesh's sanity walk only when an episode asks: 0.1 to 0.4 ms a rebuild | a speed-up |
| CC-2 | one MediaQueryList in the Ripples instead of a query every frame | a speed-up of microseconds, at a by-device site |
| lm-h2, CC-H6 | the vendored flow-blur pass made at the first frame with a gate: three programs fewer compiled and warmed at every start | a speed-up at load; the gate path itself is his to keep or drop |
| the audit's GLSL pass | comments and indentation stripped from shaders at build: about 12 KB gzipped | a build step to add |
| CC-4 | both shutters on the matched light pair: dark water no longer brightens, the Clocks' ground no longer darkens | changes the picture on purpose (his note of Sat 12 Dec 19:49) |
| shell-05 | one HTML escaper for four | not the same output: a `>` or a quote in a name comes out escaped where it does not today (it closes a latent break in attribute values); no line saved |
| uv-15 = sw-01 | one hand for the 3D views: the renderer's own listeners off for Unfold, one trackball binding for Zip | changes which handler turns the picture, and keys on a hidden canvas |
| shell-01, step B | the Pencil coasts on the Pattern as on the Surface; the tail peak on every pane | changes what a hand does |
| disc-13, one part | one isPhone rule for warming and drawing the globe | changes which variant is warmed in a small window with a mouse |
| lm-01, the other choice | the governor's Play guards wired from page-loop | changes tiers during Play |
| pt-13c | the vendored pane's wheel, arrow-key and page-scroll listeners out | changes what happens where the page declines an event: 230 lines and a listener on every pointer move, after a browser check |
| lm-07 | a hidden top line no longer computed and painted | changes what runs for visitors; nothing on his devices |
| R2-13, R2-16, R2-09, R2-12b | one context-loss helper; motion bands; the fluid's own DRS; one governor | each changes behaviour on every device |
| lm-h1 = sw-16 | the sentence that sends him to `tools/frame-truth`, which is not here | a sentence he can read |
| fluid-03c | tan in place of cos and sin in the cube lookup | changes rounding in five sphere passes |

**His word first** (deletions of things he may use):

| Item | What | Size |
|---|---|---|
| sw-21, second half | `tools/fluid-faithfulness.mjs` and `tools/perf/swipe-corpus.mjs`: named by nothing, but they are commands | 2,406 lines |
| fluid-05b | the unbatched, unfused and slow-shutter paths and their three flags | about 250 lines and their tests |
| sw-15 | multiscale (a compiled program, a 512 px target and a wait in the hyperbolic child above dye 1024; his note on record: "should be fixed to off by default"); the address words mgate, gate, mrate; the auto120 mode | about 60 lines |
| uv-12 = sw-11 | Unfold's marks API, which only its tests call | 37 lines |
| shell-03e, shell-03f, sw-23 | 13 members of `window.orbiflow` no tool or test calls, and the console's old name `window.fn` | under 1 KB |
| g3d-02 | mixHex's two rules (they differ by one level in 167 of 65,536 pairs) | 7 lines |
| shell-09, beyond its mechanism | one outside-tap rule for every popup | his to decide, asked once |

**The levers wave's own work** (it moves the by-device decisions these rows are about): fluid-04 (the UHP child plan
by device), fluid-07 and R2-02 (the step and render policy as pure functions with a golden table), disc-01 (disc.draw's
frame record), R2-12a (done in plan/device). The text assertions that pin by-device lines (fluid-99, g3d-14, disc-14,
R2-H1) are listed first in their wave 2 lanes in case that wave has not replaced them.

**Splits: other steps of the refactor** (no line goes; each wants its text tests replaced first): the meters'
closures (lm-x1: step 5); page.js's state (shell-08) and the disc's hooks for the Clocks (shell-02): step 6; the
painters (disc-11, CC-X1, CC-X2, g3d-12, R2-15): step 7; and, unplaced, tools/check.mjs into a harness and section
files (sw-28: alone, when no branch holds an edit of it), createStage3's mesh builders (R2-14), rims by kind
(disc-10), scene() (pt-08: the one that serves the performance work, behind a cached-against-direct equality test),
planOf's flat lattice (pt-03), drawEuclidProjected (pt-11), createFamous (pt-12), fitOnFigure (uv-11), the GLSL
helpers a pass does not call (fluid-08).

**Left over after wave 2, one or two lines each:** the rim's colour literal in `src/sphere-gl.js` (disc-06 makes
`RIM_INK` in another lane's file); the two regexes on `gl3.js` in `test/fluid-gl.test.js:2317-2319` (they go once
`page-loop-governor-leftovers` has exported the rule they stand for); `domain-gl.js`'s own `worstWall` and its copy of
the Euclidean unprojection (sw-33, sw-02); the chart= parser written three times (sw-06); the tap-phase hash in ten
shader strings (sw-31); the word `export` on about 330 names (sw-39), taken when a file is open for another reason.

**Left, with the reader's reason:** the test oracles and shader tables (fluid-15, CC-H3, sw-24, g3d-06); the fold
loops, hash sets and wall loops whose tolerances and exits differ on purpose (sw-40, sw-32, R2-17, CC-H5); the four
hyperboloid toolkits (uv-09: h2.dist and boost move last bits in every hyperbolic Unfold); the episode's doubled
fields (lm-11: the telemetry contract, and step 5's to shape); gl3's coast (g3d-15: its first step differs from the
shared stepper's); lm-04b, lm-08d, pt-01d, CC-H4.

**Already done:** the one pacer (lm-10a, sw-30: commit `9e61abe`); the chart descriptions and their aliases
(pt-06b, shell-03d, shell-10). **Not true:** fluid-09d (the dye-size switch, the span quantizer and the disc helper are
not written three times).

## 6. The ten removals worth most

| | Item | What goes | Worth | Where |
|---|---|---|---|---|
| 1 | fluid-01 | the geo worker's fluid-domain path, which the page never asks for | 14 lines; about 142 KB of the shipped page (72 % of the worker's string, 3.4 % of `docs/index.html`) | wave 1, `worker-and-build` |
| 2 | uv-01 | Paisley's motif search: all 17 groups draw the pinned table | about 780 lines; 20.9 KB minified, 8.8 KB gzipped | wave 1, `vendor-folding` |
| 3 | uv-04 | the wavy cut: every warp is the identity | about 885 lines; 12.0 KB measured and about 6 more | wave 1, `vendor-folding` |
| 4 | pt-13a, pt-13b | the vendored pane's parts that cannot run, and a drag that cannot start | about 890 lines; about 15.5 KB; `vendor/sym/motifs.js` and `pairs.js` then have no importer | wave 1, `vendor-pane` |
| 5 | uv-05 | checkerboard, rings, the pattern registry, the canvas fill | about 550 lines; 7.9 KB | wave 1, `vendor-folding` |
| 6 | uv-06 = sw-07 | the figure-8 Klein fold and the cross-cap's lab designs | about 300 lines; 5.5 to 6.3 KB | wave 1, `vendor-folding` |
| 7 | lm-02 = sw-08 | 26 of the 51 declarations of `vendor/motion/ideal.js` | 599 of 857 lines; one call at load | wave 1, `vendor-pane` |
| 8 | uv-13, uv-03, sw-10 | the other vendored bindings nothing reaches | about 700 lines in some 29 files; 43 of them ship | wave 1, four lanes |
| 9 | disc-07 | the domain shaders' CPU mirrors, which only a test calls, out of the shipped module into test/support | 216 lines of `src/domain-gl.js` | wave 1, `tiler` |
| 10 | uv-02 = sw-01b | Unfold's own drag, fling and spin, on a canvas no pointer reaches | 118 shipped lines, 11 listeners | wave 1, `guest-views` |

Next after these: euclid-chart's test-only exports (pt-06a, 110 lines), the test that runs twice (sw-20, 92),
collarsH (pt-10a, 41 shipped), the cusp's seep (fluid-02, 29 lines, a program and three uniform calls a dye pass).

None of the ten shortens a frame. What they buy his devices is less to fetch and parse at load (about 210 KB of the
page's 4.1 MB); what they buy the work is about 4,800 fewer lines of vendored code to read past, and a worker and a
pane whose every line can run.

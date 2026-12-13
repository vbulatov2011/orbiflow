# Proposal, lens `smaller`: have less

State (15:55): complete. Read only; nothing in the repository changed. Rows read at 791c7f8; main is now f80c90a,
which adds three unit files (by-case, device-profile, golden-frames: 1,999 lines) and leaves `tools/check.mjs` as it
was. Scripts: `S/tests/sm_*`; the estimate: `sm_estimate.py`.

## 1. The claim

The suite is not big because it tests what is gone: one unit file's subject is gone (on his word), no section's.
It is big because browser sections wait on the wall clock and load a page per case (the 40 slowest
hold 53 % of 5,731 s), because 18 unit files build their own WebGL2 (about 1,900 lines), and because one subject
became several sections under several notes, each writing its helpers again. So: fewer seconds, copies and files,
with every case and every note's check kept. Estimated: section time 5,731 → about 3,500 s; the gate on the M5
18 → about 11 min, on the mini 29 → about 18 min; unit files 265 → 235; unit time 336 → about 285 s, its wall on the
M5 about 60 → about 30 s. No product of cases is cut: where his word could cut one, it buys only about 130 s more.

## 2. The end state

- `test/support/`: `gl.mjs` (an adapter over the GL tape's recorder, `tools/lib/gl-tape.mjs`; `checkBalanced` once),
  `canvas2d.mjs`, `dom.mjs`, `clock.mjs` (one virtual clock: timers, Date, `performance.now`, a rAF queue), `rigs/`
  (play controller, gestures, address state, ribbons painter, Clocks view, sync monitor, Time + Color), and
  `geometry.mjs`; `collector/test/support.js` (D1 on node:sqlite); `tools/jerk-daily/test/support.mjs`.
- Browser: one section per subject, its notes as rows of a table, each note's checks with their words; one page per
  device, views changed by hash or `setViewportSize` unless a fresh load is the subject; the page's stepped clock
  where the motion's wall time is not the subject; waits on state, never a fixed time; helpers once.
- `test/check-keymap.json`: old check key to new. Commands as today.
- One server and the browser's one stepped clock are the takeout `tools` lane's (sw-36 `tools/lib/serve.mjs`,
  sw-17); sections use the harness's `stepped` until then, and the tests' two servers move onto `serve.mjs`.

| Area | Sections s, now → after | Unit s, now → after |
|---|---|---|
| ui | 2,183 → 1,392 | 16.0 → 6.3 |
| motion | 1,099 → 629 | 14.0 → 14.0 |
| pane | 569 → 288 | 41.5 → 41 |
| unfold | 524 → 294 | 54.3 → 53 |
| fluid | 507 → 298 | 17.6 → 17.6 |
| model | 300 → 196 | 74.8 → 72 |
| meters | 187 → 131 | 15.4 → 5 |
| scrolls | 183 → 135 | 7.6 → 7.5 |
| sphere3d | 77 → 66 | 7.3 → 7.2 |
| quality, ripples | 102 → 72 | 19.8 → 18.9 |
| tools, collector | — | 67.5 → 42 |
| **all** | **5,731 → 3,500** | **336 → 285** |

Lines: `tools/check.mjs` 29,355 → about 27,000; unit 103,418 → about 99,000. Browser checks 2,706 → about 2,664
(2 taken out, about 40 held whole by named unit tests). Unit tests −6. "Now" is the M5 this noon; "after" is mine.

## 3. Three examples

1. **Unfold the catalogue.** Today five sections (20494, 20589, 20717, 20883, 21036), one a note (Tue 8 to Fri 11
   Dec), 66 checks, 178 s, 892 lines, each with the same journey block, key-press flow and note reader, and a goto
   and reload per entry (about 300 loads). After: one section, a table of families over FAMOUS, each entry once, each
   note's checks with their words: about 75 s, 400 lines.
2. **WebGL2 by hand.** Today 18 unit files build one (89 to 200 lines each), and `checkBalanced` stands in six
   byte-identical copies. After: `test/support/gl.mjs`;
   every test asserts what it does today; about 1,500 lines go.
3. **"No press is lost" (27101).** Today 212.9 s for 5 checks: about 150 presses, each with three or four `calm()`
   of 260 ms. After: the same presses, each waiting for the list's `getAnimations().finished`: about 70 s.

## 4. The lanes

| Lane (`tests/…`) | Owns | Does | Saves |
|---|---|---|---|
| `ids` | `tools/lib/ratchet.mjs`, `section()`, the key map, the ratchet's tests | ids frozen to today's hashes (`opts.id`); a merged section names its old ids; the baseline read through the map | lets the rest rename and merge |
| `text-pins` | the 26 convert files | each text test becomes behaviour (an export, a table, a driven function), a GL-tape cell, golden-frame cells, or a check in a named section; dropped only where a named check holds the same | 500 lines; unblocks the refactor |
| `support` | `test/support/`, the 22 move files | one GL, clock, DOM and set of rigs, adopted one family a commit | 2,500 lines net |
| `unit-merge` | the 34 merge files, `carve`, `drag` | 30 files into their homes (chain-steady 8 into 1 and `chain-steady.test.js`; unfold-cusp, unfold-rim into unfold-hyp; oo33 into weave-sweeps ...); `carve`'s test 7 alone; `drag`'s first four tests out | 30 files, 420 lines; longest file 48 → 25 s |
| `unit-slow` | skip-log, famous-desktop-swipe, wheel-slide, repro, sheet-pull, lab, night, dashboard | 45 real sleeps onto `clock.mjs`; night's repositories made once; the dashboard on the real Worker, run with the browser checks | 880 lines, 47 s |
| `sections-out` | five sections | below | 2 checks, 3 s |
| `sections-merge` | the readers' groups | Unfold catalogue 5 → 1, picture steady 8 → 1, views' key 5 → 1, catalog push 3 → 1, Play, Play's line, two fingers, pen width 2 → 1 each, the hand parts of four sections into 13598, the other pairs | about 30 sections, 540 s, 1,500 lines |
| `sections-slim` | the 69 slim and 45 split sections | waits on state, the stepped clock, one page per device; cases a named unit test holds over the same class leave, one wiring case stays | 1,690 s, 800 lines |

**Take-outs, with proof.** 'dark' (one check; 26719, 26835, 27178 open dark and check the dark look). Check 640
(`|| true`) and the clauses of `kept` in 4475 and 4647 (`grep -rn toy_v1 src/` finds nothing) cannot fail; the
unread three-cut redo at 666-671 and `stands` in 3616 are dead work. `drag.test.js` lines 15-84 test `triArea`,
`slide` and `dragStep` of `src/hyp.js`, which nothing in `src/` or `tools/` calls (grep; a new takeout item); the
rule the page runs stays in its tests from line 85 and the drift sections. `fidelity.test.js` 1451-1542 repeats
507-598 byte for byte (diff); `rosette-lock`'s fence test (123-154) is inside `rosettes.test.js` 205-307, which
sweeps more (the builder lists both tests' cases). On his word: `fluid-faithfulness.test.js`
(sw-21) and the tests of sw-11, fluid-05b, sw-15. Test-only exports go with their takeout items (pt-06a, shell-03b,
g3d-05, g3d-06, g3d-08, pt-01d, fluid-01, lm-08c). No note loses its only check.

**Not taken.** The two to-golden sections (3 s; golden frames say "as before", not his rule); "the commas drawn round"
and "the weave on a polygon of mirrors" stay in the browser while they fail on main (9 baseline entries; units have no
baseline); absence checks of removed controls, which hold his "remove X" asks.

## 5. The proof

- **Browser.** Per commit: one build; the parent's and the child's runs of the touched sections, twice a side, with
  the same `--serve-dir`, `--manifest` and `--jobs`. A manifest is the set of check keys with verdicts. Nothing lost,
  counted: keys before = same + mapped + held by a named unit test (with its assertion) + taken out (the list). Every
  verdict the same; a check that failed on main and passes after stops the commit; the 38 baseline entries resolve
  through the map. A slimmed section logs the cases each check iterates over: equal before and after. Then a whole
  ratchet run.
- **Units.** Test names before and after, mapped, same pass and fail. A file that adopts support, and every converted
  test, runs against its module spoiled three ways from that module's history: the same tests fail before and after,
  and a converted test fails on a copy that changes what its old text pinned.

## 6. The order, and beside the refactor

1. `ids` first: the other session's "map today's title hashes to stable IDs before any rename".
2. `text-pins` now for the seven files that read the levers' engines as text (tc-hold, fluid-sphere-gl, one-scale,
   pen-width, viscosity, waves, fluid-gl): a levers lane may not edit a test, so a pinned line it moves stops it. They
   are the takeout's wave-2 `fluid` lane's (fluid-99, "FIRST"), not begun: ask it to give them over. A conversion
   that needs a new export in `src/` goes in the owning lane's commit (takeout rule 7).
3. Now, beside the refactor: `unit-merge`, `unit-slow` (skip-log and famous-desktop-swipe after their wave's
   lanes), and `support`'s modules with their adoption in files no lane owns.
4. Adoption in the takeout lanes' 55 test files: in those lanes, or after them.
5. `sections-*` after the modular split, area by area; before it, one lane at a time holds `tools/check.mjs`, most
   seconds first (27101, 24791, 21417, 25662, the Unfold catalogue).

## 7. What is left

The split by area and the selector are the modular lens's; these lanes fit inside its files. Cutting products to
pairs (24791, 24903, 25047, 26145, 9820) is his to decide. The toy's "keeps nothing on the device" has no working
check: his to want, after the refactor. `carve`'s 18.9-second refusal and the weave's wall-clock
asserts are the page's, with the fixes that wait.

## 8. The risks

- A stepped clock or a shared page can turn a known failure into a pass: the verdict rule stops it.
- A shared page carries state between cases: a fresh load stays where opening is the subject.
- Merged sections run longer (picture steady about 115 s; today's longest, 265 s).
- One recorder must take every method the copies use; the tape's refuses unknown ones, so gaps show.
- The after-times are estimates from the readers' numbers, not runs.
- The other session's advice fits: stable ids, one family at a time with the full gate, the four solo sections kept.
  `fast-check` and PICT add a tool: later, and PICT only where he allows a cut product.

## What I read, and what I did not

Read: the task files, harness.md, all 20 parts' rows and summaries (added up by script), unit-times.tsv,
takeout/lanes.md, texttests.json, spec.md section 3, gl-tape.where.md, the golden review, the other session's
section 04, the baseline, the files behind each claim. Not read: other section bodies, the page-loading tools.
Not run: unit suite, build, browser.

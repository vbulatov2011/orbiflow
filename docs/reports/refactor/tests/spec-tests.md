# The tests' spec (the judge, Sun 13 Dec 2026)

State: COMPLETE. Inventory at 791c7f8; main f80c90a adds three unit files (50 tests, 1,999 lines). Read: both
proposals, all 482 rows (none missing), harness.md, the facts, COMMON, CAMPAIGN, design/spec.md,
takeout/lanes.md, the review's section 04, the code behind §8. Not run: units, build, browser. Scripts:
`scratchpad/j/`.

## 0. The ruling

**Modular** is the spine (map, selector, smoke, split by area); **smaller**'s cuts follow, narrowed. Five rules:

1. **A test and the code it guards never change together**: the refactor is proven by unchanged verdicts, so an
   area's tests change after its refactor lanes land. Exceptions: byte-for-byte moves, and text pins, which go
   *first* (lever lanes may not edit tests; a moved pinned line stops them).
2. **The 17 baseline sections** (start lines 936, 1616, 2675, 3151, 3238, 4042, 8689, 9045, 9968, 10371, 10845,
   13320, 19037, 27491, 27602, 27657, 28277) move byte for byte and are otherwise untouched: the baseline, keyed by
   name and words, needs no map.
3. **No product of cases is cut** without his word: PICT waits for it; fast-check is a later trial.
4. **Golden frames say "as before", not his rule**: a pin holding a note becomes a permanent check; only a pin of
   code shape holding no note may drop, golden frames guarding the refactor.
5. **The 45 section splits wait**: they add page loads and change keys.

The review's advice is taken whole except tags: one map, not 220 calls, until the split makes the folder the home.

## 1. The end state

**Unit files stay put**: imports select more finely than folders, and a move rewrites every `../src/` and text read
and collides with takeout lanes' test files. Shared stand-ins keep the `_` convention: `test/_gl-mock.js` (sw-37, takeout `fluid`'s, over `tools/lib/gl-tape.mjs`
once landed), `_clock.js` (timers, Date, `performance.now`, rAF queue), `_dom.js`, `_canvas2d.js`, `_gesture-rig.js`,
`collector/test/_d1.js` (D1 on node:sqlite).

**Browser sections**: `tools/check.mjs` keeps options, the usage comment (the ratchet and main-check read
its `--serve-dir`, `--filter-exact`), both markers, the runner. `tools/check/harness.mjs`: lines 59-436 exported,
setters for the runner's 14 assignments, no import under `src/`. `tools/check/helpers/*.mjs`: the src imports and the
41 names shared between sections. `tools/check/<area>/<slug>.mjs`: one section a file, the folder its home.
`tools/check/sections.mjs`: the registry, today's order of `await import`s (workers take sections by index).

**`tools/test-areas.json`**, the one map kept by hand: `src` (globs, one area each, from the rows); `spine`
(`page.js`, `page-loop.js`, `page.css`, `page.template.html`, `loop.js`, `rhythm.js`, `ahead.js`, `frame-clock.js`,
`vsync.js`, `flags.js`, `knobs.js`, `url-param-store.js`, `vendor/motion/`, the build, harness, entry,
`lib/playwright.mjs`, `lib/devices.mjs`, `package*.json`); `sections` (today's id, `sec:`+12 hex of sha256(name), →
`[home, also…]`: the permanent ids; after the split only `also`); `retired`; `smoke`; `always` (pacer-beats,
stage-none, no-device-ids, no-private). `test/test-areas.test.js` fails when a src file has no area, a map id is
neither registered (`--list-json`) nor retired, a registered id has no home, or a rule misselects its fixed inputs.

**Smoke**: sections `sec:` 734fd15e6619, 3b4954101bef, 10de3af969ed, a43243941564, c4997a024e85, 6f045fa90b28,
fdabd1e156f6, 7fabcacb59c9, 2e6f9ae8ef6f, d9eb5afcccd5, 81855ecd0d4b, c096d383c5b7, 539e6ee7e368, 88f17558e2c5,
9b7e474f58e0, f4ed38e7d389, 6bf0dc85e437 (229 checks, 89 s, all passing at noon); unit files `always` plus
stroke-round, fluid-quality, marks, tiers, clocks-mesh-gl, clocks, weaving, pebble-shapes, round-plate, rim,
unfold-alignment, unfold-through, play-keep, drag, vsync, governor, flags-knobs, rosettes, chart, slide, tab-dots,
gate-verdicts, jerk-daily telemetry and score, collector worker and swipe-filters.

Changed | Units | Sections
---|---|---
`src/` of an area | import graph (text reads, spawned tools' imports) | area (home, `also`) + smoke
spine, unknown, 4+ areas | all | all
`tools/check/<area>/x.mjs` | graph | its own + smoke
`test/`, `collector/`, `tools/jerk-daily/`, `tools/perf/`, docs | graph | none
other `tools/` | graph | smoke

M5 with six workers; the mini about ×1.6 browser, ×4.6 units; B = build:

Command | M5 | mini | Enough for
---|---|---|---
`npm run t -- --units` | 2-11 s (model core 50 s; ~20 after) | ≤4 min | a WIP commit
`npm run t -- --smoke` | 17 s + B | 30 s + B | a change no area claims
`npm run t` (vs merge-base) | 47 s (sphere3d) to 9.1 min (ui) + B | ×1.6 | a push; a refactor step beside its oracles
`npm run t -- --area a[,b]` | fluid 135 s, pane 222, scrolls 80, ripples 60, sphere3d 47, unfold 299, motion 444, meters 249, quality 69, model 220, ui 544 | ×1.6 | work inside those areas
`npm run gate` | units 55→~25 s; sections 18→~12 min | 4+29→~2+19 min | a stamp, a landing, nightly

`t` hands `--section-id`s to `tools/ratchet.mjs`, whose verdict says `partial`; `Checks:` says `t <areas>`.

**A new test's area**: a unit file says nothing (its imports, else its folder); a section says it by its folder, plus
`also` in the map when it sweeps another area (before the split, a map line). A new src file needs a map line.

## 2. The lanes

Each step one commit with `Checks:` and `Answers:`; every proof includes a spoiled copy seen failing. The split does
not come first: the selector works on today's runner through the map's ids.

Lane (`tests/<lane>`) | Wave | Owns | Held by a refactor lane?
---|---|---|---
select | 1 | `tools/test-areas.json`, `tools/test-for.mjs`, `tools/lib/test-graph.mjs`, `test/test-areas.test.js`, `tools/ratchet.mjs` | no: now
ids | 1 | `tools/lib/ratchet.mjs`, `section()` at check.mjs:78-79, `tools/main-check.mjs`, ratchet/gate-verdicts/main-check tests | no: now
pins-first | 1 | text tests of tc-hold, one-scale, pen-width, viscosity, waves (fluid-loop pin), fluid-sphere-gl, fluid-gl, stroke-echo, paint-pick, zoom-render | takeout fluid, waves-shaders, disc-painters (not begun): handed over
unit-time | 1 | carve, uhp-cull, unfold-starts, jerk-daily night, `_clock.js` | no: now
units-merge | 1 | §4's free merges | no: now
split | 2 | `tools/check.mjs`, `tools/check/**`, `tools/check-split.mjs`, `test/served-build.test.js` | takeout tools (sw-28): after ids
stand-ins | 2 | `_dom.js`, `_canvas2d.js`, `_gesture-rig.js`, `_d1.js`; free adopters | GL waits for sw-37 (takeout fluid)
enough | 2 | `tools/test-for.mjs --replay`, its report | after select
sections-<area> | 3 | `tools/check/<area>/**` | after the split and that area's lanes
owned-files | 3 | converts, moves, merges in the 69 takeout-owned test files | in or after each takeout lane
(integrator) | 1 | `package.json` `"t"` | the spine

### Wave 1: now, beside the refactor

**select**. (1) The graph (the harness reader's, plus spawned tools' imports); proof: its test fails with that
edge dropped. (2) The map and its test; proof: dropping a src line or adding a false id fails it. (3) `test-for.mjs`
(`--dry --run --area --smoke --units --base`); proof: the 267-commit replay committed (115 no browser, 49 whole,
median 21 %), the three samples as in the modular proposal. (4) The ratchet prints B and reuses a
build of the same source digest; proof: equal sha256, a changed `READS` file misses, served-build passes. Done when
`t --dry` on clean main names only the four scanners.

**ids**. (1) id = `opts.id ?? hash(name)`; proof: `--list-json` byte-identical, a fixture with `opts.id` lists it. (2)
main-check bisects by `--section-id` (by name before f2f6ebb). (3) ratchet.test.js into gate-verdicts.test.js: same
names, counts, verdicts. Done when no name changed and the three pass.

**pins-first**. The integrator records the hand-over in `takeout/lanes.md`; lands before levers A-F and Q begin. One
file a commit (§5); a conversion needing a new export goes to its lever lane, export and test in one commit. Proof
each: passes on main; a copy that only moves or reformats the pinned lines passes it (failed the old); a copy changing
what the pin held fails it. Done when no unit file reads a levers file as text but those listed with their lane.

**unit-time**. (1) Split each slow file by tests into 2-4 files with a `_` helper, no assertion changed. (2)
`_clock.js`; the real sleeps of free files onto it (wheel-slide, sheet-pull, jerk-daily lab). Proof: same
names, counts, verdicts; the whole run's wall, twice a side. Done when the longest file is carve's test 7 (18.9 s) and
the M5 run ~25 s.

**units-merge**: §4's free merges (rosette-lock's fence drops in its merge) and §3's drag take-out, one home a commit.
Proof: names mapped, same counts and verdicts, each merged file under 10 s alone. Done when that list is done.

### Wave 2

**split**: starts after ids, when no campaign branch edits check.mjs, and before the takeout `tools` lane begins
(sw-28 handed over) or after it lands. (1) In place: 22983 imports through `path.join(here, '..', 'src', f)`;
`emit()` counts its n/a, so 2593 and 5351 drop `unjudged++`. (2) The harness, setters, src imports in helpers. (3)
served-build writes its own four-section registry into its fixture: no splice, no stubs; a src import added to the
harness fails it. (4) One area a commit, smallest first (quality, ripples, meters, scrolls, sphere3d, model, unfold,
fluid, pane, motion, ui): statements moved byte for byte, each replaced in place by `await import(…)`. (5) The
registry; the map drops `home`.

*Ids and baseline*: names, words and order stay byte-identical, so ids, check keys (name, words, repeat) and the 38
baseline entries hold unedited; only test-code fingerprints change path, and none is pinned. *Proof*: per area,
`--list-json` byte-identical, every statement whole, `node --check` clean, the area's sections twice a side with the
same `--serve-dir`, `--manifest`, `--jobs 2`: equal keys and verdicts. At (5): the parent whole twice (its noise), the
split whole twice, equal key sets; `ratchet --log split.log --baseline <parent's --init>` valid, whole, nothing gone,
new failures only checks passing alone; done then. Paused branches (Draw, maps, Drum, Klein, phone-notes) rebase onto
the split's parent, run `check-split.mjs`, commit.

**stand-ins**, in free files: dashboard (the real Worker; its 880-line mock goes), chain-gl, euclid-gl,
fluid-bloom-gl, shutter, tc-press, waves-gl, wheel-zoom. Proof: each adopter, against its module spoiled three ways
from history, fails the same tests before and after. Done when no free file keeps its own copy.

**enough**: main-check's culprits replayed through the selector; three spoilings in each of 11 areas (units all,
browser one an area, overnight). A miss inside an area mends the selector; across areas, adds `also`. Done when
committed.

### Wave 3: after the split, an area once its refactor lanes land

**sections-<area>** (two at most at once): take-outs, to-unit moves, merges (a group a commit: `opts.id` of its first
member, the rest `retired`, `test/check-keymap.json` old key→new), slims (most seconds first). Proof each: touched
sections twice a side; keys before = same + mapped + held by a named unit test (with its assertion) + §3; every
verdict the same (a check failing on main that passes after stops the commit); a slim logs each check's cases, equal
both sides, and a stepped-clock or wait-on-state slim catches a spoiling of its subject both sides. Done when the
area's ratchet run is whole. Fluid after levers A-F, quality after Q, pane after the painters, meters after the meters
spec, motion and ui after the state lane.

## 3. The take-out list

What | Proof | His note: its check stays in
---|---|---
fidelity.test.js 1451-1542 (1 test) | `cmp` with 507-598: identical, same name | none
drag.test.js tests at 15, 29, 41, 55 | `grep -rnE '\b(dragStep\|triArea)\b' src tools`: hyp.js only; nothing imports hyp.js's `slide` | rotation drift (Tue 1 Dec): tests from 85 (straightStep); keep imports used at 79-215
rosette-lock fence test 123-154 | inside rosettes.test.js 205-307 (builder shows case inclusion) | rosettes.test.js
section 'dark' (28271, 1 check) | 26719, 26835, 27178 open dark on his devices, assert `state().dark`, read the picture | none
check at 640 'the page says so' | `\|\| true` | its section's 20 others
`stands` (3632) | never called | none
23720 (19 checks) | tc-hold.test.js 198, 256 sweep the law; builder shows 3*3 half-period is a case (else adds it, his words); a spoiled `jets()` offset fails both sides | Fri 11 Dec 18:08: tc-hold
22343 (12→1) | sequences into wheel-kind.test.js; one routing check merged with 22639 | Mon 7 Dec 21:28: wheel-kind, 22639

With his word: fluid-faithfulness.test.js (sw-21); tests of sw-11, fluid-05b, sw-15 and section 19721 (sw-15). With
their takeout items: tests of test-only exports (pt-06a, shell-03b, g3d-05, g3d-06, g3d-08, pt-01d, fluid-01, lm-08c).
Not taken: the three-cut redo at 666-671 (its page errors fail the section: `recordError`, 293-299); the toy's `kept`
clauses (4483-4655), which cannot fail (no `orbiflow_toy_v1` in src) yet carry "keeps nothing on the device": his to
decide; 3151, 9045 while failing; to-golden 15001, 15047. No note loses its only check.

## 4. The merge list

Units, now: chain-steady first, picture, second-1..5→`chain-steady-states.test.js`, surfaces→chain-steady;
color-sym→color-sym-inks; euclid-sites, euclidean-slider, euclidean-weave-slider→euclidean; horn→open-end; repro
→ replay-fidelity; rosette-lock→rosettes; scroll-frame→scroll-layout; stroke-continuity→stroke-round; tc-over →
tc-copies; unfold-cusp, unfold-rim→unfold-hyp; weave-sweeps-oo33→weave-sweeps; zippieces, zipword→`zip.test.js`;
jerk-daily leak→page.test.mjs; ratchet (ids). After their takeout lanes: half-funnels→funnels; globe-detail,
slow-motion→fidelity; meter-scope→vsync; pebble-edge→pebble-rims; pat-tiers→tiers; voronoi-scroll →
exposure-motions; views-note's chart tests→chart; figure-ext test 8→zip. 30 files, ~420 lines.

Sections (wave 3): Unfold catalogue 20494, 20589, 20717, 20883, 21036; picture steady 27467-27469, 27521, 27545,
27630 (baseline 27491, 27602 apart); two fingers 13121, 14329; Play 6762, 7273; Play's line 17760, 19361; pen width
18128, 18196; catalog push 17430, 18642, 18822; 22343→22639. Other merge rows: one at a time, to their readers'
targets.

## 5. The convert list

pins-first: tc-hold's wiring test→recorded GL calls; one-scale 2, 5→recorded GL, 3→one DOM check; pen-width →
`penOf` through exports (a pure module is lane F's); viscosity 2→`fullAddress` round trip and a DOM check;
waves' pin→address test, fluid-loop behaviour, browser check; fluid-sphere-gl's text read→stand-in behaviour,
its GLSL order (no note) dropped under golden frames; fluid-gl's shader text→programs and uniforms on its
stand-ins; stroke-echo→driven loop on the tape page (kept until the tape lands); paint-pick's two→behaviour;
zoom-render's 14-line contract→dropped (no note; golden frames and tape hold the order).

Later, by or after owner: all-patterns-wired→exported prints table; arcs→two tape cells; clocks-warm→uniform
asserts; cusp-window→order dropped, logic kept; exposure-motions→`buildFrameMotion` lifted (loop lane); fidelity's
page-source block→browser check; funnels→tint cell; layout-bleed→served-page DOM asserts; page-ui-camera →
chart, address test, browser; pebbles-3star3 test 4→browser check of its bake key; robustness→template-id parse,
the worker's scope call; scrolls-and-black→`stepLodDrsTier` and the motion guard; scrolls-color→`fullAddress`
over print kinds; sphere-gl→size rules and tape (g3d-14); tc-ui, telemetry-page→behaviour; wheel-slide→DOM
"every range slides"; ziprail→DOM check. A pin a design-2 lane moves (page.js, page-loop.js, template, CSS) is
mended in its commit, its rule, unless converted first.

## 6. What stays

179 unit files; 47 sections whole, 69 slimmed with the same checks, 45 unsplit, 2 to-golden; the 17 baseline
sections; the four solo sections (e201e5ffd904, 788a115c1145, f523d6e139be, 4f4042b4aef5); the four scanners; every
check of his notes. Later: splits, a coverage map, PICT, fast-check, unit folders if wanted.

## 7. Numbers before → after, by area

Units, by home area (s: file time):

Area | Files | Lines | Tests | s
---|---|---|---|---
fluid | 25→24 | 14,795→~13,800 | 314 | 17.6
pane | 34→27 | 6,467→~6,000 | 176 | 41.5→41
scrolls | 11→10 | 2,664→~2,600 | 89 | 7.6
ripples | 11→10 | 2,956→~2,900 | 94 | 19.4→18.5
sphere3d | 15→14 | 4,198→~4,150 | 124 | 7.3
unfold | 16→15 | 4,895→~4,800 | 193 | 54.3→53
motion | 22→21 | 8,430→~8,180 | 265→262 | 14.0
meters | 21→17 | 15,438→~15,140 | 303→302 | 15.4→5
quality | 3→2 | 1,798→~1,780 | 36 | 0.4
model | 41→38 | 10,276→~10,130 | 290 | 74.8→72
ui | 17 | 4,407→~4,060 | 187 | 16.0→6.3
tools | 43 | 18,675→~18,580 | 609 | 59.3→~36
collector | 3 | 6,420→~5,620 | 42 | 8.2→~6
all | 262→241 + 6 helpers | 101,419→~97,700 | 2,722→~2,718 | 336→~285

Sections, by home area:

Area | Sections | Lines | Checks | s
---|---|---|---|---
ui | 75→72 | 9,848→~9,400 | 1,120→1,119 | 2,183→1,424
motion | 37→33 | 4,511→~4,000 | 487→476 | 1,099→643
pane | 27→22 | 1,980→~1,700 | 172 | 569→323
unfold | 17→13 | 2,355→~1,850 | 228 | 524→300
fluid | 20→18 | 2,460→~2,300 | 186→167 | 507→351
model | 15 | 2,206→~2,150 | 248→247 | 300→220
meters | 7 | 1,160→~1,100 | 109 | 187→132
scrolls | 8 | 778→~750 | 52 | 183→150
sphere3d | 9 | 771 | 67 | 77→70
quality | 1 | 69 | 3 | 62→41
ripples | 4 | 582 | 34 | 40
all | 220→202 | 26,720→~24,600 (+~1,000 imports after the split) | 2,706→2,674 | 5,731→~3,690

Befores are measured; section afters re-run the smaller architect's estimate under §0 (`j/est.py`); the rest are
estimates.

## 8. Ten claims checked

1. Modular, the 267-commit replay: holds (re-run: 115, 47+2, median 0.21; mean 0.40, not 0.41).
2. Modular, units 49-55 s, carve 48 s: holds (logs 55.0, 52.2 s; carve 48.4).
3. Modular, `skip`→2, `card`→17 of ui's 106: holds; `jets|fluid`→25 only with both capitalisations.
4. Modular, page-cards.js reached only as text: holds.
5. Modular, page.js in 29 of 267 commits: holds.
6. Smaller, 40 slowest hold 53 %: holds (52.9 %).
7. Smaller, six identical `checkBalanced`: holds (sha1).
8. Smaller, fidelity's duplicate: holds (`cmp`).
9. Smaller, check 640 and `stands`: hold; the three-cut redo "dead work": **does not hold**.
10. Smaller, drag's helpers uncalled: holds, but tests 130-215 use `dragStep`, `slide`; the seven text readers of
    levers files: holds, plus three more.

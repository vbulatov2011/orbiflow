# Proposal: run less (the `modular` lens)

His words, Sun 13 Dec 2026, 13:13: "I want testing to be more modular so that I can do more work while running a
smaller part of the test suite." Architect, read only; the inventory at 791c7f8, main's log at f80c90a.

## 1. The claim

One command after a change, `node tools/test-for.mjs --run` (`npm run t`), reads the changed files and runs three
things. First, the unit files that reach them through imports, source-text reads and spawned tools. Second, the
sections of their areas. Third, a smoke tier that touches all 13 areas in under a minute on the M5 plus the build. It
prints what it chose, why, and what is still owed.

Replayed over main's last 267 commits:

- 115 (43 %) needed no browser at all;
- 49 ran the whole: 47 touched a spine file, 2 touched four areas;
- the other 103 touched at most three areas. Of all 152 that ran sections, the median ran 21 % of today's section
  time (mean 41 %).

The whole gate is still owed before a stamp, before a lane lands, and nightly. Whether `t` was enough is counted:
spoilings by area, and main-check's culprits replayed through the selector. A miss adds a tag.

## 2. The end state

- **`tools/test-areas.json`**, the one map kept by hand:
  - `src`: globs, one area each. Name rules disagree with the majority of direct importers on 74 of 175 modules, so
    it is written once by hand from the readers' rows.
  - `spine`: changes that run everything. In `src/`: `page.js`, `page-loop.js`, `page.css`, `page.template.html`,
    `loop.js`, `rhythm.js`, `ahead.js`, `frame-clock.js`, `vsync.js`, `flags.js`, `knobs.js`, `url-param-store.js`,
    `vendor/motion/`. Outside it: the build and its generators, the check harness and entry, `lib/playwright.mjs`,
    `lib/devices.mjs`, `package*.json`.
  - `touches`: section id to its other areas (the readers' 140).
  - `smoke`: 17 section ids, 30 unit files.
- **`tools/test-for.mjs`** and **`tools/lib/test-graph.mjs`**: the harness reader's graph (0.1 s over 685 files),
  plus the imports of spawned tools.
- **`test/test-areas.test.js`** fails when:
  - a `src` file has no area;
  - an id is not in `--list-json`;
  - a section has no home;
  - a rule gives the wrong set on its fixed inputs.
- **`tools/check/`**: `harness.mjs`, `sections.mjs` (the registry, in today's order), `<area>/<one file a
  section>.mjs`. `tools/check.mjs` keeps the options, the markers and the runner.
- **Unit files stay where they are.** Their imports select them more finely than a folder would. Moving 238 files
  rewrites every relative path, which collides with each refactor lane editing its tests, and runs nothing less.

**How a new test says its area.** A section says it by its folder, plus `touches` if it sweeps another area's subject.
A unit file says nothing: its imports select it. A new `src` file needs a line in the map, or the test fails.

**What a change selects:**

| changed | units | sections |
|---|---|---|
| `src/` of an area | graph | area (home and touches) + smoke |
| a spine or unknown file, or 4+ areas | all | all |
| `tools/check/<area>/x.mjs` | graph | its own + smoke |
| `test/`, `collector/`, `tools/jerk-daily/`, `tools/perf/`, docs | graph | none |
| other `tools/` | graph | smoke |

Four folder scanners always run (`pacer-beats`, `stage-none`, `no-device-ids`, `no-private`; 3 s).

**The commands.** The M5 runs six browser workers and the mini four. The mini takes about 1.6 times the M5's browser
time (29 against 18 minutes whole) and 4.6 times its unit time. B is the build, which no log times.

| command | runs | M5 | mini | enough for |
|---|---|---|---|---|
| `t --units` | graph and scanners | 2 to 11 s; 50 s for the model's core | up to 4 min | a WIP commit |
| `t --smoke` | 17 sections (229 checks), 30 unit files (528 tests) | 17 s + B | 30 s + B | no page code changed |
| `t` | units, areas, smoke | 47 s (sphere3d) to 9.1 min (ui) + B | 1.6 times that | a push of a branch; a refactor step, beside its oracles |
| `npm run gate` | all | 52 s + 18 to 19 min | 4 + 29 min | a stamp, a landing, nightly |

## 3. Three examples

1. **`src/fluid-sphere-gl.js`** (lever lane D). *Today*: the whole units and the whole ratchet, or words guessed for
   `--filter`. `jets|fluid` catches 20 of the fluid's 29 sections, plus 5 that are not the fluid's. *After*: 18 unit
   files (213 tests, about 2 s) and 44 sections (493 checks), 2.3 min + B on the M5.
2. **`src/skip-account.js`**. *Today*: `--filter skip` finds 2 sections, 1 of the 12 meters ones. *After*: 43 unit
   files (605 tests, 11 s) and 27 sections, 4.2 min + B. That includes 101 s for the two solo meters sections, which
   run one after another after the pool.
3. **`src/page-cards.js`**. *Today*: no unit file imports it (it is reached only as text), and `--filter card` finds
   17 of ui's 106 sections. *After*: its units come through the text edge; 117 sections take 9.1 min + B, half the
   gate. ui is where areas select worst (2,183 s at home, with the suite's two longest sections); the cure is slimming
   the sweeps (the other lens) and later the measured map.

## 4. The lanes (branches `tests/<lane>`)

| lane | owns | does | saves |
|---|---|---|---|
| T1 `select` | the four new files above (about 600 lines) | the map, the selector, the smoke lists; hands `--section-id`s to the ratchet as it stands | per change: 18 minutes become the tier's time |
| T2 `build-once` | `tools/ratchet.mjs` | reuses a temporary build of the same source digest (`build.mjs`'s `READS`); prints B | B on each rerun of an unchanged page |
| T3 `split` | `tools/check.mjs` → `tools/check/**`; `test/served-build.test.js` | the harness reader's split (217 section files, 33 helpers, 396-line harness); section 22983's address fixed; served-build loads the registry into a fixture runner instead of splicing text | selection by folder; lanes stop colliding in one 29,355-line file |
| T4 `enough` | `--replay` in the selector; `tools/main-check.mjs` | replays main-check's culprits; the spoilings; a miss line in its report | "enough" becomes a count |
| T5 `slow-units` | `test/carve.test.js` (48 s, 8 tests), `uhp-cull` (24 s), `unfold-starts` (22 s), `jerk-daily/test/night` (25 s) | splits each across files so `node --test` runs them side by side; no assertion changed | the whole unit run, which `carve.test.js` sets |

On T5: the whole unit run took 49 to 55 s on the M5, against 48 s for `carve.test.js` alone, so that one file sets
it. A change to any of 28 modules of the model's core selects it.

## 5. The proof of each lane

"Nothing was lost" means, on every lane:

- whole runs before and after give equal sets of check keys (section name, check words, repeat);
- equal unit test names and counts;
- `test/check-baseline.json` unchanged;
- each new check seen failing on a spoiled copy.

- **T1.** Spoil the map (drop a `src` line, add a false id): the test fails. The 267-commit replay is re-run and
  committed. All 17 smoke sections passed at noon: smoke is green on main.
- **T2.** A cached build serves the sha256 of a fresh one, and a changed `READS` file misses the cache.
- **T3**, as the harness reader set it:
  - in seconds: `--list-json` byte-identical, all 258 statements whole, `node --check` clean;
  - two whole runs on one machine, the parent's and the split's, with the same `--serve-dir`, `--manifest` and
    `--jobs`: equal key sets;
  - `ratchet --log split.log --baseline <the parent's --init>` valid and whole, with nothing gone, and new failures
    only checks that pass when run alone. The parent runs twice first, to see the noise.
- **T4.** Three spoilings an area (a constant, a branch, a throw): the units for all 39, the browser for one an area
  (13 whole runs, about 4 hours overnight). The count is caught by the whole against caught by `t`. A miss inside an
  area fixes the selector; a miss across areas adds a `touches` entry.
- **T5.** The same test names, counts and verdicts; the whole run's time before and after.

## 6. The order, and what runs beside the refactor of `src/`

- **Now**, in parallel: T1, T2 and T5. Their files are new, the ratchet's, or test files no takeout or lever lane
  lists (checked against `takeout/lanes.md` and `design/spec*.md`).
- **After T1**: T4.
- **T3 waits** for the takeout tools lane (sw-28 comes after it) and for a moment when no branch edits
  `tools/check.mjs`. Failing that, it ships its splitter, and an open branch rebases onto the split's parent, runs the
  splitter and commits.
- **The integrator** adds the `package.json` lines: that file is in the spine.
- **The refactor's lanes** keep editing their own tests; `test/plan-<lane>.test.js` is selected by its imports. A step
  runs `t` and its own oracles; the gate runs when a wave lands.
- **The spine shrinks** as the state lane splits `src/page.js` (changed in 29 of the 267 commits): each new module
  gets an area.

## 7. What is left

- **The measured map by function** (harness reader, section 3), nightly, to narrow ui and motion.
- **Pairwise sweeps** (PICT): in `t` only, never the gate, and only with his word (principle 0).
- **fast-check** for the seeded tests.
- **Folders for unit files**, if he wants them.

## 8. The risks

- **A break across areas that `t` misses**: the gate before a stamp, or main-check that night, names it, at a cost of
  at most a day; T4 counts it, and it becomes a tag.
- **The spine is the one judgment**: too wide and `t` is the gate (32 % of page commits now); too narrow and it misses
  breaks. The replay tunes it.
- **A flaky check** in a small selection: the ratchet's retry, once and alone, stays.
- **`t` taken for the gate**: `Checks:` says `t <areas>`, the verdict says partial, and a stamp asks for `whole`.
- **If B is minutes**, T2 goes first.
- **The map's errors**: my `src` areas are provisional, and each reader tagged areas alone.

## What I read, and what I did not

- **Read**: all 262 unit and 220 section rows (none missing); the summaries, `harness.md`, the times and maps; main's
  log, the baseline, the ratchet's records; section 04 of `refactor-and-reuse`; `takeout/lanes.md`; `design/spec.md`.
- **Not read**: the sections' bodies, the design2 specs. **Not run**: no unit suite, build or browser.
- **Times**: the mini's are scaled, not measured. `test/by-case.test.js` is not in the inventory.

Scripts: `scratchpad/` (`final_nums.py`, `history.py`, `srcmap.py`).

# The harness: tools/check.mjs outside its sections, the ratchet, the tools that load a page

Reader of the harness, Sun 13 Dec 2026, main 791c7f8, on the mini. Read only: nothing in the repository changed.

## What I read, and what I did not

- **Read whole**: check.mjs 1-437 and 28396 on; tools/ratchet.mjs; the baseline; served-build.test.js.
- **In part**: lib/ratchet.mjs, main-check.mjs, ratchet.test.js, gate-verdicts.test.js, build.mjs, sweeps.json.
- **Not read**: the 31 page-loading tools (only counted) and the sections' bodies.
- **Reused**: the earlier reader's harness-work/ (that reader was cut off before writing).
- **Not run**: no browser, build or unit suite.

## 1. Sections today

- **Registered**: `section(name, fn, weight = 10, opts = {})` adds `{ id, name, fn, weight, solo }` to `SECTIONS` (check.mjs:78-79). There are 215 top-level calls and two loops (25512, 27471), so **220 sections**. `--list` takes 0.14 s.
- **Ids and keys**: a section's id is `sec:` plus 12 hex of sha256(name) (lib/ratchet.mjs:41). A **check's key** is (section name, its words up to the first double space, its repeat number) (lib/ratchet.mjs:144-157, 521-523; check.mjs:202-228). The baseline's 38 entries (17 sections, 12 flaky) name sections and words; none pins a fingerprint.
- **Filtered** (check.mjs:38-57, 28695-28717): `--filter` matches a substring (so does a bare argument), `--filter-exact` a whole name, `--section-id` an id; they are OR-ed, and no match exits 2. `--list` and `--list-json` print the list. There is no exclusion, area, file or single check.
- **Weighted**: the weight only orders the pool, heaviest first (29017). On this noon's M5 run, weight and seconds correlate at r = 0.48, yet the weight order gives a 15.7-minute pool against a 15.6-minute floor. The 4 `solo` sections run after the pool, one after another in the coordinator: 128 s of the 18 minutes.
- **Handed out** (29017-29146, 28625-28693): each of N forked copies re-registers all 220 sections, launches Chrome and verifies the served bytes. Sections then go out **by index** (`{run: idx}`) to idle workers, come back by index, and print in registration order. So coordinator and workers must register the same list in the same order. Retries live in ratchet.mjs:332-350: each section with a new failure runs once more on the same bytes, with `--jobs 1 --filter-exact`.
- **For the baseline and ids to hold**, these must stay byte for byte: the names (template names too), each check's words and order, both markers, and the command line. ratchet.mjs:82-86 and main-check.mjs:147-149 look for `--serve-dir` and `--filter-exact` **in check.mjs's text**. A run is `whole` when every `--list` name ran (ratchet.mjs:119-124, 310). main-check bisects with `--list` and `--filter-exact <name>` (247-255).
- **Shared names**, from acorn's scopes (harness-work/scope.cjs). check-layout.json's `uses` counts spellings instead: `still` 131 there, 4 in fact.
  - *State*, set by the runner and read live by sections: `browser` (14 statements), `base` (11), `errors` (112), `failed`, `count`, `unjudged`, `currentSection`, `currentPhase`, the record lists and `lineBuf`. **Sections write one: `unjudged++`** (2593, 5351).
  - *Registration and output*: `section`, `ok` (215), `emit` (2).
  - *Pure page helpers*: `open` 135, `rest` 167, `waitFrames` 157, `state` 78, `openBare` 71, and 28 more (`baseFor` reads `base`).
  - *Constants*: `here` (19), `HY`, `CHART`, `SPHERE_CHART`, `PLAY` and `TURNS` (top-level `await import`s of src/), `FRIEZE_SIGS`, `STEPWISE`; the imports `contextOf` (53), `pickDevices` (52) and `path`. No section reads the runner's names.
- **Declared between sections and read by later ones**: 41 names in 33 statements, e.g. `secondNoteHelpers` (1151, read at 5980), `gvCorner` (15480, read up to 21036), `still` (24267, up to 27921), `standHelpers` (8 sections), `stepped` (9). Two are top-level `await import`s just before their section: `SLIDE_M` (18821) and `PICK_M` (19036).

## 2. The split

The smallest change that keeps the names, ids, order, output and verdicts:
1. **tools/check/harness.mjs** is lines 59-436 with everything exported, and:
   - `here` worked out again as tools/, and `base` starting as `''`;
   - setters (`setBase`, `setBrowser`, `setPhase`, `setSection`) in place of the runner's 14 assignments, since an imported binding cannot be assigned;
   - `emit()` counting its own `n/a` lines, so the two sections drop `unjudged++`. Otherwise: `TypeError: Assignment to constant variable` (broke/write).
2. **tools/check/<area>/<name>.mjs**: each statement moved byte for byte with the comments above it. Each file adds imports: the harness, devices, node:path, and helper files for names shared between sections.
3. **Order**: tools/check/sections.mjs lists the files, and the entry `await import()`s them one by one between the markers.
   - Static imports reorder a file that has a top-level await (SLIDE_M, PICK_M): broke/order prints `B | A`.
   - Shared names must live in the harness: a file the entry awaits cannot import the entry (broke/deadlock: exit 13).
4. **The entry, tools/check.mjs**: the options, the usage comment (it holds `--serve-dir` and `--filter-exact`), both markers and the runner. **Workers need no change**: `fork(selfPath)` loads the same files in the same order.
5. **Section 22983** (the subgroup colouring) imports through `new URL('../src/…', import.meta.url)`. Once moved, that address is tools/check/src/model.js, which does not exist. It should use `path.join(here, '..', 'src', f)` like the other 19.
6. **test/served-build.test.js** splices four sections between the real markers. It stubs the src modules it finds with `^const \w+ = await import(...)`. With the split it must copy harness.mjs, read the stubs there (they become `export const`), and import `section`. Tried: without the import, `ReferenceError: section is not defined`; with it, its four sections list.
7. **The fingerprint of an error thrown in test code changes**: `okT@tools/check.mjs` becomes `okT@tools/check/meters/sync-mark.mjs` (`fp:c68da352…` → `fp:bd792154…`). Page errors keep `index.html`. No harm today: none is pinned.

**The proof**:
- *Static, in seconds*: `--list-json` byte-identical; the plan records equal; every statement found whole in one file; `node --check` on every file; the harness driven in node.
- *Dynamic*: one build, then two whole runs on one machine, the parent's and the split's, with the same `--serve-dir`, `--manifest` and `--jobs`. Their key sets must be equal: every check's words. Then `ratchet --log split.log --baseline <--init of the parent's run>` must give a valid, whole run with nothing gone. Its only new failures may be checks that pass when run alone, the 12 marked flaky first. Run the parent twice beforehand to see the noise.

### The trial (split-trial/mini/, a copy at 791c7f8, no browser)

- **Three sections** (desktop dragging; the sync mark and its helper; the catalog's boards, with `SLIDE_M`), plus the two-host wide window and its helper: 5 files and a 393-line harness, clean under `node --check`. `--list` and `--list-json` were identical, and the harness driven in node gave the same keys, lines and counts.
- **Every section** (plan-full.py): 217 section files, 33 helper files, a 396-line harness and a 1,031-line entry, all clean under `node --check`. Listings byte-identical (0.20 s, against 0.14 s); plan and run records equal, timestamps aside; all 258 statements found whole (27,268 non-blank lines each side); no match still exits 2.
- **What broke**: served-build's splice, section 22983's address, test-code fingerprints, and the order under static imports. A listing shows none of them.

## 3. Choosing browser sections

- **What exists**: a choice by name or id only (check.mjs, ratchet.mjs, main-check.mjs `--filter`, check-part.mjs).
- **How long** (the M5, this noon):
  - the median section takes 15.9 s; 71 take under 10 s, 130 under 20 s, and 20 over 60 s; the longest take 265 s and 213 s;
  - two sections with 16 checks took 7.9 s on 2 workers, and three with 26 checks took 13.5 s on 3 (device/ratchet-m5-*.log);
  - the build comes on top; no log here times it.
- **Tags**: `opts` already exists (it carries `solo`), so `{ area, about }` changes no name or id. After the split the folder is the area. An `about` list kept by hand goes stale without anyone seeing it.
- **A measured map**: start `page.coverage.startJSCoverage({ resetOnNavigation: false })` in the `newPage` wrapper that `launchBrowser()` already puts on every page (28414-28443). Stop it before the teardown closes the contexts (28668, 28944, 29178) and in a wrapped `ctx.close`.
  - **build.mjs writes no source map** (335). A `--no-minify` build, which check.mjs passes through, marks each module `// src/<file>.js` and keeps the function names (tried on a two-file esbuild bundle). That is enough to map the offsets.
  - Every section loads the page, and the bundle runs every module's body, so only a map by **function** tells sections apart. A change at a module's top level runs them all.
  - Cost: one whole run with coverage, not judged (95 section-minutes plus V8's counting). Run nightly after main-check, it takes about 20 to 30 minutes on 6 workers and writes a small file.
  - Staleness: re-record a section when its file's hash changes, all of them when src changes; an unseen function falls back to its area. The whole ratchet before a stamp stays.

## 4. Choosing unit files

`node --test <paths>` runs a chosen set, and `--test-name-pattern` narrows it. harness-work/test-for.mjs builds the graph fresh in **0.10 to 0.14 s** over 685 files. It follows imports through every chain, and source-text reads (strings that name a file, and `'src', 'x.js'` pairs).
- **Per src module** (244 of them, timed with unit-times.tsv):
  - a change picks a median of **15 unit files** (18.7 s of one-file time), 39 at q75 (56 s) and 174 at q90 (250 s);
  - 88 modules pick 10 or fewer, and 34 pick over 100 (url-param-store, flags, hyp, sphere-chart, gl-utils, signature, the folding vendor);
  - samples: fluid-sphere-gl 15, turn 27, skip-account 41, lib/ratchet.mjs 5, check.mjs 4.
- **Gaps**:
  - 7 modules reach no unit file (page-pane.js and six vendor modules), and 5 are reached only as text (page.js, page-api.js, page-cards.js, frame-clock.js, the service worker).
  - **The imports of a spawned tool are not followed**: ratchet.test.js runs check.mjs, which imports turn.js, yet a change to turn.js does not pick it.
  - Four tests scan folders and should always run: pacer-beats, stage-none, no-device-ids, no-private.
- **The browser part**: the same command prints `--section-id`s: sections whose file changed, those the map ties to the changed functions, and the area's tags, saying when the map does not cover the change.

## 5. Written many times (counted today)

| What | Copies | One module |
|---|---|---|
| HTTP servers | 29 `createServer(` in 26 tools, plus 1 in a test; 5 MIME tables | tools/lib/serve.mjs, modelled on check.mjs's `startServer` (28457) |
| Chrome launches and GPU flags | 36 launches in 31 files; `--use-angle=metal` in 16, `--ignore-gpu-blocklist` in 24, swiftshader in 7. jerk-daily/lab/play4x.mjs skips `resolveChromeBin` (device code: needs his approval) | `launchChrome({ gpu, headless })` in lib/playwright.mjs |
| Stepped clocks | `performance.now = () =>` in 6 tools (check.mjs:25914 among them), plus stepped-cost's own and 2 tests; `requestAnimationFrame` replaced in 12 | lib/stepped-page.mjs, with options |
| PNG | 3 decoders, Paeth in 3 files; lib/png.mjs only encodes | lib/png.mjs |
| WebGL2 stand-ins | `getExtension` mocked in 20 tests, 0x8cd5 written out in 13, `checkBalanced` in 6 | test/_gl-mock.js |
| Page helpers | 11 tools wait for `window.orbiflow` themselves; 4 define their own `waitFrames` or `rest` | the harness's `open`, `rest` and `waitFrames`, importable after the split |

Since the take-out lane tools (Mon 14 Dec 2026, the tenth landing), the PNG decoders are one, in `tools/lib/png.mjs`,
and `tools/lib/serve.mjs` serves the pages of eleven tools. The launches and the stepped clocks are still as the
table says: each tool keeps its own launch flags, and the clocks are not copies of one another. The tenth landing's
entry in `REQUESTS.md` gives the reasons.

## Ten findings

1. Ids and baseline keys come from names and words only: a move that keeps the text keeps them.
2. Workers get sections by index: one registration order, loaded by awaited imports, not static ones.
3. Splitting every section works mechanically, and the listing stays byte-identical.
4. A listing misses three breaks (22983's address, test-code fingerprints, served-build's splice): the proof needs two whole runs.
5. Sections write one shared binding (`unjudged++`); the runner needs four setters.
6. The ratchet and main-check read check.mjs's text for two flags: the entry keeps those words.
7. The weights are good enough; the slack is the solo tail (128 s) and two sections of 265 and 213 s.
8. No source map, but a `--no-minify` bundle names modules and functions; only a map by function selects.
9. The unit graph takes 0.1 s and picks a median of 15 files; it must follow spawned tools.
10. Copies: 29 servers, 36 launches, 6 stepped clocks, 3 PNG decoders, 20 GL stand-ins.

# The refactor: where it stands, and how to go on

Begun Sun 13 Dec 2026. This page is the hand-over: a session that is told "continue the refactor" starts here.
It is kept current at every landing; the last section says when it was last true.

## What he asked

> start the refactoring to simplify future work. The 706 places to decide how to draw frame is too much. It needs to
> be centralized, and the contexting needs to be reduced significantly. (12:06)

> the main purpose of this session is to do a major refactoring so that the future changes are easier to do ... make
> the code base much, much simpler, centralized, so that the work on performance can be done much easier. Both
> performance work and the telemetry logging ... the main focus here is to refactor things without changing
> functionality. (13:07)

> Anything that can be done after refactoring should be put away, should be paused. (13:07)

> feel free to simplify the testing: the test set has grown significantly, some of it may be testing functionality
> that's no longer needed, and maybe the test can be consolidated. I want testing to be more modular so that I can do
> more work while running a smaller part of the test suite. (13:13)

So the rule of every step: **nothing the page does changes**. No picture, no count, no number in an episode, no
timing rule. A fault or a speed-up found on the way is written down and left:
[`../fixes-that-wait/`](../fixes-that-wait/README.md) holds the 78 found on the first day. The other sessions were paused at
his word while this lands; their work waits on branches (the Orbiflow Hub's Log, Sun 13 Dec, has each one's notes).

## The idea

Why it is needed, with the counts: [`../skips-ghosts-refactors/`](../skips-ghosts-refactors/report.md) (sections 3 to
5). In short: how a frame is drawn was decided in about 700 scattered places that ask which print, which chart or
which device it is, so every fix moved a border no tool could list. The refactor moves those decisions into pure
modules, `src/plan-*.js` and `src/device-profile.js` (**the plan**), which tools can list and compare; the engines
carry a plan out and decide nothing; the meters read one report of each frame. Three kinds of step, each proven:

| Kind of step | What it does | Its proof |
|---|---|---|
| a move | decision lines leave an engine word for word and become a pure function of the plan | a twin (the old lines, cut from git, beside the new function over a grid of inputs), spoilings, golden frames |
| a take-out | code nothing reaches goes; what is written twice becomes one | the unit suite, the built page, golden frames where code that draws is touched |
| a tool | the census, the frames, the tape, the listing | its own tests, seen to fail on spoiled copies |

A review of the campaign's first hours, by another session of his that afternoon:
[`../refactor-and-reuse/`](../refactor-and-reuse/index.html). Taken from it at once: the GL tape's cells must reach
every valid pair of their inputs (its first sample reached 59%; a Microsoft PICT schedule reaches all), and the test
runner is to get a registry of sections with permanent ids. Kept for after the refactor: Earcut for the fill meshes,
`webgl-memory` for the counting of textures.

## The proofs, and their commands

- **The census**: `node tools/by-case.mjs` counts the places in `src/` that ask which print, chart or device it is.
  The engines held 706 on the first morning; `test/by-case.test.js` refuses a file that holds more than
  `test/by-case-baseline.json` allows (678 now), and the plan's own files are judged against no one.
  `--why <file>` lists a file's places; `--tighten` lowers the baseline after a move, and nothing raises it.
- **Golden frames**: `node tools/golden-frames.mjs --against <commit> --class desktop|tablet|phone|phone-low` builds
  that commit and the tree you stand in, plays the same cells (a surface in a chart in a print under one motion) on a
  stepped clock in headless Chrome, and compares every frame. `--sample` is 36 cells and 2,442 frames (about three
  minutes a class on the M5), `--full` 382 cells and 25,488 frames (about seven). "No frame differs", in all four
  classes, is what lets a change of `src/` onto main. It is Chromium with a card that says a class's name: not his
  devices, and each class only at the level it starts at.
  **Until its mending lands, read a DIFF twice.** Its reviewer found that the tool on main can call one build "not
  the same" on a busy machine: Chrome rasters the page's 2D canvases on the graphics card, and under load a path
  comes out a fraction of a pixel off in some runs (the Scrolls, the Clocks, the Weave and the Voronoi by the 2D
  painter; never yet a Jets cell). One cell of 382 differed between two records of one build at a load of 27, three
  or four of 91 at a load near 200. So a DIFF of a frame or a few, with a ΔE of hundredths and no fact changed, is
  played again on both sides (`--cells <name>`) before it is believed. The cure, being built on branch
  `plan/golden-fix`: 2D canvases rastered in software (287 of 287 cells the same at a load of 450 to 630), and
  `--against` asking BOTH pages what there is to play (today it asks only the page after, so a print or a slider the
  change lost is in no cell). A fifth class goes in with it: his Pixel 9 as it reports itself, which plays a level
  the four classes do not.
- **The device rows and the plan's own tools** (step 0, below): `tools/plan-space.mjs` lists every lever over the
  eighteen device rows and the levels; `tools/lib/plan-proof.mjs` and `tools/plan-mutate.mjs` are the twin and the
  spoilings a move owes.
- **The tapes the designs ask for** (steps 10 to 12), each a tool that changes no line of `src/`: the meters' tape
  (every call into the meters and the logger, replayed in Node), the pane's tape (the real `createDisc` on recording
  stand-ins), the page's tape (the loop in Node: every read and write of state, in order), and a mover of state with
  a census that may only fall.
- **The gate**, before a build is stamped: the unit suite (`node --test`) and the whole browser ratchet
  (`node tools/ratchet.mjs`), no failure that `test/check-baseline.json` does not name.

## The steps, and where each stands

| | Step | Stands | Where |
|---|---|---|---|
| 1 | The census and its ratchet | **on main** | `tools/by-case.mjs`, `test/by-case.test.js` |
| 2 | One device profile: the two detectors and the classifier in one module, word for word | **on main** | `src/device-profile.js`; `src/governor.js` and `src/fluid-gl-programs.js` give the old names out |
| 3 | Golden frames | **on main** | `tools/golden-frames.mjs`, `tools/lib/golden.mjs` |
| 4 | The pattern's frame plan: every condition of `draw2` as pure stages, and `draw2` carrying the plan out | built, its twin passes; its wider proofs are running; an independent review follows | branch `plan/pattern` (on the mini) |
| 5 | Step 0 of the levers: device views and rows, the seam `ctx.dev` in the fluid's engine, `plan-space`, `plan-proof`, `plan-mutate` | built; its report is being finished; an independent review follows | branch `plan/step0` |
| 6 | The GL tape: the engines in Node on a recording stand-in for WebGL2, the same commands before and after | a first cut; being finished | branch `plan/gl-tape` |
| 7 | The levers: the fluid family's and the governor's decisions by device and level, seven lanes side by side, then the old fields out | specified; waits for step 5, and for the tests' lane `pins-first` (the text tests that read those engines' source would stop it) | [`design/levers-spec.md`](design/levers-spec.md) |
| 8 | Take-outs, first wave: twelve lanes, about 6,200 lines nothing reaches or written twice | being built, four lanes at a time, one item to a commit, each lane reviewed | [`take-outs/lanes.md`](take-outs/lanes.md); branches `takeout/<lane>` |
| 9 | Take-outs, second wave: eight lanes, about 2,200 lines, after the levers | planned | the same file, section 4 |
| 10 | Telemetry and the meters: one report of each frame (`frame-report.js`), the host's feed of the meters as a module that runs in Node (`meters.js`), one row for each field of an episode (`episode-fields.js`) | **specified**: ten lanes in five waves; the first wave changes no line of `src/` (the meters' tape; the episode pinned byte for byte, which is being built) | [`design/spec-meters.md`](design/spec-meters.md) |
| 11 | The page's state as six sealed records built from one table (`page-state.js`), the frame's state in `frame-state.js`; a module is handed a record, not 109 names | **specified**: a tape of the loop and a mover of state first, then a facade, the readers one file a lane, the bags, the storage last | [`design/spec-state.md`](design/spec-state.md) |
| 12 | The painters: `D.draw` cut into its four worlds, the painters as rows of one table, every choosing condition in `plan-pane.js` | **specified**: the pane's tape first; no engine file is edited | [`design/spec-painters.md`](design/spec-painters.md) |
| 13 | The tests: one map of areas, a selector that runs what a change touches (`npm run t`), `tools/check.mjs` split into area folders, then the cuts | **inventoried and specified**; the first wave is being built: the selector, permanent section ids, the text tests that would stop the levers, the slow files split, the free merges | [`tests/spec-tests.md`](tests/spec-tests.md) |

The readers' inventories of every decision site (1,102 sites in ten groups: what each decides, when, from which
inputs) are in `inventory/` beside this page (ten JSON files): a lane's sites are its files' rows there.

**The tests, in numbers** (the spec's estimates, from an inventory of every unit file and every browser section:
`tests/unit-files.jsonl`, `tests/sections.jsonl`, `tests/harness.md` beside this page). Unit files 262 to 241, their
run from 336 s of file time to about 285; browser sections 220 to 202, their time from 5,731 s to about 3,690; the
whole gate on the batch machine from 18 minutes to about 12. The larger gain is the selector: in a replay of main's
last 267 commits, 43 % needed no browser at all, and the median commit runs 21 % of today's section time. Its rules:
a test never changes in the same window as the code it guards; the 17 sections named in the baseline are not
touched; no set of cases is cut without his word; golden frames are not a lasting check of his rules.

## How to go on

1. Read this page, then `AGENTS.md`. Fetch, and look at what moved on main.
2. The campaign's working folder is on the mini: `~/work/orbiflow-refactor/`. Its `CAMPAIGN.md` is the integrator's
   own log (what ran last, what each agent left); `tasks/` holds the brief of every lane (`COMMON.md` is the rules
   every agent gets), `workflows/` the scripts that run them, `reports/` what each agent wrote as it worked, and the
   helpers that send a commit to the batch machine and run a capped command there. The work branches are in the
   mini's clone, `~/git/orbiflow`; the integration branch is `claude/frame-plan`, in the worktree
   `~/git/orbiflow-frame-plan`.
3. A step lands like this: its branch onto `claude/frame-plan`; the unit suite; golden frames against `origin/main`
   in the four classes where `src/` changed; the whole ratchet before a stamp; then main, `npm run build`, the stamp,
   both hosts, `node tools/telemetry-hosts.mjs`; an entry in `REQUESTS.md`, a line in the Hub's Log, and this page's
   table.
4. Take the steps in the table's order where they wait for each other (5 before 7; 7 before 9), side by side where
   they share no file (7 and 8; 10 to 13 are designs until their specs stand).
5. An agent that does a step commits as it goes and writes its report as it goes: the first day's agents were all
   cut off at once when their account reached its limit, and only what was on disk survived.
6. Which model does what. The strongest model is for the integrator and for a lane that rewrites the frame's own
   code (steps 4 and 5 so far); readers, designs, tools, tests, take-outs and reviews run on the next one
   (`model: 'opus'` in a workflow's agent options). On the first day five agents on the strongest model took its week
   from 40 % to 67 % in eighty minutes.
7. The batch machine takes six heavy jobs at a time (golden frames, the ratchet, a whole unit suite, a tape): the
   helper that runs a command there makes the seventh wait its turn. With every lane's suites on it at once it stood
   at a load of 560 on 18 cores, and a unit suite of one minute had not ended in seventeen.
8. Land in batches: several proven lanes onto the integration branch, one gate, one build, one stamp.

## Last true

Sun 13 Dec 2026, 16:00: steps 1 to 3 on main (build dadbe22). 4 and 5 built on the mini, their proofs and reviews
in flight; 6 and the mending of golden frames in flight; 8 running (four of twelve lanes at a time); 10 to 13
specified, and the first wave of 13 with the first lane of 10 being built. 7 and 9 wait.

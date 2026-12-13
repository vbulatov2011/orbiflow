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
- **The device rows and the plan's own tools** (step 0, below): `tools/plan-space.mjs` lists every lever over the
  eighteen device rows and the levels; `tools/lib/plan-proof.mjs` and `tools/plan-mutate.mjs` are the twin and the
  spoilings a move owes.
- **The gate**, before a build is stamped: the unit suite (`node --test`) and the whole browser ratchet
  (`node tools/ratchet.mjs`), no failure that `test/check-baseline.json` does not name.

## The steps, and where each stands

| | Step | Stands | Where |
|---|---|---|---|
| 1 | The census and its ratchet | **on main** | `tools/by-case.mjs`, `test/by-case.test.js` |
| 2 | One device profile: the two detectors and the classifier in one module, word for word | **on main** | `src/device-profile.js`; `src/governor.js` and `src/fluid-gl-programs.js` give the old names out |
| 3 | Golden frames | **on main** | `tools/golden-frames.mjs`, `tools/lib/golden.mjs` |
| 4 | The pattern's frame plan: every condition of `draw2` as pure stages, and `draw2` carrying the plan out | built, its twin passes; the wider proofs and a review are running | branch `plan/pattern` (on the mini) |
| 5 | Step 0 of the levers: device views and rows, the seam `ctx.dev` in the fluid's engine, `plan-space`, `plan-proof`, `plan-mutate` | being built | branch `plan/step0` |
| 6 | The GL tape: the engines in Node on a recording stand-in for WebGL2, the same commands before and after | a first cut; being finished | branch `plan/gl-tape` |
| 7 | The levers: the fluid family's and the governor's decisions by device and level, seven lanes side by side, then the old fields out | specified; waits for step 5 | [`design/levers-spec.md`](design/levers-spec.md) |
| 8 | Take-outs, first wave: twelve lanes, about 6,200 lines nothing reaches or written twice | planned, every item verified against main; four lanes hold a first commit | [`take-outs/lanes.md`](take-outs/lanes.md); branches `takeout/<lane>` |
| 9 | Take-outs, second wave: eight lanes, about 2,200 lines, after the levers | planned | the same file, section 4 |
| 10 | Telemetry and the meters: one report of each frame, one table of an episode's fields | two proposals written; a judge's spec being written | [`design/proposal-meters-steps.md`](design/proposal-meters-steps.md), [`-end.md`](design/proposal-meters-end.md) |
| 11 | The page's state and the frame's state as records (what a module is handed) | being designed | |
| 12 | The painters: one interface, and a `disc.draw` that carries a plan out | one proposal written; being designed | [`design/proposal-painters-end.md`](design/proposal-painters-end.md) |
| 13 | The tests: an inventory of the 262 unit files and the 215 browser sections, then a smaller suite that runs in parts | the facts are gathered; the inventory is being read | |

The readers' inventories of every decision site (1,102 sites in ten groups: what each decides, when, from which
inputs) are in `inventory/` beside this page (ten JSON files): a lane's sites are its files' rows there.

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

## Last true

Sun 13 Dec 2026, 14:42: steps 1 to 3 landed; 4 to 6 in flight on the mini (6 on another model since 14:33, to
spare the first one's budget); 10 to 13 being designed; 7 to 9 wait.

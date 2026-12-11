# Before you change the page

- Read [`DESIGN_PRINCIPLES.md`](DESIGN_PRINCIPLES.md). It has one rule above the rest (a note of his names a case; the work is the class of that case) and eleven under it, each with the requests that kept coming back as its reason; the rules of the picture he set before those notes; and a table of what a new print, chart, surface, pane, control, gesture, piece of state or meter must have before it ships. In your report, give one line for each principle the change touches: how it was checked, or that it was not.
- Read [`LESSONS.md`](LESSONS.md) before you act on a note of his, measure motion, touch the hyperbolic numerics, add a print, or rebase onto another session's work. It has what each of those cost the first time.
- Record each ask of his in [`REQUESTS.md`](REQUESTS.md): his words, the class of the ask, what was built, what was not tried. This is a practice of the sessions that built the page, not a rule he gave; the principles were counted from that record.
- The page was the Fenchel–Nielsen page of `animated-groups-fable` (folder `standalone/fenchel-nielsen`) until Fri 11 Dec 2026. That folder's README has the reasons for how each part works; `LESSONS.md`, section 7, lists what stayed there.
- `CLAUDE.md` is a link to this file, because Claude Code reads that name.

# Website delivery

For every user-requested website change in this repository, treat commit, push, GitHub Pages deployment, matching `spacesheep.dev` mirror updates, and live verification as part of the request. This is standing authorization; do not ask again before completing those steps.

- Before editing, fetch `origin` and integrate the latest `origin/main` safely without discarding local work.
- After the change, run checks proportional to the change, including a mobile-width visual check for visual or responsive work. All unit, browser, and device tests run locally (and on attached devices: `m5`, Pixel, M1 iPad) — never in GitHub Actions.
- Build with `npm run build` (writes canonical `docs/index.html`, `docs/orbiflow-coi-sw.js`, and ensures `docs/.nojekyll`).
- Commit all changes made for the request and push them to `origin/main`. Preserve unrelated user changes; never discard or overwrite them.
- GitHub Actions runs only the background Pages deployment workflow (`.github/workflows/pages.yml`, triggered when `docs/**` or `.github/workflows/pages.yml` changes or via `workflow_dispatch`; Jekyll is disabled via `docs/.nojekyll` and `build_type: "workflow"`). Never wait on or gate on GitHub Actions; local checks plus publishing and live-verifying the matching `spacesheep.dev` mirror are sufficient as the blocking delivery gate.
- Publish the updated build (`docs/index.html` + `docs/orbiflow-coi-sw.js`) to `https://spacesheep.dev/@yaroslavvb/orbiflow` via `spacesheep` MCP `create_upload` + `create_version` with `parent` and `keep_others: true` (never commit `.spacesheep.json`), and verify the updated space live.
- End every completed website-change response with clickable URLs: `https://yaroslavvb.github.io/orbiflow/` and `https://spacesheep.dev/@yaroslavvb/orbiflow`.
- Do not report the task complete until the push, `spacesheep.dev` publish, and live verification are complete. If either fails, keep troubleshooting when safe; otherwise report the exact blocker and current commit.

# Perf branches

On short-lived performance optimization branches and worktrees, do not commit generated HTML bundles (`docs/*.html`) and do not deploy per commit. Build to `/tmp` with `npm run build:app -- --out /tmp/...` for stepped and device measurement, and let the integrator merge winning flags onto `main`, rebuild `docs/`, run the full gate (`npm test` and `node tools/check.mjs`), push `origin/main` (letting GitHub Actions publish Pages in the background), and mirror + live-verify on `https://spacesheep.dev/@yaroslavvb/orbiflow` at checkpoints.

# Local previews

For preview links, host the current work on a local webserver reachable over Tailscale. Discover this machine's current Tailscale DNS name or IP and provide a verified URL with port and page path so the user can open it from any device on their tailnet. A localhost-only link is insufficient. This preference does not replace the GitHub Pages and Spacesheep delivery steps above.

# 60 Hz / 120 Hz smoothness, rendering & verification invariants

- **60 Hz lock & 60 Hz skip-budget policy (`rate === '60hz'` default, `targetHz = 60`):**
  - Both `createMotionPacer` (`src/vendor/motion/motion-60hz.js`) and `attachFastStepUpPacer` (`src/loop.js`) enforce an unconditional `elapsed >= targetMs * 0.78` (`13.0 ms`) draw-spacing guard when `rate === '60hz'` so Android `60 -> 120 Hz` touch bursts cannot draw at 120 fps on Beat 1, and `src/loop.js` uses `SLOW_RELEASE_STREAK = 24` hysteresis so iPad Chrome does not oscillate `div 1 <-> 2`.
  - `createSyncMonitor` (`src/vsync.js`) accepts `targetHz` (`src/page.js` passes `60` unless `rate === 'native'`) so forced-120 Hz transient frames that satisfy the `16.67 ms` 60 Hz budget (`clock`, `handed`, `shown-held`, coalesced `shown-lost`, GPU budget) are not reported as skips.
  - **Device priority:** prioritize **iPads** (physical M1 iPad `--ios-udid m1`), **M4 Mini**, **Android phones** (Pixel 9 Pro XL via `adb`), and **Mac Safari on M5** (`safaridriver` + `caffeinate -d -i`). Intel hosts are low-priority / advisory.
- **WebKit/iPadOS cross-origin iframe unthrottling (`src/frame-clock.js`):**
  - `import './frame-clock.js';` **MUST remain the very first import** in `src/page.js`. On WebKit/iPadOS (`WKWebView`, including Chrome on iPad), cross-origin embeds (`spacesheep.dev` wrapping `*.spacesheep.app`) start throttled at half refresh rate (`NonInteractedCrossOriginFrame`: `120 -> 60 Hz`) until tapped inside the iframe. `frame-clock.js` runs `requestAnimationFrame` callbacks on unthrottled CSS animation events until the first tap.
  - Measure a cross-origin frame's initial rate only from its console: in WebKit, a Playwright `evaluate` or screenshot in the frame counts as a tap. Ensure `SyncJitterMonitor` resets cleanly on `60 -> 120 Hz` transitions without false stutters.
- **Draw-ahead & Chromium `DeferRendererTasksAfterInput` (`src/ahead.js`, `createFrameEndClock`):**
  - Play, drag, coast, and wheel of the pattern draw ahead through `requestFrame()` straight after commit and time every handover (`window.orbiflow.sync.get()`).
  - When a discrete pointer/key event arrives in the sub-millisecond window after `BeginMainFrame::commit` and before `ahead.js`'s post-commit task runs, Chromium's `MainThreadScheduler` pauses all renderer JS tasks until the next `BeginMainFrame` finishes, causing `clockMs = 33.3 ms` + `17–19 ms` handover skips during rapid flick-catch drags. Keep the trusted discrete-input passive capture flush in `src/ahead.js` and `createFrameEndClock` (plus `scheduler.postTask({ priority: 'user-blocking' })` preference).
- **Safari / WebKit & Apple7/M1 Metal GPU constraints:**
  - Run `npm run perf:safari -- --trace core` (activates Safari and runs `caffeinate -d -i` so macOS App Nap does not throttle backgrounded Safari `rAF` to `30 Hz`), `npm run perf:safari:stepped -- --trace all` (deterministic `1/60 s` CPU + Metal GPU timing; ingest into ledger via `tools/perf/run.mjs --ingest`), and `npm run perf:safari -- --ios-udid m1 --trace jets` for physical M1 iPad.
  - WebKit's 2D-canvas `gl.texSubImage2D(canvas)` blocks the main thread for `6–8 ms` flushing CoreGraphics paths — keep native WebGL2 motion paths (`ripples.gl`, `pebbles.gl`, `kagome.gl`).
  - On Apple7/M1 Metal GPUs (64 B/px tile memory limit), 6-way MRT fails on `RGBA32F` (96 B/px) while succeeding on `RGBA16F` (48 B/px) and `R16F` (12 B/px) — keep one-time `RGBA32F` fold-LUT bake MRT width decoupled from per-frame sim `hwMrtWidth = 6` (`src/fluid-sphere-gl.js`).
- **Camera, motion & layout-thrash invariants:**
  - Map hyperbolic wheel deltas linearly (`2 * hypot(dx, dy) / R`), smooth all geometries (`H`, `E`, `S`) via the 2-stage tangent-space vector filter (`psuBoostVec`), estimate frame-1 `dt` from prior `rAF` intervals rather than `performance.now()`, defer `1×` native WebGL refine after scroll/coast (`markGlInteractive`), cache canvas bounds across `ResizeObserver`/`resize`, and coalesce interactive slider scrubs onto `requestAnimationFrame` with interactive resolution scaling.
- **Shared telemetry contract (`https://fn-telemetry.mathornament.workers.dev`):**
  - Orbiflow uses the existing `fn-telemetry` Worker (`POST /api/ingest` with `Content-Type: text/plain;charset=UTF-8`, `app: 'cut'`).
  - Keep `SKIP_LOG_DEVICE_ID_KEY = 'fn.skipLog.deviceId'`, `SKIP_LOG_DEVICE_NAME_KEY = 'fn.skipLog.deviceName'`, `OWNER_DEVICE_IDS`, and `AUTO_HOST_RE` unchanged so devices sharing the `yaroslavvb.github.io` origin keep their D1 aliases and auto-debug-bar recognition.
  - Keep `window.__ORBIFLOW_BUILD__` stamped by `tools/build.mjs` and read by `src/page-fidelity.js` so `buildId` stays populated in telemetry.
- **Verification commands & caveats:**
  - `npm test` — full Node unit test suite.
  - `npm run test:120hz` — headless Chrome Metal WebGL2 + virtual `8.3333 ms` 120 Hz pacer checking `> 12.5 ms` frame drops, per-frame `getBoundingClientRect()` layout reads, wheel-coalescing surges, negative frame-1 `rAF` skew, and CriOS COOP/COEP.
  - `node tools/perceptual-audit.mjs` — enforces the five Quality Gates in [QUALITY_GUIDELINES.md](QUALITY_GUIDELINES.md) (`--analytic`, `--live`, `--telemetry`).
  - `node tools/check.mjs` — full browser suite. Sync-mark timing checks report `n/a` on hosts whose headless Chrome starts frames late (e.g. `mini`: `4.0 ms` vs `m5`: `1.7 ms`); run `node tools/check.mjs --filter "sync mark"` on `m5`.
  - `node tools/sync-android.mjs --serial <device> --do play|swipe|slide|turn|watch` — compares Android Chrome Element Timing skips against `dumpsys SurfaceFlinger --latency`. Use `adb` swipes (`--do swipe`), never CDP touches, to match real hand timing.

## Changelog

- **2026-12-11 (Fri, week 50)** — Removed the out-of-date simplified pairs-of-pants view (`docs/simple.html`, `docs/simple.png`, `src/simple.template.html`, `src/simple.css`) and updated canonical build output (`docs/index.html`, `docs/orbiflow-coi-sw.js`, `docs/.nojekyll`) and telemetry docs (`app: 'cut'`). *Why:* preference — user ask, Fri 11 Dec 2026: "get rid of the 'simplified pairs of pants' view. This is an out-of-date view. I can delete it. Delete that view as well as the links to it."
- **2026-12-11 (Fri, week 50)** — Added `# Before you change the page` at the head: read `DESIGN_PRINCIPLES.md` (brought from `animated-groups-fable`, every statement about the code read again in this tree) and give one line per principle in the report; read `LESSONS.md` (new: what the work on the old page taught, taken from the old `AGENTS.md`, its README and the notes of the sessions that built it); record each ask in `REQUESTS.md` (new, with a link to the record before the move); where the history is. Added `CLAUDE.md`, a link to this file. *Why:* preference — his ask typed Fri 11 Dec 2026: "We're moving the Fenchel–Nielsen to Orbiflow. … port these high-level lessons into that repo so that agents working on orbiflow repo know how to work with things (especially the design principles)"; constraint — a Claude Code session started in the old repository, which has no `CLAUDE.md`, was given nothing of that repository's `AGENTS.md` (its context held only the global `CLAUDE.md` files), and his gyroscope and spacesheep repositories link `CLAUDE.md` to `AGENTS.md`; re-check: start a Claude Code session here and see whether this file is in its context. He had not read `LESSONS.md` or the section added to the principles when this went in; deleting the section and the link undoes it.
- **2026-12-11 (Fri, week 50)** — Created `orbiflow/AGENTS.md` carrying over website delivery (background GitHub Pages + Spacesheep `@yaroslavvb/orbiflow` mirror gate), perf-branch workflow, Tailscale local preview preference, 60 Hz lock / 60 Hz skip-budget policy, device priority, WebKit `frame-clock.js` / Chromium `DeferRendererTasksAfterInput` / Apple7 Metal MRT / camera-motion invariants, and shared `fn-telemetry` contract from `animated-groups-fable`. *Why:* preference + constraint — Yaroslav's standing delivery/perf/60 Hz preferences and empirically verified Chrome/WebKit/Metal/Android constraints extracted when bootstrapping `yaroslavvb/orbiflow` (re-check: `npm test && npm run test:120hz && node tools/perceptual-audit.mjs --analytic`).

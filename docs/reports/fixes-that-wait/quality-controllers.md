# The controllers of quality: what lowers a frame's cost, and what brings it back

Read on main at `df5c945`, Sun 13 Dec 2026. Nothing in the repository was changed. The same list as data:
`quality-controllers.json`, beside this file.

## The four questions

**Can the governor's recovery at rest ever fire?** No, on any engine. `src/page-loop.js:395-402` asks
`governor.noteRest` once, 680 ms after the last moving frame. `src/governor.js:604-605` refuses a rest shorter
than 4000 ms (12000 ms after two flips), and line 602 refuses inside the 20 s cooldown of a drop made for late
frames. Nothing else in `src/` calls it. Driven in Node with the iPad's profile (`qc_gov_sim.mjs`):

| | Result |
|---|---|
| a one-second fast drag in the half-plane | level 1, reason `motion-anticipate` |
| the page's one ask, 680 ms later | refused; level 1 still after a minute of rest |
| the same governor asked every 500 ms | level 0 after 4180 ms (`rest-recovery`) |
| a second drag on that view, then rest | down in its first frame (`motion-learned`), back after 12180 ms |
| a drop for late frames (10% late), asked every 500 ms | back after 19680 ms (the 20 s cooldown) |

**Can gpuHot cool without a GPU timer?** No. `src/fluid-gl.js:1366` cools only when `ms > 0`, and `ms` is the
timer's last reading, which stays 0 where the timer extension is missing (`src/gpu-monitor.js:158-164`). All 76
iPad episodes and all 38 Pixel 10 episodes of the morning report a GPU time of 0. gpuHot acts on the fluid prints
of two classes only (line 1355): the iPad, and a Mac in Safari; never a phone. It is cleared by a change of
surface that keeps nothing, a lost context, or a dispose. I read this; I did not run it, and no test on main does.

**Why is every Pixel 10 episode on a lowered quality?** Its class starts there. `src/governor.js:129` gives
`PowerVR D-Series` start 1, floor 1, max 2: level 1 is the best it may have. 38 of 38 episodes: 33 at level 1 with
the reason `init`, 5 at level 2 after one `gpu-skips`. It is a floor, not a recovery that failed. The same name
caps the fluid's picture at 0.60 megapixels (`src/fluid-gl-programs.js:40`; the episodes say 775x775 on about 2.0
megapixels of screen) and the bloom at one level.

**Why a third of the iPad's?** 24 of 76.

| How it went down | Episodes | How it came back |
|---|---|---|
| one brisk drag of the Scrolls in the half-plane, on speed alone (`motion-anticipate`) | 15: fourteen in the half-plane, and the one that ended it | a change of surface (`switch-reset`) |
| late frames by the clock on the plane (`clock-skips`) | 3 | the next episode begins at `init`: a reload |
| late frames by the clock on Riemann's sphere under Play (`clock-skips`) | 6 | calm motion (`calm-recovery`) |

The lowered episodes had 30.6 late frames and 16.4 pops in a thousand; the full ones 10.0 and 8.9. That is no
proof that the level costs frames: the lowered episodes are other views.

## The eleven controllers

| Controller | Where today | Its clock | Its inputs | The way back | On WebKit |
|---|---|---|---|---|---|
| The governor's level 0, 1, 2 | `governor.js:411-619` | each drawn frame, read every 500 ms into 3 s; each moving frame; one timer at 680 ms | runs of late frames; the chip's class; a speed hint | rest: never asked late enough. Calm motion: 900 frames under 0.8% late. A new print or surface: works. Latched: none | needs no timer; the rest's way is dead here as everywhere |
| The device's class and floor | `governor.js:118-133` | at load, and when a context first answers | the renderer's name, phone, touch | none: a profile | the same |
| The speed's own level | `page-loop.js:423-459, 1432-1483` | each moving frame; 260 ms dwell; a timer at 120 ms | speed, the script's time, the hand; locked at level 0 on the laptop and the iPad | by itself; then a redraw at rest | works |
| gpuHot | `fluid-gl.js:1354-1374` | twice a fluid frame | the GPU timer over 13 ms, or a fence older than 14.5 ms | 30 calm readings, each needing the timer | never cools |
| The fluid's stand-in step | `fluid-gl-step.js:748-790` | each fluid step | how fast the picture moves; level; gpuHot | by itself | works, behind two gates that stick |
| The stand-in picture (a moved copy) | `page-loop.js:905-955` | each chain-painted frame | the script's time, touch, the travel | a drawn frame after two copies | works |
| The zoom child's dye level | `fluid-hyp-zoom-gl.js:831-852` | each fluid render | zoom, class, stillness, level | follows the zoom; steps to 1024 at rest | works |
| Cadences (cusps, the sphere's parent, the pacer) | `fluid-gl-cusps.js:205-212`, `fluid-gl-step.js:615`, `loop.js:57` | each frame | phone, a fast pan, gpuHot, the preset; the screen's beats | follow their inputs | those behind gpuHot stick |
| Caps in pixels | `fluid-gl-programs.js:38`, `chain-gl-geom.js:993`, `disc.js:39`, `clocks-ball-gl.js:43` | each frame | the canvas, the pixel ratio, class, level | none needed; those on the level return with it | the same |
| The fluid's own resolution scale | `fluid-gl.js:1460-1503` | each fluid step | the time between steps | not applicable: it returns at once while the governor's flag is on | dead code |
| The painter chosen for a frame | `disc.js:690-880, 1015-1057` | each frame, no dwell | what each painter can draw | the next frame | the same |

What each one switches is in the JSON (`controllers[].switches`).

## The fixes, ranked

The smallest set that brings quality back: **qc-4 first (so each is seen), then qc-1, qc-3, qc-2, qc-9.** qc-1 and
qc-3 bring it back. qc-2 and qc-9 keep it from going down again at the start of the next gesture; without them
qc-1 turns a level that stays into a level that switches twice a gesture.

### qc-1 · Ask for the rest's recovery until it is due
- **Where:** `src/page-loop.js:395-402`; `src/governor.js:598-605`.
- **Evidence:** the table of the first question. The iPad's level 1 lasted fourteen episodes; the Pixel 10's
  level 2 five. As the audit found it; the lines moved (it cited `page-loop.js:379`).
- **Change:** a pure `governor.restDueIn(t)`; one timer armed for that time, armed again while the answer is
  finite. The rule sits beside the governor (`createRestAsker`), and page-loop only calls it.
- **Gain:** full quality 4 s after motion (20 s after a drop for late frames). His notes of 08:53, 08:55, 08:56.
  It does not by itself lower the skips.
- **Shown by:** a unit test (the iPad's profile, a drag, five seconds: level 0), seen to fail with today's single
  ask. Then on the M5 in Chromium at the iPad's size: the still before and after a forced restore at rest, on each
  print, under the pop meter's thresholds.
- **Changes the picture:** yes, at rest (the restore draws again). His eye. **Effort:** S.

### qc-2 · No lowering on speed alone where nothing shows it helps
- **Where:** `src/page-loop.js:1474-1478`; `src/governor.js:565-593`.
- **Evidence:** any hyperbolic view in the half-plane at 0.20 of the speed scale lowers a touch device before one
  late frame. On the iPad: 14 episodes, 5805 frames, 179 late (31 in a thousand), one Play episode with 107 late
  in 619 frames at level 1 throughout. Under Play the level went 1, 0, 1 in one episode: the hint overrides the
  8 s hold, and the page never passes `playing` (line 1478), so the governor's guards for Play are unused.
- **Change:** the rule becomes a field of the device's profile (`anticipate`): kept for the phones it was tested
  on and for the fluid; off for the iPad's class on other prints. Pass `playing`.
- **Gain:** the Scrolls and the Clocks keep 12 moments to an exposure in the half-plane; his note of 08:56.
  Whether the iPad's chip then brings more frames late is not known.
- **Shown by:** a unit test of the profile; a stepped trace on the M5 at the iPad's size with `#tier=0` and
  `#tier=1`, GPU time per moving frame (the relative cost, not the iPad's); the iPad's telemetry by build.
- **Changes the picture:** yes. **Effort:** S.

### qc-3 · gpuHot cools by the fence queue where there is no timer
- **Where:** `src/fluid-gl.js:1354-1374`.
- **Evidence:** the second question. gpuHot is in no metric, so how often it is on is not known.
- **Change:** without a timer, a calm reading is a new fence answered with the queue under 10 ms; thirty cool it.
  `gpuHot` goes into `getGpuMetrics`.
- **Gain:** the Jets and the Drops on the iPad get their full step back within a second of the queue draining.
- **Shown by:** a counting test with the stand-in for WebGL2 of `test/fluid-gl.test.js` (it has no timer by
  default): one late fence, hot; thirty prompt ones, not hot. Seen to fail on main.
- **Changes the picture:** yes. **Effort:** S.

### qc-4 · The meter names the controller
- **Where:** `src/page-fidelity.js:349-357, 549-568`; `src/skip-log.js`.
- **Evidence:** the iPad's 62 "tier changes" were 52 `drs-snap`, 7 of the governor, 3 `dye-res`. The `drs-snap`
  event drops the source the disc already has (`page-fidelity.js:555`). gpuHot, the stand-in step, the moved copy
  and the cadences are in no episode.
- **Change:** changes by kind; each event with its source, painter and speed level; per episode the frames under
  gpuHot, the stand-in step, a moved copy, and each level.
- **Gain:** no frames. The other fixes become readable on his devices. Principle 10. **Effort:** M.

### qc-5 · The Pixel 10's floor: measure it at level 0
- **Where:** `src/governor.js:129`; `src/fluid-gl-programs.js:40`.
- **Evidence:** the third question. At its floor the phone had 37.5 late in a thousand, all `shown-held`. The
  Jets: level 1, 24.5 in a thousand (7 episodes); level 2, 18.9 (4 episodes): small and uncontrolled. The four
  moments of the Jets' exposure on a phone are a cap at every level (`fluid-gl.js:1934`), not the floor's.
- **Change:** none before one attended run at `#tier=0` and `#tier=1` with `tools/sync-android.mjs`.
- **Changes the picture:** yes. His to decide. **Effort:** S, and a device session.

### qc-6 · One or two frames of a gesture come from the canvas painter at 0.55 of the screen
- **Where:** `src/disc.js:39-55, 156-159, 1015-1057`.
- **Evidence:** on a window wider than 1091 CSS px the pool's three sizes are all 1.1 pixels to the CSS pixel:
  0.55 of a screen of pixel ratio 2. The morning's `drs 1->0.55` events: 26 spells on the iPad, 19 under 40 ms;
  22 on the M5, 21 under 40 ms; the Scrolls and the Clocks only. By arithmetic and exclusion, not a trace.
- **Change:** find which frame falls through (qc-4, and a stepped trace of the painter per frame); then hold the
  painter with a dwell, as a decision of the plan.
- **Gain:** no soft frame and no canvas upload inside a gesture. His notes of 08:53 and 08:56, as far as these
  frames are what he saw. **Changes the picture:** yes. **Effort:** M.

### qc-7 · Under Play there is no rest, and calm motion asks for fewer late frames than full quality has
- **Where:** `src/governor.js:32-33, 518-532`. One late frame in 180 is allowed; the iPad at full quality ran at
  10 in a thousand. It fired twice that morning.
- **Change:** remember the rate that caused the drop; step up after the cooldown when the lower level is no
  better than half of it. **Gain:** his notes of 09:10 and 09:19. **Effort:** M.

### qc-8 · A latch has no end but a change of print or surface
- **Where:** `src/governor.js:505-507, 520, 602`. No episode was latched that morning (0 of 428): a risk read in
  the code. **Change:** the latch ends after a long rest; `test/governor.test.js:1183` changes with his word.
  **Effort:** S.

### qc-9 · A view once lowered starts every later gesture lowered
- **Where:** `src/governor.js:292-297, 577-593, 604, 607`. The rest itself records the view before it restores.
- **Change:** learn only from late frames; let an entry lapse; never switch in a motion's first frames.
- **Gain:** keeps qc-1 from adding crossings; his note of 10:12 as far as that is what he saw. **Effort:** S.

### qc-10 · The level unlocks the speed's own level on the iPad
- **Where:** `src/page-loop.js:1461-1465`; the profile's `lockDrsTier0` is read nowhere. **Change:** read the lock
  from the profile; later the speed's level becomes the governor's input. **Effort:** S.

### qc-11 · Take out the fluid's own resolution controller
- **Where:** `src/fluid-gl.js:1460-1503`. It returns at once while the governor's flag is on. About sixty lines.
  **Effort:** S.

## What I ran, and what I did not

- Ran: `node qc_gov_sim.mjs` (main's governor in Node, output in `qc_gov_sim.out`); five small Python scripts
  (`qc_tiers.py` to `qc_tiers5.py`) over the two saved files of the morning's episodes: 428 episodes, 314 from the
  M5, 76 from the iPad, 38 from the Pixel 10. One morning, two builds.
- Not tried: a browser, a build, the unit suite, the M5, any device. gpuHot was read and not executed. What each
  lever saves on his devices is not measured anywhere I found. Why a frame falls to the canvas painter is not
  determined. The collector was not asked anything.
- One claim of mine I took back while checking: the phone's four moments to an exposure are a cap at every level,
  not an effect of its floor.

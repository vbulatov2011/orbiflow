# GPU targets made and freed in motion, and the hand-made pools

Read on `main` at `df5c945`, Sun 13 Dec 2026. Nothing in the repository was changed. The same list as data:
`gpu-targets-pools.json`, beside this file.

## In short

- **Two of the audit's three causes of fix 5 are mended** (both by `9e61abe`, Sun 04:39): the globe's first pass and
  chain-gl's first-drag texture. The third, the zoom child's dye, is not. Fix 9, the deep-zoom patch, is not.
- **The number that named this area is not a count of targets.** On his iPad this morning 43 of 433 skips were
  classed `fboAlloc`, and all 43 lie in episodes in which the page counted no allocation at all. There the class is
  "the quality switched in this frame", and a switch follows skips.
- **One fault the audit did not have**: the shutter's linear copy in chain-gl keeps one size, so each change of the
  DRS tier in motion frees it and makes another (18.8 and 4.7 MB at the iPad's size). The meter cannot see it.
- No millisecond on a device of his is claimed here. None was measured.

## What was run, and what was not

| Run | What it is |
|---|---|
| reading | every file and line named below, on main as it stands |
| `python3 -I gpu_targets_tele.py`, `gpu_targets_tele2.py` | counts over the 428 saved episodes of builds `0bb4a9c` and `98330b1`; no address, place or device id read out |
| `node gpu_targets_rules.mjs` | the module's own `globeMapWindow`, with two rules of `src/sphere-gl.js` copied out, at the iPad's, the laptop's and the phone's sizes. A reader's arithmetic, a few seconds: not a test of the module |

Not tried: the unit suite, a build, a browser, the M5, any device. The laptop's Safari: the saved episodes hold
Chrome only, so "47% of the skips' causes are targets made in motion" (the report, r8) could not be read again.
Whether a slider without the scissors goes through the atlas painter at every step (T9) is read, not counted.

## The audit's findings, on main today

| Audit | Then | Today | State |
|---|---|---|---|
| fix 5: the globe's first pass, 51 MB anew on 97% of a turn's frames | `sphere-gl.js:1519` | `src/sphere-gl.js:1762-1802`, `2005`, `2060`, `2881`, `2948` | **mended**, `9e61abe`: kept by capacity (steps of 128, grown by a quarter, smaller only under a quarter), a frame paints its corner, a still globe makes it for a fast turn. By the copied rule a flick and its coast make 0 textures at his three sizes; a pinch from zoom 1 while turning makes 1 or 2 (64 to 120 MB). No test counts it (T8) |
| fix 5: the zoom child's dye, freed and made, cold | `fluid-zoom-core.js:309` | `src/fluid-zoom-core.js:310-324`, `src/fluid-hyp-zoom-gl.js:831-856` | **not mended** (T3) |
| fix 5: chain-gl's full-canvas texture in a first drag | `chain-gl.js:1480` | `src/chain-gl.js:1783-1790` | **mended** for the full size, `9e61abe`; one size only (T2) |
| fix 9: the deep-zoom patch drawn again on every call | `sphere-gl.js:2526` | `src/sphere-gl.js:2828-2840` | **not mended** (T4); from zoom 3 on the iPad and the laptop, 4 on the phone, by the copied rule |
| fix 9: the patch's mesh built at every bake | | `src/sphere-gl.js:2538-2629` | **not mended** (T4) |
| the meter counts framebuffers, not bytes (audit, tools) | `gpu-monitor.js:105-138` | `src/gpu-monitor.js:137` | **not mended** (T1) |

Also sound today, and not in the audit's list: the fluid's hyperbolic shutter draws a part of a full-size pair
(`src/fluid-gl-render.js:1660-1673`); the globe Clocks' middle target is made at the rehearsal
(`src/clocks-shutter-gl.js:322-328`); the pixel probe at the rest warm (`src/chain-gl.js:1819`).

## What the telemetry says of `fboAlloc`

| Device, build | Episodes | Skips | Classed fboAlloc | Of those, in episodes with no allocation counted |
|---|---|---|---|---|
| iPad, Chrome, `98330b1` | 76 | 433 | 43 | **43** |
| laptop, Chrome, `0bb4a9c` | 211 | 359 | 32 | 7 |
| laptop, Chrome, `98330b1` | 103 | 214 | 4 | 1 |
| a phone, `98330b1` | 38 | 398 | 15 | 6 |

The iPad's 43 are on the Scrolls of ∗2222 in the plane and of 3333 in the disc, in episodes with 2 to 4 tier changes;
51 event weights carry `resChanged`. Why: a skip is `fboAlloc` when the frame's resolution key changed
(`src/page-fidelity.js:731-732`: canvas sizes, the DRS tier, the render size, the grids, the child's size), or a
framebuffer was created (`src/gpu-monitor.js:137`, `createFramebuffer` alone), or it is the first skip of an episode
with any count (`src/skip-log-format.js:574`). And the first episode of a source after a view switch is given the
context's lifetime total, 28 to 33 (`src/skip-log.js:445-449`).

Play does not bake an atlas a frame: its episodes on chain-gl count 0 framebuffers (iPad 3930 frames, phone 1674).

## The fixes, ranked

| Rank | Id | Fix | Where today | Effort | Picture changes | His note |
|---|---|---|---|---|---|---|
| 1 | T1 | The meter: targets made (bytes), targets freed, resolution switched, as three counts on every context | `src/gpu-monitor.js:137`, `src/page-fidelity.js:731`, `src/skip-log-format.js:574`, `src/skip-log.js:445` | S–M | no | all of them: it is what shows the rest |
| 2 | T2 | chain-gl's linear copy: one for each slot size, made with the slots | `src/chain-gl.js:1524-1536`, `1451`, `1664` | S | no | 08:53, 08:55, 08:56 (the Scrolls) |
| 3 | T3 | The zoom child's dye: resample, keep both sizes, switch at rest | `src/fluid-zoom-core.js:310`, `src/fluid-hyp-zoom-gl.js:831-856` | S–M | yes | none of today; the audit's pop at rest |
| 4 | T4 | The deep-zoom patch: one rule for its edge, a margin in motion, one target, no mipmaps, the mesh on demand | `src/sphere-gl.js:2828-2840`, `1804`, `2790`, `2538` | M | yes | none of today |
| 5 | T5 | The Ripples' shutter: one pair, a part of it at a lowered level | `src/waves-gl.js:781-807`, `940-952` | S | no | none of today |
| 6 | T6 | The colouring's ring of kept flows: the whole bank at once, at rest | `src/fluid-hold-gl.js:322-340` | S | no | 09:19 |
| 7 | T7 | The fluid's grids: the sparks into the pooled bundle; no grid change inside Play | `src/fluid-sparks-gl.js:384-401`, `src/fluid-gl.js:755-815`, `1897-1919` | S | no | 09:19, to rule out |
| 8 | T8 | A counting stand-in for WebGL2, shared, and the globe's coast as its first test | `test/sphere-gl.test.js:478` | S | no | Fri 11 Dec, 11:24 (kept mended) |
| 9 | T9 | The atlas painter: a miss takes the storage it puts out | `src/domain-gl.js:1443-1473`, `1629-1694`, `1578-1608` | S–M | no | none of today (a slider) |
| 10 | T10 | The fluid's canvas keeps its size at the iPad's lowest level; the bloom with it | `src/fluid-gl-programs.js:38-46`, `src/fluid-gl.js:1846-1858`, `src/fluid-bloom-gl.js:222` | M | yes | none of today |
| 11 | T11 | The globe's cube maps: fixed storage, a budget in bytes | `src/sphere-gl.js:2531`, `1705-1733`, `2666-2670` | M | no | none of today (memory) |
| 12 | T12 | One owner of targets | new `src/gpu-resources.js` | L | no | makes the others stay |

### T1 · The meter first

Evidence above. The hook misses every target made on a kept framebuffer (`src/chain-gl.js:1529-1531`,
`src/clocks-shutter-gl.js:225`, `src/sphere-gl.js:2531`, a resized canvas) and a renderbuffer's storage.

Change: three counts. Targets made, in bytes (`texImage2D` with no data, `texStorage2D`,
`renderbufferStorage(Multisample)`, a canvas resized); targets freed; resolution switched, by its kind (for r7).
Every context is hooked, not the active source's. The first-skip rule and the lifetime baseline go.
`tools/lib/frames.mjs` `cardLog` gets the same columns.

Shown by: a unit test on a counting stand-in. A frame that makes one texture on a kept framebuffer reports its bytes;
a frame whose tier changed and made nothing reports a switch and 0 bytes. Then the next day's telemetry.

Gain: no frame gets faster. r8's "under 2% of the skips on `fboAlloc`" becomes a number that can be true.

### T2 · chain-gl's linear copy follows the tier's size

The atlas painter draws a moving frame into the tier's slot (`src/domain-gl.js:1982-1983`), and the shutter
linearises it into `srgbLinSlot` at that slot's size (`src/chain-gl.js:1451-1453`, `1541-1543`). Tier 0's slot is the
canvas: 2752 × 1788 at the iPad's size, 18.8 MB. Tiers 1 and 2 are half a side: 4.7 MB
(`blurCapOf`, `src/chain-gl-geom.js:1004`). The slot keeps one size (`1524-1536`).

So the frame in which the tier rises frees 18.8 MB and makes 4.7, and the first moving frame back at tier 0 makes
18.8 again. On the laptop, and on the iPad at governor tier 0, the tier rises on a long script alone (`jsEma` over
10.5 ms, `src/page-loop.js:426-427`, `1462-1465`): the frames that are late already. On the iPad at a lowered tier
and on a phone it rises with the speed, in every fast drag.

Change: a linear copy for each size the chart slots have, made in `ensureDrsPools`; or one at full size painted
through the viewport. `externalTmpSlot` (`1353`) by the same rule. Costs 4.7 MB held on the iPad.

Shown by: a counting test (after `prepare2DTargets`, sixty `applyBlurToFbo` calls whose source goes tier 0, 1, 0 make
0 textures; seen to fail on main first), and a stepped browser check with `cardLog`, the tier forced through
`src/page-api.js:50`. How many of the Scrolls' skips it is, the meter cannot say before T1.

### T3 · The zoom child's dye

| Device | Sizes | When | Freed and made, at 8 bytes a texel |
|---|---|---|---|
| laptop, outside the half-plane | 1536 under zoom 1.45, 2560 from 1.60 | inside a zoom, each way | 54 and 150 MB |
| iPad | 768; 1024 after eight still frames at zoom ≥ 2; 768 under 1.75 or when the child leaves | the first rest; a zoom out | 14 and 24 MB |

Each time `dyeResChanged` clears `preserveFamily` (`src/fluid-hyp-zoom-gl.js:855-856`): the child's weight goes to 0
and fades back. Change: one blit of the old dye into the new, `preserveFamily` kept, both sizes held once made (57 MB
more on the laptop, 14 on the iPad), the second made at rest. His eye on the iPad for the crossing.

### T4 · The globe's deep-zoom patch

A fresh patch reaches 1.06 times the view's corner (`src/sphere-gl.js:2828-2829`), because 2560 px cannot hold the
view any finer; the test asks for a redraw when the corner passes 0.90 of the patch (`2840`). 1/1.06 is 0.94: true the
frame after. By the copied rule:

| Size | Full quality (2560 px) | Lowered (1536 px) |
|---|---|---|
| iPad, 1376 × 894 | drawn again on every call from zoom 3 to 12 | the same |
| laptop, 1728 × 959 | from zoom 3 to 12 | the same |
| phone, 412 × 915 | from zoom 4 to 12 (1536 px) | the same |

A redraw clears the target at 4 samples, draws the whole sphere's mesh, resolves, and builds the mipmaps
(`1932-2001`). Second fault: the target is 2560 px at full quality and 1536 at a lowered one (`2790`; `lowTier` is the
governor's `chain.blurTaps`, `src/chain-gl.js:47`) and `ensureZoomFbo` keeps one exact size (`1806`), so each flip
frees about 133 MB and makes about 48, or the reverse.

The globe is not drawn while it stands, so making the still test false saves little by itself. The gain is in a
drag, a coast or Play at deep zoom, and needs a margin for the turn of the next frames: that lowers the patch's
sharpness under the shutter, which his eye must judge. No deep-zoom trace on the globe exists for the ruler.

### T5 to T11

In the data file, each with its evidence, change and test. Two worth a line here:

- **T6**, for his note of 09:19: with a colouring on, the ring of the flow's past (up to 36 places) makes each place
  at its first use, one at each keep while the flow runs (`src/fluid-hold-gl.js:322-340`). Small targets; what they
  cost on WebKit is not known.
- **T10**: a tablet's canvas is 3.25 Mpx at tiers 0 and 1 and 1.65 at tier 2 (`src/fluid-gl-programs.js:42`). The
  laptop is locked at tier 0, so the jump from 12 Mpx to 1 never runs there.

## What one owner of targets has to offer (T12)

Over twenty pools and slots in eight modules, by five rules. The two callers that make nothing in motion today, the
globe's first pass and the hyperbolic shutter, share one: capacity, with a part in use.

1. A target by capacity, in steps, with the part in use and its scale handed to the reader.
2. A resize that keeps the picture: resample, clear or none.
3. `warm(list)` at rest, the list from the plan: every size a view's levels and motions can ask for.
4. A motion flag: a target made in motion is counted by name and bytes, and told to the meter.
5. Caches by key with a budget in bytes from the device's profile; a miss takes the storage it puts out.
6. The canvases' sizes, set nowhere else and never in motion.
7. A ledger of bytes alive and made, for each context.
8. One path for a context lost and restored.
9. The format probes, once (four modules probe sRGB framebuffers for themselves).

| Caller | Today | Needs |
|---|---|---|
| sphere-gl, first pass | capacity and viewport (mended) | the test (T8) |
| sphere-gl, zoom patch | one exact size by quality, 4 samples, mipmaps | capacity at 2560 with a viewport |
| sphere-gl, cube cache | 6 or 3 entries, storage named again a bake | cache by key, byte budget, fixed storage |
| chain-gl, chart, sharp, upload and mesh slots | exact sizes for three tiers, made with the canvas | `warm(list)`, ledger |
| chain-gl, linear copy and outside tmp | one exact size each | one for each slot size |
| domain-gl, atlas cache, fields, fallback slot | a new target a miss | a cache that hands back storage |
| fluid-gl, shutter, UV cache, grids, sparks | four exact-size LRU pools of 2 or 3; the sparks outside | resize that keeps; bundles |
| the zoom children | delete and create, cold | `resize(keep: resample)` |
| fluid-sphere-gl, dye, sim, tent, fold tables | two pools with no bound, LRUs of 3 and of 4 or 2 | byte budgets |
| fluid-bloom | exact, no pool | capacity with a viewport |
| waves-gl, shutter | two exact-size pools of 4 | capacity with a viewport |
| the Clocks' three modules | exact, made with the canvas or at the rehearsal | ledger only |
| blur3, the surface | all freed and made at a size change | `warm(list)` |
| fluid-hold-gl | a place at a time | warm the bank |
| the vendored flow blur (gate only) | 12 textures for every view | made at first gated use (audit fix 7) |

Order to land: T1 and T8 (the meter and the stand-in), then the owner with T2, T5 and T3 as its first callers, a
module a commit.

## What would have to be measured

- Each fix's count: a unit test on the shared stand-in, seen to fail on a spoiled copy.
- MB made in a moving frame: `cardLog` (`tools/lib/frames.mjs:126`) in a stepped browser run on the M5, for the
  Scrolls with the tier forced (T2), a zoom through 1.6 on the Jets (T3), the globe at zoom 4 (T4), Play with a
  colouring (T6), a slider (T9).
- Milliseconds on his devices: not known for any of these. This workflow runs nothing on his iPads or phones, so
  the iPad, the phones and Safari are "not tried"; the next day's telemetry by build, once T1 is in, is where the
  gain on his iPad would show.

# Found by the integrator on the M5 while wave 1 ran (Sun 13 Dec 2026, Chromium at the iPad's size, build df5c945)

Tools: `tools/_probe-play2.mjs` (a copy of tools/play-meter.mjs's method: Play started by its key `#go2`, three planted
stalls of 55 ms, the top line's painted text read beside `orbiflow.sync.skips()`).

1. **Withdrawn: Play on `*2222` is not a dead press.** At the iPad's size `*2222` opens with the figure (the Surface,
   the cut key pressed) in front alone, and over a figure the Play key is not shown, its place kept: `rowKeys()` in
   src/page.js, by his words of Fri 11 Dec 16:40 ("What Play is to do over a figure is his to say"). The probe pressed the
   empty place (`#go2` had `visibility: hidden`; `tools/_probe-play6.mjs`, stills in scratchpad/shots/). The address's
   `play=1` is dropped there for the same reason. Nothing to mend; a tool that starts Play must first put the pattern in front.
2. **A planted stall counts as a pop on the ball's painter**: `442` Scrolls on Riemann's sphere under Play, three stalls:
   "10 skips · 10 pops"; `333` Scrolls on the plane under the same stalls: "9 skips · 0 pops". A late picture is no pop.
   The morning's telemetry has the Scrolls' pops on the iPad at 12 in a thousand frames (3.8 on the builds before), most of
   them `luma-pop`, `sharpness-pop`, `chroma-pop`: likely this, wherever WebKit brings a picture late.
3. **The skip count does keep up under Play in Chromium** (each stall shown within 65 ms on `442` Riemann and `333` plane).
   His note of 09:10 (iPad: several skips a second seen, one counted) is therefore not the top line's repaint; the morning's
   episodes on his view read 0 to 3 skips in 400 to 700 frames under Play. Reading: the pictures were handed over on time and
   shown late, which the page cannot see in WebKit without a GPU timer (the ball's painter works every pixel out on the
   chip, at zoom 2.9). A witness by fences (the queue of `fenceSync` answers) would see it. To be tried on the iPad.
4. The iPad's morning telemetry for the Scrolls: the script a frame took is small (2 to 3.5 ms; `disc.draw` 2.6 ms) and the
   handover short (5 ms), yet the middle 95% interval is 18 to 31 ms and 82% of the skips are the frame clock's. So the cost
   is not in the page's measured script: the chip, or work outside the measured stages.

## More on finding 1: withdrawn (see above)

The table of presses that did nothing on `*2222` was a table of presses on a key that is not shown over the figure.
`2222`, `*442` and `*632` open with the pattern in front, so the key is there and Play starts.

## Correction to finding 2, and a new one (tools/_probe-pops.mjs, 12:37; the meter reset 1.5 s after Play began)

- **Finding 2 withdrawn too.** With the pop meter reset once Play runs, three planted stalls of 55 ms give 9 skips and
  **0 pops** on `442` Riemann Scrolls (and on `x` Clocks). The "10 pops" of the first probe were counted in the first
  second and a half after the page opened with `play=1`, before any stall: pops of the opening, not of a late picture.
  Still to look at: what the ball's painter does in its first 1.5 s that the meter counts ten times.
- **New, and it repeats: `3333` Scrolls in the half-plane under Play at x16 pops about twice a second with no stall at
  all**: 4 `luma-pop` in 3.6 s (at 453, 1003, 2103, 2637 ms), and `uhp-top-blur` twice; the same with stalls planted.
  View `k=3333&p=01a.a23&c=2.63392_0_0&chart=uhp&print=scrolls&marks=0&rate=16&play=1`, Chromium at the iPad's size on
  the M5. This is his note of 08:56 (iPad episode 14067: 12 pops in 585 frames on that view). The beat of about 550 ms
  looks like the slide's own period: a seam where the picture is re-based, or a level that switches each time round.

## The half-plane's pops under Play are the meter's, not the picture's (tools/_probe-pops2.mjs, _probe-pops3.mjs, 12:40)

- `3333` Scrolls, half-plane, Play at x16, painter `2d-blur` on every frame: 6 `luma-pop` in 5 s, alternately up
  (dL +0.047) and down (-0.041 to -0.044), 533 to 550 ms after one another or twice that. At x4: 3 pops; at x1: none
  (a near miss at 0.019 of 0.026). In the disc at x16: none.
- Frame by frame (a 96 px copy of the pane's canvas on each of 240 frames): the picture's mean light goes smoothly between
  0.187 and 0.265 with a period of about 0.8 s as the big scrolls at the top come and go; from one frame to the next it
  changes by 0.004 as a rule and **0.013 at most**. Nothing changes at once. In the disc the range is 0.1135 to 0.1151.
- Why the meter counts it: on a phone or tablet it looks at a moving 2D picture every 500 ms (`maybeScheduleNonFluidProbe`,
  src/page-meter.js: `ctx.moving ? (isMobileDevice() ? 500 : 90) : ...`), and `evaluateAppearancePop` (src/fidelity.js)
  sets each look against the one before with a fixed threshold (0.026 or 0.045 of light), whatever the time and the travel
  between them: at x16 the picture went 24.8 px a frame, some 740 px between looks. The rule that spares a picture
  "that moves by itself" (`drifts`: fluid, clocks, waves) does not name the Scrolls under Play, and would not spare a
  change that comes and goes with a period anyway.
- So his iPad's pops on the Scrolls that rose with x4 and x16 Play (12 in 585 frames on episode 14067) are, here at
  least, a count of motion. A pop is a change at once: two looks one frame apart see one, and see no motion.
- (12:41, tools/_probe-pops4.mjs) A view's first five seconds count one pop at most at the iPad's and the laptop's size
  (`442` Riemann Scrolls with `play=1`: one `rim-intensity-pop` at 1.15 s). So the "10 pops" of the first probe were this
  same count of motion: that probe ran Play at x16 on the ball. One finding, not three: **on a phone or tablet the pop
  meter counts fast steady motion as pops.**

## Why the top line may stand still under Play on his iPad: slack work waits for an empty beat (read 12:58; probe tools/_probe-lag.mjs)

- His notes of 09:10, 09:19, 11:19 and 11:20 (iPad, Play at x16: "things are obviously skipping, but it's not reported";
  "skips and pops, it's not being updated"), while the episodes of those minutes did count (1491 skips in 10345 frames
  on 22222 Scrolls at x16): the count is taken, the line is not written.
- In Chromium at the iPad's size on the M5 (60 Hz, one beat a picture) the line keeps up: under Play at x16 with every
  frame made dear by 0, 10, 14, 22 or 40 ms it was written 5 to 9 times a second and was never more than about a second
  behind (worst 1.05 s) on `442` Riemann, `22222` and `3333` half-plane Scrolls. So it is not the line's own rule.
- The mechanism that fits his iPad: its screen is 120 Hz and the page draws every second refresh (`pacer.div() >= 2`).
  Then `later()` (src/loop.js:403-430) holds every deferred task for an empty beat (`slackWaitingNextFrame`), and the
  tick schedules the slack only on a beat that is not drawn, or when no frame is asked for (:501-505, :572-574). The top
  line's repaint is such a task (`later('meter.paint', …)`, src/page-meter.js:632-635), and so are the meter's looks
  (`later('fidelity.canvasProbe', …)`). When the pictures come late, WebKit's beats come a picture apart or more, every
  beat is a picture's turn, and no empty beat comes: nothing deferred runs until Play stops or the pacer has seen 24 slow
  beats in a row and steps down (src/loop.js:118), which one fast beat among them puts off. That is "the counter moves
  only when he stops".
- Not shown: it is read from the code, and the 120 Hz case was not played (headless Chrome beats at 60). To show it:
  tools/jitter-120hz-check.mjs has a virtual 120 Hz clock; a frame made dear under Play there should starve `meter.paint`.
- The mend is in the loop, not the meter: deferred work may wait for an empty beat only so long (an age in beats or in
  ms), after which it runs after the frame's handover as it does at 60 Hz; and the top line's own write could be exempt.

# Implementation of Interactive Time Delay

[Read the report on Spacesheep](https://spacesheep.dev/@yaroslavvb/interactive-time-delay). The working example is [*236 with a half-period delay across a and c](https://yaroslavvb.github.io/orbiflow/#k=*236&print=jets&tc=t2.1.0.1).

This is a measurement of Orbiflow source `06002d6` and the matching release tree `5c3a8b2`. To reproduce it, run from the repository root with these report scripts in that release tree. Use the mini with its usual job limits. The browser scripts use local files and the repository's guarded Chromium launcher.

```sh
R=reports/interactive-time-delay
node --test --test-concurrency=1 test/tc-*.test.js test/stroke-round.test.js
node "$R/verify.mjs"
node tools/tc-period.mjs docs/index.html /tmp/delay-frames "$R/cases.json"
node "$R/paint.mjs" 1.2
node "$R/paint.mjs" 1.2 dry
node "$R/paint.mjs" 0.000001
node "$R/paint.mjs" 0
node "$R/paint.mjs" 4
```

- `data/verify.txt` records the algebraic checks, packet comparisons, queue and history probes. The GL stub observes uniforms only. The octagon, burst and interrupted recording are observations at this revision, not required behaviour.
- `data/periods.txt` records three measured periods per tab after 14 seconds of warmup. The three PNGs come from the final sample of the first run. For these images the tool reflects using a screen-space line. For the table use the columns from the generator's map instead. The period comparison and the untransformed half-period reference cover the interior. The mapped comparison covers the overlap.
- `data/{paint,dry,weak,off,strong}.json` are separate 1.2, 1.2 without a stroke, 0.000001, 0 and 4 runs. The simulation samples are 0.5 s apart, grouped into six-second intervals relative to mouse-down. The same pixels must be visible in all three reflected views. Each array in `errors` holds mean absolute RGB channel errors on 0–255 in order a (3 s), b (same instant), c (3 s), full-period recurrence, plain half-period change. `jitter` is maximum absolute deviation of the paired times from 3 or 6 s. The two widths use different filters. The browser reports per-channel levels, not a velocity norm.
- Both browser protocols use the laptop viewport from `tools/lib/devices.mjs` at scale 1. The stock tool uses a two-stage resize, and the stroke probe uses one resize with a common mask. Their scores are separate. Different runs can differ in phase, timings, particles, tier and brush colour. Keep the underlying release and GPU fixed and repeat before choosing a gain.

The report has no runtime dependency on the app. Changing a setting in a report diagram changes only that diagram or its example link.

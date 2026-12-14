#!/usr/bin/env node
// check.mjs — the built page, driven as a person would, in headless Chrome.
//   node tools/check.mjs                     build once into a temp dir and run checks in parallel across workers
//   node tools/check.mjs --serve-dir <dir>   serve a prebuilt directory (verifying manifest/digests)
//   node tools/check.mjs --prebuilt [dir]    same as --serve-dir (defaults to docs/)
//   node tools/check.mjs --manifest <file>   verify served bytes and loaded stamp against this manifest JSON
//   node tools/check.mjs --url <url>         a live copy (GitHub Pages; on Spacesheep the page sits in a frame: pass the content origin's url)
//   node tools/check.mjs --jobs <n>          worker processes (1 runs in-process sequentially)
//   node tools/check.mjs --filter <substr>   run sections matching substring(s)
//   node tools/check.mjs --filter-exact <n>  run sections matching exact name(s)
//   node tools/check.mjs --section-id <id>   run sections matching exact section ID(s)
//   node tools/check.mjs --list              list section names
//   node tools/check.mjs --list-json         list section metadata as JSON
//   node tools/check.mjs --timing            print top 15 slowest sections at end
// Prints each section's name ("# <name>"), then one line per check, structured JSONL records, and exits:
// 0 = all passed, 1 = check failure(s), 2 = invalid run / build mismatch / worker crash / empty selection.
// tools/ratchet.mjs runs this and refuses a failure that test/check-baseline.json does not name.
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import { execFileSync, fork } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { loadPlaywright, resolveChromeBin } from './lib/playwright.mjs';
import { TELEMETRY_TRACES } from './perf/traces.mjs';
import { contextOf, pick as pickDevices } from './lib/devices.mjs';
import { steppedInit, pictureOf, picturesApart, sharpnessOf } from './lib/stepped-page.mjs';
import * as FRAMES from './lib/frames.mjs';
import {
  WHOLE, PLAN_SCHEMA, SECTION_SCHEMA, RUN_SCHEMA, PLAN_MARKER, SECTION_MARKER, RUN_MARKER,
  sectionIdOf, keyOf, sha256Hex, stampOfHtml, manifestFromDir, verifyManifestFiles,
  fingerprintError, aggregateErrors,
} from './lib/ratchet.mjs';
import {
  base, SECTIONS, browser, failed, count, unjudged, currentSection, currentPhase, checkRecords, errorRecords,
  globalErrorRecords, notePageErrMeta, errors, recordError, resetSectionState, lineBuf, ok, setBase, setBrowser,
  setCurrentSection, setCurrentPhase,
} from './check/harness.mjs';

if (process.env.NODE_TEST_CONTEXT) process.exit(0);
const here = path.dirname(fileURLToPath(import.meta.url)), repoRoot = path.join(here, '..'), root = path.join(repoRoot, 'docs');
const args = process.argv.slice(2), opt = {}, filters = [], exactFilters = [], sectionIdFilters = [];
let listOnly = false, listJson = false, isWorker = false, showTiming = false, noMinify = false, skipGen = false;
for (let i = 0; i < args.length; i++) {
  const a = args[i];
  if (a === '--list') listOnly = true;
  else if (a === '--list-json') listJson = true;
  else if (a === '--worker') isWorker = true;
  else if (a === '--timing') showTiming = true;
  else if (a === '--no-minify') noMinify = true;
  else if (a === '--skip-gen') skipGen = true;
  else if (a === '--filter') filters.push(args[++i] || '');
  else if (a === '--filter-exact') exactFilters.push(args[++i] || '');
  else if (a === '--section-id') sectionIdFilters.push(args[++i] || '');
  else if (a === '-j' || a === '--jobs') opt.jobs = args[++i];
  else if (a === '--prebuilt') {
    const next = args[i + 1];
    opt.prebuilt = next && !next.startsWith('-') ? args[++i] : true;
  } else if (a.startsWith('--')) opt[a.slice(2)] = args[++i];
  else filters.push(a);
}

setBase(opt['server-url'] || opt.url || '');

// ---- Registered test sections ----

await import('./check/ui/a-desktop-dragging-the-pattern-slides-the-surface-turns.mjs');

await import('./check/model/six-cone-points-taps-on-the-surface-a-cut-of-a-cut.mjs');

await import('./check/model/2222-the-flat-one-typing-a-surface-crowns-mirror-with-corner.mjs');

await import('./check/model/mirrors-handles-his-ask-sun-29-nov-2026-extend-this.mjs');
await import('./check/ui/can-you-make-sure-that-the-url-encoded-whatever-im-doing-on.mjs');

await import('./check/pane/for-the-poincare-disk-reuse-the-poincare-visualizer.mjs');
await import('./check/pane/his-two-reports-of-mon-30-nov-2026-each-with-its-address-on.mjs');

await import('./check/motion/there-is-some-rotation-drift-in-the-visualizer-where-if-i.mjs');

await import('./check/motion/his-second-note-on-it-tue-1-dec-2026-chainmail-circle-square.mjs');
await import('./check/motion/his-second-note-on-it-tue-1-dec-2026-commas-circle-square.mjs');
await import('./check/motion/his-second-note-on-it-tue-1-dec-2026-chainmail-slides-to.mjs');
await import('./check/motion/his-second-note-on-it-tue-1-dec-2026-commas-slides-to-cuts.mjs');

await import('./check/ui/a-phone.mjs');
await import('./check/model/a-cone-point-of-order-infinity-is-a-cusp.mjs');

await import('./check/model/infinity-after-a-star-his-ask-tue-1-dec-2026-follow-this.mjs');

await import('./check/motion/his-notes-of-wed-2-dec-2026.mjs');

await import('./check/motion/inertial-scrolling-swipes-and-flick.mjs');

await import('./check/motion/inertial-scrolling-rounds-and-return.mjs');

await import('./check/motion/his-note-on-the-ipad.mjs');
await import('./check/ui/the-print-is-chosen-from-a-list-prints-and-cuts.mjs');

await import('./check/ui/the-cut-button-is-gray-where-no-cut-can-be-made.mjs');

await import('./check/scrolls/scrolls-use-the-clocks-layout-and-stay-full-sat-12-dec-16-33.mjs');
await import('./check/ripples/pebbles-meet-their-curved-rims-after-a-chart-change-sat-12.mjs');

await import('./check/pane/the-prints-of-figures-scrolls-pinwheels-commas.mjs');
await import('./check/ripples/the-print-is-chosen-from-a-list-weave-addresses-phone.mjs');
await import('./check/ripples/the-kagome-weave-one-band-of-each-colour-over-and-under-by.mjs');

await import('./check/ui/the-lists-one-entry-weave-the-kagome-weave-where-it-can-be.mjs');

await import('./check/ripples/the-weave-on-a-polygon-of-mirrors-the-corners-are-what-a.mjs');

await import('./check/model/open-funnels.mjs');
await import('./check/pane/his-question-22-star-22-rings.mjs');

await import('./check/ui/the-pattern-as-the-main-window.mjs');

await import('./check/ui/no-strip-to-scroll-by.mjs');
await import('./check/ui/the-picture-first-phone.mjs');

await import('./check/ui/the-picture-first-widths-desktop.mjs');

await import('./check/ui/the-scissors-and-the-names.mjs');

await import('./check/pane/the-marks.mjs');

await import('./check/pane/the-ribbons-widths.mjs');

await import('./check/unfold/a-rosettes-surface-and-what-zip-it-up-makes-of-an-open-flat.mjs');

await import('./check/sphere3d/surface-visualizer-rotation-and-blur.mjs');

await import('./check/ui/the-toy-phone-controls-cuts-and-device-state.mjs');

await import('./check/ui/the-toy-links-viewer-band-wide-screen.mjs');

await import('./check/ui/the-cuts-are-tabs-of-one-size-each-its-number-and-its-dots-a.mjs');

await import('./check/ui/the-titles-row.mjs');

await import('./check/meters/the-quality-in-the-top-line.mjs');

await import('./check/meters/nothing-in-the-top-line-slides-when-the-hertz-the-rate-or-a.mjs');

await import('./check/motion/a-pencil-that-hovers.mjs');

await import('./check/meters/peak-latency-indicator.mjs');
await import('./check/meters/sync-mark.mjs');
await import('./check/ui/what-stands-where.mjs');

await import('./check/ui/the-infos-card.mjs');

await import('./check/motion/two-fingers-turn-the-pattern.mjs');

await import('./check/motion/hands.mjs');

await import('./check/motion/two-finger-zoom-and-mouse-wheel-keyboard-shortcuts-across.mjs');

await import('./check/motion/what-the-page-plays.mjs');

await import('./check/pane/after-a-long-slide-the-marks-are-listed-where-the-view.mjs');

await import('./check/pane/the-picture-at-rest-and-in-motion-is-one-picture-with-the.mjs');

await import('./check/pane/a-large-cell-is-as-sharp-at-its-ends-as-in-its-middle.mjs');

await import('./check/motion/space-pauses-play-then-the-print.mjs');

await import('./check/motion/what-the-page-plays-2.mjs');

await import('./check/ui/hyperbolic-chart-switcher.mjs');

await import('./check/ui/spherical-charts-3d-globe-stereographic-and-peirce.mjs');

await import('./check/ui/predicated-spherical-views-projective-disc-centrosymmetric.mjs');

await import('./check/ui/euclidean-and-rosette-3-view-charts.mjs');

await import('./check/ui/the-flat-charts-icons-are-drawn-as-the-hyperbolic-ones-are-a.mjs');

await import('./check/pane/lines-stay-round-while-the-picture-moves.mjs');

await import('./check/pane/the-commas-drawn-round.mjs');

await import('./check/ui/the-famous-ones-desktop-phone-toy-dark.mjs');

await import('./check/ui/what-a-surface-opens-with.mjs');

await import('./check/model/where-a-kaleidoscope-stands.mjs');

await import('./check/pane/the-marks-of-the-group-shown-and-hidden-by-the-letter-g.mjs');

await import('./check/ui/the-146-famous-ones-live-sheet-and-k.mjs');

await import('./check/motion/the-146-famous-ones-live-interactive-reps-1-2.mjs');

await import('./check/motion/the-146-famous-ones-live-interactive-reps-2-2-and-fluid.mjs');

await import('./check/fluid/fluid-print.mjs');

await import('./check/fluid/jets-print.mjs');

await import('./check/fluid/jets-flashes-that-fade.mjs');

await import('./check/fluid/jets-sparks-in-a-flash.mjs');

await import('./check/pane/a-kaleidoscope-opens-with-all-its-lines.mjs');

await import('./check/ui/the-keys-row-the-whole-screen-the-lines-the-funnels.mjs');

await import('./check/model/the-rosettes.mjs');

await import('./check/ui/the-info-in-its-corner-its-sheet-seen-through.mjs');

await import('./check/ui/four-keys-beside-the-field-on-a-narrow-phone.mjs');

await import('./check/ui/the-page-opens-in-the-jets-the-jets-head-the-list-the-fluid.mjs');

await import('./check/pane/the-plain-planes-picture-is-a-plane-not-a-circle-a-rosette.mjs');

await import('./check/sphere3d/a-mirror-group-of-the-sphere-is-drawn-as-the-piece-of-the.mjs');

await import('./check/ui/the-print-stays-with-the-next-surface-a-rosettes-centre-is.mjs');

await import('./check/ui/a-touch-screen-on-its-side-has-the-picture-over-its-whole.mjs');

await import('./check/motion/two-fingers-that-let-go-while-they-slide-leave-the-picture.mjs');

await import('./check/fluid/specks-afloat-in-the-jets.mjs');

await import('./check/motion/a-rosette-is-kept-by-its-point-in-the-middle-of-the-picture.mjs');

await import('./check/motion/a-hand-on-the-pattern-does-not-stop-the-slide-that-goes-on.mjs');

await import('./check/motion/in-the-half-plane-the-button-turns-the-picture-by-a-few.mjs');

await import('./check/motion/two-fingers-that-let-go-while-they-turn-leave-the-picture.mjs');

await import('./check/motion/a-pens-tap-is-a-tap-it-puts-the-card-away-from-outside-it.mjs');

await import('./check/ui/in-the-friezes-open-bag-the-two-trays-stand-under-two-signs.mjs');

await import('./check/ui/in-an-open-bag-of-the-catalog-two-arrows-and-a-fingers-sweep.mjs');

await import('./check/fluid/the-pencil-in-the-jets-lays-splotches-30-smaller-than-the.mjs');

await import('./check/sphere3d/on-a-turn-of-the-3d-figure-its-marks-are-smeared-as-the.mjs');

await import('./check/sphere3d/on-the-3d-figure-the-two-mirrors-of-a-corner-at-infinity.mjs');

await import('./check/sphere3d/on-the-3d-figure-of-22-infinity-the-two-cone-points-are-the.mjs');

await import('./check/motion/a-hand-that-slows-to-a-stop-or-stands-before-it-lets-go.mjs');

await import('./check/ui/the-keyboards-left-and-right-arrows-go-to-the-famous.mjs');

await import('./check/sphere3d/a-handle-is-a-smooth-tube-until-the-scissors-are-on-then-its.mjs');

await import('./check/unfold/unfold-stays-in-the-surfaces-box-the-pages-figure-becomes.mjs');

await import('./check/unfold/unfold-in-the-surfaces-box-each-of-the-seventeen-flat.mjs');

await import('./check/unfold/zip-it-up-plays-in-the-surfaces-box-with-the-pages-own-keys.mjs');

await import('./check/unfold/zip-it-up-in-the-surfaces-box-addresses-night-the-viewers.mjs');

await import('./check/motion/on-the-peirce-map-play-slides-the-map-and-the-sphere-is-not.mjs');

await import('./check/model/oof-opens-with-its-middle-pair-of-pants-in-the-middle-of-the.mjs');

await import('./check/ui/a-question-mark-under-the-picture-says-what-the-views-are.mjs');

await import('./check/ui/on-a-touch-screen-the-signs-of-a-signature-are-typed-on-the.mjs');

await import('./check/ui/back-in-the-signature-field-backspace-edits-what-he-typed.mjs');

await import('./check/ui/a-pull-down-puts-the-book-and-the-info-sheet-away-an-open.mjs');

await import('./check/ui/the-views-are-chosen-with-the-question-mark-under-the.mjs');

await import('./check/unfold/unfolds-key-at-the-lower-right-its-strips-keys-at-the-left.mjs');

await import('./check/motion/a-mouses-wheel-zooms-two-fingers-turn-a-friezes-ring-by.mjs');

await import('./check/ui/in-the-catalog-a-step-to-the-next-kind-is-one-push-the-two.mjs');

await import('./check/ui/the-pages-own-arrows-slide-the-picture-out-and-the-next-in-a.mjs');

await import('./check/motion/the-play-key-held-opens-the-card-of-plays-path-pace-the.mjs');

await import('./check/motion/play-pressed-stopped-and-pressed-again-goes-the-way-it-went.mjs');

await import('./check/motion/plays-pace-goes-up-to-sixteen-times-the-slider-of-the-card.mjs');

await import('./check/fluid/a-fast-stroke-of-the-pencil-pushes-the-fluid-harder-than-a.mjs');

await import('./check/fluid/on-a-wallpaper-the-pencil-draws-a-ribbon-inside-each-tile.mjs');

await import('./check/fluid/zoomed-out-the-pencil-of-the-jets-is-no-tiny-thing.mjs');

await import('./check/ui/the-key-under-the-picture-shows-the-view-in-front-in-the.mjs');

await import('./check/motion/with-the-marks-hidden-a-tap-on-a-generators-place-turns.mjs');

await import('./check/pane/no-dashed-line-along-a-friezes-band-on-its-strip-or-on-its.mjs');

await import('./check/pane/a-flat-surface-chosen-after-one-that-stood-in-the-half-plane.mjs');

await import('./check/ui/in-the-catalog-the-step-up-to-the-kinds-is-one-push-the-bags.mjs');

await import('./check/ui/in-the-catalog-the-boards-glide-a-push-is-one-spring-from.mjs');

await import('./check/fluid/in-the-jets-a-stroke-is-of-the-colour-and-the-brightness-of.mjs');

await import('./check/motion/a-hand-on-the-picture-does-not-send-a-slide-that-goes-on.mjs');

await import('./check/ui/the-viscosity-line-of-the-list-of-prints-maybe-i-need-some.mjs');

await import('./check/fluid/the-jets-are-at-one-scale-with-no-box.mjs');

await import('./check/model/time-color-of-the-jets-opens-a-card-with-two-tabs-time-and.mjs');

await import('./check/scrolls/the-clocks-print-a-scroll-in-every-copy-of-the-surfaces.mjs');

await import('./check/scrolls/his-notes-of-fri-11-dec-2026-on-the-clocks-11-43-i-want-to.mjs');

await import('./check/fluid/up-a-cusp-the-zoom-window-stands-aside-for-the-cusps-own-ink.mjs');

await import('./check/unfold/a-hyperbolic-pillow-kaleidoscope-or-pouch-goes-from-its-own.mjs');

await import('./check/unfold/a-surface-with-handles-goes-from-its-own-figure-to-its.mjs');

await import('./check/unfold/a-surface-of-the-sphere-goes-from-its-own-figure-to-its.mjs');

await import('./check/unfold/a-surface-with-a-cusp-or-with-a-mirrors-corner-at-infinity.mjs');

await import('./check/unfold/unfold-aligns-with-the-default-strip-sat-12-dec-18-11.mjs');

await import('./check/unfold/every-rosette-and-every-frieze-of-the-catalogue-goes-from.mjs');

await import('./check/ui/the-titles-row-holds-the-title-alone-the-two-left-and-right.mjs');

await import('./check/model/the-half-plane-is-not-zoomed-out-and-its-rim-stays-at-the.mjs');

await import('./check/model/a-rosette-kept-by-its-point-opens-whole-for-the-star-six-dot.mjs');

await import('./check/ui/in-a-viewers-frame-the-page-is-dark-from-the-start-the.mjs');

await import('./check/ui/an-unfoldings-sheet-is-solid-make-it-solid-no-transparency.mjs');

await import('./check/model/a-permutation-that-the-group-does-not-allow-moves-the-others.mjs');

await import('./check/motion/a-mouses-wheel-spun-fast-zooms-all-the-way-sometimes-zooming.mjs');

await import('./check/ui/take-another-pass-over-the-app-and-apply-ui-polish-what-the.mjs');

await import('./check/motion/a-mouses-wheel-zooms-the-disc-and-the-globe-and-does-not.mjs');

await import('./check/ui/the-pencil-is-the-jets-alone-the-ripples-have-none-nothing.mjs');

await import('./check/ui/in-the-catalog-a-swipe-of-two-fingers-on-a-trackpad-answers.mjs');

await import('./check/model/at-star-238c-every-jet-is-whole-in-one-of-three-inks-a-copy.mjs');

await import('./check/unfold/one-press-of-unfold-goes-through-the-tile-to-the-pattern-the.mjs');

await import('./check/fluid/under-play-the-spheres-jets-are-one-picture-in-the.mjs');

await import('./check/ui/a-count-of-the-card-with-nothing-to-set-is-gray-a-frieze.mjs');

await import('./check/ui/the-geodesics-are-in-no-list-of-prints-on-a-desk-a-tablet-or.mjs');

await import('./check/fluid/round-a-corner-no-jet-stands-paired-with-a-twin-of-another.mjs');

await import('./check/scrolls/on-the-plane-the-scrolls-of-the-clocks-cover-two-fifths-of.mjs');

await import('./check/ui/a-turn-generator-is-drawn-as-the-mark-of-its-order-with.mjs');

await import('./check/fluid/under-time-color-a-stroke-of-the-pencil-is-laid-again-in.mjs');

await import('./check/fluid/under-an-offset-in-time-a-stroke-of-the-pencil-comes-round.mjs');

await import('./check/ui/pencil-and-mouse-hover-in-time-color.mjs');

await import('./check/ui/the-key-of-time-color-stands-in-the-bar-at-the-left-of-the.mjs');

await import('./check/ui/a-stopped-picture-takes-an-offset-at-once-and-stands-still.mjs');

await import('./check/ui/a-generator-under-the-pointer-is-lit-with-every-copy-of-it.mjs');

await import('./check/fluid/under-colours-alone-a-stroke-of-the-pencil-is-laid-once-with.mjs');

await import('./check/scrolls/the-scrolls-take-the-colours-of-time-color-and-no-time.mjs');

await import('./check/unfold/the-rail-of-zip-it-up-goes-anywhere-on-the-way-of-a-zip.mjs');

await import('./check/motion/two-fingers-on-a-trackpad-slide-every-slider-of-the-page.mjs');

await import('./check/ui/a-pencils-tap-goes-as-a-fingers-does-and-a-mouse-that-leaves.mjs');

await import('./check/unfold/the-pattern-of-a-closed-tile-ends-with-one-step-more-out-to.mjs');

await import('./check/pane/the-half-plane-has-no-strip-under-its-rim-there-is-a-black.mjs');

await import('./check/ui/the-pattern-visualization-has-a-play-reload-and-full-screen.mjs');

await import('./check/motion/whatever-puts-the-pattern-out-of-sight-play-waits-and-goes.mjs');

await import('./check/ui/no-slider-of-any-cut-brings-words-or-moves-the-pattern-at.mjs');

await import('./check/ui/on-every-surface-of-the-catalogue-in-the-clocks-in-the-jets.mjs');

await import('./check/ui/what-to-tap-is-said-once-beside-the-features-in-both-panes.mjs');

await import('./check/ui/a-capital-for-the-first-letter-and-for-a-persons-name-and-no.mjs');

await import('./check/ui/on-a-wide-window-the-picture-is-all-of-it-and-the-controls.mjs');

await import('./check/ui/the-first-view-of-each-chart-on-a-wide-window-a-round.mjs');

await import('./check/fluid/the-jets-have-the-same-light-and-an-ink-as-fine-on-the-whole.mjs');

await import('./check/ui/the-full-screen-key-stands-at-one-place-in-every-view-the.mjs');

await import('./check/ui/the-few-words-a-gray-key-says-the-scissors-of-a-rigid.mjs');

await import('./check/ui/on-a-wide-window-why-a-name-is-refused-is-said-beside-the.mjs');

await import('./check/ui/a-bad-orbifold-shows-nothing-under-the-field-no-paragraph.mjs');

await import('./check/meters/one-account-at-59-frames-a-second-there-is-one-skip-in-that.mjs');

await import('./check/ui/an-old-tab-says-that-it-is-old-new-version-within-a-minute.mjs');

await import('./check/model/in-the-jets-a-surface-with-a-cusp-or-a-funnel-takes-offsets.mjs');

await import('./check/unfold/no-unfolding-begins-with-a-fade-of-two-shapes-the-sheet.mjs');

await import('./check/unfold/the-closed-ball-of-zip-it-up-and-the-globe-of-copies-near.mjs');

await import('./check/sphere3d/on-the-shape-every-corner-of-a-mirror-that-one-sees-has-the.mjs');

await import('./check/sphere3d/an-open-funnel-is-a-bell-in-its-own-colour-on-every-figure.mjs');

await import('./check/fluid/the-ink-of-the-jets-is-laid-only-where-it-falls-in-one-draw.mjs');

await import('./check/fluid/once-the-page-has-rested-a-while-nothing-is-made-in-the-hand.mjs');

await import('./check/quality/the-qualitys-step-in-the-middle-of-a-drag-is-not-seen-nor.mjs');

await import('./check/ui/no-press-is-lost-principle-6-where-what-it-shuts-stands-in.mjs');

await import('./check/sphere3d/on-the-shape-an-open-end-is-one-piece-with-the-figure-it.mjs');

await import('./check/ui/on-every-kind-of-surface-at-each-of-his-screens-the-selector.mjs');

await import('./check/motion/a-frame-that-webkit-began-late-costs-no-picture-and-every.mjs');

await import('./check/meters/the-meter-looks-at-a-picture-that-moves-and-the-page-never.mjs');

await import('./check/pane/zoomed-by-hundredths-from-0-4-to-4-and-back-no-figure.mjs');

await import('./check/pane/the-disc-and-kleins-chart-change-their-painter-at-a-zoom-of.mjs');

await import('./check/pane/in-a-slow-drag-over-a-wallpaper-nothing-but-the-place-of-the.mjs');

await import('./check/pane/the-picture-a-hand-leaves-is-the-picture-it-had-no-band.mjs');

await import('./check/pane/with-the-scissors-out-with-something-chosen-and-with-rungs.mjs');

await import('./check/pane/the-pieces-faint-outlines-the-pebbles-rims-every-figure-and.mjs');

await import('./check/pane/the-first-turn-is-warm-after-a-switch-of-surface-of-print.mjs');

await import('./check/scrolls/the-ball-is-dark-at-no-zoom-turn-or-surface-in-no-print.mjs');

await import('./check/scrolls/the-same-two-notes-in-motion-i-just-zoomed-in-on-riemann.mjs');

await import('./check/scrolls/the-same-two-notes-what-else-his-view-of-them-showed-with.mjs');

await import('./check/pane/dashed-mirror-and-glide-lines-on-the-sphere-are-painted-on.mjs');

await import('./check/ui/dark.mjs');

await import('./check/meters/fidelity-tracking-zoom-sharpness-bloom-and-peirce.mjs');

// ---- coordinator / worker pool runner
async function launchBrowser() {
  const { chromium } = await loadPlaywright();
  const b = await chromium.launch({
    executablePath: resolveChromeBin(),
    headless: true,
    args: ['--enable-webgl', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader', '--hide-scrollbars'],
  });
  // A wheel that these checks drive (page.mouse.wheel) comes to the page as one notch of a mouse's wheel, whatever
  // its deltas (the old wheelDeltaY is 120). Since his note of Mon 7 Dec 2026, 10:14, a mouse's wheel zooms, and the
  // checks written before it mean two fingers on a trackpad. So in every page a driven wheel is given the old count a
  // trackpad has (three to the pixel), unless the page says to take it as it comes (window.__fnWheelAsIs: the
  // section of that note).
  // Since his note of 21:28 the same day, three to the pixel ON a notch (40 px, 80, 120: what a mouse's notch sped
  // up gives too) is taken for what told last, a mouse's on a page where nothing has told. A hand on a trackpad has
  // told by then: its swipe begins with a few pixels. These driven wheels begin at their full size, so where their
  // count lands on a notch it is put one off it, as no mouse's is: a driven wheel is two fingers, whatever its size.
  // (The section of that note makes its own events, as a Mac gives them.)
  const newContext = b.newContext.bind(b);
  b.newContext = async (ctxOpts, ...rest) => {
    const mergedOpts = { ...(ctxOpts && typeof ctxOpts === 'object' ? ctxOpts : {}), serviceWorkers: 'block' };
    const cx = await newContext(mergedOpts, ...rest);
    const origNewPage = cx.newPage.bind(cx);
    cx.newPage = async (...pa) => {
      const pg = await origNewPage(...pa);
      try {
        const cdp = await cx.newCDPSession(pg);
        await cdp.send('Network.setCacheDisabled', { cacheDisabled: true });
      } catch { /* non-CDP or closed */ }
      pg.on('console', (m) => {
        if (m.type() === 'error' && !/favicon/.test(m.text())) {
          notePageErrMeta({ kind: 'console.error', message: m.text(), stack: '', location: typeof m.location === 'function' ? m.location() : null, ts: Date.now() });
        }
      });
      pg.on('pageerror', (e) => {
        notePageErrMeta({ kind: 'pageerror', message: e.message, stack: e.stack || '', location: null, ts: Date.now() });
      });
      return pg;
    };
    await cx.addInitScript(() => {
      window.addEventListener('wheel', (ev) => {
        if (window.__fnWheelAsIs || !ev.isTrusted) return;
        const off = (v) => (v && v % 120 === 0 ? v + 1 : v);
        try { Object.defineProperty(ev, 'wheelDeltaY', { value: off(-3 * ev.deltaY) }); Object.defineProperty(ev, 'wheelDeltaX', { value: off(-3 * ev.deltaX) }); } catch { /* as it comes */ }
      }, { capture: true });
    });
    return cx;
  };
  return b;
}

const MIME_BY_EXT = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
};

function startServer(serveDir, manifest = null) {
  const absDir = path.resolve(serveDir);
  const indexHtml = fs.readFileSync(path.join(absDir, 'index.html'));
  const assetMap = new Map();
  const swPath = path.join(absDir, 'orbiflow-coi-sw.js');
  if (fs.existsSync(swPath)) assetMap.set('/orbiflow-coi-sw.js', { body: fs.readFileSync(swPath), mime: MIME_BY_EXT['.js'] });
  if (manifest && manifest.files && typeof manifest.files === 'object') {
    for (const rel of Object.keys(manifest.files)) {
      if (rel === 'index.html') continue;
      const fp = path.join(absDir, rel);
      if (fs.existsSync(fp)) {
        const ext = path.extname(rel).toLowerCase();
        assetMap.set('/' + rel.replace(/^\/+/, ''), { body: fs.readFileSync(fp), mime: MIME_BY_EXT[ext] || 'application/octet-stream' });
      }
    }
  }
  const noCacheHeaders = {
    'Cache-Control': 'no-store, no-cache, must-revalidate, max-age=0',
    Pragma: 'no-cache',
    Expires: '0',
  };
  const server = http.createServer((req, res) => {
    const urlPath = (req.url || '/').split('?')[0];
    const asset = assetMap.get(urlPath);
    if (asset) {
      res.writeHead(200, { 'Content-Type': asset.mime, ...noCacheHeaders });
      res.end(asset.body);
      return;
    }
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', ...noCacheHeaders });
    res.end(indexHtml);
  });
  return new Promise((resolve) => {
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      resolve({
        server,
        url: `http://127.0.0.1:${port}/index.html`,
      });
    });
  });
}

async function verifyServedBuild(browserInstance, targetUrl, expectedManifest, workerId = 'main') {
  const reasons = [];
  let httpSha256 = null;
  let browserSha256 = null;
  let loadedBuild = null;
  let loadedBuildTs = null;
  let swControlled = false;
  const assetDigests = {};

  try {
    const resp = await fetch(targetUrl, { cache: 'no-store', headers: { 'Cache-Control': 'no-cache' } });
    if (!resp.ok) {
      reasons.push(`HTTP GET ${targetUrl} returned ${resp.status}`);
    } else {
      const buf = Buffer.from(await resp.arrayBuffer());
      httpSha256 = sha256Hex(buf);
      const htmlStamp = stampOfHtml(buf.toString('utf8'));
      if (expectedManifest?.indexSha256 && httpSha256 !== expectedManifest.indexSha256) {
        reasons.push(`served HTTP index.html digest mismatch: expected ${expectedManifest.indexSha256.slice(0, 12)}, got ${httpSha256.slice(0, 12)}`);
      }
      if (expectedManifest?.bundleStamp?.build && htmlStamp.build !== expectedManifest.bundleStamp.build) {
        reasons.push(`served HTML build stamp mismatch: expected ${expectedManifest.bundleStamp.build}, got ${htmlStamp.build}`);
      }
      if (expectedManifest?.bundleStamp?.buildTs && htmlStamp.buildTs !== expectedManifest.bundleStamp.buildTs) {
        reasons.push(`served HTML buildTs mismatch: expected ${expectedManifest.bundleStamp.buildTs}, got ${htmlStamp.buildTs}`);
      }
    }
    if (expectedManifest?.files && typeof expectedManifest.files === 'object') {
      for (const [rel, spec] of Object.entries(expectedManifest.files)) {
        if (rel === 'index.html') continue;
        const assetUrl = new URL('/' + rel.replace(/^\/+/, ''), targetUrl).href;
        const aResp = await fetch(assetUrl, { cache: 'no-store', headers: { 'Cache-Control': 'no-cache' } });
        if (!aResp.ok) {
          reasons.push(`served asset ${rel} returned HTTP ${aResp.status}`);
          continue;
        }
        const aBuf = Buffer.from(await aResp.arrayBuffer());
        const aSha = sha256Hex(aBuf);
        assetDigests[rel] = aSha;
        if (spec?.sha256 && aSha !== spec.sha256) {
          reasons.push(`served asset ${rel} digest mismatch: expected ${spec.sha256.slice(0, 12)}, got ${aSha.slice(0, 12)}`);
        }
      }
    }
  } catch (err) {
    reasons.push(`HTTP preflight fetch failed: ${err?.message || String(err)}`);
  }

  let ctx = null;
  try {
    ctx = await browserInstance.newContext({ viewport: { width: 800, height: 600 }, serviceWorkers: 'block' });
    const page = await ctx.newPage();
    const navResp = await page.goto(targetUrl, { waitUntil: 'load', timeout: 30000 });
    let mainDocBody = null;
    if (navResp) {
      try { mainDocBody = await navResp.body(); } catch { /* ignored */ }
    }
    if (mainDocBody) {
      browserSha256 = sha256Hex(mainDocBody);
    } else {
      reasons.push('browser did not capture main document response bytes');
    }
    const info = await page.evaluate(() => ({
      build: typeof window.__ORBIFLOW_BUILD__ === 'string' ? window.__ORBIFLOW_BUILD__ : null,
      buildTs: typeof window.__ORBIFLOW_BUILD_TS__ === 'string' ? window.__ORBIFLOW_BUILD_TS__ : null,
      swControlled: Boolean(navigator.serviceWorker && navigator.serviceWorker.controller),
    }));
    loadedBuild = info.build;
    loadedBuildTs = info.buildTs;
    swControlled = info.swControlled;
    if (httpSha256 && browserSha256 && browserSha256 !== httpSha256) {
      reasons.push(`browser response digest (${browserSha256.slice(0, 12)}) differs from HTTP digest (${httpSha256.slice(0, 12)})`);
    }
    if (expectedManifest?.indexSha256 && browserSha256 && browserSha256 !== expectedManifest.indexSha256) {
      reasons.push(`browser served digest mismatch: expected ${expectedManifest.indexSha256.slice(0, 12)}, got ${browserSha256.slice(0, 12)}`);
    }
    if (expectedManifest?.bundleStamp?.build && loadedBuild !== expectedManifest.bundleStamp.build) {
      reasons.push(`loaded window.__ORBIFLOW_BUILD__ mismatch: expected ${expectedManifest.bundleStamp.build}, got ${loadedBuild}`);
    }
    if (expectedManifest?.bundleStamp?.buildTs && loadedBuildTs !== expectedManifest.bundleStamp.buildTs) {
      reasons.push(`loaded window.__ORBIFLOW_BUILD_TS__ mismatch: expected ${expectedManifest.bundleStamp.buildTs}, got ${loadedBuildTs}`);
    }
    if (swControlled) {
      reasons.push('service worker unexpectedly controlled check browser context');
    }
  } catch (err) {
    reasons.push(`browser build verification failed: ${err?.message || String(err)}`);
  } finally {
    if (ctx) await ctx.close().catch(() => {});
  }

  return {
    ok: reasons.length === 0,
    workerId,
    servedSha256: browserSha256 || httpSha256,
    httpSha256,
    loadedBuild,
    loadedBuildTs,
    swControlled,
    assetDigests,
    reasons,
    reason: reasons.join('; '),
  };
}

if (listOnly) {
  for (const s of SECTIONS) console.log(s.name);
  process.exit(0);
}
if (listJson) {
  console.log(JSON.stringify(SECTIONS.map((s) => ({ id: s.id, name: s.name, weight: s.weight, solo: s.solo }))));
  process.exit(0);
}

// The check leaves only when what it wrote has gone out. process.exit() straight after the results cut them at the
// pipe's 65,536 bytes when the reader was slow (ssh from a machine with two checks running at once, Fri 4 Dec 2026):
// 522 lines of 663, no line with the count, and the exit code as if all had been read. The promise never settles;
// the process ends in the write's callback, which comes after everything written before it.
const leave = (code) => new Promise(() => { process.exitCode = code; process.stdout.write('', () => process.exit(code)); });

process.on('unhandledRejection', (reason) => {
  const err = reason instanceof Error ? reason : new Error(String(reason));
  recordError({ kind: 'unhandled', message: err.message, stack: err.stack || '', section: currentSection, phase: currentSection ? currentPhase : 'global' });
});

if (isWorker) {
  const workerId = opt['worker-id'] || `worker-${process.pid}`;
  let expectedManifest = null;
  if (opt.manifest && fs.existsSync(opt.manifest)) {
    try { expectedManifest = JSON.parse(fs.readFileSync(opt.manifest, 'utf8')); }
    catch (err) {
      process.send({ ready: true, workerId, buildCheck: { ok: false, workerId, reasons: [`failed to read manifest: ${err.message}`], reason: `failed to read manifest: ${err.message}` } });
      process.exit(2);
    }
  }
  setBrowser(await launchBrowser());
  const buildCheck = await verifyServedBuild(browser, base, expectedManifest, workerId);
  process.send({ ready: true, workerId, buildCheck });
  if (!buildCheck.ok) {
    try { await browser.close(); } catch {}
    process.exit(2);
  }
  process.on('message', async (msg) => {
    if (msg && msg.quit) {
      try { await browser.close(); } catch {}
      process.exit(0);
      return;
    }
    if (msg && typeof msg.run === 'number') {
      const idx = msg.run;
      const t0 = Date.now();
      const secName = SECTIONS[idx].name;
      const secId = SECTIONS[idx].id;
      resetSectionState(secName, true);
      let threwErr = null;
      try {
        await SECTIONS[idx].fn();
      } catch (err) {
        threwErr = err;
        const rec = recordError({ kind: 'section.throw', message: err?.message || String(err), stack: err?.stack || '', section: secName, phase: 'run' });
        ok(false, `section "${secName}" threw`, err?.message || String(err), {
          section: secName,
          recordWhat: 'the section threw',
          fingerprint: rec.fingerprint,
          errorFingerprint: rec,
        });
      } finally {
        setCurrentPhase('teardown');
        for (const c of browser.contexts()) await c.close().catch(() => {});
        setCurrentSection(null);
        setCurrentPhase('global');
      }
      const secStatus = threwErr ? 'threw' : failed > 0 ? 'fail' : 'ok';
      process.send({
        done: idx,
        workerId,
        sectionId: secId,
        section: secName,
        status: secStatus,
        servedSha256: buildCheck.servedSha256,
        loadedBuild: buildCheck.loadedBuild,
        loadedBuildTs: buildCheck.loadedBuildTs,
        lines: lineBuf,
        checks: checkRecords,
        count,
        failed,
        unjudged,
        errors: [...errors],
        errorRecords: aggregateErrors(errorRecords),
        globalErrorRecords: aggregateErrors(globalErrorRecords.splice(0)),
        ms: Date.now() - t0,
      });
    }
  });
} else {
  const exactSet = new Set(exactFilters);
  const idSet = new Set(sectionIdFilters);
  const hasFilter = filters.length > 0 || exactSet.size > 0 || idSet.size > 0;
  const selected = [];
  for (let i = 0; i < SECTIONS.length; i++) {
    const s = SECTIONS[i];
    if (!hasFilter
      || filters.some((f) => s.name.includes(f))
      || exactSet.has(s.name)
      || idSet.has(s.id)) {
      selected.push(i);
    }
  }
  const runId = opt['run-id'] || crypto.randomUUID();
  const passNum = Number(opt.pass) || 1;
  const deviceProfile = opt['device-profile'] || 'mixed';
  const startedAt = new Date().toISOString();

  if (selected.length === 0) {
    const why = `No sections matched filter: ${[...filters, ...exactFilters, ...sectionIdFilters].join(', ')}`;
    console.error(why);
    process.exit(2);
  }

  // ---- G2: Prepare & verify served build before starting any check ----
  let tempBuildDir = null;
  let tempManifestFile = null;
  let serveDir = null;
  let servedMode = 'temp-build';
  let expectedManifest = null;
  let manifestPath = opt.manifest ? path.resolve(opt.manifest) : null;
  const preflightInvalidReasons = [];

  const cleanupTemp = () => {
    if (tempManifestFile) { try { fs.rmSync(tempManifestFile, { force: true }); } catch {} tempManifestFile = null; }
    if (tempBuildDir) { try { fs.rmSync(tempBuildDir, { recursive: true, force: true }); } catch {} tempBuildDir = null; }
  };

  if (base) {
    servedMode = 'external-url';
    if (manifestPath) {
      try { expectedManifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8')); }
      catch (err) { preflightInvalidReasons.push(`failed to read manifest ${manifestPath}: ${err.message}`); }
    } else {
      // Pin expected response digest & stamp once from the live URL so all workers must agree
      try {
        const resp = await fetch(base, { cache: 'no-store', headers: { 'Cache-Control': 'no-cache' } });
        if (!resp.ok) preflightInvalidReasons.push(`HTTP GET ${base} returned ${resp.status}`);
        else {
          const buf = Buffer.from(await resp.arrayBuffer());
          const sha = sha256Hex(buf);
          const stamp = stampOfHtml(buf.toString('utf8'));
          expectedManifest = {
            schema: 'orbiflow-build-manifest/v1',
            createdAt: startedAt,
            sourceRev: null,
            sourceShortRev: stamp.build,
            sourceDirty: null,
            sourceDigest: null,
            bundleStamp: stamp,
            entry: 'index.html',
            indexSha256: sha,
            files: { 'index.html': { bytes: buf.length, sha256: sha } },
          };
        }
      } catch (err) {
        preflightInvalidReasons.push(`failed to fetch ${base}: ${err.message}`);
      }
    }
  } else if (opt['serve-dir'] || opt.prebuilt !== undefined) {
    serveDir = path.resolve(opt['serve-dir'] || (typeof opt.prebuilt === 'string' ? opt.prebuilt : root));
    servedMode = opt['serve-dir'] ? 'serve-dir' : 'prebuilt';
    const candidateManifest = manifestPath || (fs.existsSync(path.join(serveDir, 'manifest.json')) ? path.join(serveDir, 'manifest.json') : null);
    if (candidateManifest) {
      manifestPath = candidateManifest;
      try {
        expectedManifest = JSON.parse(fs.readFileSync(candidateManifest, 'utf8'));
      } catch (err) {
        preflightInvalidReasons.push(`failed to parse manifest ${candidateManifest}: ${err.message}`);
      }
      if (expectedManifest) {
        const checkDisk = verifyManifestFiles(serveDir, expectedManifest);
        if (!checkDisk.ok) preflightInvalidReasons.push(...checkDisk.reasons);
      }
    } else {
      try {
        expectedManifest = manifestFromDir(serveDir);
      } catch (err) {
        preflightInvalidReasons.push(`cannot serve ${serveDir}: ${err.message}`);
      }
    }
  } else {
    servedMode = 'temp-build';
    tempBuildDir = fs.mkdtempSync(path.join(os.tmpdir(), 'orbiflow-check-'));
    serveDir = tempBuildDir;
    manifestPath = path.join(tempBuildDir, 'manifest.json');
    const buildArgs = [path.join(here, 'build.mjs'), '--out-dir', tempBuildDir, '--manifest', manifestPath, '--quiet'];
    if (noMinify) buildArgs.push('--no-minify');
    if (skipGen) buildArgs.push('--skip-gen');
    try {
      execFileSync(process.execPath, buildArgs, { cwd: repoRoot, stdio: ['ignore', 'pipe', 'pipe'], encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
      expectedManifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
      const checkDisk = verifyManifestFiles(tempBuildDir, expectedManifest);
      if (!checkDisk.ok) preflightInvalidReasons.push(...checkDisk.reasons);
    } catch (err) {
      const detail = (err?.stderr || err?.message || String(err)).trim().split('\n').slice(-4).join(' | ');
      preflightInvalidReasons.push(`isolated temp build failed: ${detail}`);
    }
  }

  const reqJobs = opt.jobs !== undefined ? Number(opt.jobs) : Math.min(12, Math.max(2, os.availableParallelism()));
  const jobs = Math.max(1, Math.min(Number.isFinite(reqJobs) ? reqJobs : 1, selected.length));

  const emitPlan = (servedUrl) => {
    const planObj = {
      schema: PLAN_SCHEMA,
      runId,
      pass: passNum,
      startedAt,
      sourceRev: expectedManifest?.sourceRev ?? null,
      sourceShortRev: expectedManifest?.sourceShortRev ?? expectedManifest?.bundleStamp?.build ?? null,
      sourceDirty: expectedManifest?.sourceDirty ?? null,
      sourceDigest: expectedManifest?.sourceDigest ?? null,
      servedMode,
      servedUrl,
      expectedManifest,
      deviceProfile,
      workers: jobs,
      filters: [...filters, ...exactFilters, ...sectionIdFilters],
      totalListedSections: SECTIONS.length,
      selectedSections: selected.map((idx) => ({ id: SECTIONS[idx].id, name: SECTIONS[idx].name, weight: SECTIONS[idx].weight, solo: SECTIONS[idx].solo })),
      skippedSections: [],
    };
    console.log(`${PLAN_MARKER}${JSON.stringify(planObj)}`);
    return planObj;
  };

  const writeResultJsonIfAsked = (planObj, sectionRecs, runObj) => {
    if (!opt['result-json']) return;
    const outPath = path.resolve(opt['result-json']);
    fs.mkdirSync(path.dirname(outPath), { recursive: true });
    fs.writeFileSync(outPath, `${JSON.stringify({ plan: planObj, sections: sectionRecs, run: runObj }, null, 2)}\n`);
  };

  if (preflightInvalidReasons.length > 0) {
    const planObj = emitPlan(base || '');
    const runObj = {
      schema: RUN_SCHEMA,
      runId,
      pass: passNum,
      endedAt: new Date().toISOString(),
      ms: 0,
      exitKind: 'invalid',
      invalidReasons: preflightInvalidReasons,
      sourceRev: expectedManifest?.sourceRev ?? null,
      sourceShortRev: expectedManifest?.sourceShortRev ?? null,
      sourceDirty: expectedManifest?.sourceDirty ?? null,
      sourceDigest: expectedManifest?.sourceDigest ?? null,
      bundleStamp: expectedManifest?.bundleStamp ?? null,
      servedSha256: null,
      workers: { requested: jobs, spawned: 0, completed: 0, crashed: 0, digests: [] },
      sections: { selected: selected.length, completed: 0, missing: selected.map((i) => SECTIONS[i].name), skipped: [] },
      totals: { total: 0, passed: 0, failed: 0, unjudged: 0 },
      footer: '',
      globalErrors: [],
      allErrorFingerprints: [],
    };
    console.log(`${RUN_MARKER}${JSON.stringify(runObj)}`);
    writeResultJsonIfAsked(planObj, [], runObj);
    for (const r of preflightInvalidReasons) console.error(`check.mjs INVALID: ${r}`);
    cleanupTemp();
    await leave(2);
  }

  let server = null;
  if (!base) {
    const srv = await startServer(serveDir, expectedManifest);
    server = srv.server;
    setBase(srv.url);
  }

  if (!manifestPath && expectedManifest) {
    tempManifestFile = path.join(os.tmpdir(), `orbiflow-manifest-${runId}.json`);
    fs.writeFileSync(tempManifestFile, JSON.stringify(expectedManifest));
    manifestPath = tempManifestFile;
  }

  const planObj = emitPlan(base);
  const t0 = Date.now();

  if (jobs <= 1 || selected.length === 1) {
    setBrowser(await launchBrowser());
    const sectionRecs = [];
    const allSectionErrorRecords = [];
    let totalCount = 0, totalFailed = 0, totalUnjudged = 0;
    let buildCheck = null;
    try {
      buildCheck = await verifyServedBuild(browser, base, expectedManifest, 'main');
      if (!buildCheck.ok) {
        const runObj = {
          schema: RUN_SCHEMA,
          runId,
          pass: passNum,
          endedAt: new Date().toISOString(),
          ms: Date.now() - t0,
          exitKind: 'invalid',
          invalidReasons: buildCheck.reasons,
          sourceRev: expectedManifest?.sourceRev ?? null,
          sourceShortRev: expectedManifest?.sourceShortRev ?? buildCheck.loadedBuild ?? null,
          sourceDirty: expectedManifest?.sourceDirty ?? null,
          sourceDigest: expectedManifest?.sourceDigest ?? null,
          bundleStamp: expectedManifest?.bundleStamp ?? { build: buildCheck.loadedBuild, buildTs: buildCheck.loadedBuildTs },
          servedSha256: buildCheck.servedSha256,
          workers: { requested: 1, spawned: 1, completed: 0, crashed: 0, digests: [buildCheck] },
          sections: { selected: selected.length, completed: 0, missing: selected.map((i) => SECTIONS[i].name), skipped: [] },
          totals: { total: 0, passed: 0, failed: 0, unjudged: 0 },
          footer: '',
          globalErrors: [],
          allErrorFingerprints: [],
        };
        console.log(`${RUN_MARKER}${JSON.stringify(runObj)}`);
        writeResultJsonIfAsked(planObj, [], runObj);
        for (const r of buildCheck.reasons) console.error(`check.mjs INVALID: ${r}`);
        await browser.close();
        if (server) server.close();
        cleanupTemp();
        await leave(2);
      }

      for (const idx of selected) {
        const secName = SECTIONS[idx].name;
        const secId = SECTIONS[idx].id;
        const st0 = Date.now();
        console.log(`# ${secName}`);
        resetSectionState(secName, false);
        let threwErr = null;
        try {
          await SECTIONS[idx].fn();
        } catch (err) {
          threwErr = err;
          const rec = recordError({ kind: 'section.throw', message: err?.message || String(err), stack: err?.stack || '', section: secName, phase: 'run' });
          ok(false, `section "${secName}" threw`, err?.message || String(err), {
            section: secName,
            recordWhat: 'the section threw',
            fingerprint: rec.fingerprint,
            errorFingerprint: rec,
          });
        } finally {
          setCurrentPhase('teardown');
          for (const c of browser.contexts()) await c.close().catch(() => {});
          setCurrentSection(null);
          setCurrentPhase('global');
        }
        const aggSecErrs = aggregateErrors(errorRecords);
        for (const e of aggSecErrs) allSectionErrorRecords.push(e);
        totalCount += count;
        totalFailed += failed;
        totalUnjudged += unjudged;
        const secRec = {
          schema: SECTION_SCHEMA,
          runId,
          sectionId: secId,
          section: secName,
          workerId: 'main',
          servedSha256: buildCheck.servedSha256,
          loadedBuild: buildCheck.loadedBuild,
          loadedBuildTs: buildCheck.loadedBuildTs,
          status: threwErr ? 'threw' : failed > 0 ? 'fail' : 'ok',
          ms: Date.now() - st0,
          count,
          passed: count - failed,
          failed,
          unjudged,
          checks: checkRecords,
          errors: aggSecErrs,
        };
        sectionRecs.push(secRec);
        console.log(`${SECTION_MARKER}${JSON.stringify(secRec)}`);
      }
    } finally {
      await browser.close().catch(() => {});
      if (server) server.close();
      cleanupTemp();
    }

    const globalAgg = aggregateErrors(globalErrorRecords);
    const allAgg = aggregateErrors([...allSectionErrorRecords, ...globalAgg]);
    totalCount++;
    const errOk = allAgg.length === 0;
    if (!errOk) totalFailed++;
    const errSamples = allAgg.slice(0, 3).map((e) => e.sample || e.message).join(' | ');
    const errMore = allAgg.length > 3 ? ` (+${allAgg.length - 3} more)` : '';
    console.log(`${errOk ? 'ok  ' : 'FAIL'} no error was logged${allAgg.length ? '  ' + errSamples + errMore : ''}`);
    const footer = `${totalCount - totalFailed} of ${totalCount} checks passed${totalUnjudged ? `; ${totalUnjudged} not judged on this machine (the lines that begin n/a)` : ''}`;
    console.log(footer);

    const runObj = {
      schema: RUN_SCHEMA,
      runId,
      pass: passNum,
      endedAt: new Date().toISOString(),
      ms: Date.now() - t0,
      exitKind: totalFailed ? 'check_fail' : 'ok',
      invalidReasons: [],
      sourceRev: expectedManifest?.sourceRev ?? null,
      sourceShortRev: expectedManifest?.sourceShortRev ?? buildCheck?.loadedBuild ?? null,
      sourceDirty: expectedManifest?.sourceDirty ?? null,
      sourceDigest: expectedManifest?.sourceDigest ?? null,
      bundleStamp: expectedManifest?.bundleStamp ?? { build: buildCheck?.loadedBuild ?? null, buildTs: buildCheck?.loadedBuildTs ?? null },
      servedSha256: buildCheck?.servedSha256 ?? null,
      workers: { requested: 1, spawned: 1, completed: 1, crashed: 0, digests: buildCheck ? [buildCheck] : [] },
      sections: { selected: selected.length, completed: sectionRecs.length, missing: [], skipped: [] },
      totals: { total: totalCount, passed: totalCount - totalFailed, failed: totalFailed, unjudged: totalUnjudged },
      footer,
      globalErrors: globalAgg,
      allErrorFingerprints: allAgg,
    };
    console.log(`${RUN_MARKER}${JSON.stringify(runObj)}`);
    writeResultJsonIfAsked(planObj, sectionRecs, runObj);
    await leave(totalFailed ? 1 : 0);
  }

  const parallelQueue = selected.filter((idx) => !SECTIONS[idx].solo).sort((a, b) => SECTIONS[b].weight - SECTIONS[a].weight);
  const soloQueue = selected.filter((idx) => SECTIONS[idx].solo);
  const workerCount = Math.min(jobs, parallelQueue.length);
  const results = new Array(SECTIONS.length);
  const selfPath = fileURLToPath(import.meta.url);
  const workerDigests = [];
  const runInvalidReasons = [];
  let workersSpawned = 0;
  let workersCompleted = 0;
  let workersCrashed = 0;
  let abortedBeforeChecks = false;

  try {
    if (parallelQueue.length > 0) {
      await new Promise((resolve) => {
        let alive = 0;
        let readyCount = 0;
        let nextPos = 0;
        const children = [];
        const readyChildren = [];
        let dispatched = false;
        let aborted = false;

        const doneCheck = () => { if (alive === 0) resolve(); };
        const abortAll = (reason) => {
          if (reason) runInvalidReasons.push(reason);
          if (aborted) return;
          aborted = true;
          if (!dispatched) abortedBeforeChecks = true;
          for (const ch of children) {
            try { ch.send({ quit: true }); } catch {}
            try { ch.kill('SIGTERM'); } catch {}
          }
        };

        const dispatchTo = (childObj) => {
          if (aborted) return;
          if (nextPos < parallelQueue.length) {
            childObj.currentIdx = parallelQueue[nextPos++];
            childObj.child.send({ run: childObj.currentIdx });
          } else {
            childObj.currentIdx = null;
            childObj.quitting = true;
            childObj.child.send({ quit: true });
          }
        };

        const startDispatchIfAllReady = () => {
          if (aborted || dispatched || readyCount < workerCount) return;
          dispatched = true;
          for (const chObj of readyChildren) dispatchTo(chObj);
        };

        for (let w = 0; w < workerCount; w++) {
          const workerId = `worker-${w + 1}`;
          const workerArgs = ['--worker', '--server-url', base, '--run-id', runId, '--worker-id', workerId];
          if (manifestPath) workerArgs.push('--manifest', manifestPath);
          const child = fork(selfPath, workerArgs, { stdio: ['ignore', 'inherit', 'inherit', 'ipc'] });
          workersSpawned++;
          alive++;
          const childObj = { child, workerId, currentIdx: null, ready: false, quitting: false };
          children.push(childObj);

          child.on('message', (msg) => {
            if (msg && msg.ready) {
              childObj.ready = true;
              if (msg.buildCheck) workerDigests.push(msg.buildCheck);
              if (!msg.buildCheck?.ok) {
                abortAll(`worker ${workerId} build verification failed: ${msg.buildCheck?.reason || 'unknown'}`);
                return;
              }
              readyCount++;
              readyChildren.push(childObj);
              startDispatchIfAllReady();
              return;
            }
            if (msg && typeof msg.done === 'number') {
              results[msg.done] = msg;
              childObj.currentIdx = null;
              dispatchTo(childObj);
            }
          });

          child.on('exit', (code, signal) => {
            if (!childObj.ready && !aborted) {
              workersCrashed++;
              abortAll(`worker ${workerId} exited before ready (code=${code}, signal=${signal || 'none'})`);
            } else if (childObj.currentIdx !== null && !results[childObj.currentIdx]) {
              workersCrashed++;
              const idx = childObj.currentIdx;
              const reason = `worker ${workerId} exited abnormally during "${SECTIONS[idx].name}" (code=${code}, signal=${signal || 'none'})`;
              runInvalidReasons.push(reason);
              results[idx] = {
                done: idx,
                workerId,
                sectionId: SECTIONS[idx].id,
                section: SECTIONS[idx].name,
                status: 'worker_exited',
                servedSha256: null,
                loadedBuild: null,
                loadedBuildTs: null,
                lines: [`FAIL section "${SECTIONS[idx].name}" worker exited (${code ?? signal})`],
                checks: [{
                  section: SECTIONS[idx].name,
                  sectionId: SECTIONS[idx].id,
                  what: 'the section worker exited',
                  more: reason,
                  status: 'FAIL',
                  nth: 1,
                  key: keyOf(SECTIONS[idx].name, 'the section worker exited'),
                }],
                count: 1,
                failed: 1,
                unjudged: 0,
                errors: [reason],
                errorRecords: aggregateErrors([{ kind: 'worker.exit', message: reason, section: SECTIONS[idx].name, phase: 'run' }]),
                globalErrorRecords: [],
                ms: 0,
              };
              childObj.currentIdx = null;
            } else if (childObj.quitting && code === 0 && !signal) {
              workersCompleted++;
            } else if (!aborted && (code !== 0 || signal)) {
              workersCrashed++;
              runInvalidReasons.push(`worker ${workerId} exited abnormally (code=${code}, signal=${signal || 'none'})`);
            }
            alive--;
            doneCheck();
          });
        }
      });
    }

    if (!abortedBeforeChecks && soloQueue.length > 0) {
      setBrowser(await launchBrowser());
      try {
        const soloBuildCheck = await verifyServedBuild(browser, base, expectedManifest, 'solo-main');
        workerDigests.push(soloBuildCheck);
        if (!soloBuildCheck.ok) {
          runInvalidReasons.push(`solo-main build verification failed: ${soloBuildCheck.reason}`);
          abortedBeforeChecks = true;
        } else {
          for (const idx of soloQueue) {
            const st0 = Date.now();
            const secName = SECTIONS[idx].name;
            const secId = SECTIONS[idx].id;
            resetSectionState(secName, true);
            let threwErr = null;
            try {
              await SECTIONS[idx].fn();
            } catch (err) {
              threwErr = err;
              const rec = recordError({ kind: 'section.throw', message: err?.message || String(err), stack: err?.stack || '', section: secName, phase: 'run' });
              ok(false, `section "${secName}" threw`, err?.message || String(err), {
                section: secName,
                recordWhat: 'the section threw',
                fingerprint: rec.fingerprint,
                errorFingerprint: rec,
              });
            } finally {
              setCurrentPhase('teardown');
              for (const c of browser.contexts()) await c.close().catch(() => {});
              setCurrentSection(null);
              setCurrentPhase('global');
            }
            results[idx] = {
              done: idx,
              workerId: 'solo-main',
              sectionId: secId,
              section: secName,
              status: threwErr ? 'threw' : failed > 0 ? 'fail' : 'ok',
              servedSha256: soloBuildCheck.servedSha256,
              loadedBuild: soloBuildCheck.loadedBuild,
              loadedBuildTs: soloBuildCheck.loadedBuildTs,
              lines: lineBuf,
              checks: checkRecords,
              count,
              failed,
              unjudged,
              errors: [...errors],
              errorRecords: aggregateErrors(errorRecords),
              globalErrorRecords: aggregateErrors(globalErrorRecords.splice(0)),
              ms: Date.now() - st0,
            };
          }
        }
      } finally {
        await browser.close().catch(() => {});
        setBrowser(null);
      }
    }
  } finally {
    if (server) server.close();
    cleanupTemp();
  }

  if (abortedBeforeChecks) {
    const runObj = {
      schema: RUN_SCHEMA,
      runId,
      pass: passNum,
      endedAt: new Date().toISOString(),
      ms: Date.now() - t0,
      exitKind: 'invalid',
      invalidReasons: [...new Set(runInvalidReasons)],
      sourceRev: expectedManifest?.sourceRev ?? null,
      sourceShortRev: expectedManifest?.sourceShortRev ?? null,
      sourceDirty: expectedManifest?.sourceDirty ?? null,
      sourceDigest: expectedManifest?.sourceDigest ?? null,
      bundleStamp: expectedManifest?.bundleStamp ?? null,
      servedSha256: workerDigests.find((d) => d.servedSha256)?.servedSha256 ?? null,
      workers: { requested: jobs, spawned: workersSpawned, completed: workersCompleted, crashed: workersCrashed, digests: workerDigests },
      sections: { selected: selected.length, completed: 0, missing: selected.map((i) => SECTIONS[i].name), skipped: [] },
      totals: { total: 0, passed: 0, failed: 0, unjudged: 0 },
      footer: '',
      globalErrors: [],
      allErrorFingerprints: [],
    };
    console.log(`${RUN_MARKER}${JSON.stringify(runObj)}`);
    writeResultJsonIfAsked(planObj, [], runObj);
    for (const r of runObj.invalidReasons) console.error(`check.mjs INVALID: ${r}`);
    await leave(2);
  }

  let totalCount = 0, totalFailed = 0, totalUnjudged = 0;
  const allSectionErrRecs = [];
  const allGlobalErrRecs = [...globalErrorRecords];
  const sectionRecs = [];
  const missingSections = [];

  for (const idx of selected) {
    const secName = SECTIONS[idx].name;
    const secId = SECTIONS[idx].id;
    const r = results[idx];
    console.log(`# ${secName}`);   // (a section's name before its lines: tools/ratchet.mjs tells checks apart by it)
    if (!r) {
      missingSections.push(secName);
      runInvalidReasons.push(`missing result for section "${secName}"`);
      console.log(`FAIL section "${secName}" missing result`);
      totalCount++;
      totalFailed++;
      const missRec = {
        schema: SECTION_SCHEMA,
        runId,
        sectionId: secId,
        section: secName,
        workerId: null,
        servedSha256: null,
        loadedBuild: null,
        loadedBuildTs: null,
        status: 'missing',
        ms: 0,
        count: 1,
        passed: 0,
        failed: 1,
        unjudged: 0,
        checks: [{ section: secName, sectionId: secId, what: 'the section missing result', more: '', status: 'FAIL', nth: 1, key: keyOf(secName, 'the section missing result') }],
        errors: [],
      };
      sectionRecs.push(missRec);
      console.log(`${SECTION_MARKER}${JSON.stringify(missRec)}`);
      continue;
    }
    for (const line of r.lines) console.log(line);
    totalCount += r.count;
    totalFailed += r.failed;
    totalUnjudged += r.unjudged || 0;
    const secErrs = Array.isArray(r.errorRecords) ? r.errorRecords : aggregateErrors((r.errors || []).map((m) => ({ kind: 'logged', message: m, section: secName, phase: 'run' })));
    for (const e of secErrs) allSectionErrRecs.push(e);
    for (const ge of r.globalErrorRecords || []) allGlobalErrRecs.push(ge);
    const secRec = {
      schema: SECTION_SCHEMA,
      runId,
      sectionId: secId,
      section: secName,
      workerId: r.workerId || null,
      servedSha256: r.servedSha256 || null,
      loadedBuild: r.loadedBuild || null,
      loadedBuildTs: r.loadedBuildTs || null,
      status: r.status || (r.failed > 0 ? 'fail' : 'ok'),
      ms: r.ms || 0,
      count: r.count,
      passed: r.count - r.failed,
      failed: r.failed,
      unjudged: r.unjudged || 0,
      checks: r.checks || [],
      errors: secErrs,
    };
    sectionRecs.push(secRec);
    console.log(`${SECTION_MARKER}${JSON.stringify(secRec)}`);
  }

  const globalAgg = aggregateErrors(allGlobalErrRecs);
  const allAgg = aggregateErrors([...allSectionErrRecs, ...globalAgg]);
  totalCount++;
  const errOk = allAgg.length === 0;
  if (!errOk) totalFailed++;
  const errSamples = allAgg.slice(0, 3).map((e) => e.sample || e.message).join(' | ');
  const errMore = allAgg.length > 3 ? ` (+${allAgg.length - 3} more)` : '';
  console.log(`${errOk ? 'ok  ' : 'FAIL'} no error was logged${allAgg.length ? '  ' + errSamples + errMore : ''}`);
  const footer = `${totalCount - totalFailed} of ${totalCount} checks passed${totalUnjudged ? `; ${totalUnjudged} not judged on this machine (the lines that begin n/a)` : ''} (${((Date.now() - t0) / 1000).toFixed(1)}s, ${jobs} workers)`;
  console.log(footer);

  const isInvalid = runInvalidReasons.length > 0 || workersCrashed > 0 || missingSections.length > 0;
  const runObj = {
    schema: RUN_SCHEMA,
    runId,
    pass: passNum,
    endedAt: new Date().toISOString(),
    ms: Date.now() - t0,
    exitKind: isInvalid ? 'invalid' : totalFailed ? 'check_fail' : 'ok',
    invalidReasons: [...new Set(runInvalidReasons)],
    sourceRev: expectedManifest?.sourceRev ?? null,
    sourceShortRev: expectedManifest?.sourceShortRev ?? workerDigests[0]?.loadedBuild ?? null,
    sourceDirty: expectedManifest?.sourceDirty ?? null,
    sourceDigest: expectedManifest?.sourceDigest ?? null,
    bundleStamp: expectedManifest?.bundleStamp ?? { build: workerDigests[0]?.loadedBuild ?? null, buildTs: workerDigests[0]?.loadedBuildTs ?? null },
    servedSha256: workerDigests.find((d) => d.ok && d.servedSha256)?.servedSha256 ?? expectedManifest?.indexSha256 ?? null,
    workers: { requested: jobs, spawned: workersSpawned, completed: workersCompleted, crashed: workersCrashed, digests: workerDigests },
    sections: { selected: selected.length, completed: selected.length - missingSections.length, missing: missingSections, skipped: [] },
    totals: { total: totalCount, passed: totalCount - totalFailed, failed: totalFailed, unjudged: totalUnjudged },
    footer,
    globalErrors: globalAgg,
    allErrorFingerprints: allAgg,
  };
  console.log(`${RUN_MARKER}${JSON.stringify(runObj)}`);
  writeResultJsonIfAsked(planObj, sectionRecs, runObj);

  if (showTiming) {
    const timed = selected
      .map((idx) => ({ idx, name: SECTIONS[idx].name, weight: SECTIONS[idx].weight, ms: results[idx]?.ms ?? 0 }))
      .sort((a, b) => b.ms - a.ms)
      .slice(0, 15);
    console.log('\nTop 15 slowest sections:');
    for (const t of timed) console.log(`  ${(t.ms / 1000).toFixed(2).padStart(6)}s  (w=${String(t.weight).padStart(2)})  ${t.name}`);
  }
  await leave(isInvalid ? 2 : totalFailed ? 1 : 0);
}

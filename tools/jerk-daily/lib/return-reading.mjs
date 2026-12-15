// A citation can point to a report change that preceded the browser meter.
// Look for actual readings on the eligible visits, independently of the
// first visit and the first matching gesture. Never revise the old verdict.
import {
  classify, figureComparisons, figureReading, firedText, jetReadingVisible, matchingClips, playJumpCheck,
  recordedTurn, visibleReading, VISUAL_FAMILIES,
} from './notes.mjs';
import { hasJetMeasurements, jetRates, dyeDetails } from './jet-motion.mjs';
import { loadGroup } from './load-context.mjs';
import { describeSkipMeter } from './skip-meter.mjs';
import { describeAliasCrops } from './surface-alias.mjs';
import { param, surfaceOf, surfaceGroup } from './surface-view.mjs';
import { describeCutBands } from './cut-bands.mjs';

function probeFor(n, original, gesture) {
  const has = s => n.symptoms?.includes(s);
  if (has('simulation-speed')) return {
    // The complaint can contrast fast scrolling with slow dye. A wheel
    // action is neither required nor sufficient for this comparison.
    label: 'fixed-camera Jets motion', independent: true,
    read(e) {
      const m = e.jetMotion;
      if (!jetReadingVisible(e) || !hasJetMeasurements(m) || !(m.fixedFrames > 0) ||
          e.jetsZoomChanged || original?.jetsZoomChanged || !(original?.zoom > 0) || e.zoom !== original.zoom ||
          e.jetsLook !== original.jetsLook || param(e.url, 'visc') !== param(original.url, 'visc') ||
          (original.jetMotion && m.solver !== original.jetMotion.solver)) return;
      const { dye, parent, zoom } = jetRates(m);
      return { detail: `${m.solver} · ${parent} simulated s/s` + (zoom == null ? '' : ` · zoom solver ${zoom} simulated s/s`) +
        ` · dye ${dye} CSS px/s over ${m.observedMs} ms` + dyeDetails(m) + '. Compare settings and a reference speed' };
    },
  };
  if (has('cut-band')) {
    const handle = /\bhandles?\b/i.test(n.text || '');
    const cut = param(original?.url, 's');
    return {
      label: handle ? 'highlighted handle ends' : 'highlighted inner joins',
      // This reading is taken after the mesh settles. It can arrive in
      // the next window with no new draws or input of its own.
      independent: true, settled: true,
      read(e) {
        const b = e.cutBands;
        if (!b?.checked || surfaceGroup(e) !== 'cut' || (handle && !b.handleEnds) ||
            (cut != null && param(e.url, 's') !== cut)) return;
        return { detail: describeCutBands(b) + '. One settled mesh sample',
          signal: (handle ? b.jaggedEnds : b.jagged) > 0 };
      },
    };
  }
  if (has('surface-alias')) return {
    label: 'upper outline during a turn',
    read: e => recordedTurn(e) && surfaceOf(e) === 'figure' && e.surfaceAliasChecks > 0 &&
      { detail: describeAliasCrops(e), signal: e.surfaceAliasRisks > 0 },
  };
  if (has('clipped')) {
    const hint = classify(n.text || '').clip;
    if (!hint?.pane) return;
    const pane = hint.pane;
    return {
      label: pane + ' viewport',
      read(e) {
        if (e.viewportClips?.some(c => c.pane === pane &&
            matchingClips({ ...e, viewportClips: [c] }, hint))) return { detail: 'clipping reported for this pane', signal: true };
        const fits = e[pane + 'ViewportFits'];
        if (fits > 0) return { detail: `successful CSS fit checks at sampled instants · ${fits}` };
      },
    };
  }
  if (has('figure-loss')) return {
    label: 'figure comparisons',
    read(e) {
      if (!figureReading(e)) return;
      const alert = firedText([e], VISUAL_FAMILIES.figure);
      if (alert) return { detail: alert + ' · ' + figureComparisons(e), signal: true };
      if (e.copyChecks > e.unalignedChecks || e.figureChecks > 0) return { detail: figureComparisons(e) };
    },
  };
  if (has('skips') && (n.meterMissedClaim || has('missed-by-meter'))) return {
    label: 'visible skip counter',
    read(e) {
      const m = e.skipMeter;
      if (m?.mode === 'on' && (m.canvas != null || m.pendingMs != null))
        return { detail: describeSkipMeter(m) + '. Canvas submission does not establish display time',
          signal: m.pendingMs != null && m.pendingMs > 0 };
    },
  };
  if (gesture?.action === 'play' && (n.category === 'jerk' || has('jumps'))) return {
    label: 'Play timing',
    read(e) {
      if (e.playHold) return { detail: `longest measured camera hold ${e.playHold.durationMs} ms`, signal: true };
      const camera = playJumpCheck(e, n.symptoms || []);
      if (camera.caught !== 'no') return { detail: camera.text, signal: true };
      const b = e.playBoundary;
      if (b) return { detail: `${b.before} skips before the first recorded Play start, ${e.skips - b.before} at or after it` };
    },
  };
  if (n.category !== 'jerk') return;
  const input = gesture?.input;
  if (input && has('slow')) return {
    label: input + ' drag timing', input,
    read(e) {
      const ms = e.dragSubmitMs?.[input];
      if (Number.isFinite(ms)) return { detail: `longest wait to submit the first changed picture ${ms} ms` };
    },
  };
  if (has('jerk')) return {
    label: 'browser frame timing',
    read(e) {
      const p = e.presentation;
      if (p?.pairs > 0) return {
        detail: `${p.held} held, ${p.lost} co-presented over ${p.pairs} timed pairs` +
          (p.spacing ? ` · ${p.spacing.within1s}/${p.spacing.intervals} intervals within 1 s` : ' · event spacing unknown'),
        signal: p.held > 0 || p.lost > 0,
      };
    },
  };
}

export function returnMeasurement(n, original, returns, gesture) {
  const probe = probeFor(n, original, gesture);
  if (!probe) return null;
  // A quieter visit is useful context. It cannot replace an observed
  // warning, even if the warning came with high or unknown CPU pressure.
  let signal, sample, responseOnly;
  for (const e of returns) {
    if (e.id == null || !visibleReading(e) || (!(e.frames > 0) && !(probe.settled && e.frames === 0)) || e.surfaceMixed) continue;
    // A submission may outlive its input. Keep its own episode and CPU
    // pressure without attributing it to a gesture in another window.
    const ms = probe.input ? e.dragResponseOnlyMs?.[probe.input] : null;
    if (Number.isFinite(ms) && ms >= 0 && ms <= 600000 && (!responseOnly || ms > responseOnly.ms)) {
      responseOnly = { episodeId: e.id, build: e.build, load: loadGroup(e.loadContext), input: probe.input, ms };
    }
    if (gesture && !probe.independent && !gesture.matches(e)) continue;
    const reading = probe.read(e);
    if (!reading) continue;
    const load = loadGroup(e.loadContext);
    const row = { episodeId: e.id, build: e.build, detail: reading.detail, load };
    if (reading.signal) {
      if (!signal || load === 'lower') signal = row;
      if (load === 'lower') break;
    } else if (!sample || (sample.load !== 'lower' && load === 'lower')) sample = row;
  }
  const comparison = signal && signal.load !== 'lower' && sample?.load === 'lower' ? sample : null;
  return { label: probe.label, episodeId: null, ...(signal ?? sample), ...(comparison && { comparison }),
    ...(responseOnly && { responseOnly }) };
}

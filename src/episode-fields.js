// Per-episode GPU measurements. This module never reads the page or the clock.
import { gpuTimerMs, round2, round2OrNull } from './skip-log-format.js';

const GPU_SAMPLE_CAP = 64;

// GPU workload fields from src/skip-log.js at 59d80f4f, lines 189–190,
// 848–858, 909–910, 926–933 and 964–965. The order of reads matters
// for live painter getters. Keep the field's reset and update rules together.
function peak(card, key, previous) {
  const n = Number(card[key]);
  return Number.isFinite(n) && n > previous ? n : previous;
}

function positiveSize(card, key, previous) {
  return Number.isFinite(Number(card[key])) && Number(card[key]) > 0
    ? Math.round(Number(card[key])) : previous;
}

// A child or a pass can turn off mid-episode. Its zero is a real reading.
function nonnegative(card, key, previous) {
  return Number.isFinite(Number(card[key])) && Number(card[key]) >= 0
    ? Math.round(Number(card[key])) : previous;
}

export const FIELDS = Object.freeze({
  fboPasses: peak,
  drawCalls: peak,
  simRes: positiveSize,
  dyeRes: positiveSize,
  childActive: (card, key, previous) => Boolean(card[key]) || previous,
  childRes: nonnegative,
  cuspCount: nonnegative,
  bloomLevels: nonnegative,
  shutTaps: (card, key, previous) => Math.max(previous, nonnegative(card, key, previous)),
  renderW: positiveSize,
  renderH: positiveSize,
});
const keys = Object.keys(FIELDS);

function resetCard(values = {}) {
  for (const key of keys) values[key] = key === 'childActive' ? false : 0;
  return values;
}

function sampleCard(values, card) {
  for (const key of keys) values[key] = FIELDS[key](card, key, values[key]);
}

// Timer samples can arrive after an episode ends. Cursors and cumulative
// device counters persist per source, while the episode's readings reset.
// Reuse the two buffers across resets. Only the populated prefix is read.
export function createGpuEpisode() {
  const prevTotalsBySource = new Map();
  const gpuCursorBySource = new Map();
  const gpuSamples = new Float64Array(GPU_SAMPLE_CAP), gpuScratch = new Float64Array(GPU_SAMPLE_CAP);
  let gpuCount = 0, gpuHead = 0, gpuTotalSamples = 0, gpuMax = null, gpuP95Hint = null;
  let gpuQueueMsMax = null, gpuQueueSamples = 0, gpuInFlightMax = 0, gpuSource = '', gpuSourceKey = '';
  let gpuLateResults = 0, gpuMissingResults = 0, gpuDisjointCount = 0, gpuTimedOutResults = 0;
  let lifetimeGpuMsMax = null, lifetimeGpuQueueMsMax = null;
  const card = resetCard();
  let hasGpuSample = false, timerSupported = false;
  let startTotalCompiles = null, startTotalFboAllocs = null, lastTotalCompiles = null, lastTotalFboAllocs = null;
  let compileHits = 0, fboAllocHits = 0, compilesAcc = 0, fboAllocsAcc = 0;

  function commitCurrentSourceTotals() {
    if (!gpuSourceKey) return;
    const prev = prevTotalsBySource.get(gpuSourceKey) || {};
    let nextComp = prev.compiles, nextAlloc = prev.fboAllocs;
    if (lastTotalCompiles !== null) {
      if (startTotalCompiles !== null) compilesAcc += Math.max(0, lastTotalCompiles - startTotalCompiles);
      nextComp = lastTotalCompiles;
    }
    if (lastTotalFboAllocs !== null) {
      if (startTotalFboAllocs !== null) fboAllocsAcc += Math.max(0, lastTotalFboAllocs - startTotalFboAllocs);
      nextAlloc = lastTotalFboAllocs;
    }
    if (nextComp !== undefined || nextAlloc !== undefined) {
      prevTotalsBySource.set(gpuSourceKey, {
        ...(nextComp !== undefined ? { compiles: nextComp } : {}),
        ...(nextAlloc !== undefined ? { fboAllocs: nextAlloc } : {}),
      });
    }
  }

  function getOrCreateGpuCursor(srcKey) {
    let cur = gpuCursorBySource.get(srcKey);
    if (!cur) {
      cur = {
        generation: null, fenceGen: null, lastSampleSeq: 0, startFrameSeq: 0, lastFrameSeq: 0,
        lastFencePollSeq: -1, lastFenceSeq: 0, lastMissing: 0, lastDisjoint: 0, lastTimedOut: 0,
        lastLifetimeGpuMsMax: 0, lastLifetimeQueueMsMax: 0,
      };
      gpuCursorBySource.set(srcKey, cur);
    }
    return cur;
  }

  function recordGpuTimerSample(ms) {
    if (!Number.isFinite(ms) || ms < 0) return;
    gpuSamples[gpuHead] = ms;
    gpuHead = (gpuHead + 1) % GPU_SAMPLE_CAP;
    if (gpuCount < GPU_SAMPLE_CAP) gpuCount++;
    gpuTotalSamples++;
    if (gpuMax === null || ms > gpuMax) gpuMax = ms;
  }

  function sample(gm, viewSwitchedSinceInit = false) {
    if (!gm || typeof gm !== 'object') return null;
    const srcKey = gm.source ? String(gm.source).slice(0, 24) : '_default';
    if (hasGpuSample && gpuSourceKey && srcKey !== gpuSourceKey) {
      commitCurrentSourceTotals();
      startTotalCompiles = lastTotalCompiles = startTotalFboAllocs = lastTotalFboAllocs = null;
    }
    gpuSourceKey = srcKey;
    hasGpuSample = true;
    const cur = getOrCreateGpuCursor(srcKey);
    const isMonitored = gm.gpuGeneration !== undefined || gm.gpuSampleSeq !== undefined
      || gm.gpuFenceSeq !== undefined || gm.gpuFencePollSeq !== undefined
      || typeof gm._readSamplesSince === 'function';

    if (gm.source) gpuSource = String(gm.source).slice(0, 24);
    if (gm.timerSupported !== undefined) timerSupported = Boolean(timerSupported || gm.timerSupported);
    else if ((Number(gm.gpuMs) || 0) > 0 || (Number(gm.gpuMsMax) || 0) > 0 || (Number(gm.gpuSampleSeq) || 0) > 0) timerSupported = true;

    if (isMonitored) {
      const gGen = Number.isFinite(gm.gpuGeneration) ? gm.gpuGeneration : 0;
      const fGen = Number.isFinite(gm.gpuFenceGen) ? gm.gpuFenceGen : (Number.isFinite(gm.gpuFenceGeneration) ? gm.gpuFenceGeneration : gGen);
      if (cur.generation !== null && cur.generation !== gGen) {
        cur.lastSampleSeq = 0; cur.startFrameSeq = 0; cur.lastFrameSeq = 0;
        cur.lastMissing = 0; cur.lastDisjoint = 0; cur.lastTimedOut = 0;
      }
      cur.generation = gGen;
      if (cur.fenceGen !== null && cur.fenceGen !== fGen) {
        cur.lastFencePollSeq = -1; cur.lastFenceSeq = 0;
      }
      cur.fenceGen = fGen;
      const prevFrameSeq = cur.lastFrameSeq;
      if (Number.isFinite(gm.gpuFrameSeq) && gm.gpuFrameSeq > cur.lastFrameSeq) cur.lastFrameSeq = gm.gpuFrameSeq;

      const lifeGMax = Number(gm.gpuMsMax);
      if (Number.isFinite(lifeGMax) && lifeGMax > 0) lifetimeGpuMsMax = lifetimeGpuMsMax === null ? lifeGMax : Math.max(lifetimeGpuMsMax, lifeGMax);
      const lifeQMax = Number(gm.lifetimeGpuQueueMsMax ?? gm.gpuQueueMsMax);
      if (Number.isFinite(lifeQMax) && lifeQMax > 0) lifetimeGpuQueueMsMax = lifetimeGpuQueueMsMax === null ? lifeQMax : Math.max(lifetimeGpuQueueMsMax, lifeQMax);

      if (typeof gm._readSamplesSince === 'function') {
        const fresh = gm._readSamplesSince(cur.lastSampleSeq, cur.generation);
        if (Array.isArray(fresh)) {
          for (const s of fresh) {
            if (!s) continue;
            if (Number.isFinite(s.seq) && s.seq > cur.lastSampleSeq) cur.lastSampleSeq = s.seq;
            const fromPriorWindow = Number.isFinite(s.sourceFrame) && s.sourceFrame > 0 && cur.startFrameSeq > 0 && s.sourceFrame <= cur.startFrameSeq;
            const fromOtherSource = Boolean(s.source && gm.source && String(s.source) !== String(gm.source));
            if (fromPriorWindow || fromOtherSource) gpuLateResults += 1;
            else recordGpuTimerSample(Number(s.ms));
          }
        }
      } else if (Number.isFinite(gm.gpuSampleSeq) && gm.gpuSampleSeq > cur.lastSampleSeq) {
        cur.lastSampleSeq = gm.gpuSampleSeq;
        const srcFrame = Number(gm.gpuSampleFrame ?? gm.gpuLastResultFrame);
        const fromPriorWindow = Number.isFinite(srcFrame) && srcFrame > 0 && cur.startFrameSeq > 0 && srcFrame <= cur.startFrameSeq;
        if (fromPriorWindow || (gm.gpuSampleSource && gm.source && gm.gpuSampleSource !== gm.source)) gpuLateResults += 1;
        else recordGpuTimerSample(gpuTimerMs(gm));
      }

      const rawMiss = Number(gm.gpuMissingResults);
      if (Number.isFinite(rawMiss)) {
        if (rawMiss < cur.lastMissing) cur.lastMissing = 0;
        if (rawMiss > cur.lastMissing) { gpuMissingResults += (rawMiss - cur.lastMissing); cur.lastMissing = rawMiss; }
      }
      const rawDisj = Number(gm.gpuDisjointCount);
      if (Number.isFinite(rawDisj)) {
        if (rawDisj < cur.lastDisjoint) cur.lastDisjoint = 0;
        if (rawDisj > cur.lastDisjoint) { gpuDisjointCount += (rawDisj - cur.lastDisjoint); cur.lastDisjoint = rawDisj; }
      }
      const rawTout = Number(gm.gpuTimedOutResults);
      if (Number.isFinite(rawTout)) {
        if (rawTout < cur.lastTimedOut) cur.lastTimedOut = 0;
        if (rawTout > cur.lastTimedOut) { gpuTimedOutResults += (rawTout - cur.lastTimedOut); cur.lastTimedOut = rawTout; }
      }

      const hasSeqCounters = Number.isFinite(gm.gpuFencePollSeq) || Number.isFinite(gm.gpuFenceSeq) || Number.isFinite(gm.gpuFrameSeq);
      const pollAdvanced = Number.isFinite(gm.gpuFencePollSeq) && gm.gpuFencePollSeq > cur.lastFencePollSeq;
      const fenceAdvanced = Number.isFinite(gm.gpuFenceSeq) && gm.gpuFenceSeq > cur.lastFenceSeq;
      const frameAdvanced = Number.isFinite(gm.gpuFrameSeq) && gm.gpuFrameSeq > prevFrameSeq;
      if (pollAdvanced || fenceAdvanced || frameAdvanced || (!hasSeqCounters && gpuQueueSamples === 0)) {
        if (Number.isFinite(gm.gpuFencePollSeq)) cur.lastFencePollSeq = gm.gpuFencePollSeq;
        if (Number.isFinite(gm.gpuFenceSeq)) cur.lastFenceSeq = gm.gpuFenceSeq;
        if (gm.gpuQueueMs !== undefined && gm.gpuQueueMs !== null) {
          const qMs = Number(gm.gpuQueueMs);
          if (Number.isFinite(qMs) && qMs >= 0) {
            gpuQueueSamples += 1;
            if (gpuQueueMsMax === null || qMs > gpuQueueMsMax) gpuQueueMsMax = qMs;
          }
        }
        const inFl = Number(gm.gpuInFlight);
        if (Number.isFinite(inFl) && inFl > gpuInFlightMax) gpuInFlightMax = inFl;
      }
    } else {
      recordGpuTimerSample(gpuTimerMs(gm));
      const gMax = Number(gm.gpuMsMax);
      if (Number.isFinite(gMax) && gMax > 0) {
        lifetimeGpuMsMax = lifetimeGpuMsMax === null ? gMax : Math.max(lifetimeGpuMsMax, gMax);
        if (gMax > cur.lastLifetimeGpuMsMax) {
          cur.lastLifetimeGpuMsMax = gMax;
          if (gpuMax === null || gMax > gpuMax) gpuMax = gMax;
        }
      }
      const gP95 = Number(gm.gpuMsP95);
      if (Number.isFinite(gP95) && gP95 > 0 && (gpuP95Hint === null || gP95 > gpuP95Hint)) gpuP95Hint = gP95;
      const qMs = Number(gm.gpuQueueMs);
      if (gm.gpuQueueMs !== undefined && gm.gpuQueueMs !== null && Number.isFinite(qMs) && qMs >= 0) {
        gpuQueueSamples += 1;
        if (gpuQueueMsMax === null || qMs > gpuQueueMsMax) gpuQueueMsMax = qMs;
      }
      const qMax = Number(gm.gpuQueueMsMax);
      if (Number.isFinite(qMax) && qMax > 0) {
        lifetimeGpuQueueMsMax = lifetimeGpuQueueMsMax === null ? qMax : Math.max(lifetimeGpuQueueMsMax, qMax);
        if (qMax > cur.lastLifetimeQueueMsMax) {
          cur.lastLifetimeQueueMsMax = qMax;
          gpuQueueSamples += 1;
          if (gpuQueueMsMax === null || qMax > gpuQueueMsMax) gpuQueueMsMax = qMax;
        }
      }
      const inFl = Number(gm.gpuInFlight);
      if (Number.isFinite(inFl) && inFl > gpuInFlightMax) gpuInFlightMax = inFl;
    }

    sampleCard(card, gm);

    const prevTotals = prevTotalsBySource.get(srcKey);
    const compHit = gm.compiledThisFrame ? (typeof gm.compiledThisFrame === 'number' ? gm.compiledThisFrame : 1) : 0;
    if (compHit > 0) compileHits += compHit;
    const rawTotalCompiles = gm.totalCompiles !== undefined ? gm.totalCompiles : gm.compiles;
    if (Number.isFinite(Number(rawTotalCompiles))) {
      const tc = Math.max(0, Math.round(Number(rawTotalCompiles)));
      if (startTotalCompiles === null) {
        if (prevTotals && Number.isFinite(prevTotals.compiles)) {
          startTotalCompiles = tc >= prevTotals.compiles ? prevTotals.compiles : Math.max(0, tc - compHit);
        } else {
          startTotalCompiles = viewSwitchedSinceInit ? 0 : Math.max(0, tc - compHit);
        }
      } else if (tc < startTotalCompiles) {
        startTotalCompiles = Math.max(0, tc - compHit);
      }
      lastTotalCompiles = tc;
    }
    const allocHit = gm.fboAllocThisFrame ? (typeof gm.fboAllocThisFrame === 'number' ? gm.fboAllocThisFrame : 1) : 0;
    if (allocHit > 0) fboAllocHits += allocHit;
    const rawTotalFboAllocs = gm.totalFboAllocs !== undefined ? gm.totalFboAllocs : gm.fboAllocs;
    if (Number.isFinite(Number(rawTotalFboAllocs))) {
      const ta = Math.max(0, Math.round(Number(rawTotalFboAllocs)));
      if (startTotalFboAllocs === null) {
        if (prevTotals && Number.isFinite(prevTotals.fboAllocs)) {
          startTotalFboAllocs = ta >= prevTotals.fboAllocs ? prevTotals.fboAllocs : Math.max(0, ta - allocHit);
        } else {
          startTotalFboAllocs = viewSwitchedSinceInit ? 0 : Math.max(0, ta - allocHit);
        }
      } else if (ta < startTotalFboAllocs) {
        startTotalFboAllocs = Math.max(0, ta - allocHit);
      }
      lastTotalFboAllocs = ta;
    }
    return gm;
  }

  function summary({ zeroFrames = false } = {}) {
    if (!hasGpuSample) return null;
    let p50 = null, p95 = null;
    if (gpuCount > 0) {
      for (let i = 0; i < gpuCount; i++) gpuScratch[i] = gpuSamples[i];
      const sub = gpuScratch.subarray(0, gpuCount);
      sub.sort();
      p50 = (gpuCount & 1) ? sub[(gpuCount - 1) >> 1] : 0.5 * (sub[(gpuCount >> 1) - 1] + sub[gpuCount >> 1]);
      const sampledP95 = sub[Math.max(0, Math.min(gpuCount - 1, Math.ceil(gpuCount * 0.95) - 1))];
      p95 = gpuCount >= 4 ? sampledP95 : (gpuP95Hint !== null ? gpuP95Hint : sampledP95);
    } else if (gpuP95Hint !== null) {
      p95 = gpuP95Hint;
    }
    const fboPasses = Math.round(card.fboPasses);
    const drawCalls = Math.round(card.drawCalls);
    const compiles = compilesAcc + ((lastTotalCompiles !== null && startTotalCompiles !== null) ? Math.max(0, lastTotalCompiles - startTotalCompiles) : compileHits);
    const fboAllocs = fboAllocsAcc + ((lastTotalFboAllocs !== null && startTotalFboAllocs !== null) ? Math.max(0, lastTotalFboAllocs - startTotalFboAllocs) : fboAllocHits);
    const hasQueueWindow = !zeroFrames && (gpuQueueSamples > 0 || gpuInFlightMax > 0);
    return {
      ...(gpuSource ? { source: gpuSource } : {}),
      timerSupported: timerSupported,
      gpuTimerSamples: gpuTotalSamples,
      gpuMsP50: round2OrNull(p50), gpuMsP95: round2OrNull(p95), gpuMsMax: round2OrNull(gpuMax),
      ...(hasQueueWindow ? { gpuQueueMsMax: gpuQueueMsMax !== null ? round2(gpuQueueMsMax) : 0, gpuInFlightMax: Math.round(gpuInFlightMax) } : {}),
      ...(lifetimeGpuMsMax !== null ? { lifetimeGpuMsMax: round2(lifetimeGpuMsMax) } : {}),
      ...(lifetimeGpuQueueMsMax !== null ? { lifetimeGpuQueueMsMax: round2(lifetimeGpuQueueMsMax) } : {}),
      ...(gpuLateResults > 0 ? { gpuLateResults: gpuLateResults } : {}),
      ...(gpuMissingResults > 0 ? { gpuMissingResults: gpuMissingResults } : {}),
      ...(gpuDisjointCount > 0 ? { gpuDisjointCount: gpuDisjointCount } : {}),
      ...(gpuTimedOutResults > 0 ? { gpuTimedOutResults: gpuTimedOutResults } : {}),
      fboPasses, drawCalls,
      fboPassesMax: fboPasses, drawCallsMax: drawCalls,
      simRes: card.simRes, dyeRes: card.dyeRes, childActive: card.childActive, childRes: card.childRes,
      cuspCount: card.cuspCount, bloomLevels: card.bloomLevels, shutTaps: card.shutTaps,
      compiles, fboAllocs,
      compilesInEpisode: compiles,
      fboAllocsInEpisode: fboAllocs,
      renderW: card.renderW, renderH: card.renderH,
    };
  }

  function advanceGpuEpisodeBoundary() {
    for (const cur of gpuCursorBySource.values()) {
      cur.startFrameSeq = cur.lastFrameSeq;
    }
  }

  function range() {
    if (!gpuSourceKey) return null;
    const cur = gpuCursorBySource.get(gpuSourceKey);
    if (!cur) return null;
    return {
      source: gpuSourceKey,
      generation: cur.generation,
      fromFrameSeq: cur.startFrameSeq,
      toFrameSeq: cur.lastFrameSeq,
      lastSampleSeq: cur.lastSampleSeq,
    };
  }

  function reset() {
    commitCurrentSourceTotals();
    advanceGpuEpisodeBoundary();
    gpuCount = gpuHead = gpuTotalSamples = gpuQueueSamples = gpuInFlightMax = 0;
    gpuMax = gpuP95Hint = gpuQueueMsMax = null;
    gpuLateResults = gpuMissingResults = gpuDisjointCount = gpuTimedOutResults = 0;
    lifetimeGpuMsMax = lifetimeGpuQueueMsMax = null;
    gpuSource = ''; gpuSourceKey = '';
    resetCard(card);
    hasGpuSample = timerSupported = false;
    startTotalCompiles = lastTotalCompiles = startTotalFboAllocs = lastTotalFboAllocs = null;
    compileHits = fboAllocHits = compilesAcc = fboAllocsAcc = 0;
  }

  return { sample, summary, range, reset };
}

// GPU episode state, observations and formatting in the logger before E1.
// Each marked block is checked against git by test/episode-fields.test.js.
import { gpuTimerMs, round2, round2OrNull } from '../../src/skip-log-format.js';

export const BASE = '59d80f4f';
export const CUTS = { oldGpuEpisode: { from: 'src/skip-log.js:29,184-196,685-969' } };

export function oldGpuEpisode() {
  const snapshotGpuMetrics = () => null;
  //<<< src/skip-log.js:29
const GPU_SAMPLE_CAP = 64;
  //>>>
  //<<< src/skip-log.js:184-196
  const epGpuSamples = new Float64Array(GPU_SAMPLE_CAP), epGpuScratch = new Float64Array(GPU_SAMPLE_CAP);
  let epGpuCount = 0, epGpuHead = 0, epGpuTotalSamples = 0, epGpuMax = null, epGpuP95Hint = null;
  let epGpuQueueMsMax = null, epGpuQueueSamples = 0, epGpuInFlightMax = 0, epGpuSource = '', epGpuSourceKey = '';
  let epGpuLateResults = 0, epGpuMissingResults = 0, epGpuDisjointCount = 0, epGpuTimedOutResults = 0;
  let epLifetimeGpuMsMax = null, epLifetimeGpuQueueMsMax = null;
  let epFboPassesMax = 0, epDrawCallsMax = 0, epSimRes = 0, epDyeRes = 0, epChildActive = false, epChildRes = 0;
  let epCuspCount = 0, epBloomLevels = 0, epShutTaps = 0, epRenderW = 0, epRenderH = 0, epHasGpuSample = false, epTimerSupported = false;
  let epStartTotalCompiles = null, epStartTotalFboAllocs = null, epLastTotalCompiles = null, epLastTotalFboAllocs = null;
  let epCompileHits = 0, epFboAllocHits = 0, epCompilesAcc = 0, epFboAllocsAcc = 0;
  let lastCapturedEventFirst = -1, lastCapturedEventId = 0, lastCapturedEventIdx = 0, viewSwitchedSinceInit = false;
  const prevTotalsBySource = new Map();
  const gpuCursorBySource = new Map();
  const skipContextMap = new Map();
  //>>>
  //<<< src/skip-log.js:685-969
  function commitCurrentSourceTotals() {
    if (!epGpuSourceKey) return;
    const prev = prevTotalsBySource.get(epGpuSourceKey) || {};
    let nextComp = prev.compiles, nextAlloc = prev.fboAllocs;
    if (epLastTotalCompiles !== null) {
      if (epStartTotalCompiles !== null) epCompilesAcc += Math.max(0, epLastTotalCompiles - epStartTotalCompiles);
      nextComp = epLastTotalCompiles;
    }
    if (epLastTotalFboAllocs !== null) {
      if (epStartTotalFboAllocs !== null) epFboAllocsAcc += Math.max(0, epLastTotalFboAllocs - epStartTotalFboAllocs);
      nextAlloc = epLastTotalFboAllocs;
    }
    if (nextComp !== undefined || nextAlloc !== undefined) {
      prevTotalsBySource.set(epGpuSourceKey, {
        ...(nextComp !== undefined ? { compiles: nextComp } : {}),
        ...(nextAlloc !== undefined ? { fboAllocs: nextAlloc } : {}),
      });
    }
  }

  function getOrCreateGpuCursor(srcKey) {
    let cur = gpuCursorBySource.get(srcKey);
    if (!cur) {
      cur = {
        generation: null, fenceGen: null, lastSampleSeq: 0, epStartFrameSeq: 0, lastFrameSeq: 0,
        lastFencePollSeq: -1, lastFenceSeq: 0, lastMissing: 0, lastDisjoint: 0, lastTimedOut: 0,
        lastLifetimeGpuMsMax: 0, lastLifetimeQueueMsMax: 0,
      };
      gpuCursorBySource.set(srcKey, cur);
    }
    return cur;
  }

  function recordGpuTimerSample(ms) {
    if (!Number.isFinite(ms) || ms < 0) return;
    epGpuSamples[epGpuHead] = ms;
    epGpuHead = (epGpuHead + 1) % GPU_SAMPLE_CAP;
    if (epGpuCount < GPU_SAMPLE_CAP) epGpuCount++;
    epGpuTotalSamples++;
    if (epGpuMax === null || ms > epGpuMax) epGpuMax = ms;
  }

  function sampleGpuMetrics(gm = snapshotGpuMetrics()) {
    if (!gm || typeof gm !== 'object') return null;
    const srcKey = gm.source ? String(gm.source).slice(0, 24) : '_default';
    if (epHasGpuSample && epGpuSourceKey && srcKey !== epGpuSourceKey) {
      commitCurrentSourceTotals();
      epStartTotalCompiles = epLastTotalCompiles = epStartTotalFboAllocs = epLastTotalFboAllocs = null;
    }
    epGpuSourceKey = srcKey;
    epHasGpuSample = true;
    const cur = getOrCreateGpuCursor(srcKey);
    const isMonitored = gm.gpuGeneration !== undefined || gm.gpuSampleSeq !== undefined
      || gm.gpuFenceSeq !== undefined || gm.gpuFencePollSeq !== undefined
      || typeof gm._readSamplesSince === 'function';

    if (gm.source) epGpuSource = String(gm.source).slice(0, 24);
    if (gm.timerSupported !== undefined) epTimerSupported = Boolean(epTimerSupported || gm.timerSupported);
    else if ((Number(gm.gpuMs) || 0) > 0 || (Number(gm.gpuMsMax) || 0) > 0 || (Number(gm.gpuSampleSeq) || 0) > 0) epTimerSupported = true;

    if (isMonitored) {
      const gGen = Number.isFinite(gm.gpuGeneration) ? gm.gpuGeneration : 0;
      const fGen = Number.isFinite(gm.gpuFenceGen) ? gm.gpuFenceGen : (Number.isFinite(gm.gpuFenceGeneration) ? gm.gpuFenceGeneration : gGen);
      if (cur.generation !== null && cur.generation !== gGen) {
        cur.lastSampleSeq = 0; cur.epStartFrameSeq = 0; cur.lastFrameSeq = 0;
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
      if (Number.isFinite(lifeGMax) && lifeGMax > 0) epLifetimeGpuMsMax = epLifetimeGpuMsMax === null ? lifeGMax : Math.max(epLifetimeGpuMsMax, lifeGMax);
      const lifeQMax = Number(gm.lifetimeGpuQueueMsMax ?? gm.gpuQueueMsMax);
      if (Number.isFinite(lifeQMax) && lifeQMax > 0) epLifetimeGpuQueueMsMax = epLifetimeGpuQueueMsMax === null ? lifeQMax : Math.max(epLifetimeGpuQueueMsMax, lifeQMax);

      if (typeof gm._readSamplesSince === 'function') {
        const fresh = gm._readSamplesSince(cur.lastSampleSeq, cur.generation);
        if (Array.isArray(fresh)) {
          for (const s of fresh) {
            if (!s) continue;
            if (Number.isFinite(s.seq) && s.seq > cur.lastSampleSeq) cur.lastSampleSeq = s.seq;
            const fromPriorWindow = Number.isFinite(s.sourceFrame) && s.sourceFrame > 0 && cur.epStartFrameSeq > 0 && s.sourceFrame <= cur.epStartFrameSeq;
            const fromOtherSource = Boolean(s.source && gm.source && String(s.source) !== String(gm.source));
            if (fromPriorWindow || fromOtherSource) epGpuLateResults += 1;
            else recordGpuTimerSample(Number(s.ms));
          }
        }
      } else if (Number.isFinite(gm.gpuSampleSeq) && gm.gpuSampleSeq > cur.lastSampleSeq) {
        cur.lastSampleSeq = gm.gpuSampleSeq;
        const srcFrame = Number(gm.gpuSampleFrame ?? gm.gpuLastResultFrame);
        const fromPriorWindow = Number.isFinite(srcFrame) && srcFrame > 0 && cur.epStartFrameSeq > 0 && srcFrame <= cur.epStartFrameSeq;
        if (fromPriorWindow || (gm.gpuSampleSource && gm.source && gm.gpuSampleSource !== gm.source)) epGpuLateResults += 1;
        else recordGpuTimerSample(gpuTimerMs(gm));
      }

      const rawMiss = Number(gm.gpuMissingResults);
      if (Number.isFinite(rawMiss)) {
        if (rawMiss < cur.lastMissing) cur.lastMissing = 0;
        if (rawMiss > cur.lastMissing) { epGpuMissingResults += (rawMiss - cur.lastMissing); cur.lastMissing = rawMiss; }
      }
      const rawDisj = Number(gm.gpuDisjointCount);
      if (Number.isFinite(rawDisj)) {
        if (rawDisj < cur.lastDisjoint) cur.lastDisjoint = 0;
        if (rawDisj > cur.lastDisjoint) { epGpuDisjointCount += (rawDisj - cur.lastDisjoint); cur.lastDisjoint = rawDisj; }
      }
      const rawTout = Number(gm.gpuTimedOutResults);
      if (Number.isFinite(rawTout)) {
        if (rawTout < cur.lastTimedOut) cur.lastTimedOut = 0;
        if (rawTout > cur.lastTimedOut) { epGpuTimedOutResults += (rawTout - cur.lastTimedOut); cur.lastTimedOut = rawTout; }
      }

      const hasSeqCounters = Number.isFinite(gm.gpuFencePollSeq) || Number.isFinite(gm.gpuFenceSeq) || Number.isFinite(gm.gpuFrameSeq);
      const pollAdvanced = Number.isFinite(gm.gpuFencePollSeq) && gm.gpuFencePollSeq > cur.lastFencePollSeq;
      const fenceAdvanced = Number.isFinite(gm.gpuFenceSeq) && gm.gpuFenceSeq > cur.lastFenceSeq;
      const frameAdvanced = Number.isFinite(gm.gpuFrameSeq) && gm.gpuFrameSeq > prevFrameSeq;
      if (pollAdvanced || fenceAdvanced || frameAdvanced || (!hasSeqCounters && epGpuQueueSamples === 0)) {
        if (Number.isFinite(gm.gpuFencePollSeq)) cur.lastFencePollSeq = gm.gpuFencePollSeq;
        if (Number.isFinite(gm.gpuFenceSeq)) cur.lastFenceSeq = gm.gpuFenceSeq;
        if (gm.gpuQueueMs !== undefined && gm.gpuQueueMs !== null) {
          const qMs = Number(gm.gpuQueueMs);
          if (Number.isFinite(qMs) && qMs >= 0) {
            epGpuQueueSamples += 1;
            if (epGpuQueueMsMax === null || qMs > epGpuQueueMsMax) epGpuQueueMsMax = qMs;
          }
        }
        const inFl = Number(gm.gpuInFlight);
        if (Number.isFinite(inFl) && inFl > epGpuInFlightMax) epGpuInFlightMax = inFl;
      }
    } else {
      recordGpuTimerSample(gpuTimerMs(gm));
      const gMax = Number(gm.gpuMsMax);
      if (Number.isFinite(gMax) && gMax > 0) {
        epLifetimeGpuMsMax = epLifetimeGpuMsMax === null ? gMax : Math.max(epLifetimeGpuMsMax, gMax);
        if (gMax > cur.lastLifetimeGpuMsMax) {
          cur.lastLifetimeGpuMsMax = gMax;
          if (epGpuMax === null || gMax > epGpuMax) epGpuMax = gMax;
        }
      }
      const gP95 = Number(gm.gpuMsP95);
      if (Number.isFinite(gP95) && gP95 > 0 && (epGpuP95Hint === null || gP95 > epGpuP95Hint)) epGpuP95Hint = gP95;
      const qMs = Number(gm.gpuQueueMs);
      if (gm.gpuQueueMs !== undefined && gm.gpuQueueMs !== null && Number.isFinite(qMs) && qMs >= 0) {
        epGpuQueueSamples += 1;
        if (epGpuQueueMsMax === null || qMs > epGpuQueueMsMax) epGpuQueueMsMax = qMs;
      }
      const qMax = Number(gm.gpuQueueMsMax);
      if (Number.isFinite(qMax) && qMax > 0) {
        epLifetimeGpuQueueMsMax = epLifetimeGpuQueueMsMax === null ? qMax : Math.max(epLifetimeGpuQueueMsMax, qMax);
        if (qMax > cur.lastLifetimeQueueMsMax) {
          cur.lastLifetimeQueueMsMax = qMax;
          epGpuQueueSamples += 1;
          if (epGpuQueueMsMax === null || qMax > epGpuQueueMsMax) epGpuQueueMsMax = qMax;
        }
      }
      const inFl = Number(gm.gpuInFlight);
      if (Number.isFinite(inFl) && inFl > epGpuInFlightMax) epGpuInFlightMax = inFl;
    }

    const fbo = Number(gm.fboPasses); if (Number.isFinite(fbo) && fbo > epFboPassesMax) epFboPassesMax = fbo;
    const dc = Number(gm.drawCalls); if (Number.isFinite(dc) && dc > epDrawCallsMax) epDrawCallsMax = dc;
    if (Number.isFinite(Number(gm.simRes)) && Number(gm.simRes) > 0) epSimRes = Math.round(Number(gm.simRes));
    if (Number.isFinite(Number(gm.dyeRes)) && Number(gm.dyeRes) > 0) epDyeRes = Math.round(Number(gm.dyeRes));
    if (gm.childActive) epChildActive = true;
    if (Number.isFinite(Number(gm.childRes)) && Number(gm.childRes) >= 0) epChildRes = Math.round(Number(gm.childRes));
    if (Number.isFinite(Number(gm.cuspCount)) && Number(gm.cuspCount) >= 0) epCuspCount = Math.round(Number(gm.cuspCount));
    if (Number.isFinite(Number(gm.bloomLevels)) && Number(gm.bloomLevels) >= 0) epBloomLevels = Math.round(Number(gm.bloomLevels));
    if (Number.isFinite(Number(gm.shutTaps)) && Number(gm.shutTaps) >= 0) epShutTaps = Math.max(epShutTaps, Math.round(Number(gm.shutTaps)));
    if (Number.isFinite(Number(gm.renderW)) && Number(gm.renderW) > 0) epRenderW = Math.round(Number(gm.renderW));
    if (Number.isFinite(Number(gm.renderH)) && Number(gm.renderH) > 0) epRenderH = Math.round(Number(gm.renderH));

    const prevTotals = prevTotalsBySource.get(srcKey);
    const compHit = gm.compiledThisFrame ? (typeof gm.compiledThisFrame === 'number' ? gm.compiledThisFrame : 1) : 0;
    if (compHit > 0) epCompileHits += compHit;
    const rawTotalCompiles = gm.totalCompiles !== undefined ? gm.totalCompiles : gm.compiles;
    if (Number.isFinite(Number(rawTotalCompiles))) {
      const tc = Math.max(0, Math.round(Number(rawTotalCompiles)));
      if (epStartTotalCompiles === null) {
        if (prevTotals && Number.isFinite(prevTotals.compiles)) {
          epStartTotalCompiles = tc >= prevTotals.compiles ? prevTotals.compiles : Math.max(0, tc - compHit);
        } else {
          epStartTotalCompiles = viewSwitchedSinceInit ? 0 : Math.max(0, tc - compHit);
        }
      } else if (tc < epStartTotalCompiles) {
        epStartTotalCompiles = Math.max(0, tc - compHit);
      }
      epLastTotalCompiles = tc;
    }
    const allocHit = gm.fboAllocThisFrame ? (typeof gm.fboAllocThisFrame === 'number' ? gm.fboAllocThisFrame : 1) : 0;
    if (allocHit > 0) epFboAllocHits += allocHit;
    const rawTotalFboAllocs = gm.totalFboAllocs !== undefined ? gm.totalFboAllocs : gm.fboAllocs;
    if (Number.isFinite(Number(rawTotalFboAllocs))) {
      const ta = Math.max(0, Math.round(Number(rawTotalFboAllocs)));
      if (epStartTotalFboAllocs === null) {
        if (prevTotals && Number.isFinite(prevTotals.fboAllocs)) {
          epStartTotalFboAllocs = ta >= prevTotals.fboAllocs ? prevTotals.fboAllocs : Math.max(0, ta - allocHit);
        } else {
          epStartTotalFboAllocs = viewSwitchedSinceInit ? 0 : Math.max(0, ta - allocHit);
        }
      } else if (ta < epStartTotalFboAllocs) {
        epStartTotalFboAllocs = Math.max(0, ta - allocHit);
      }
      epLastTotalFboAllocs = ta;
    }
    return gm;
  }

  function summarizeGpuMetrics({ zeroFrames = false } = {}) {
    if (!epHasGpuSample) return null;
    let p50 = null, p95 = null;
    if (epGpuCount > 0) {
      for (let i = 0; i < epGpuCount; i++) epGpuScratch[i] = epGpuSamples[i];
      const sub = epGpuScratch.subarray(0, epGpuCount);
      sub.sort();
      p50 = (epGpuCount & 1) ? sub[(epGpuCount - 1) >> 1] : 0.5 * (sub[(epGpuCount >> 1) - 1] + sub[epGpuCount >> 1]);
      const sampledP95 = sub[Math.max(0, Math.min(epGpuCount - 1, Math.ceil(epGpuCount * 0.95) - 1))];
      p95 = epGpuCount >= 4 ? sampledP95 : (epGpuP95Hint !== null ? epGpuP95Hint : sampledP95);
    } else if (epGpuP95Hint !== null) {
      p95 = epGpuP95Hint;
    }
    const fboPasses = Math.round(epFboPassesMax);
    const drawCalls = Math.round(epDrawCallsMax);
    const compiles = epCompilesAcc + ((epLastTotalCompiles !== null && epStartTotalCompiles !== null) ? Math.max(0, epLastTotalCompiles - epStartTotalCompiles) : epCompileHits);
    const fboAllocs = epFboAllocsAcc + ((epLastTotalFboAllocs !== null && epStartTotalFboAllocs !== null) ? Math.max(0, epLastTotalFboAllocs - epStartTotalFboAllocs) : epFboAllocHits);
    const hasQueueWindow = !zeroFrames && (epGpuQueueSamples > 0 || epGpuInFlightMax > 0);
    return {
      ...(epGpuSource ? { source: epGpuSource } : {}),
      timerSupported: epTimerSupported,
      gpuTimerSamples: epGpuTotalSamples,
      gpuMsP50: round2OrNull(p50), gpuMsP95: round2OrNull(p95), gpuMsMax: round2OrNull(epGpuMax),
      ...(hasQueueWindow ? { gpuQueueMsMax: epGpuQueueMsMax !== null ? round2(epGpuQueueMsMax) : 0, gpuInFlightMax: Math.round(epGpuInFlightMax) } : {}),
      ...(epLifetimeGpuMsMax !== null ? { lifetimeGpuMsMax: round2(epLifetimeGpuMsMax) } : {}),
      ...(epLifetimeGpuQueueMsMax !== null ? { lifetimeGpuQueueMsMax: round2(epLifetimeGpuQueueMsMax) } : {}),
      ...(epGpuLateResults > 0 ? { gpuLateResults: epGpuLateResults } : {}),
      ...(epGpuMissingResults > 0 ? { gpuMissingResults: epGpuMissingResults } : {}),
      ...(epGpuDisjointCount > 0 ? { gpuDisjointCount: epGpuDisjointCount } : {}),
      ...(epGpuTimedOutResults > 0 ? { gpuTimedOutResults: epGpuTimedOutResults } : {}),
      fboPasses, drawCalls,
      fboPassesMax: fboPasses, drawCallsMax: drawCalls,
      simRes: epSimRes, dyeRes: epDyeRes, childActive: epChildActive, childRes: epChildRes,
      cuspCount: epCuspCount, bloomLevels: epBloomLevels, shutTaps: epShutTaps,
      compiles, fboAllocs,
      compilesInEpisode: compiles,
      fboAllocsInEpisode: fboAllocs,
      renderW: epRenderW, renderH: epRenderH,
    };
  }

  function advanceGpuEpisodeBoundary() {
    for (const cur of gpuCursorBySource.values()) {
      cur.epStartFrameSeq = cur.lastFrameSeq;
    }
  }

  function snapshotGpuCursorRange() {
    if (!epGpuSourceKey) return null;
    const cur = gpuCursorBySource.get(epGpuSourceKey);
    if (!cur) return null;
    return {
      source: epGpuSourceKey,
      generation: cur.generation,
      fromFrameSeq: cur.epStartFrameSeq,
      toFrameSeq: cur.lastFrameSeq,
      lastSampleSeq: cur.lastSampleSeq,
    };
  }

  function resetGpuEpisodeStats() {
    commitCurrentSourceTotals();
    advanceGpuEpisodeBoundary();
    epGpuCount = epGpuHead = epGpuTotalSamples = epGpuQueueSamples = epGpuInFlightMax = 0;
    epGpuMax = epGpuP95Hint = epGpuQueueMsMax = null;
    epGpuLateResults = epGpuMissingResults = epGpuDisjointCount = epGpuTimedOutResults = 0;
    epLifetimeGpuMsMax = epLifetimeGpuQueueMsMax = null;
    epGpuSource = ''; epGpuSourceKey = '';
    epFboPassesMax = epDrawCallsMax = epSimRes = epDyeRes = epChildRes = epCuspCount = epBloomLevels = epShutTaps = epRenderW = epRenderH = 0;
    epChildActive = epHasGpuSample = epTimerSupported = false;
    epStartTotalCompiles = epLastTotalCompiles = epStartTotalFboAllocs = epLastTotalFboAllocs = null;
    epCompileHits = epFboAllocHits = epCompilesAcc = epFboAllocsAcc = 0;
    skipContextMap.clear();
  }
  //>>>

  return {
    sample(card, switched = false) {
      viewSwitchedSinceInit = switched;
      return sampleGpuMetrics(card);
    },
    summary: summarizeGpuMetrics,
    range: snapshotGpuCursorRange,
    reset: resetGpuEpisodeStats,
  };
}

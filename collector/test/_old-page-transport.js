// The transport of the pages built from 3678dec (Fri 11 Dec 2026) until this audit's page goes live: Orbiflow's every
// build in that time (the same transport in each commit that changed the file from 3678dec until this audit's), still
// open in tabs, which the page never loads again by itself. A fixture of the collector's tests, so that the collector
// answers what those tabs send (test/load-guards.test.js, "an old page's queue"). While a request is out such a tab
// holds its queue (flushSendQueue defers while inFlight > 0) and then sends all of it in one request; on a 413 it
// drops that batch, and as the page hides or goes (reason hidden or pagehide) it sends the batch by beacon and reads
// no answer at all.
//
// Copied verbatim, never to be edited: createTelemetryTransport and its doc line from
// `git show 579b9ad:src/skip-log-capture.js`, and above it the helpers it imports, from 579b9ad:src/skip-log-format.js
// (the test compares each piece with its source wherever that commit is at hand, and the transport with every commit
// that changed the file from 3678dec until the first whose transport has `sampleProbeMs`, this audit's). Nothing else
// of the page is here: the default endpoint is left out, so a test names its own, and this file sends nothing anywhere
// by itself.

export const SKIP_LOG_STORAGE_KEY = 'orbiflow.skipLog.v1';

export const SKIP_LOG_ENDPOINT_KEY = 'orbiflow.skipLog.endpoint';

export const SKIP_LOG_DISABLED_KEY = 'orbiflow.skipLog.disabled';

export const AUTO_HOST_RE = /^(yaroslavvb\.github\.io|(?:[a-z0-9-]+\.)?spacesheep\.(?:dev|app))$/i;

export const safeStorageGet = (storage, key) => { try { return storage ? storage.getItem(key) : null; } catch { return null; } };

export function safeStorageSet(storage, key, val) {
  try {
    if (!storage) return false;
    if (val === null || val === undefined) storage.removeItem(key);
    else storage.setItem(key, String(val));
    return true;
  } catch { return false; }
}

export function readParam(name, search = '', hash = '') {
  const fromQuery = (raw) => {
    if (!raw || typeof raw !== 'string') return null;
    const clean = raw.replace(/^[?#]/, '');
    if (!clean) return null;
    for (const part of clean.split('&')) {
      const eq = part.indexOf('=');
      if (eq <= 0) continue;
      let k = '';
      try { k = decodeURIComponent(part.slice(0, eq)); } catch { continue; }
      if (k !== name) continue;
      try { return decodeURIComponent(part.slice(eq + 1)).trim(); } catch { return part.slice(eq + 1).trim(); }
    }
    return null;
  };
  const q = fromQuery(search);
  return q !== null ? q : fromQuery(hash);
}

/** Parse `?skiplog=...` or `#...&skiplog=...` from a URL search/hash pair. Returns `null` if absent, `''` if `off`. */
export function parseSkipLogParam(search = '', hash = '') {
  const v = readParam('skiplog', search, hash);
  if (v === null) return null;
  const low = v.toLowerCase();
  return (!low || low === 'off' || low === '0' || low === 'false' || low === 'none') ? '' : v;
}

/** Validate a collector endpoint URL (http/https or same-origin relative path). */
export function normalizeEndpoint(raw) {
  if (!raw || typeof raw !== 'string') return '';
  const trimmed = raw.trim(), low = trimmed.toLowerCase();
  if (!trimmed || low === 'off' || low === '0' || low === 'false' || low === 'none') return '';
  return (trimmed.startsWith('/') || /^https?:\/\//i.test(trimmed)) ? trimmed : '';
}

export function compactReportForStorage(entry) {
  if (!entry || typeof entry !== 'object') return entry;
  return {
    ts: entry.ts, durationMs: entry.durationMs, reason: entry.reason, sig: entry.sig, kind: entry.kind,
    print: entry.print, chart: entry.chart, mode: entry.mode, jetsLook: entry.jetsLook, zoom: entry.zoom,
    tier: entry.tier, tierMin: entry.tierMin ?? entry.tier ?? 0, tierMax: entry.tierMax ?? entry.tier ?? 0,
    tierChanges: entry.tierChanges ?? 0, frames: entry.frames, skips: entry.skips, totalSkips: entry.totalSkips,
    pops: entry.pops ?? 0, totalPops: entry.totalPops ?? 0, maxPopScore: entry.maxPopScore ?? 0,
    fidGrade: entry.fidGrade || 'sharp', fidWorstGrade: entry.fidWorstGrade || 'sharp', fidPpt: entry.fidPpt ?? null,
    by: entry.by, fps: entry.fps, hz: entry.hz, slowFrames: entry.slowFrames,
    handoverUsualMs: entry.handoverUsualMs, handoverMaxMs: entry.handoverMaxMs, maxHandoverMs: entry.maxHandoverMs,
    frameWorkUsualMs: entry.frameWorkUsualMs, frameWorkMaxMs: entry.frameWorkMaxMs, primaryAction: entry.primaryAction,
    actions: Array.isArray(entry.actions) ? entry.actions.slice(0, 6) : [],
    causes: entry.causes || {}, slowNotes: Array.isArray(entry.slowNotes) ? entry.slowNotes.slice(0, 3) : [],
    ...(entry.buildId ? { buildId: entry.buildId } : {}),
    ...(entry.buildTs ? { buildTs: entry.buildTs } : {}),
    ...(entry.diagnostics?.topbarGrade ? { topbarGrade: entry.diagnostics.topbarGrade } : {}),
    ...(entry.gpuMetrics ? { gpuMetrics: entry.gpuMetrics } : {}),
    ...(entry.diagnostics?.skipBreakdown ? { skipBreakdown: entry.diagnostics.skipBreakdown } : {}),
    ...(Array.isArray(entry.anomalies) && entry.anomalies.length ? { anomalies: entry.anomalies.slice(0, 8).map((a) => ({ kind: a.kind, severity: a.severity, tRelMs: a.tRelMs })) } : {}),
    device: entry.device ? { deviceClass: entry.device.deviceClass || 'unknown', ...(entry.device.gpuClass ? { gpuClass: entry.device.gpuClass } : {}) } : { deviceClass: 'unknown' },
  };
}

/** Create the localStorage ring-buffer persistence & batched HTTP/beacon collector queue. */
export function createTelemetryTransport({
  storage = null, maxEntries = 40, defaultEndpoint = '', searchStr = '', hashStr = '',
  hostname = '', isWebdriver = false, persistIdleMs = 800, batchDelayMs = 15000,
  batchMaxItems = 5, batchMaxBytes = 28000, now = () => Date.now(),
  getLastActivityAt = () => Date.now(), isPaused = () => false,
  customSend = null, fetchFn = null, sendBeaconFn = null, random = Math.random,
  requestTimeoutMs = 8000, backoffBaseMs = 60000, backoffMaxMs = 1800000, maxConsecutiveFailures = 3,
} = {}) {
  let endpoint = '';
  const paramEp = parseSkipLogParam(searchStr, hashStr);
  const hasExplicitEndpointParam = paramEp !== null && paramEp !== '';

  function resolveEndpointSetting(rawVal) {
    const low = String(rawVal || '').trim().toLowerCase();
    if (!low || low === 'off' || low === '0' || low === 'false' || low === 'none') {
      safeStorageSet(storage, SKIP_LOG_ENDPOINT_KEY, null);
      if (defaultEndpoint) safeStorageSet(storage, SKIP_LOG_DISABLED_KEY, '1');
      return '';
    }
    if (/^(on|default|1|true)$/i.test(low)) {
      safeStorageSet(storage, SKIP_LOG_DISABLED_KEY, null);
      safeStorageSet(storage, SKIP_LOG_ENDPOINT_KEY, null);
      return defaultEndpoint;
    }
    const norm = normalizeEndpoint(rawVal);
    if (norm) {
      safeStorageSet(storage, SKIP_LOG_DISABLED_KEY, null);
      safeStorageSet(storage, SKIP_LOG_ENDPOINT_KEY, norm);
      return norm;
    }
    safeStorageSet(storage, SKIP_LOG_ENDPOINT_KEY, null);
    return '';
  }

  if (paramEp !== null) {
    endpoint = resolveEndpointSetting(paramEp);
  } else {
    const storedEp = normalizeEndpoint(safeStorageGet(storage, SKIP_LOG_ENDPOINT_KEY) || '');
    if (storedEp) endpoint = storedEp;
    else if (safeStorageGet(storage, SKIP_LOG_DISABLED_KEY) !== '1' && defaultEndpoint && AUTO_HOST_RE.test(hostname) && !isWebdriver) {
      endpoint = defaultEndpoint;
    }
  }

  let persistTimer = null, batchTimer = null, persistDirty = false;
  const sendQueue = [];
  let sendQueueBytes = 0, consecutiveFailures = 0, backoffUntil = 0, circuitOpen = false;
  let inFlight = 0, droppedCount = 0, sampleRate = 1, lastStatus = 0, lastError = '';
  let deferredFlush = false;

  function resetTransportHealth() {
    consecutiveFailures = 0; backoffUntil = 0; circuitOpen = false; sampleRate = 1; lastStatus = 0; lastError = '';
  }

  function clearSendQueue() {
    if (batchTimer !== null) { clearTimeout(batchTimer); batchTimer = null; }
    sendQueue.length = 0; sendQueueBytes = 0;
  }

  const isTransportBlocked = () => !endpoint || isPaused() || circuitOpen || now() < backoffUntil;

  function readHeader(res, name) {
    try {
      const hdrs = res?.headers;
      if (!hdrs) return '';
      if (typeof hdrs.get === 'function') {
        const val = hdrs.get(name) ?? hdrs.get(name.toLowerCase());
        return val == null ? '' : String(val);
      }
      if (typeof hdrs === 'object') {
        const lower = name.toLowerCase();
        for (const [k, v] of Object.entries(hdrs)) if (k.toLowerCase() === lower && v != null) return String(v);
      }
    } catch { /* ignore */ }
    return '';
  }

  function parseRetryAfterMs(raw) {
    if (!raw || typeof raw !== 'string') return 0;
    const trimmed = raw.trim();
    if (!trimmed) return 0;
    const minClamp = Math.min(30000, backoffMaxMs);
    let ms = 0;
    if (/^\d+(?:\.\d+)?$/.test(trimmed)) ms = Number(trimmed) * 1000;
    else { const parsedDate = Date.parse(trimmed); if (Number.isFinite(parsedDate)) ms = parsedDate - now(); }
    return (!Number.isFinite(ms) || ms <= 0) ? 0 : Math.min(backoffMaxMs, Math.max(minClamp, Math.round(ms)));
  }

  function recordSuccess(status, retryAfterMs, nextSampleRate) {
    consecutiveFailures = 0; lastStatus = status; lastError = '';
    if (Number.isFinite(nextSampleRate) && nextSampleRate >= 0 && nextSampleRate <= 1) {
      sampleRate = nextSampleRate;
      if (sampleRate === 0) { circuitOpen = true; clearSendQueue(); }
    }
    if (retryAfterMs > 0) backoffUntil = Math.max(backoffUntil, now() + retryAfterMs);
  }

  function recordFailure(status, retryAfterMs, errCode, permanent = false) {
    lastStatus = status; lastError = errCode;
    clearSendQueue();
    if (permanent || ++consecutiveFailures >= maxConsecutiveFailures) { circuitOpen = true; return; }
    const base = backoffBaseMs * Math.pow(3, consecutiveFailures - 1);
    const jittered = Math.round(base * (0.8 + 0.4 * Math.min(1, Math.max(0, Number(random()) || 0))));
    backoffUntil = now() + Math.max(0, Math.min(backoffMaxMs, Math.max(jittered, retryAfterMs || 0)));
  }

  function loadStoredReports() {
    const raw = safeStorageGet(storage, SKIP_LOG_STORAGE_KEY);
    if (!raw) return [];
    try { const parsed = JSON.parse(raw); return Array.isArray(parsed) ? parsed.slice(-maxEntries) : []; } catch { return []; }
  }

  function clearPersistTimer() {
    if (persistTimer !== null) { clearTimeout(persistTimer); persistTimer = null; }
  }

  function persistNow(reports) {
    persistDirty = false; clearPersistTimer();
    safeStorageSet(storage, SKIP_LOG_STORAGE_KEY, JSON.stringify(reports.slice(-maxEntries).map(compactReportForStorage)));
  }

  function schedulePersist(getReports) {
    persistDirty = true;
    if (persistIdleMs <= 0) { persistNow(getReports()); return; }
    if (persistTimer !== null) return;
    const delay = Math.max(80, persistIdleMs - Math.max(0, now() - getLastActivityAt()));
    persistTimer = setTimeout(() => {
      persistTimer = null;
      if (!persistDirty) return;
      if (now() - getLastActivityAt() < persistIdleMs) { schedulePersist(getReports); return; }
      persistNow(getReports());
    }, delay);
    if (persistTimer && typeof persistTimer.unref === 'function') persistTimer.unref();
  }

  function dispatchPayload(body, entryOrBatch, { preferBeacon = false } = {}) {
    if (isTransportBlocked()) { droppedCount += Array.isArray(entryOrBatch) ? entryOrBatch.length : 1; return; }
    if (typeof customSend === 'function') { try { customSend(endpoint, body, entryOrBatch); } catch {} return; }
    try {
      const beaconFn = typeof sendBeaconFn === 'function' ? sendBeaconFn : (typeof navigator !== 'undefined' && typeof navigator.sendBeacon === 'function' ? (u, b) => navigator.sendBeacon(u, b) : null);
      const doFetch = typeof fetchFn === 'function' ? fetchFn : (typeof fetch === 'function' ? fetch : null);
      const sendViaBeacon = () => {
        if (!beaconFn) return false;
        try { return !!beaconFn(endpoint, typeof Blob !== 'undefined' ? new Blob([body], { type: 'text/plain;charset=UTF-8' }) : body); }
        catch { return false; }
      };
      if (preferBeacon && sendViaBeacon()) return;
      if (doFetch) {
        if (!preferBeacon && inFlight > 0) { droppedCount += Array.isArray(entryOrBatch) ? entryOrBatch.length : 1; return; }
        inFlight += 1;
        let controller = null, timeoutTimer = null;
        if (!preferBeacon && requestTimeoutMs > 0 && typeof AbortController === 'function') {
          try {
            controller = new AbortController();
            timeoutTimer = setTimeout(() => { try { controller.abort(); } catch {} }, requestTimeoutMs);
            if (timeoutTimer && typeof timeoutTimer.unref === 'function') timeoutTimer.unref();
          } catch { controller = null; timeoutTimer = null; }
        }
        Promise.resolve(doFetch(endpoint, {
          method: 'POST', mode: 'cors', keepalive: true, headers: { 'Content-Type': 'text/plain;charset=UTF-8' },
          body, ...(controller ? { signal: controller.signal } : {}),
        })).then((res) => {
          if (timeoutTimer !== null) clearTimeout(timeoutTimer);
          inFlight = Math.max(0, inFlight - 1);
          if (!res) { recordFailure(0, 0, 'empty-response', false); return; }
          const status = Number(res.status) || 0, retryAfterMs = parseRetryAfterMs(readHeader(res, 'Retry-After'));
          const sampleHdr = readHeader(res, 'X-Telemetry-Sample').trim();
          const nextSampleRate = sampleHdr !== '' ? Number(sampleHdr) : NaN;
          if (res.ok) {
            recordSuccess(status, retryAfterMs, nextSampleRate);
            try { if (res.body && typeof res.body.cancel === 'function') res.body.cancel().catch(() => {}); } catch {}
            if (inFlight === 0 && sendQueue.length > 0 && !isTransportBlocked() && (deferredFlush || batchTimer === null)) {
              if (batchTimer !== null) { clearTimeout(batchTimer); batchTimer = null; }
              deferredFlush = false;
              batchTimer = setTimeout(() => { batchTimer = null; flushSendQueue({ preferBeacon: false }); }, 20);
              if (batchTimer && typeof batchTimer.unref === 'function') batchTimer.unref();
            }
            return;
          }
          if (status === 401 || status === 403 || status === 404 || status === 405 || status === 410) { recordFailure(status, retryAfterMs, `http-${status}`, true); return; }
          if (status === 413) { lastStatus = 413; lastError = 'http-413'; droppedCount += Array.isArray(entryOrBatch) ? entryOrBatch.length : 1; return; }
          recordFailure(status, retryAfterMs, `http-${status}`, false);
        }, (err) => {
          if (timeoutTimer !== null) clearTimeout(timeoutTimer);
          inFlight = Math.max(0, inFlight - 1);
          recordFailure(0, 0, (err?.name === 'AbortError') ? 'timeout' : 'network-error', false);
        }).catch(() => {});
        return;
      }
      if (!preferBeacon) sendViaBeacon();
    } catch { /* never disturb rendering */ }
  }

  function flushSendQueue({ preferBeacon = false } = {}) {
    if (batchTimer !== null) { clearTimeout(batchTimer); batchTimer = null; }
    if (sendQueue.length === 0) { deferredFlush = false; return; }
    if (!preferBeacon && typeof customSend !== 'function' && inFlight > 0) {
      deferredFlush = true;
      if (!isTransportBlocked() && batchTimer === null) {
        batchTimer = setTimeout(() => { batchTimer = null; flushSendQueue({ preferBeacon: false }); }, Math.min(250, Math.max(50, batchDelayMs || 100)));
        if (batchTimer && typeof batchTimer.unref === 'function') batchTimer.unref();
      }
      return;
    }
    deferredFlush = false;
    const batch = sendQueue.splice(0, sendQueue.length);
    sendQueueBytes = 0;
    if (isTransportBlocked()) {
      droppedCount += batch.length;
      return;
    }
    if (batch.length === 1) dispatchPayload(batch[0].json, batch[0].entry, { preferBeacon });
    else dispatchPayload(`{"episodes":[${batch.map((b) => b.json).join(',')}]}` , batch.map((b) => b.entry), { preferBeacon });
  }

  function sendToCollector(entry, reason = 'auto') {
    if (isTransportBlocked()) { droppedCount += 1; clearSendQueue(); return; }
    if (reason !== 'marker' && sampleRate < 1 && random() >= sampleRate) { droppedCount += 1; return; }
    const preferBeacon = reason === 'hidden' || reason === 'pagehide', body = JSON.stringify(entry);
    const immediate = batchDelayMs <= 0 || preferBeacon || reason === 'idle-sleep' || reason === 'marker' || reason === 'visit';
    if (immediate) {
      if (sendQueue.length > 0 || (!preferBeacon && inFlight > 0 && batchDelayMs > 0)) {
        if (sendQueueBytes + body.length + 32 <= batchMaxBytes) {
          sendQueue.push({ entry, json: body }); sendQueueBytes += body.length + 1;
          flushSendQueue({ preferBeacon }); return;
        }
        flushSendQueue({ preferBeacon });
      }
      dispatchPayload(body, entry, { preferBeacon });
      return;
    }
    if (sendQueue.length > 0 && (sendQueueBytes + body.length + 32 > batchMaxBytes || sendQueue.length >= batchMaxItems)) flushSendQueue({ preferBeacon: false });
    sendQueue.push({ entry, json: body }); sendQueueBytes += body.length + 1;
    if (sendQueue.length >= batchMaxItems || sendQueueBytes >= batchMaxBytes) { flushSendQueue({ preferBeacon: false }); return; }
    if (batchTimer === null) {
      batchTimer = setTimeout(() => { batchTimer = null; flushSendQueue({ preferBeacon: false }); }, batchDelayMs);
      if (batchTimer && typeof batchTimer.unref === 'function') batchTimer.unref();
    }
  }

  function setEndpoint(url) {
    resetTransportHealth(); clearSendQueue();
    endpoint = resolveEndpointSetting(typeof url === 'string' ? url.trim() : '');
    return endpoint;
  }

  return {
    loadStoredReports, persistNow, schedulePersist, isPersistDirty: () => persistDirty,
    flushSendQueue, sendToCollector, setEndpoint,
    getEndpoint: () => endpoint, hasExplicitEndpointParam: () => hasExplicitEndpointParam,
    getTransportState: () => ({ endpoint, circuitOpen, consecutiveFailures, backoffUntil, inFlight, droppedCount, sampleRate, lastStatus, lastError }),
    close() { flushSendQueue({ preferBeacon: true }); clearPersistTimer(); },
  };
}

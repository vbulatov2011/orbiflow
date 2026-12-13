// skip-log-capture.js — DOM gesture capture (pointer/wheel/slider) and collector queue/persistence for skip-log.js.

import { wheelIsPinch, wheelModHeld } from './wheel-route.js';

import {
  SKIP_LOG_STORAGE_KEY,
  SKIP_LOG_ENDPOINT_KEY,
  SKIP_LOG_DISABLED_KEY,
  MAX_SWIPES_PER_EPISODE,
  AUTO_HOST_RE,
  safeStorageGet,
  safeStorageSet,
  parseSkipLogParam,
  normalizeEndpoint,
  clamp01,
  round1,
  round3,
  formatWheelStep,
  formatSlideStep,
  compactReportForStorage,
  swipeDirFromDelta,
  relMsFromEventTime,
  formatSwipeEntry,
} from './skip-log-format.js';

// `auto=1` or `lab=1` in the address marks a lab or automated run, which the stamp's `auto` says.
const LAB_FLAG_RE = /(?:^|[?#&])(?:auto|lab)=1(?:&|$)/;
// Answers that say the endpoint is wrong or refuses this page. Waiting mends none of them, so they stop it for good.
const PERMANENT_STATUSES = new Set([401, 403, 404, 405, 410]);
// After 'online' or the page shown, what waited goes this much later, so the network has a moment to come up.
const WAKE_FLUSH_MS = 1000;
// A person's input, which the transport hears for itself (the stamp's sinceInputMs). pointermove is apart: it counts
// only with a button, a finger or a pen down. Safari on a Mac tells of a pinch or a twist on the trackpad only in
// gesture events of its own, with no pointer, wheel or key event beside them (src/pattern-gestures.js, his notes of
// Fri 4 Dec and Tue 8 Dec 2026); no other browser sends them.
const INPUT_EVENTS = ['pointerdown', 'wheel', 'keydown', 'touchstart', 'gesturestart', 'gesturechange'];
// Capture, so no handler of the page that stops the event can hide it; passive, so no scroll or touch waits on it.
const INPUT_LISTEN_OPTS = { capture: true, passive: true };

/** A page global read inside try: tests run in Node, where it is absent, and a frame's getter may throw. */
function pageGlobal(given, name) {
  if (given !== undefined) return given;
  try { return (typeof globalThis !== 'undefined' && globalThis[name]) || null; } catch { return null; }
}

/** The swipes an episode carries: the collector caps them per request as well as per episode. */
function swipeCount(entry) {
  try { return entry && Array.isArray(entry.swipes) ? entry.swipes.length : 0; } catch { return 0; }
}

/** The session's one draw for sampling, in [0, 1]. A random() that fails counts as 0, which keeps the session in. */
function drawForSession(random) {
  try {
    const u = Number(typeof random === 'function' ? random() : Math.random());
    if (Number.isFinite(u)) return Math.min(1, Math.max(0, u));
  } catch { /* below */ }
  return 0;
}

/**
 * Create the localStorage ring-buffer persistence & batched HTTP/beacon collector queue.
 *
 * A tab recovers by itself. Three failures in a row open a circuit for `circuitBaseMs` (15 min). Then one request goes
 * as a probe ('half-open'). A failed probe doubles the wait, up to `circuitMaxMs` (60 min), and a success closes it.
 * 'online' ends the wait at once; the page shown ends it only once it is overdue (sleep held its timer back). A 429 or
 * 503 with a Retry-After is a refusal, not a failure: every send waits exactly that long, and it opens no circuit. A
 * sample of 0 that comes with a Retry-After (the collector keeps nothing for now, and says when to ask again) holds every
 * send exactly that long; then one episode goes alone as the probe, whatever the sample, and its answer sets the rate.
 * A session that a sample between 0 and 1 leaves out (its one draw at or above it) still sends one episode an hour,
 * alone but for a marker that may join it, so that a rate raised since takes it back in: the first it is handed
 * `sampleProbeMs` or more after its last fetch, with nothing queued or out, and not one the page hides on (that one would
 * go by beacon, which brings back no rate). The others the sample leaves out meanwhile are shed. Whatever blocks sending
 * (a pause, the circuit open, a stop, no endpoint, the skip log paused) drops an episode before the sample is asked.
 * It stops for good only on 401, 403, 404, 405 and 410, and on a sample of 0 with no Retry-After (the collector's stop).
 * A pause (a Retry-After, or the back-off after a failure) keeps what waits in the queue, which goes once it is over; an
 * episode that comes during the pause is dropped. The circuit opening and a stop drop the queue as well.
 * While the browser says it is offline, sends wait for 'online', with one try every `offlineRetryMs` (15 min) in case
 * its flag is stuck. A request that fails then still counts its episodes as failed (they were sent, and lost), but it
 * opens no circuit and moves no back-off: the device has no network, which says nothing of the collector. Every episode
 * it sends carries `tx`: what this session had stored, refused, lost, left out and held, and how long ago a person last
 * acted, so the collector can count what never came and tell an episode someone was at from one nobody was.
 */
export function createTelemetryTransport({
  storage = null, maxEntries = 40, defaultEndpoint = '', searchStr = '', hashStr = '',
  hostname = '', isWebdriver = false, persistIdleMs = 800, batchDelayMs = 15000,
  batchMaxItems = 5, batchMaxBytes = 28000, batchMaxSwipes = 48, now = () => Date.now(),
  getLastActivityAt = () => Date.now(), isPaused = () => false,
  customSend = null, fetchFn = null, sendBeaconFn = null, random = Math.random,
  requestTimeoutMs = 8000, backoffBaseMs = 60000, backoffMaxMs = 1800000, maxConsecutiveFailures = 3,
  circuitBaseMs = 900000, circuitMaxMs = 3600000, offlineRetryMs = 900000, sampleProbeMs = 3600000,
  setTimer = null, clearTimer = null, win = undefined, doc = undefined, nav = undefined,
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

  const navRef = pageGlobal(nav, 'navigator'), docRef = pageGlobal(doc, 'document'), winRef = pageGlobal(win, 'window');
  const startTimer = (fn, ms) => {
    const t = (typeof setTimer === 'function' ? setTimer : setTimeout)(fn, ms);
    if (t && typeof t.unref === 'function') t.unref();
    return t;
  };
  const stopTimer = (t) => { if (t !== null && t !== undefined) (typeof clearTimer === 'function' ? clearTimer : clearTimeout)(t); };

  let persistTimer = null, batchTimer = null, persistDirty = false;
  const sendQueue = [];
  let sendQueueBytes = 0, consecutiveFailures = 0, backoffUntil = 0, inFlight = 0, deferredFlush = false;
  // consecutiveFailures counts the answers since the last success that were not one, refusals too: it sets how long the
  // next failure backs off (test/skip-log.test.js pins that a 429 with Retry-After makes the 503 after it wait 3 min).
  // failureRun counts the failures alone, and only it opens the circuit: a refusal neither adds to it nor ends it.
  let failureRun = 0;
  let sampleRate = 1, lastStatus = 0, lastError = '', generation = 0;
  // 'closed' sends. 'open' holds every send until its timer, 'online' or the page shown overdue makes it 'half-open',
  // where the next request is the probe (a Retry-After that came with the hold still holds it back). 'stopped' holds
  // for good, until setEndpoint, and no answer that lands later moves it.
  let circuit = 'closed', circuitUntil = 0, circuitWindowMs = 0, circuitTimer = null;
  // Each episode handed to sendToCollector ends in one of these five, counted in episodes (the stamp's contract, the
  // telemetry audit of Sat 12 Dec 2026): stored by the collector (any 2xx but 202), or beaconed or sent through
  // customSend, which give no answer; answered and not stored on purpose (a 202, or a 429 or 503 with a Retry-After);
  // lost in a request that failed; discarded here (held back, collided, cleared, too large, lost by the browser as the
  // page hid, still out or still held when setEndpoint or close() ended this session's sending); left out by sampling.
  // Until then it waits in the queue or in the request out (inFlightEpisodes).
  let sentCount = 0, refusedCount = 0, failedCount = 0, droppedCount = 0, shedCount = 0, inFlightEpisodes = 0;
  // The spans in which the circuit or a pause held sends: the closed spans summed, and the last one, [heldFrom, heldTo).
  // heldReportedMs is the most ever reported, so circuitOpenMs never goes back when the wall clock does.
  let heldDoneMs = 0, heldFrom = 0, heldTo = 0, heldReportedMs = 0;
  let offlineSince = null, trustOnlineFlag = true;
  // A refused beacon left episodes queued as the page hid: fetches wait for the page to be shown (waitingForShow).
  let keptAtHide = false;
  // When a person last pressed, dragged, scrolled or typed, as the transport's own listeners heard it; null until then.
  let lastInputAt = null;
  const sessionDraw = drawForSession(random);
  // When this session last asked the collector: the start of its last fetch, whose answer carries the rate. A session the
  // sample leaves out asks again an hour on (sampleProbeDue). Null before the first.
  let lastAskedAt = null;

  const readOnLine = () => { try { return navRef ? navRef.onLine : undefined; } catch { return undefined; } };
  const isVisible = () => { try { return !!docRef && docRef.visibilityState === 'visible'; } catch { return false; } };
  const isHidden = () => { try { return !!docRef && docRef.visibilityState === 'hidden'; } catch { return false; } };
  const hasFocus = () => { try { return !!docRef && typeof docRef.hasFocus === 'function' && !!docRef.hasFocus(); } catch { return false; } };
  const auto = (() => {
    if (isWebdriver === true || LAB_FLAG_RE.test(String(searchStr || '')) || LAB_FLAG_RE.test(String(hashStr || ''))) return true;
    try { return !!navRef && (navRef.webdriver === true || /HeadlessChrome/.test(String(navRef.userAgent || ''))); } catch { return false; }
  })();

  function clearSendQueue() {
    if (batchTimer !== null) { stopTimer(batchTimer); batchTimer = null; }
    sendQueue.length = 0; sendQueueBytes = 0; keptAtHide = false;
  }

  /** Discard the queue, and say how many episodes that lost. */
  function dropQueue() { const n = sendQueue.length; clearSendQueue(); return n; }

  /** Put back at the head of the queue, in its order, a batch a refused beacon could not take. */
  function requeue(batch) {
    sendQueue.unshift(...batch);
    for (const b of batch) sendQueueBytes += b.json.length + 1;
  }

  function addHold(from, to) {
    if (!(to > from)) return;
    if (from > heldTo) { heldDoneMs += heldTo - heldFrom; heldFrom = from; heldTo = to; } else if (to > heldTo) heldTo = to;
  }
  const heldMsAt = (t) => heldDoneMs + Math.max(0, Math.min(heldTo, t) - heldFrom);
  // What the stamp and getTransportState report: never less than reported before (a device setting its clock back).
  function heldMsReported(t) {
    const ms = Math.round(heldMsAt(t));
    if (ms > heldReportedMs) heldReportedMs = ms;
    return heldReportedMs;
  }

  function pauseFor(ms) {
    if (!(ms > 0)) return;
    const t = now(), until = t + ms;
    if (until > backoffUntil) { backoffUntil = until; addHold(t, until); }
  }

  function clearCircuitTimer() {
    if (circuitTimer !== null) { stopTimer(circuitTimer); circuitTimer = null; }
  }

  // The wait is a timer, not a comparison with now() at the next send: now() is the wall clock, which jumps when the
  // device sets its time, and a timer runs on the steady one. When sleep holds the timer back, 'online' or the page
  // shown end the wait as the page wakes.
  function openCircuit(windowMs, retryAfterMs) {
    const t = now();
    circuit = 'open'; circuitWindowMs = windowMs; circuitUntil = t + windowMs;
    addHold(t, circuitUntil);
    pauseFor(retryAfterMs); // a Retry-After longer than the window still holds the probe back
    clearCircuitTimer();
    circuitTimer = startTimer(() => { circuitTimer = null; halfOpen(); }, windowMs);
  }

  function halfOpen() {
    if (circuit !== 'open') return;
    clearCircuitTimer();
    circuit = 'half-open'; circuitUntil = 0;
    // The hold ends now: early on 'online', late if sleep held the timer back. A pause holds on.
    heldTo = Math.max(heldFrom, now(), backoffUntil);
  }

  function closeCircuit() { clearCircuitTimer(); circuit = 'closed'; circuitUntil = 0; circuitWindowMs = 0; }

  function stopForGood() { clearCircuitTimer(); circuit = 'stopped'; circuitUntil = 0; droppedCount += dropQueue(); }

  // setEndpoint and close() end what this session has sent so far: an answer still out will be ignored (the generation),
  // so the episodes it carries count as dropped now.
  function forgetInFlight() { generation += 1; droppedCount += inFlightEpisodes; inFlightEpisodes = 0; }

  function resetTransportHealth() {
    clearCircuitTimer();
    const t = now();
    if (heldTo > t) heldTo = Math.max(heldFrom, t);
    consecutiveFailures = 0; failureRun = 0; backoffUntil = 0; circuit = 'closed'; circuitUntil = 0; circuitWindowMs = 0;
    sampleRate = 1; lastStatus = 0; lastError = ''; offlineSince = null;
    forgetInFlight(); // an answer still on its way is about the old endpoint
  }

  const isTransportBlocked = () => !endpoint || isPaused() || circuit === 'open' || circuit === 'stopped' || now() < backoffUntil;
  // Only a pause holds sending: a Retry-After, or the back-off after a failure, with the circuit closed or half-open. What
  // waits in the queue then stays, and goes once the pause is over (flushWhenPauseEnds); an episode that comes during
  // the pause is dropped alone. No endpoint, the skip log paused, the circuit open or a stop drop the queue as well.
  const pauseAloneHolds = () => !!endpoint && !isPaused() && (circuit === 'closed' || circuit === 'half-open') && now() < backoffUntil;
  // At a sample of 0 every session is out, so once the hold is over one episode goes alone to learn the rate: the
  // probe. What comes while it waits or is out is left out, until its answer sets the rate.
  const rateProbeDue = () => sampleRate === 0 && circuit === 'half-open' && inFlight === 0 && sendQueue.length === 0;
  // One draw per session (sessionDraw): a session in the sample sends every episode, so its episodes stay together.
  const inSample = () => sampleRate >= 1 || sessionDraw < sampleRate || rateProbeDue();
  // Asked only of a session out of the sample. One that a sample between 0 and 1 leaves out still asks once an hour:
  // the first episode handed over sampleProbeMs or more after its last fetch, with nothing queued or out, goes alone as
  // the probe (sendToCollector takes none the page hides on), counted as any episode is, and the rate in its answer
  // takes the session back in once it has risen past the session's draw. Without it a raised rate reached only sessions
  // begun after it (the round-2 integration review of the telemetry audit, finding 8: his ids the collector does not
  // list, away from his address, would go silent for the page's life once the storage passed 60 %). The hour runs from
  // a fetch, not from the probe's taking: a probe that leaves by beacon (the page hiding with nothing new sends what
  // waits so, src/skip-log.js) or is dropped brings back no rate, so the next episode asks again (the round-3 review: a
  // probe beaconed as the page hid spent the hour, and a raised rate reached the session an hour late). That costs at
  // most one beacon each time the page hides, never more than the session would send in the sample. The hour counts
  // either way on the wall clock, so a clock set back by more than an hour cannot hold the session silent for as long;
  // one set forward sends the probe early, at the cost of one request.
  const sampleProbeDue = () => sampleProbeMs > 0 && sampleRate > 0 && inFlight === 0 && sendQueue.length === 0
    && (lastAskedAt === null || Math.abs(now() - lastAskedAt) >= sampleProbeMs);

  // navigator.onLine === false can be trusted (the browser has no network at all), so then sends wait for 'online', and
  // a request lost meanwhile counts its episodes as failed but moves no circuit and no back-off (recordFailure). A
  // browser's flag may stick at false, which this cannot tell from a real outage, so what waits still goes once every
  // offlineRetryMs either way (a session the sample leaves out counts about one failed probe an hour in a long outage).
  // When a request sent while it said offline is answered while it still says so, the flag is wrong: it is ignored from
  // then on. An answer to a request sent before the flag fell proves nothing (a tablet sleeping, a phone changing
  // networks), so it moves nothing (the review's probe P2).
  function heldOffline() {
    if (!trustOnlineFlag || readOnLine() !== false) { offlineSince = null; return false; }
    const t = now();
    if (offlineSince === null) offlineSince = t;
    return t - offlineSince < offlineRetryMs;
  }

  // Episodes a refused beacon kept as the page hid wait for the page to come back before any fetch takes them (a beacon
  // still tries: the page hidden again, pagehide, close()). Only a page that says it is hidden waits, so one with no
  // visibility to report cannot wait for ever.
  const waitingForShow = () => keptAtHide && isHidden();

  // While offline, or waiting for the page to be shown, the queue keeps one batch's worth; the episodes past it are dropped.
  // The first is kept however large it is: online it would go alone, in a request of its own (takeBatch), and the
  // largest episodes carry the most skips, swipes and events.
  function holdInQueue(entry, body) {
    if (sendQueue.length > 0 && (sendQueue.length >= batchMaxItems || sendQueueBytes + body.length + 32 > batchMaxBytes)) { droppedCount += 1; return; }
    sendQueue.push({ entry, json: body }); sendQueueBytes += body.length + 1;
  }

  // How long ago a person acted (the stamp's sinceInputMs). The skip log's clock (getLastActivityAt) also moves on skips,
  // pops, ghosts and tiers, so it cannot say whether anyone was there. Each handler is a single store. A pointer moving
  // counts only with a button, a finger or a pen down (hover is nobody's act), and an event the page made itself
  // (isTrusted false, as src/perf.js drives its gestures) is no input.
  const markInput = (e) => { try { if (e && e.isTrusted !== false) lastInputAt = now(); } catch { /* keep the last */ } };
  const markPointerMove = (e) => {
    try {
      if (e && e.isTrusted !== false && (e.buttons > 0 || e.pointerType === 'touch' || (e.pointerType === 'pen' && e.pressure > 0))) lastInputAt = now();
    } catch { /* keep the last */ }
  };

  // 'online' ends a timed wait at once: the network it waited for is back. The page shown ends it only once it is
  // overdue, as when sleep held the timer back; else someone going back and forth between tabs cuts every wait short
  // (the review's probe P4: 29 requests in an hour of outage, against 5). A Retry-After holds on through either.
  function wake(early) {
    try {
      if (circuit === 'open' && (early || now() >= circuitUntil)) halfOpen();
      if (sendQueue.length > 0 && batchTimer === null && !heldOffline() && !waitingForShow()) {
        if (!isTransportBlocked()) batchTimer = startTimer(() => { batchTimer = null; flushSendQueue({ preferBeacon: false }); }, WAKE_FLUSH_MS);
        else flushWhenPauseEnds();
      }
    } catch { /* never disturb the page */ }
  }

  // The offline wait starts again at the next outage: a try sent while the flag read false and answered once it read true
  // left its start behind (offlineSince), and an outage long after would send its first episode at once.
  const onOnline = () => { offlineSince = null; wake(true); };
  const onVisibility = () => { if (isVisible()) { keptAtHide = false; wake(false); } };
  const listen = (target, type, fn, opts) => {
    try {
      if (target && typeof target.addEventListener === 'function') {
        target.addEventListener(type, fn, opts);
        return () => { try { target.removeEventListener(type, fn, opts); } catch { /* gone */ } };
      }
    } catch { /* no listener, then */ }
    return () => {};
  };
  const unlisten = [
    listen(winRef, 'online', onOnline), listen(docRef, 'visibilitychange', onVisibility),
    ...INPUT_EVENTS.map((type) => listen(winRef, type, markInput, INPUT_LISTEN_OPTS)),
    listen(winRef, 'pointermove', markPointerMove, INPUT_LISTEN_OPTS),
  ];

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

  const validRate = (r) => Number.isFinite(r) && r >= 0 && r <= 1;

  // The collector's share of episodes to send, which it gives on its 2xx and 429 answers. A 0 says it keeps nothing
  // now. With a Retry-After it is a pause it will lift: its storage, d1-full and manual pauses, and a rate shed while one
  // of those holds. So every send is held exactly that long, then the probe goes (rateProbeDue). With no Retry-After it
  // is the collector's stop, until reload.
  function applySample(rate, retryAfterMs = 0) {
    if (!validRate(rate)) return;
    sampleRate = rate;
    if (rate > 0 || circuit === 'stopped') return;
    if (!(retryAfterMs > 0)) { stopForGood(); return; }
    droppedCount += dropQueue();
    if (circuit === 'open') pauseFor(retryAfterMs); // the wait already running stands, and its probe waits this out too
    else openCircuit(retryAfterMs, retryAfterMs);
  }

  function recordSuccess(status, retryAfterMs, nextSampleRate) {
    consecutiveFailures = 0; failureRun = 0; lastStatus = status; lastError = '';
    if (circuit === 'open' || circuit === 'half-open') closeCircuit();
    // At a sample of 0, a success that names no rate is from a collector that does not sample: everything goes again.
    applySample(sampleRate === 0 && !validRate(nextSampleRate) ? 1 : nextSampleRate, retryAfterMs);
    pauseFor(retryAfterMs);
  }

  // A 429 or 503 with a Retry-After: the collector, or what stands in front of it, keeps nothing now on purpose and says
  // when to come back. Neither a success nor a failure: a pause of exactly that long, and no circuit moves. It does
  // lengthen the back-off of a failure that follows (consecutiveFailures), as before.
  function recordRefusal(status, retryAfterMs, episodes) {
    refusedCount += episodes; lastStatus = status; lastError = `http-${status}`;
    if (circuit === 'stopped') return;
    consecutiveFailures += 1;
    pauseFor(retryAfterMs);
  }

  function recordFailure(status, retryAfterMs, errCode, episodes, { permanent = false, offline = false } = {}) {
    lastStatus = status; lastError = errCode; failedCount += episodes;
    // Offline its episodes still count as failed (sent, and lost), but the device has no network, which says nothing of
    // the collector: no circuit, no back-off, and the queue waits for 'online'.
    if (offline) return;
    // A failure that lands after the stop, or while the circuit holds, moves no wait: it can neither reopen a stopped
    // transport nor cut a hold short. (Only one request is ever out now, so this is a guard, not a path.)
    if (circuit === 'stopped') return;
    if (permanent) { stopForGood(); return; } // which drops the queue
    // What waited behind the request is dropped when the circuit opens, so that its probe goes alone; a failure that only
    // pauses keeps it, and it goes once the pause is over (onAnswer, sendRestSoon), as after a refusal. Among it may be
    // the episode the page hid on, which a refused beacon kept for the page's return (the round-2 review's R8: a request
    // out that timed out in a hidden tab dropped it).
    if (circuit === 'open') { droppedCount += dropQueue(); pauseFor(retryAfterMs); return; }
    consecutiveFailures += 1; failureRun += 1;
    if (circuit === 'half-open') { droppedCount += dropQueue(); openCircuit(Math.min(circuitMaxMs, Math.max(circuitBaseMs, circuitWindowMs * 2)), retryAfterMs); return; }
    if (failureRun >= maxConsecutiveFailures) { droppedCount += dropQueue(); openCircuit(circuitBaseMs, retryAfterMs); return; }
    // The collector's Retry-After is the pause when it gives one (a 500 with Retry-After); else back off.
    if (retryAfterMs > 0) { pauseFor(retryAfterMs); return; }
    let r = 0;
    try { r = Math.min(1, Math.max(0, Number(random()) || 0)); } catch { /* r stays 0 */ }
    pauseFor(Math.min(backoffMaxMs, Math.round(backoffBaseMs * Math.pow(3, consecutiveFailures - 1) * (0.8 + 0.4 * r))));
  }

  function loadStoredReports() {
    const raw = safeStorageGet(storage, SKIP_LOG_STORAGE_KEY);
    if (!raw) return [];
    try { const parsed = JSON.parse(raw); return Array.isArray(parsed) ? parsed.slice(-maxEntries) : []; } catch { return []; }
  }

  function clearPersistTimer() {
    if (persistTimer !== null) { stopTimer(persistTimer); persistTimer = null; }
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
    persistTimer = startTimer(() => {
      persistTimer = null;
      if (!persistDirty) return;
      if (now() - getLastActivityAt() < persistIdleMs) { schedulePersist(getReports); return; }
      persistNow(getReports());
    }, delay);
  }

  const sinceInputAt = (t) => (lastInputAt === null ? null : Math.max(0, Math.round(t - lastInputAt)));

  /** What the transport has done this session, as the next episode it sends carries it (`tx`): 15 fields, v 1. */
  function transportStamp() {
    const t = now();
    let activityAt = t;
    try { const v = Number(getLastActivityAt()); if (Number.isFinite(v)) activityAt = v; } catch { /* as now */ }
    return {
      v: 1, sent: sentCount, refused: refusedCount, failed: failedCount, dropped: droppedCount, shed: shedCount,
      circuitOpenMs: heldMsReported(t), lastStatus, sample: sampleRate,
      sinceInputMs: sinceInputAt(t), sinceActivityMs: Math.max(0, Math.round(t - activityAt)),
      visible: isVisible(), focused: hasFocus(), online: readOnLine() !== false, auto,
    };
  }

  // The stamp goes on a shallow copy, so the entry the page keeps in its ring stays as it was made.
  const serialize = (entry) => JSON.stringify(entry && typeof entry === 'object' && !Array.isArray(entry) ? { ...entry, tx: transportStamp() } : entry);

  function onAnswer(res, n) {
    if (!res) { recordFailure(0, 0, 'empty-response', n); return; }
    const status = Number(res.status) || 0, retryAfterMs = parseRetryAfterMs(readHeader(res, 'Retry-After'));
    const ok = res.ok === true || (status >= 200 && status < 300);
    // The collector sets the rate on its 2xx and 429 answers only. Any other answer's header is a default it gave before
    // it decided (its 400 and 413), or comes from in front of it (a 503).
    const sampleHdr = ok || status === 429 ? readHeader(res, 'X-Telemetry-Sample').trim() : '';
    const nextSampleRate = sampleHdr !== '' ? Number(sampleHdr) : NaN;
    if (ok) { // the collector answered: a 202 says in its headers that it kept nothing, and when to come back
      if (status === 202) refusedCount += n; else sentCount += n;
      recordSuccess(status, retryAfterMs, nextSampleRate);
      try { if (res.body && typeof res.body.cancel === 'function') res.body.cancel().catch(() => {}); } catch {}
      sendRestSoon();
      return;
    }
    const refused = (status === 429 || status === 503) && retryAfterMs > 0;
    if (refused) recordRefusal(status, retryAfterMs, n);
    else if (status === 413) { lastStatus = 413; lastError = 'http-413'; droppedCount += n; pauseFor(retryAfterMs); } // too big: drop it, no failure
    else recordFailure(status, retryAfterMs, `http-${status}`, n, { permanent: PERMANENT_STATUSES.has(status) });
    applySample(nextSampleRate, retryAfterMs); // applySample says what a 0 does
    sendRestSoon(); // what waited behind the request, unless the circuit opened or it stopped (the queue is gone then)
  }

  // What waited behind a request goes 20 ms after its answer, unless the batch timer is due to take it; or, when the
  // answer paused sending, once the pause is over.
  function sendRestSoon() {
    if (inFlight > 0 || sendQueue.length === 0 || waitingForShow()) return;
    if (isTransportBlocked()) { flushWhenPauseEnds(); return; }
    if (deferredFlush || batchTimer === null) {
      if (batchTimer !== null) { stopTimer(batchTimer); batchTimer = null; }
      deferredFlush = false;
      batchTimer = startTimer(() => { batchTimer = null; flushSendQueue({ preferBeacon: false }); }, 20);
    }
  }

  // What waits in the queue while a pause holds sending goes once the pause is over, not at the next episode: at a
  // sample of 0 every new episode but a marker is left out while the queue holds one, so the probe would never go
  // (round 2's fuzzer, seed 50123: a queue held offline, then 'online' during a pause). Its timer takes the place of the
  // batch timer. A new episode during the pause is dropped alone and leaves the queue as it is (the round-2 review: an
  // episode about every 12 s on an active page, against pauses of 30 to 300 s, dropped the kept queue nearly always).
  // Should the wall clock have gone back, the timer fires inside the pause, and flushSendQueue sets it again.
  function flushWhenPauseEnds() {
    if (inFlight > 0 || sendQueue.length === 0 || waitingForShow() || !pauseAloneHolds()) return;
    if (batchTimer !== null) stopTimer(batchTimer);
    batchTimer = startTimer(() => { batchTimer = null; flushSendQueue({ preferBeacon: false }); }, backoffUntil - now());
  }

  // An episode the sample leaves out still gives what waits its turn, as any episode handed over does. Else a probe
  // held offline (the hour's, or the one at a sample of 0) would wait for 'online' or for the page to be shown again:
  // with the browser's flag stuck at false the first never comes, a page left in view never has the second, and every
  // later episode is left out before it could send it. It goes by fetch, whose answer carries the rate. A batch timer
  // or a request out sends what waits anyway.
  function sendWhatWaits() {
    if (sendQueue.length > 0 && inFlight === 0 && batchTimer === null) flushSendQueue({ preferBeacon: false });
  }

  function sendViaBeacon(body) {
    const beaconFn = typeof sendBeaconFn === 'function' ? sendBeaconFn : (typeof navigator !== 'undefined' && typeof navigator.sendBeacon === 'function' ? (u, b) => navigator.sendBeacon(u, b) : null);
    if (!beaconFn) return false;
    try { return !!beaconFn(endpoint, typeof Blob !== 'undefined' ? new Blob([body], { type: 'text/plain;charset=UTF-8' }) : body); }
    catch { return false; }
  }

  // One POST, the one request out. `hiding`: the page hiding started it, after a refused beacon. Every fetch carries the
  // timeout, so a request that never answers cannot hold the one-request rule for good.
  function startFetch(doFetch, body, n, hiding) {
    const gen = generation;
    // Sent while the browser says offline: the try a stuck flag gets. The wait for the next one starts here.
    const sentOffline = trustOnlineFlag && readOnLine() === false;
    if (sentOffline) offlineSince = now();
    let controller = null, timeoutTimer = null;
    if (requestTimeoutMs > 0 && typeof AbortController === 'function') {
      try {
        controller = new AbortController();
        timeoutTimer = startTimer(() => { try { controller.abort(); } catch {} }, requestTimeoutMs);
      } catch { controller = null; timeoutTimer = null; }
    }
    inFlight += 1; inFlightEpisodes += n;
    lastAskedAt = now(); // its answer carries the rate, so a session the sample leaves out asks again an hour on
    let pending;
    try {
      pending = doFetch(endpoint, {
        method: 'POST', mode: 'cors', keepalive: true, headers: { 'Content-Type': 'text/plain;charset=UTF-8' },
        body, ...(controller ? { signal: controller.signal } : {}),
      });
    } catch (err) { pending = Promise.reject(err); } // a fetch that throws at once must still free inFlight
    // Settled: false when setEndpoint or close() came first, and has counted these episodes already. Either way the one
    // request out is done, so what waited behind it goes on.
    const settle = () => {
      if (timeoutTimer !== null) stopTimer(timeoutTimer);
      inFlight = Math.max(0, inFlight - 1);
      if (gen !== generation) { sendRestSoon(); return false; }
      inFlightEpisodes = Math.max(0, inFlightEpisodes - n);
      return true;
    };
    Promise.resolve(pending).then((res) => {
      if (!settle()) return;
      if (sentOffline && readOnLine() === false) trustOnlineFlag = false; // answered while it still says offline
      onAnswer(res, n);
    }, (err) => {
      if (!settle()) return;
      // Lost as the page hid: the browser's keepalive quota or the page going is the likelier cause than the collector,
      // so the episodes are dropped and no wait moves (lastStatus 0, as for any network error). What waited behind it
      // goes on as after any answer (a page that says it is hidden keeps it for its return).
      if (hiding) { droppedCount += n; lastStatus = 0; lastError = 'keepalive-lost'; sendRestSoon(); return; }
      const offline = trustOnlineFlag && readOnLine() === false;
      recordFailure(0, 0, offline ? 'offline' : (err?.name === 'AbortError' ? 'timeout' : 'network-error'), n, { offline });
      if (!offline) sendRestSoon(); // offline, what waited waits for 'online'
    }).catch(() => {});
  }

  // Sends one request's worth. False only when the browser refused its beacon and nothing else may take it now: the
  // caller keeps it queued.
  function dispatchPayload(body, entryOrBatch, { preferBeacon = false } = {}) {
    const n = Array.isArray(entryOrBatch) ? entryOrBatch.length : 1;
    if (isTransportBlocked()) { droppedCount += n; return true; }
    if (typeof customSend === 'function') { try { customSend(endpoint, body, entryOrBatch); sentCount += n; } catch { failedCount += n; } return true; }
    try {
      const doFetch = typeof fetchFn === 'function' ? fetchFn : (typeof fetch === 'function' ? fetch : null);
      if (preferBeacon) {
        if (sendViaBeacon(body)) { sentCount += n; return true; }
        // Refused: the browser holds at most 64 KiB of keepalive bodies in flight, and the request out counts toward
        // it, so nothing goes beside that request. With none out, one keepalive fetch tries.
        if (!doFetch || inFlight > 0) return false;
        startFetch(doFetch, body, n, true);
        return true;
      }
      if (doFetch) {
        if (inFlight > 0) { droppedCount += n; return true; } // one request at a time
        startFetch(doFetch, body, n, false);
        return true;
      }
      if (sendViaBeacon(body)) { sentCount += n; return true; }
      droppedCount += n; // nothing here can send it
    } catch { droppedCount += n; } // never disturb rendering
    return true;
  }

  function flushSendQueue({ preferBeacon = false } = {}) {
    try {
      if (batchTimer !== null) { stopTimer(batchTimer); batchTimer = null; }
      if (sendQueue.length === 0) { deferredFlush = false; keptAtHide = false; return; }
      if (!preferBeacon && typeof customSend !== 'function' && inFlight > 0) {
        deferredFlush = true;
        if (!isTransportBlocked() && batchTimer === null) {
          batchTimer = startTimer(() => { batchTimer = null; flushSendQueue({ preferBeacon: false }); }, Math.min(250, Math.max(50, batchDelayMs || 100)));
        }
        return;
      }
      deferredFlush = false;
      // Inside a pause alone what waits stays for its end, even when the page hides or goes (close() counts it then).
      if (isTransportBlocked()) { if (pauseAloneHolds()) flushWhenPauseEnds(); else droppedCount += dropQueue(); return; }
      if (heldOffline()) return; // it waits for 'online'
      if (!preferBeacon && waitingForShow()) return; // it waits for the page to be shown
      // A fetch takes one batch; the rest goes after its answer. A beacon or customSend takes them all now, batch by
      // batch, until the browser refuses a beacon that nothing else may take: what is left then stays queued, and goes
      // once the page is shown again (or by beacon, should it hide again or go). A page that never comes back loses it,
      // uncounted.
      do {
        const batch = takeBatch();
        const taken = batch.length === 1 ? dispatchPayload(batch[0].json, batch[0].entry, { preferBeacon })
          : dispatchPayload(`{"episodes":[${batch.map((b) => b.json).join(',')}]}`, batch.map((b) => b.entry), { preferBeacon });
        if (!taken) { requeue(batch); keptAtHide = true; return; }
      } while (sendQueue.length > 0 && (preferBeacon || typeof customSend === 'function') && !isTransportBlocked());
      if (sendQueue.length === 0) keptAtHide = false;
    } catch { /* never disturb the page */ }
  }

  // No request carries more than batchMaxItems episodes, batchMaxBytes or batchMaxSwipes swipes (an episode past a
  // limit on its own goes alone), even when episodes piled up behind a slow request. The collector would store most of
  // a bigger one: past 10 episodes it keeps the newest 10 and cuts the older unread, past 48 swipes every episode with
  // the worst 48 swipes; it answers 413 and keeps none only for an episode of more than 24 swipes, two devices or more
  // than 64 KB (collector/src/ingest-guard.js, INGEST_CAPS, episodesToCut). Split, nothing is cut: every episode and
  // each of its swipes is kept.
  function takeBatch() {
    const maxItems = batchMaxItems >= 1 ? batchMaxItems : 1; // one at least, or the beacon loop would never end
    let take = 0, bytes = 0, swipes = 0;
    while (take < sendQueue.length && take < maxItems) {
      const item = sendQueue[take], add = item.json.length + 1, sw = swipeCount(item.entry);
      if (take > 0 && (bytes + add + 16 > batchMaxBytes || swipes + sw > batchMaxSwipes)) break;
      bytes += add; swipes += sw; take += 1;
    }
    sendQueueBytes = Math.max(0, sendQueueBytes - bytes);
    return sendQueue.splice(0, take);
  }

  function sendToCollector(entry, reason = 'auto') {
    try {
      if (isTransportBlocked()) {
        droppedCount += 1;
        if (!pauseAloneHolds()) droppedCount += dropQueue(); // inside a pause alone, what waited keeps its timer for the end
        return;
      }
      const preferBeacon = reason === 'hidden' || reason === 'pagehide';
      // Left out by the sample, unless it is the hour's probe. The probe needs a fetch, whose answer carries the rate, so
      // an episode the page hides on is never it: that one would go by beacon. The next episode is the probe then. Every
      // other episode the sample leaves out counts as shed.
      if (reason !== 'marker' && !inSample() && (preferBeacon || !sampleProbeDue())) { shedCount += 1; sendWhatWaits(); return; }
      let body;
      try { body = serialize(entry); } catch { body = undefined; }
      if (typeof body !== 'string') { droppedCount += 1; return; }
      // Offline, or behind what a refused beacon kept for the page's return (a beacon still tries): it waits with them.
      if (heldOffline() || (!preferBeacon && waitingForShow())) { holdInQueue(entry, body); return; }
      const immediate = batchDelayMs <= 0 || preferBeacon || reason === 'idle-sleep' || reason === 'marker' || reason === 'visit';
      if (immediate) {
        // Behind a queue, or a request already out, it joins the queue (takeBatch splits what is too big for one request).
        if (sendQueue.length > 0 || (!preferBeacon && inFlight > 0 && batchDelayMs > 0)) {
          sendQueue.push({ entry, json: body }); sendQueueBytes += body.length + 1;
          flushSendQueue({ preferBeacon }); return;
        }
        if (!dispatchPayload(body, entry, { preferBeacon })) { // a refused beacon, a request out: it waits for the page
          sendQueue.push({ entry, json: body }); sendQueueBytes += body.length + 1; keptAtHide = true;
        }
        return;
      }
      if (sendQueue.length > 0 && (sendQueueBytes + body.length + 32 > batchMaxBytes || sendQueue.length >= batchMaxItems)) flushSendQueue({ preferBeacon: false });
      sendQueue.push({ entry, json: body }); sendQueueBytes += body.length + 1;
      if (sendQueue.length >= batchMaxItems || sendQueueBytes >= batchMaxBytes) { flushSendQueue({ preferBeacon: false }); return; }
      if (batchTimer === null) batchTimer = startTimer(() => { batchTimer = null; flushSendQueue({ preferBeacon: false }); }, batchDelayMs);
    } catch { droppedCount += 1; } // never throw into the page's flush
  }

  function setEndpoint(url) {
    droppedCount += dropQueue();
    resetTransportHealth();
    endpoint = resolveEndpointSetting(typeof url === 'string' ? url.trim() : '');
    return endpoint;
  }

  return {
    loadStoredReports, persistNow, schedulePersist, isPersistDirty: () => persistDirty,
    flushSendQueue, sendToCollector, setEndpoint,
    getEndpoint: () => endpoint, hasExplicitEndpointParam: () => hasExplicitEndpointParam,
    getTransportState: () => {
      const t = now();
      return {
        endpoint, circuitOpen: circuit === 'open' || circuit === 'stopped', consecutiveFailures, backoffUntil, inFlight,
        droppedCount, sampleRate, lastStatus, lastError,
        circuit, circuitUntil, circuitWindowMs, sentCount, failedCount, shedCount, circuitOpenMs: heldMsReported(t),
        queued: sendQueue.length, sessionDraw, sampled: inSample(), online: readOnLine() !== false, auto,
        refusedCount, inFlightEpisodes, failureRun, sinceInputMs: sinceInputAt(t), lastAskedAt,
      };
    },
    close() {
      flushSendQueue({ preferBeacon: true }); clearPersistTimer(); clearCircuitTimer();
      // Nothing sends after this, so what is still held (offline, or kept by a refused beacon) and what is still out
      // count as dropped: the five counts then hold every episode handed over.
      droppedCount += dropQueue(); forgetInFlight();
      while (unlisten.length) unlisten.pop()();
    },
  };
}

/** Create DOM pointer/wheel/slider capture + batching controller for `createSkipLogger`. */
export function createGestureCaptureController({
  now, perfNow, cleanupFns, getEpisodeStartMs, getEpisodeStartPerfMs, getSync,
  snapshotFidelity, snapshotFluidStats, snapshotPaintState, getGhostWindowMax,
  readCurrentZoom, readCurrentGhostSerial, getWheelKind, noteActivity, noteInteractionStart,
  noteZoomSample, recordAction, recordEvent = null, noteNoopClick = null, pushTrace, getEventSeq = null, getJsErrorCount = null,
  getAddressHash = null, pushSwipe, getSwipeCount, getTierEventCount, samplePendingLatencies,
  sampleSwipeRuntime, finalizeOpenSwipe, setOpenSwipe, onMotionEnd,
} = {}) {
  let wheelBatch = null, wheelBatchTimer = null, slideBatch = null, slideBatchTimer = null, lastDragEndAt = -1e9;
  // The Jets can draw a frame after contact before the hand moves at all.
  // Start at the first nonzero movement sample (or the start of Play).
  // Keep the same trace object through an early lift so a later draw can fill it.
  let pendingCamera = null, lastCamera = null;
  function startCamera(op, stamp, trace = {}, seen = perfNow()) {
    const at = stamp > 0 && stamp <= seen ? stamp : seen;
    pendingCamera = { op, at, seen, trace };
    return trace;
  }
  function noteCameraFrame(px, turn = 0) {
    if (!pendingCamera || !(px > 0.1 || Math.abs(turn) > 1e-9)) return;
    const { op, at, seen, trace } = pendingCamera;
    pendingCamera = null;
    const firstFrameMs = round1(perfNow() - at), dispatchMs = round1(seen - at);
    // These two numbers survive the collector's trace filter. actualMs runs
    // through submission of the changed picture, not its arrival on screen.
    trace.actualMs = firstFrameMs;
    if (op !== 'play') trace.ms = dispatchMs;
    lastCamera = { op, firstFrameMs, dispatchMs, stepPx: px > 0 ? round1(px) : null };
  }
  let boundNoopWin = null, boundNoopHandler = null;
  const deadClickCleanups = new Set();

  function unbindWindowNoop() {
    if (boundNoopWin && boundNoopHandler && typeof boundNoopWin.removeEventListener === 'function') {
      try { boundNoopWin.removeEventListener('orbiflow:ui-noop', boundNoopHandler); } catch {}
    }
    boundNoopWin = null;
    boundNoopHandler = null;
  }

  function bindWindowNoop() {
    if (typeof noteNoopClick !== 'function') return;
    const win = typeof window !== 'undefined' ? window : null;
    if (!win || typeof win.addEventListener !== 'function') return;
    if (boundNoopWin === win) return;
    unbindWindowNoop();
    boundNoopWin = win;
    boundNoopHandler = (ev) => {
      const detail = ev && ev.detail && typeof ev.detail === 'object' ? ev.detail : {};
      noteNoopClick(detail);
    };
    win.addEventListener('orbiflow:ui-noop', boundNoopHandler);
    cleanupFns.push(unbindWindowNoop);
  }

  function captureStartCounters(st0, fid0) {
    return {
      startFrames: st0 ? (Number(st0.frames) || 0) : 0,
      startSkips: st0 ? (Number(st0.skips) || 0) : 0,
      startPops: fid0 ? (Number(fid0.pops) || 0) : 0,
      startTierEventsIdx: getTierEventCount(),
      startGhostSerial: readCurrentGhostSerial(),
      startGhostMax: Number(fid0?.ghost?.maxScore) || Number(fid0?.ghostMax) || 0,
      startGhostFrames: Number(fid0?.ghost?.ghostFrames) || 0,
      startHandoverWorst: (st0 && typeof st0.handoverMs === 'object' && st0.handoverMs !== null) ? (Number(st0.handoverMs.worst) || 0) : 0,
    };
  }

  function flushWheelBatch() {
    if (wheelBatchTimer !== null) { clearTimeout(wheelBatchTimer); wheelBatchTimer = null; }
    if (!wheelBatch) return;
    samplePendingLatencies();
    const b = wheelBatch; wheelBatch = null;
    if (b.dx === 0 && b.dy === 0) return;

    const st = getSync(), fid = snapshotFidelity();
    let gw = null, ghostMax = 0, ghostFrames = 0;
    if (b.startGhostSerial !== null && typeof getGhostWindowMax === 'function') {
      try {
        gw = getGhostWindowMax(b.startGhostSerial);
        ghostMax = Number(gw?.maxScore) || 0;
        ghostFrames = Math.max(0, Math.round(Number(gw?.ghostFrames) || 0));
      } catch { /* ignore */ }
    } else if (fid) {
      const gScore = Number(fid.ghost?.score) || 0, gMaxNow = Number(fid.ghost?.maxScore) || Number(fid.ghostMax) || 0;
      ghostMax = Math.max(gScore, gMaxNow > (b.startGhostMax || 0) ? gMaxNow : 0);
      ghostFrames = Math.max(0, Math.round((Number(fid.ghost?.ghostFrames) || 0) - (b.startGhostFrames || 0)));
    }
    b.ghostMax = ghostMax; b.ghostFrames = ghostFrames;
    const endZoom = readCurrentZoom();
    if (endZoom !== null) { b.endZoom = endZoom; noteZoomSample(endZoom); }
    if (!b.wheelKind && typeof getWheelKind === 'function') try { b.wheelKind = String(getWheelKind() || '').slice(0, 16); } catch {}
    const zoomed = Number.isFinite(b.startZoom) && Number.isFinite(b.endZoom) && Math.abs(b.endZoom - b.startZoom) > 1e-3;
    b.routed = zoomed || b.op === 'zoom' ? 'zoom' : 'pan';
    const epStartMs = getEpisodeStartMs(), epStartPerfMs = getEpisodeStartPerfMs();
    pushTrace(Object.assign(b.camera || {}, formatWheelStep(b, epStartMs)));

    const frames = Math.max(0, (st ? (Number(st.frames) || 0) : (b.startFrames || 0)) - (b.startFrames || 0));
    const skips = Math.max(0, (st ? (Number(st.skips) || 0) : (b.startSkips || 0)) - (b.startSkips || 0));
    const pops = Math.max(0, (fid ? (Number(fid.pops) || 0) : (b.startPops || 0)) - (b.startPops || 0));
    const tierChanges = Math.max(0, getTierEventCount() - (b.startTierEventsIdx || 0));

    if ((ghostMax >= 0.40 || skips > 0 || pops > 0) && getSwipeCount() < MAX_SWIPES_PER_EPISODE) {
      let handedMaxMs = 0;
      for (const ev of (Array.isArray(st?.events) ? st.events : [])) {
        if (ev && relMsFromEventTime(ev.at, epStartMs, epStartPerfMs) >= (b.startRelMs || 0)) {
          const hm = Number(ev.handedMs ?? ev.handoverMs ?? ev.lateMs ?? ev.ms ?? 0);
          if (Number.isFinite(hm) && hm > handedMaxMs) handedMaxMs = hm;
        }
      }
      if (frames > 0 && st && typeof st.handoverMs === 'object' && st.handoverMs !== null) {
        const wMs = Number(st.handoverMs.worst ?? 0);
        if (Number.isFinite(wMs) && wMs > (b.startHandoverWorst || 0) && wMs > handedMaxMs) handedMaxMs = wMs;
      }
      const dt = Math.max(0, Math.round(b.lastAt - b.t0));
      const dist = Math.hypot(b.dx / Math.max(1, b.rectW || 1), b.dy / Math.max(1, b.rectH || 1));
      const vPeakPx = Math.max(Number(gw?.scrollVelPx) || 0, dt > 0 ? Math.hypot(b.dx, b.dy) / (dt / 1000) : (b.maxDeltaPx || 0) * 60);
      pushSwipe(formatSwipeEntry({
        op: b.op, target: b.target, t: Math.max(0, Math.round(b.t0 - epStartMs)), dt,
        x0: round3(b.x), y0: round3(b.y), x1: round3(b.x), y1: round3(b.y), dist: round3(dist), pathLen: round3(dist),
        straightness: 1, angleDeg: Math.round(((Math.atan2(b.dy, b.dx) * 180 / Math.PI) + 360) % 360),
        dir: swipeDirFromDelta(b.dx, b.dy), flick: false, ptr: 'wheel', fingers: b.op === 'zoom' ? 2 : 1,
        vMean: dt > 0 ? round3(dist / (dt / 1000)) : 0, vRelease: 0,
        vPeakPx: round1(vPeakPx), stepMaxPx: round1(Math.max(Number(gw?.stepPx) || 0, b.maxDeltaPx || 0)), ghostMax, ghostFrames,
      }, {
        frames, skips, pops, tierChanges, coastMs: 0,
        firstFrameMs: b.firstFrameMs !== null ? b.firstFrameMs : (frames > 0 && handedMaxMs > 0 ? handedMaxMs : null),
        handedMaxMs, surrogate: false,
      }));
    }
  }

  function flushSlideBatch() {
    if (slideBatchTimer !== null) { clearTimeout(slideBatchTimer); slideBatchTimer = null; }
    if (!slideBatch) return;
    const b = slideBatch; slideBatch = null;
    pushTrace(formatSlideStep(b, getEpisodeStartMs()));
  }

  function attachGestureCapture({ patternEl = null, getPatternRect = null, surfaceEl = null, getSurfaceRect = null, cardsEl = null, isPainting = null } = {}) {
    bindWindowNoop();
    const activePointers = new Map();
    const lastSliderVal = typeof WeakMap !== 'undefined' ? new WeakMap() : null;

    const bindPointerTarget = (el, targetKind) => {
      if (!el || typeof el.addEventListener !== 'function') return;
      let cachedRect = null;
      // Share each renderer's bounds (including its scroll and resize
      // invalidations) instead of measuring the same canvas again.
      const sharedRect = targetKind === 'pattern' ? getPatternRect : getSurfaceRect;
      const getRect = sharedRect || (() => cachedRect || (cachedRect = typeof el.getBoundingClientRect === 'function'
        ? el.getBoundingClientRect() : { left: 0, top: 0, width: el.clientWidth || 1, height: el.clientHeight || 1 }));
      const invalidateRect = () => { cachedRect = null; };
      let resizeObserver = null;
      if (typeof ResizeObserver === 'function') { try { resizeObserver = new ResizeObserver(invalidateRect); resizeObserver.observe(el); } catch { resizeObserver = null; } }
      if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') window.addEventListener('resize', invalidateRect, { passive: true });

      const onDown = (ev) => {
        if (!ev) return;
        if (targetKind === 'pattern' && !activePointers.size) pendingCamera = null;
        flushWheelBatch(); flushSlideBatch();
        if (activePointers.size === 0) finalizeOpenSwipe(now());
        const rect = getRect(), w = Math.max(1, rect.width || el.clientWidth || 1), h = Math.max(1, rect.height || el.clientHeight || 1);
        const x0 = clamp01((ev.clientX - rect.left) / w), y0 = clamp01((ev.clientY - rect.top) / h);
        const op = targetKind === 'surface' ? 'surface-drag' : ((typeof isPainting === 'function' && isPainting()) ? 'paint' : 'drag');
        const t0 = now(), pt = perfNow(), st0 = getSync(), fid0 = snapshotFidelity(), fl0 = snapshotFluidStats();
        noteActivity(t0);
        const fingersNow = activePointers.size + 1;
        for (const existing of activePointers.values()) if (fingersNow > existing.maxFingers) existing.maxFingers = fingersNow;
        activePointers.set(ev.pointerId, {
          op, target: targetKind, t0, perfT0: pt, lastT: pt, tailT: pt, x0, y0, x1: x0, y1: y0, tailX: x0, tailY: y0,
          pathLen: 0, vPeakPx: 0, stepMaxPx: 0, maxFingers: fingersNow, moved: 0,
          ...captureStartCounters(st0, fid0),
          firstFrameMs: null, ghostMax: 0, ghostFrames: 0,
          surrogate: !!fl0?.swipeSurrogateActive, startSurrogateFrames: Number(fl0?.swipeSurrogateFrames) || 0,
          rect, ptr: ev.pointerType || 'mouse',
        });
        recordAction(op); noteInteractionStart(op);
      };
      const onMove = (ev) => {
        const p = activePointers.get(ev.pointerId);
        if (!p) return;
        noteActivity();
        const w = Math.max(1, p.rect.width || 1), h = Math.max(1, p.rect.height || 1);
        const nx = clamp01((ev.clientX - p.rect.left) / w), ny = clamp01((ev.clientY - p.rect.top) / h), pt = perfNow();
        const dxNorm = nx - p.x1, dyNorm = ny - p.y1;
        p.pathLen += Math.hypot(dxNorm, dyNorm);
        const stepPx = Math.hypot(dxNorm * w, dyNorm * h);
        if (p.op === 'drag' && stepPx > 0 && !p.camera && p.maxFingers === 1) {
          // Keep the first sample, but arm only once the hand has crossed the
          // tap tolerance in pattern-gestures.js. A pen can tremble in place.
          if (!p.moved) { p.firstMove = ev.timeStamp; p.firstSeen = pt; }
          if (p.ptr === 'pen') p.moved = Math.max(p.moved, Math.abs(nx - p.x0) * w + Math.abs(ny - p.y0) * h);
          else p.moved += Math.abs(dxNorm) * w + Math.abs(dyNorm) * h;
          if (p.moved > 5) p.camera = startCamera('drag', p.firstMove, {}, p.firstSeen);
        }
        if (stepPx > p.stepMaxPx) p.stepMaxPx = stepPx;
        if (pt > p.lastT) { const instVPx = stepPx / Math.max(0.004, (pt - p.lastT) / 1000); if (instVPx > p.vPeakPx) p.vPeakPx = instVPx; }
        if (activePointers.size > p.maxFingers) p.maxFingers = activePointers.size;
        sampleSwipeRuntime(p, pt);
        if (pt - p.tailT >= 60) { p.tailX = p.x1; p.tailY = p.y1; p.tailT = p.lastT; }
        p.x1 = nx; p.y1 = ny; p.lastT = pt;
      };
      const onUp = (ev) => {
        const p = activePointers.get(ev.pointerId);
        if (!p) return;
        activePointers.delete(ev.pointerId);
        const tNow = now(), ptNow = perfNow(), epStartMs = getEpisodeStartMs();
        noteActivity(tNow); sampleSwipeRuntime(p, ptNow);
        const dt = Math.max(0, Math.round(tNow - p.t0)), tailDt = Math.max(16, p.lastT - p.tailT);
        const tailDist = Math.hypot(p.x1 - p.tailX, p.y1 - p.tailY);
        const flick = tailDist > 0.025 && (tailDist / (tailDt / 1000)) > 0.35;
        const traceStep = { op: p.op, t: Math.max(0, Math.round(p.t0 - epStartMs)), dt, x0: round3(p.x0), y0: round3(p.y0), x1: round3(p.x1), y1: round3(p.y1), flick, ptr: p.ptr };
        if (p.op === 'paint') {
          const ps = snapshotPaintState(true);
          if (ps) { if (Number.isFinite(ps.radius)) traceStep.brushPx = ps.radius; if (ps.ink) traceStep.ink = ps.ink; }
        }
        if (ev.type === 'pointercancel' && pendingCamera?.trace === p.camera) pendingCamera = null;
        pushTrace(Object.assign(p.camera || {}, traceStep));
        const dx = p.x1 - p.x0, dy = p.y1 - p.y0, dist = Math.hypot(dx, dy), pathLen = Math.max(dist, p.pathLen);
        if (flick || dist >= 0.012 || pathLen >= 0.015) {
          lastDragEndAt = tNow;
          setOpenSwipe({
            op: p.op, target: p.target, t: Math.max(0, Math.round(p.t0 - epStartMs)), dt, upT: tNow,
            startT: p.t0, startRelMs: Math.max(0, Math.round(p.t0 - epStartMs)), startPerfT: p.perfT0,
            x0: round3(p.x0), y0: round3(p.y0), x1: round3(p.x1), y1: round3(p.y1),
            dist: round3(dist), pathLen: round3(pathLen), straightness: round3(pathLen > 1e-4 ? Math.min(1, dist / pathLen) : 1),
            angleDeg: Math.round(((Math.atan2(dy, dx) * 180 / Math.PI) + 360) % 360), dir: swipeDirFromDelta(dx, dy),
            flick, ptr: p.ptr, fingers: p.maxFingers || 1,
            vMean: dt > 0 ? round3(dist / (dt / 1000)) : 0, vRelease: round3(tailDist / (tailDt / 1000)),
            vPeakPx: round1(p.vPeakPx), stepMaxPx: round1(p.stepMaxPx),
            startFrames: p.startFrames, startSkips: p.startSkips, startPops: p.startPops, startTierEventsIdx: p.startTierEventsIdx,
            startGhostSerial: p.startGhostSerial, startGhostMax: p.startGhostMax, startGhostFrames: p.startGhostFrames,
            startHandoverWorst: p.startHandoverWorst, firstFrameMs: p.firstFrameMs, ghostMax: p.ghostMax, ghostFrames: p.ghostFrames,
            handedMaxMs: 0, surrogate: p.surrogate, startSurrogateFrames: p.startSurrogateFrames || 0,
          });
        }
        onMotionEnd();
      };
      const onWheel = (ev) => {
        if (!ev) return;
        flushSlideBatch();
        const tNow = now(); noteActivity(tNow);
        const op = (wheelIsPinch(ev) || wheelModHeld(ev, 'ctrl') || wheelModHeld(ev, 'meta')) ? 'zoom' : 'wheel';
        if (wheelBatch && (wheelBatch.op !== op || wheelBatch.target !== targetKind || tNow - wheelBatch.lastAt > 250)) flushWheelBatch();
        if (!wheelBatch) {
          const rect = getRect(), w = Math.max(1, rect.width || 1), h = Math.max(1, rect.height || 1);
          const st0 = getSync(), fid0 = snapshotFidelity(), z0 = readCurrentZoom();
          if (z0 !== null) noteZoomSample(z0);
          wheelBatch = {
            op, target: targetKind, t0: tNow, lastAt: tNow, startPerfT: perfNow(), firstFrameMs: null,
            events: 0, maxGapMs: 0, startRelMs: Math.max(0, Math.round(tNow - getEpisodeStartMs())),
            dx: 0, dy: 0, maxDeltaPx: 0, deltaMode: Number(ev.deltaMode) || 0,
            wheelKind: typeof getWheelKind === 'function' ? (() => { try { return String(getWheelKind() || '').slice(0, 16); } catch { return ''; } })() : '',
            startZoom: z0, endZoom: z0, rectW: w, rectH: h,
            x: clamp01((ev.clientX - rect.left) / w), y: clamp01((ev.clientY - rect.top) / h),
            ...captureStartCounters(st0, fid0),
          };
        }
        const evDx = Number(ev.deltaX) || 0, evDy = Number(ev.deltaY) || 0;
        if (wheelBatch.events > 0) { const gapMs = Math.max(0, tNow - wheelBatch.lastAt); if (gapMs > wheelBatch.maxGapMs) wheelBatch.maxGapMs = gapMs; }
        wheelBatch.events += 1; wheelBatch.dx += evDx; wheelBatch.dy += evDy;
        const evMode = Number(ev.deltaMode) || 0;
        if (evMode > (wheelBatch.deltaMode || 0)) wheelBatch.deltaMode = evMode;
        const dMag = Math.hypot(evDx, evDy);
        if (targetKind === 'pattern' && dMag > 0 && !wheelBatch.camera) wheelBatch.camera = startCamera(op, ev.timeStamp);
        if (dMag > wheelBatch.maxDeltaPx) wheelBatch.maxDeltaPx = dMag;
        wheelBatch.lastAt = tNow;
        samplePendingLatencies();
        if (wheelBatchTimer !== null) clearTimeout(wheelBatchTimer);
        wheelBatchTimer = setTimeout(() => { flushWheelBatch(); }, 260);
        if (wheelBatchTimer && typeof wheelBatchTimer.unref === 'function') wheelBatchTimer.unref();
        recordAction(op); noteInteractionStart(op); onMotionEnd();
      };

      el.addEventListener('pointerdown', onDown, { passive: true });
      el.addEventListener('pointermove', onMove, { passive: true });
      el.addEventListener('pointerup', onUp, { passive: true });
      el.addEventListener('pointercancel', onUp, { passive: true });
      el.addEventListener('wheel', onWheel, { passive: true });
      cleanupFns.push(() => {
        if (resizeObserver) { try { resizeObserver.disconnect(); } catch {} resizeObserver = null; }
        if (typeof window !== 'undefined' && typeof window.removeEventListener === 'function') window.removeEventListener('resize', invalidateRect);
        el.removeEventListener('pointerdown', onDown); el.removeEventListener('pointermove', onMove);
        el.removeEventListener('pointerup', onUp); el.removeEventListener('pointercancel', onUp); el.removeEventListener('wheel', onWheel);
      });
    };

    bindPointerTarget(patternEl, 'pattern');
    bindPointerTarget(surfaceEl, 'surface');

    if (cardsEl && typeof cardsEl.addEventListener === 'function') {
      const onInput = (ev) => {
        const input = ev?.target;
        if (!input || input.tagName !== 'INPUT' || input.type !== 'range') return;
        flushWheelBatch();
        const tNow = now(), idStr = String(input.id || ''), card = input.closest?.('.card');
        const cutId = card?.dataset?.cut ? String(card.dataset.cut) : idStr.replace(/^(?:len|tw)/, '');
        const param = idStr.startsWith('tw') ? 'tw' : 'len', val = Number(input.value);
        if (!Number.isFinite(val)) return;
        if (slideBatch && (slideBatch.cutId !== cutId || slideBatch.param !== param || tNow - slideBatch.lastAt > 350)) flushSlideBatch();
        if (!slideBatch) {
          const defVal = Number(input.defaultValue);
          const from = lastSliderVal?.has(input) ? lastSliderVal.get(input) : (Number.isFinite(defVal) ? defVal : val);
          slideBatch = { op: 'slide', t0: tNow, lastAt: tNow, cutId, param, from, to: val };
        } else { slideBatch.to = val; slideBatch.lastAt = tNow; }
        lastSliderVal?.set(input, val);
        if (slideBatchTimer !== null) clearTimeout(slideBatchTimer);
        slideBatchTimer = setTimeout(() => { flushSlideBatch(); }, 360);
        recordAction('slide'); onMotionEnd();
      };
      const onChange = (ev) => {
        const input = ev?.target;
        if (!input || input.tagName !== 'INPUT' || input.type !== 'range') return;
        const val = Number(input.value);
        if (lastSliderVal && Number.isFinite(val)) lastSliderVal.set(input, val);
        flushSlideBatch(); onMotionEnd();
      };
      cardsEl.addEventListener('input', onInput, { passive: true });
      cardsEl.addEventListener('change', onChange, { passive: true });
      cleanupFns.push(() => { cardsEl.removeEventListener('input', onInput); cardsEl.removeEventListener('change', onChange); });
    }

    if (typeof document !== 'undefined' && typeof document.addEventListener === 'function' && typeof MutationObserver === 'function' && typeof recordEvent === 'function') {
      let lastLiveClick = { btn: null, at: -1e9 };
      const isCatalogOpenNow = () => {
        try {
          const dlg = typeof document.getElementById === 'function' ? document.getElementById('famous') : null;
          return !!(dlg && (dlg.open || (typeof dlg.hasAttribute === 'function' && dlg.hasAttribute('open'))));
        } catch { return false; }
      };
      const classifyEvalControl = (btn, rawLabel) => {
        const id = String(btn.id || '');
        if (id === 'unf-fold' || id === 'unf-next') return { op: 'unfold-step', detail: { id, label: btn.dataset?.state || rawLabel } };
        if (id === 'zip-back' || id === 'zip-next') return { op: 'zip-step', detail: { id, dir: id === 'zip-back' ? -1 : 1 } };
        if (id === 'cut') return { op: 'cut', detail: { id, label: rawLabel } };
        if (id === 'reset2' || id === 'reset3' || id === 'startover') return { op: 'reset', detail: { id, label: rawLabel } };
        if (id === 'print-tc' || btn.closest?.('#tc-pop')) return { op: 'tc', detail: { ...(id ? { id } : {}), label: rawLabel } };
        if (btn.closest?.('#path-pop')) return { op: 'play-path', detail: { ...(id ? { id } : {}), label: rawLabel } };
        return null;
      };
      const onClickCapture = (ev) => {
        const btn = ev?.target?.closest?.('button, [role="button"]');
        if (!btn || ev.defaultPrevented || btn.disabled || btn.getAttribute?.('aria-disabled') === 'true' || btn.isConnected === false) return;
        if (now() - lastDragEndAt < 120) return;
        const clickT = now();
        const seq0 = getEventSeq ? getEventSeq() : 0, hash0 = getAddressHash ? getAddressHash() : '', err0 = getJsErrorCount ? getJsErrorCount() : 0;
        const rawLabel = (btn.id ? String(btn.id) : (btn.getAttribute?.('data-action') || btn.getAttribute?.('aria-label') || '') || String(btn.textContent || '')).trim().slice(0, 32);
        let mutCount = 0, obs = null;
        const rootNode = document.body || document.documentElement;
        if (!rootNode) return;
        try { obs = new MutationObserver(() => { mutCount++; lastLiveClick = { btn, at: now() }; }); obs.observe(rootNode, { subtree: true, childList: true, attributes: true, characterData: true }); } catch { return; }
        let postClickTimer = null, timerId = null;
        const cancelDeadClick = () => {
          if (postClickTimer !== null) { clearTimeout(postClickTimer); postClickTimer = null; }
          if (timerId !== null) { clearTimeout(timerId); timerId = null; }
          if (obs) { try { obs.disconnect(); } catch {} obs = null; }
          deadClickCleanups.delete(cancelDeadClick);
        };
        postClickTimer = setTimeout(() => {
          postClickTimer = null;
          const seqChanged = (getEventSeq ? getEventSeq() : seq0) !== seq0;
          const hashChanged = (getAddressHash ? getAddressHash() : hash0) !== hash0;
          const acted = mutCount > 0 || seqChanged || hashChanged;
          if (acted) {
            lastLiveClick = { btn, at: now() };
            if (!seqChanged && !ev.defaultPrevented) {
              const evalStep = classifyEvalControl(btn, rawLabel);
              if (evalStep) recordEvent(evalStep.op, evalStep.detail);
            }
          }
        }, 0);
        if (postClickTimer && typeof postClickTimer.unref === 'function') postClickTimer.unref();
        timerId = setTimeout(() => {
          timerId = null;
          if (postClickTimer !== null) { clearTimeout(postClickTimer); postClickTimer = null; }
          if (obs) { try { obs.disconnect(); } catch {} obs = null; }
          deadClickCleanups.delete(cancelDeadClick);
          if (ev.defaultPrevented) return;
          const seqNow = getEventSeq ? getEventSeq() : seq0;
          const hashNow = getAddressHash ? getAddressHash() : hash0;
          const errNow = getJsErrorCount ? getJsErrorCount() : err0;
          const acted = mutCount > 0 || seqNow !== seq0 || hashNow !== hash0 || errNow !== err0;
          if (acted) { lastLiveClick = { btn, at: now() }; return; }
          if (btn === lastLiveClick.btn && (now() - lastLiveClick.at) < 500) return;
          if (btn.id === 'famous-key' && (isCatalogOpenNow() || (now() - clickT) < 500 && lastLiveClick.btn === btn)) return;
          recordEvent('dead-click', { id: String(btn.id || '').slice(0, 32), label: rawLabel });
        }, 280);
        if (timerId && typeof timerId.unref === 'function') timerId.unref();
        deadClickCleanups.add(cancelDeadClick);
      };
      document.addEventListener('click', onClickCapture, { capture: true, passive: true });
      cleanupFns.push(() => { document.removeEventListener('click', onClickCapture, { capture: true }); for (const fn of [...deadClickCleanups]) fn(); });

      // Capture Unfold / Zip timeline scrub range inputs cleanly
      let scrubBatch = null, scrubTimer = null;
      const flushScrub = () => {
        if (scrubTimer !== null) { clearTimeout(scrubTimer); scrubTimer = null; }
        if (!scrubBatch) return;
        const b = scrubBatch; scrubBatch = null;
        if (Math.abs(b.to - b.from) > 1e-4) recordEvent(b.op, { from: b.from, to: b.to, dt: Math.max(0, Math.round(b.lastAt - b.t0)) });
      };
      const onDocInput = (ev) => {
        const el = ev?.target;
        if (!el || el.tagName !== 'INPUT' || el.type !== 'range') return;
        const id = el.id;
        if (id !== 'unf-range' && id !== 'zip-range') return;
        const op = id === 'unf-range' ? 'unfold-scrub' : 'zip-scrub';
        const val = Number(el.value);
        if (!Number.isFinite(val)) return;
        const tNow = now();
        if (scrubBatch && (scrubBatch.op !== op || tNow - scrubBatch.lastAt > 360)) flushScrub();
        if (!scrubBatch) {
          const prev = lastSliderVal?.has(el) ? lastSliderVal.get(el) : (Number.isFinite(Number(el.defaultValue)) ? Number(el.defaultValue) : val);
          scrubBatch = { op, t0: tNow, lastAt: tNow, from: prev, to: val };
        } else { scrubBatch.to = val; scrubBatch.lastAt = tNow; }
        lastSliderVal?.set(el, val);
        if (scrubTimer !== null) clearTimeout(scrubTimer);
        scrubTimer = setTimeout(flushScrub, 360);
        if (scrubTimer && typeof scrubTimer.unref === 'function') scrubTimer.unref();
      };
      document.addEventListener('input', onDocInput, { passive: true });
      cleanupFns.push(() => { document.removeEventListener('input', onDocInput); if (scrubTimer !== null) { clearTimeout(scrubTimer); scrubTimer = null; } scrubBatch = null; });
    }

    return () => { while (cleanupFns.length) try { cleanupFns.pop()(); } catch {} };
  }

  return {
    attachGestureCapture, bindWindowNoop, flushWheelBatch, flushSlideBatch,
    startCamera, noteCameraFrame,
    resetCameraStart() { pendingCamera = lastCamera = null; },
    cameraStart: () => lastCamera && { ...lastCamera },
    hasPendingWheel: () => Boolean(wheelBatch),
    hasPendingSlide: () => Boolean(slideBatch),
    isWheelRecentlyActive: (tNow) => Boolean(wheelBatch && tNow - wheelBatch.lastAt < 120),
    sampleWheelLatency(framesNow, ptNow) {
      if (wheelBatch && wheelBatch.firstFrameMs === null && framesNow > wheelBatch.startFrames) wheelBatch.firstFrameMs = Math.max(0, ptNow - wheelBatch.startPerfT);
    },
    close() {
      unbindWindowNoop();
      if (wheelBatchTimer !== null) { clearTimeout(wheelBatchTimer); wheelBatchTimer = null; }
      if (slideBatchTimer !== null) { clearTimeout(slideBatchTimer); slideBatchTimer = null; }
      for (const fn of [...deadClickCleanups]) fn();
    },
  };
}

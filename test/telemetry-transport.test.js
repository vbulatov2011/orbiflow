// The page's transport to the collector (`createTelemetryTransport`, src/skip-log-capture.js).
//
// His ask, Sat 12 Dec 2026: "make sure it doesn't get overloaded if I have a few dozen people using it, or that I have
// graceful fallback." The audit found that one tab went quiet for the rest of its life after about four minutes of
// outage or of being offline, and that nothing it lost reached the collector. So the transport now:
//  - recovers by itself, through a timed circuit (15, 30, then 60 minutes at most), which 'online' cuts short, and the
//    page shown only once the wait is overdue;
//  - waits while the browser is offline: a request lost then counts its episodes as failed, but it opens no circuit and
//    moves no back-off;
//  - takes 429 and 503 with Retry-After as a refusal: a pause, never a failure, never the circuit;
//  - keeps what waits in the queue through a pause (a Retry-After, or the back-off after a failure) and sends it once
//    the pause is over; an episode that comes inside the pause is dropped alone, and the circuit opening drops the queue;
//  - samples whole sessions, and takes a sample of 0 with Retry-After as a pause that ends in one probe (only a 0 alone
//    stops it, as 401, 403, 404, 405 and 410 do); a session a sample between 0 and 1 leaves out still sends one episode
//    alone an hour after its last fetch, never the one the page hides on, so that a rate raised since takes it back in,
//    and an episode it leaves out lets what waits go, but not what waits for the page to be shown;
//  - puts no fetch beside the request out when the browser refuses a beacon as the page hides;
//  - stamps every episode it sends with what it stored, had refused, lost, left out and held, and how long ago a person
//    last pressed, dragged, scrolled, typed, or pinched or twisted on a Mac's trackpad in Safari (`tx`, contract A of
//    round 2 of the audit).
//
// Everything here runs on a clock, timers, a collector and page globals of the test's own: no network, no real timers.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createTelemetryTransport } from '../src/skip-log-capture.js';

const EP = 'https://fn-telemetry.test/api/ingest';
const MIN = 60_000;

let epSeq = 0;
const ep = (extra = {}) => ({ id: ++epSeq, reason: 'burst', skips: 1, ...extra });

function memoryStorage() {
  const m = new Map();
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => { m.set(k, String(v)); }, removeItem: (k) => { m.delete(k); } };
}

const episodesOf = (body) => { const o = JSON.parse(body); return Array.isArray(o.episodes) ? o.episodes : [o]; };
const answer = (spec) => { const [status, headers = {}] = Array.isArray(spec) ? spec : [spec]; return new Response(null, { status, headers }); };

/**
 * A page in a box. `clock` is the time, and timers fire on it as `advance` moves it. The collector answers each
 * request with the next item of `answers`: a status, [status, headers], 'hang' (the test answers it by hand) or an
 * Error (a network error). It answers 200 when `answers` is empty. The browser takes a beacon while `beaconOk` says so.
 * `lastInputAt` is the skip log's activity clock (getLastActivityAt); a person's input is `win.fire('pointerdown')`.
 */
function makeWorld({ onLine = true, visibilityState = 'visible', focused = true, webdriver = false,
  userAgent = 'Mozilla/5.0 (iPad; CPU OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/131.0 Mobile/15E148 Safari/604.1' } = {}) {
  const w = { clock: 10_000_000, lastInputAt: 10_000_000, focused, requests: [], beacons: [], answers: [], beaconOk: () => true };
  const timers = new Map();
  let nextTimer = 1;
  w.setTimer = (fn, ms) => { const id = nextTimer++; timers.set(id, { at: w.clock + Math.max(0, Number(ms) || 0), fn }); return id; };
  w.clearTimer = (id) => { timers.delete(id); };
  w.timerCount = () => timers.size;
  w.settle = async () => { for (let i = 0; i < 20; i++) await Promise.resolve(); };
  w.advance = async (ms) => {
    await w.settle(); // as an event loop does: promises already resolved run before the next timer
    const end = w.clock + ms;
    for (;;) {
      let due = null;
      for (const [id, t] of timers) if (t.at <= end && (!due || t.at < due.t.at || (t.at === due.t.at && id < due.id))) due = { id, t };
      if (!due) break;
      timers.delete(due.id);
      w.clock = Math.max(w.clock, due.t.at);
      due.t.fn();
      await w.settle();
    }
    w.clock = end;
    await w.settle();
  };
  // The device sets its clock back: a timer runs on the steady clock, so it still fires when it was due, which on the
  // wall clock is that much earlier.
  w.stepClockBack = (ms) => { w.clock -= ms; for (const t of timers.values()) t.at -= ms; };
  const eventTarget = (obj) => {
    const map = new Map(), options = new Map();
    obj.addEventListener = (type, fn, opts) => { if (!map.has(type)) map.set(type, new Set()); map.get(type).add(fn); options.set(type, opts); };
    obj.removeEventListener = (type, fn) => { map.get(type)?.delete(fn); };
    obj.fire = (type, fields = {}) => { for (const fn of [...(map.get(type) || [])]) fn({ type, ...fields }); };
    obj.listenerCount = (type) => map.get(type)?.size || 0;
    obj.optionsOf = (type) => options.get(type);
    return obj;
  };
  w.nav = { onLine, webdriver, userAgent };
  w.doc = eventTarget({ visibilityState, hasFocus: () => w.focused });
  w.win = eventTarget({});
  w.fetchFn = (url, init) => {
    const req = { url, init, body: init.body, episodes: episodesOf(init.body), done: false };
    w.requests.push(req);
    const next = w.answers.length ? w.answers.shift() : 200;
    return new Promise((resolve, reject) => {
      req.resolve = (r) => { req.done = true; resolve(r); };
      req.reject = (e) => { req.done = true; reject(e); };
      init.signal?.addEventListener('abort', () => req.reject(Object.assign(new Error('The operation was aborted.'), { name: 'AbortError' })), { once: true });
      if (next === 'hang') return;
      if (next instanceof Error) { req.reject(next); return; }
      req.resolve(answer(next));
    });
  };
  w.sendBeaconFn = (url, data) => { const ok = !!w.beaconOk(data); w.beacons.push({ url, data, ok }); return ok; };
  w.out = () => w.requests.filter((r) => !r.done);
  w.lastTx = () => { const eps = w.requests[w.requests.length - 1].episodes; return eps[eps.length - 1].tx; };
  return w;
}

// The five counts of contract A: every episode handed over lands in one of them, or is queued or out.
const counted = (s) => s.sentCount + s.refusedCount + s.failedCount + s.droppedCount + s.shedCount;
// The input the transport listens for; gesturestart and gesturechange are Safari's pinch and twist on a Mac's trackpad.
const INPUT_TYPES = ['pointerdown', 'pointermove', 'wheel', 'keydown', 'touchstart', 'gesturestart', 'gesturechange'];

function makeTransport(w, opts = {}) {
  return createTelemetryTransport({
    storage: memoryStorage(), searchStr: `?skiplog=${EP}`, hostname: 'yaroslavvb.github.io',
    now: () => w.clock, getLastActivityAt: () => w.lastInputAt,
    fetchFn: w.fetchFn, sendBeaconFn: w.sendBeaconFn, setTimer: w.setTimer, clearTimer: w.clearTimer,
    win: w.win, doc: w.doc, nav: w.nav, random: () => 0.5, batchDelayMs: 0,
    ...opts,
  });
}

/** One episode per scripted answer, each sent once the pause or the circuit's wait before it is over. */
async function sendThrough(w, t, answers) {
  for (const a of answers) {
    const s = t.getTransportState();
    const wait = Math.max(s.backoffUntil, s.circuitUntil) - w.clock;
    if (wait > 0) await w.advance(wait);
    w.answers.push(a);
    t.sendToCollector(ep(), 'visit');
    await w.settle();
  }
}
// With random() at 0.5 the back-off has no jitter: the pauses are 60 s and 180 s, and the third failure opens it.
const openTheCircuit = (w, t, status = 500) => sendThrough(w, t, [status, status, status]);

test('batching: five episodes, or 28 KB, make one request; a lone episode waits out the delay', async () => {
  const w = makeWorld();
  const t = makeTransport(w, { batchDelayMs: 15_000 });
  for (let i = 1; i <= 4; i++) t.sendToCollector({ id: i }, 'burst');
  await w.advance(14_000);
  assert.equal(w.requests.length, 0, 'four episodes wait for a fifth or for the delay');
  t.sendToCollector({ id: 5 }, 'burst');
  await w.settle();
  assert.equal(w.requests.length, 1);
  assert.deepEqual(w.requests[0].episodes.map((e) => e.id), [1, 2, 3, 4, 5]);
  assert.match(w.requests[0].body, /^\{"episodes":\[/);
  const { init } = w.requests[0];
  assert.deepEqual([init.method, init.mode, init.keepalive, init.headers['Content-Type']], ['POST', 'cors', true, 'text/plain;charset=UTF-8']);

  t.sendToCollector({ id: 6 }, 'burst');
  await w.advance(14_999);
  assert.equal(w.requests.length, 1);
  await w.advance(1);
  assert.equal(w.requests.length, 2, 'the delay sends a batch of one');
  assert.equal(JSON.parse(w.requests[1].body).id, 6, 'one episode goes as itself, not as a batch');
  t.close();

  // Bytes: a limit that holds two of these episodes and not three.
  const probe = makeWorld();
  let oneBody = '';
  const measure = makeTransport(probe, { customSend: (_u, body) => { oneBody = body; } });
  measure.sendToCollector({ id: 1, pad: 'x'.repeat(400) }, 'burst');
  measure.close();
  const w2 = makeWorld();
  const limit = 2 * oneBody.length + 100;
  const t2 = makeTransport(w2, { batchDelayMs: 15_000, batchMaxBytes: limit });
  for (let i = 1; i <= 3; i++) t2.sendToCollector({ id: i, pad: 'x'.repeat(400) }, 'burst');
  await w2.settle();
  assert.equal(w2.requests.length, 1, 'the third episode would pass the limit, so the first two go');
  assert.deepEqual(w2.requests[0].episodes.map((e) => e.id), [1, 2]);
  assert.ok(w2.requests[0].body.length <= limit);
  t2.close();
});

test('the page hiding sends the queue and its last episode by beacon, not by fetch', async () => {
  const w = makeWorld();
  const t = makeTransport(w, { batchDelayMs: 15_000 });
  t.sendToCollector({ id: 1 }, 'burst');
  t.sendToCollector({ id: 2 }, 'burst');
  t.sendToCollector({ id: 3 }, 'hidden');
  assert.equal(w.requests.length, 0);
  assert.equal(w.beacons.length, 1);
  assert.equal(w.beacons[0].url, EP);
  assert.equal(w.beacons[0].data.type, 'text/plain;charset=utf-8');
  assert.deepEqual(episodesOf(await w.beacons[0].data.text()).map((e) => e.id), [1, 2, 3]);
  t.sendToCollector({ id: 4 }, 'pagehide');
  assert.equal(w.beacons.length, 2);
  t.sendToCollector({ id: 5 }, 'burst');
  t.close();
  assert.equal(w.beacons.length, 3, 'close() beacons what is still queued');
  assert.equal(t.getTransportState().sentCount, 5);
  assert.equal(w.requests.length, 0);
});

// The collector stores most of a request past its caps (collector/src/ingest-guard.js, INGEST_CAPS, episodesToCut):
// past 10 episodes it keeps the newest 10 and cuts the older unread, past 48 swipes every episode with the worst 48
// swipes; a 413, which keeps none of it, is only for an episode of more than 24 swipes, two devices or more than
// 64 KB. The page still splits what piled up, so that nothing is cut: every episode and each of its swipes is kept.
// Before this audit's page, episodes that came while a request was out were sent together after it, however many there
// were, and one too big for the queue was sent beside it and lost to the one-request rule.
const swiped = (n, extra = {}) => ep({ swipes: Array.from({ length: n }, (_, i) => ({ dir: 'vert', i })), ...extra });

test('episodes that pile up behind a slow request go after it in requests of at most 5 episodes and 48 swipes', async () => {
  const w = makeWorld();
  const t = makeTransport(w, { batchDelayMs: 15_000 });
  w.answers.push('hang');
  const first = ep();
  t.sendToCollector(first, 'visit');
  const piled = [swiped(24), swiped(24), swiped(24)];
  for (let i = 0; i < 9; i++) piled.push(ep());
  piled.forEach((e, i) => t.sendToCollector(e, i % 2 ? 'marker' : 'visit'));
  await w.advance(5_000);
  assert.equal(w.requests.length, 1, 'nothing goes while the first request is out');
  assert.equal(t.getTransportState().queued, 12);

  w.requests[0].resolve(answer(200));
  await w.advance(1_000);
  const ids = w.requests.slice(1).map((r) => r.episodes.map((e) => e.id));
  assert.deepEqual(ids, [piled.slice(0, 2), piled.slice(2, 7), piled.slice(7)].map((g) => g.map((e) => e.id)),
    'two episodes of 24 swipes fill a request; a third waits for the next');
  for (const r of w.requests) {
    assert.ok(r.episodes.length <= 5);
    assert.ok(r.episodes.reduce((n, e) => n + (e.swipes?.length || 0), 0) <= 48);
  }
  const s = t.getTransportState();
  assert.deepEqual([s.sentCount, s.droppedCount, s.failedCount, s.queued], [13, 0, 0, 0]);
  t.close();
});

test('an episode too big to join the queue waits its turn behind a request in flight instead of being lost', async () => {
  const probe = makeWorld();
  let oneBody = '';
  const measure = makeTransport(probe, { customSend: (_u, body) => { oneBody = body; } });
  measure.sendToCollector({ id: 1, pad: 'x'.repeat(400) }, 'visit');
  measure.close();
  const limit = 2 * oneBody.length + 100; // two of these episodes fit in a request, three do not

  const w = makeWorld();
  const t = makeTransport(w, { batchDelayMs: 15_000, batchMaxBytes: limit });
  w.answers.push('hang');
  t.sendToCollector({ id: 1, pad: 'x'.repeat(400) }, 'visit');
  for (let id = 2; id <= 6; id++) t.sendToCollector({ id, pad: 'x'.repeat(400) }, 'visit');
  await w.settle();
  w.requests[0].resolve(answer(200));
  await w.advance(1_000);
  assert.deepEqual(w.requests.map((r) => r.episodes.map((e) => e.id)), [[1], [2, 3], [4, 5], [6]]);
  for (const r of w.requests) assert.ok(r.body.length <= limit, `${r.body.length} <= ${limit}`);
  const s = t.getTransportState();
  assert.deepEqual([s.sentCount, s.droppedCount], [6, 0]);
  t.close();
});

test('a 413 on one piece of a long queue drops that piece only; the rest goes 20 ms later', async () => {
  const w = makeWorld();
  const t = makeTransport(w, { batchDelayMs: 15_000 });
  w.answers.push('hang', 413);
  t.sendToCollector(ep(), 'visit');
  for (let i = 0; i < 7; i++) t.sendToCollector(ep(), 'visit');
  await w.settle();
  w.requests[0].resolve(answer(200));
  await w.advance(25);
  assert.deepEqual(w.requests.map((r) => r.episodes.length), [1, 5], 'the first five go after the first answer, and get a 413');
  await w.advance(25);
  assert.deepEqual(w.requests.map((r) => r.episodes.length), [1, 5, 2], 'the two behind them follow, with no new episode to start them');
  const s = t.getTransportState();
  assert.deepEqual([s.sentCount, s.droppedCount, s.failedCount, s.consecutiveFailures, s.queued], [3, 5, 0, 0, 0]);
  t.close();
});

test('the page hiding beacons a long queue in pieces the collector takes, and a limit below one still sends', async () => {
  const w = makeWorld();
  const t = makeTransport(w, { batchDelayMs: 15_000 });
  w.answers.push('hang');
  t.sendToCollector(ep(), 'visit');
  const piled = [swiped(24), swiped(24), swiped(24)];
  for (let i = 0; i < 8; i++) piled.push(ep());
  for (const e of piled) t.sendToCollector(e, 'burst');
  const last = ep();
  t.sendToCollector(last, 'hidden');
  const beaconed = await Promise.all(w.beacons.map(async (b) => episodesOf(await b.data.text()).map((e) => e.id)));
  assert.deepEqual(beaconed, [piled.slice(0, 2), piled.slice(2, 7), [...piled.slice(7), last]].map((g) => g.map((e) => e.id)));
  assert.equal(w.requests.length, 1, 'no fetch beside the beacons');
  assert.deepEqual([t.getTransportState().sentCount, t.getTransportState().queued], [12, 0]);
  t.close();

  // batchMaxItems below one: each episode goes alone, and the beacon loop ends.
  const w2 = makeWorld();
  const t2 = makeTransport(w2, { batchDelayMs: 15_000, batchMaxItems: 0 });
  w2.answers.push('hang');
  t2.sendToCollector(ep(), 'visit');
  for (let i = 0; i < 3; i++) t2.sendToCollector(ep(), 'burst');
  t2.sendToCollector(ep(), 'hidden');
  assert.equal(w2.beacons.length, 4);
  assert.equal(t2.getTransportState().sentCount, 4);
  t2.close();
});

test('a 413 drops that batch and counts no failure', async () => {
  const w = makeWorld();
  const t = makeTransport(w);
  w.answers.push(413);
  t.sendToCollector(ep(), 'visit');
  await w.settle();
  const s = t.getTransportState();
  assert.deepEqual([s.lastStatus, s.lastError, s.droppedCount, s.failedCount, s.consecutiveFailures, s.circuit, s.backoffUntil],
    [413, 'http-413', 1, 0, 0, 'closed', 0]);
  t.sendToCollector(ep(), 'visit');
  await w.settle();
  assert.equal(w.requests.length, 2, 'the next episode goes at once');
  assert.equal(t.getTransportState().sentCount, 1);
  t.close();
});

test('401, 403, 404, 405 and 410 stop it for good: no timer, no "online", no page shown reopens it; setEndpoint does', async () => {
  for (const status of [401, 403, 404, 405, 410]) {
    const w = makeWorld();
    const t = makeTransport(w);
    w.answers.push(status);
    t.sendToCollector(ep(), 'visit');
    await w.settle();
    const s = t.getTransportState();
    assert.deepEqual([s.circuit, s.circuitOpen, s.lastError, s.failedCount], ['stopped', true, `http-${status}`, 1], String(status));
    assert.equal(w.timerCount(), 0, `${status}: no timer waits to reopen it`);
    await w.advance(3 * 60 * MIN);
    w.win.fire('online');
    w.doc.fire('visibilitychange');
    t.sendToCollector(ep(), 'burst');
    t.sendToCollector(ep(), 'hidden');
    await w.settle();
    assert.equal(w.requests.length, 1, String(status));
    assert.equal(w.beacons.length, 0, String(status));
    assert.equal(t.getTransportState().droppedCount, 2, String(status));
    t.setEndpoint(EP);
    t.sendToCollector(ep(), 'visit');
    await w.settle();
    assert.equal(w.requests.length, 2, `${status}: setEndpoint starts it again`);
    assert.equal(t.getTransportState().circuit, 'closed');
    t.close();
  }
});

test('Retry-After on a 200 pauses sending for that long without counting a failure', async () => {
  const w = makeWorld();
  const t = makeTransport(w);
  w.answers.push([200, { 'Retry-After': '120' }]);
  t.sendToCollector(ep(), 'visit');
  await w.settle();
  let s = t.getTransportState();
  assert.deepEqual([s.backoffUntil - w.clock, s.consecutiveFailures, s.circuit, s.lastStatus, s.sentCount], [120_000, 0, 'closed', 200, 1]);
  await w.advance(119_999);
  t.sendToCollector(ep(), 'visit');
  await w.settle();
  s = t.getTransportState();
  assert.equal(w.requests.length, 1, 'held by the pause');
  assert.equal(s.droppedCount, 1);
  await w.advance(1);
  t.sendToCollector(ep(), 'visit');
  await w.settle();
  assert.equal(w.requests.length, 2);
  assert.equal(w.lastTx().circuitOpenMs, 120_000, 'the stamp counts the pause');
  t.close();
});

// Round 2's fuzzer found this (its seed 50123): at a sample of 0 every new episode but a marker is left out while the
// queue holds one, so what waits must go once a pause is over, or the probe never goes again.
test('what waits in the queue when an answer pauses sending goes once the pause is over; at a sample of 0 nothing else would send it', async () => {
  // A 202, a 429 or a 503 with Retry-After, and three episodes queued behind it: they go when the pause is over. (Round 1
  // dropped them when their batch timer fired inside the pause: the review's probe P5 counted 3 dropped.)
  for (const status of [202, 429, 503]) {
    const w = makeWorld();
    const t = makeTransport(w, { batchDelayMs: 15_000 });
    w.answers.push('hang');
    t.sendToCollector(ep(), 'visit');
    for (let i = 0; i < 3; i++) t.sendToCollector(ep(), 'burst');
    await w.settle();
    w.requests[0].resolve(answer([status, { 'Retry-After': '120' }]));
    await w.advance(119_999);
    assert.deepEqual([w.requests.length, t.getTransportState().queued], [1, 3], `${status}: held by the pause, and kept`);
    await w.advance(1);
    const s = t.getTransportState();
    assert.deepEqual([w.requests.length, w.requests[1].episodes.length, s.queued, s.refusedCount, s.sentCount, s.droppedCount], [2, 3, 0, 1, 3, 0], String(status));
    t.close();
  }
  // The page shown inside a pause, with what a refused beacon kept as the page hid: it goes once the pause is over.
  {
    const w = makeWorld();
    const t = makeTransport(w);
    w.beaconOk = () => false;
    w.answers.push('hang');
    t.sendToCollector(ep(), 'visit');
    w.doc.visibilityState = 'hidden';
    const kept = ep();
    t.sendToCollector(kept, 'hidden'); // refused, with a request out: it waits for the page
    w.requests[0].resolve(answer([429, { 'Retry-After': '120' }]));
    await w.advance(10_000);
    w.doc.visibilityState = 'visible';
    w.doc.fire('visibilitychange');
    await w.advance(109_999);
    assert.deepEqual([w.requests.length, t.getTransportState().queued], [1, 1]);
    await w.advance(1);
    assert.deepEqual([w.requests.length, w.requests[1].episodes.map((e) => e.id)], [2, [kept.id]]);
    t.close();
  }
  // The clock set back a minute inside the pause: the pause runs on the wall clock, so the queue waits the minute more,
  // and is kept, not dropped, when its timer fires first.
  {
    const w = makeWorld();
    const t = makeTransport(w, { batchDelayMs: 15_000 });
    w.answers.push('hang');
    t.sendToCollector(ep(), 'visit');
    for (let i = 0; i < 3; i++) t.sendToCollector(ep(), 'burst');
    await w.settle();
    w.requests[0].resolve(answer([202, { 'Retry-After': '120' }]));
    await w.advance(10_000);
    w.stepClockBack(MIN);
    await w.advance(110_000); // the timer fired, a minute early on the wall clock
    let s = t.getTransportState();
    assert.deepEqual([w.requests.length, s.queued, s.droppedCount, s.backoffUntil - w.clock], [1, 3, 0, MIN]);
    await w.advance(MIN);
    s = t.getTransportState();
    assert.deepEqual([w.requests.length, s.queued, s.sentCount, s.droppedCount], [2, 0, 3, 0]);
    t.close();
  }
  // At a sample of 0: the probe is refused while the network is gone, a marker waits offline behind it, and 'online'
  // comes inside the pause. Once the pause is over the marker goes, its answer sets the rate, and episodes go again.
  {
    const w = makeWorld();
    const t = makeTransport(w, { batchDelayMs: 15_000 });
    w.answers.push([202, { 'Retry-After': '120', 'X-Telemetry-Sample': '0' }]);
    t.sendToCollector(ep(), 'visit');
    await w.advance(120_000); // the hold is over: half-open, and the next episode is the probe
    w.answers.push('hang');
    t.sendToCollector(ep(), 'visit');
    await w.settle();
    assert.deepEqual([w.requests.length, t.getTransportState().circuit], [2, 'half-open']);
    w.nav.onLine = false;
    const marker = ep();
    t.sendToCollector(marker, 'marker'); // waits offline
    t.sendToCollector(ep(), 'visit'); // left out: the probe is out
    w.requests[1].resolve(answer([503, { 'Retry-After': '60' }]));
    await w.advance(10_000);
    w.nav.onLine = true;
    w.win.fire('online'); // inside the pause
    await w.advance(50_000);
    const s = t.getTransportState();
    assert.deepEqual([w.requests.length, w.requests[2].episodes.map((e) => e.id), s.queued], [3, [marker.id], 0], 'the marker goes once the pause is over');
    assert.deepEqual([s.sampleRate, s.circuit, s.refusedCount, s.shedCount], [1, 'closed', 2, 1]);
    t.sendToCollector(ep(), 'visit');
    await w.settle();
    assert.equal(w.requests.length, 4, 'and episodes go again');
    t.close();
  }
});

// The round-2 review: round 2 kept the queue behind an answer that pauses, but the next episode to come inside the pause
// dropped it along with itself, and on an active page one comes about every 12 s against pauses of 30 to 300 s.
test('inside a pause a new episode is dropped alone: what waited stays, the page hiding included, and goes once the pause is over', async () => {
  for (const [label, ra, reason, at] of [['a burst 30 s into 120 s', '120', 'burst', 30_000], ['a marker 10 s into 30 s (his cap)', '30', 'marker', 10_000],
    ['the page hiding 10 s into 30 s', '30', 'hidden', 10_000], ['a visit 1 s before the end', '120', 'visit', 119_000]]) {
    const w = makeWorld();
    const t = makeTransport(w, { batchDelayMs: 15_000 });
    w.answers.push('hang');
    t.sendToCollector(ep(), 'visit');
    await w.settle();
    for (let i = 0; i < 3; i++) t.sendToCollector(ep(), 'burst');
    w.requests[0].resolve(answer([202, { 'Retry-After': ra }]));
    await w.advance(at);
    if (reason === 'hidden') { w.doc.visibilityState = 'hidden'; w.doc.fire('visibilitychange'); }
    t.sendToCollector(ep(), reason);
    if (reason === 'hidden') t.flushSendQueue({ preferBeacon: true }); // the skip log's own flush as the page hides
    await w.settle();
    let s = t.getTransportState();
    assert.deepEqual([w.requests.length, w.beacons.length, s.queued, s.droppedCount], [1, 0, 3, 1], `${label}: the new one is dropped, the three stay`);
    await w.advance(Number(ra) * 1000 - at - 1);
    assert.equal(w.requests.length, 1, `${label}: nothing goes inside the pause`);
    await w.advance(1);
    s = t.getTransportState();
    assert.deepEqual([w.requests.length, w.requests[1].episodes.length, s.queued, s.sentCount, s.refusedCount, s.droppedCount], [2, 3, 0, 3, 1, 1], label);
    t.close();
  }
  // What else blocks drops what waited too: the skip log paused, or the endpoint turned off.
  for (const how of ['paused', 'off']) {
    const w = makeWorld();
    let paused = false;
    const t = makeTransport(w, { batchDelayMs: 15_000, isPaused: () => paused });
    w.answers.push('hang');
    t.sendToCollector(ep(), 'visit');
    await w.settle();
    for (let i = 0; i < 3; i++) t.sendToCollector(ep(), 'burst');
    w.requests[0].resolve(answer([202, { 'Retry-After': '120' }]));
    await w.advance(10_000);
    if (how === 'paused') { paused = true; t.sendToCollector(ep(), 'burst'); } else t.setEndpoint('off');
    await w.settle();
    const s = t.getTransportState();
    assert.deepEqual([s.queued, s.droppedCount, w.timerCount()], [0, how === 'paused' ? 4 : 3, 0], how);
    await w.advance(5 * MIN);
    assert.equal(w.requests.length, 1, how);
    t.close();
  }
});

// What waited behind a request that failed is not the collector's news: a failure that only pauses keeps it for the
// pause's end, as a refusal does. Only the circuit opening (its probe goes alone) and a stop drop it. (Round 1 and round
// 2 dropped it at every failure; the round-2 review's R8 lost the episode the page hid on that way.)
test('a failure that only pauses keeps what waited behind the request, and it goes once the pause is over; the circuit opening drops it', async () => {
  for (const [label, how, pauseMs] of [['a 500', 500, 60_000], ['a 500 with Retry-After 300', [500, { 'Retry-After': '300' }], 300_000],
    ['a 400', 400, 60_000], ['a network error', 'neterr', 60_000], ['a timeout', 'timeout', 60_000]]) {
    const w = makeWorld();
    const t = makeTransport(w, { batchDelayMs: 15_000 });
    w.answers.push('hang');
    t.sendToCollector(ep(), 'visit');
    await w.settle();
    for (let i = 0; i < 3; i++) t.sendToCollector(ep(), 'burst');
    if (how === 'timeout') await w.advance(8000);
    else if (how === 'neterr') w.requests[0].reject(new TypeError('Failed to fetch'));
    else w.requests[0].resolve(answer(how));
    await w.settle();
    let s = t.getTransportState();
    assert.deepEqual([s.failedCount, s.droppedCount, s.queued, s.circuit, s.backoffUntil - w.clock], [1, 0, 3, 'closed', pauseMs], label);
    await w.advance(pauseMs - 1);
    assert.equal(w.requests.length, 1, `${label}: held by the pause`);
    await w.advance(1);
    s = t.getTransportState();
    assert.deepEqual([w.requests.length, w.requests[1].episodes.length, s.queued, s.sentCount, s.droppedCount], [2, 3, 0, 3, 0], label);
    t.close();
  }
  // The third failure in a row opens the circuit, and a failed probe opens it again: what waited is dropped, and counted.
  {
    const w = makeWorld();
    const t = makeTransport(w, { batchDelayMs: 15_000 });
    await sendThrough(w, t, [500, 500]);
    await w.advance(t.getTransportState().backoffUntil - w.clock);
    w.answers.push('hang');
    t.sendToCollector(ep(), 'visit');
    await w.settle();
    for (let i = 0; i < 3; i++) t.sendToCollector(ep(), 'burst');
    w.requests[2].resolve(answer(500));
    await w.settle();
    let s = t.getTransportState();
    assert.deepEqual([s.circuit, s.failedCount, s.queued, s.droppedCount], ['open', 3, 0, 3], 'the circuit opens');
    await w.advance(15 * MIN);
    w.answers.push('hang');
    t.sendToCollector(ep(), 'visit'); // the probe
    await w.settle();
    t.sendToCollector(ep(), 'burst');
    w.requests[3].resolve(answer(503));
    await w.settle();
    s = t.getTransportState();
    assert.deepEqual([s.circuit, s.circuitWindowMs, s.queued, s.droppedCount], ['open', 30 * MIN, 0, 4], 'a failed probe');
    t.close();
  }
  // The round-2 review's R8: the request out times out in a hidden tab. The episode the page hid on, which a refused beacon
  // kept for the page's return, outlives that failure and goes once the page is shown.
  {
    const w = makeWorld();
    const t = makeTransport(w, { batchDelayMs: 15_000 });
    w.answers.push('hang');
    t.sendToCollector(ep(), 'visit');
    await w.settle();
    w.beaconOk = () => false;
    w.doc.visibilityState = 'hidden'; w.doc.fire('visibilitychange');
    const hide = ep();
    t.sendToCollector(hide, 'hidden');
    await w.advance(9_000); // the request out timed out at 8 s: a failure, and a pause of 60 s
    let s = t.getTransportState();
    assert.deepEqual([s.queued, s.failedCount, s.droppedCount, s.circuit], [1, 1, 0, 'closed']);
    await w.advance(30 * MIN);
    assert.equal(w.requests.length, 1, 'nothing goes while the page stays hidden');
    w.doc.visibilityState = 'visible'; w.doc.fire('visibilitychange');
    await w.advance(1000);
    s = t.getTransportState();
    assert.deepEqual([w.requests.length, w.requests[1].episodes.map((e) => e.id), s.queued, s.sentCount, s.droppedCount], [2, [hide.id], 0, 1, 0]);
    t.close();
  }
});

test('three failures open the circuit for 15 minutes; then one probe; a failed probe doubles the wait to 30, then 60 minutes at most; a success closes it', async () => {
  const w = makeWorld();
  const t = makeTransport(w);
  await openTheCircuit(w, t);
  let s = t.getTransportState();
  assert.equal(w.requests.length, 3);
  assert.deepEqual([s.circuit, s.circuitOpen, s.consecutiveFailures, s.circuitWindowMs, s.circuitUntil - w.clock], ['open', true, 3, 15 * MIN, 15 * MIN]);

  await w.advance(15 * MIN - 1);
  t.sendToCollector(ep(), 'visit');
  t.sendToCollector(ep(), 'hidden');
  await w.settle();
  assert.equal(w.requests.length, 3, 'nothing goes while it is open');
  assert.equal(w.beacons.length, 0, 'not even a beacon');
  await w.advance(1);
  s = t.getTransportState();
  assert.deepEqual([s.circuit, s.circuitOpen], ['half-open', false]);

  const windows = [];
  for (const status of [500, 503, 502]) {
    w.answers.push(status);
    t.sendToCollector(ep(), 'visit');
    await w.settle();
    s = t.getTransportState();
    assert.equal(s.circuit, 'open');
    windows.push(s.circuitWindowMs / MIN);
    await w.advance(s.circuitWindowMs);
    assert.equal(t.getTransportState().circuit, 'half-open');
  }
  assert.deepEqual(windows, [30, 60, 60], 'each failed probe doubles the wait, up to an hour');
  assert.equal(w.requests.length, 6, 'one probe per wait');

  t.sendToCollector(ep(), 'visit');
  await w.settle();
  s = t.getTransportState();
  assert.deepEqual([s.circuit, s.consecutiveFailures, s.circuitWindowMs, s.circuitOpen], ['closed', 0, 0, false]);
  t.sendToCollector(ep(), 'visit');
  await w.settle();
  assert.equal(w.requests.length, 8, 'closed: it sends as before');

  await openTheCircuit(w, t);
  assert.equal(t.getTransportState().circuitWindowMs, 15 * MIN, 'after a success the next circuit waits 15 minutes again');
  t.close();
});

test('half-open lets one request through: what comes while the probe is out waits for its answer', async () => {
  const w = makeWorld();
  const t = makeTransport(w, { batchDelayMs: 15_000 });
  await openTheCircuit(w, t);
  await w.advance(15 * MIN);
  w.answers.push('hang');
  t.sendToCollector({ id: 'probe' }, 'visit');
  t.sendToCollector({ id: 'next' }, 'visit');
  await w.advance(2000);
  assert.equal(w.requests.length, 4, 'only the probe is out');
  w.requests[3].resolve(answer(200));
  await w.advance(20);
  assert.equal(t.getTransportState().circuit, 'closed');
  assert.equal(w.requests.length, 5);
  assert.deepEqual(w.requests[4].episodes.map((e) => e.id), ['next']);
  t.close();
});

// Round 1 let the page shown end the wait at once, as 'online' does. The review of Sat 12 Dec 2026 (probe P4) found that
// someone switching tabs every two minutes through an hour of outage sent 29 requests instead of 5: the waits never held.
test('"online" lets the probe through at once; the page shown only once the wait is overdue, as after a sleep; the page hidden never', async () => {
  {
    const w = makeWorld();
    const t = makeTransport(w);
    await openTheCircuit(w, t);
    await w.advance(MIN);
    w.doc.visibilityState = 'hidden';
    w.doc.fire('visibilitychange');
    assert.equal(t.getTransportState().circuit, 'open', 'hiding is no reason to try');
    w.doc.visibilityState = 'visible';
    w.doc.fire('visibilitychange');
    assert.equal(t.getTransportState().circuit, 'open', 'the page shown a minute in: the wait holds');
    w.win.fire('online');
    assert.equal(t.getTransportState().circuit, 'half-open', "'online': the network the wait was for is back");
    assert.equal(w.timerCount(), 0, 'the 15-minute timer is gone');
    t.sendToCollector(ep(), 'visit');
    await w.settle();
    assert.equal(w.requests.length, 4, 'the probe goes a minute in, not fifteen');
    assert.equal(t.getTransportState().circuit, 'closed');
    assert.equal(w.lastTx().circuitOpenMs, 60_000 + 180_000 + MIN, 'the hold ended when the wait did');
    t.close();
  }

  // Shown once the clock is past the wait's end while its timer has not fired (the device slept): the probe goes then.
  {
    const w = makeWorld();
    const t = makeTransport(w);
    await openTheCircuit(w, t);
    for (let i = 0; i < 7; i++) {
      await w.advance(2 * MIN);
      w.doc.visibilityState = 'hidden'; w.doc.fire('visibilitychange');
      w.doc.visibilityState = 'visible'; w.doc.fire('visibilitychange');
      t.sendToCollector(ep(), 'visit');
      await w.settle();
    }
    assert.deepEqual([w.requests.length, t.getTransportState().circuit], [3, 'open'], 'fourteen minutes of tab switching send nothing');
    w.clock += 20 * MIN; // asleep: the clock went past the end, and the timer did not fire
    w.doc.fire('visibilitychange');
    assert.equal(t.getTransportState().circuit, 'half-open', 'shown after the end: overdue');
    assert.equal(w.timerCount(), 0, 'the overdue timer is gone');
    t.sendToCollector(ep(), 'visit');
    await w.settle();
    assert.deepEqual([w.requests.length, t.getTransportState().circuit], [4, 'closed']);
    t.close();
  }

  // The reviewer's probe P4: an hour of 500s and an episode every two minutes sends as many requests with a tab switch
  // every two minutes as without one.
  const requestsInAnHour = async (switching) => {
    const w = makeWorld();
    const t = makeTransport(w);
    for (let i = 0; i < 400; i++) w.answers.push(500);
    const start = w.clock;
    while (w.clock - start < 60 * MIN) {
      await w.advance(2 * MIN);
      if (switching) { w.doc.visibilityState = 'hidden'; w.doc.fire('visibilitychange'); w.doc.visibilityState = 'visible'; w.doc.fire('visibilitychange'); }
      t.sendToCollector(ep(), 'visit');
      await w.settle();
    }
    t.close();
    return w.requests.length;
  };
  assert.deepEqual([await requestsInAnHour(false), await requestsInAnHour(true)], [5, 5]);

  // A Retry-After that came with the failure holds the probe back, even after 'online'. (A 500 with one: since contract
  // C a 503 with Retry-After is a refusal, which opens no circuit.)
  const w = makeWorld();
  const t = makeTransport(w);
  await sendThrough(w, t, [500, 500, [500, { 'Retry-After': '1800' }]]);
  assert.equal(t.getTransportState().circuit, 'open');
  await w.advance(MIN);
  w.win.fire('online');
  assert.equal(t.getTransportState().circuit, 'half-open');
  t.sendToCollector(ep(), 'visit');
  await w.settle();
  assert.equal(w.requests.length, 3, 'the collector asked for 30 minutes');
  await w.advance(29 * MIN);
  t.sendToCollector(ep(), 'visit');
  await w.settle();
  assert.equal(w.requests.length, 4);
  t.close();
});

// Offline a network error still counts its episodes as failed (they were sent, and lost); it is no failure of the
// collector's, so it opens no circuit and moves no back-off (the round-2 integration review, finding 4, on the words).
test('offline: a network error counts its episodes as failed but opens no circuit and moves no back-off; sends wait for "online", and what waited goes then', async () => {
  const w = makeWorld();
  const t = makeTransport(w);
  w.answers.push('hang');
  t.sendToCollector(ep(), 'visit');
  await w.settle();
  w.nav.onLine = false; // the network goes while the request is out
  w.requests[0].reject(new TypeError('Failed to fetch'));
  await w.settle();
  let s = t.getTransportState();
  assert.deepEqual([s.lastError, s.consecutiveFailures, s.circuit, s.backoffUntil, s.failedCount], ['offline', 0, 'closed', 0, 1]);

  // While offline nothing is tried, not even the beacon. One batch's worth waits; the rest is dropped.
  for (let n = 0; n < 7; n++) t.sendToCollector(ep({ n }), n === 3 ? 'hidden' : 'burst');
  await w.advance(10 * MIN);
  s = t.getTransportState();
  assert.equal(w.requests.length, 1);
  assert.equal(w.beacons.length, 0);
  assert.deepEqual([s.queued, s.droppedCount, s.online], [5, 2, false]);

  w.nav.onLine = true;
  w.win.fire('online');
  await w.advance(999);
  assert.equal(w.requests.length, 1, 'a moment for the network to come up');
  await w.advance(1);
  assert.equal(w.requests.length, 2);
  const held = w.requests[1].episodes;
  assert.deepEqual(held.map((e) => e.n), [0, 1, 2, 3, 4]);
  assert.ok(held.every((e) => e.tx.online === false), 'each says it was made offline');
  s = t.getTransportState();
  assert.deepEqual([s.sentCount, s.failedCount, s.droppedCount, s.queued, s.consecutiveFailures], [5, 1, 2, 0, 0]);
  t.close();

  // A missed 'online' (a frozen page): showing the page sends what waited.
  const w2 = makeWorld({ onLine: false });
  const t2 = makeTransport(w2);
  t2.sendToCollector(ep(), 'visit');
  w2.nav.onLine = true;
  w2.doc.fire('visibilitychange');
  await w2.advance(1000);
  assert.equal(w2.requests.length, 1);
  t2.close();
});

// The round-2 review's R12: offline, an episode over batchMaxBytes was dropped even with nothing queued, though online it
// goes alone in a request of its own. The largest episodes carry the most skips, swipes and events.
test('offline, the first episode waits however large it is and goes alone at "online"; one that would not share its batch is dropped', async () => {
  const w = makeWorld({ onLine: false });
  const t = makeTransport(w, { batchDelayMs: 15_000 });
  const big = ep({ pad: 'x'.repeat(30_000) });
  t.sendToCollector(big, 'burst');
  t.sendToCollector(ep(), 'burst'); // with the big one its batch would pass 28,000 characters
  let s = t.getTransportState();
  assert.deepEqual([s.queued, s.droppedCount], [1, 1]);
  w.nav.onLine = true;
  w.win.fire('online');
  await w.advance(1000);
  s = t.getTransportState();
  assert.deepEqual([w.requests.length, w.requests[0].episodes.map((e) => e.id), s.queued, s.sentCount, s.droppedCount], [1, [big.id], 0, 1, 1]);
  t.close();
});

test('a browser whose online flag sticks at false still sends: once per offlineRetryMs, then freely once an answer comes back', async () => {
  const w = makeWorld({ onLine: false });
  const t = makeTransport(w);
  t.sendToCollector(ep(), 'visit');
  await w.advance(15 * MIN - 1);
  t.sendToCollector(ep(), 'visit');
  await w.settle();
  assert.equal(w.requests.length, 0, 'held');
  assert.equal(t.getTransportState().queued, 2);
  await w.advance(1);
  w.answers.push(new TypeError('Failed to fetch'));
  t.sendToCollector(ep(), 'visit');
  await w.settle();
  assert.equal(w.requests.length, 1, 'the try goes after 15 minutes');
  assert.equal(w.requests[0].episodes.length, 3);
  let s = t.getTransportState();
  assert.deepEqual([s.lastError, s.consecutiveFailures, s.failedCount, s.circuit, s.backoffUntil], ['offline', 0, 3, 'closed', 0],
    'really offline: its episodes count as failed, and no back-off or circuit moves');
  t.sendToCollector(ep(), 'visit');
  await w.settle();
  assert.equal(w.requests.length, 1, 'held again');
  await w.advance(15 * MIN);
  t.sendToCollector(ep(), 'visit');
  await w.settle();
  assert.equal(w.requests.length, 2, 'the next try; it is answered');
  t.sendToCollector(ep(), 'visit');
  await w.settle();
  assert.equal(w.requests.length, 3, 'an answer came back, so the flag is not trusted from then on');
  w.answers.push(new TypeError('Failed to fetch'));
  t.sendToCollector(ep(), 'visit');
  await w.settle();
  s = t.getTransportState();
  assert.deepEqual([s.lastError, s.consecutiveFailures], ['network-error', 1], 'and a network error counts again');
  t.close();
});

// The review's probe P2: an answer already on its way as the flag falls proves nothing about the flag (a tablet going to
// sleep, a phone changing networks). Round 1 stopped trusting the flag on it, so a real outage later in the session sent
// its episodes, counted them failed and dropped the queue. Only a request sent while the flag read false, and answered
// while it still does, shows the flag is stuck.
test('an answer to a request sent while online proves nothing about the online flag: a real outage after it is held (the review\'s P2)', async () => {
  const outage = async (w, t) => {
    w.nav.onLine = false;
    const before = w.requests.length;
    for (let i = 0; i < 4; i++) { t.sendToCollector(ep(), 'visit'); await w.advance(MIN); }
    for (let i = 0; i < 6; i++) t.sendToCollector(ep(), 'burst');
    await w.settle();
    const s = t.getTransportState();
    return [w.requests.length - before, s.queued, s.droppedCount, s.failedCount, s.consecutiveFailures, s.circuit];
  };
  const HELD = [0, 5, 5, 0, 0, 'closed']; // nothing sent; one batch waits; the five past it are dropped; nothing failed

  // The control: nothing happened to the flag before the outage.
  {
    const w = makeWorld();
    const t = makeTransport(w);
    t.sendToCollector(ep(), 'visit');
    await w.advance(5 * MIN);
    assert.deepEqual(await outage(w, t), HELD);
    t.close();
  }
  // P2: the answer lands just after the flag fell, then the network comes back; an outage later is held all the same.
  {
    const w = makeWorld();
    const t = makeTransport(w);
    w.answers.push('hang');
    t.sendToCollector(ep(), 'visit');
    await w.settle();
    w.nav.onLine = false;
    w.requests[0].resolve(answer(200));
    await w.settle();
    assert.equal(t.getTransportState().sentCount, 1);
    w.nav.onLine = true;
    w.win.fire('online');
    await w.advance(5 * MIN);
    assert.deepEqual(await outage(w, t), HELD);
    t.close();
  }
  // A try sent while the flag read false and answered once it reads true: the flag was right, and stays trusted. The
  // next outage, long after, waits its full offlineRetryMs from its own start, not from the try's.
  {
    const w = makeWorld({ onLine: false });
    const t = makeTransport(w);
    t.sendToCollector(ep(), 'visit');
    await w.advance(15 * MIN);
    w.answers.push('hang');
    t.sendToCollector(ep(), 'visit'); // the try, offlineRetryMs on
    await w.settle();
    assert.deepEqual([w.requests.length, w.requests[0].episodes.length], [1, 2]);
    w.nav.onLine = true;
    w.win.fire('online');
    w.requests[0].resolve(answer(200));
    await w.settle();
    assert.equal(t.getTransportState().sentCount, 2);
    await w.advance(30 * MIN); // nothing sent in between
    assert.deepEqual(await outage(w, t), HELD);
    t.close();
  }
});

// Contract C of round 2 of the audit: a 429 or 503 that carries Retry-After is the collector (or what stands in front of
// it) keeping nothing on purpose for now. Round 1 counted it as a failure, so three in a row opened the circuit and its
// episodes read as failed. test/skip-log.test.js still pins that it lengthens the back-off of a failure after it
// (consecutiveFailures); only failures open the circuit (failureRun).
test('429 and 503 with Retry-After are refusals: a pause of exactly that long, counted refused, never failed, never the circuit; without Retry-After they fail as before', async () => {
  const w = makeWorld();
  const t = makeTransport(w);
  w.answers.push([429, { 'Retry-After': '120' }]);
  t.sendToCollector(ep(), 'visit');
  await w.settle();
  let s = t.getTransportState();
  assert.deepEqual([s.refusedCount, s.failedCount, s.sentCount, s.circuit, s.backoffUntil - w.clock, s.lastStatus, s.failureRun],
    [1, 0, 0, 'closed', 120_000, 429, 0]);
  await w.advance(119_999);
  t.sendToCollector(ep(), 'visit');
  await w.settle();
  assert.equal(w.requests.length, 1, 'held to the end of the pause');
  await w.advance(1);
  // Shorter than the 180 s a failure here would back off: the collector's word is the pause.
  w.answers.push([503, { 'Retry-After': '45' }]);
  t.sendToCollector(ep(), 'visit');
  await w.settle();
  assert.equal(t.getTransportState().backoffUntil - w.clock, 45_000);

  // A dozen more in a row: no circuit, no failure, no timer waiting.
  await sendThrough(w, t, Array.from({ length: 12 }, (_, i) => [i % 2 ? 503 : 429, { 'Retry-After': '1800' }]));
  s = t.getTransportState();
  assert.deepEqual([w.requests.length, s.circuit, s.failedCount, s.refusedCount, s.failureRun], [14, 'closed', 0, 14, 0]);
  assert.equal(w.timerCount(), 0, 'no circuit timer');
  await w.advance(30 * MIN);
  t.sendToCollector(ep(), 'visit');
  await w.settle();
  assert.deepEqual([w.lastTx().refused, w.lastTx().failed, w.lastTx().sent], [14, 0, 0], 'the stamp says the collector refused fourteen');
  t.close();

  // A refusal neither adds to a run of failures nor ends it: a 500, a refusal, a 500, and a third 500 opens the circuit.
  // It does lengthen the back-off after it: the second 500 waits 60 s x 3^2, as the third answer in a row that was no
  // success (test/skip-log.test.js pins that).
  const w2 = makeWorld();
  const t2 = makeTransport(w2);
  await sendThrough(w2, t2, [500, [429, { 'Retry-After': '60' }], 500]);
  s = t2.getTransportState();
  assert.deepEqual([s.circuit, s.failureRun, s.consecutiveFailures, s.backoffUntil - w2.clock], ['closed', 2, 3, 540_000], 'it opens nothing');
  await sendThrough(w2, t2, [500]);
  s = t2.getTransportState();
  assert.deepEqual([s.circuit, s.failedCount, s.refusedCount], ['open', 3, 1]);
  // A probe the collector refuses: the circuit stays half-open, and the next request after the pause is the probe.
  await w2.advance(15 * MIN);
  await sendThrough(w2, t2, [[503, { 'Retry-After': '300' }]]);
  s = t2.getTransportState();
  assert.deepEqual([s.circuit, s.circuitWindowMs, s.backoffUntil - w2.clock], ['half-open', 15 * MIN, 300_000], 'not reopened, not doubled');
  await sendThrough(w2, t2, [200]);
  assert.equal(t2.getTransportState().circuit, 'closed');
  t2.close();

  // Without Retry-After a 429 or a 503 is a failure, as before: three open the circuit.
  const w3 = makeWorld();
  const t3 = makeTransport(w3);
  await sendThrough(w3, t3, [429, 503, 429]);
  s = t3.getTransportState();
  assert.deepEqual([s.circuit, s.failedCount, s.refusedCount], ['open', 3, 0]);
  t3.close();

  // Any other 5xx with Retry-After (the collector's own 500 says 300 s) is a failure that pauses exactly that long.
  const w4 = makeWorld();
  const t4 = makeTransport(w4);
  await sendThrough(w4, t4, [[500, { 'Retry-After': '300' }]]);
  s = t4.getTransportState();
  assert.deepEqual([s.failedCount, s.refusedCount, s.failureRun, s.circuit, s.backoffUntil - w4.clock], [1, 0, 1, 'closed', 300_000]);
  t4.close();
});

test('a 202 is a success that stored nothing: its episodes count as refused, not sent; its Retry-After and X-Telemetry-Sample are honoured', async () => {
  const w = makeWorld();
  const t = makeTransport(w, { random: () => 0.5 });
  w.answers.push([202, { 'Retry-After': '60', 'X-Telemetry-Sample': '0.25' }]);
  t.sendToCollector(ep(), 'visit');
  await w.settle();
  let s = t.getTransportState();
  assert.deepEqual([s.lastStatus, s.consecutiveFailures, s.sentCount, s.refusedCount, s.sampleRate, s.backoffUntil - w.clock, s.sampled],
    [202, 0, 0, 1, 0.25, 60_000, false]);
  await w.advance(60_000);
  t.sendToCollector(ep(), 'burst');
  await w.settle();
  s = t.getTransportState();
  assert.equal(w.requests.length, 1, 'this session drew 0.5: out of a 25 % sample');
  assert.equal(s.shedCount, 1);
  t.sendToCollector(ep(), 'marker');
  await w.settle();
  assert.equal(w.requests.length, 2, 'a marker always goes');
  assert.deepEqual([w.lastTx().shed, w.lastTx().sample, w.lastTx().refused, w.lastTx().sent], [1, 0.25, 1, 0]);
  t.close();
});

test('whole-session sampling: one draw when the transport is made decides every episode; markers always go', async () => {
  let calls = 0;
  const drawing = (u) => () => { calls += 1; return u; };

  // Drew 0.2: inside a 25 % sample, so every episode goes.
  calls = 0;
  let w = makeWorld();
  let t = makeTransport(w, { random: drawing(0.2) });
  w.answers.push([200, { 'X-Telemetry-Sample': '0.25' }]);
  t.sendToCollector(ep(), 'visit');
  await w.settle();
  for (let i = 0; i < 20; i++) { t.sendToCollector(ep(), 'visit'); await w.settle(); }
  assert.equal(w.requests.length, 21, 'all of a sampled session goes');
  assert.equal(calls, 1, 'one draw, made with the transport, and none per episode');
  assert.equal(t.getTransportState().shedCount, 0);
  assert.equal(w.lastTx().sample, 0.25, 'each episode says the rate it was sent at');
  t.close();

  // Drew 0.3: outside it, so its episodes stay out together, until the rate rises again (a marker brings the new rate
  // here; with no marker, the hour's probe does: the next tests).
  calls = 0;
  w = makeWorld();
  t = makeTransport(w, { random: drawing(0.3) });
  w.answers.push([200, { 'X-Telemetry-Sample': '0.25' }]);
  t.sendToCollector(ep(), 'visit');
  await w.settle();
  for (let i = 0; i < 20; i++) t.sendToCollector(ep(), i % 2 ? 'burst' : 'visit');
  await w.settle();
  assert.equal(w.requests.length, 1);
  assert.equal(t.getTransportState().shedCount, 20);
  w.answers.push([200, { 'X-Telemetry-Sample': '1' }]);
  t.sendToCollector(ep(), 'marker');
  await w.settle();
  t.sendToCollector(ep(), 'visit');
  await w.settle();
  assert.equal(w.requests.length, 3, 'a marker carried the rate of 1 back, and the session sends again');
  assert.equal(calls, 1);
  t.close();

  // At a rate of 1 every session sends, whatever it drew.
  w = makeWorld();
  t = makeTransport(w, { random: () => 1 });
  t.sendToCollector(ep(), 'visit');
  await w.settle();
  assert.equal(w.requests.length, 1);
  t.close();
});

// The round-2 integration review of the audit, finding 8: a session drawn out of a sample between 0 and 1 never asked
// again, so a raised rate reached only sessions begun after it. His ids the collector does not list, posting away from
// his address, would have gone silent for the page's life once the storage passed 60 %. Now such a session sends one
// episode an hour, alone, and the rate in its answer decides by the session's one draw.
const OUT = [200, { 'X-Telemetry-Sample': '0.1' }]; // this session drew 0.5: out

test('a session the sample leaves out sends one episode alone an hour after its last fetch; a rate risen past its draw takes it back in; every other episode counts as shed', async () => {
  const w = makeWorld();
  const t = makeTransport(w, { batchDelayMs: 15_000 });
  let handed = 0;
  const hand = (e, reason) => { handed += 1; t.sendToCollector(e, reason); };
  const whole = (s) => counted(s) + s.queued + s.inFlightEpisodes;
  w.answers.push(OUT);
  hand(ep(), 'visit');
  await w.settle();
  let s = t.getTransportState();
  assert.deepEqual([s.sampleRate, s.sampled, s.lastAskedAt], [0.1, false, w.clock]);

  // For an hour after its request every episode is left out, the page hiding included: nothing goes, not by beacon.
  for (const reason of ['visit', 'burst', 'periodic', 'idle-sleep', 'hidden', 'pagehide']) {
    await w.advance(9 * MIN);
    hand(ep(), reason);
  }
  await w.advance(6 * MIN - 1); // an hour less a millisecond after the request
  hand(ep(), 'burst');
  await w.settle();
  s = t.getTransportState();
  assert.deepEqual([w.requests.length, w.beacons.length, s.shedCount, s.sampled], [1, 0, 7, false]);

  // An hour on, the next episode is the probe. It waits out its batch delay alone: what comes meanwhile is left out.
  await w.advance(1);
  assert.equal(t.getTransportState().sampled, false, 'the probe due puts the session in no sample');
  const probe = ep();
  hand(probe, 'burst');
  for (const reason of ['burst', 'visit', 'periodic']) hand(ep(), reason);
  await w.settle();
  assert.equal(w.requests.length, 1, 'the episodes left out meanwhile do not cut its batch delay short');
  w.answers.push(OUT); // still 10 %
  await w.advance(15_000);
  assert.equal(w.requests.length, 2);
  assert.deepEqual(w.requests[1].episodes.map((e) => e.id), [probe.id], 'alone');
  const tx = w.requests[1].episodes[0].tx;
  assert.deepEqual([tx.sample, tx.shed, tx.sent], [0.1, 7, 1], 'it says the rate it went at, and how many the sample left out before it');
  s = t.getTransportState();
  assert.deepEqual([s.sentCount, s.shedCount, s.sampleRate, s.lastAskedAt, whole(s)], [2, 10, 0.1, w.clock, handed],
    'the probe counts as sent, never as shed');

  // Still out: the next hour runs from the probe's request.
  await w.advance(60 * MIN - 1);
  hand(ep(), 'visit');
  await w.settle();
  assert.deepEqual([w.requests.length, t.getTransportState().shedCount], [2, 11]);
  await w.advance(1);
  w.answers.push([200, { 'X-Telemetry-Sample': '0.6' }]); // the rate rose past this session's draw of 0.5
  hand(ep(), 'visit');
  await w.settle();
  s = t.getTransportState();
  assert.deepEqual([w.requests.length, s.sampleRate, s.sampled], [3, 0.6, true]);

  // Back in the sample: every episode goes again, and none is shed.
  for (let i = 0; i < 4; i++) { hand(ep(), 'visit'); await w.settle(); }
  s = t.getTransportState();
  assert.deepEqual([w.requests.length, s.sentCount, s.shedCount, whole(s)], [7, 7, 11, handed]);
  assert.equal(w.lastTx().shed, 11);
  t.close();
});

// The probe goes "alone but for a marker that may join it" (collector/README.md; the round-4 review, finding 5): a
// marker always goes, and at once, so one handed over while the probe waits out its batch delay takes the probe along
// in its own request, by fetch, and that answer carries the rate as the probe's alone would have.
test('a marker handed over while the hour\'s probe waits out its batch delay joins it: both go at once, by fetch', async () => {
  const w = makeWorld();
  const t = makeTransport(w, { batchDelayMs: 15_000 });
  w.answers.push(OUT);
  t.sendToCollector(ep(), 'visit');
  await w.settle();
  await w.advance(60 * MIN);
  const probe = ep();
  t.sendToCollector(probe, 'burst'); // the probe: it waits out its batch delay
  t.sendToCollector(ep(), 'periodic'); // left out meanwhile
  await w.settle();
  assert.equal(w.requests.length, 1, 'the probe waits');
  const marker = ep();
  w.answers.push([200, { 'X-Telemetry-Sample': '0.6' }]); // the rate rose past this session's draw of 0.5
  t.sendToCollector(marker, 'marker');
  await w.settle();
  assert.deepEqual([w.requests.length, w.beacons.length], [2, 0]);
  assert.deepEqual(w.requests[1].episodes.map((e) => e.id), [probe.id, marker.id], 'the probe and the marker, together');
  const s = t.getTransportState();
  assert.deepEqual([s.queued, s.shedCount, s.sentCount, s.sampleRate, s.sampled, s.lastAskedAt], [0, 1, 3, 0.6, true, w.clock]);
  await w.advance(15_000);
  assert.equal(w.requests.length, 2, 'nothing waited behind them');
  t.close();
});

test('the probe is counted by its answer as any episode is, and its fetch starts the next hour however it ends; a marker\'s request asks too; an episode the page hides on is never the probe', async () => {
  const goOut = async () => {
    const w = makeWorld();
    const t = makeTransport(w); // drew 0.5; every episode is sent at once (batchDelayMs 0)
    w.answers.push(OUT);
    t.sendToCollector(ep(), 'visit');
    await w.settle();
    return { w, t };
  };

  // Refused: a 202 with a Retry-After counts the probe as refused and pauses. An episode inside the pause is dropped,
  // as any episode then is; after it the session is out as before, and asks again an hour after the probe.
  {
    const { w, t } = await goOut();
    await w.advance(60 * MIN);
    w.answers.push([202, { 'Retry-After': '120', 'X-Telemetry-Sample': '0.1' }]);
    t.sendToCollector(ep(), 'visit');
    await w.settle();
    let s = t.getTransportState();
    assert.deepEqual([w.requests.length, s.refusedCount, s.sentCount, s.shedCount, s.backoffUntil - w.clock], [2, 1, 1, 0, 2 * MIN]);
    t.sendToCollector(ep(), 'visit');
    await w.advance(2 * MIN);
    t.sendToCollector(ep(), 'visit');
    await w.settle();
    s = t.getTransportState();
    assert.deepEqual([w.requests.length, s.droppedCount, s.shedCount], [2, 1, 1]);
    await w.advance(58 * MIN);
    t.sendToCollector(ep(), 'visit');
    await w.settle();
    assert.equal(w.requests.length, 3, 'the next probe, an hour after the last');
    t.close();
  }

  // Failed: a 500 counts it as failed and backs off a minute. After that the session is out again: one probe an hour,
  // even one that failed. The next one hears a rate of 1, and everything goes.
  {
    const { w, t } = await goOut();
    await w.advance(60 * MIN);
    w.answers.push(500);
    t.sendToCollector(ep(), 'visit');
    await w.settle();
    let s = t.getTransportState();
    assert.deepEqual([w.requests.length, s.failedCount, s.consecutiveFailures, s.backoffUntil - w.clock], [2, 1, 1, MIN]);
    await w.advance(MIN);
    t.sendToCollector(ep(), 'visit');
    await w.settle();
    assert.deepEqual([w.requests.length, t.getTransportState().shedCount], [2, 1]);
    await w.advance(59 * MIN);
    w.answers.push([200, { 'X-Telemetry-Sample': '1' }]);
    t.sendToCollector(ep(), 'visit');
    t.sendToCollector(ep(), 'visit'); // while the probe is out: left out
    await w.settle();
    t.sendToCollector(ep(), 'visit'); // its answer said 1: in again
    await w.settle();
    s = t.getTransportState();
    assert.deepEqual([w.requests.length, s.sampleRate, s.consecutiveFailures, s.shedCount], [4, 1, 0, 2]);
    t.close();
  }

  // As the page hides: the episode it hides on would go by beacon, which brings back no rate, so it is left out and the
  // probe stays due (the round-3 review: a probe beaconed as the page hid spent the hour, and a raised rate reached the
  // session an hour late). The next episode is the probe, by fetch, hidden or not, and its answer takes the session in.
  {
    const { w, t } = await goOut();
    const asked = w.clock;
    await w.advance(60 * MIN);
    w.doc.visibilityState = 'hidden';
    w.doc.fire('visibilitychange');
    for (const reason of ['hidden', 'pagehide']) t.sendToCollector(ep(), reason);
    await w.settle();
    let s = t.getTransportState();
    assert.deepEqual([w.beacons.length, w.requests.length, s.shedCount, s.lastAskedAt], [0, 1, 2, asked], 'left out, and the hour not spent');
    w.answers.push([200, { 'X-Telemetry-Sample': '1' }]);
    t.sendToCollector(ep(), 'burst');
    await w.settle();
    s = t.getTransportState();
    assert.deepEqual([w.beacons.length, w.requests.length, s.sentCount, s.shedCount, s.lastAskedAt, s.sampled], [0, 2, 2, 2, w.clock, true]);
    t.sendToCollector(ep(), 'hidden'); // in the sample again: the page hiding beacons its episode, as for any session in it
    await w.settle();
    assert.deepEqual([w.beacons.length, t.getTransportState().sentCount], [1, 3]);
    t.close();
  }

  // A marker always goes, and its answer carries the rate as well: the next probe waits an hour from it.
  {
    const { w, t } = await goOut();
    await w.advance(30 * MIN);
    w.answers.push(OUT);
    t.sendToCollector(ep(), 'marker');
    await w.settle();
    await w.advance(60 * MIN - 1);
    t.sendToCollector(ep(), 'visit');
    await w.settle();
    assert.equal(w.requests.length, 2, 'an hour from the marker, not from the first request');
    await w.advance(1);
    t.sendToCollector(ep(), 'visit');
    await w.settle();
    assert.deepEqual([w.requests.length, t.getTransportState().shedCount], [3, 1]);
    t.close();
  }
});

test('the probe\'s hour counts either way on the wall clock: a clock set back by more than an hour cannot hold it for as long', async () => {
  // Set back two hours: the probe goes at once (one early request, rather than three silent hours).
  {
    const w = makeWorld();
    const t = makeTransport(w);
    w.answers.push(OUT);
    t.sendToCollector(ep(), 'visit');
    await w.settle();
    await w.advance(5 * MIN);
    w.stepClockBack(2 * 60 * MIN);
    t.sendToCollector(ep(), 'visit');
    await w.settle();
    assert.deepEqual([w.requests.length, t.getTransportState().shedCount], [2, 0]);
    t.close();
  }
  // Set back half an hour, ten minutes in: it waits until the wall clock reads an hour after the request (90 minutes in
  // all), and no longer.
  {
    const w = makeWorld();
    const t = makeTransport(w);
    w.answers.push(OUT);
    t.sendToCollector(ep(), 'visit');
    await w.settle();
    await w.advance(10 * MIN);
    w.stepClockBack(30 * MIN);
    await w.advance(80 * MIN - 1);
    t.sendToCollector(ep(), 'visit');
    await w.settle();
    assert.equal(w.requests.length, 1);
    await w.advance(1);
    t.sendToCollector(ep(), 'visit');
    await w.settle();
    assert.deepEqual([w.requests.length, t.getTransportState().shedCount], [2, 1]);
    t.close();
  }
  // A request out holds the probe however far the clock has moved, for it goes alone, with nothing queued or out: what
  // comes while the marker's request hangs is left out, and the first episode after its answer is the probe.
  {
    const w = makeWorld();
    const t = makeTransport(w);
    w.answers.push(OUT);
    t.sendToCollector(ep(), 'visit');
    await w.settle();
    await w.advance(5 * MIN);
    w.answers.push('hang');
    t.sendToCollector(ep(), 'marker');
    await w.settle();
    w.stepClockBack(2 * 60 * MIN);
    t.sendToCollector(ep(), 'visit');
    await w.settle();
    let s = t.getTransportState();
    assert.deepEqual([w.requests.length, s.inFlight, s.shedCount, s.droppedCount], [2, 1, 1, 0], 'left out while the request is out');
    w.out()[0].resolve(answer(OUT));
    await w.settle();
    t.sendToCollector(ep(), 'visit');
    await w.settle();
    s = t.getTransportState();
    assert.deepEqual([w.requests.length, s.sentCount, s.shedCount, s.lastAskedAt], [3, 3, 1, w.clock], 'the first episode after its answer is the probe');
    t.close();
  }
});

test('a probe held offline goes by fetch at the first episode the offline wait lets through, though the sample leaves that episode out and no "online" comes', async () => {
  // The flag stuck at false: the offline wait lets one try through every offlineRetryMs (15 minutes). Every episode
  // after the probe is left out, and still gives it its turn.
  {
    const w = makeWorld();
    const t = makeTransport(w);
    w.answers.push(OUT);
    t.sendToCollector(ep(), 'visit');
    await w.settle();
    const asked = w.clock;
    w.nav.onLine = false;
    await w.advance(60 * MIN);
    const probe = ep();
    t.sendToCollector(probe, 'visit');
    await w.settle();
    let s = t.getTransportState();
    assert.deepEqual([w.requests.length, s.queued, s.shedCount, s.lastAskedAt], [1, 1, 0, asked],
      'held, as every send is offline; the hour still runs from the last fetch');
    await w.advance(10 * MIN);
    t.sendToCollector(ep(), 'visit');
    await w.settle();
    s = t.getTransportState();
    assert.deepEqual([w.requests.length, s.queued, s.shedCount], [1, 1, 1], 'inside the offline wait it stays, and the probe held keeps others out');
    await w.advance(5 * MIN);
    w.answers.push([200, { 'X-Telemetry-Sample': '0.6' }]);
    t.sendToCollector(ep(), 'visit');
    await w.settle();
    s = t.getTransportState();
    assert.deepEqual(w.requests[1].episodes.map((e) => e.id), [probe.id], 'the probe goes alone');
    assert.deepEqual([w.requests.length, w.beacons.length, s.queued, s.shedCount, s.sampleRate, s.sampled, s.lastAskedAt],
      [2, 0, 0, 2, 0.6, true, w.clock], 'by fetch, whose answer takes the session back in');
    t.sendToCollector(ep(), 'visit');
    await w.settle();
    assert.equal(w.requests.length, 3);
    t.close();
  }
  // Online again with no 'online' event: the next episode, left out, sends what waited.
  {
    const w = makeWorld();
    const t = makeTransport(w);
    w.answers.push(OUT);
    t.sendToCollector(ep(), 'visit');
    await w.settle();
    w.nav.onLine = false;
    await w.advance(60 * MIN);
    t.sendToCollector(ep(), 'visit');
    await w.settle();
    w.nav.onLine = true;
    await w.advance(MIN);
    assert.deepEqual([w.requests.length, t.getTransportState().queued], [1, 1], 'nothing told it the network is back');
    t.sendToCollector(ep(), 'visit');
    await w.settle();
    const s = t.getTransportState();
    assert.deepEqual([w.requests.length, s.queued, s.shedCount, s.sentCount], [2, 0, 1, 2]);
    t.close();
  }
  // The same, but the page hides on an episode of its own: that one is left out too, and lets the probe go by fetch,
  // not by beacon, so its answer still brings the rate back.
  {
    const w = makeWorld();
    const t = makeTransport(w);
    w.answers.push(OUT);
    t.sendToCollector(ep(), 'visit');
    await w.settle();
    w.nav.onLine = false;
    await w.advance(60 * MIN);
    const probe = ep();
    t.sendToCollector(probe, 'visit');
    await w.settle();
    w.nav.onLine = true;
    await w.advance(MIN);
    w.doc.visibilityState = 'hidden';
    w.doc.fire('visibilitychange');
    w.answers.push([200, { 'X-Telemetry-Sample': '1' }]);
    t.sendToCollector(ep(), 'hidden');
    await w.settle();
    const s = t.getTransportState();
    assert.deepEqual(w.requests[1].episodes.map((e) => e.id), [probe.id]);
    assert.deepEqual([w.requests.length, w.beacons.length, s.queued, s.shedCount, s.sampled], [2, 0, 0, 1, true]);
    t.close();
  }
});

// The page hiding with nothing new to report sends what waits by beacon (src/skip-log.js calls flushSendQueue with
// preferBeacon), a probe waiting out its batch delay included; round 3 counted the hour from the probe's taking, so that
// beacon spent it too, with no rate back. The hour runs from a fetch now. An episode the page hides on, which the
// sample leaves out, leaves such a probe to its batch timer, whose fetch brings the rate back (the round-3 review's B6).
test('a probe that leaves by beacon or is dropped spends no hour: the next episode asks; a hide episode left out leaves a waiting probe to its fetch', async () => {
  const goOut = async (opts = {}) => {
    const w = makeWorld();
    const t = makeTransport(w, { batchDelayMs: 15_000, ...opts });
    w.answers.push(OUT); // drew 0.5: out
    t.sendToCollector(ep(), 'visit');
    await w.settle();
    return { w, t, asked: w.clock };
  };
  const hide = (w) => { w.doc.visibilityState = 'hidden'; w.doc.fire('visibilitychange'); };
  const show = (w) => { w.doc.visibilityState = 'visible'; w.doc.fire('visibilitychange'); };

  // Beaconed as the page hides with nothing new: sent, with no rate back; shown again, the next episode asks by fetch.
  {
    const { w, t, asked } = await goOut();
    await w.advance(60 * MIN);
    const probe = ep();
    t.sendToCollector(probe, 'burst'); // the probe, waiting out its batch delay
    await w.advance(2_000);
    hide(w);
    t.flushSendQueue({ preferBeacon: true }); // the skip log's flush as the page hides, with no episode of its own
    await w.settle();
    let s = t.getTransportState();
    assert.deepEqual(episodesOf(await w.beacons[0].data.text()).map((e) => e.id), [probe.id]);
    assert.deepEqual([w.beacons.length, w.requests.length, s.queued, s.sentCount, s.lastAskedAt], [1, 1, 0, 2, asked],
      'sent by beacon, and the hour not spent');
    show(w);
    w.answers.push([200, { 'X-Telemetry-Sample': '1' }]); // risen since
    t.sendToCollector(ep(), 'visit');
    await w.settle();
    s = t.getTransportState();
    assert.deepEqual([w.requests.length, s.sentCount, s.shedCount, s.lastAskedAt, s.sampled], [2, 3, 0, w.clock, true]);
    t.close();
  }

  // Dropped: its batch timer finds the skip log paused. Once it is not, the next episode asks.
  {
    let paused = false;
    const { w, t, asked } = await goOut({ isPaused: () => paused });
    await w.advance(60 * MIN);
    t.sendToCollector(ep(), 'burst');
    paused = true;
    await w.advance(15_000);
    let s = t.getTransportState();
    assert.deepEqual([w.requests.length, s.queued, s.droppedCount, s.lastAskedAt], [1, 0, 1, asked]);
    paused = false;
    t.sendToCollector(ep(), 'visit');
    await w.settle();
    s = t.getTransportState();
    assert.deepEqual([w.requests.length, s.shedCount, s.lastAskedAt], [2, 0, w.clock]);
    t.close();
  }

  // The page hides on an episode of its own while the probe waits: that episode is left out and sends nothing, and the
  // probe's batch timer sends it by fetch, though the page is hidden.
  {
    const { w, t } = await goOut();
    await w.advance(60 * MIN);
    const probe = ep();
    t.sendToCollector(probe, 'burst');
    await w.advance(2_000);
    hide(w);
    t.sendToCollector(ep(), 'hidden');
    await w.settle();
    let s = t.getTransportState();
    assert.deepEqual([w.beacons.length, w.requests.length, s.queued, s.shedCount], [0, 1, 1, 1]);
    w.answers.push([200, { 'X-Telemetry-Sample': '1' }]);
    await w.advance(13_000);
    s = t.getTransportState();
    assert.deepEqual(w.requests[1].episodes.map((e) => e.id), [probe.id]);
    assert.deepEqual([w.beacons.length, s.queued, s.sentCount, s.sampled], [0, 0, 2, true]);
    t.close();
  }
});

// An episode the sample leaves out lets what waits go (sendWhatWaits), but not what a refused beacon kept for the
// page's return: that waits for the page to be shown, as any fetch then does. The round-3 review's mutant X17
// (sendWhatWaits clearing keptAtHide) passed every test before this one.
test('an episode the sample leaves out while the page is hidden leaves what a refused beacon kept for the page\'s return', async () => {
  const w = makeWorld();
  const t = makeTransport(w); // drew 0.5
  let handed = 0;
  const hand = (reason) => { handed += 1; t.sendToCollector(ep(), reason); };
  w.answers.push('hang');
  hand('visit'); // in the sample: a request goes, and hangs
  await w.settle();
  w.beaconOk = () => false;
  w.doc.visibilityState = 'hidden';
  w.doc.fire('visibilitychange');
  hand('hidden'); // its beacon refused beside the request out: kept for the page's return
  await w.settle();
  let s = t.getTransportState();
  assert.deepEqual([w.beacons.length, s.queued, s.inFlight], [1, 1, 1]);
  w.out()[0].resolve(answer(OUT)); // 10 %: the session is out now
  await w.settle();
  s = t.getTransportState();
  assert.deepEqual([s.sampled, s.queued], [false, 1]);
  hand('burst'); // left out while the page stays hidden
  await w.advance(30_000);
  s = t.getTransportState();
  assert.deepEqual([w.requests.length, s.queued, s.shedCount], [1, 1, 1], 'no fetch while the page is hidden');
  w.doc.visibilityState = 'visible';
  w.doc.fire('visibilitychange');
  await w.advance(2_000);
  s = t.getTransportState();
  assert.deepEqual([w.requests.length, s.queued, s.sentCount, counted(s) + s.queued + s.inFlightEpisodes], [2, 0, 2, handed],
    'shown again, it goes by fetch');
  t.close();
});

test('sampleProbeMs 0 turns the probe off: a session the sample leaves out then sends nothing but markers', async () => {
  const w = makeWorld();
  const t = makeTransport(w, { sampleProbeMs: 0 });
  w.answers.push(OUT);
  t.sendToCollector(ep(), 'visit');
  await w.settle();
  for (let i = 0; i < 5; i++) { await w.advance(60 * MIN); t.sendToCollector(ep(), i % 2 ? 'hidden' : 'visit'); }
  await w.settle();
  assert.deepEqual([w.requests.length, w.beacons.length, t.getTransportState().shedCount], [1, 0, 5]);
  t.sendToCollector(ep(), 'marker');
  await w.settle();
  assert.equal(w.requests.length, 2);
  t.close();
});

// Round 1 also read the sample of a 503; contract C reads it only from 2xx and 429 answers (the next test).
test('a sample of 0 with no Retry-After is the collector\'s stop: it holds until reload, on a success or a 429', async () => {
  for (const status of [200, 202, 429]) {
    const w = makeWorld();
    const t = makeTransport(w);
    w.answers.push([status, { 'X-Telemetry-Sample': '0' }]);
    t.sendToCollector(ep(), 'visit');
    await w.settle();
    const s = t.getTransportState();
    assert.deepEqual([s.circuit, s.sampleRate, s.circuitOpen], ['stopped', 0, true], String(status));
    assert.equal(w.timerCount(), 0, String(status));
    await w.advance(3 * 60 * MIN);
    w.win.fire('online');
    w.doc.fire('visibilitychange');
    t.sendToCollector(ep(), 'marker');
    t.sendToCollector(ep(), 'visit');
    await w.settle();
    assert.equal(w.requests.length, 1, `${status}: not even a marker`);
    t.close();
  }

  // A 503's header is not the collector's word: the 503 is a failure, and the 0 on it stops nothing.
  const w = makeWorld();
  const t = makeTransport(w);
  w.answers.push([503, { 'X-Telemetry-Sample': '0' }]);
  t.sendToCollector(ep(), 'visit');
  await w.settle();
  const s = t.getTransportState();
  assert.deepEqual([s.circuit, s.sampleRate, s.failedCount, s.consecutiveFailures], ['closed', 1, 1, 1]);
  t.close();
});

// The collector decides the rate only on its 2xx and 429 answers. Its 400 and 413 come before it knows the device, and
// a 503 may come from in front of it; round 1 took the sample from every answer, so a 413 saying 1 put a session the
// rate had left out back in (the review's probe P6).
test('X-Telemetry-Sample is read only from 2xx and 429 answers: a 400, 413, 500 or 503 carries no rate', async () => {
  const leftOut = async () => {
    const w = makeWorld();
    const t = makeTransport(w); // this session drew 0.5
    w.answers.push([200, { 'X-Telemetry-Sample': '0.25' }]);
    t.sendToCollector(ep(), 'visit');
    await w.settle();
    assert.equal(t.getTransportState().sampled, false);
    return { w, t };
  };
  for (const spec of [[413, { 'X-Telemetry-Sample': '1' }], [400, { 'X-Telemetry-Sample': '1' }], [500, { 'X-Telemetry-Sample': '1', 'Retry-After': '60' }],
    [503, { 'X-Telemetry-Sample': '1', 'Retry-After': '60' }], [503, { 'X-Telemetry-Sample': '0', 'Retry-After': '60' }]]) {
    const { w, t } = await leftOut();
    w.answers.push(spec);
    t.sendToCollector(ep(), 'marker');
    await w.settle();
    const s = t.getTransportState();
    assert.deepEqual([w.requests.length, s.sampleRate, s.sampled, s.circuit], [2, 0.25, false, 'closed'], JSON.stringify(spec));
    t.close();
  }
  for (const [spec, rate] of [[[429, { 'X-Telemetry-Sample': '1', 'Retry-After': '60' }], 1], [[202, { 'X-Telemetry-Sample': '1', 'Retry-After': '60' }], 1],
    [[200, { 'X-Telemetry-Sample': '0.5' }], 0.5], [[204, { 'X-Telemetry-Sample': '1' }], 1]]) {
    const { w, t } = await leftOut();
    w.answers.push(spec);
    t.sendToCollector(ep(), 'marker');
    await w.settle();
    assert.equal(t.getTransportState().sampleRate, rate, JSON.stringify(spec));
    t.close();
  }
});

// The collector sends X-Telemetry-Sample 0 with a Retry-After for pauses it means to lift (collector/src/worker.js,
// guardFor): its storage, manual and d1-full pauses (202, 30 minutes), and its rate shed while one of those holds, which
// answers with the isolate's last sample before it knows whose device it is (a 202, or a 429 far over the rate, with the
// rate's wait). The review of Sat 12 Dec 2026 found that each stopped the tab until reload, a device of his included.
const PAUSE = [202, { 'Retry-After': '1800', 'X-Telemetry-Sample': '0' }];

test('a sample of 0 with a Retry-After holds every send exactly that long; then one episode alone probes for the rate, and its answer sets it', async () => {
  const w = makeWorld();
  const t = makeTransport(w, { batchDelayMs: 15_000 });
  w.answers.push('hang');
  t.sendToCollector(ep(), 'visit');
  t.sendToCollector(ep(), 'burst'); // waits behind it
  await w.settle();
  w.requests[0].resolve(answer(PAUSE));
  await w.settle();
  let s = t.getTransportState();
  assert.deepEqual([s.circuit, s.circuitOpen, s.sampleRate, s.circuitUntil - w.clock, s.backoffUntil - w.clock], ['open', true, 0, 30 * MIN, 30 * MIN]);
  assert.deepEqual([s.sentCount, s.refusedCount, s.consecutiveFailures, s.failedCount, s.queued, s.droppedCount], [0, 1, 0, 0, 0, 1],
    'answered and not stored: refused, no failure; what waited is dropped');
  assert.equal(w.timerCount(), 1, 'a timer ends the hold: it is no stop');

  // Nothing goes while it holds, not a marker, not a beacon; 'online' and the page shown do not cut the collector's wait.
  await w.advance(10 * MIN);
  w.win.fire('online');
  w.doc.fire('visibilitychange');
  for (const reason of ['marker', 'visit', 'hidden']) t.sendToCollector(ep(), reason);
  await w.advance(20 * MIN - 1);
  t.sendToCollector(ep(), 'visit');
  await w.settle();
  assert.deepEqual([w.requests.length, w.beacons.length, t.getTransportState().droppedCount], [1, 0, 5]);

  // The hold is over: the next episode goes alone; what comes while it waits or is out is left out.
  await w.advance(1);
  w.answers.push('hang');
  t.sendToCollector({ id: 'probe' }, 'burst');
  t.sendToCollector({ id: 'left out' }, 'burst');
  await w.advance(15_000);
  t.sendToCollector({ id: 'left out too' }, 'visit');
  await w.settle();
  assert.equal(w.requests.length, 2);
  assert.deepEqual(w.requests[1].episodes.map((e) => e.id), ['probe']);
  const tx = w.requests[1].episodes[0].tx;
  assert.deepEqual([tx.sample, tx.circuitOpenMs, tx.dropped, tx.shed, tx.refused], [0, 30 * MIN, 5, 0, 1], 'the probe says it went at a rate of 0, after half an hour held');
  assert.equal(t.getTransportState().shedCount, 2);

  // Still paused: the same answer holds it another 30 minutes, and no longer.
  w.requests[1].resolve(answer(PAUSE));
  await w.settle();
  s = t.getTransportState();
  assert.deepEqual([s.circuit, s.circuitUntil - w.clock, s.sampleRate], ['open', 30 * MIN, 0]);
  await w.advance(30 * MIN);

  // The pause is lifted: the probe hears 1, and every episode goes again.
  w.answers.push([200, { 'X-Telemetry-Sample': '1' }]);
  t.sendToCollector(ep(), 'visit');
  await w.settle();
  s = t.getTransportState();
  assert.deepEqual([s.circuit, s.circuitOpen, s.sampleRate, s.sampled, s.consecutiveFailures], ['closed', false, 1, true, 0]);
  for (let i = 0; i < 3; i++) { t.sendToCollector(ep(), 'visit'); await w.settle(); }
  assert.equal(w.requests.length, 6);
  t.close();
});

test('each pause the collector sends as a sample of 0 ends after its Retry-After; a rate shed to a device it has not recognised yet is over in minutes', async () => {
  for (const [status, retryAfterSec] of [[202, 1800], [202, 120], [429, 300]]) {
    const label = `${status} Retry-After ${retryAfterSec}`;
    const w = makeWorld();
    const t = makeTransport(w);
    w.answers.push([status, { 'Retry-After': String(retryAfterSec), 'X-Telemetry-Sample': '0' }]);
    t.sendToCollector(ep(), 'visit');
    await w.settle();
    let s = t.getTransportState();
    assert.deepEqual([s.circuit, s.sampleRate, s.circuitUntil - w.clock], ['open', 0, retryAfterSec * 1000], label);
    await w.advance(retryAfterSec * 1000 - 1);
    t.sendToCollector(ep(), 'visit');
    await w.settle();
    assert.equal(w.requests.length, 1, `${label}: held to the end`);
    await w.advance(1);
    w.answers.push([200, { 'X-Telemetry-Sample': '1' }]); // the collector lifted the pause, or knows the device for his now
    t.sendToCollector(ep(), 'visit');
    await w.settle();
    t.sendToCollector(ep(), 'visit');
    await w.settle();
    s = t.getTransportState();
    assert.equal(w.requests.length, 3, `${label}: the probe, then everything`);
    assert.deepEqual([s.circuit, s.sampleRate, s.consecutiveFailures], ['closed', 1, 0], label);
    t.close();
  }
});

test('a probe that fails, or that hears no rate, never leaves the tab silent', async () => {
  let w = makeWorld();
  let t = makeTransport(w);
  await sendThrough(w, t, [PAUSE]);
  // The probe fails: the circuit doubles the hold's 30 minutes to 60, and the rate stays 0.
  await sendThrough(w, t, [503]);
  let s = t.getTransportState();
  assert.deepEqual([s.circuit, s.circuitWindowMs, s.sampleRate, s.consecutiveFailures], ['open', 60 * MIN, 0, 1]);
  // A shed far over the rate answers the next probe with 0 and 5 minutes. A 429 with Retry-After is a refusal now, not
  // a failure (contract C; round 1 doubled the wait to an hour here), so the hold is its 5 minutes.
  await sendThrough(w, t, [[429, { 'Retry-After': '300', 'X-Telemetry-Sample': '0' }]]);
  s = t.getTransportState();
  assert.deepEqual([s.circuit, s.circuitUntil - w.clock, s.sampleRate, s.failedCount, s.refusedCount], ['open', 5 * MIN, 0, 1, 2]);
  // A network error on the next: the collector answered just before, so the wait starts again at 15 minutes.
  await sendThrough(w, t, [new TypeError('Failed to fetch')]);
  s = t.getTransportState();
  assert.deepEqual([s.circuit, s.circuitWindowMs], ['open', 15 * MIN]);
  // The rate comes back at 25 %: this session drew 0.5, so it is out, and says so.
  await sendThrough(w, t, [[200, { 'X-Telemetry-Sample': '0.25' }]]);
  s = t.getTransportState();
  assert.deepEqual([s.circuit, s.sampleRate, s.sampled], ['closed', 0.25, false]);
  assert.equal(w.requests.length, 5, 'one probe per wait');
  t.close();

  // The reviewer's probe P8: six hours after a sample of 0 with Retry-After 1800, after 'online', the page shown, a marker
  // and four visits, the tab had sent nothing more. Now the first of them is the probe, and a collector that names no
  // rate (one that does not sample) lets the rest go.
  w = makeWorld();
  t = makeTransport(w);
  w.answers.push(PAUSE);
  t.sendToCollector(ep(), 'visit');
  await w.settle();
  await w.advance(6 * 60 * MIN);
  w.win.fire('online');
  w.doc.fire('visibilitychange');
  for (let i = 0; i < 5; i++) { t.sendToCollector(ep(), i ? 'visit' : 'marker'); await w.advance(MIN); }
  s = t.getTransportState();
  assert.equal(w.requests.length, 6);
  assert.deepEqual([s.circuit, s.sampleRate, s.droppedCount, s.shedCount], ['closed', 1, 0, 0]);
  t.close();
});

// The page hiding beacons the queue, batch by batch. Round 1 sent each beacon the browser refused as a keepalive fetch
// beside the request already out: the browser's quota (64 KiB of keepalive bodies in flight, that request included)
// refused those too, each counted as the collector's failure, and three opened the circuit for 15 minutes (the review's
// probe P1). Late answers of those fetches could also reopen a stopped transport (probe P13).
test('the page hiding with beacons the browser refuses: no fetch beside the request out; what is left waits for the page to come back (the review\'s P1)', async () => {
  const w = makeWorld();
  const t = makeTransport(w, { batchDelayMs: 15_000 });
  let n = 0;
  w.beaconOk = () => (++n === 1); // the quota takes the first beacon only
  const big = () => ep({ pad: 'x'.repeat(4000) });
  w.answers.push('hang');
  t.sendToCollector(big(), 'visit');
  for (let i = 0; i < 16; i++) t.sendToCollector(big(), 'visit');
  w.doc.visibilityState = 'hidden';
  t.sendToCollector(big(), 'hidden');
  await w.settle();
  let s = t.getTransportState();
  assert.deepEqual(w.beacons.map((b) => b.ok), [true, false], 'it stops at the first refused beacon');
  assert.equal(w.out().length, 1, 'no fetch beside the request out');
  assert.deepEqual([s.sentCount, s.failedCount, s.droppedCount, s.queued, s.consecutiveFailures, s.circuit], [5, 0, 0, 12, 0, 'closed']);

  // The request out is answered while the page is still hidden: nothing more goes by fetch, and what comes meanwhile
  // joins only up to a batch (the queue holds more than one already, so both are dropped).
  w.requests[0].resolve(answer(200));
  await w.advance(10 * MIN);
  t.sendToCollector(ep(), 'burst');
  t.sendToCollector(ep(), 'marker');
  await w.advance(MIN);
  s = t.getTransportState();
  assert.equal(w.requests.length, 1, 'fetches wait for the page');
  assert.deepEqual([s.sentCount, s.queued, s.droppedCount], [6, 12, 2]);

  // Shown again: what waited goes, a batch at a time.
  w.doc.visibilityState = 'visible';
  w.doc.fire('visibilitychange');
  await w.advance(5_000);
  s = t.getTransportState();
  assert.deepEqual(w.requests.slice(1).map((r) => r.episodes.length), [5, 5, 2]);
  const ids = w.requests.slice(1).flatMap((r) => r.episodes.map((e) => e.id));
  assert.deepEqual(ids, [...ids].sort((a, b) => a - b), 'in the order they were made: the refused batch went back at the head');
  assert.deepEqual([s.sentCount, s.failedCount, s.droppedCount, s.queued, counted(s)], [18, 0, 2, 0, 20], 'every one of the 20 counted');
  t.close();

  // Shown, then hidden again before what waited went (it goes a second after the page is shown): it goes all the same,
  // since being shown ended the wait; only a beacon refused again would start another.
  const w3 = makeWorld();
  const t3 = makeTransport(w3, { batchDelayMs: 15_000 });
  w3.beaconOk = () => false;
  w3.answers.push('hang');
  t3.sendToCollector(ep(), 'visit');
  w3.doc.visibilityState = 'hidden';
  t3.sendToCollector(ep(), 'hidden'); // refused, with a request out: it waits for the page
  w3.requests[0].resolve(answer(200));
  await w3.advance(MIN);
  assert.deepEqual([w3.requests.length, t3.getTransportState().queued], [1, 1]);
  w3.doc.visibilityState = 'visible';
  w3.doc.fire('visibilitychange');
  await w3.advance(500);
  w3.doc.visibilityState = 'hidden';
  w3.doc.fire('visibilitychange');
  await w3.advance(500);
  assert.deepEqual([w3.requests.length, t3.getTransportState().queued], [2, 0], 'shown once is enough');
  t3.close();

  // With no document to say the page is hidden, nothing waits for it to be shown: what a refused beacon left goes after
  // the answer to the request out, as any queue does.
  const w4 = makeWorld();
  const t4 = makeTransport(w4, { batchDelayMs: 15_000, doc: null });
  w4.beaconOk = () => false;
  w4.answers.push('hang');
  t4.sendToCollector(ep(), 'visit');
  t4.sendToCollector(ep(), 'pagehide');
  assert.deepEqual([w4.beacons.length, t4.getTransportState().queued], [1, 1]);
  w4.requests[0].resolve(answer(200));
  await w4.advance(20);
  assert.deepEqual([w4.requests.length, t4.getTransportState().queued, t4.getTransportState().sentCount], [2, 0, 2]);
  t4.close();

  // Hidden again before it comes back, or gone (pagehide): the beacons try again first.
  const w2 = makeWorld();
  const t2 = makeTransport(w2, { batchDelayMs: 15_000 });
  w2.beaconOk = () => false;
  w2.answers.push('hang');
  t2.sendToCollector(ep(), 'visit');
  for (let i = 0; i < 6; i++) t2.sendToCollector(ep(), 'visit');
  w2.doc.visibilityState = 'hidden';
  t2.sendToCollector(ep(), 'hidden');
  await w2.settle();
  assert.deepEqual([w2.beacons.length, t2.getTransportState().queued], [1, 7]);
  w2.requests[0].resolve(answer(200));
  await w2.settle();
  w2.beaconOk = () => true; // the quota is free again
  t2.sendToCollector(ep(), 'pagehide');
  const s2 = t2.getTransportState();
  assert.deepEqual(w2.beacons.slice(1).map((b) => b.ok), [true, true], 'pagehide beacons what waited');
  assert.deepEqual([s2.sentCount, s2.queued, w2.requests.length], [9, 0, 1]);
  t2.close();
});

test('with no request out, a refused beacon gets one keepalive fetch: lost, its episodes count as dropped and move no wait; answered, the answer counts', async () => {
  const w = makeWorld();
  const t = makeTransport(w, { batchDelayMs: 15_000 });
  w.beaconOk = () => false;
  w.answers.push(new TypeError('Failed to fetch')); // the same quota refuses the fetch
  for (let i = 0; i < 3; i++) t.sendToCollector(ep(), 'burst');
  w.doc.visibilityState = 'hidden';
  t.sendToCollector(ep(), 'hidden');
  await w.settle();
  assert.deepEqual([w.beacons.length, w.requests.length, w.requests[0].episodes.length, w.requests[0].init.keepalive], [1, 1, 4, true]);
  let s = t.getTransportState();
  assert.deepEqual([s.sentCount, s.failedCount, s.droppedCount, s.consecutiveFailures, s.failureRun, s.circuit, s.backoffUntil, s.lastError],
    [0, 0, 4, 0, 0, 'closed', 0, 'keepalive-lost']);
  for (let i = 0; i < 3; i++) {
    w.answers.push(new TypeError('Failed to fetch'));
    t.sendToCollector(ep(), 'hidden');
    await w.settle();
  }
  s = t.getTransportState();
  assert.deepEqual([w.requests.length, s.droppedCount, s.consecutiveFailures, s.circuit], [4, 7, 0, 'closed'], 'three lost in a row open no circuit');
  // The collector's own answer to such a fetch is real news, and counts as any answer does.
  w.answers.push(500);
  t.sendToCollector(ep(), 'hidden');
  await w.settle();
  s = t.getTransportState();
  assert.deepEqual([s.failedCount, s.consecutiveFailures, s.lastStatus], [1, 1, 500]);
  t.close();

  // One that never answers times out as any request does (round 1 gave it no timeout): dropped, and the one-request rule
  // is free again. Its lastStatus is 0, as for any network error (contract A), not the status of the answer before it.
  const w2 = makeWorld();
  const t2 = makeTransport(w2, { batchDelayMs: 15_000 });
  t2.sendToCollector(ep(), 'visit'); // answered 200
  await w2.settle();
  w2.beaconOk = () => false;
  w2.answers.push('hang');
  w2.doc.visibilityState = 'hidden';
  t2.sendToCollector(ep(), 'hidden');
  await w2.advance(7_999);
  assert.deepEqual([t2.getTransportState().inFlight, t2.getTransportState().lastStatus], [1, 200]);
  await w2.advance(1);
  s = t2.getTransportState();
  assert.deepEqual([s.inFlight, s.droppedCount, s.consecutiveFailures, s.lastError, s.lastStatus], [0, 1, 0, 'keepalive-lost', 0]);
  w2.doc.visibilityState = 'visible';
  t2.sendToCollector(ep(), 'visit');
  await w2.settle();
  assert.deepEqual([w2.requests.length, t2.getTransportState().sentCount], [3, 2]);
  t2.close();

  // What a second refused beacon kept behind the lost one goes on after it, as after any answer: here a pagehide while
  // the page still says it is visible (Safari's order), so nothing waits for it to be shown. (Round 2's fuzzer, seed
  // 50612: it waited for the next episode, and at a sample of 0 that one is left out.)
  const w3 = makeWorld();
  const t3 = makeTransport(w3, { batchDelayMs: 15_000 });
  w3.beaconOk = () => false;
  w3.answers.push('hang');
  t3.sendToCollector(ep(), 'pagehide'); // refused, none out: the keepalive fetch
  const kept = ep();
  t3.sendToCollector(kept, 'pagehide'); // refused, one out: kept
  assert.deepEqual([w3.requests.length, t3.getTransportState().queued], [1, 1]);
  w3.requests[0].reject(new TypeError('Failed to fetch'));
  await w3.advance(20);
  s = t3.getTransportState();
  assert.deepEqual([w3.requests.length, w3.requests[1].episodes.map((e) => e.id), s.queued, s.droppedCount, s.sentCount], [2, [kept.id], 0, 1, 1]);
  t3.close();
});

test('a stop stays a stop as the page hides: with every beacon refused, nothing goes beside the request whose answer stops it (the review\'s probe P13)', async () => {
  for (const stopWith of [403, [200, { 'X-Telemetry-Sample': '0' }]]) {
    const label = JSON.stringify(stopWith);
    const w = makeWorld();
    const t = makeTransport(w, { batchDelayMs: 15_000 });
    w.beaconOk = () => false;
    for (let i = 0; i < 4; i++) w.answers.push('hang');
    const padded = () => ep({ pad: 'x'.repeat(3000) });
    t.sendToCollector(padded(), 'visit');
    for (let i = 0; i < 15; i++) t.sendToCollector(padded(), 'visit');
    w.doc.visibilityState = 'hidden';
    t.sendToCollector(padded(), 'hidden');
    await w.settle();
    assert.deepEqual([w.out().length, w.beacons.length, t.getTransportState().queued], [1, 1, 16], `${label}: one request out, none beside it`);
    w.requests[0].resolve(answer(stopWith));
    await w.settle();
    const s = t.getTransportState();
    assert.deepEqual([s.circuit, s.queued, s.droppedCount, counted(s), w.timerCount()], ['stopped', 0, 16, 17, 0], label);
    await w.advance(3 * 60 * MIN);
    w.doc.visibilityState = 'visible';
    w.doc.fire('visibilitychange');
    w.win.fire('online');
    t.sendToCollector(ep(), 'visit');
    t.sendToCollector(ep(), 'hidden');
    await w.settle();
    assert.deepEqual([w.requests.length, w.beacons.length], [1, 1], `${label}: nothing goes again`);
    t.close();
  }
});

// Contract A of round 2 of the audit: fifteen fields. sinceInputMs changed meaning: round 1 filled it from the skip log's
// clock, which also moves on skips, pops, ghosts and tiers with nobody there; that is sinceActivityMs now, and
// sinceInputMs comes from the transport's own input listeners (the next test).
const TX_KEYS = ['v', 'sent', 'refused', 'failed', 'dropped', 'shed', 'circuitOpenMs', 'lastStatus', 'sample', 'sinceInputMs', 'sinceActivityMs',
  'visible', 'focused', 'online', 'auto'];

test('every episode sent carries the transport stamp `tx`, the fifteen fields of contract A; the entry the page keeps is left as it was', async () => {
  const w = makeWorld();
  const t = makeTransport(w, { batchDelayMs: 15_000 });
  w.lastInputAt = w.clock - 4321; // the skip log last noted something 4.3 s ago
  const entry = { id: 'a', reason: 'visit', skips: 2 };
  const keys = Object.keys(entry);
  t.sendToCollector(entry, 'visit');
  await w.settle();
  assert.deepEqual(Object.keys(entry), keys, 'no tx on the entry itself');
  assert.deepEqual(w.requests[0].episodes[0], {
    ...entry,
    tx: { v: 1, sent: 0, refused: 0, failed: 0, dropped: 0, shed: 0, circuitOpenMs: 0, lastStatus: 0, sample: 1, sinceInputMs: null, sinceActivityMs: 4321,
      visible: true, focused: true, online: true, auto: false },
  });
  assert.deepEqual(Object.keys(w.requests[0].episodes[0].tx), TX_KEYS, 'these keys and no others');
  assert.match(w.requests[0].body, /"sinceInputMs":null/, 'no input yet goes as null, which JSON keeps');

  w.win.fire('pointerdown'); // a person touches the page
  w.answers.push(500);
  t.sendToCollector({ id: 'b' }, 'visit'); // fails, and pauses 60 s
  await w.settle();
  t.sendToCollector({ id: 'c' }, 'visit'); // held by the pause: dropped
  await w.advance(60_000);
  w.focused = false;
  w.doc.visibilityState = 'hidden';
  t.sendToCollector({ id: 'd' }, 'hidden');
  assert.equal(w.beacons.length, 1);
  const d = episodesOf(await w.beacons[0].data.text())[0];
  assert.deepEqual(d.tx, { v: 1, sent: 1, refused: 0, failed: 1, dropped: 1, shed: 0, circuitOpenMs: 60_000, lastStatus: 500, sample: 1,
    sinceInputMs: 60_000, sinceActivityMs: 64_321, visible: false, focused: false, online: true, auto: false });

  // A 202 stores nothing: the next stamp says refused, not sent.
  w.focused = true;
  w.doc.visibilityState = 'visible';
  w.answers.push(202);
  t.sendToCollector({ id: 'e' }, 'visit');
  await w.settle();
  t.sendToCollector({ id: 'f' }, 'visit');
  await w.settle();
  assert.deepEqual([w.lastTx().sent, w.lastTx().refused, w.lastTx().lastStatus], [2, 1, 202]);

  // In a batch each episode carries its own stamp, as it stood when the episode was made.
  t.sendToCollector({ id: 'g' }, 'burst');
  w.lastInputAt = w.clock;
  w.win.fire('keydown');
  t.sendToCollector({ id: 'h' }, 'visit');
  await w.settle();
  const batch = w.requests[w.requests.length - 1].episodes;
  assert.deepEqual(batch.map((e) => [e.id, e.tx.sent, e.tx.sinceInputMs, e.tx.sinceActivityMs]), [['g', 3, 60_000, 64_321], ['h', 3, 0, 0]]);
  t.close();
});

// sinceInputMs feeds the collector's rule for unattended episodes (a hidden tab, or five minutes with no input), which
// it thins for busy devices that are not his. So it must count a person's input, and nothing else.
test('sinceInputMs is the time since a person pressed, dragged, scrolled or typed, heard by passive capture listeners of the transport\'s own; sinceActivityMs is the skip log\'s clock', async () => {
  const w = makeWorld();
  let nowCalls = 0;
  const t = makeTransport(w, { now: () => { nowCalls += 1; return w.clock; } });
  for (const type of INPUT_TYPES) {
    assert.equal(w.win.listenerCount(type), 1, `${type}: registered once, on window`);
    assert.deepEqual(w.win.optionsOf(type), { capture: true, passive: true }, `${type}: capture, so nothing stops it first; passive, so no scroll waits`);
  }
  const stampNow = async () => { t.sendToCollector(ep(), 'visit'); await w.settle(); return w.lastTx(); };
  assert.equal((await stampNow()).sinceInputMs, null, 'none yet: null, and not the age of the page');

  // gesturestart and gesturechange: Safari on a Mac sends a pinch or a twist on the trackpad as these alone (the round-2
  // review: without them his pinches and twists in Safari read as nobody there).
  const counts = [['pointerdown', {}], ['wheel', {}], ['keydown', {}], ['touchstart', {}], ['pointermove', { buttons: 1, pointerType: 'mouse' }],
    ['pointermove', { buttons: 1, pointerType: 'touch' }], ['pointermove', { buttons: 0, pointerType: 'touch' }], ['pointermove', { buttons: 0, pointerType: 'pen', pressure: 0.4 }],
    ['pointerdown', { isTrusted: true }], ['gesturestart', { isTrusted: true, scale: 1, rotation: 0 }], ['gesturechange', { isTrusted: true, scale: 0.8, rotation: 12 }]];
  for (const [type, fields] of counts) {
    await w.advance(10 * MIN);
    const before = nowCalls;
    w.win.fire(type, fields);
    assert.equal(nowCalls - before, 1, `${type} ${JSON.stringify(fields)}: one read of the clock, one store`);
    await w.advance(1234);
    assert.equal((await stampNow()).sinceInputMs, 1234, `${type} ${JSON.stringify(fields)}`);
  }
  // Hover is nobody's act, and an event the page made itself (src/perf.js drives its gestures so) is no input.
  const none = [['pointermove', { buttons: 0, pointerType: 'mouse' }], ['pointermove', { buttons: 0, pointerType: 'pen', pressure: 0 }], ['pointermove', {}],
    ['pointerdown', { isTrusted: false }], ['pointermove', { buttons: 1, isTrusted: false }], ['keydown', { isTrusted: false }],
    ['gesturechange', { isTrusted: false, scale: 1.2 }], ['gestureend', { isTrusted: true }]];
  for (const [type, fields] of none) {
    const before = (await stampNow()).sinceInputMs, calls = nowCalls;
    w.win.fire(type, fields);
    assert.equal(nowCalls, calls, `${type} ${JSON.stringify(fields)}: not even a read of the clock`);
    await w.advance(1000);
    assert.equal((await stampNow()).sinceInputMs, before + 1000, `${type} ${JSON.stringify(fields)}`);
  }
  // sinceActivityMs: the skip log's clock, which moves on skips and pops with nobody there; input does not move it.
  w.lastInputAt = w.clock - 777;
  w.win.fire('pointerdown');
  const tx = await stampNow();
  assert.deepEqual([tx.sinceInputMs, tx.sinceActivityMs], [0, 777]);
  assert.equal(t.getTransportState().sinceInputMs, 0, 'getTransportState says it too');

  // setEndpoint is no new session of input; close() takes the listeners away.
  t.setEndpoint(EP);
  for (const type of INPUT_TYPES) assert.equal(w.win.listenerCount(type), 1, type);
  t.close();
  for (const type of INPUT_TYPES) assert.equal(w.win.listenerCount(type), 0, `${type}: close() takes it away`);

  // A handler never throws into the page, whatever the event or the clock does.
  const handlers = {};
  const win = { addEventListener: (type, fn) => { handlers[type] = fn; }, removeEventListener: () => {} };
  let clockBroken = false;
  const w2 = makeWorld();
  const t2 = makeTransport(w2, { win, now: () => { if (clockBroken) throw new Error('clock'); return w2.clock; } });
  const evil = {};
  for (const k of ['buttons', 'pointerType', 'pressure', 'isTrusted']) Object.defineProperty(evil, k, { get: () => { throw new Error(k); } });
  for (const type of INPUT_TYPES) {
    assert.doesNotThrow(() => handlers[type](evil), type);
    assert.doesNotThrow(() => handlers[type](null), type);
  }
  clockBroken = true;
  for (const type of INPUT_TYPES) assert.doesNotThrow(() => handlers[type]({ buttons: 1, pointerType: 'mouse' }), type);
  clockBroken = false;
  assert.equal(t2.getTransportState().sinceInputMs, null, 'none of them counted');
  handlers.pointerdown({ isTrusted: true });
  assert.equal(t2.getTransportState().sinceInputMs, 0, 'and the next real one does');
  t2.close();
});

// The collector's attendance rule (collector/src/ingest-guard.js, isUnattendedEpisode) reads sinceInputMs. The episode
// a switch to another tab or app hands over is made once the page already says it is hidden (src/skip-log.js flushes
// it in its visibilitychange handler, reason 'hidden'), so its visible is false however recently a person acted;
// sinceInputMs still says when they did (the round-2 review's first finding, which the collector answered by no longer
// reading visible false as nobody there). A navigation or a reload hands its episode over on pagehide, which comes
// before the page is hidden, so in Chrome that one says visible (round 3's check); a close was not tried, and Chrome
// can take a closing tab off the screen before it unloads it, so that one may say hidden. The input clock decides
// either way.
test('the episode the page hides on says visible false, and how long ago the person last acted', async () => {
  const w = makeWorld();
  const t = makeTransport(w, { batchDelayMs: 15_000 });
  w.win.fire('pointerdown', { isTrusted: true, pointerType: 'touch', buttons: 1 });
  await w.advance(1000);
  t.sendToCollector(ep({ id: 'stroke' }), 'burst'); // waits for its batch
  await w.advance(1000);
  w.doc.visibilityState = 'hidden'; w.focused = false; w.doc.fire('visibilitychange');
  t.sendToCollector(ep({ id: 'hide' }), 'hidden');
  await w.settle();
  const eps = [];
  for (const b of w.beacons) eps.push(...episodesOf(await b.data.text()));
  assert.deepEqual(eps.map((e) => [e.id, e.tx.visible, e.tx.focused, e.tx.sinceInputMs]), [['stroke', true, true, 1000], ['hide', false, false, 2000]]);
  t.close();
});

test('circuitOpenMs counts the time held: the pauses, then the circuit until its timer fires, even late after a sleep', async () => {
  const w = makeWorld();
  const t = makeTransport(w);
  await openTheCircuit(w, t);
  w.clock += 40 * MIN; // asleep: the clock moved on and the timer did not fire
  await w.advance(0); // awake: the overdue timer fires now
  assert.equal(t.getTransportState().circuit, 'half-open');
  t.sendToCollector(ep(), 'visit');
  await w.settle();
  assert.equal(w.lastTx().circuitOpenMs, 60_000 + 180_000 + 40 * MIN);
  assert.equal(t.getTransportState().circuitOpenMs, 60_000 + 180_000 + 40 * MIN, 'getTransportState says the same');
  t.close();
});

// The review's probe P12: the held time is a sum of spans of the wall clock, which goes back when the device sets its
// time. What is reported never goes back, so the collector never reads a session as having been held less than before.
test('circuitOpenMs never decreases, even when the wall clock steps back (the review\'s P12)', async () => {
  const w = makeWorld();
  const t = makeTransport(w);
  await openTheCircuit(w, t);
  await w.advance(10 * MIN);
  w.win.fire('online'); // the hold ends; the probe goes and closes the circuit
  t.sendToCollector(ep(), 'visit');
  await w.settle();
  const held = 60_000 + 180_000 + 10 * MIN;
  assert.deepEqual([t.getTransportState().circuit, w.lastTx().circuitOpenMs], ['closed', held]);
  w.clock -= 5 * MIN; // back into the span that was held
  t.sendToCollector(ep(), 'visit');
  await w.settle();
  assert.deepEqual([w.lastTx().circuitOpenMs, t.getTransportState().circuitOpenMs], [held, held]);
  t.close();

  // The reviewer's case: an hour back in the middle of a 60 s pause.
  const w2 = makeWorld();
  const t2 = makeTransport(w2);
  w2.answers.push(500);
  t2.sendToCollector(ep(), 'visit');
  await w2.settle();
  const seen = [t2.getTransportState().circuitOpenMs];
  await w2.advance(30_000);
  seen.push(t2.getTransportState().circuitOpenMs);
  w2.clock -= 60 * MIN;
  seen.push(t2.getTransportState().circuitOpenMs);
  await w2.advance(10 * MIN);
  seen.push(t2.getTransportState().circuitOpenMs);
  assert.deepEqual(seen, [0, 30_000, 30_000, 30_000]);
  t2.close();
});

// Contract A: each episode handed over ends in one of the five counts, or is still queued or out. setEndpoint and close()
// end this session's sending, so what they leave behind is dropped: round 1 counted it nowhere (the review's P7, P11).
test('setEndpoint and close() count what they leave behind as dropped: requests out, what waited offline, what a refused beacon kept (the review\'s P7 and P11)', async () => {
  const whole = (s) => counted(s) + s.queued + s.inFlightEpisodes;

  // close() with a batch of five out, then its late answer.
  {
    const w = makeWorld();
    const t = makeTransport(w, { batchDelayMs: 15_000 });
    w.answers.push('hang');
    for (let i = 0; i < 5; i++) t.sendToCollector(ep(), 'burst');
    await w.settle();
    let s = t.getTransportState();
    assert.deepEqual([w.requests.length, s.inFlightEpisodes, counted(s), whole(s)], [1, 5, 0, 5]);
    t.close();
    s = t.getTransportState();
    assert.deepEqual([s.droppedCount, s.inFlightEpisodes, counted(s)], [5, 0, 5]);
    w.requests[0].resolve(answer(200));
    await w.settle();
    s = t.getTransportState();
    assert.deepEqual([s.sentCount, s.droppedCount, counted(s)], [0, 5, 5], 'the late answer counts them no second time');
  }
  // setEndpoint with a batch out and a queue behind it: the queue and the batch are dropped, and the new endpoint sends.
  {
    const w = makeWorld();
    const t = makeTransport(w, { batchDelayMs: 15_000 });
    w.answers.push('hang');
    for (let i = 0; i < 7; i++) t.sendToCollector(ep(), 'burst');
    await w.settle();
    let s = t.getTransportState();
    assert.deepEqual([s.inFlightEpisodes, s.queued, whole(s)], [5, 2, 7]);
    t.setEndpoint(EP);
    s = t.getTransportState();
    assert.deepEqual([s.droppedCount, s.queued, s.inFlightEpisodes, whole(s)], [7, 0, 0, 7]);
    w.requests[0].resolve(answer(500));
    await w.settle();
    s = t.getTransportState();
    assert.deepEqual([s.failedCount, s.consecutiveFailures, whole(s)], [0, 0, 7]);
    t.sendToCollector(ep(), 'visit');
    await w.settle();
    s = t.getTransportState();
    assert.deepEqual([w.requests.length, s.sentCount, whole(s)], [2, 1, 8]);
    t.close();
  }
  // Offline: the page hides and goes. Nothing could send what waited, and close() says so.
  {
    const w = makeWorld({ onLine: false });
    const t = makeTransport(w);
    for (const reason of ['burst', 'hidden', 'pagehide']) t.sendToCollector(ep(), reason);
    let s = t.getTransportState();
    assert.deepEqual([w.requests.length, w.beacons.length, s.queued, counted(s)], [0, 0, 3, 0]);
    t.close();
    s = t.getTransportState();
    assert.deepEqual([w.beacons.length, s.queued, s.droppedCount, counted(s)], [0, 0, 3, 3]);
  }
  // Beacons refused as the page hides, with a keepalive fetch out: close() tries the beacon once more, then drops what
  // is left and what is out.
  {
    const w = makeWorld();
    const t = makeTransport(w);
    w.beaconOk = () => false;
    w.answers.push('hang');
    w.doc.visibilityState = 'hidden';
    for (let i = 0; i < 3; i++) t.sendToCollector(ep(), 'hidden');
    await w.settle();
    let s = t.getTransportState();
    assert.deepEqual([w.requests.length, s.inFlightEpisodes, s.queued, counted(s)], [1, 1, 2, 0]);
    const tried = w.beacons.length;
    t.close();
    s = t.getTransportState();
    assert.deepEqual([w.beacons.length - tried, s.queued, s.droppedCount, counted(s)], [1, 0, 3, 3]);
    w.requests[0].reject(new TypeError('Failed to fetch'));
    await w.settle();
    assert.deepEqual([t.getTransportState().droppedCount, counted(t.getTransportState())], [3, 3]);
  }
});

test('auto marks webdriver, auto=1 or lab=1 in the address, and HeadlessChrome; nothing else', async () => {
  const autoOf = (worldOpts, opts) => { const w = makeWorld(worldOpts); const t = makeTransport(w, opts); const a = t.getTransportState().auto; t.close(); return a; };
  assert.equal(autoOf({}, {}), false);
  assert.equal(autoOf({ webdriver: true }, {}), true);
  assert.equal(autoOf({}, { isWebdriver: true }), true);
  assert.equal(autoOf({}, { searchStr: `?skiplog=${EP}&lab=1` }), true);
  assert.equal(autoOf({}, { searchStr: '?auto=1' }), true);
  assert.equal(autoOf({}, { hashStr: '#k=3333&auto=1' }), true);
  assert.equal(autoOf({}, { hashStr: '#lab=1&print=jets' }), true);
  assert.equal(autoOf({ userAgent: 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) HeadlessChrome/131.0.0.0 Safari/537.36' }, {}), true);
  for (const hashStr of ['#k=3333&lab=0', '#k=3333&lab=10', '#autolab=1', '#k=auto=1x', '#k=3333&auto=true']) {
    assert.equal(autoOf({}, { hashStr }), false, hashStr);
  }
  const w = makeWorld();
  const t = makeTransport(w, { hashStr: '#k=3333&lab=1' });
  t.sendToCollector(ep(), 'visit');
  await w.settle();
  assert.equal(w.lastTx().auto, true, 'the stamp carries it');
  t.close();
});

test('with no page globals, or with globals that throw, it neither throws into the page nor guesses', async () => {
  const pick = (tx) => ({ visible: tx.visible, focused: tx.focused, online: tx.online, auto: tx.auto });

  let w = makeWorld();
  let t = makeTransport(w, { win: null, doc: null, nav: null });
  t.sendToCollector(ep(), 'visit');
  await w.settle();
  assert.equal(w.requests.length, 1);
  assert.deepEqual(pick(w.lastTx()), { visible: false, focused: false, online: true, auto: false });
  t.close();

  const boom = () => { throw new Error('Access is denied for this document.'); };
  const nav = {};
  for (const k of ['onLine', 'webdriver', 'userAgent']) Object.defineProperty(nav, k, { get: boom });
  const doc = { addEventListener: boom, removeEventListener: boom, hasFocus: boom };
  Object.defineProperty(doc, 'visibilityState', { get: boom });
  const win = { addEventListener: boom, removeEventListener: boom };
  w = makeWorld();
  assert.doesNotThrow(() => { t = makeTransport(w, { nav, doc, win, getLastActivityAt: boom }); });
  assert.doesNotThrow(() => t.sendToCollector(ep(), 'visit'));
  await w.settle();
  assert.equal(w.requests.length, 1);
  // No listener took, so no input was heard (null), and a skip log clock that throws reads as now (0).
  assert.deepEqual({ ...pick(w.lastTx()), sinceInputMs: w.lastTx().sinceInputMs, sinceActivityMs: w.lastTx().sinceActivityMs },
    { visible: false, focused: false, online: true, auto: false, sinceInputMs: null, sinceActivityMs: 0 });
  assert.doesNotThrow(() => t.getTransportState());
  assert.doesNotThrow(() => t.close());

  // An entry JSON cannot write (a BigInt) is dropped, and the page's flush goes on.
  w = makeWorld();
  t = makeTransport(w);
  assert.doesNotThrow(() => t.sendToCollector({ id: 1, n: 10n }, 'visit'));
  assert.equal(t.getTransportState().droppedCount, 1);
  t.close();

  // With no option naming them, it reads the page's own globals.
  const saved = Object.fromEntries(['document', 'window', 'navigator'].map((k) => [k, Object.getOwnPropertyDescriptor(globalThis, k)]));
  const gDoc = { visibilityState: 'visible', hasFocus: () => true, listeners: 0, addEventListener() { this.listeners += 1; }, removeEventListener() { this.listeners -= 1; } };
  const gWin = { listeners: 0, addEventListener() { this.listeners += 1; }, removeEventListener() { this.listeners -= 1; } };
  try {
    Object.defineProperty(globalThis, 'document', { value: gDoc, configurable: true, writable: true });
    Object.defineProperty(globalThis, 'window', { value: gWin, configurable: true, writable: true });
    Object.defineProperty(globalThis, 'navigator', { value: { onLine: true, userAgent: 'Mozilla/5.0 HeadlessChrome/131.0' }, configurable: true, writable: true });
    w = makeWorld();
    t = makeTransport(w, { win: undefined, doc: undefined, nav: undefined });
    assert.deepEqual([gDoc.listeners, gWin.listeners], [1, 8], "visibilitychange; 'online' and the seven kinds of input");
    t.sendToCollector(ep(), 'visit');
    await w.settle();
    assert.deepEqual(pick(w.lastTx()), { visible: true, focused: true, online: true, auto: true });
    t.close();
    assert.deepEqual([gDoc.listeners, gWin.listeners], [0, 0], 'close() takes them away');
  } finally {
    for (const [k, desc] of Object.entries(saved)) { if (desc) Object.defineProperty(globalThis, k, desc); else delete globalThis[k]; }
  }
});

test('the old gates hold: no endpoint by default under webdriver or off the allowed hosts; ?skiplog= sets one', () => {
  const w = makeWorld();
  const endpointOf = (o) => {
    const t = createTelemetryTransport({ storage: memoryStorage(), defaultEndpoint: EP, setTimer: w.setTimer, clearTimer: w.clearTimer, win: null, doc: null, nav: null, ...o });
    const e = t.getEndpoint();
    t.close();
    return e;
  };
  assert.equal(endpointOf({ hostname: 'yaroslavvb.github.io' }), EP);
  assert.equal(endpointOf({ hostname: '371a9822-e127-4920-b38b-4e5628a3b803.spacesheep.app' }), EP);
  assert.equal(endpointOf({ hostname: 'yaroslavvb.github.io', isWebdriver: true }), '');
  assert.equal(endpointOf({ hostname: 'yaroslavvb.github.io', isWebdriver: true, searchStr: `?skiplog=${EP}` }), EP);
  assert.equal(endpointOf({ hostname: '127.0.0.1' }), '');
  assert.equal(endpointOf({ hostname: 'yaroslavvb.github.io', hashStr: '#k=3333&skiplog=off' }), '');
});

test('an answer still out when setEndpoint resets the health counts for nothing', async () => {
  const w = makeWorld();
  const t = makeTransport(w);
  w.answers.push('hang');
  t.sendToCollector(ep(), 'visit');
  await w.settle();
  t.setEndpoint(EP);
  let s = t.getTransportState();
  // Its episode is counted as dropped when setEndpoint lets it go (the review's P7); the request is still out, though.
  assert.deepEqual([s.inFlight, s.inFlightEpisodes, s.droppedCount, counted(s)], [1, 0, 1, 1]);
  w.requests[0].resolve(answer(500));
  await w.settle();
  s = t.getTransportState();
  assert.deepEqual([s.inFlight, s.consecutiveFailures, s.backoffUntil, s.lastStatus, s.circuit], [0, 0, 0, 0, 'closed']);
  assert.deepEqual([s.failedCount, s.droppedCount, s.inFlightEpisodes, counted(s)], [0, 1, 0, 1], 'the late 500 counts it no second time');
  t.close();

  // It still frees the one request out: what a refused beacon kept behind it goes on. (Round 2's fuzzer, seed 51112:
  // it waited for the next episode.)
  const w2 = makeWorld();
  const t2 = makeTransport(w2, { batchDelayMs: 15_000 });
  w2.answers.push('hang');
  t2.sendToCollector(ep(), 'visit');
  t2.setEndpoint(EP);
  w2.beaconOk = () => false;
  const kept = ep();
  t2.sendToCollector(kept, 'pagehide'); // refused, the old request out: kept
  w2.requests[0].resolve(answer(200));
  await w2.advance(20);
  s = t2.getTransportState();
  assert.deepEqual([w2.requests.length, w2.requests[1].episodes.map((e) => e.id), s.queued, s.sentCount, s.droppedCount], [2, [kept.id], 0, 1, 1]);
  t2.close();
});

test('a fetch that throws at once is a failure, and does not wedge the one-request-at-a-time rule', async () => {
  const w = makeWorld();
  let calls = 0;
  const t = makeTransport(w, { fetchFn: () => { calls += 1; if (calls === 1) throw new TypeError('Failed to execute fetch'); return Promise.resolve(answer(200)); } });
  t.sendToCollector(ep(), 'visit');
  await w.settle();
  let s = t.getTransportState();
  assert.deepEqual([s.inFlight, s.consecutiveFailures, s.lastError, s.failedCount], [0, 1, 'network-error', 1]);
  await w.advance(60_000);
  t.sendToCollector(ep(), 'visit');
  await w.settle();
  s = t.getTransportState();
  assert.deepEqual([calls, s.sentCount, s.consecutiveFailures], [2, 1, 0]);
  t.close();
});

test('a request that hangs past its timeout is a failure, and so are 500s; the episodes in them count as failed', async () => {
  const w = makeWorld();
  const t = makeTransport(w, { requestTimeoutMs: 8000 });
  w.answers.push('hang');
  t.sendToCollector(ep(), 'visit');
  await w.advance(7999);
  assert.equal(t.getTransportState().inFlight, 1);
  await w.advance(1);
  let s = t.getTransportState();
  assert.deepEqual([s.inFlight, s.lastError, s.consecutiveFailures, s.failedCount, s.droppedCount], [0, 'timeout', 1, 1, 0]);
  t.close();
});

test('getTransportState keeps its old fields and adds the new ones; close() takes its listeners and timer away', async () => {
  const w = makeWorld();
  const t = makeTransport(w);
  for (const k of ['endpoint', 'circuitOpen', 'consecutiveFailures', 'backoffUntil', 'inFlight', 'droppedCount', 'sampleRate', 'lastStatus', 'lastError',
    'circuit', 'circuitUntil', 'circuitWindowMs', 'sentCount', 'failedCount', 'shedCount', 'circuitOpenMs', 'queued', 'sessionDraw', 'sampled', 'online', 'auto',
    'refusedCount', 'inFlightEpisodes', 'failureRun', 'sinceInputMs', 'lastAskedAt']) {
    assert.ok(k in t.getTransportState(), k);
  }
  assert.equal(t.getTransportState().sessionDraw, 0.5);
  const listeners = () => [w.win.listenerCount('online'), w.doc.listenerCount('visibilitychange'), ...INPUT_TYPES.map((type) => w.win.listenerCount(type))];
  assert.deepEqual(listeners(), [1, 1, 1, 1, 1, 1, 1, 1, 1]);
  await openTheCircuit(w, t);
  assert.equal(w.timerCount(), 1, 'the circuit timer');
  t.close();
  assert.deepEqual([...listeners(), w.timerCount()], [0, 0, 0, 0, 0, 0, 0, 0, 0, 0]);
});

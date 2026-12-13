#!/usr/bin/env node
// load-probe.mjs — the collector under load, in this process, against node:sqlite. Nothing leaves the machine: no
// network, no wrangler, no live collector.
//
//   (a) an honest mix: a few dozen people's devices (two of them his), 1.6 episodes and 0.8 swipes a request, 5 to 7 KB
//       an episode, each tab following the sample and the Retry-After it is answered with;
//   (b) a runaway tab at 264 episodes an hour (the busiest hour on record, Sat 12 Dec 2026), following its answers; and
//       a broken tab that ignores every answer and posts once a second;
//   (c) crafted bodies of up to 64 KB, an old page's queue sent whole, and swipes asked to be made from drag steps;
//   (d) a flood of forced summary recomputes: `_fresh=1` and a new word on every call, six at once, and with the key;
//   (e) his ids, which are public: a flood under one from a stranger's address while his tab posts, and an address
//       that names one and then posts under new ids, at 95 % of the store;
//   (f) new questions without the key (a new `comboLimit`, `bucketTo`, `device`, `top`, `deviceMatch` each time),
//       from one address and from many, with reads costing what they cost on the live store: the read budget;
//   (g) thinning and his address (the shared contract's F and E, Sat 12 Dec 2026): a stranger's tab left open at 264
//       episodes an hour whose stamps say nobody is there, the same tab with a hand on it, Play watched with no hand,
//       the episodes a switch to another tab or app hands over, an old page's ambient episodes, his unlisted device (a Spacesheep space's new
//       id) at his address, in his listed tab's isolate and in another while a stranger names his id with a ts
//       centuries ahead and from elsewhere, and an address where a stranger named his id: the sample it is told, at
//       60 % and 95 % of the store, and its rate beside another address's.
//
// It prints, for each: requests and their statuses, rows written per request and per episode kept (estimated as D1
// bills them: each row and each index entry, scripts/lib/sqlite-d1.mjs), CPU ms per request (the process's CPU less
// the time SQLite took, which D1 spends and the Worker does not), and what the collector says it shed (/api/usage).
//
//   node scripts/load-probe.mjs                 this collector
//   node scripts/load-probe.mjs --collector DIR another tree's collector (e.g. a `git archive` of the commit before)
//   node scripts/load-probe.mjs --json          the numbers as JSON

import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { COLLECTOR_ROOT, createD1Adapter, openCollectorDb } from './lib/sqlite-d1.mjs';

const args = process.argv.slice(2);
const argVal = (name) => {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : null;
};
const ROOT = path.resolve(argVal('--collector') || COLLECTOR_ROOT);
const AS_JSON = args.includes('--json');
const { createWorkerHandler, OWNER_DEVICE_IDS } = await import(pathToFileURL(path.join(ROOT, 'src', 'worker.js')).href);

const START = Date.UTC(2026, 11, 13, 12, 0, 0);
const SUMMARY_ROWS_READ = 200_000; // what one fresh week's summary read in production (AGENTS.md, Sat 12 Dec 2026)
const WRITE_KEY = 'load-probe-write-key';
const CHROME = 'Mozilla/5.0 (Linux; Android 16; Pixel 9 Pro XL) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36';
const IPAD = 'Mozilla/5.0 (iPad; CPU OS 18_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/131.0 Mobile/15E148 Safari/604.1';

// ---- a seeded random source, so two runs (or two trees) see the same traffic
function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

async function sha256Hex(s) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

// ---- one episode as the page sends it (src/skip-log-format.js), 5 to 7 KB
const PRINTS = ['clocks', 'jets', 'kagome', 'pebbles', 'chain', 'ripples'];
const SIGS = ['532', '*432', '3333', '*642', '24∞', '2222'];
const CHARTS = ['disc', 'uhp', 'globe'];
// (`tx`: fields of the transport stamp over a tab's usual one, or null for a page older than the stamp; `primaryAction`
// 'ambient' with no actions: frames on a moving print while the hand did nothing, as src/skip-log-format.js names it)
function makeEpisode(r, { deviceId, sessionId, ts, ua, swipes = 0, tx = {}, primaryAction = null }) {
  const pick = (arr) => arr[Math.floor(r() * arr.length)];
  const skips = r() < 0.35 ? 1 + Math.floor(r() * 6) : 0;
  const pops = r() < 0.15 ? 1 + Math.floor(r() * 2) : 0;
  const frames = 120 + Math.floor(r() * 900);
  const ep = {
    ts, episodeStartTs: ts - 4000, durationMs: 4000, sessionId, deviceId, host: 'github-pages', app: 'orbiflow',
    origin: 'https://yaroslavvb.github.io', buildId: '9cdee77', buildTs: '2026-12-12T18:40:00Z', reason: pick(['burst', 'idle', 'hidden']),
    sig: pick(SIGS), kind: 'H', print: pick(PRINTS), chart: pick(CHARTS), mode: 'pan', zoom: 1, tier: 2, frames, skips, pops,
    fps: 58 + r() * 2, hz: pick([60, 120]), drawHz: 60, pacerDiv: 1, handoverMaxMs: 2 + r() * 14, frameWorkMaxMs: 3 + r() * 9,
    intervalWorstMs: 16.7 + (skips ? 16.7 : 0), actions: ['drag'], causes: skips ? { 'shown-held': skips } : {},
    slowNotes: skips ? ['fluid.render 4.1 ms'] : [], topStages: [{ name: 'fluid.render', ms: 4.1 }, { name: 'fluid.advect', ms: 2.3 }],
    skipEvents: Array.from({ length: Math.min(12, skips * 2) }, (_, i) => ({ tRelMs: i * 160, kinds: ['shown-held'], shownMs: 18.5, clockMs: 33.3, cause: 'shown-held', stage: 'fluid.render' })),
    popEvents: Array.from({ length: pops }, (_, i) => ({ tRelMs: 300 + i * 90, kind: 'visual-jump', score: 0.31, thresh: 0.25, dL: 0.12, dHF: 0.4, speedPx: 840, direction: 'up', renderPathFrom: 'gl-native', renderPathTo: 'canvas2d' })),
    tierEvents: r() < 0.1 ? [{ tRelMs: 900, from: 2, to: 1, reason: 'gpu' }] : [],
    fidelity: { grade: 'sharp', worstGrade: skips ? 'soft' : 'sharp', ppt: 1.1, ghostMax: r() * 0.3, ghostGrade: 'none', canvasPx: '1344x2992', dyeRes: 1024, simRes: 256 },
    diagnostics: {
      govMode: 'auto', govReason: 'steady', pacerDiv: 1, drawHz: 60, longTasks: 0, jsErrors: 0, topbarGrade: 'sharp',
      ui: { theme: 'dark', panel: 'closed', focused: true, hidden: false, sharpnessGrade: 'sharp', multiscale: true },
      gpuMetrics: { gpuMsP50: 4.1, gpuMsP95: 9.8, gpuMsMax: 12.2, fboPassesMax: 21, drawCallsMax: 38 },
      skipBreakdown: { cpuJs: 0, shaderCompile: 0, fboAlloc: 0, gpuBackpressure: skips, inputCadence: 0, displayExternal: 0 },
    },
    device: { deviceClass: 'mobile_high', os: 'Android 16', browser: 'Chrome 131', gpu: 'Mali-G715', vp: '448x998', dpr: 3, touch: true, ua },
    anomalies: r() < 0.05 ? [{ tRelMs: 1200, kind: 'noop-press', severity: 'low', control: 'play' }] : [],
    trace: [],
    swipes: Array.from({ length: swipes }, (_, i) => ({
      op: 'drag', target: 'pattern', t: 200 + i * 900, dt: 120 + Math.floor(r() * 300), x0: 0.2, y0: 0.7, x1: 0.6, y1: 0.3, dir: 'diag',
      flick: r() < 0.5, ptr: 'touch', fingers: 1, vMean: 1.4, vRelease: 0.9, vPeakPx: 1800, stepMaxPx: 22, frames: 40, skips: 0, pops: 0, coastMs: 300,
    })),
    // the shared contract's A: what the tab's episodes came to, and whether anyone was there
    tx: {
      v: 1, sent: 0, refused: 0, failed: 0, dropped: 0, shed: 0, circuitOpenMs: 0, lastStatus: 200, sample: 1,
      sinceInputMs: Math.floor(r() * 4000), sinceActivityMs: Math.floor(r() * 2000), visible: true, focused: true, online: true, auto: false,
      ...(tx || {}),
    },
  };
  if (tx === null) delete ep.tx;
  if (primaryAction) {
    ep.primaryAction = primaryAction;
    if (primaryAction === 'ambient') { ep.actions = []; ep.print = 'fluid'; }
  }
  // The trace as the page writes it (src/skip-log-capture.js): one drag step for each swipe, then wheel and control
  // steps, up to its 48, filling the episode to 5 to 7 KB. (A drag step with no swipe beside it would be made into a
  // swipe by the collector, src/stats-ingest.js sanitizeSwipes; the page sends both, so none is.)
  for (const sw of ep.swipes) {
    ep.trace.push({ op: 'drag', t: sw.t, dt: sw.dt, x0: sw.x0, y0: sw.y0, x1: sw.x1, y1: sw.y1, flick: sw.flick, ptr: 'touch' });
  }
  const target = 5000 + Math.floor(r() * 2000);
  let i = 0;
  while (JSON.stringify(ep).length < target && ep.trace.length < 48) {
    ep.trace.push(i % 3 === 2
      ? { op: 'ui-press', t: i * 90, dt: 0, id: 'play', label: 'Play', control: 'play', from: 'paused', to: 'playing' }
      : { op: 'wheel', t: i * 90, dt: 140, dx: 0, dy: -120, x: 0.512, y: 0.405, kind: 'zoom', events: 9, maxGapMs: 18.2, from: 1, to: 1.24, ghostMax: 0.081 });
    i += 1;
  }
  return ep;
}

// ---- one isolate, one database, and the meters (`share`: another isolate over the database and clock of that rig)
function makeRig({ env = {}, adapter = {}, size = null, share = null } = {}) {
  const clock = share ? share.clock : { t: START };
  const sqlite = share ? share.sqlite : openCollectorDb(path.join(ROOT, 'schema.sql'));
  const DB = share ? share.DB : createD1Adapter(sqlite, adapter);
  if (size !== null && !share) { // the database's size as of the day before (a fresh isolate reads it from the meter's row)
    sqlite.prepare('INSERT INTO daily_usage (day_utc, worker_reqs, d1_queries, rows_read, rows_written, db_size_bytes, updated_at) VALUES (?, 0, 0, 0, 0, ?, ?)')
      .run(new Date(START - 86400_000).toISOString().slice(0, 10), size, START - 86400_000);
  }
  const worker = createWorkerHandler({
    now: () => clock.t,
    cacheTtlMs: 15_000, // production's cache times (a test clock turns them off unless named)
    readMinAgeMs: { summary: 60_000, agent: 300_000 },
    burstDedupeMs: 45_000,
    geoLookupFn: null, // never ask a geolocation service
  });
  const m = { requests: 0, statuses: {}, rowsWritten: 0, cpuMs: [], episodesSent: 0 };
  async function call(req, extraEnv = {}) {
    const pending = [];
    const ctx = { waitUntil: (p) => pending.push(p) };
    const rw0 = DB.stats.rowsWritten;
    const sq0 = DB.stats.sqlMs;
    const c0 = process.cpuUsage();
    const res = await worker.fetch(req, { DB, ...env, ...extraEnv }, ctx);
    const text = await res.text();
    await Promise.all(pending);
    const c1 = process.cpuUsage(c0);
    m.requests += 1;
    m.statuses[res.status] = (m.statuses[res.status] || 0) + 1;
    m.rowsWritten += DB.stats.rowsWritten - rw0;
    m.cpuMs.push(Math.max(0, (c1.user + c1.system) / 1000 - (DB.stats.sqlMs - sq0)));
    let body = null;
    try { body = JSON.parse(text); } catch { body = text; }
    return { status: res.status, headers: res.headers, body };
  }
  const post = (body, { ip, ua = CHROME, origin = 'https://yaroslavvb.github.io' } = {}) => call(new Request('https://fn-telemetry.probe/api/ingest', {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=UTF-8', Origin: origin, 'User-Agent': ua, ...(ip ? { 'CF-Connecting-IP': ip } : {}) },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  }));
  const get = (pq, headers = {}, extraEnv = {}) => call(new Request(`https://fn-telemetry.probe${pq}`, { headers }), extraEnv);
  const episodesKept = () => sqlite.prepare('SELECT COUNT(*) AS n FROM episodes').get().n;
  // The database's size in SQLite's pages (D1 is SQLite, and bills storage by the same pages): what a kept episode
  // costs on disk, with its swipes, its index entries and its device's row.
  const dbBytes = () => Number(Object.values(sqlite.prepare('PRAGMA page_count').get())[0])
    * Number(Object.values(sqlite.prepare('PRAGMA page_size').get())[0]);
  const summaryRecomputes = () => [...DB.stats.bySql.entries()]
    .filter(([k]) => k.startsWith('SELECT ts, received_at FROM episodes ORDER BY id DESC LIMIT 1'))
    .reduce((n, [, v]) => n + v, 0);
  const swipesKept = () => sqlite.prepare('SELECT COUNT(*) AS n FROM swipes').get().n;
  return { clock, sqlite, DB, worker, m, post, get, episodesKept, dbBytes, summaryRecomputes, swipesKept };
}

const q = (arr, p) => {
  if (!arr.length) return 0;
  const s = [...arr].sort((a, b) => a - b);
  return s[Math.min(s.length - 1, Math.floor(p * (s.length - 1)))];
};
const r2 = (x) => Math.round(x * 100) / 100;
function digest(rig, extra = {}) {
  const { m } = rig;
  const kept = rig.episodesKept();
  return {
    requests: m.requests,
    statuses: m.statuses,
    episodesKept: kept,
    rowsWritten: m.rowsWritten,
    rowsWrittenPerRequest: r2(m.rowsWritten / Math.max(1, m.requests)),
    rowsWrittenPerEpisodeKept: kept ? r2(m.rowsWritten / kept) : null,
    cpuMsPerRequest: { mean: r2(m.cpuMs.reduce((a, b) => a + b, 0) / Math.max(1, m.cpuMs.length)), p50: r2(q(m.cpuMs, 0.5)), p95: r2(q(m.cpuMs, 0.95)), max: r2(q(m.cpuMs, 1)) },
    ...extra,
  };
}
async function shedding(rig) {
  const before = { ...rig.m, statuses: { ...rig.m.statuses }, cpuMs: [...rig.m.cpuMs] };
  const u = await rig.get('/api/usage');
  Object.assign(rig.m, before); // the probe's own read is not part of the load
  return u.body && u.body.shedding ? u.body.shedding.counters : 'n/a (this collector reports no shedding)';
}

// ---- a tab as the page runs it (src/skip-log-capture.js, the shared contract's C, Sat 12 Dec 2026). It samples its
// whole session (one draw, kept while the sample stays above it); counts a 202 as refused; pauses for any Retry-After;
// takes a 429 or 503 with a Retry-After as a pause, never a failure; drops a batch a 413 refuses; stops for good on
// 401/403/404/405/410 and on a sample of 0 with no Retry-After; holds its sends 15 minutes after three failures in a
// row, then sends one as a probe (a failed probe doubles the hold, to an hour at most); and after a sample of 0 with a
// Retry-After waits that long, then sends one episode alone as the probe. It reads the sample from 2xx and 429 answers.
// `transport: 'old'` is the page before it, still open in tabs that loaded it: an episode's own draw against the sample,
// the sample and a Retry-After read from 2xx answers only, and a stop for good on a 2xx with sample 0, on
// 401/403/404/405/410, and on three failures (any status but a 2xx or a 413).
function makeTab({ deviceId, ip, ua, r, owner = false, transport = 'new' }) {
  return {
    deviceId, ip, ua, r, owner, transport, draw: r(), sample: 1, pausedUntil: 0, closed: false, failures: 0, holdMs: 0, probe: false,
    offered: 0, sampledOut: 0, paused: 0, sent: 0, stored: 0, refused: 0, failed: 0, dropped: 0,
  };
}
async function tabSend(rig, tab, episodes) {
  tab.offered += episodes.length;
  if (tab.closed) return null;
  if (rig.clock.t < tab.pausedUntil) {
    tab.paused += episodes.length;
    return null;
  }
  let kept;
  if (tab.transport === 'old') kept = episodes.filter(() => tab.r() < tab.sample);
  else if (tab.probe) kept = episodes.slice(0, 1); // the probe goes alone, whatever the sample
  else kept = tab.draw < tab.sample ? episodes : [];
  tab.probe = false;
  tab.sampledOut += episodes.length - kept.length;
  if (!kept.length) return null;
  const res = await rig.post({ episodes: kept }, { ip: tab.ip, ua: tab.ua });
  tab.sent += kept.length;
  const ok = res.status >= 200 && res.status < 300;
  const ra = Number(res.headers.get('retry-after')) || 0;
  const rawSample = res.headers.get('x-telemetry-sample'); // (an answer that says none leaves the tab as it was)
  const s = rawSample === null || rawSample === '' ? NaN : Math.min(1, Math.max(0, Number(rawSample)));
  if (tab.transport === 'old') {
    if (ok) {
      tab.failures = 0;
      if (res.status === 202) tab.refused += kept.length; else tab.stored += kept.length;
      if (Number.isFinite(s)) {
        tab.sample = s;
        if (s === 0) tab.closed = true; // the old page stops for its life on a sample of 0
      }
      if (ra > 0) tab.pausedUntil = rig.clock.t + ra * 1000;
    } else if ([401, 403, 404, 405, 410].includes(res.status)) {
      tab.closed = true;
    } else if (res.status === 413) {
      tab.dropped += kept.length;
    } else {
      tab.failed += kept.length;
      tab.failures += 1;
      if (tab.failures >= 3) tab.closed = true;
    }
    return res;
  }
  if ((ok || res.status === 429) && Number.isFinite(s)) tab.sample = s;
  if (ok) {
    tab.failures = 0;
    tab.holdMs = 0;
    if (res.status === 202) tab.refused += kept.length; else tab.stored += kept.length;
    if (ra > 0) tab.pausedUntil = rig.clock.t + ra * 1000;
    if (s === 0) {
      if (ra > 0) tab.probe = true;
      else tab.closed = true; // the collector's one stop for good
    }
  } else if ((res.status === 429 || res.status === 503) && ra > 0) {
    tab.refused += kept.length;
    tab.pausedUntil = rig.clock.t + ra * 1000;
    if (tab.sample === 0) tab.probe = true;
  } else if (res.status === 413) {
    tab.dropped += kept.length;
  } else if ([401, 403, 404, 405, 410].includes(res.status)) {
    tab.closed = true;
  } else {
    tab.failed += kept.length;
    tab.failures += 1;
    if (ra > 0) tab.pausedUntil = rig.clock.t + ra * 1000;
    if (tab.failures >= 3) {
      tab.holdMs = Math.min(3600_000, Math.max(900_000, tab.holdMs * 2));
      tab.pausedUntil = Math.max(tab.pausedUntil, rig.clock.t + tab.holdMs);
    }
  }
  return res;
}

// ---- (a) the honest mix
async function honestMix() {
  const rig = makeRig();
  const bytes0 = rig.dbBytes();
  const r = rng(12);
  const people = 34;
  const tabs = [];
  for (let i = 0; i < people; i++) {
    tabs.push(makeTab({ deviceId: `dev_person_${String(i).padStart(2, '0')}`, ip: `198.51.100.${10 + i}`, ua: i % 3 === 0 ? IPAD : CHROME, r: rng(100 + i) }));
  }
  tabs.push(makeTab({ deviceId: OWNER_DEVICE_IDS[0], ip: '203.0.113.7', ua: IPAD, r: rng(900), owner: true }));
  tabs.push(makeTab({ deviceId: OWNER_DEVICE_IDS[1], ip: '203.0.113.7', ua: CHROME, r: rng(901), owner: true }));
  // each tab sends a request every 60 s to 10 min (honest use: 10 to 96 episodes an hour), for an hour
  const events = [];
  for (const tab of tabs) {
    const meanGapMs = 60_000 + tab.r() * 540_000;
    let t = START + tab.r() * meanGapMs;
    let n = 0;
    while (t < START + 3600_000) {
      events.push({ t, tab, n: n++ });
      t += meanGapMs * (0.5 + tab.r());
    }
  }
  events.sort((a, b) => a.t - b.t);
  let episodeBytes = [];
  let swipesOffered = 0;
  for (const ev of events) {
    rig.clock.t = Math.round(ev.t);
    const nEp = ev.tab.r() < 0.6 ? 1 : (ev.tab.r() < 0.5 ? 2 : 3); // 1.6 on average
    const eps = [];
    for (let k = 0; k < nEp; k++) {
      const swipes = ev.tab.r() < 0.5 ? (ev.tab.r() < 0.5 ? 1 : 0) : (ev.tab.r() < 0.6 ? 0 : 1); // 0.5 an episode: 0.8 a request
      swipesOffered += swipes;
      const e = makeEpisode(ev.tab.r, { deviceId: ev.tab.deviceId, sessionId: `${ev.tab.deviceId}_s`, ts: rig.clock.t - 1000 * (nEp - k), ua: ev.tab.ua, swipes });
      episodeBytes.push(JSON.stringify(e).length);
      eps.push(e);
    }
    await tabSend(rig, ev.tab, eps);
  }
  const offered = tabs.reduce((n, t) => n + t.offered, 0);
  const sampledOut = tabs.reduce((n, t) => n + t.sampledOut, 0);
  const paused = tabs.reduce((n, t) => n + t.paused, 0);
  const sentEpisodes = tabs.reduce((n, t) => n + t.sent, 0);
  const shed = await shedding(rig);
  const kept = rig.episodesKept();
  // (his share of what is kept: past 60 % of the store the rest is sampled at 0.1, which sets the pace from there)
  const hisKept = rig.sqlite.prepare('SELECT COUNT(*) AS n FROM episodes WHERE device_id IN (?, ?)').get(OWNER_DEVICE_IDS[0], OWNER_DEVICE_IDS[1]).n;
  return digest(rig, {
    devices: tabs.length,
    hours: 1,
    hisEpisodesKept: hisKept,
    storageBytesPerEpisodeKept: kept ? Math.round((rig.dbBytes() - bytes0) / kept) : null,
    episodesOffered: offered,
    episodesPerRequestSent: r2(sentEpisodes / Math.max(1, rig.m.requests)),
    swipesPerRequestOffered: r2(swipesOffered / Math.max(1, events.length)),
    episodeBytes: { min: q(episodeBytes, 0), p50: q(episodeBytes, 0.5), max: q(episodeBytes, 1) },
    episodesSampledOut: sampledOut,
    episodesPausedOut: paused,
    tabsClosed: tabs.filter((t) => t.closed).length,
    shedding: shed,
  });
}

// ---- (b) a runaway tab, and a broken one
async function runaway() {
  const rig = makeRig();
  const tab = makeTab({ deviceId: 'dev_runaway_tab', ip: '198.51.100.200', ua: CHROME, r: rng(7) });
  const perHour = [];
  const gap = 3600_000 / 264;
  for (let h = 0; h < 2; h++) {
    const k0 = rig.episodesKept();
    const rw0 = rig.m.rowsWritten;
    for (let i = 0; i < 264; i++) {
      rig.clock.t = START + h * 3600_000 + Math.round(i * gap);
      await tabSend(rig, tab, [makeEpisode(tab.r, { deviceId: tab.deviceId, sessionId: 'runaway', ts: rig.clock.t - 1000, ua: CHROME })]);
    }
    perHour.push({ hour: h + 1, offered: 264, kept: rig.episodesKept() - k0, rowsWritten: rig.m.rowsWritten - rw0, sampleAtEnd: tab.sample });
  }
  const following = digest(rig, { perHour, sampledOut: tab.sampledOut, shedding: await shedding(rig) });

  const rig2 = makeRig();
  const r = rng(8);
  for (let i = 0; i < 600; i++) {
    rig2.clock.t = START + i * 1000;
    await rig2.post({ episodes: [makeEpisode(r, { deviceId: 'dev_broken_tab', sessionId: 'broken', ts: rig2.clock.t - 500, ua: CHROME })] }, { ip: '198.51.100.201' });
  }
  const ignoring = digest(rig2, { shedding: await shedding(rig2) });
  return { following, ignoring };
}

// ---- (c) crafted bodies
async function crafted() {
  const out = [];
  const tiny = (i, deviceId = 'dev_crafted') => ({ skips: 0, deviceId, sessionId: `c${i}`, frames: 1 });
  const fill = (make) => {
    const eps = [];
    while (JSON.stringify({ episodes: [...eps, make(eps.length)] }).length < 65_000) eps.push(make(eps.length));
    return { episodes: eps };
  };
  const swipe = { op: 'drag', t: 0, dt: 90, x0: 0.1, y0: 0.1, x1: 0.9, y1: 0.9 };
  // drag steps with no swipe beside them, which the collector makes into swipes (the review of Sat 12 Dec 2026)
  const dragged = (i, steps, withKey) => ({
    ts: START - 1000 - i, durationMs: 3000, sessionId: `d${i}`, deviceId: 'dev_crafted_bf', frames: 100, skips: 1, actions: ['drag'],
    ...(withKey ? { swipes: [] } : {}),
    trace: Array.from({ length: steps }, (_, k) => ({ op: 'drag', t: k * 50, dt: 40, x0: 0.1, y0: 0.1 + (k % 9) * 0.05, x1: 0.9, y1: 0.8, flick: true })),
  });
  const bodies = [
    // past 10 episodes the oldest are cut and the newest 10 stored (Sun 13 Dec 2026; a 413 until then)
    ['64 KB of tiny episodes, one device', fill((i) => tiny(i))],
    ['64 KB of tiny episodes, a new device each', fill((i) => tiny(i, `dev_c${i}`))],
    // an old page's queue sent whole after a slow request (3678dec until this audit's page goes live): a view switch every 450 ms for 8 s
    ['18 episodes, an old page\'s queue after a slow request', { episodes: Array.from({ length: 18 }, (_, i) => ({ ...tiny(i), actions: ['print-menu'], frames: 40 })) }],
    ['10 episodes x 24 swipes (240)', { episodes: Array.from({ length: 10 }, (_, i) => ({ ...tiny(i), swipes: Array.from({ length: 24 }, () => swipe) })) }],
    // an old page's batch: its queue grew past five episodes' worth while a send was in flight (Sun 13 Dec 2026)
    ['5 episodes x 24 swipes (120), an old page\'s batch', { episodes: Array.from({ length: 5 }, (_, i) => ({ ...tiny(i), swipes: Array.from({ length: 24 }, () => swipe) })) }],
    ['1 episode of 25 swipes', { episodes: [{ ...tiny(0), swipes: Array.from({ length: 25 }, () => swipe) }] }],
    ['10 episodes, `swipes: []`, 48 drag steps each', { episodes: Array.from({ length: 10 }, (_, i) => dragged(i, 48, true)) }],
    ['10 episodes, no swipes, 24 drag steps each', { episodes: Array.from({ length: 10 }, (_, i) => dragged(i, 24, false)) }],
    ['1 episode, 64 KB of skip events', { episodes: [{ ...tiny(0), skipEvents: Array.from({ length: 1400 }, (_, i) => ({ tRelMs: i, kinds: ['clock'] })) }] }],
  ];
  for (const [what, body] of bodies) {
    const rig = makeRig();
    const res = await rig.post(body, { ip: '198.51.100.250' });
    const bytes = JSON.stringify(body).length;
    out.push({ what, bytes, episodes: body.episodes.length, status: res.status, episodesKept: rig.episodesKept(), swipesKept: rig.swipesKept(), rowsWritten: rig.m.rowsWritten });
  }
  return out;
}

// ---- (d) a flood of forced summary recomputes
async function flood() {
  const keyHash = await sha256Hex(WRITE_KEY);
  const rig = makeRig({ env: { WRITE_KEY_SHA256: keyHash } });
  const r = rng(21);
  for (let i = 0; i < 400; i++) { // 1,000 episodes to summarise
    rig.clock.t = START - 3600_000 + i * 8000;
    const dev = OWNER_DEVICE_IDS[i % 2];
    const eps = Array.from({ length: i % 2 ? 2 : 3 }, (_, k) => makeEpisode(r, { deviceId: dev, sessionId: `seed${i}`, ts: rig.clock.t - k * 1000, ua: CHROME }));
    await rig.post({ episodes: eps }, { ip: '203.0.113.7' });
  }
  const seeded = rig.episodesKept();
  const parts = [];
  const measure = async (what, run) => {
    const m0 = { requests: rig.m.requests, statuses: { ...rig.m.statuses }, cpu: rig.m.cpuMs.length, rc: rig.summaryRecomputes() };
    await run();
    const statuses = {};
    for (const [k, v] of Object.entries(rig.m.statuses)) {
      const d = v - (m0.statuses[k] || 0);
      if (d) statuses[k] = d;
    }
    const cpu = rig.m.cpuMs.slice(m0.cpu);
    const recomputes = rig.summaryRecomputes() - m0.rc;
    parts.push({
      what, requests: rig.m.requests - m0.requests, statuses, summaryRecomputes: recomputes,
      rowsReadAtProductionScale: recomputes * SUMMARY_ROWS_READ,
      cpuMsPerRequest: { p50: r2(q(cpu, 0.5)), p95: r2(q(cpu, 0.95)) },
    });
  };
  await measure('300 calls, one a second, `_fresh=1&x=<n>`, no key', async () => {
    for (let i = 0; i < 300; i++) {
      rig.clock.t = START + i * 1000;
      await rig.get(`/api/summary?window=7d&_fresh=1&x=${i}`);
    }
  });
  await measure('10 rounds of 6 at once, a new window each round', async () => {
    for (let round = 0; round < 10; round++) {
      rig.clock.t = START + 400_000 + round * 61_000;
      await Promise.all(Array.from({ length: 6 }, () => rig.get(`/api/summary?window=${['24h', '7d', '30d', '1h', 'all'][round % 5]}&cacheBust=${round}`)));
    }
  });
  await measure('20 calls with the write key and `_fresh=1`', async () => {
    for (let i = 0; i < 20; i++) {
      rig.clock.t = START + 1_200_000 + i * 1000;
      await rig.get('/api/summary?window=7d&_fresh=1', { 'X-Telemetry-Key': WRITE_KEY });
    }
  });
  await measure('the dashboard: `_live=1` every 30 s for 10 minutes, ingest between', async () => {
    for (let i = 0; i < 20; i++) {
      rig.clock.t = START + 1_400_000 + i * 30_000;
      await rig.post({ episodes: [makeEpisode(r, { deviceId: OWNER_DEVICE_IDS[0], sessionId: 'live', ts: rig.clock.t - 1000, ua: CHROME })] }, { ip: '203.0.113.7' });
      await rig.get('/api/summary?window=7d&_live=1');
    }
  });
  return { episodesSummarised: seeded, parts };
}

// ---- (e) his ids are public
async function hisIds() {
  const tiny = (deviceId, sessionId, ts) => ({ ts, durationMs: 3000, sessionId, deviceId, app: 'orbiflow', frames: 100, skips: 1, actions: ['drag'] });
  // (e1) the review's flood (Sat 12 Dec 2026): a stranger posts under his first id from another address, 300 requests
  // a minute for 30 minutes, while his own tab posts an episode every 15 s from his address, following its answers as
  // the page does (three failures, or a sample of 0, close it)
  const rig = makeRig();
  const his = makeTab({ deviceId: OWNER_DEVICE_IDS[0], ip: '203.0.113.7', ua: IPAD, r: rng(32), owner: true });
  const statuses = {};
  let maxRetryAfterOnceRead = 0; // the waits asked after the body (and so the id) was read
  let floodTold429 = 0;
  let closedAtMin = null;
  let nextHis = START;
  for (let t = 0; t < 30 * 60_000; t += 200) {
    rig.clock.t = START + t;
    if (rig.clock.t >= nextHis) {
      await tabSend(rig, his, [tiny(his.deviceId, 'his', rig.clock.t - 1000)]);
      if (his.closed && closedAtMin === null) closedAtMin = r2(t / 60_000);
      nextHis += 15_000;
    }
    const res = await rig.post({ episodes: [tiny(OWNER_DEVICE_IDS[0], `flood${t}`, rig.clock.t - 500)] }, { ip: '198.51.100.66' });
    statuses[res.status] = (statuses[res.status] || 0) + 1;
    if (res.status === 429) floodTold429 += 1;
    if (res.status !== 200 && res.headers.get('x-telemetry-sample') !== null) {
      maxRetryAfterOnceRead = Math.max(maxRetryAfterOnceRead, Number(res.headers.get('retry-after') || 0));
    }
  }
  const hisKept = rig.sqlite.prepare("SELECT COUNT(*) AS n FROM episodes WHERE session_id = 'his'").get().n;
  const flood = {
    minutes: 30, floodRequests: Object.values(statuses).reduce((a, b) => a + b, 0), floodStatuses: statuses, floodTold429,
    maxRetryAfterOnceIdRead: maxRetryAfterOnceRead, hisPosts: his.offered, hisKept, hisTabClosedAtMinute: closedAtMin,
  };

  // (e2) the review's address: one post under his id, then 600 requests a minute of ten episodes, a new id each, for
  // five minutes from the same address, with the store at 95 % of its 10 GB (others paused) and at 1 %
  const address = [];
  for (const frac of [0.95, 0.01]) {
    for (const namesHisId of [false, true]) {
      const rg = makeRig({ adapter: { sizeBytes: Math.round(frac * 10e9) }, size: Math.round(frac * 10e9) });
      if (namesHisId) await rg.post({ episodes: [tiny(OWNER_DEVICE_IDS[3], 'named', START - 900)] }, { ip: '198.51.100.77' });
      const k0 = rg.episodesKept();
      const rw0 = rg.m.rowsWritten;
      let n = 0;
      for (let t = 1000; t < 5 * 60_000; t += 100) {
        rg.clock.t = START + t;
        n += 1;
        const dev = `dev_rot_${String(n).padStart(8, '0')}`;
        await rg.post({ episodes: Array.from({ length: 10 }, (_, k) => tiny(dev, `r${n}`, rg.clock.t - 1000 - k)) }, { ip: '198.51.100.77' });
      }
      address.push({ storageFrac: frac, namesHisId, episodesKept: rg.episodesKept() - k0, rowsWrittenPerHour: Math.round((rg.m.rowsWritten - rw0) * 12) });
    }
  }
  return { flood, address };
}

// ---- (f) new questions without the key, at the live store's cost: the read budget
async function newQuestions() {
  // a summary reads 4 statements of the episodes, an agents' report about 10: at 50,000 rows a statement they cost
  // about 200,000 and 500,000, as the live store's week does (README, "Reads")
  const adapter = { rowsRead: (sql, n) => (/FROM episodes/.test(sql) ? 50_000 : n) };
  const seed = async (rig) => {
    const r = rng(41);
    for (let i = 0; i < 60; i++) {
      rig.clock.t = START - 3600_000 + i * 50_000;
      await rig.post({ episodes: [makeEpisode(r, { deviceId: OWNER_DEVICE_IDS[i % 2], sessionId: `q${i}`, ts: rig.clock.t - 1000, ua: CHROME })] }, { ip: '203.0.113.7' });
    }
  };
  const asks = (i) => [
    `/api/summary?window=7d&comboLimit=${(i % 400) + 1}`,
    `/api/summary?bucketFrom=0&bucketTo=${START + 86400_000 + i}`,
    `/api/summary?window=7d&device=dev_${i}`,
    `/agent.md?top=${(i % 50) + 1}`,
    `/agent.md?deviceMatch=x${i}`,
  ][i % 5];
  const run = async (what, n, gapMs, ipOf) => {
    const rig = makeRig({ adapter });
    await seed(rig);
    const statuses = {};
    let kept = 0;
    const rr0 = rig.DB.stats.rowsRead; // (the adapter's count, so a collector without the budget is measured too)
    for (let i = 0; i < n; i++) {
      rig.clock.t = START + i * gapMs;
      const res = await rig.get(asks(i), { 'CF-Connecting-IP': ipOf(i) });
      statuses[res.status] = (statuses[res.status] || 0) + 1;
      if (res.headers.get('x-telemetry-cache') === 'budget-kept') kept += 1;
    }
    const u = (await rig.get('/api/usage')).body.shedding || {};
    const b = u.readBudget || {};
    return {
      what, requests: n, statuses, keptAnswers: kept, readsMade: b.started ?? null,
      rowsRead: rig.DB.stats.rowsRead - rr0, refusedByAddress: b.refusedAddress ?? null, refusedByHour: b.refusedAll ?? null,
      hourCap: u.rules?.readBudget?.allHourRows ?? null,
    };
  };
  return [
    await run('one address, a new question every 2 s for 200 s', 100, 2000, () => '198.51.100.90'),
    await run('a new address and a new question every second for 400 s', 400, 1000, (i) => `198.51.${100 + Math.floor(i / 250)}.${(i % 250) + 1}`),
  ];
}

// ---- (g) thinning (F) and his address (E)
async function thinningAndHisAddress() {
  const HOME = '203.0.113.7';
  const keptOf = (rig, deviceId) => rig.sqlite.prepare('SELECT COUNT(*) AS n FROM episodes WHERE device_id = ?').get(deviceId).n;
  const IDLE = { sinceInputMs: 600_000, sinceActivityMs: 4_000, visible: true }; // open on a print, nobody there
  // A tab at 264 episodes an hour for two hours, following its answers; `his`: his listed tab posts an episode every
  // 15 minutes from the same address meanwhile (his iPad beside a new Spacesheep id of his).
  const tabAtRate = async (what, { deviceId, ip, tx, primaryAction = null, his = false }) => {
    const rig = makeRig();
    const tab = makeTab({ deviceId, ip, ua: CHROME, r: rng(71) });
    const perHour = [];
    const gap = 3600_000 / 264;
    let nextHis = START;
    for (let h = 0; h < 2; h++) {
      const k0 = keptOf(rig, deviceId);
      for (let i = 0; i < 264; i++) {
        rig.clock.t = START + h * 3600_000 + Math.round(i * gap);
        if (his && rig.clock.t >= nextHis) {
          await rig.post({ episodes: [makeEpisode(tab.r, { deviceId: OWNER_DEVICE_IDS[0], sessionId: 'his', ts: rig.clock.t - 1000, ua: IPAD })] }, { ip, ua: IPAD });
          nextHis += 15 * 60_000;
        }
        await tabSend(rig, tab, [makeEpisode(tab.r, { deviceId, sessionId: 'g', ts: rig.clock.t - 1000, ua: CHROME, tx, primaryAction })]);
      }
      perHour.push({ hour: h + 1, offered: 264, kept: keptOf(rig, deviceId) - k0 });
    }
    const shed = await shedding(rig);
    return { what, perHour, statuses: rig.m.statuses, thinned: typeof shed === 'object' ? (shed.thinned ?? null) : null, sampleAtEnd: tab.sample };
  };
  const tabs = [
    await tabAtRate('a stranger\'s tab left open (stamps: 10 min since the last input)', { deviceId: 'dev_g_idle', ip: '198.51.100.161', tx: IDLE }),
    await tabAtRate('the same with a hand on it (stamps: 1.5 s since the last input)', { deviceId: 'dev_g_hand', ip: '198.51.100.162', tx: { sinceInputMs: 1_500 } }),
    // (attended to the readers, tools/lib/notes-telemetry.mjs presence; round 3's review found them thinned)
    await tabAtRate('Play watched, no hand on it (stamps: 10 min since the last input; action play)', { deviceId: 'dev_g_play', ip: '198.51.100.164', tx: IDLE, primaryAction: 'play' }),
    await tabAtRate('the episodes a switch to another tab or app hands over, 2 s after a stroke (stamps: hidden)', { deviceId: 'dev_g_hide', ip: '198.51.100.165', tx: { sinceInputMs: 2_000, visible: false } }),
    await tabAtRate('an old page\'s ambient episodes (no stamp)', { deviceId: 'dev_g_old', ip: '198.51.100.163', tx: null, primaryAction: 'ambient' }),
    await tabAtRate('his unlisted device at his address, left open', { deviceId: 'dev_g_his_space', ip: HOME, tx: IDLE, his: true }),
  ];

  // His listed tab and his unlisted device in two isolates over one store at 60 % (others told 1 in 10), and a
  // stranger in a third who names his id: once with a ts centuries ahead before he posts, and from another address
  // after each post of his. Round 3's review turned his address off for good this way (told 0.1, and thinned).
  const acrossIsolates = async (what, { poison }) => {
    const size = 6e9;
    const home = makeRig({ adapter: { sizeBytes: size }, size });
    const other = makeRig({ share: home });
    const stranger = makeRig({ share: home });
    const deviceId = 'dev_g_his_space2';
    const tab = makeTab({ deviceId, ip: HOME, ua: CHROME, r: rng(73) });
    const r = rng(74);
    const elsewhere = '198.51.100.172';
    const hisPost = (rig, ip, ts) => rig.post({ episodes: [makeEpisode(r, { deviceId: OWNER_DEVICE_IDS[0], sessionId: 'his', ts, ua: IPAD })] }, { ip, ua: IPAD });
    if (poison) await hisPost(stranger, elsewhere, 9_999_999_999_999);
    const perHour = [];
    const samples = new Set();
    const gap = 3600_000 / 264;
    let nextHis = START;
    for (let h = 0; h < 2; h++) {
      const k0 = keptOf(home, deviceId);
      for (let i = 0; i < 264; i++) {
        home.clock.t = START + h * 3600_000 + Math.round(i * gap);
        if (home.clock.t >= nextHis) {
          await hisPost(home, HOME, home.clock.t - 1000);
          if (poison) await hisPost(stranger, elsewhere, home.clock.t - 900);
          nextHis += 15 * 60_000;
        }
        const res = await tabSend(other, tab, [makeEpisode(tab.r, { deviceId, sessionId: 'x', ts: home.clock.t - 1000, ua: CHROME, tx: IDLE })]);
        if (res) samples.add(res.headers.get('x-telemetry-sample'));
      }
      perHour.push({ hour: h + 1, offered: 264, kept: keptOf(home, deviceId) - k0 });
    }
    return { what, perHour, statuses: other.m.statuses, samplesTold: [...samples], sampleAtEnd: tab.sample };
  };
  const isolates = [
    await acrossIsolates('his unlisted device at his address in another isolate than his listed tab, the store at 60 %', { poison: false }),
    await acrossIsolates('the same, a stranger naming his id with a ts centuries ahead, and from elsewhere after each of his', { poison: true }),
  ];

  // His address: a stranger names one of his ids once from X, then a new id posts from X, and the same from Y, one
  // episode a minute for ten minutes, with the store at 60 % (others sampled 1 in 10) and at 95 % (others paused).
  const X = '198.51.100.170';
  const Y = '198.51.100.171';
  const r = rng(72);
  const address = [];
  for (const frac of [0.6, 0.95]) {
    const rig = makeRig({ adapter: { sizeBytes: Math.round(frac * 10e9) }, size: Math.round(frac * 10e9) });
    rig.clock.t = START;
    await rig.post({ episodes: [makeEpisode(r, { deviceId: OWNER_DEVICE_IDS[5], sessionId: 'named', ts: START - 1000, ua: CHROME })] }, { ip: X });
    for (const [where, ip] of [['X, where his id was named', X], ['Y, elsewhere', Y]]) {
      const deviceId = `dev_g_new_${ip.split('.').pop()}`;
      const statuses = {};
      const samples = new Set();
      const waits = new Set();
      for (let i = 0; i < 10; i++) {
        rig.clock.t = START + (i + 1) * 60_000;
        const res = await rig.post({ episodes: [makeEpisode(r, { deviceId, sessionId: `n${i}`, ts: rig.clock.t - 1000, ua: CHROME })] }, { ip });
        statuses[res.status] = (statuses[res.status] || 0) + 1;
        samples.add(res.headers.get('x-telemetry-sample'));
        if (res.headers.get('retry-after')) waits.add(Number(res.headers.get('retry-after')));
      }
      address.push({ storageFrac: frac, where, statuses, samplesTold: [...samples], retryAfter: [...waits], kept: keptOf(rig, deviceId) });
    }
  }
  // ... and its rate: a new id ignoring its answers, a post a second for ten minutes, at X (after his id was named
  // there) and at Y: what each is answered
  const rate = [];
  for (const [where, ip] of [['X', X], ['Y', Y]]) {
    const rig = makeRig();
    rig.clock.t = START;
    await rig.post({ episodes: [makeEpisode(r, { deviceId: OWNER_DEVICE_IDS[5], sessionId: 'named', ts: START - 1000, ua: CHROME })] }, { ip: X });
    const statuses = {};
    let maxWait = 0;
    for (let i = 0; i < 600; i++) {
      rig.clock.t = START + 1000 + i * 1000;
      const res = await rig.post({ episodes: [makeEpisode(r, { deviceId: 'dev_g_rate', sessionId: 'rate', ts: rig.clock.t - 500, ua: CHROME })] }, { ip });
      statuses[res.status] = (statuses[res.status] || 0) + 1;
      maxWait = Math.max(maxWait, Number(res.headers.get('retry-after') || 0));
    }
    rate.push({ where, statuses, maxRetryAfter: maxWait, kept: keptOf(rig, 'dev_g_rate') });
  }
  return { tabs, isolates, address, rate };
}

const t0 = Date.now();
const result = {
  collector: ROOT,
  honestMix: await honestMix(),
  runaway: await runaway(),
  crafted: await crafted(),
  flood: await flood(),
  hisIds: await hisIds(),
  newQuestions: await newQuestions(),
  thinning: await thinningAndHisAddress(),
  wallSeconds: 0,
};
result.wallSeconds = Math.round((Date.now() - t0) / 100) / 10;

if (AS_JSON) {
  console.log(JSON.stringify(result, null, 2));
} else {
  const fmt = (o) => JSON.stringify(o);
  const a = result.honestMix;
  console.log(`collector: ${result.collector}`);
  console.log('\n(a) honest mix');
  console.log(`  ${a.devices} devices, ${a.requests} requests, ${a.episodesPerRequestSent} episodes and ${a.swipesPerRequestOffered} swipes a request, episodes ${a.episodeBytes.min}-${a.episodeBytes.max} B (median ${a.episodeBytes.p50})`);
  console.log(`  statuses ${fmt(a.statuses)}; episodes offered ${a.episodesOffered}, kept ${a.episodesKept} (his ${a.hisEpisodesKept}), sampled out ${a.episodesSampledOut}, paused out ${a.episodesPausedOut}; tabs closed ${a.tabsClosed}`);
  console.log(`  rows written ${a.rowsWritten}: ${a.rowsWrittenPerRequest} a request, ${a.rowsWrittenPerEpisodeKept} an episode kept; storage ${a.storageBytesPerEpisodeKept} B an episode kept`);
  console.log(`  CPU ms a request ${fmt(a.cpuMsPerRequest)}`);
  console.log(`  shed ${fmt(a.shedding)}`);
  const b = result.runaway;
  console.log('\n(b) a runaway tab at 264 episodes an hour, following its answers');
  for (const h of b.following.perHour) console.log(`  hour ${h.hour}: offered ${h.offered}, kept ${h.kept}, rows written ${h.rowsWritten}, sample at the end ${h.sampleAtEnd}`);
  console.log(`  statuses ${fmt(b.following.statuses)}; ${b.following.rowsWrittenPerRequest} rows a request; CPU ms ${fmt(b.following.cpuMsPerRequest)}; shed ${fmt(b.following.shedding)}`);
  console.log('    a broken tab ignoring its answers, one post a second for ten minutes');
  console.log(`  statuses ${fmt(b.ignoring.statuses)}; kept ${b.ignoring.episodesKept}; rows written ${b.ignoring.rowsWritten} (${b.ignoring.rowsWrittenPerRequest} a request); CPU ms ${fmt(b.ignoring.cpuMsPerRequest)}; shed ${fmt(b.ignoring.shedding)}`);
  console.log('\n(c) crafted bodies');
  for (const c of result.crafted) console.log(`  ${c.what}: ${c.bytes} B, ${c.episodes} episodes -> ${c.status}, kept ${c.episodesKept} episodes and ${c.swipesKept} swipes, rows written ${c.rowsWritten}`);
  console.log(`\n(d) forced summary recomputes over ${result.flood.episodesSummarised} episodes`);
  for (const p of result.flood.parts) console.log(`  ${p.what}: ${p.requests} requests ${fmt(p.statuses)} -> ${p.summaryRecomputes} recomputes (~${p.rowsReadAtProductionScale.toLocaleString('en-US')} rows read at production's 200,000 a week's summary); CPU ms ${fmt(p.cpuMsPerRequest)}`);
  const e = result.hisIds;
  console.log('\n(e) his ids are public');
  console.log(`  a flood under his id from another address, 300 a minute for 30 minutes: ${e.flood.floodRequests} requests ${fmt(e.flood.floodStatuses)}, 429 to it ${e.flood.floodTold429}, the longest wait asked once the id was read ${e.flood.maxRetryAfterOnceIdRead} s`);
  console.log(`    his tab meanwhile: ${e.flood.hisPosts} posts, ${e.flood.hisKept} kept, closed at minute ${e.flood.hisTabClosedAtMinute ?? 'never'}`);
  for (const a of e.address) console.log(`  an address ${a.namesHisId ? 'that named his id' : 'that did not'}, store at ${a.storageFrac * 100} %: kept ${a.episodesKept} episodes of new ids in 5 minutes, ${a.rowsWrittenPerHour.toLocaleString('en-US')} rows written an hour at that pace`);
  console.log('\n(f) new questions without the key, at the live store\'s cost');
  for (const f of result.newQuestions) console.log(`  ${f.what}: ${f.requests} requests ${fmt(f.statuses)}, made ${f.readsMade ?? 'n/a'}, kept answers ${f.keptAnswers}, rows read ${f.rowsRead.toLocaleString('en-US')} (refused by the address ${f.refusedByAddress}, by the hour ${f.refusedByHour}; the hour's cap ${f.hourCap === null ? 'n/a' : f.hourCap.toLocaleString('en-US')})`);
  const g = result.thinning;
  console.log('\n(g) thinning and his address');
  for (const t of g.tabs) console.log(`  ${t.what}: kept ${t.perHour.map((h) => `${h.kept}/${h.offered}`).join(' then ')} an hour; statuses ${fmt(t.statuses)}; thinned ${t.thinned ?? 'n/a'}; sample at the end ${t.sampleAtEnd}`);
  for (const t of g.isolates) console.log(`  ${t.what}: kept ${t.perHour.map((h) => `${h.kept}/${h.offered}`).join(' then ')} an hour; statuses ${fmt(t.statuses)}; told sample ${t.samplesTold.join(',')}; sample at the end ${t.sampleAtEnd}`);
  for (const a of g.address) console.log(`  store at ${a.storageFrac * 100} %, a new id at ${a.where}: ${fmt(a.statuses)}, told sample ${a.samplesTold.join(',')}, Retry-After ${a.retryAfter.join(',') || 'none'}, kept ${a.kept}`);
  for (const x of g.rate) console.log(`  a new id ignoring its answers at ${x.where}, a post a second for ten minutes: ${fmt(x.statuses)}, longest wait ${x.maxRetryAfter} s, kept ${x.kept}`);
  console.log(`\n${result.wallSeconds} s`);
}

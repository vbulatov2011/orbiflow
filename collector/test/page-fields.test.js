// What the page sends, the collector keeps. The page's own logger (src/skip-log.js) writes each episode here as it
// writes it in a browser; the collector takes it in, and the episode read back must hold what an agent needs to find
// his complaints. Written Sun 13 Dec 2026, when Play's motion step (d44d401) and the cadence detectors' fields were
// found dropped at ingest: the page measured what his notes asked for, and no device of his could report it.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { createWorkerHandler } from '../src/worker.js';
import { buildSummary } from '../src/stats.js';
import { CADENCE_JERK_KINDS } from '../src/stats-reports.js';
import { createSkipLogger } from '../../src/skip-log.js';

const SCHEMA_SQL = fs.readFileSync(new URL('../schema.sql', import.meta.url), 'utf8');
const NOW = 1796600000000;
const ORIGIN = 'https://yaroslavvb.github.io';

function d1(sqlite) {
  const wrap = (sql, bound = []) => ({
    bind: (...args) => wrap(sql, args.map((v) => (v === undefined ? null : v))),
    async run() {
      const info = sqlite.prepare(sql).run(...bound);
      return { success: true, meta: { last_row_id: Number(info.lastInsertRowid || 0), changes: Number(info.changes || 0) } };
    },
    async first(col) {
      const row = sqlite.prepare(sql).get(...bound);
      if (!row) return null;
      return col ? row[col] : { ...row };
    },
    async all() { return { success: true, results: sqlite.prepare(sql).all(...bound).map((r) => ({ ...r })) }; },
  });
  return {
    prepare: (sql) => wrap(sql),
    async batch(stmts) {
      sqlite.exec('BEGIN');
      try { const out = []; for (const s of stmts) out.push(await s.run()); sqlite.exec('COMMIT'); return out; } catch (err) { sqlite.exec('ROLLBACK'); throw err; }
    },
    async exec(sql) { sqlite.exec(sql); return { count: 1 }; },
  };
}

function collector() {
  const sqlite = new DatabaseSync(':memory:');
  sqlite.exec(SCHEMA_SQL);
  const worker = createWorkerHandler({ now: () => NOW + 60_000 });
  const env = { DB: d1(sqlite) };
  const call = (path, init) => worker.fetch(new Request(`https://fn-telemetry.test${path}`, init), env);
  return {
    sqlite,
    call,
    // posts each body as the page posts it, and reads every episode stored back whole
    async ingest(bodies) {
      const stored = [];
      for (const body of bodies) {
        const res = await call('/api/ingest', { method: 'POST', headers: { 'content-type': 'text/plain;charset=UTF-8', origin: ORIGIN }, body });
        assert.equal(res.status, 200, `ingest answered ${res.status}`);
        for (const id of (await res.json()).ids || []) stored.push(await (await call(`/api/episodes/${id}`)).json());
      }
      return stored;
    },
  };
}

// The page's logger at a 120 Hz device on GitHub Pages, its posts kept instead of sent; `time` is the page's clock.
function pageLogger({ fidelity = null, sync = null } = {}) {
  const bodies = [];
  const clock = { time: 2200, frames: 0 };
  const target = new EventTarget();
  const log = createSkipLogger({
    storage: null, sessionStorage: null,
    now: () => NOW + clock.time, perfNow: () => clock.time,
    flushDelayMs: 0, idleFlushDelayMs: 0, visitDwellMs: 0, batchDelayMs: 0, attachLifecycle: false,
    defaultEndpoint: 'https://fn-telemetry.test/api/ingest', hostname: 'yaroslavvb.github.io', protocol: 'https:', origin: ORIGIN,
    webdriver: false,
    send: (_endpoint, body) => bodies.push(body),
    getSync: () => ({ skips: 0, fps: 119.6, clockHz: 120, by: 'shown', events: [], slowFrames: [], ...(sync ? sync() : {}), frames: clock.frames }),
    getView: () => ({ sig: '24∞', kind: 'H', print: 'jets', chart: 'uhp', mode: 'pattern', zoom: 1, tier: 0, playing: true, url: '#k=24i&print=jets&chart=uhp' }),
    getFidelity: fidelity || (() => null),
    getDeviceClass: () => 'tablet', getGpuRenderer: () => 'Apple M1',
  });
  log.attachGestureCapture({ patternEl: target, getPatternRect: () => ({ left: 0, top: 0, width: 936, height: 864 }), isPainting: () => false });
  const pointer = (type, at, x, y, extra = {}) => {
    clock.time = at;
    const ev = Object.assign(new Event(type), { pointerId: 1, pointerType: 'touch', clientX: x, clientY: y, deltaX: 0, deltaY: 0, deltaMode: 0, ...extra });
    Object.defineProperty(ev, 'timeStamp', { value: at });
    target.dispatchEvent(ev);
  };
  const draw = (at, px = 0) => { clock.time = at; clock.frames++; log.noteFrameRendered(); log.noteCameraFrame(px, 0); };
  return { log, clock, bodies, pointer, draw };
}

const isPlay = (s) => s.op === 'play-motion';

test('Play\'s motion step keeps the four maxima the page writes, a lurch in the millions too', async () => {
  const page = pageLogger();
  page.log.onViewChange('init');
  page.log.recordEvent('play', { to: 'on', startedAt: 2300 });
  for (let i = 0; i < 125; i++) page.draw(2300 + i * 8.33);
  // 4031's numbers before the fix of Mon 7 Dec (REQUESTS.md, n-1207-221301), and a jerk past the old cap of 100000
  page.log.recordPlayMotion({ kind: 'start', v: 0.2025, ms: 1040, frames: 125, maxSide: 2.745, maxSpeed: 2.99, maxAccel: 25.15, maxJerk: 123456789.123 });
  page.clock.time = 3400;
  page.log.flush('manual');
  page.log.close();
  assert.equal(page.bodies.length, 1);
  const sent = JSON.parse(page.bodies[0]).trace.find(isPlay);
  const [stored] = await collector().ingest(page.bodies);
  const kept = stored.trace.find(isPlay);
  assert.ok(kept, 'the play-motion step is stored');
  for (const k of ['maxSide', 'maxSpeed', 'maxAccel', 'maxJerk', 'frames', 'v', 'kind']) assert.equal(kept[k], sent[k], `${k} as the page sent it`);
  assert.equal(kept.maxJerk, 123456789.123);
  // the step is the page's diagnostic, not a hand act: Play is the act (tools/jerk-daily/lib/interaction.mjs, NOT_HAND)
  assert.ok(!stored.actions.includes('play-motion'));
});

test('a play-motion step\'s maxima are never negative, stop at 1e9 and keep 3 decimals; anything else is left out', async () => {
  const c = collector();
  const deviceId = ['dev', 'f'.repeat(16)].join('_');
  const steps = [
    { op: 'play-motion', t: 10, dt: 1000, kind: 'go', maxSide: -3, maxSpeed: '1.23456', maxAccel: 5e12, maxJerk: true },
    { op: 'play-motion', t: 2000, dt: 900, kind: 'go', maxSide: 0.0004, maxSpeed: null, maxAccel: 'fast', maxJerk: 999999999.9994 },
  ];
  const episode = { deviceId, sessionId: 'ses_fields', ts: NOW, sig: '24∞', kind: 'H', print: 'jets', chart: 'uhp', reason: 'manual', frames: 240, skips: 0, actions: ['play'], primaryAction: 'play', trace: steps };
  const [stored] = await c.ingest([JSON.stringify({ episodes: [episode] })]);
  const [a, b] = stored.trace.filter(isPlay);
  assert.deepEqual({ maxSide: a.maxSide, maxSpeed: a.maxSpeed, maxAccel: a.maxAccel }, { maxSide: 0, maxSpeed: 1.235, maxAccel: 1e9 });
  assert.ok(!('maxJerk' in a), 'a boolean is not a number');
  assert.equal(b.maxSide, 0);
  assert.ok(!('maxSpeed' in b) && !('maxAccel' in b));
  assert.equal(b.maxJerk, 999999999.999);
});

test('a cadence jerk keeps what moved and which of the page\'s detectors fired', async () => {
  let anomalies = [];
  const page = pageLogger({ fidelity: () => ({ pops: 0, grade: 'sharp', events: [], nearMisses: [], anomalies }) });
  page.log.onViewChange('init');
  page.log.recordEvent('play', { to: 'on', startedAt: 2300 });
  for (let i = 0; i < 60; i++) page.draw(2300 + i * 8.33);
  // the fields fidelity.js gives each kind (recordAnomaly), as it gives them
  anomalies = [
    { seq: 1, t: 2700, kind: 'motion-cadence-jerk', severity: 'medium', mode: 'play', freezeJump: true, impulseJump: false, headingJump: false, stepPx: 18.5, prevStepPx: 6.1, emaPx: 6.4, cv: 0.621, zeroFrac: 0.1, maxStepPx: 18.5 },
    { seq: 2, t: 2710, kind: 'zoom-cadence-jerk', severity: 'medium', mode: 'zoom', cv: 0.8, zeroFrac: 0.2, maxStepPx: 22.1, meanStepPx: 7.2, stepPx: 22.1, emaPx: 7, streak: 4, impulseJump: true, sawtooth: false },
  ];
  page.log.onAnomalyChanged();
  page.clock.time = 2800;
  page.log.flush('manual');
  page.log.close();
  const [stored] = await collector().ingest(page.bodies);
  const motion = stored.anomalies.find((a) => a.kind === 'motion-cadence-jerk');
  const zoom = stored.anomalies.find((a) => a.kind === 'zoom-cadence-jerk');
  assert.deepEqual(
    { mode: motion.mode, freezeJump: motion.freezeJump, impulseJump: motion.impulseJump, headingJump: motion.headingJump, stepPx: motion.stepPx, prevStepPx: motion.prevStepPx, emaPx: motion.emaPx },
    { mode: 'play', freezeJump: true, impulseJump: false, headingJump: false, stepPx: 18.5, prevStepPx: 6.1, emaPx: 6.4 },
  );
  assert.deepEqual(
    { mode: zoom.mode, impulseJump: zoom.impulseJump, sawtooth: zoom.sawtooth, emaPx: zoom.emaPx, streak: zoom.streak },
    { mode: 'zoom', impulseJump: true, sawtooth: false, emaPx: 7, streak: 4 },
  );
});

test('every cadence-jerk kind the page counts, the collector counts: in SQL, in the JS reference and on the dashboard', async () => {
  const pageList = fs.readFileSync(new URL('../../src/skip-log-format.js', import.meta.url), 'utf8').match(/const CADENCE_JERK_KINDS = new Set\(\[([^\]]*)\]\)/);
  assert.ok(pageList, 'the page still names its list CADENCE_JERK_KINDS in src/skip-log-format.js');
  const kinds = (text) => [...text.matchAll(/'([^']+)'/g)].map((m) => m[1]).sort();
  const dashboard = fs.readFileSync(new URL('../public/index.html', import.meta.url), 'utf8').match(/const CADENCE_JERK_KINDS = new Set\(\[([^\]]*)\]\)/);
  assert.deepEqual([...CADENCE_JERK_KINDS].sort(), kinds(pageList[1]));
  assert.deepEqual(kinds(dashboard[1]), kinds(pageList[1]));
  // an episode written before the page sent skipBreakdown is counted from its anomalies, by SQL and by the reference alike
  const c = collector();
  const deviceId = ['dev', 'e'.repeat(16)].join('_');
  const anomalies = [...CADENCE_JERK_KINDS].map((kind, i) => ({ tRelMs: 100 * i, kind, severity: 'medium' }));
  const episode = { deviceId, sessionId: 'ses_kinds', ts: NOW, sig: '24∞', kind: 'H', print: 'jets', chart: 'uhp', reason: 'burst', frames: 240, skips: 2, actions: ['wheel'], anomalies };
  await c.ingest([JSON.stringify({ episodes: [episode] })]);
  const sql = await (await c.call('/api/summary?window=7d')).json();
  const epRows = c.sqlite.prepare('SELECT * FROM episodes ORDER BY ts ASC, id ASC').all();
  const ref = buildSummary({
    window: '7d', windowStartTs: NOW + 60_000 - 7 * 86400000, windowEndTs: NOW + 60_000,
    episodeRows: epRows, noDeviceEpisodeRows: epRows, noBuildEpisodeRows: epRows,
    deviceRows: c.sqlite.prepare('SELECT * FROM devices').all(),
  });
  assert.equal(sql.kpis.skipBreakdown.inputCadence, CADENCE_JERK_KINDS.size);
  assert.equal(ref.kpis.skipBreakdown.inputCadence, CADENCE_JERK_KINDS.size);
});

// What the page sends that the collector does not keep where the page put it, each with why. A drive of the page's own
// logger through a drag with the camera, Play with its control and motion step, a wheel, a zoom, a viscosity change,
// skips with causes, a pop, a near miss and three cadence jerks must lose nothing else; a field the page adds on these
// paths and the collector drops fails here until it is kept (src/stats-ingest.js) or named below with its reason.
const NOT_KEPT_WHERE_SENT = new Map([
  ['anomalies[*].seq', 'the page\'s own ring counter: the order is tRelMs'],
  ['anomalies[*].t', 'the page\'s clock: kept as tRelMs'],
  ['device.formFactor', 'the viewport, touch and deviceClass carry it'],
  ['device.model', 'kept when the page knows it (an empty string here, under Node)'],
  ['diagnostics.gpuMetrics.compiles', 'the page\'s count since load: compilesInEpisode is kept'],
  ['diagnostics.gpuMetrics.fboAllocs', 'the page\'s count since load: fboAllocsInEpisode is kept'],
  ['diagnostics.gpuMetrics.drawCalls', 'the last sample: drawCallsMax is kept'],
  ['diagnostics.gpuMetrics.fboPasses', 'the last sample: fboPassesMax is kept'],
  ['diagnostics.gpuMetrics.timerSupported', 'source says the same (timer-query or not)'],
  ['gpuMetrics.compiles', 'as diagnostics.gpuMetrics.compiles'],
  ['gpuMetrics.fboAllocs', 'as diagnostics.gpuMetrics.fboAllocs'],
  ['gpuMetrics.drawCalls', 'as diagnostics.gpuMetrics.drawCalls'],
  ['gpuMetrics.fboPasses', 'as diagnostics.gpuMetrics.fboPasses'],
  ['gpuMetrics.timerSupported', 'as diagnostics.gpuMetrics.timerSupported'],
  ['diagnostics.ui.noopClicks', 'each press that did nothing is a noop-click anomaly, with its control'],
  ['fidelity.pptEma', 'ppt and worstPpt are kept'],
  ['fidelity.ghostFrames', 'kept as the episode\'s ghostFrames'],
  ['fidelity.topbarGrade', 'kept as diagnostics.topbarGrade'],
  ['fidelity.nearMissPops[*].*', 'kept as the episode\'s nearMissPops'],
  ['maxPopDL', 'kept as fidelity.maxDL'],
  ['maxPopDHF', 'kept as fidelity.maxDHF'],
  ['maxPopDFine', 'kept as fidelity.maxDFine'],
  ['nearMissPops[*].ppt', 'null when the page has none; the episode\'s ppt is kept'],
  ['popEvents[*].abrupt', 'kept when true, the only value that says anything'],
  ['popEvents[*].cv', 'the cadence anomaly of the same moment carries it'],
  ['popEvents[*].zeroFrac', 'the cadence anomaly of the same moment carries it'],
  ['swipes[*].t', 'kept as the swipe\'s tRelMs'],
  ['swipes[*].dt', 'kept as the swipe\'s dtMs'],
  ['swipes[*].ghostFrames', 'the swipes table has no column for it (a migration); the swipe\'s ghostMax and the episode\'s ghostFrames are kept'],
  ['url', 'kept as urlHash'],
]);

function keyPaths(value, prefix, out) {
  if (Array.isArray(value)) {
    for (const x of value) keyPaths(x, `${prefix}[${x && typeof x === 'object' ? (x.op || x.kind || '') : ''}]`, out);
  } else if (value && typeof value === 'object') {
    for (const [k, x] of Object.entries(value)) keyPaths(x, prefix ? `${prefix}.${k}` : k, out);
  } else out.add(prefix);
  return out;
}
const general = (p) => p.replace(/\[[^\]]*\]/g, '[*]');
const named = (p) => NOT_KEPT_WHERE_SENT.has(general(p)) || NOT_KEPT_WHERE_SENT.has(general(p).replace(/\.[^.[\]]+$/, '.*'));

test('what the page sends comes back, but for the fields named with their reason', async () => {
  let sync = { skips: 0, events: [] };
  let fid = { pops: 0, readbacks: 4, grade: 'sharp', worstGrade: 'sharp', events: [], nearMisses: [], anomalies: [] };
  const page = pageLogger({ fidelity: () => fid, sync: () => sync });
  page.log.onViewChange('init');
  page.pointer('pointerdown', 3000, 300, 280);
  for (let i = 1; i <= 12; i++) { page.pointer('pointermove', 3000 + i * 8, 300 - i * 9, 280 - i * 4); page.draw(3004 + i * 8, i * 9); }
  page.pointer('pointerup', 3110, 192, 232);
  for (let i = 0; i < 6; i++) page.draw(3120 + i * 8, 120 + i * 4);
  page.clock.time = 3300;
  sync = { skips: 2, events: [
    { first: page.clock.frames - 3, last: page.clock.frames - 3, at: 3200, kinds: ['late'], handedMs: 13.8, refreshes: 1, cause: 'wheel-cadence' },
    { first: page.clock.frames - 1, last: page.clock.frames - 1, at: 3290, kinds: ['held'], shownMs: 11.4, refreshes: 2 },
  ] };
  page.log.onSkipsChanged();
  fid = {
    ...fid, pops: 1, grade: 'soft', worstGrade: 'soft',
    events: [{ seq: 1, t: 3250, kind: 'cadence-jerk-pop', mode: 'play', score: 2.6, thresh: 2.2, speedPx: 18.5, cv: 0.62, zeroFrac: 0.1, ppt: 0.9, direction: 'forward', renderPathFrom: 'gl', renderPathTo: 'gl' }],
    nearMisses: [{ seq: 1, t: 3260, kind: 'visual-jump', score: 0.2, thresh: 0.3, suppressed: true, reason: 'refractory' }],
    anomalies: [
      { seq: 1, t: 3240, kind: 'motion-cadence-jerk', severity: 'medium', mode: 'play', freezeJump: true, impulseJump: false, headingJump: false, stepPx: 18.5, prevStepPx: 6.1, emaPx: 6.4, cv: 0.621, zeroFrac: 0.1, maxStepPx: 18.5 },
      { seq: 2, t: 3245, kind: 'zoom-cadence-jerk', severity: 'medium', mode: 'zoom', cv: 0.8, zeroFrac: 0.2, maxStepPx: 22.1, meanStepPx: 7.2, stepPx: 22.1, emaPx: 7, streak: 4, impulseJump: true, sawtooth: false },
      { seq: 3, t: 3246, kind: 'drag-cadence-jerk', severity: 'medium', cv: 1.12, zeroFrac: 0.45, maxStepPx: 22.4, meanStepPx: 8.1, streak: 12 },
    ],
  };
  page.log.onPopsChanged();
  page.log.onAnomalyChanged();
  page.log.recordEvent('play', { to: 'on', startedAt: 3310 });
  page.log.recordPlayControl();
  for (let i = 0; i < 30; i++) page.draw(3320 + i * 8);
  page.log.recordPlayMotion({ kind: 'start', v: 0.2025, ms: 1040, frames: 62, maxSide: 2.745, maxSpeed: 2.99, maxAccel: 25, maxJerk: 877.354 });
  page.pointer('wheel', 3600, 400, 300, { deltaY: -120 });
  page.log.recordZoom(1.4, 0.4, 0.3);
  page.log.recordViscosity(0.4, 0.7);
  page.clock.time = 4000;
  page.log.flush('manual');
  page.log.close();

  const c = collector();
  const stored = await c.ingest(page.bodies);
  const swipes = (await (await c.call('/api/swipes?window=7d&limit=50')).json()).swipes || [];
  const sent = new Set();
  for (const body of page.bodies) keyPaths(JSON.parse(body), '', sent);
  const kept = new Set();
  for (const ep of stored) keyPaths(ep, '', kept);
  keyPaths(swipes, 'swipes', kept);
  assert.ok(sent.size > 300, `the drive sent ${sent.size} key paths`);
  for (const must of ['trace[drag].actualMs', 'trace[play-motion].maxJerk', 'trace[wheel].routed', 'actions', 'anomalies[motion-cadence-jerk].mode', 'skipEvents[].cause', 'swipes[drag].handedMaxMs', 'tx.sinceInputMs']) {
    assert.ok([...sent].some((p) => p.startsWith(must)), `the drive sends ${must}`);
  }
  const lost = [...sent].filter((p) => !kept.has(p) && !named(p)).sort();
  assert.deepEqual(lost, [], `sent and not kept, with no reason given in NOT_KEPT_WHERE_SENT: ${lost.join(', ')}`);
});

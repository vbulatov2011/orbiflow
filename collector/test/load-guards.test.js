// The guards through the Worker: what an ingest is refused, shed or asked to sample, what a D1 failure answers, the
// automated-run flag, the fields kept in the JSON text, the plan-aware meter, the heavy reads' ages, canonical keys and
// single flight, and the read budget. test/ingest-guard.test.js has the same rules as pure functions.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import { OWNER_DEVICE_IDS, createWorkerHandler } from '../src/worker.js';
import { countAutomatedEpisodes, querySummaryFromDb, withoutAutomated } from '../src/sql-queries.js';
import { pickSummaryDevices } from '../src/stats-reports.js';
import { parseQueryFilters } from '../src/stats.js';
import { createD1Adapter, openCollectorDb } from '../scripts/lib/sqlite-d1.mjs';

const NOW = 1_797_200_000_000; // Sun 13 Dec 2026, 03:33 UTC
const HIS = OWNER_DEVICE_IDS[0];
const WRITE_KEY = 'load-guards-test-key-77';
const WRITE_KEY_SHA256 = createHash('sha256').update(WRITE_KEY).digest('hex');
const CHROME_UA = 'Mozilla/5.0 (Linux; Android 16; Pixel 9 Pro XL) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36';

function setup({ clock = null, adapter = {}, handler = {}, env = {} } = {}) {
  const sqlite = openCollectorDb();
  const DB = createD1Adapter(sqlite, adapter);
  const worker = createWorkerHandler({ now: clock || (() => NOW), ...handler });
  return { sqlite, DB, worker, env: { DB, ...env } };
}

const ep = (over = {}) => ({
  ts: NOW - 60_000, deviceId: 'dev_stranger1', sessionId: 'ses_1', host: 'github-pages', app: 'orbiflow',
  sig: '532', print: 'clocks', chart: 'disc', frames: 120, skips: 1, ...over,
});

function ingest(worker, env, body, { origin = 'https://yaroslavvb.github.io', ip = '198.51.100.10', ua = CHROME_UA, headers = {} } = {}) {
  return worker.fetch(new Request('https://fn-telemetry.test/api/ingest', {
    method: 'POST',
    headers: {
      'Content-Type': 'text/plain;charset=UTF-8',
      ...(origin ? { Origin: origin } : {}),
      ...(ip ? { 'CF-Connecting-IP': ip } : {}),
      'User-Agent': ua,
      ...headers,
    },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  }), env);
}

const get = (worker, env, pathAndQuery, headers = {}) => worker.fetch(new Request(`https://fn-telemetry.test${pathAndQuery}`, { headers }), env);
const count = (sqlite, sql = 'SELECT COUNT(*) AS n FROM episodes') => sqlite.prepare(sql).get().n;
// the reads of his addresses' rows (worker.js, isCooperativeOwner), told from the hourly counts' read of the same table
const ownerAddressReads = (DB) => [...DB.stats.bySql.entries()]
  .filter(([k]) => k.startsWith('SELECT body AS seen FROM cache_snapshots')).reduce((n, [, v]) => n + v, 0);

test('ingest: another site is refused before the body is read (403, sample 0); his hosts and tools post', async () => {
  const { worker, env, sqlite } = setup();
  const evil = await ingest(worker, env, ep(), { origin: 'https://evil.example' });
  assert.equal(evil.status, 403);
  assert.equal(evil.headers.get('x-telemetry-sample'), '0');
  assert.equal(count(sqlite), 0);
  for (const [i, origin] of ['https://yaroslavvb.github.io', 'https://orbiflow-x1.spacesheep.app', 'http://mini:8000', ''].entries()) {
    const ok = await ingest(worker, env, ep({ sessionId: `ses_o${i}` }), { origin });
    assert.equal(ok.status, 200, origin || '(no Origin)');
    assert.equal(ok.headers.get('x-telemetry-sample'), '1');
  }
  assert.equal(count(sqlite), 4);
  const usage = await (await get(worker, env, '/api/usage')).json();
  assert.equal(usage.shedding.counters.origin, 1);
});

test('ingest: caps refuse a crafted batch with 413 and write nothing; the arrays of a kept episode are cut to the page\'s caps', async () => {
  const { worker, env, sqlite } = setup();
  const swipes = (n) => Array.from({ length: n }, (_, i) => ({ op: 'drag', t: i * 100, dt: 80, x0: 0.2, y0: 0.2, x1: 0.6, y1: 0.7 }));
  // (3 episodes of 17 swipes, and 11 episodes of one device, were refused here until Sun 13 Dec 2026; past 48 in all the
  //  swipes are cut now, and past 10 the oldest episodes, the rest kept: the tests below)
  const crafted = [
    { episodes: [ep({ swipes: swipes(25) })] },
    { episodes: [...Array.from({ length: 9 }, () => ep({ swipes: swipes(24) })), ep({ swipes: swipes(25) })] },
    { episodes: [ep(), ep({ deviceId: 'dev_other' })] },
    // 11 episodes of a new device each: the oldest is cut, and the 10 kept still name 10 devices
    { episodes: Array.from({ length: 11 }, (_, i) => ep({ deviceId: `dev_c${i}` })) },
  ];
  for (const body of crafted) {
    const res = await ingest(worker, env, body);
    assert.equal(res.status, 413, JSON.stringify(await res.clone().json()));
    assert.equal(res.headers.get('x-telemetry-sample'), null, 'a 413 says no sample: the page keeps its share');
  }
  const huge = await ingest(worker, env, JSON.stringify({ episodes: [ep({ pad: 'x'.repeat(70_000) })] }));
  assert.equal(huge.status, 413);
  assert.equal(huge.headers.get('x-telemetry-sample'), null);
  assert.equal(count(sqlite), 0);
  assert.equal(count(sqlite, 'SELECT COUNT(*) AS n FROM swipes'), 0);

  const many = (n, make) => Array.from({ length: n }, (_, i) => make(i));
  const kept = await ingest(worker, env, {
    episodes: [ep({
      skipEvents: many(100, (i) => ({ tRelMs: i, kinds: ['clock'] })),
      popEvents: many(100, (i) => ({ tRelMs: i, score: 0.3 })),
      nearMissPops: many(100, (i) => ({ tRelMs: i, score: 0.1 })),
      tierEvents: many(100, (i) => ({ tRelMs: i, from: 1, to: 2 })),
      anomalies: many(100, (i) => ({ tRelMs: i, kind: 'blank-screen' })),
      trace: many(300, (i) => ({ op: 'drag', t: i })),
    })],
  });
  assert.equal(kept.status, 200);
  const id = (await kept.json()).ids[0];
  const full = await (await get(worker, env, `/api/episodes/${id}`)).json();
  assert.equal(full.skipEvents.length, 12);
  assert.equal(full.popEvents.length, 16);
  assert.equal(full.nearMissPops.length, 8);
  assert.equal(full.tierEvents.length, 24);
  assert.equal(full.anomalies.length, 16);
  assert.equal(full.trace.length, 48);
  const usage = await (await get(worker, env, '/api/usage')).json();
  assert.equal(usage.shedding.counters.caps, 3);
  assert.equal(usage.shedding.counters.devices, 2);
  assert.equal(usage.shedding.counters.episodesCut, 0, 'a refused request cuts nothing');
});

test('ingest: an old page\'s batch of 5 episodes of 24 swipes keeps its episodes and its worst 48 swipes; each says how many it lost', async () => {
  // A page built before this audit's (every build until it goes live, still open in tabs) batches 5 episodes, each
  // with up to 24 swipes, and counts no swipes across them: until Sun 13 Dec 2026 such a request was a 413, and the
  // page dropped all five episodes with it.
  const { worker, env, sqlite } = setup();
  const smooth = (e, k) => ({ op: 'drag', t: k * 120, dt: 90, x0: 0.2, y0: 0.2, x1: 0.6, y1: 0.7, frames: 30, skips: 0, pops: 0, ghostMax: 0, handedMaxMs: 3 });
  const episodes = Array.from({ length: 5 }, (_, e) => ep({
    ts: NOW - 60_000 + e * 3000, sessionId: 'ses_old', actions: ['drag'], durationMs: 3000, frames: 720, skips: e === 0 ? 3 : 0,
    swipes: Array.from({ length: 24 }, (_, k) => smooth(e, k)),
  }));
  // the oldest episode's three bad swipes, which a cut by time would lose first
  episodes[0].swipes[2] = { ...smooth(0, 2), skips: 2, handedMaxMs: 21 };
  episodes[0].swipes[11] = { ...smooth(0, 11), skips: 1 };
  episodes[0].swipes[20] = { ...smooth(0, 20), pops: 1, ghostMax: 0.5 };
  const body = { episodes };
  assert.ok(JSON.stringify(body).length < 64 * 1024, 'within the body\'s 64 KB, as the page sends it');
  const res = await ingest(worker, env, body);
  assert.equal(res.status, 200);
  const answer = await res.json();
  assert.equal(answer.inserted, 5, 'every episode kept');
  assert.equal(answer.swipesInserted, 48);
  assert.equal(answer.swipesCut, 72);
  assert.equal(count(sqlite), 5);
  assert.equal(count(sqlite, 'SELECT COUNT(*) AS n FROM swipes'), 48, 'the row bound: 48 swipes a request');
  // the oldest episode keeps exactly its three bad swipes; the newest smooth ones fill the rest
  const byEpisode = sqlite.prepare('SELECT episode_id, COUNT(*) AS n, SUM(skips) AS skips, SUM(pops) AS pops FROM swipes GROUP BY episode_id ORDER BY episode_id').all();
  assert.deepEqual(byEpisode.map((r) => r.n), [3, 0, 0, 21, 24].filter((n) => n > 0));
  assert.deepEqual([byEpisode[0].skips, byEpisode[0].pops], [3, 1]);
  const [first, , , fourth] = answer.ids;
  const oldest = await (await get(worker, env, `/api/episodes/${first}`)).json();
  assert.equal(oldest.swipesCut, 21);
  assert.equal(oldest.diagnostics.swipesCut, 21);
  assert.equal(oldest.skips, 3, 'the episode keeps its own counts whole');
  assert.equal((await (await get(worker, env, `/api/episodes/${fourth}`)).json()).swipesCut, 3);
  const usage = await (await get(worker, env, '/api/usage')).json();
  assert.equal(usage.shedding.counters.swipesCut, 72);
  assert.equal(usage.shedding.counters.caps, 0, 'nothing refused');
  // what no page sends stays refused, and writes nothing
  const before = count(sqlite);
  const over = await ingest(worker, env, { episodes: [...episodes.slice(0, 4), ep({ sessionId: 'ses_old', swipes: Array.from({ length: 25 }, (_, k) => smooth(4, k)) })] });
  assert.equal(over.status, 413);
  assert.equal(count(sqlite), before);
});

test('ingest: past 10 episodes the oldest are cut unread and the newest 10 stored; the first stored says how many', async () => {
  // A page built from 3678dec until this audit's page goes live sends its whole queue after a slow request (the next
  // test drives its own transport). Until Sun 13 Dec 2026 more than 10 episodes were a 413, and the page dropped them
  // all.
  const { worker, env, sqlite } = setup();
  const view = (i, over = {}) => ep({ ts: NOW - 60_000 + i * 450, sessionId: 'ses_q', sig: String(500 + i), actions: ['print-menu'], skips: i % 3, ...over });
  const res = await ingest(worker, env, { episodes: Array.from({ length: 12 }, (_, i) => view(i)) });
  assert.equal(res.status, 200);
  assert.equal(res.headers.get('x-telemetry-sample'), '1');
  const answer = await res.json();
  assert.equal(answer.inserted, 10);
  assert.equal(answer.episodesCut, 2);
  assert.deepEqual(sqlite.prepare('SELECT sig FROM episodes ORDER BY id').all().map((r) => r.sig),
    Array.from({ length: 10 }, (_, i) => String(502 + i)), 'the newest 10, in their order');
  const first = await (await get(worker, env, `/api/episodes/${answer.ids[0]}`)).json();
  assert.equal(first.episodesCutBefore, 2);
  assert.equal(first.diagnostics.episodesCutBefore, 2);
  assert.equal((await (await get(worker, env, `/api/episodes/${answer.ids[1]}`)).json()).episodesCutBefore, undefined, 'the first stored alone carries it');
  assert.equal(sqlite.prepare('SELECT episode_count AS n FROM devices WHERE device_id = ?').get('dev_stranger1').n, 10, 'the device counts what was stored');
  // a page cannot claim the count: it is the collector's
  const claimed = await (await ingest(worker, env, view(20, { sessionId: 'ses_claim', diagnostics: { episodesCutBefore: 9, swipesCut: 9, thinnedBefore: 9 } }))).json();
  const claimedFull = await (await get(worker, env, `/api/episodes/${claimed.ids[0]}`)).json();
  assert.deepEqual([claimedFull.episodesCutBefore, claimedFull.swipesCut, claimedFull.thinnedBefore], [undefined, undefined, undefined]);

  // what is cut is never read: an oldest episode naming another device does not make the request two devices'
  const mixed = await ingest(worker, env, { episodes: [ep({ deviceId: 'dev_other', sessionId: 'ses_m' }), ...Array.from({ length: 10 }, (_, i) => view(30 + i, { sessionId: 'ses_m' }))] });
  assert.equal(mixed.status, 200);
  assert.deepEqual([(await mixed.json()).inserted, count(sqlite, "SELECT COUNT(*) AS n FROM episodes WHERE device_id = 'dev_other'")], [10, 0]);
  // 64 KB of small episodes from one device: 10 stored, the bound of a request
  const tiny = (i) => ({ skips: 0, deviceId: 'dev_tiny', sessionId: `t${i}`, frames: 1 });
  const fill = [];
  while (JSON.stringify({ episodes: [...fill, tiny(fill.length)] }).length < 65_000) fill.push(tiny(fill.length));
  const big = await ingest(worker, env, { episodes: fill });
  assert.equal(big.status, 200);
  const bigAnswer = await big.json();
  assert.ok(fill.length > 100, `${fill.length} episodes in 64 KB`);
  assert.deepEqual([bigAnswer.inserted, bigAnswer.episodesCut], [10, fill.length - 10]);
  assert.equal(count(sqlite, "SELECT COUNT(*) AS n FROM episodes WHERE device_id = 'dev_tiny'"), 10);
  // an episode no page sends refuses the request wherever it stands, in the part that would be cut too
  const bad = await ingest(worker, env, { episodes: [ep({ sessionId: 'ses_b', swipes: Array.from({ length: 25 }, (_, k) => ({ op: 'drag', t: k })) }), ...Array.from({ length: 10 }, (_, i) => view(50 + i, { sessionId: 'ses_b' }))] });
  assert.equal(bad.status, 413);
  assert.equal(count(sqlite, "SELECT COUNT(*) AS n FROM episodes WHERE session_id = 'ses_b'"), 0);

  // The count goes to the first episode stored: here the first kept is an empty heartbeat, which is not stored.
  const beat = { reason: 'hidden', frames: 0, skips: 0, durationMs: 500, actions: [] };
  const hb = await (await ingest(worker, env, { episodes: [view(60, { sessionId: 'ses_h' }), view(61, { sessionId: 'ses_h', ...beat }), ...Array.from({ length: 9 }, (_, i) => view(62 + i, { sessionId: 'ses_h' }))] })).json();
  assert.deepEqual([hb.inserted, hb.droppedEmpty, hb.episodesCut], [9, 1, 1]);
  assert.equal((await (await get(worker, env, `/api/episodes/${hb.ids[0]}`)).json()).episodesCutBefore, 1);
  // none stored: the answer and the usage still count them
  const none = await (await ingest(worker, env, { episodes: Array.from({ length: 11 }, (_, i) => view(80 + i, { sessionId: 'ses_n', ...beat })) })).json();
  assert.deepEqual([none.inserted, none.droppedEmpty, none.episodesCut], [0, 10, 1]);

  const usage = await (await get(worker, env, '/api/usage')).json();
  assert.equal(usage.shedding.counters.episodesCut, 2 + 1 + (fill.length - 10) + 1 + 1);
  assert.equal(usage.shedding.counters.caps, 1, 'the episode of 25 swipes alone was refused');
  assert.equal(usage.shedding.counters.devices, 0);

  // A device is charged for what is kept, not for what is cut: 12 requests of 12 episodes are the 120 of its burst.
  const rate = setup();
  const statuses = [];
  for (let r = 0; r < 13; r++) {
    statuses.push((await ingest(rate.worker, rate.env, { episodes: Array.from({ length: 12 }, (_, i) => view(i, { deviceId: 'dev_q', sessionId: `q${r}` })) }, { ip: '198.51.100.31' })).status);
  }
  assert.deepEqual(statuses, [...Array(12).fill(200), 202], 'the 13th is past the 120 episodes of its burst');

  // The episodes stored and only their swipes refused: the answer still says what was cut before them.
  let failSwipes = null;
  const sw = setup({ adapter: { failWrite: (sql) => (failSwipes && /INSERT INTO swipes/.test(sql) ? new Error(failSwipes) : null) } });
  failSwipes = 'D1_ERROR: D1 DB is overloaded. Requests queued for too long.';
  const half = await ingest(sw.worker, sw.env, { episodes: Array.from({ length: 11 }, (_, i) => view(i, { sessionId: 'ses_sw', swipes: [{ op: 'drag', t: 100, dt: 120, x0: 0.2, y0: 0.3, x1: 0.7, y1: 0.4 }] })) });
  assert.equal(half.status, 200);
  const halfAnswer = await half.json();
  assert.deepEqual([halfAnswer.inserted, halfAnswer.swipesShed, halfAnswer.episodesCut], [10, 'd1-busy', 1]);
  assert.equal((await (await get(sw.worker, sw.env, '/api/usage')).json()).shedding.counters.episodesCut, 1);
});

test('ingest: an old page\'s queue, sent whole after a slow request or by beacon as it hides, is stored but for its oldest past 10', async (t) => {
  // The review of Sun 13 Dec 2026: every Orbiflow build from 3678dec until this audit's page goes live, still open in
  // tabs, holds its queue while a request is out and then sends all of it in one request. A view switch every 450 ms
  // behind a 6 s answer made a request of 12, which the caps here answered 413 until then (the tab dropped all 12) and
  // the collector before the audit stored whole. Its own transport, verbatim (test/_old-page-transport.js), posts here
  // as his listed device.
  const { createTelemetryTransport } = await import('./_old-page-transport.js');
  const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  const until = async (ok, what) => {
    for (let i = 0; i < 200 && !ok(); i++) await sleep(10);
    assert.ok(ok(), `waited 2 s for ${what}`);
  };
  const IPAD = 'Mozilla/5.0 (iPad; CPU OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/131.0 Mobile/15E148 Safari/604.1';
  const oldTab = (worker, env) => {
    const sent = [];
    let hold = null; // the first request waits for this to be released, as behind a busy D1 or a slow network
    const post = async (body) => {
      const rec = { episodes: (JSON.parse(body).episodes || [0]).length, status: 0, answer: null };
      sent.push(rec);
      if (hold) { const h = hold; hold = null; await h.promise; }
      const res = await ingest(worker, env, body, { ip: '198.51.100.9', ua: IPAD });
      rec.status = res.status;
      rec.answer = await res.clone().json();
      return res;
    };
    const beacons = [];
    const storage = new Map();
    const transport = createTelemetryTransport({
      storage: { getItem: (k) => storage.get(k) ?? null, setItem: (k, v) => storage.set(k, String(v)), removeItem: (k) => storage.delete(k) },
      searchStr: '?skiplog=https://fn-telemetry.test/api/ingest',
      hostname: 'yaroslavvb.github.io',
      fetchFn: (url, init) => post(init.body),
      sendBeaconFn: (url, blob) => { beacons.push(blob.text().then(post)); return true; },
    });
    let seq = 0;
    const episode = (reason) => {
      seq += 1;
      return {
        ts: NOW - 30_000 + seq * 450, episodeStartTs: NOW - 30_400 + seq * 450, durationMs: 400, deviceId: HIS, sessionId: 'old_s1',
        host: 'github-pages', app: 'orbiflow', buildId: '49599bd', sig: String(500 + seq), kind: 'jets', print: 'jets',
        chart: 'plane', mode: 'flow', zoom: 1.5, frames: 40, skips: seq % 3, pops: 0, primaryAction: 'print-menu',
        actions: ['print-menu'], reason, urlHash: `#sig=${500 + seq}`, fps: 59.8, hz: 120,
      };
    };
    const holdNext = () => {
      let release;
      const promise = new Promise((resolve) => { release = resolve; });
      hold = { promise };
      return release;
    };
    return { transport, sent, beacons, episode, holdNext };
  };

  await t.test('by fetch, after the slow answer', async () => {
    const { worker, env, sqlite } = setup();
    const tab = oldTab(worker, env);
    const release = tab.holdNext();
    tab.transport.sendToCollector(tab.episode('visit'), 'visit'); // goes at once, and is held
    for (let i = 0; i < 12; i++) tab.transport.sendToCollector(tab.episode('view'), 'view'); // view switches meanwhile
    assert.equal(tab.sent.length, 1, 'one request out, the rest queued behind it');
    release();
    await until(() => tab.sent.length === 2 && tab.sent[1].status > 0, 'the queue\'s request');
    assert.deepEqual(tab.sent.map((r) => [r.episodes, r.status]), [[1, 200], [12, 200]]);
    assert.deepEqual([tab.sent[1].answer.inserted, tab.sent[1].answer.episodesCut], [10, 2]);
    const st = tab.transport.getTransportState();
    assert.deepEqual([st.droppedCount, st.circuitOpen, st.lastStatus], [0, false, 200], 'the tab drops nothing and goes on');
    assert.equal(count(sqlite), 11, '13 handed over: the visit, and the newest 10 of the 12');
    assert.deepEqual(sqlite.prepare("SELECT sig FROM episodes WHERE reason = 'view' ORDER BY id").all().map((r) => r.sig),
      Array.from({ length: 10 }, (_, i) => String(504 + i)));
    const first = await (await get(worker, env, `/api/episodes/${tab.sent[1].answer.ids[0]}`)).json();
    assert.equal(first.episodesCutBefore, 2);
  });

  await t.test('by beacon, as the tab hides behind the slow answer', async () => {
    const { worker, env, sqlite } = setup();
    const tab = oldTab(worker, env);
    const release = tab.holdNext();
    tab.transport.sendToCollector(tab.episode('visit'), 'visit');
    for (let i = 0; i < 12; i++) tab.transport.sendToCollector(tab.episode('view'), 'view');
    tab.transport.sendToCollector(tab.episode('hidden'), 'hidden'); // the queue and the hide go together, by beacon
    assert.equal(tab.beacons.length, 1);
    await Promise.all(tab.beacons);
    release();
    await until(() => tab.sent.every((r) => r.status > 0), 'the held request');
    const beacon = tab.sent.find((r) => r.episodes === 13);
    assert.ok(beacon, JSON.stringify(tab.sent.map((r) => r.episodes)));
    assert.deepEqual([beacon.status, beacon.answer.inserted, beacon.answer.episodesCut], [200, 10, 3]);
    assert.equal(tab.transport.getTransportState().droppedCount, 0);
    assert.equal(count(sqlite), 11, 'the visit, and the newest 10 of the 13 the hide sent: the hide among them');
    assert.equal(count(sqlite, "SELECT COUNT(*) AS n FROM episodes WHERE reason = 'hidden'"), 1);
  });

  await t.test('the fixture is the old page\'s own code, wherever its commits are at hand', (tt) => {
    const root = fileURLToPath(new URL('../..', import.meta.url));
    const git = (...args) => spawnSync('git', ['-C', root, ...args], { encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 });
    const showAt = (rev, p) => git('show', `${rev}:${p}`);
    const cap = showAt('579b9ad', 'src/skip-log-capture.js');
    const fmt = showAt('579b9ad', 'src/skip-log-format.js');
    if (cap.status !== 0 || fmt.status !== 0) { tt.skip('579b9ad is not in this clone'); return; }
    const text = readFileSync(new URL('./_old-page-transport.js', import.meta.url), 'utf8');
    const at = text.indexOf('/** Create the localStorage ring-buffer');
    const from = text.indexOf('export const SKIP_LOG_STORAGE_KEY');
    assert.ok(at > from && from > 0);
    const transport = text.slice(at).trimEnd();
    assert.ok(cap.stdout.includes(transport), 'createTelemetryTransport, verbatim');
    const helpers = text.slice(from, at).trim().split('\n\n');
    assert.equal(helpers.length, 10);
    for (const h of helpers) assert.ok(fmt.stdout.includes(h), h.split('\n')[0]);
    // (and the same transport in every build from 3678dec until this audit's page, wherever those commits are at hand:
    //  each commit that changed the file from 3678dec on, oldest first, holds it until the first whose transport has
    //  `sampleProbeMs`, this audit's, so an old tab of any build in that time sends what this test sends, and a change
    //  to the old transport that lands before this audit's fails here. A fixed range would go stale as main moves on:
    //  it named c773232 until the review of round 4. The helpers are checked at 579b9ad alone: from 8d8a255 on the
    //  copy of an episode the page keeps in its storage (compactReportForStorage) also holds the skip account and the
    //  build's mark, which changes nothing it sends)
    const log = git('log', '--reverse', '--topo-order', '--format=%h', '3678dec..HEAD', '--', 'src/skip-log-capture.js');
    if (log.status !== 0) return;
    const revs = ['3678dec', ...log.stdout.split('\n').filter(Boolean)];
    const held = [];
    for (const rev of revs) {
      const file = showAt(rev, 'src/skip-log-capture.js').stdout;
      if (file.includes('sampleProbeMs')) break;
      assert.ok(file.includes(transport), `createTelemetryTransport at ${rev}, verbatim`);
      held.push(rev);
    }
    assert.ok(held.length >= 4, held.join()); // (3678dec, a360e8f, 997fa4d, f5b7ce2 at the least)
  });
});

test('ingest: swipes made from drag steps count against the 48 a request: cut to fit, never refused', async () => {
  // The review (Sat 12 Dec 2026): ten episodes with `swipes: []` (or none) and drag steps in their trace were given 24
  // swipes each from those steps, 240 a request and 774 rows, past the cap of 48 that refuses raw swipes.
  const { worker, env, sqlite } = setup();
  const swipeCount = () => count(sqlite, 'SELECT COUNT(*) AS n FROM swipes');
  const drag = (k) => ({ op: 'drag', t: k * 50, dt: 40, x0: 0.1, y0: 0.1 + (k % 9) * 0.05, x1: 0.9, y1: 0.8, flick: true });
  const crafted = (tag, withKey) => ({
    episodes: Array.from({ length: 10 }, (_, i) => ({
      ...ep({ sessionId: `${tag}${i}`, actions: ['drag'], durationMs: 3000 }),
      ...(withKey ? { swipes: [] } : {}),
      trace: Array.from({ length: 48 }, (_, k) => drag(k)),
    })),
  });
  const a = await ingest(worker, env, crafted('e', true));
  assert.equal(a.status, 200);
  assert.equal(swipeCount(), 48, 'swipes: [] and drag steps: 48 in all');
  const b = await ingest(worker, env, crafted('n', false));
  assert.equal(b.status, 200);
  assert.equal(swipeCount(), 96, 'no swipes key: 48 more');
  // raw swipes count first: 24 raw leave 24 to be made from the other episodes' steps
  const mixed = crafted('m', true);
  mixed.episodes[0].swipes = Array.from({ length: 24 }, (_, k) => ({ op: 'drag', t: k * 50, dt: 40, x0: 0.1, y0: 0.1, x1: 0.9, y1: 0.9 }));
  assert.equal((await ingest(worker, env, mixed)).status, 200);
  assert.equal(swipeCount(), 144);
  // the frozen page's episode: one drag in its trace and no swipes is still given its swipe
  const one = await ingest(worker, env, { episodes: [{ ...ep({ sessionId: 'old1', actions: ['drag'], durationMs: 3000 }), trace: [drag(1)] }] });
  assert.equal(one.status, 200);
  assert.equal(swipeCount(), 145);
});

test('ingest: over its rate a device gets 202, Retry-After and nothing written; five times over, 429; his ids have five times the rate', async () => {
  const { worker, env, sqlite } = setup();
  const answers = [];
  for (let i = 0; i < 101; i++) {
    const res = await ingest(worker, env, ep({ deviceId: 'dev_runaway', sessionId: `r${i}` }), { ip: '198.51.100.20' });
    answers.push({ status: res.status, retry: res.headers.get('retry-after'), sample: res.headers.get('x-telemetry-sample'), body: await res.json() });
  }
  assert.ok(answers.slice(0, 40).every((a) => a.status === 200), 'a burst of 40');
  const shed = answers[40];
  assert.equal(shed.status, 202);
  assert.deepEqual(shed.body, { ok: true, inserted: 0, shed: 'rate' });
  assert.ok(Number(shed.retry) >= 60 && Number(shed.retry) <= 300, shed.retry);
  assert.equal(shed.sample, '1');
  const abuse = answers[100];
  assert.equal(abuse.status, 429);
  assert.equal(abuse.body.shed, 'rate');
  assert.equal(abuse.retry, '300');
  assert.equal(count(sqlite), 40);

  for (let i = 0; i < 60; i++) {
    const res = await ingest(worker, env, ep({ deviceId: HIS, sessionId: `h${i}` }), { ip: '203.0.113.5' });
    assert.equal(res.status, 200, `his request ${i + 1}`);
  }
  // An address never makes a device his (his ids are public, so anyone could name one first): a new id posting from
  // the address his device just used has a stranger's rate, 40 at once.
  const fromHisAddress = [];
  for (let i = 0; i < 41; i++) {
    fromHisAddress.push((await ingest(worker, env, ep({ deviceId: 'dev_his_new_browser', sessionId: `n${i}` }), { ip: '203.0.113.5' })).status);
  }
  assert.ok(fromHisAddress.slice(0, 40).every((st) => st === 200));
  assert.equal(fromHisAddress[40], 202);
  const usage = await (await get(worker, env, '/api/usage')).json();
  assert.ok(usage.shedding.counters.rate >= 1);
  assert.ok(usage.shedding.counters.rateAbuse >= 1);
  assert.equal(usage.shedding.rules.rateLimits.deviceRequestsPerMin, 20);
});

test('ingest: a flood under his id from another address never closes his tab, and is never told 429 or to wait past 30 s', async () => {
  // His ids are in the page's source. The review's flood (Sat 12 Dec 2026) posted under one from another address
  // and spent his tab's tokens: 202s, then 429s, and the transport of the page then live closed after three.
  let t = NOW;
  const { worker, env } = setup({ clock: () => t });
  const answer = async (res) => ({ status: res.status, retry: Number(res.headers.get('retry-after') || 0), sample: res.headers.get('x-telemetry-sample'), shed: (await res.json()).shed });
  const batch = (deviceId, tag) => ({ episodes: Array.from({ length: 10 }, (_, k) => ep({ deviceId, sessionId: `${tag}-${k}`, ts: t - 1000 })) });
  const his = [];
  const flood = [];
  const control = [];
  let nextHis = NOW;
  // five minutes at 115 requests a minute of ten episodes each (inside an address's 120 requests), and his tab's one
  // episode every 15 s from his own address; a stranger's id floods the same way from a third address, for contrast
  for (let i = 0; t < NOW + 300_000; i++) {
    if (t >= nextHis) {
      his.push(await answer(await ingest(worker, env, ep({ deviceId: HIS, sessionId: `his${i}`, ts: t - 1000 }), { ip: '203.0.113.5' })));
      nextHis += 15_000;
    }
    flood.push(await answer(await ingest(worker, env, batch(HIS, `f${i}`), { ip: '198.51.100.66' })));
    control.push(await answer(await ingest(worker, env, batch('dev_flood', `c${i}`), { ip: '198.51.100.67' })));
    t += Math.round(60_000 / 115);
  }
  assert.ok(his.length >= 20, `${his.length} posts of his`);
  assert.ok(his.every((a) => a.status === 200 && a.sample === '1'), JSON.stringify(his.find((a) => a.status !== 200)));
  const refused = flood.filter((a) => a.status !== 200);
  assert.ok(refused.length > 100, `the flood is refused (${refused.length} of ${flood.length})`);
  assert.ok(refused.every((a) => a.status === 202 && a.retry > 0 && a.retry <= 30 && a.sample === '1'), JSON.stringify(refused.find((a) => !(a.status === 202 && a.retry <= 30))));
  assert.ok(control.some((a) => a.status === 429), 'the same flood under a stranger\'s id is told 429');
});

test('ingest: one address has 120 requests a minute, whatever devices it names; its refusal says no sample', async () => {
  const { worker, env } = setup();
  let last = null;
  for (let i = 0; i < 121; i++) {
    last = await ingest(worker, env, ep({ deviceId: `dev_addr_${i}` }), { ip: '198.51.100.99' });
    if (i < 120) assert.equal(last.status, 200, `request ${i + 1}`);
  }
  assert.equal(last.status, 202);
  assert.equal((await last.json()).shed, 'rate');
  // before the body is read nobody knows whose device it is: the page keeps the share it has
  assert.equal(last.headers.get('x-telemetry-sample'), null);
  assert.ok(Number(last.headers.get('retry-after')) >= 60);
});

test('ingest: the answers of the shared contract (B): the sample only where the device is known, Retry-After where a wait is asked, both readable', async () => {
  const { worker, env, DB } = setup();
  // A server error the guard did not classify (here a statement that cannot be made) is a 500 that asks for a wait.
  const breaking = { ...env, DB: { ...DB, prepare: (sql) => { if (/INSERT INTO devices/.test(sql)) throw new Error('boom'); return DB.prepare(sql); } } };
  const named = async (label, res) => ({ label, res, status: res.status, sample: res.headers.get('x-telemetry-sample'), retry: res.headers.get('retry-after') });
  const answers = [
    await named('stored', await ingest(worker, env, ep())),
    await named('malformed', await ingest(worker, env, '{bad json')),
    // past 10 episodes the oldest are cut and the rest stored (Sun 13 Dec 2026; a 413 until then): an old page's queue
    await named('past 10 episodes', await ingest(worker, env, { episodes: Array.from({ length: 11 }, (_, i) => ep({ sessionId: `ses_q${i}` })) })),
    await named('25 swipes in an episode', await ingest(worker, env, { episodes: [ep({ sessionId: 'ses_25', swipes: Array.from({ length: 25 }, (_, k) => ({ op: 'drag', t: k * 100, dt: 80 })) })] })),
    await named('too big', await ingest(worker, env, JSON.stringify({ episodes: [ep({ pad: 'x'.repeat(70_000) })] }))),
    await named('two devices', await ingest(worker, env, { episodes: [ep(), ep({ deviceId: 'dev_other' })] })),
    await named('another site', await ingest(worker, env, ep(), { origin: 'https://evil.example' })),
    await named('server error', await ingest(worker, breaking, ep({ sessionId: 'boom' }))),
    await named('server error, his id', await ingest(worker, breaking, ep({ deviceId: HIS, sessionId: 'boom2' }), { ip: '203.0.113.9' })),
  ];
  const expected = {
    stored: [200, '1', null],
    malformed: [400, null, null],
    'past 10 episodes': [200, '1', null],
    '25 swipes in an episode': [413, null, null],
    'too big': [413, null, null],
    'two devices': [413, null, null],
    'another site': [403, '0', null], // the one stop meant for good: sample 0 and no Retry-After
    'server error': [500, null, '300'],
    'server error, his id': [500, null, '30'],
  };
  for (const a of answers) {
    assert.deepEqual([a.status, a.sample, a.retry], expected[a.label], a.label);
    const exposed = (a.res.headers.get('access-control-expose-headers') || '').toLowerCase();
    assert.ok(exposed.includes('retry-after') && exposed.includes('x-telemetry-sample'), `${a.label}: ${exposed}`);
  }
  const cut = await answers.find((a) => a.label === 'past 10 episodes').res.json();
  assert.deepEqual([cut.ok, cut.inserted, cut.episodesCut], [true, 10, 1]);
  // no 2xx says sample 0 without a Retry-After (here: nothing paused, so every 2xx said 1)
  assert.ok(answers.filter((a) => a.status < 300).every((a) => a.sample !== '0' || a.retry !== null));
  // the address shed (before the body is read) is a 202 with Retry-After and no sample, never a 429, however far over
  const flood = setup();
  const shed = [];
  for (let i = 0; i < 800; i++) {
    const res = await ingest(flood.worker, flood.env, ep({ deviceId: `dev_f${i}`, sessionId: `f${i}` }), { ip: '198.51.100.98' });
    if (res.status !== 200) shed.push({ status: res.status, sample: res.headers.get('x-telemetry-sample'), retry: Number(res.headers.get('retry-after')) });
  }
  assert.equal(shed.length, 680, '120 at once, then all refused');
  assert.ok(shed.every((a) => a.status === 202 && a.sample === null && a.retry >= 60 && a.retry <= 300), JSON.stringify(shed.find((a) => a.status !== 202 || a.sample !== null)));
  const usage = await (await get(flood.worker, flood.env, '/api/usage')).json();
  assert.equal(usage.shedding.counters.addressRate, 680);
  assert.equal(usage.shedding.counters.rateAbuse, 0);
});

test('storage: at 60 % of 10 GB others send 1 in 10; at 90 % nothing of theirs is kept (202, sample 0); his always are', async () => {
  let size = 6.2e9;
  const { worker, env, sqlite } = setup({ adapter: { sizeBytes: () => size } });
  // the size is known after a write reports it (his device first, as on a fresh isolate)
  assert.equal((await ingest(worker, env, ep({ deviceId: HIS }), { ip: '203.0.113.9' })).status, 200);
  const sampled = await ingest(worker, env, ep());
  assert.equal(sampled.status, 200);
  assert.equal(sampled.headers.get('x-telemetry-sample'), '0.1');
  assert.equal(count(sqlite), 2, 'a sampled episode that came is kept');

  size = 9.3e9;
  assert.equal((await ingest(worker, env, ep({ deviceId: HIS, sessionId: 's2' }), { ip: '203.0.113.9' })).status, 200);
  const paused = await ingest(worker, env, ep({ sessionId: 's3' }));
  assert.equal(paused.status, 202);
  assert.equal(paused.headers.get('x-telemetry-sample'), '0');
  assert.equal(paused.headers.get('retry-after'), '1800');
  assert.deepEqual(await paused.json(), { ok: true, inserted: 0, shed: 'storage' });
  const his = await ingest(worker, env, ep({ deviceId: HIS, sessionId: 's4' }), { ip: '203.0.113.9' });
  assert.equal(his.status, 200);
  assert.equal(his.headers.get('x-telemetry-sample'), '1');
  assert.equal(count(sqlite), 4);
  const usage = await (await get(worker, env, '/api/usage')).json();
  assert.equal(usage.storage.stage, 'others-paused');
  assert.equal(usage.storage.dbSizeBytes, 9.3e9);
  assert.equal(usage.shedding.counters.storagePaused, 1);
});

test('storage: naming his id gives an address the sample only: at 90 % a new id from the address that named it is paused like any, told sample 1', async () => {
  const { worker, env, sqlite } = setup({ adapter: { sizeBytes: 9.3e9 } });
  const named = await ingest(worker, env, ep({ deviceId: HIS, sessionId: 'n1' }), { ip: '198.51.100.77' });
  assert.equal(named.status, 200, 'his id passes the pause');
  for (const id of ['dev_x1', 'dev_x2', 'dev_x3']) {
    const res = await ingest(worker, env, ep({ deviceId: id, sessionId: id }), { ip: '198.51.100.77' });
    assert.equal(res.status, 202, id);
    // (the shared contract's E: the address is his for the sample, which costs nothing, and for nothing enforced)
    assert.equal(res.headers.get('x-telemetry-sample'), '1', 'his for the sample: never told 0');
    assert.equal(res.headers.get('retry-after'), '1800', 'no wait of 30 s: that is his ids\' alone');
    assert.equal((await res.json()).shed, 'storage', 'no pass through the pause');
  }
  // elsewhere the same ids are told 0
  const away = await ingest(worker, env, ep({ deviceId: 'dev_x1', sessionId: 'x1b' }), { ip: '198.51.100.78' });
  assert.equal(away.status, 202);
  assert.equal(away.headers.get('x-telemetry-sample'), '0');
  assert.equal(count(sqlite), 1);
});

test('storage: his ids pass a pause 1,200 episodes an hour, counted in D1 across isolates; then 202, sample 1, 30 s', async () => {
  let t = NOW;
  const sqlite = openCollectorDb();
  const DB = createD1Adapter(sqlite, { sizeBytes: 9.3e9 });
  sqlite.prepare('INSERT INTO daily_usage (day_utc, worker_reqs, d1_queries, rows_read, rows_written, db_size_bytes, updated_at) VALUES (?, 0, 0, 0, 0, ?, ?)')
    .run('2026-12-13', 9.3e9, NOW);
  const env = { DB };
  const isolates = [createWorkerHandler({ now: () => t }), createWorkerHandler({ now: () => t })];
  const batch = (i) => ({ episodes: Array.from({ length: 10 }, (_, k) => ep({ deviceId: HIS, sessionId: `p${i}-${k}`, ts: t - 1000 })) });
  let refused = null;
  let sent = 0;
  for (let i = 0; i < 125 && !refused; i++) {
    t += 16_000; // (each isolate reads the shared count again)
    const res = await ingest(isolates[i % 2], env, batch(i), { ip: `203.0.113.${(i % 60) + 1}` });
    if (res.status === 200) sent += 1;
    else refused = { res, body: await res.json(), isolate: isolates[i % 2] };
  }
  assert.equal(sent, 120, 'two isolates, one count');
  assert.equal(count(sqlite, `SELECT COUNT(*) AS n FROM episodes WHERE device_id = '${HIS}'`), 1200);
  assert.equal(refused.res.status, 202);
  assert.deepEqual(refused.body, { ok: true, inserted: 0, shed: 'owner-pass-spent', paused: 'storage' });
  assert.equal(refused.res.headers.get('x-telemetry-sample'), '1', 'never 0: the page would stop for good');
  assert.equal(refused.res.headers.get('retry-after'), '30');
  const stranger = await ingest(isolates[0], env, ep({ sessionId: 'st1', ts: t - 1000 }), { ip: '198.51.100.12' });
  assert.equal(stranger.status, 202);
  assert.equal(stranger.headers.get('retry-after'), '1800');
  const usage = await (await get(refused.isolate, env, '/api/usage')).json();
  assert.equal(usage.shedding.counters.ownerPassSpent, 1, '(counted by the isolate that refused)');
  assert.equal(usage.shedding.rules.ownerPassThisHour, 1200);
  assert.equal(usage.shedding.rules.rateLimits.ownerPausePassPerHour, 1200);
  t = (Math.floor(t / 3600_000) + 1) * 3600_000 + 1000; // the next hour
  assert.equal((await ingest(isolates[0], env, batch(999), { ip: '203.0.113.200' })).status, 200, 'a new hour, a new count');
});

test('storage: a fresh isolate takes the size of the last day that reported one', async () => {
  const { worker, env, sqlite } = setup({ adapter: { sizeBytes: 9.5e9 } });
  sqlite.prepare('INSERT INTO daily_usage (day_utc, worker_reqs, d1_queries, rows_read, rows_written, db_size_bytes, updated_at) VALUES (?, 0, 0, 0, 0, ?, ?)')
    .run('2026-12-12', 9.5e9, NOW - 86400_000);
  const res = await ingest(worker, env, ep());
  assert.equal(res.status, 202);
  assert.equal((await res.json()).shed, 'storage');
  assert.equal(count(sqlite), 0);
});

test('SAMPLE_OTHERS: the manual dial for other people\'s devices (0 pauses them; his are never sampled)', async () => {
  const off = setup({ env: { SAMPLE_OTHERS: '0' } });
  const paused = await ingest(off.worker, off.env, ep());
  assert.equal(paused.status, 202);
  assert.equal((await paused.json()).shed, 'manual');
  assert.equal(paused.headers.get('x-telemetry-sample'), '0');
  const his = await ingest(off.worker, off.env, ep({ deviceId: HIS }), { ip: '203.0.113.9' });
  assert.equal(his.status, 200);
  assert.equal(his.headers.get('x-telemetry-sample'), '1');

  const half = setup({ env: { SAMPLE_OTHERS: '0.5' } });
  const res = await ingest(half.worker, half.env, ep());
  assert.equal(res.status, 200);
  assert.equal(res.headers.get('x-telemetry-sample'), '0.5');
  assert.equal(count(half.sqlite), 1);
});

test('D1 failures: busy 202 (Retry-After 120), full 202 (1800, sample 0, others paused ten minutes), other 500 (300); stored episodes whose swipes failed 200; counted', async () => {
  let t = NOW;
  let fail = null;
  const { worker, env, sqlite } = setup({ clock: () => t, adapter: { failWrite: (sql) => (fail && /INSERT INTO episodes/.test(sql) ? new Error(fail) : null) } });

  fail = 'D1_ERROR: D1 DB is overloaded. Too many requests queued.';
  const busy = await ingest(worker, env, ep());
  assert.equal(busy.status, 202);
  assert.equal(busy.headers.get('retry-after'), '120');
  assert.deepEqual(await busy.json(), { ok: true, inserted: 0, shed: 'd1-busy' }, 'the shared contract\'s B: shed on purpose');
  const hisBusy = await ingest(worker, env, ep({ deviceId: HIS, sessionId: 'hb' }), { ip: '203.0.113.9' });
  assert.equal(hisBusy.status, 202);
  assert.equal(hisBusy.headers.get('retry-after'), '30', 'his tab waits 30 s at most');
  assert.equal(hisBusy.headers.get('x-telemetry-sample'), '1');

  fail = 'D1_ERROR: Exceeded maximum DB size.';
  const full = await ingest(worker, env, ep());
  assert.equal(full.status, 202);
  assert.equal(full.headers.get('retry-after'), '1800');
  assert.equal(full.headers.get('x-telemetry-sample'), '0');
  assert.equal((await full.json()).shed, 'd1-full');
  const hisFull = await ingest(worker, env, ep({ deviceId: HIS, sessionId: 'hf' }), { ip: '203.0.113.9' });
  assert.equal(hisFull.status, 202);
  assert.equal(hisFull.headers.get('retry-after'), '30');
  assert.equal(hisFull.headers.get('x-telemetry-sample'), '1', 'his page is never told to stop');

  fail = null;
  const after = await ingest(worker, env, ep({ sessionId: 's_after' }));
  assert.equal(after.status, 202, 'others wait without a write being tried');
  assert.equal((await after.json()).shed, 'd1-full');
  assert.equal((await ingest(worker, env, ep({ deviceId: HIS }), { ip: '203.0.113.9' })).status, 200, 'his are tried');
  t += 10 * 60_000 + 1;
  assert.equal((await ingest(worker, env, ep({ sessionId: 's_later' }))).status, 200, 'ten minutes on, tried again');

  fail = 'D1_ERROR: no such column: nonesuch';
  const other = await ingest(worker, env, ep({ sessionId: 's_other' }));
  assert.equal(other.status, 500);
  assert.equal(other.headers.get('retry-after'), '300');
  assert.equal(other.headers.get('x-telemetry-sample'), null, 'a 500 says no sample');
  assert.equal(count(sqlite), 2);

  const usage = await (await get(worker, env, '/api/usage')).json();
  assert.equal(usage.shedding.counters.d1Busy, 2);
  assert.equal(usage.shedding.counters.d1Full, 3);
  assert.equal(usage.shedding.counters.d1Other, 1);

  // The episodes stored and only their swipes refused: a 200 (what was stored is what the page counts as sent),
  // with the wait the failure asks for.
  let failSwipes = null;
  const sw = setup({ adapter: { failWrite: (sql) => (failSwipes && /INSERT INTO swipes/.test(sql) ? new Error(failSwipes) : null) } });
  failSwipes = 'D1_ERROR: D1 DB is overloaded. Requests queued for too long.';
  const half = await ingest(sw.worker, sw.env, ep({ sessionId: 'sw1', swipes: [{ op: 'drag', t: 100, dt: 120, x0: 0.2, y0: 0.3, x1: 0.7, y1: 0.4 }] }));
  assert.equal(half.status, 200);
  assert.equal(half.headers.get('retry-after'), '120');
  assert.equal(half.headers.get('x-telemetry-sample'), '1');
  const hb = await half.json();
  assert.equal(hb.inserted, 1);
  assert.equal(hb.ids.length, 1);
  assert.equal(hb.swipesShed, 'd1-busy');
  assert.equal(count(sw.sqlite), 1);
  assert.equal(count(sw.sqlite, 'SELECT COUNT(*) AS n FROM swipes'), 0);
});

test('automated runs: flagged and stored, left out of the agents\' hotspots and worst lists, and counted apart', async () => {
  const { worker, env } = setup();
  const bot = await ingest(worker, env, ep({ deviceId: 'dev_bot', sessionId: 'b1', skips: 9, print: 'jets' }), { ua: 'Mozilla/5.0 (X11; Linux x86_64) HeadlessChrome/131.0.0.0 Safari/537.36' });
  const stamped = await ingest(worker, env, ep({ deviceId: 'dev_bot2', sessionId: 'b2', skips: 4, tx: { auto: true } }));
  const human = await ingest(worker, env, ep({ deviceId: 'dev_human', sessionId: 'h1', skips: 2 }));
  const [botId] = (await bot.json()).ids;
  await stamped.json();
  const [humanId] = (await human.json()).ids;

  assert.equal((await (await get(worker, env, `/api/episodes/${botId}`)).json()).auto, true);
  assert.equal((await (await get(worker, env, `/api/episodes/${humanId}`)).json()).auto, undefined);
  const list = await (await get(worker, env, '/api/episodes?window=7d&compact=1')).json();
  assert.deepEqual(list.episodes.map((e) => !!e.auto).sort(), [false, true, true]);

  const report = await (await get(worker, env, '/agent.json?window=7d')).json();
  assert.equal(report.kpis.totalEpisodes, 1, 'people only');
  assert.deepEqual(report.automated, { excluded: true, episodes: 2, skips: 13 });
  assert.ok(report.worstEpisodes.length >= 1);
  assert.ok(report.worstEpisodes.every((e) => e.device.deviceId === 'dev_human'), JSON.stringify(report.worstEpisodes.map((e) => e.device.deviceId)));
  assert.ok(report.hotspots.every((h) => h.skips <= 2));
  const md = await (await get(worker, env, '/agent.md?window=7d')).text();
  assert.match(md, /Automated runs left out:\*\* 2 ops \(13 skips\)/);
  const all = await (await get(worker, env, '/agent.json?window=7d&includeAuto=1')).json();
  assert.equal(all.kpis.totalEpisodes, 3);
  assert.deepEqual(all.automated, { excluded: false });
});

test('agents\' report: what a driver ran is counted in the pass that counts the sessions: the same answers, no scan of its own', async () => {
  const { worker, env, DB } = setup();
  await ingest(worker, env, ep({ deviceId: 'dev_p1', sessionId: 'p1', skips: 2 }));
  await ingest(worker, env, ep({ deviceId: 'dev_p2', sessionId: 'p2', skips: 1 }));
  await ingest(worker, env, ep({ deviceId: 'dev_p2', sessionId: 'p2', skips: 0, ts: NOW - 50_000 }));
  await ingest(worker, env, ep({ deviceId: 'dev_b1', sessionId: 'b1', skips: 5, tx: { v: 1, auto: true } }));
  await ingest(worker, env, ep({ deviceId: 'dev_b2', sessionId: 'b2', skips: 4 }), { ua: 'Mozilla/5.0 (X11; Linux x86_64) HeadlessChrome/131.0.0.0 Safari/537.36' });
  const filters = parseQueryFilters(new URLSearchParams('window=7d'), { now: NOW, defaultWindow: '7d' });
  const direct = await countAutomatedEpisodes(DB, filters);
  assert.deepEqual(direct, { episodes: 2, skips: 9 });
  const summary = await querySummaryFromDb(DB, withoutAutomated(filters), {
    includeSessions: false, includeTimeline: false, includeAvailableBuilds: false, automatedFrom: filters,
  });
  assert.deepEqual(summary.automated, direct, 'the folded count is the count');
  assert.equal(summary.kpis.activeSessions, 2, 'people\'s sessions only');
  assert.equal(summary.kpis.totalEpisodes, 3);
  const plain = await querySummaryFromDb(DB, withoutAutomated(filters), { includeSessions: false, includeTimeline: false, includeAvailableBuilds: false });
  assert.equal(plain.kpis.activeSessions, 2);
  assert.equal(plain.automated, undefined, 'asked for only by the report');

  // through the report: as many statements with the driven runs left out as with them in, and never the old count
  // (a first report warms the isolate: its first read of the places of addresses and of the shared hour of reads)
  await (await get(worker, env, '/agent.json?window=7d&top=3')).json();
  const statements = async (q) => {
    const before = DB.stats.reads;
    DB.stats.bySql.clear();
    const body = await (await get(worker, env, q)).json();
    return { body, n: DB.stats.reads - before, keys: [...DB.stats.bySql.keys()] };
  };
  const left = await statements('/agent.json?window=7d');
  const all = await statements('/agent.json?window=7d&includeAuto=1');
  assert.deepEqual(left.body.automated, { excluded: true, episodes: 2, skips: 9 });
  assert.equal(left.n, all.n, `${left.n} statements with the driven runs left out, ${all.n} with them`);
  assert.ok(!left.keys.some((k) => k.startsWith('SELECT COUNT(*) AS cnt, COALESCE(SUM(COALESCE(skips')), left.keys.join(' | '));
});

test('agents\' report, During use: a driven run is counted once, under automated, is never near a hand and renews none; the report\'s During use is that of the store without its driven runs', async () => {
  // Upstream's During use (ba9a8d1) and the audit's driven runs met in one sessions pass at the merge of Sun 13 Dec
  // 2026 (sql-queries.js, is_auto). A driver's drag is a hand act by upstream's rule, so the pass must take it out
  // before the minute after a hand is counted, not after.
  const HEADLESS = 'Mozilla/5.0 (X11; Linux x86_64) HeadlessChrome/131.0.0.0 Safari/537.36';
  const people = [
    ep({ deviceId: 'dev_use1', sessionId: 'u1', ts: NOW - 300_000, actions: ['drag'], skips: 2, frames: 100 }),
    ep({ deviceId: 'dev_use1', sessionId: 'u1', ts: NOW - 270_000, actions: ['ambient'], skips: 1, frames: 100 }),
    // 20 s after a driver's drag in the same device, app and session: after a hand, but not a person's
    ep({ deviceId: 'dev_use2', sessionId: 'u2', ts: NOW - 180_000, actions: ['ambient'], skips: 3, frames: 100 }),
  ];
  const driven = [
    [ep({ deviceId: 'dev_use2', sessionId: 'u2', ts: NOW - 200_000, actions: ['drag'], skips: 5, frames: 100, tx: { v: 1, auto: true } }), {}],
    [ep({ deviceId: 'dev_bot3', sessionId: 'b3', ts: NOW - 150_000, actions: ['drag'], skips: 4, frames: 100 }), { ua: HEADLESS }],
    // 40 s after a person's drag in the same device, app and session: near his hand, but not his run
    [ep({ deviceId: 'dev_use1', sessionId: 'u1', ts: NOW - 260_000, actions: ['ambient'], skips: 7, frames: 100, tx: { v: 1, auto: true } }), {}],
  ];
  const withBots = setup();
  const peopleOnly = setup();
  for (const p of people) {
    assert.equal((await ingest(withBots.worker, withBots.env, p)).status, 200);
    assert.equal((await ingest(peopleOnly.worker, peopleOnly.env, p)).status, 200);
  }
  for (const [d, opts] of driven) assert.equal((await ingest(withBots.worker, withBots.env, d, opts)).status, 200);

  const report = await (await get(withBots.worker, withBots.env, '/agent.json?window=7d')).json();
  assert.deepEqual(report.automated, { excluded: true, episodes: 3, skips: 16 }, 'each driven run once');
  assert.equal(report.kpis.totalEpisodes, 3, 'people only');
  assert.equal(report.kpis.activeSessions, 2);
  const theirs = (await (await get(peopleOnly.worker, peopleOnly.env, '/api/summary?window=7d')).json()).kpis.interaction;
  assert.equal(theirs.episodes, 2, 'the drag and the minute after it; not the episode after the driver\'s drag');
  assert.equal(theirs.skips, 3);
  assert.deepEqual(report.kpis.interaction, theirs, 'the report\'s During use is the store\'s without its driven runs');
  assert.match(await (await get(withBots.worker, withBots.env, '/agent.md?window=7d')).text(), /During use.+ 3 skips \/ 200 frames/);
  // the dashboard keeps the driven runs in its totals (they are flagged `auto` in its lists)
  const dash = await (await get(withBots.worker, withBots.env, '/api/summary?window=7d')).json();
  assert.equal(dash.kpis.totalEpisodes, 6);
  assert.equal(dash.kpis.totalSkips, 22);
});

test('his address (E): an unlisted device where one of his listed ids posted in the last 30 minutes is told sample 1; elsewhere, or later, it is a stranger; it gains nothing enforced', async () => {
  let t = NOW;
  const sqlite = openCollectorDb();
  const DB = createD1Adapter(sqlite, { sizeBytes: 6.2e9 }); // others are sampled 1 in 10
  const env = { DB };
  const a = createWorkerHandler({ now: () => t });
  const HOME = '203.0.113.50';
  const AWAY = '198.51.100.51';
  const post = (worker, deviceId, ip, tag) => ingest(worker, env, ep({ deviceId, sessionId: `${tag}${t}`, ts: t - 1000 }), { ip });
  const sampleOf = async (worker, deviceId, ip, tag) => (await post(worker, deviceId, ip, tag)).headers.get('x-telemetry-sample');

  assert.equal(await sampleOf(a, HIS, HOME, 'h'), '1');
  assert.equal(await sampleOf(a, 'dev_his_space', HOME, 's'), '1', 'his Spacesheep id at his address');
  assert.equal(await sampleOf(a, 'dev_his_space', AWAY, 'w'), '0.1', 'the same id elsewhere');
  // an isolate that never saw his post reads the address's row by its primary key: one read an address, kept a minute
  const b = createWorkerHandler({ now: () => t });
  DB.stats.bySql.clear();
  assert.equal(await sampleOf(b, 'dev_his_space', HOME, 'b'), '1');
  assert.equal(await sampleOf(b, 'dev_his_space2', HOME, 'b2'), '1');
  assert.equal(await sampleOf(b, 'dev_stranger9', AWAY, 'b3'), '0.1');
  assert.equal(await sampleOf(b, 'dev_stranger10', AWAY, 'b4'), '0.1');
  assert.equal(ownerAddressReads(DB), 2, 'one read for his address, one for the other, for the four');
  assert.ok(sqlite.prepare("SELECT cache_key, body FROM cache_snapshots WHERE cache_key LIKE 'guard:owner-addr:%'").all()
    .every((r) => /^guard:owner-addr:[0-9a-f]{32}$/.test(r.cache_key) && !r.cache_key.includes(HOME)), 'the row names a hash of the address, not the address');
  // 31 minutes on, the address is his no more (in either isolate)
  t += 31 * 60_000;
  assert.equal(await sampleOf(a, 'dev_his_space', HOME, 'late'), '0.1');
  assert.equal(await sampleOf(b, 'dev_his_space', HOME, 'lateb'), '0.1');

  // A stranger who names his id from X makes X his for the sample, and for nothing enforced: a stranger's burst of 40,
  // a stranger's wait, and a 429 five times over, which none of his ids is ever told.
  const X = '198.51.100.52';
  assert.equal((await post(a, HIS, X, 'named')).status, 200);
  const burst = [];
  for (let i = 0; i < 101; i++) {
    const res = await post(a, 'dev_at_x', X, `x${i}-`);
    burst.push({ status: res.status, sample: res.headers.get('x-telemetry-sample'), retry: Number(res.headers.get('retry-after') || 0) });
  }
  assert.ok(burst.slice(0, 40).every((r) => r.status === 200 && r.sample === '1'), JSON.stringify(burst.slice(0, 40).find((r) => r.sample !== '1')));
  assert.equal(burst[40].status, 202, 'a stranger\'s burst of 40, not his 200');
  assert.ok(burst[40].retry >= 60, `a stranger's wait (${burst[40].retry} s), not his 30`);
  assert.equal(burst[100].status, 429);
});

// His listed device posts from his address in its isolate; his unlisted device (a Spacesheep space's new id) posts from
// the same address in another isolate, 100 unattended episodes in 20 minutes (busy), while the listed one posts every
// five minutes. `before` and `afterEach` are what a stranger does to his id meanwhile, in an isolate of its own.
async function hisUnlistedDevice({ before = null, afterEach = null } = {}) {
  const clock = { t: NOW };
  const sqlite = openCollectorDb();
  const DB = createD1Adapter(sqlite, { sizeBytes: 6.2e9 }); // others are told 1 in 10
  const env = { DB };
  const isolate = () => createWorkerHandler({ now: () => clock.t });
  const iso = { attacker: isolate(), home: isolate(), other: isolate() };
  const post = (worker, deviceId, ip, over = {}) => ingest(worker, env, ep({ deviceId, sessionId: `s${clock.t}`, ts: clock.t - 500, ...over }), { ip });
  const ctx = { post, iso, clock, sqlite, DB };
  if (before) await before(ctx);
  const idle = { v: 1, sinceInputMs: 900_000, sinceActivityMs: 1_000, visible: true };
  const samples = new Set();
  let kept = 0;
  let thinned = 0;
  for (let i = 0; i < 100; i++) {
    clock.t += 12_000;
    if (i % 25 === 0) {
      assert.equal((await post(iso.home, HIS, '203.0.113.50')).status, 200);
      if (afterEach) await afterEach(ctx);
    }
    const res = await post(iso.other, 'dev_his_space', '203.0.113.50', { tx: idle });
    samples.add(res.headers.get('x-telemetry-sample'));
    const body = await res.json();
    kept += body.inserted || 0;
    thinned += body.thinned || 0;
  }
  const stranger = (await post(iso.other, 'dev_stranger_z', '198.51.100.53')).headers.get('x-telemetry-sample');
  return { ...ctx, samples: [...samples], kept, thinned, stranger };
}

test('his address (E) is kept by the address on the collector\'s clock: a ts centuries ahead under his id, posts under it from elsewhere after each of his, leave his unlisted device his in every isolate', async () => {
  const X = '198.51.100.52';
  const control = await hisUnlistedDevice();
  assert.deepEqual(control.samples, ['1']);
  assert.deepEqual([control.kept, control.thinned], [100, 0], 'his: never thinned');
  assert.equal(control.stranger, '0.1', 'a stranger elsewhere, in the same isolate, is sampled');

  // One post under his id with a ts centuries ahead, before his: round 3's review left his id's address switched off
  // for good this way (told 0.1, 153 of 264 thinned an hour). The ts is cut to five minutes ahead, and E never reads it.
  const future = await hisUnlistedDevice({ before: async ({ post, iso }) => assert.equal((await post(iso.attacker, HIS, X, { ts: 9_999_999_999_999 })).status, 200) });
  assert.deepEqual(future.samples, ['1']);
  assert.deepEqual([future.kept, future.thinned], [100, 0]);
  const top = future.sqlite.prepare('SELECT MAX(ts - received_at) AS ahead FROM episodes').get().ahead;
  assert.ok(top <= 5 * 60_000, `no episode stands more than five minutes ahead of its receipt (${top} ms)`);
  assert.ok(future.sqlite.prepare('SELECT last_seen FROM devices WHERE device_id = ?').get(HIS).last_seen <= future.clock.t + 5 * 60_000);

  // A post under his id from elsewhere after each of his moves devices.last_ip, which E no longer reads.
  const after = await hisUnlistedDevice({ afterEach: async ({ post, iso, clock }) => { clock.t += 1000; assert.equal((await post(iso.attacker, HIS, X)).status, 200); } });
  assert.equal(after.sqlite.prepare('SELECT last_ip FROM devices WHERE device_id = ?').get(HIS).last_ip, X, 'the stranger moved last_ip');
  assert.deepEqual(after.samples, ['1']);
  assert.deepEqual([after.kept, after.thinned], [100, 0]);
  assert.equal(after.stranger, '0.1');
});

test('his address (E): posts naming his ids from a thousand other addresses push his out of the isolate\'s map, and its row in D1 brings it back', async () => {
  const sqlite = openCollectorDb();
  const DB = createD1Adapter(sqlite, { sizeBytes: 6.2e9 });
  const env = { DB };
  let t = NOW;
  const worker = createWorkerHandler({ now: () => t });
  const HOME = '203.0.113.50';
  assert.equal((await ingest(worker, env, ep({ deviceId: HIS, sessionId: 'h', ts: t - 500 }), { ip: HOME })).status, 200);
  // (an IPv6 /64 is one address: a thousand of them are one /48's)
  for (let i = 0; i < 1100; i++) {
    t += 50;
    const ip = `2001:db8:${(i >> 8).toString(16)}:${(i & 255).toString(16)}::7`;
    assert.equal((await ingest(worker, env, ep({ deviceId: OWNER_DEVICE_IDS[i % OWNER_DEVICE_IDS.length], sessionId: `f${i}`, ts: t - 500 }), { ip })).status, 200);
  }
  DB.stats.bySql.clear();
  const res = await ingest(worker, env, ep({ deviceId: 'dev_his_space', sessionId: 'sp', ts: t - 500 }), { ip: HOME });
  assert.equal(res.headers.get('x-telemetry-sample'), '1', 'his address, read back from D1');
  assert.equal(ownerAddressReads(DB), 1, 'out of the map: one read of its row');
  assert.ok(count(sqlite, "SELECT COUNT(*) AS n FROM cache_snapshots WHERE cache_key LIKE 'guard:owner-addr:%'") >= 1101, 'one row an address');
});

test('his address (E): the requests that wait on an address\'s row share one read of it', async () => {
  const sqlite = openCollectorDb();
  const DB = createD1Adapter(sqlite, { sizeBytes: 6.2e9, delayReadMs: (sql) => (sql.startsWith('SELECT body AS seen') ? 25 : 0) });
  const env = { DB };
  const HOME = '203.0.113.50';
  const a = createWorkerHandler({ now: () => NOW });
  const b = createWorkerHandler({ now: () => NOW });
  assert.equal((await ingest(a, env, ep({ deviceId: HIS, sessionId: 'h', ts: NOW - 500 }), { ip: HOME })).status, 200);
  DB.stats.bySql.clear();
  const answers = await Promise.all(Array.from({ length: 8 }, (_, i) => ingest(b, env, ep({ deviceId: `dev_sp${i}`, sessionId: `sp${i}`, ts: NOW - 500 }), { ip: HOME })));
  assert.deepEqual(answers.map((r) => r.headers.get('x-telemetry-sample')), Array(8).fill('1'));
  assert.equal(ownerAddressReads(DB), 1, 'eight requests, one read');
});

const ownerEpochReads = (DB) => [...DB.stats.bySql.entries()]
  .filter(([k]) => k.startsWith('SELECT body AS epoch FROM cache_snapshots')).reduce((n, [, v]) => n + v, 0);

test('his address (E): an address found not his is read again only once an address has become his somewhere (the epoch), so strangers past 60 % cost no read a request', async () => {
  let t = NOW;
  const sqlite = openCollectorDb();
  const DB = createD1Adapter(sqlite, { sizeBytes: 6.2e9 }); // others are told 1 in 10: the sample is asked for each
  const env = { DB };
  const a = createWorkerHandler({ now: () => t });
  const b = createWorkerHandler({ now: () => t });
  const strangers = Array.from({ length: 20 }, (_, i) => `198.51.100.${180 + i}`);
  const round = async () => {
    const told = [];
    for (const [i, ip] of strangers.entries()) {
      t += 6_000; // (each address every two minutes)
      told.push((await ingest(b, env, ep({ deviceId: `dev_s${i}`, sessionId: `s${i}-${t}`, ts: t - 500 }), { ip })).headers.get('x-telemetry-sample'));
    }
    return told;
  };
  // (a fresh isolate learns the store's size from its first write)
  await ingest(b, env, ep({ deviceId: 'dev_warm', sessionId: 'warm', ts: t - 500 }), { ip: '198.51.100.250' });
  DB.stats.bySql.clear();
  for (let k = 0; k < 5; k++) assert.deepEqual(await round(), Array(20).fill('0.1'));
  assert.equal(ownerAddressReads(DB), 20, 'one read an address in ten minutes, 100 requests');
  assert.ok(ownerEpochReads(DB) <= 11, `the epoch, once a minute at most (${ownerEpochReads(DB)})`);

  // his listed device posts from the eighth address, in the other isolate: the epoch moves, and within a minute the
  // isolate that found the address not his reads it again and finds it his; the others are read once more each
  DB.stats.bySql.clear();
  t += 1_000;
  assert.equal((await ingest(a, env, ep({ deviceId: HIS, sessionId: 'his', ts: t - 500 }), { ip: strangers[7] })).status, 200);
  const epochRow = () => Number(sqlite.prepare("SELECT body FROM cache_snapshots WHERE cache_key = 'guard:owner-addr-epoch'").get().body);
  assert.equal(epochRow(), t);
  t += 61_000;
  const after = await round();
  assert.equal(after[7], '1', 'his address now, in the isolate that had found it not his');
  assert.deepEqual(after.filter((s, i) => i !== 7), Array(19).fill('0.1'));
  assert.equal(ownerAddressReads(DB), 20);
  DB.stats.bySql.clear();
  for (let k = 0; k < 3; k++) await round();
  assert.equal(ownerAddressReads(DB), 0, 'and none while the epoch stays');
  // his next posts from the same address keep its row recent and leave the epoch where it was
  const moved = epochRow();
  for (let k = 0; k < 3; k++) {
    t += 5 * 60_000;
    await ingest(a, env, ep({ deviceId: HIS, sessionId: `his${k}`, ts: t - 500 }), { ip: strangers[7] });
  }
  assert.equal(epochRow(), moved);
});

test('his address (E): his posts in one isolate keep the address his in another past the 30 minutes, with no new epoch', async () => {
  let t = NOW;
  const sqlite = openCollectorDb();
  const DB = createD1Adapter(sqlite, { sizeBytes: 6.2e9 });
  const env = { DB };
  const a = createWorkerHandler({ now: () => t });
  const b = createWorkerHandler({ now: () => t });
  const HOME = '203.0.113.50';
  const told = new Set();
  for (let minute = 0; minute < 70; minute++) {
    t = NOW + minute * 60_000;
    if (minute % 5 === 0) assert.equal((await ingest(a, env, ep({ deviceId: HIS, sessionId: `h${minute}`, ts: t - 500 }), { ip: HOME })).status, 200);
    t += 20_000;
    // (from minute 4, so the first read finds a row four minutes old: what it knows ages before a minute's recheck of
    //  that read would, and only a new read sees the rows his later posts wrote)
    if (minute >= 4) told.add((await ingest(b, env, ep({ deviceId: 'dev_his_space', sessionId: `sp${minute}`, ts: t - 500 }), { ip: HOME })).headers.get('x-telemetry-sample'));
  }
  assert.deepEqual([...told], ['1'], 'his for 70 minutes, in the isolate that never saw his post');
  assert.ok(ownerAddressReads(DB) <= 4, `its row read as what was known of it aged (${ownerAddressReads(DB)} reads)`);
  assert.equal(Number(sqlite.prepare("SELECT body FROM cache_snapshots WHERE cache_key = 'guard:owner-addr-epoch'").get().body), NOW, 'one epoch: the first post');
});

test('a keyed rename or deletion empties the kept answers and counts, and keeps the guard\'s rows: his address stays his in another isolate', async () => {
  // The integration review (Sat 12 Dec 2026, finding 6): `DELETE FROM cache_snapshots` with no WHERE also took his
  // addresses' rows, the epoch, his pass through a pause and every isolate's hour of reads.
  const t = NOW;
  const sqlite = openCollectorDb();
  const DB = createD1Adapter(sqlite, { sizeBytes: 6.2e9 }); // others are told 1 in 10
  const env = { DB, WRITE_KEY_SHA256 };
  const HOME = '203.0.113.50';
  const post = (worker, deviceId, ip, tag) => ingest(worker, env, ep({ deviceId, sessionId: `${tag}${t}`, ts: t - 1000 }), { ip });
  const a = createWorkerHandler({ now: () => t });
  assert.equal((await post(a, HIS, HOME, 'h')).status, 200);
  const hour = Math.floor(t / 3600_000);
  const put = sqlite.prepare("INSERT OR REPLACE INTO cache_snapshots (cache_key, body, content_type, created_at, expires_at, data_version) VALUES (?, ?, 'text/plain', ?, ?, '')");
  put.run(`guard:owner-pass:${hour}`, '17', t, (hour + 1) * 3600_000);
  put.run(`guard:read-rows:${hour}`, '123456', t, (hour + 1) * 3600_000);
  const keepers = () => sqlite.prepare("SELECT cache_key AS k FROM cache_snapshots WHERE cache_key LIKE 'guard:%' ORDER BY k").all().map((r) => r.k);
  const guardRows = keepers();
  assert.equal(guardRows.filter((k) => /^guard:owner-addr:[0-9a-f]{32}$/.test(k)).length, 1, 'his address has its row');
  assert.ok(guardRows.includes('guard:owner-addr-epoch') && guardRows.length === 4, guardRows.join(' '));
  const stale = () => {
    put.run('v6:summary:?window=7d', '{"kpis":{}}', t, t + 60_000);
    put.run('count:episodes:7d||[]', '{"n":1,"top":1,"from":0,"countedAt":0}', t, t + 86_400_000);
  };
  const others = () => sqlite.prepare("SELECT COUNT(*) AS n FROM cache_snapshots WHERE cache_key NOT LIKE 'guard:%'").get().n;

  stale();
  const rename = await a.fetch(new Request(`https://fn-telemetry.test/api/devices/${HIS}`, {
    method: 'PATCH', headers: { 'Content-Type': 'application/json', 'X-Telemetry-Key': WRITE_KEY }, body: JSON.stringify({ alias: 'his phone' }),
  }), env);
  assert.equal(rename.status, 200);
  assert.equal(others(), 0, 'the kept answer and the kept count are gone');
  assert.deepEqual(keepers(), guardRows, 'the guard\'s rows are kept');
  assert.equal(sqlite.prepare('SELECT body FROM cache_snapshots WHERE cache_key = ?').get(`guard:owner-pass:${hour}`).body, '17');
  // an isolate that never saw his post still finds the address his, from its row
  assert.equal((await post(createWorkerHandler({ now: () => t }), 'dev_his_space', HOME, 's')).headers.get('x-telemetry-sample'), '1');

  stale();
  const del = await a.fetch(new Request('https://fn-telemetry.test/api/episodes?confirm=1&id=999999', {
    method: 'DELETE', headers: { 'X-Telemetry-Key': WRITE_KEY },
  }), env);
  assert.equal(del.status, 200);
  assert.equal(others(), 0);
  assert.deepEqual(keepers(), guardRows);
  assert.equal((await post(createWorkerHandler({ now: () => t }), 'dev_his_space2', HOME, 's2')).headers.get('x-telemetry-sample'), '1');
});

test('an episode\'s ts is cut to five minutes past the collector\'s clock; a device row set further ahead is set right by its next post', async () => {
  const { worker, env, sqlite } = setup();
  const lastSeen = (id) => sqlite.prepare('SELECT last_seen FROM devices WHERE device_id = ?').get(id).last_seen;
  const { ids } = await (await ingest(worker, env, ep({ deviceId: 'dev_future', sessionId: 'f1', ts: 9_999_999_999_999, episodeStartTs: 9_999_999_000_000, durationMs: 4000 }))).json();
  const row = sqlite.prepare('SELECT ts, episode_start_ts, received_at FROM episodes WHERE id = ?').get(ids[0]);
  assert.deepEqual([row.received_at, row.ts], [NOW, NOW + 5 * 60_000]);
  assert.ok(row.episode_start_ts <= row.ts, 'it starts before it ends');
  assert.equal(lastSeen('dev_future'), NOW + 5 * 60_000);
  // a clock a minute and a half fast is a clock, kept as it is
  await ingest(worker, env, ep({ deviceId: 'dev_fast', sessionId: 'f3', ts: NOW + 90_000 }));
  assert.equal(sqlite.prepare("SELECT ts FROM episodes WHERE device_id = 'dev_fast'").get().ts, NOW + 90_000);
  // a row set centuries ahead before the cap (the live store may hold one) is replaced by the next post, not kept by MAX
  sqlite.prepare('UPDATE devices SET last_seen = 9999999999999 WHERE device_id = ?').run('dev_future');
  await ingest(worker, env, ep({ deviceId: 'dev_future', sessionId: 'f2', ts: NOW - 1000 }));
  assert.equal(lastSeen('dev_future'), NOW - 1000);
  // inside the cap, MAX as before
  await ingest(worker, env, ep({ deviceId: 'dev_future', sessionId: 'f4', ts: NOW - 5000 }));
  assert.equal(lastSeen('dev_future'), NOW - 1000);
});

test('thinning (F): past 60 an hour a busy stranger keeps one in four of its unattended episodes; attended ones all, Play and the hide flush among them; an old page\'s ambient episode is unattended; his devices keep all; a kept episode says how many were thinned before it', async () => {
  let t = NOW;
  const { worker, env, sqlite } = setup({ clock: () => t });
  const idle = { v: 1, sinceInputMs: 600_000, sinceActivityMs: 2_000, visible: true };
  const hand = { v: 1, sinceInputMs: 1_500, sinceActivityMs: 200, visible: true };
  const tabs = [
    { id: 'dev_idle_tab', ip: '198.51.100.61', make: (i) => ep({ deviceId: 'dev_idle_tab', sessionId: `it${i}`, tx: idle, ts: t - 1000 }) },
    { id: 'dev_busy_hand', ip: '198.51.100.62', make: (i) => ep({ deviceId: 'dev_busy_hand', sessionId: `bh${i}`, tx: hand, ts: t - 1000 }) },
    // the episode a switch to another tab or app hands over (reason hidden), 2 s after a stroke: stamped hidden
    { id: 'dev_hide_flush', ip: '198.51.100.63', make: (i) => ep({ deviceId: 'dev_hide_flush', sessionId: `hd${i}`, primaryAction: 'drag', reason: 'hidden', tx: { ...hand, sinceInputMs: 2_000, visible: false }, ts: t - 1000 }) },
    { id: 'dev_hidden_idle', ip: '198.51.100.65', make: (i) => ep({ deviceId: 'dev_hidden_idle', sessionId: `hi${i}`, tx: { ...idle, visible: false }, ts: t - 1000 }) },
    // Play watched, no hand on the page for ten minutes (his note of Fri 11 Dec, 16:12: Play at x4, watched for jerk)
    { id: 'dev_play_tab', ip: '198.51.100.66', make: (i) => ep({ deviceId: 'dev_play_tab', sessionId: `pl${i}`, primaryAction: 'play', tx: idle, ts: t - 1000 }) },
    { id: 'dev_old_page', ip: '198.51.100.64', make: (i) => ep({ deviceId: 'dev_old_page', sessionId: `op${i}`, primaryAction: 'ambient', print: 'fluid', ts: t - 1000 }) },
    { id: HIS, ip: '203.0.113.70', make: (i) => ep({ deviceId: HIS, sessionId: `hs${i}`, tx: idle, ts: t - 1000 }) },
    { id: 'dev_his_space', ip: '203.0.113.70', make: (i) => ep({ deviceId: 'dev_his_space', sessionId: `sp${i}`, tx: idle, ts: t - 1000 }) },
  ];
  const kept = Object.fromEntries(tabs.map((tab) => [tab.id, 0]));
  const thinnedSaid = Object.fromEntries(tabs.map((tab) => [tab.id, 0]));
  const N = 264;
  for (let i = 0; i < N; i++) {
    for (const tab of tabs) {
      const res = await ingest(worker, env, tab.make(i), { ip: tab.ip });
      assert.equal(res.status, 200, `${tab.id} ${i}`);
      assert.equal(res.headers.get('x-telemetry-sample'), '1');
      const body = await res.json();
      kept[tab.id] += body.inserted;
      thinnedSaid[tab.id] += body.thinned || 0;
    }
    t += Math.floor(3600_000 / N);
  }
  const quarter = 61 + Math.ceil((N - 61) / 4); // the first 61, then one in four: 112
  assert.equal(kept.dev_idle_tab, quarter, 'an idle tab: about a quarter after the first 60');
  assert.equal(kept.dev_hidden_idle, quarter, 'a hidden tab nobody touched for ten minutes: the same');
  assert.equal(kept.dev_old_page, quarter, 'an old page\'s ambient episodes: the same');
  assert.equal(kept.dev_busy_hand, N, 'a hand on it: all');
  assert.equal(kept.dev_hide_flush, N, 'the hide flush after a stroke: all (hidden says only when it was sent)');
  assert.equal(kept.dev_play_tab, N, 'Play watched: all');
  assert.equal(kept[HIS], N, 'his id: all');
  assert.equal(kept.dev_his_space, N, 'his unlisted device at his address: all');
  for (const tab of tabs) assert.equal(kept[tab.id] + thinnedSaid[tab.id], N, `${tab.id}: inserted and thinned add up`);
  assert.equal(count(sqlite, "SELECT COUNT(*) AS n FROM episodes WHERE device_id = 'dev_idle_tab'"), quarter);
  const usage = await (await get(worker, env, '/api/usage')).json();
  assert.equal(usage.shedding.counters.thinned, 3 * (N - quarter));
  assert.deepEqual(usage.shedding.rules.thinRules, { busyDeviceEpisodesPerHour: 60, keepOneIn: 4, idleInputMs: 300_000, watched: ['play'] });

  // What was thinned is on the record of the device: the first 61 and the first kept while busy carry nothing, and
  // every kept episode after them says three went before it (the last few thinned wait for the next kept one), in the
  // stored row, the compact list and the full record.
  for (const id of ['dev_idle_tab', 'dev_old_page']) {
    const stored = sqlite.prepare('SELECT id, diagnostics_json FROM episodes WHERE device_id = ? ORDER BY ts').all(id);
    const carried = stored.map((r) => JSON.parse(r.diagnostics_json).thinnedBefore || 0);
    const said = carried.reduce((a, b) => a + b, 0);
    assert.ok(thinnedSaid[id] - said >= 0 && thinnedSaid[id] - said < 4, `${id}: ${said} carried of ${thinnedSaid[id]} thinned`);
    assert.equal(carried.findIndex((n) => n > 0), 62, id);
    assert.ok(carried.slice(62).every((n) => n === 3), id);
    const list = await (await get(worker, env, `/api/episodes?compact=1&window=7d&device=${id}&limit=12`)).json();
    assert.ok(list.episodes.length > 0 && list.episodes.every((e) => e.thinnedBefore === 3), JSON.stringify(list.episodes.map((e) => e.thinnedBefore)));
    const full = await (await get(worker, env, `/api/episodes/${stored[stored.length - 1].id}`)).json();
    assert.equal(full.thinnedBefore, 3);
  }
  assert.equal(count(sqlite, "SELECT COUNT(*) AS n FROM episodes WHERE diagnostics_json LIKE '%thinnedBefore%' AND device_id NOT IN ('dev_idle_tab', 'dev_hidden_idle', 'dev_old_page')"), 0,
    'none on a device that was not thinned');
});

test('thinning (F): when the write that carried a thinned count fails, the count waits for the device\'s next stored episode', async () => {
  let t = NOW;
  let failing = false;
  const { worker, env, sqlite } = setup({ clock: () => t, adapter: { failWrite: (sql) => (failing && /INSERT INTO episodes/.test(sql) ? new Error('D1_ERROR: D1 DB is overloaded. Too many requests queued.') : null) } });
  const idle = { v: 1, sinceInputMs: 600_000, sinceActivityMs: 2_000, visible: true };
  const post = (i, tx = idle) => ingest(worker, env, ep({ deviceId: 'dev_idle_fail', sessionId: `f${i}`, tx, ts: t - 1000 }), { ip: '198.51.100.67' });
  for (let i = 0; i < 64; i++) { t += 13_000; await post(i); } // 61 kept, then kept, thinned, thinned: two waiting
  failing = true;
  t += 13_000;
  assert.equal((await post(64, { ...idle, sinceInputMs: 1_000 })).status, 202, 'an attended one, carrying the two, refused');
  failing = false;
  t += 13_000;
  const ok = await (await post(65, { ...idle, sinceInputMs: 1_000 })).json();
  assert.equal(ok.inserted, 1);
  assert.equal(JSON.parse(sqlite.prepare('SELECT diagnostics_json FROM episodes WHERE id = ?').get(ok.ids[0]).diagnostics_json).thinnedBefore, 2);
});

// The readers (tools/lib/notes-telemetry.mjs, presence) and the thinning (ingest-guard.js, isUnattendedEpisode) read
// attendance from the same stamp, in two places: whatever a reader calls attended, from the compact list or the full
// record, the collector must have kept whole. The review of Sat 12 Dec 2026 found three kinds it thinned that the
// readers keep (the hide flush, Play watched without a hand, Play with no input this session).
test('thinning (F) never drops what the readers call attended: every action with every stamp, read back in the compact list and the full record', async (t) => {
  let presence;
  try {
    ({ presence } = await import('../../tools/lib/notes-telemetry.mjs'));
  } catch {
    t.skip('the readers\' rule (tools/lib/notes-telemetry.mjs) is not beside the collector');
    return;
  }
  let clock = NOW;
  const { worker, env } = setup({ clock: () => clock, env: { WRITE_KEY_SHA256 } });
  const keyed = { 'X-Telemetry-Key': WRITE_KEY };
  const actions = ['drag', 'play', 'ambient', 'load', 'tab-return', 'tab-return-reload', 'idle-sleep', 'view', 'noop-click', ''];
  const stamps = [
    null,
    { v: 1, sent: 3, visible: true }, // a stamp that says nothing of input
    { v: 1, sinceInputMs: null, visible: true },
    { v: 1, sinceInputMs: null, visible: false },
    { v: 1, sinceInputMs: 1_500, visible: true },
    { v: 1, sinceInputMs: 1_500, visible: false },
    { v: 1, sinceInputMs: 299_999, visible: true },
    { v: 1, sinceInputMs: 300_000, visible: true },
    { v: 1, sinceInputMs: 600_000, visible: false },
    { v: 1, sinceInputMs: 600_000 },
    // (made by hand: little but the clock, which the compact list read as no stamp until Sun 13 Dec 2026)
    { sinceInputMs: null },
    { sinceInputMs: null, sent: 3 },
  ];
  const BUSY = 'dev_busy_x';
  const post = (deviceId, ip, over) => ingest(worker, env, ep({ deviceId, sessionId: `${deviceId}-${clock}`, ts: clock - 1000, ...over }), { ip });
  const busyPost = async (over) => {
    clock += 5_500; // (under a device's 120 episodes in ten minutes)
    const res = await post(BUSY, '198.51.100.140', over);
    assert.equal(res.status, 200);
    return (await res.json()).inserted;
  };
  for (let i = 0; i < 61; i++) await busyPost({ primaryAction: 'drag', tx: { v: 1, sinceInputMs: 1_000, visible: true } });
  let n = 0;
  const thinnedKinds = [];
  for (const action of actions) {
    for (const tx of stamps) {
      n += 1;
      const over = { primaryAction: action, ...(tx ? { tx } : {}) };
      const what = `${JSON.stringify(action)} with ${JSON.stringify(tx)}`;
      // as a reader reads it: from a quiet device, which is never thinned, in both forms
      const quiet = `dev_q${n}`;
      const { ids: [id] } = await (await post(quiet, `203.0.113.${n}`, over)).json();
      const full = await (await get(worker, env, `/api/episodes/${id}`, keyed)).json();
      const list = await (await get(worker, env, `/api/episodes?compact=1&window=7d&device=${quiet}`, keyed)).json();
      const compact = list.episodes.find((e) => Number(e.id) === Number(id));
      const attended = presence(full).attended;
      assert.equal(presence(compact).attended, attended, `the two forms say the same: ${what}`);
      // four of the kind from the busy device: the collector keeps all four unless it thins the kind
      let kept = 0;
      for (let k = 0; k < 4; k++) kept += await busyPost(over);
      if (kept < 4) thinnedKinds.push(what);
      if (attended) assert.equal(kept, 4, `the readers call it attended and the collector thinned it: ${what}`);
    }
  }
  // (and the check is not empty: the kinds nobody attended are thinned; the readers leave some of them out, never the reverse)
  assert.ok(thinnedKinds.length >= 30, `${thinnedKinds.length} kinds thinned`);
  assert.ok(thinnedKinds.every((k) => !k.startsWith('"play"')), 'Play never');
});

// The compact list reads the stamp from a few paths of the JSON text (stats-episodes.js COMPACT_EPISODE_SELECT), and
// says whether it has the clock of input from the stamp's own key beside them (`tx_says_input`, json_type at
// `$.tx.sinceInputMs`). A post made by hand can send the
// stamp with little but that clock: every path the list reads is then null. Until Sun 13 Dec 2026 the list took such a
// stamp for none, while the full record kept it and the thinning read it, so a reader judged the row by its action and
// the record by its clock (round 3's check, finding 2). The page's own stamp always has `v` and the counters.
test('a stamp of little but its clock: the compact list carries it as the full record does; the page\'s own stamp reads as before', async (t) => {
  const { worker, env } = setup({ env: { WRITE_KEY_SHA256 } });
  const keyed = { 'X-Telemetry-Key': WRITE_KEY };
  // (the stamp's keys the compact list carries, in its order; the rest are the full record's alone)
  const LISTED = ['sinceInputMs', 'sinceActivityMs', 'visible', 'dropped', 'failed', 'refused', 'shed', 'circuitOpenMs'];
  const page = { v: 1, sent: 4, refused: 0, failed: 0, dropped: 1, shed: 0, circuitOpenMs: 0, lastStatus: 200, sample: 1, sinceActivityMs: 1_500, visible: true, focused: true, online: true, auto: false };
  const cases = [
    // made by hand: the clock alone, beside a key the list does not read, beside every key the list does not read
    [{ sinceInputMs: null }, { sinceInputMs: null, sinceActivityMs: null }],
    [{ sinceInputMs: null, sent: 3 }, { sinceInputMs: null, sinceActivityMs: null }],
    [{ sinceInputMs: null, sent: 3, lastStatus: 200, sample: 1, focused: true, online: true, auto: false }, { sinceInputMs: null, sinceActivityMs: null }],
    [{ sinceInputMs: 9_000 }, { sinceInputMs: 9_000, sinceActivityMs: null }],
    // the page's own, no input this session and a hand two seconds before: as before the change
    [{ ...page, sinceInputMs: null }, { sinceInputMs: null, sinceActivityMs: 1_500, visible: true, dropped: 1, failed: 0, refused: 0, shed: 0, circuitOpenMs: 0 }],
    [{ ...page, sinceInputMs: 2_000, visible: false }, { sinceInputMs: 2_000, sinceActivityMs: 1_500, visible: false, dropped: 1, failed: 0, refused: 0, shed: 0, circuitOpenMs: 0 }],
    // a stamp without the clock says nothing of input on either side; no stamp is none on either side
    [{ v: 1, sent: 3 }, { sinceActivityMs: null }],
    [null, undefined],
  ];
  let presence = null;
  try { ({ presence } = await import('../../tools/lib/notes-telemetry.mjs')); } catch { t.diagnostic('the readers\' rule is not beside the collector: the stamps alone are compared'); }
  let n = 0;
  for (const [tx, listed] of cases) {
    n += 1;
    const what = JSON.stringify(tx);
    const deviceId = `dev_clock${n}`;
    const res = await ingest(worker, env, ep({ deviceId, sessionId: `clock${n}`, primaryAction: 'drag', actions: ['drag'], ...(tx ? { tx } : {}) }), { ip: `203.0.113.${150 + n}` });
    assert.equal(res.status, 200, what);
    const { ids: [id] } = await res.json();
    const full = await (await get(worker, env, `/api/episodes/${id}`, keyed)).json();
    const row = (await (await get(worker, env, `/api/episodes?compact=1&window=7d&device=${deviceId}`, keyed)).json()).episodes.find((e) => Number(e.id) === Number(id));
    assert.deepEqual(row.tx, listed, `the row's stamp: ${what}`);
    // every key of the stamp the list carries says on the row what it says in the record, the clock's absence too
    for (const k of LISTED) if (full.tx && Object.hasOwn(full.tx, k)) assert.deepEqual(row.tx[k], full.tx[k], `${what}: ${k}`);
    assert.equal(Object.hasOwn(row.tx || {}, 'sinceInputMs'), Object.hasOwn(full.tx || {}, 'sinceInputMs'), `${what}: the clock on both or neither`);
    if (presence) assert.deepEqual(presence(row), presence(full), `the readers read the two alike: ${what}`);
  }
});

// `tx_says_input` looks at the stamp's own key (json_type at `$.tx.sinceInputMs`). Until the review of round 4
// (finding 3) it was a LIKE over the whole JSON text, so a post with no stamp whose kept text named the key got on its
// row the clocks its full record lacked. A page's script error that names it is a sentence, the name in ' or in an
// escaped ", which even the LIKE kept in front does not match: each engine's words below leave the row and the record
// alike, with no stamp. The bare name as a string value, which only a post made by hand sends, passes the LIKE and is
// told apart by its place (the second test, with and without a stamp beside it).
async function keyNamedInError(n, jsErrorMsgs, tx = null) {
  const { worker, env } = setup({ env: { WRITE_KEY_SHA256 } });
  const keyed = { 'X-Telemetry-Key': WRITE_KEY };
  const deviceId = `dev_named${n}`;
  // (a build's time, as every page sends, so the row reads the stamp's paths: with none of their words it reads none)
  const res = await ingest(worker, env, ep({
    deviceId, sessionId: `named${n}`, primaryAction: 'drag', actions: ['drag'], buildTs: '2026-12-11T22:13:00.000Z',
    diagnostics: { jsErrors: jsErrorMsgs.length, jsErrorMsgs }, ...(tx ? { tx } : {}),
  }), { ip: `203.0.113.${170 + n}` });
  assert.equal(res.status, 200);
  const { ids: [id] } = await res.json();
  const full = await (await get(worker, env, `/api/episodes/${id}`, keyed)).json();
  const list = await (await get(worker, env, `/api/episodes?compact=1&window=7d&device=${deviceId}`, keyed)).json();
  assert.deepEqual(full.diagnostics.jsErrorMsgs, jsErrorMsgs, 'the collector kept the words');
  return { row: list.episodes.find((e) => Number(e.id) === Number(id)), full };
}

test('no stamp, but the key named in a kept script error: the compact row says no clock, as the full record does', async (t) => {
  let presence = null;
  try { ({ presence } = await import('../../tools/lib/notes-telemetry.mjs')); } catch { t.diagnostic('the readers\' rule is not beside the collector: the stamps alone are compared'); }
  // (Chrome's, Safari's and Firefox's words for a read of the key on nothing, and V8's for a name never defined, as
  //  the page keeps them: the message, and the file and line where the window's error event gives them)
  const engines = [
    "Uncaught TypeError: Cannot read properties of undefined (reading 'sinceInputMs') @index.html:1",
    "TypeError: undefined is not an object (evaluating 'tx.sinceInputMs')",
    'TypeError: can\'t access property "sinceInputMs", tx is undefined',
    'ReferenceError: sinceInputMs is not defined',
  ];
  for (const [i, words] of engines.entries()) {
    const { row, full } = await keyNamedInError(i + 1, [words]);
    assert.equal(row.tx, undefined, `the row: ${words}`);
    assert.equal(full.tx, undefined, `the record: ${words}`);
    if (presence) assert.deepEqual(presence(row), presence(full), `the readers read the two alike: ${words}`);
  }
});

test('the bare key as a string value, as only a post made by hand sends: the row reads the stamp\'s own key, as the record does', async (t) => {
  let presence = null;
  try { ({ presence } = await import('../../tools/lib/notes-telemetry.mjs')); } catch { t.diagnostic('the readers\' rule is not beside the collector: the stamps alone are compared'); }
  const cases = [
    // no stamp, and a stamp without the clock: the word in a kept error gives neither a clock
    [null, undefined],
    [{ v: 1, sent: 3 }, { sinceActivityMs: null }],
    // a stamp with its clock, null and not: kept as before
    [{ v: 1, sent: 3, sinceInputMs: null }, { sinceInputMs: null, sinceActivityMs: null }],
    [{ v: 1, sent: 3, sinceInputMs: 4_000 }, { sinceInputMs: 4_000, sinceActivityMs: null }],
  ];
  for (const [i, [tx, listed]] of cases.entries()) {
    const what = JSON.stringify(tx);
    const { row, full } = await keyNamedInError(9 + i, ['sinceInputMs'], tx);
    assert.deepEqual(row.tx, listed, `the row's stamp: ${what}`);
    assert.equal(Object.hasOwn(row.tx || {}, 'sinceInputMs'), Object.hasOwn(full.tx || {}, 'sinceInputMs'), `${what}: the clock on both or neither`);
    if (presence) assert.deepEqual(presence(row), presence(full), `the readers read the two alike: ${what}`);
  }
});

// Each json_extract and json_type of the compact list stands behind a json_valid (stats-episodes.js
// COMPACT_EPISODE_SELECT): in SQLite one row whose text is not JSON fails the whole statement ("malformed JSON"), and
// the list would answer 500 to every reader. The collector writes those columns only from JSON.stringify, so such a row
// comes only from a hand in the store, and until the review of the audit's fifth round (Sun 13 Dec 2026, finding C1) no
// test held the guards: taking out any one of the four on the kept diagnostics passed every test. The row put here by
// hand has, in its diagnostics and its device, a key that each LIKE in front of them looks for, in text that is not
// JSON; taking out any one of the six guards fails this test.
test('a row whose kept text is not JSON, though it names the keys the compact list looks for: the list still answers, with no stamp on that row', async () => {
  const { sqlite, worker, env } = setup({ env: { WRITE_KEY_SHA256 } });
  assert.equal((await ingest(worker, env, ep({ deviceId: 'dev_good', sessionId: 'good' }))).status, 200);
  sqlite.prepare("INSERT INTO episodes (ts, received_at, device_id, session_id, host, app, sig, print, frames, skips, diagnostics_json, device_json) VALUES (?, ?, 'dev_bad', 's', 'github-pages', 'orbiflow', '532', 'clocks', 100, 0, ?, ?)")
    .run(NOW - 4000, NOW - 4000, '{"tx":{"v":1,"sinceInputMs":12},"gpuMetrics":{"gpuMsP95":3},"ui":{"focused":tr', '{"ip":"203.0.113.9","loc":"Ber');
  const res = await get(worker, env, '/api/episodes?compact=1&window=7d', { 'X-Telemetry-Key': WRITE_KEY });
  const text = await res.text();
  assert.equal(res.status, 200, text);
  const { episodes } = JSON.parse(text);
  assert.deepEqual(episodes.map((e) => e.deviceId).sort(), ['dev_bad', 'dev_good']);
  const bad = episodes.find((e) => e.deviceId === 'dev_bad');
  assert.equal(bad.tx, undefined, 'no stamp read from text that is not JSON');
});

test('kept answers: one byte budget across all of them; the oldest go first', async () => {
  const run = async (memCacheLimits) => {
    const clock = { t: NOW };
    const s = setup({ clock: () => clock.t, handler: { cacheTtlMs: 600_000, ...(memCacheLimits ? { memCacheLimits } : {}) } });
    for (let i = 0; i < 3; i++) await ingest(s.worker, s.env, ep({ sessionId: `s${i}` }));
    const q = (i) => `/api/episodes?window=7d&fresh=${i}`;
    for (let i = 0; i < 12; i++) await readsOf(s.DB, () => get(s.worker, s.env, q(i)));
    return {
      first: (await readsOf(s.DB, () => get(s.worker, s.env, q(0)))).reads,
      last: (await readsOf(s.DB, () => get(s.worker, s.env, q(11)))).reads,
    };
  };
  const roomy = await run(null);
  assert.deepEqual(roomy, { first: 0, last: 0 }, 'twelve answers fit in 24 MB');
  const tight = await run({ maxEntries: 64, budgetBytes: 60_000, entryMaxChars: 2_000_000 });
  assert.ok(tight.first > 0, 'the oldest answer was let go for the budget');
  assert.equal(tight.last, 0, 'the newest is kept');
});

test('fields kept in the JSON text: build time, top-bar grade, ghost frames, the transport stamp, pop paths, no-op presses, swipe speeds', async () => {
  const { worker, env, sqlite } = setup();
  const columns = sqlite.prepare('PRAGMA table_info(episodes)').all().length;
  const tx = {
    v: 1, sent: 12, refused: 2, failed: 0, dropped: 1, shed: 0, circuitOpenMs: 0, lastStatus: 200, sample: 1,
    sinceInputMs: 850, sinceActivityMs: 120, visible: true, focused: true, online: true, auto: false,
  };
  const res = await ingest(worker, env, {
    tx,
    episodes: [ep({
      buildTs: '2026-12-12T18:40:00Z',
      ghostFrames: 7,
      diagnostics: { topbarGrade: 'soft', ui: { noopClicks: 3, sharpnessGrade: 'soft', multiscale: true } },
      popEvents: [{ tRelMs: 40, score: 0.4, direction: 'up', renderPathFrom: 'gl-native', renderPathTo: 'canvas2d', flicker: true }],
      anomalies: [{ tRelMs: 90, kind: 'noop-press', control: 'play' }],
      swipes: [{ op: 'drag', t: 100, dt: 120, x0: 0.2, y0: 0.3, x1: 0.7, y1: 0.4, vRelease: 0.42, vPeakPx: 1234.5, coastMs: 300 }],
    })],
  });
  assert.equal(res.status, 200);
  const [id] = (await res.json()).ids;
  const e = await (await get(worker, env, `/api/episodes/${id}`)).json();
  assert.equal(e.buildTs, '2026-12-12T18:40:00Z');
  assert.equal(e.topbarGrade, 'soft');
  assert.equal(e.ghostFrames, 7);
  assert.deepEqual(e.tx, tx, 'the batch\'s stamp, on its episode');
  assert.deepEqual(
    { direction: e.popEvents[0].direction, from: e.popEvents[0].renderPathFrom, to: e.popEvents[0].renderPathTo, flicker: e.popEvents[0].flicker },
    { direction: 'up', from: 'gl-native', to: 'canvas2d', flicker: true }
  );
  assert.equal(e.anomalies[0].control, 'play');
  assert.equal(e.ui.noopClicks, 3);
  assert.equal(e.ui.sharpnessGrade, 'soft');
  assert.equal(e.ui.multiscale, true);
  assert.equal(e.swipes.length, 1);
  assert.equal(e.swipes[0].vPeakPx, 1234.5);
  assert.equal(e.swipes[0].vRelease, 0.42);
  assert.equal(e.swipes[0].coastMs, 300);

  const list = await (await get(worker, env, '/api/episodes?window=7d&compact=1')).json();
  const c = list.episodes[0];
  assert.equal(c.buildTs, '2026-12-12T18:40:00Z');
  assert.equal(c.ghostFrames, 7);
  // the shared contract's D: whether anyone was there, and what the tab's episodes came to
  assert.deepEqual(c.tx, { sinceInputMs: 850, sinceActivityMs: 120, visible: true, dropped: 1, failed: 0, refused: 2, shed: 0, circuitOpenMs: 0 });
  assert.equal(c.auto, undefined);
  assert.equal(sqlite.prepare('PRAGMA table_info(episodes)').all().length, columns, 'no column added');
  assert.ok(columns <= 100);

  // A stamp whose clocks say null (no input, nothing logged yet) keeps the nulls, in the episode and in the list.
  const quiet = await ingest(worker, env, ep({ sessionId: 'quiet', tx: { v: 1, sent: 0, sinceInputMs: null, sinceActivityMs: null, visible: false } }));
  const [quietId] = (await quiet.json()).ids;
  const qe = await (await get(worker, env, `/api/episodes/${quietId}`)).json();
  assert.deepEqual(qe.tx, { v: 1, sent: 0, sinceInputMs: null, sinceActivityMs: null, visible: false });
  const ql = (await (await get(worker, env, '/api/episodes?window=7d&compact=1&fresh=q')).json()).episodes.find((x) => x.id === quietId);
  assert.deepEqual(ql.tx, { sinceInputMs: null, sinceActivityMs: null, visible: false });
  // A stamp with no input clock at all says nothing of input: the list leaves the key out, as the record does, so a
  // reader judges it by its action and does not take it for a session without input.
  const mute = await ingest(worker, env, ep({ sessionId: 'mute', tx: { v: 1, sent: 4, visible: true } }));
  const [muteId] = (await mute.json()).ids;
  assert.deepEqual((await (await get(worker, env, `/api/episodes/${muteId}`)).json()).tx, { v: 1, sent: 4, visible: true });
  const ml = (await (await get(worker, env, '/api/episodes?window=7d&compact=1&fresh=m')).json()).episodes.find((x) => x.id === muteId);
  assert.deepEqual(ml.tx, { sinceActivityMs: null, visible: true });
  // an episode with no stamp has none in the list
  const bare = await ingest(worker, env, ep({ sessionId: 'bare' }));
  const [bareId] = (await bare.json()).ids;
  const bl = (await (await get(worker, env, '/api/episodes?window=7d&compact=1&fresh=b')).json()).episodes.find((x) => x.id === bareId);
  assert.equal(bl.tx, undefined);
});

test('usage: the plan, the month so far, the storage stage, what was shed, and the Free plan\'s caps for reference', async () => {
  const { worker, env, sqlite } = setup();
  sqlite.prepare('INSERT INTO daily_usage (day_utc, worker_reqs, d1_queries, rows_read, rows_written, db_size_bytes, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)')
    .run('2026-12-05', 1000, 5000, 9_000_000, 40_000, 120e6, NOW - 8 * 86400_000);
  sqlite.prepare('INSERT INTO daily_usage (day_utc, worker_reqs, d1_queries, rows_read, rows_written, db_size_bytes, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)')
    .run('2026-11-30', 999, 999, 999_999, 999, 100e6, NOW - 13 * 86400_000);
  await ingest(worker, env, ep());
  const u = await (await get(worker, env, '/api/usage')).json();
  assert.equal(u.plan, 'paid');
  assert.equal(u.dayUtc, '2026-12-13');
  assert.equal(u.limits.rowsReadDaily, 833_333_333, 'the field jerk-daily reads');
  assert.equal(typeof u.today.rowsRead, 'number', 'the other field jerk-daily reads');
  assert.equal(u.month.monthUtc, '2026-12');
  assert.equal(u.month.daysCounted, 2, 'the 5th and today; November left out');
  assert.ok(u.month.rowsRead >= 9_000_000 && u.month.rowsRead < 9_999_999);
  assert.ok(u.month.rowsWritten >= 40_000);
  assert.ok(u.month.projected.rowsWritten >= u.month.rowsWritten);
  assert.equal(u.month.cpuMs, null);
  assert.equal(u.storage.maxBytes, 10e9);
  assert.equal(u.storage.sampleOthersAtPct, 60);
  assert.equal(u.storage.pauseOthersAtPct, 90);
  assert.ok(['ok', 'unknown'].includes(u.storage.stage));
  assert.deepEqual(Object.keys(u.shedding).sort(), ['counters', 'limiterKeys', 'readBudget', 'rules', 'singleFlight']);
  assert.equal(u.shedding.rules.readBudget.allHourRows, 20_833_333, 'every isolate\'s hour of rows read without the key');
  assert.equal(u.shedding.rules.sampleOthers, 1);
  assert.equal(u.freeLimits.rowsReadDaily, 5_000_000);

  const health = await (await get(worker, env, '/api/health')).json();
  assert.equal(health.cfUsage.plan, 'paid');
  assert.ok(health.cfUsage.month && health.cfUsage.storage && health.cfUsage.shedding);
  const free = await (await get(worker, { ...env, CF_PLAN: 'free' }, '/api/usage')).json();
  assert.equal(free.plan, 'free');
  assert.equal(free.month.pct, null);
});

/** A worker with production's ages for the heavy reads, on a clock the test moves. */
function cachedSetup(adapter = {}) {
  const clock = { t: NOW };
  const s = setup({ clock: () => clock.t, adapter, handler: { cacheTtlMs: 15_000, readMinAgeMs: { summary: 60_000, agent: 300_000 } }, env: { WRITE_KEY_SHA256 } });
  return { ...s, clock };
}
const readsOf = async (DB, fn) => {
  const before = DB.stats.reads;
  const res = await fn();
  const body = await res.text();
  return { res, body, reads: DB.stats.reads - before };
};

test('heavy reads: `_fresh` and unknown words make no new answer without the write key; with it they do; an ingest leaves the answer its minute', async () => {
  const { worker, env, DB, clock } = cachedSetup();
  for (let i = 0; i < 3; i++) await ingest(worker, env, ep({ sessionId: `s${i}` }));

  const first = await readsOf(DB, () => get(worker, env, '/api/summary?window=7d'));
  assert.equal(first.res.status, 200);
  assert.ok(first.reads >= 5, `a recompute reads (${first.reads})`);
  assert.equal(JSON.parse(first.body).kpis.totalEpisodes, 3);

  for (const q of ['/api/summary?window=7d&_fresh=1', '/api/summary?window=7d&fresh=1', '/api/summary?window=7d&x=123', '/api/summary?_fresh=1&window=7d&cacheBust=9']) {
    const again = await readsOf(DB, () => get(worker, env, q));
    assert.equal(again.res.status, 200);
    assert.equal(again.reads, 0, `${q} is the same answer`);
    assert.equal(again.body, first.body);
  }
  const wrongKey = await readsOf(DB, () => get(worker, env, '/api/summary?window=7d&_fresh=1', { 'X-Telemetry-Key': 'not-it' }));
  assert.equal(wrongKey.res.status, 200, 'a read is never refused');
  assert.equal(wrongKey.reads, 0);
  const keyed = await readsOf(DB, () => get(worker, env, '/api/summary?window=7d&_fresh=1', { 'X-Telemetry-Key': WRITE_KEY }));
  assert.ok(keyed.reads >= 5, 'the key with _fresh makes a new answer');

  // an ingest inside the answer's minute leaves it standing; past the minute the next read sees the new episode
  await ingest(worker, env, ep({ sessionId: 's_new' }));
  const held = await readsOf(DB, () => get(worker, env, '/api/summary?window=7d'));
  assert.equal(held.reads, 0);
  assert.equal(JSON.parse(held.body).kpis.totalEpisodes, 3);
  const live = await readsOf(DB, () => get(worker, env, '/api/summary?window=7d&_live=1'));
  assert.equal(live.reads, 0, 'the dashboard\'s 30 s refresh inside the minute reads nothing');
  assert.equal(live.res.headers.get('x-telemetry-cache'), 'mem-live');
  assert.equal(live.res.headers.get('cache-control'), 'no-store');
  clock.t += 61_000;
  const later = await readsOf(DB, () => get(worker, env, '/api/summary?window=7d'));
  assert.ok(later.reads >= 1);
  assert.equal(JSON.parse(later.body).kpis.totalEpisodes, 4);
});

test('light reads keep their ways: `fresh=<time>` is a new key, `_fresh` a recompute, and an ingest shows at once', async () => {
  const { worker, env, DB } = cachedSetup();
  await ingest(worker, env, ep());
  const a = await readsOf(DB, () => get(worker, env, '/api/episodes?window=7d'));
  assert.ok(a.reads >= 1);
  assert.equal((await readsOf(DB, () => get(worker, env, '/api/episodes?window=7d'))).reads, 0, 'cached');
  assert.ok((await readsOf(DB, () => get(worker, env, '/api/episodes?window=7d&fresh=1'))).reads >= 1, 'a new key');
  assert.ok((await readsOf(DB, () => get(worker, env, '/api/episodes?window=7d&_fresh=1'))).reads >= 1, 'a recompute');
  await ingest(worker, env, ep({ sessionId: 's2' }));
  const b = await readsOf(DB, () => get(worker, env, '/api/episodes?window=7d'));
  assert.ok(b.reads >= 1);
  assert.equal(JSON.parse(b.body).total, 2);
});

test('single flight: concurrent misses on one key share one recompute', async () => {
  const { worker, env, DB } = cachedSetup({ delayReadMs: (sql) => (/FROM episodes/.test(sql) ? 15 : 0) });
  for (let i = 0; i < 3; i++) await ingest(worker, env, ep({ sessionId: `s${i}` }));
  const recomputes = () => [...DB.stats.bySql.entries()].filter(([k]) => k.includes('MAX(id) FROM episodes')).reduce((n, [, v]) => n + v, 0);
  const before = recomputes();
  const answers = await Promise.all(Array.from({ length: 6 }, () => get(worker, env, '/api/summary?window=24h')));
  const bodies = await Promise.all(answers.map((r) => r.text()));
  assert.ok(answers.every((r) => r.status === 200));
  assert.equal(new Set(bodies).size, 1, 'one answer');
  assert.equal(recomputes() - before, 1, 'one recompute');
  assert.equal(answers.filter((r) => r.headers.get('x-telemetry-cache') === 'single-flight').length, 5);
  const usage = await (await get(worker, env, '/api/usage')).json();
  assert.ok(usage.shedding.singleFlight.shared >= 5);
});

test('heavy reads: spellings of one question share one answer; the review\'s fifty requests make one recompute', async () => {
  const { worker, env, DB } = cachedSetup();
  for (let i = 0; i < 3; i++) await ingest(worker, env, ep({ sessionId: `s${i}` }));
  const summaries = () => [...DB.stats.bySql.entries()].filter(([k]) => k.startsWith('SELECT ts, received_at FROM episodes ORDER BY id DESC')).reduce((n, [, v]) => n + v, 0);
  const before = summaries();
  const bodies = new Set();
  for (let i = 1; i <= 50; i++) {
    const res = await get(worker, env, `/api/summary?window=7d&limit=${i}&offset=${i * 10}&sort=skips&compact=1&comboLimit=40`);
    assert.equal(res.status, 200);
    bodies.add(await res.text());
  }
  assert.equal(summaries() - before, 1, 'one recompute for fifty spellings');
  assert.equal(bodies.size, 1);
  const agent = await readsOf(DB, () => get(worker, env, '/agent.md?window=7d'));
  assert.ok(agent.reads > 0);
  for (const q of ['/agent.md?window=7d&top=8&recent=&format=json', '/agent.md?window=7D&limit=4&comboLimit=3', '/agent.md?days=7&deviceMatch=%20']) {
    const again = await readsOf(DB, () => get(worker, env, q));
    assert.equal(again.reads, 0, q);
    assert.equal(again.body, agent.body);
  }
  // a new value of a word the summary reads is a new question
  assert.ok((await readsOf(DB, () => get(worker, env, '/api/summary?window=7d&comboLimit=41'))).reads > 0);
  assert.ok((await readsOf(DB, () => get(worker, env, '/agent.md?window=7d&top=9'))).reads > 0);
});

/**
 * A worker whose reads of the episodes cost 100,000 rows a query (a summary here reads 400,000), with a budget the test
 * can spend: an address's million rows go in three summaries, and come back at 60,000 a minute.
 */
function budgetSetup({ allHourShare = 1 } = {}) {
  const clock = { t: NOW };
  const s = setup({
    clock: () => clock.t,
    adapter: { rowsRead: (sql, n) => (/FROM episodes/.test(sql) ? 100_000 : n) },
    handler: {
      cacheTtlMs: 15_000,
      readMinAgeMs: { summary: 60_000, agent: 300_000 },
      readBudget: { address: { burstRows: 1_000_000, rowsPerMin: 60_000 }, allHourShare, firstEstimate: { heavy: 200_000, light: 2_000 }, maxAddresses: 64, retryAfterMaxSec: 600 },
    },
    env: { WRITE_KEY_SHA256 },
  });
  return { ...s, clock };
}
const from = (ip, more = {}) => ({ 'CF-Connecting-IP': ip, ...more });

test('read budget: past its rows an address gets the answer kept for its question, marked stale, or a 503 with Retry-After; the key is not counted', async () => {
  const { worker, env, clock } = budgetSetup();
  for (let i = 0; i < 3; i++) await ingest(worker, env, ep({ sessionId: `s${i}` }));
  const A = '198.51.100.40';
  // new questions, one after another, from one address, until it is refused
  let refused = null;
  let made = 0;
  for (let i = 0; i < 40 && !refused; i++) {
    const res = await get(worker, env, `/api/summary?window=7d&device=dev_q${i}`, from(A));
    if (res.status === 200) made += 1;
    else refused = res;
  }
  assert.equal(made, 3, 'three new questions made before the refusal');
  assert.equal(refused.status, 503);
  assert.equal(refused.headers.get('retry-after'), '201', '200,001 rows short at 60,000 a minute');
  assert.equal(refused.headers.get('cache-control'), 'no-store');
  assert.equal((await refused.json()).busy, true);
  // a light read made afresh is paid from the same rows
  assert.equal((await get(worker, env, '/api/episodes?window=7d&fresh=1', from(A))).status, 503);
  // a question asked before, past its minute and with new data, gets its kept answer, said to be stale
  await ingest(worker, env, ep({ sessionId: 's_new' }));
  clock.t += 61_000;
  const kept = await get(worker, env, '/api/summary?window=7d&device=dev_q0', from(A));
  assert.equal(kept.status, 200);
  assert.equal(kept.headers.get('x-telemetry-stale'), '1');
  assert.equal(kept.headers.get('x-telemetry-cache'), 'budget-kept');
  // the write key is never counted; another address has its own rows
  const keyed = await get(worker, env, '/api/summary?window=7d&device=dev_q999', from(A, { 'X-Telemetry-Key': WRITE_KEY }));
  assert.equal(keyed.status, 200);
  assert.equal(keyed.headers.get('x-telemetry-stale'), null);
  assert.equal((await get(worker, env, '/api/summary?window=7d&device=dev_q998', from('198.51.100.41'))).status, 200);
  // and the rows come back by the minute
  clock.t += 5 * 60_000;
  assert.equal((await get(worker, env, '/api/summary?window=7d&device=dev_q997', from(A))).status, 200);
  const usage = await (await get(worker, env, '/api/usage')).json();
  assert.ok(usage.shedding.readBudget.refusedAddress >= 2, JSON.stringify(usage.shedding.readBudget));
  assert.ok(usage.shedding.readBudget.keptAnswers >= 1);
  assert.ok(usage.shedding.readBudget.rowsSpent >= 1_200_000);
});

test('read budget: every isolate shares one hour of rows read without the key; past it, 503 until the next hour', async () => {
  // a cap of about 1.7 million rows an hour (the paid plan's daily pace times the share)
  const { worker, env, clock, sqlite } = budgetSetup({ allHourShare: 1.7e6 / 833_333_333 });
  await ingest(worker, env, ep());
  let refused = null;
  for (let i = 0; i < 30 && !refused; i++) {
    const res = await get(worker, env, `/api/summary?window=7d&device=dev_h${i}`, from(`198.51.100.${50 + i}`));
    if (res.status !== 200) refused = res;
  }
  assert.ok(refused, 'refused once the hour is spent, whatever the address');
  assert.equal(refused.status, 503);
  assert.match((await refused.json()).error, /every reader, this hour/);
  assert.ok(Number(refused.headers.get('retry-after')) <= 600);
  const stored = sqlite.prepare("SELECT body FROM cache_snapshots WHERE cache_key LIKE 'guard:read-rows:%'").get();
  assert.ok(Number(stored?.body) >= 1_000_000, 'the count is in D1, where every isolate reads it');
  assert.equal((await get(worker, env, '/api/summary?window=7d&device=dev_h0', from('198.51.100.99', { 'X-Telemetry-Key': WRITE_KEY }))).status, 200, 'the key is not counted');
  clock.t = (Math.floor(clock.t / 3600_000) + 1) * 3600_000 + 1000;
  assert.equal((await get(worker, env, '/api/summary?window=7d&device=dev_next', from('198.51.100.98'))).status, 200, 'a new hour');
});

test('summary: past 200 devices in its window, the 50 with the most skips and the newest of the rest, newest first', async () => {
  const devices = Array.from({ length: 205 }, (_, i) => ({ deviceId: `dev_w${String(i).padStart(3, '0')}`, lastTs: NOW - 3600_000 + i * 1000, skips: i % 7 }));
  devices[0].skips = 999; // the oldest of all, outside the newest 200: the device the review's worst list had lost
  const sqlite = openCollectorDb();
  const insDev = sqlite.prepare('INSERT INTO devices (device_id, auto_name, first_seen, last_seen, episode_count, total_skips) VALUES (?, ?, ?, ?, 1, 0)');
  const insEp = sqlite.prepare('INSERT INTO episodes (ts, received_at, device_id, session_id, host, app, sig, print, frames, skips) VALUES (?, ?, ?, ?, \'github-pages\', \'orbiflow\', \'532\', \'clocks\', 100, ?)');
  sqlite.exec('BEGIN');
  for (const d of devices) {
    insDev.run(d.deviceId, d.deviceId, d.lastTs, d.lastTs);
    insEp.run(d.lastTs, d.lastTs, d.deviceId, `s-${d.deviceId}`, d.skips);
  }
  sqlite.exec('COMMIT');
  const worker = createWorkerHandler({ now: () => NOW });
  const sum = await (await get(worker, { DB: createD1Adapter(sqlite) }, '/api/summary?window=7d')).json();
  assert.equal(sum.devices.length, 200);
  assert.equal(sum.devices[0].deviceId, 'dev_w204', 'the newest first');
  assert.equal(sum.devices[199].deviceId, 'dev_w000', 'the worst kept, in its place by time');
  assert.equal(sum.devices[199].skips, 999);
  assert.ok(!sum.devices.some((d) => d.deviceId === 'dev_w005'), 'the oldest of the newest makes room');
  for (let i = 1; i < sum.devices.length; i++) assert.ok(sum.devices[i - 1].lastTs >= sum.devices[i].lastTs);
  // the dashboard's worst list and the agents' report take theirs from this list: the 50 worst are all in it
  const worst = [...devices].sort((a, b) => b.skips - a.skips || b.lastTs - a.lastTs).slice(0, 50).map((d) => d.deviceId);
  const listed = new Set(sum.devices.map((d) => d.deviceId));
  assert.ok(worst.every((id) => listed.has(id)));

  // the same rule where the summary is made from the episodes in memory (stats-reports.js buildSummary's path)
  const picked = pickSummaryDevices(devices);
  assert.deepEqual(picked.map((d) => d.deviceId), sum.devices.map((d) => d.deviceId));
  assert.deepEqual(pickSummaryDevices(devices.slice(0, 7)).map((d) => d.deviceId), devices.slice(0, 7).map((d) => d.deviceId).reverse(), 'under 200, all, newest first');
  assert.equal(pickSummaryDevices(devices, { limit: 10, bySkips: 3 }).length, 10);
});

test('summary: only the devices seen in its window, newest first, 200 at most; a page of episodes reads only its devices', async () => {
  const { worker, env, sqlite, DB } = setup();
  const insDev = sqlite.prepare('INSERT INTO devices (device_id, auto_name, first_seen, last_seen, episode_count, total_skips) VALUES (?, ?, ?, ?, 1, 0)');
  const insEp = sqlite.prepare('INSERT INTO episodes (ts, received_at, device_id, session_id, host, app, sig, print, frames, skips) VALUES (?, ?, ?, ?, \'github-pages\', \'orbiflow\', \'532\', \'clocks\', 100, ?)');
  sqlite.exec('BEGIN');
  for (let i = 0; i < 205; i++) {
    const ts = NOW - 3600_000 + i * 1000;
    insDev.run(`dev_w${String(i).padStart(3, '0')}`, `W ${i}`, ts, ts);
    insEp.run(ts, ts, `dev_w${String(i).padStart(3, '0')}`, `s${i}`, i % 7);
  }
  for (let i = 0; i < 3; i++) {
    const ts = NOW - 30 * 86400_000;
    insDev.run(`dev_old${i}`, `Old ${i}`, ts, ts);
    insEp.run(ts, ts, `dev_old${i}`, `o${i}`, 50);
  }
  insDev.run('dev_never', 'Never', NOW, NOW);
  sqlite.exec('COMMIT');

  const sum = await (await get(worker, env, '/api/summary?window=7d')).json();
  assert.equal(sum.devices.length, 200);
  assert.equal(sum.devices[0].deviceId, 'dev_w204', 'the newest first');
  assert.ok(sum.devices.every((d) => d.deviceId.startsWith('dev_w')), 'none from outside the window');
  for (let i = 1; i < sum.devices.length; i++) assert.ok(sum.devices[i - 1].lastTs >= sum.devices[i].lastTs);

  DB.stats.bySql.clear();
  const page = await (await get(worker, env, '/api/episodes?window=7d&limit=5')).json();
  assert.equal(page.episodes.length, 5);
  const deviceReads = [...DB.stats.bySql.keys()].filter((k) => /FROM devices/.test(k));
  assert.ok(deviceReads.length >= 1);
  assert.ok(deviceReads.every((k) => /WHERE device_id IN/.test(k)), deviceReads.join(' | '));
});

test('swipes: an answer reads the devices of the swipes it shows (its page, its recent ones, its combos\' samples) and labels each of them', async () => {
  // (Sat 12 Dec 2026 to Sun 13 Dec 2026 the devices of every swipe in the window were read: 3,000 ids gathered in JS
  // for ten devices on the scale test, and on the live store every device of the week for a page of five.)
  const { worker, env, sqlite, DB } = setup();
  const insDev = sqlite.prepare('INSERT INTO devices (device_id, auto_name, first_seen, last_seen, episode_count, total_skips) VALUES (?, ?, ?, ?, 1, 0)');
  const insEp = sqlite.prepare('INSERT INTO episodes (ts, received_at, device_id, session_id, host, app, sig, print, frames, skips) VALUES (?, ?, ?, ?, \'github-pages\', \'orbiflow\', ?, \'clocks\', 100, 0)');
  const insSw = sqlite.prepare('INSERT INTO swipes (episode_id, ts, device_id, sig, print, chart, dt_ms, dist, skips, dir) VALUES (?, ?, ?, ?, \'clocks\', \'disc\', 90, 0.3, ?, \'vert\')');
  const sigs = ['532', '*432', '3333'];
  sqlite.exec('BEGIN');
  for (let d = 0; d < 40; d++) {
    const id = `dev_sw${String(d).padStart(2, '0')}`;
    const ts = NOW - 3600_000 + d * 60_000;
    insDev.run(id, `Device ${d}`, ts, ts);
    const epId = Number(insEp.run(ts, ts, id, `s${d}`, sigs[d % 3]).lastInsertRowid);
    for (let k = 0; k < 10; k++) insSw.run(epId, ts + k, id, sigs[d % 3], d === 7 && k === 0 ? 4 : 0);
  }
  sqlite.exec('COMMIT');
  const asked = new Set();
  const spy = {
    ...DB,
    prepare(sql) {
      const st = DB.prepare(sql);
      if (!/FROM devices WHERE device_id IN/.test(sql)) return st;
      return { ...st, bind: (...ids) => { for (const id of ids) asked.add(id); return st.bind(...ids); } };
    },
  };
  const ans = await (await get(worker, { ...env, DB: spy }, '/api/swipes?window=7d&limit=5')).json();
  assert.equal(ans.totalSwipes, 400);
  const shown = [...ans.swipes, ...ans.recent, ...ans.byCombo.map((c) => c.sampleSwipe)];
  assert.ok(shown.length > 5 && shown.every((sw) => sw.deviceLabel === `Device ${Number(sw.deviceId.slice(6))}`), 'each shown swipe is labelled');
  assert.deepEqual([...asked].sort(), [...new Set(shown.map((sw) => sw.deviceId))].sort(), 'the devices read are the devices shown');
  assert.ok(asked.size < 40);
  // the corpus shows no swipe's device: it reads only its combos' samples'
  asked.clear();
  const corpus = await (await get(worker, { ...env, DB: spy }, '/api/swipes/corpus?window=7d')).json();
  assert.equal(corpus.summary.totalSwipes, 400);
  assert.ok(asked.size <= corpus.combos.length && asked.size < 40, `${asked.size} devices read for ${corpus.combos.length} combos`);
});

test('answers that carry the usage are serialised on V8\'s fast path: no frozen array or object, nothing slower than a plain copy', async () => {
  // V8 serialises a whole answer on its slow path once it meets a frozen array or a string it has interned since: the
  // rules spread from the guard's frozen constants made the week's summary take 2.1 ms to serialise instead of 1.4
  // (Sun 13 Dec 2026), on every summary, health and usage answer.
  const { worker, env } = setup();
  const realStringify = JSON.stringify;
  const caught = [];
  JSON.stringify = function (value, ...rest) {
    if (value && typeof value === 'object' && (value.shedding || value.cfUsage)) caught.push(value);
    return realStringify.call(JSON, value, ...rest);
  };
  try {
    assert.equal((await get(worker, env, '/api/usage')).status, 200);
    assert.equal((await get(worker, env, '/api/summary?window=7d')).status, 200);
    assert.equal((await get(worker, env, '/api/health')).status, 200);
  } finally {
    JSON.stringify = realStringify;
  }
  assert.ok(caught.length >= 3, `${caught.length} answers caught`);
  const frozen = [];
  const walk = (v, at) => {
    if (!v || typeof v !== 'object') return;
    if (Object.isFrozen(v)) frozen.push(at);
    for (const [k, x] of Object.entries(v)) walk(x, `${at}.${k}`);
  };
  caught.forEach((v, i) => walk(v, `answer${i}`));
  assert.deepEqual(frozen, []);
  // and nothing in them makes the call slower than the same text parsed afresh (the slow path ran 3.5 times as long)
  const filler = Array.from({ length: 2000 }, (_, i) => ({ id: i, name: `row ${i}`, v: i * 1.5, ok: i % 2 === 0, tags: ['a', 'b'] }));
  const usage = caught.find((v) => v.shedding);
  // (once through the slow path first, a replacer's, as an answer with any frozen value in it went: it leaves a string
  // built by concatenation flattened in place, which the fast path then refuses until a collection)
  realStringify(usage, (k, v) => v);
  const asSent = { filler, usage };
  const asParsed = { filler, usage: JSON.parse(realStringify(usage)) };
  const best = (o) => {
    let ms = Infinity;
    for (let r = 0; r < 3; r++) {
      const t0 = performance.now();
      for (let i = 0; i < 40; i++) realStringify(o);
      ms = Math.min(ms, performance.now() - t0);
    }
    return ms;
  };
  best(asSent); best(asParsed);
  const ratios = [];
  for (let round = 0; round < 3; round++) ratios.push(best(asSent) / best(asParsed));
  assert.ok(Math.min(...ratios) < 1.8, `serialising the answer as sent took ${ratios.map((x) => x.toFixed(2)).join(', ')} times its plain copy`);
});

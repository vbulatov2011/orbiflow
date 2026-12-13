import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';

import { createWorkerHandler } from '../src/worker.js';
import { parseSwipeFilters, SWIPE_TIME_ANCHOR } from '../src/stats-swipes.js';
import { classifyApp, isSharedGitHubPagesOrigin } from '../src/stats-ingest.js';
import { pageOf, parseQueryFilters } from '../src/stats-episodes.js';
import { buildSummary } from '../src/stats-reports.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SCHEMA_SQL = fs.readFileSync(path.join(__dirname, '..', 'schema.sql'), 'utf8');

function createD1Adapter(sqliteDb) {
  const wrapStmt = (sql, bound = []) => ({
    bind(...args) {
      return wrapStmt(
        sql,
        args.map((v) => (v === undefined ? null : v))
      );
    },
    async run() {
      const info = sqliteDb.prepare(sql).run(...bound);
      return {
        success: true,
        meta: {
          last_row_id: Number(info.lastInsertRowid || 0),
          changes: Number(info.changes || 0),
        },
      };
    },
    async first(col) {
      const row = sqliteDb.prepare(sql).get(...bound);
      if (!row) return null;
      return col ? row[col] : { ...row };
    },
    async all() {
      const rows = sqliteDb.prepare(sql).all(...bound);
      return {
        success: true,
        results: rows.map((r) => ({ ...r })),
      };
    },
  });

  return {
    prepare(sql) {
      return wrapStmt(sql);
    },
    async batch(stmts) {
      sqliteDb.exec('BEGIN');
      try {
        const out = [];
        for (const s of stmts) out.push(await s.run());
        sqliteDb.exec('COMMIT');
        return out;
      } catch (err) {
        sqliteDb.exec('ROLLBACK');
        throw err;
      }
    },
    async exec(sql) {
      sqliteDb.exec(sql);
      return { count: 1, duration: 0 };
    },
  };
}

const TEST_WRITE_KEY = 'swipe-filters-write-key-c1';
const TEST_WRITE_KEY_SHA256 = createHash('sha256').update(TEST_WRITE_KEY).digest('hex');

function makeTestEnv(fixedNow = 1797123697912, workerOpts = {}) {
  const sqlite = new DatabaseSync(':memory:');
  sqlite.exec(SCHEMA_SQL);
  const DB = createD1Adapter(sqlite);
  const worker = createWorkerHandler({ now: () => fixedNow, ...workerOpts });
  const env = { DB, WRITE_KEY_SHA256: TEST_WRITE_KEY_SHA256 };
  return { sqlite, DB, worker, env, now: fixedNow };
}

async function callApi(worker, env, pathAndQuery, { keyed = true, ...init } = {}) {
  const req = new Request(`https://fn-telemetry.test${pathAndQuery}`, init);
  if (keyed && /^(DELETE|PATCH)$/.test(req.method)) {
    req.headers.set('X-Telemetry-Key', TEST_WRITE_KEY);
  }
  return worker.fetch(req, env);
}

function makeSwipePayload(overrides = {}) {
  return {
    op: 'drag',
    target: 'pattern',
    t: 100,
    dt: 110,
    coastMs: 220,
    x0: 0.4,
    y0: 0.7,
    x1: 0.4,
    y1: 0.25,
    dist: 0.45,
    pathLen: 0.46,
    straightness: 0.98,
    angleDeg: 270,
    dir: 'vert',
    flick: true,
    ptr: 'touch',
    fingers: 1,
    vMean: 4.09,
    vRelease: 2.8,
    vPeakPx: 1850,
    stepMaxPx: 26,
    frames: 24,
    skips: 1,
    pops: 0,
    tierChanges: 0,
    ghostMax: 0.25,
    firstFrameMs: 10.0,
    handedMaxMs: 4.5,
    surrogate: false,
    ...overrides,
  };
}

// ---------------------------------------------------------------------------
// 1. Probe 8 fixed: parseSwipeFilters & swipe SQL builder + D1 query plan
// ---------------------------------------------------------------------------
test('1. Probe 8 fixed: parseSwipeFilters produces distinct, qualified predicates for app/buildId/host/device/metricVersion and preserves tightestRange + index plans', () => {
  const now = 1797123697912;
  const q1 = 'app=orbiflow&buildId=18d7f19&host=github-pages';
  const q2 = 'app=cut&buildId=aaaaaaa&host=spacesheep';
  const q3 = '';

  const f1 = parseSwipeFilters(new URLSearchParams(q1), { now });
  const f2 = parseSwipeFilters(new URLSearchParams(q2), { now });
  const f3 = parseSwipeFilters(new URLSearchParams(q3), { now });

  // All three MUST be distinct (reversing Probe 8 where all 3 returned identical WHERE ts >= ?)
  assert.notEqual(f1.whereSql, f3.whereSql);
  assert.notEqual(f2.whereSql, f3.whereSql);
  assert.notDeepEqual(f1.whereParams, f2.whereParams);
  assert.notDeepEqual(f1.joinedWhereParams, f2.joinedWhereParams);

  // Table-qualified parent episode columns
  assert.match(f1.joinedWhereSql, /\be\.ts >= \?/);
  assert.match(f1.joinedWhereSql, /\be\.host = \?/);
  assert.match(f1.joinedWhereSql, /\be\.app\b/);
  assert.match(f1.joinedWhereSql, /\be\.build_id = \?/);
  assert.ok(f1.joinedWhereParams.includes('orbiflow'));
  assert.ok(f1.joinedWhereParams.includes('18d7f19'));
  assert.ok(f1.joinedWhereParams.includes('github-pages'));

  assert.ok(f2.joinedWhereParams.includes('cut'));
  assert.ok(f2.joinedWhereParams.includes('aaaaaaa'));
  assert.ok(f2.joinedWhereParams.includes('spacesheep'));

  // Device, metricVersion (and telemetryVersion alias), and swipe-specific filters
  const fDevMv = parseSwipeFilters(
    new URLSearchParams('device=dev_ipad&metricVersion=2&dir=horiz&ptr=mouse&flick=1&op=wheel&target=surface'),
    { now }
  );
  const fTvAlias = parseSwipeFilters(
    new URLSearchParams('device=dev_ipad&telemetryVersion=2&dir=horiz&ptr=mouse&flick=1&op=wheel&target=surface'),
    { now }
  );
  assert.equal(fDevMv.metricVersion, '2');
  assert.equal(fTvAlias.metricVersion, '2');
  assert.equal(fDevMv.joinedWhereSql, fTvAlias.joinedWhereSql);
  assert.deepEqual(fDevMv.joinedWhereParams, fTvAlias.joinedWhereParams);
  assert.match(fDevMv.joinedWhereSql, /\be\.device_id = \?/);
  assert.match(fDevMv.joinedWhereSql, /metricVersion/);
  assert.match(fDevMv.joinedWhereSql, /\bs\.dir = \?/);
  assert.match(fDevMv.joinedWhereSql, /\bs\.ptr = \?/);
  assert.match(fDevMv.joinedWhereSql, /\bs\.flick = \?/);
  assert.match(fDevMv.joinedWhereSql, /\bs\.op = \?/);
  assert.match(fDevMv.joinedWhereSql, /\bs\.target = \?/);
  assert.equal(fDevMv.timeAnchor, SWIPE_TIME_ANCHOR);

  // Tight single-sided ts bounds (D1 row-read discipline)
  const bounds = (sql) => [(sql.match(/\bts >= \?/g) || []).length, (sql.match(/\bts < \?/g) || []).length];
  for (const qs of [
    q1,
    q2,
    q3,
    `window=7d&bucketFrom=${now - 3600_000}&bucketTo=${now}`,
    `window=24h&around=${now - 1800_000}&padSec=300`,
  ]) {
    const f = parseSwipeFilters(new URLSearchParams(qs), { now });
    const [loW, hiW] = bounds(f.whereSql);
    const [loJ, hiJ] = bounds(f.joinedWhereSql);
    assert.ok(loW <= 1 && hiW <= 1, `single-sided whereSql for ${qs}: ${f.whereSql}`);
    assert.ok(loJ <= 1 && hiJ <= 1, `single-sided joinedWhereSql for ${qs}: ${f.joinedWhereSql}`);
  }

  // Verify SQLite uses indexed episode-first plan (never full unfiltered swipes table scan)
  const { sqlite } = makeTestEnv(now);
  const fBuild = parseSwipeFilters(new URLSearchParams('window=7d&buildId=18d7f19&app=orbiflow'), { now });
  const planBuild = sqlite
    .prepare(`EXPLAIN QUERY PLAN SELECT s.* FROM episodes e CROSS JOIN swipes s ON s.episode_id = e.id ${fBuild.joinedWhereSql} ORDER BY s.ts DESC, s.id DESC LIMIT 4001`)
    .all(...fBuild.joinedWhereParams)
    .map((r) => r.detail);
  assert.match(planBuild[0], /idx_episodes_build_ts \(build_id=\? AND ts>\?\)/);
  assert.match(planBuild[1], /idx_swipes_ep \(episode_id=\?\)/);

  const fBucket = parseSwipeFilters(new URLSearchParams(`bucketFrom=${now - 600_000}&bucketTo=${now}`), { now });
  const planBucket = sqlite
    .prepare(`EXPLAIN QUERY PLAN SELECT s.* FROM episodes e CROSS JOIN swipes s ON s.episode_id = e.id ${fBucket.joinedWhereSql} ORDER BY s.ts DESC, s.id DESC LIMIT 4001`)
    .all(...fBucket.joinedWhereParams)
    .map((r) => r.detail);
  assert.match(planBucket[0], /idx_episodes_ts \(ts>\? AND ts<\?\)/);
  assert.match(planBucket[1], /idx_swipes_ep \(episode_id=\?\)/);
});

// ---------------------------------------------------------------------------
// 2. 2×2×2 matrix fixture: 2 apps × 2 builds × 2 hosts on same device/time/view
// ---------------------------------------------------------------------------
test('2. 2x2x2 matrix fixture: every (app, buildId, host) combination isolates its own swipes and reconciles to unfiltered union', async () => {
  const now = 1797123697912;
  const { worker, env } = makeTestEnv(now);

  const apps = ['orbiflow', 'cut'];
  const builds = ['18d7f19', 'aaaaaaa'];
  const hosts = [
    { host: 'github-pages', origin: 'https://yaroslavvb.github.io' },
    { host: 'spacesheep', origin: 'https://spacesheep.dev/@yaroslavvb/orbiflow' },
  ];

  // Seed same device, same timestamp, same view (3333 / jets / disc) across all 8 cells.
  // Give each cell a distinct swipe count (1..3) and unique vPeakPx marker so any cross-bleed is obvious.
  const cellMeta = [];
  let cellIdx = 0;
  const episodesToIngest = [];
  for (const app of apps) {
    for (const buildId of builds) {
      for (const h of hosts) {
        cellIdx += 1;
        const swipeCount = (cellIdx % 3) + 1; // 2, 3, 1, 2, 3, 1, 2, 3 => total 17 swipes across 8 episodes
        const vPeakBase = cellIdx * 1000;
        const swipes = Array.from({ length: swipeCount }, (_, sIdx) =>
          makeSwipePayload({
            t: 100 + sIdx * 250,
            dt: 90 + sIdx * 10,
            vPeakPx: vPeakBase + sIdx * 10,
            skips: cellIdx,
            dir: sIdx % 2 === 0 ? 'vert' : 'horiz',
          })
        );
        cellMeta.push({ app, buildId, host: h.host, swipeCount, vPeakBase, skipsPerSwipe: cellIdx });
        episodesToIngest.push({
          ts: now - 30_000,
          episodeStartTs: now - 35_000,
          durationMs: 5000,
          deviceId: 'dev_ipad_matrix',
          deviceName: 'iPad Pro M1',
          sessionId: 'ses_matrix',
          host: h.host,
          origin: app === 'cut' && h.host === 'spacesheep'
            ? 'https://ed8be094-a3d5-4f9f-80bc-f90277f18d64.spacesheep.app'
            : h.origin,
          app,
          buildId,
          sig: '3333',
          kind: 'H',
          print: 'jets',
          chart: 'disc',
          frames: 120,
          skips: cellIdx,
          actions: ['drag'],
          swipes,
        });
      }
    }
  }

  const ingRes = await callApi(worker, env, '/api/ingest', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ episodes: episodesToIngest }),
  });
  assert.equal(ingRes.status, 200);
  const ingJson = await ingRes.json();
  assert.equal(ingJson.inserted, 8);
  const expectedUnionSwipes = cellMeta.reduce((acc, c) => acc + c.swipeCount, 0);
  assert.equal(ingJson.swipesInserted, expectedUnionSwipes);

  // Unfiltered totals
  const allSwipes = await (await callApi(worker, env, '/api/swipes?window=7d')).json();
  const allCorpus = await (await callApi(worker, env, '/api/swipes/corpus?window=7d')).json();
  const allAgent = await (await callApi(worker, env, '/agent.json?window=7d')).json();
  assert.equal(allSwipes.total, expectedUnionSwipes);
  assert.equal(allSwipes.totalSwipes, expectedUnionSwipes);
  assert.equal(allCorpus.summary.totalSwipes, expectedUnionSwipes);
  assert.equal(allAgent.swipesSummary.totalSwipes, expectedUnionSwipes);

  // Check every exact 3-way filter combination (8 cells)
  let sumCellSwipes = 0;
  let sumCellSkips = 0;
  const seenSwipeIds = new Set();
  for (const cell of cellMeta) {
    const qs = `window=7d&app=${cell.app}&buildId=${cell.buildId}&host=${cell.host}`;
    const [swRes, corpRes, agRes, epRes, sumRes] = await Promise.all([
      callApi(worker, env, `/api/swipes?${qs}`).then((r) => r.json()),
      callApi(worker, env, `/api/swipes/corpus?${qs}`).then((r) => r.json()),
      callApi(worker, env, `/agent.json?${qs}`).then((r) => r.json()),
      callApi(worker, env, `/api/episodes?${qs}`).then((r) => r.json()),
      callApi(worker, env, `/api/summary?${qs}`).then((r) => r.json()),
    ]);

    assert.equal(epRes.total, 1, `episodes for ${qs}`);
    assert.equal(sumRes.kpis.totalEpisodes, 1, `summary for ${qs}`);
    assert.equal(agRes.kpis.totalEpisodes, 1, `agent episodes for ${qs}`);
    assert.equal(swRes.total, cell.swipeCount, `swipes total for ${qs}`);
    assert.equal(swRes.totalSwipes, cell.swipeCount, `swipes totalSwipes for ${qs}`);
    assert.equal(corpRes.summary.totalSwipes, cell.swipeCount, `corpus totalSwipes for ${qs}`);
    assert.equal(agRes.swipesSummary.totalSwipes, cell.swipeCount, `agent swipes for ${qs}`);
    assert.equal(swRes.parentEpisodeCount, 1, `parentEpisodeCount for ${qs}`);
    assert.deepEqual(swRes.parentEpisodeIds, [epRes.episodes[0].id], `parentEpisodeIds parity for ${qs}`);

    for (const s of swRes.swipes) {
      assert.equal(s.app, cell.app);
      assert.equal(s.buildId, cell.buildId);
      assert.equal(s.host, cell.host);
      assert.ok(s.vPeakPx >= cell.vPeakBase && s.vPeakPx < cell.vPeakBase + 100, `vPeakPx belongs to ${qs}`);
      assert.ok(!seenSwipeIds.has(s.id), `swipe id ${s.id} must appear in exactly one cell`);
      seenSwipeIds.add(s.id);
    }

    sumCellSwipes += swRes.totalSwipes;
    sumCellSkips += swRes.totalSkips;
  }

  assert.equal(sumCellSwipes, allSwipes.totalSwipes, 'union of 8 cells must equal unfiltered swipes');
  assert.equal(sumCellSkips, allSwipes.totalSkips, 'union of 8 cells skips must equal unfiltered skips');
  assert.equal(seenSwipeIds.size, expectedUnionSwipes);

  // Check 1-way slices reconcile cleanly too
  for (const app of apps) {
    const want = cellMeta.filter((c) => c.app === app).reduce((a, c) => a + c.swipeCount, 0);
    const got = await (await callApi(worker, env, `/api/swipes?window=7d&app=${app}`)).json();
    assert.equal(got.totalSwipes, want, `1-way app=${app}`);
  }
  for (const buildId of builds) {
    const want = cellMeta.filter((c) => c.buildId === buildId).reduce((a, c) => a + c.swipeCount, 0);
    const got = await (await callApi(worker, env, `/api/swipes?window=7d&buildId=${buildId}`)).json();
    assert.equal(got.totalSwipes, want, `1-way buildId=${buildId}`);
  }
  for (const h of hosts) {
    const want = cellMeta.filter((c) => c.host === h.host).reduce((a, c) => a + c.swipeCount, 0);
    const got = await (await callApi(worker, env, `/api/swipes?window=7d&host=${h.host}`)).json();
    assert.equal(got.totalSwipes, want, `1-way host=${h.host}`);
  }
});

// ---------------------------------------------------------------------------
// 3. >4,000-row ceiling fixture: filter BEFORE ceiling + expose cap metadata
// ---------------------------------------------------------------------------
test('3. >4,000-row ceiling fixture: older matching swipes survive >4,000 newer unrelated swipes and cap metadata is exposed when >4,000 match', async () => {
  const now = 1797123697912;
  const { sqlite, worker, env } = makeTestEnv(now);

  sqlite.exec('BEGIN');
  sqlite.prepare(`
    INSERT INTO devices (device_id, auto_name, device_class, os, browser, first_seen, last_seen, episode_count)
    VALUES ('dev_cap', 'iPad M1', 'tablet', 'iPadOS', 'Chrome', ?, ?, 4253)
  `).run(now - 5 * 86400_000, now);

  const insEp = sqlite.prepare(`
    INSERT INTO episodes (ts, received_at, episode_start_ts, duration_ms, device_id, device_name, host, origin, app, build_id, sig, kind, print, chart, frames, skips)
    VALUES (?, ?, ?, 1000, 'dev_cap', 'iPad M1', ?, ?, ?, ?, '3333', 'H', 'jets', 'disc', 60, ?)
  `);
  const insSw = sqlite.prepare(`
    INSERT INTO swipes (episode_id, ts, device_id, sig, kind, print, chart, op, target, t_rel_ms, dt_ms, dist, path_len, dir, flick, ptr, v_mean, v_peak_px, skips)
    VALUES (?, ?, 'dev_cap', '3333', 'H', 'jets', 'disc', 'drag', 'pattern', 100, 120, 0.4, 0.4, 'vert', 1, 'touch', 3.3, ?, ?)
  `);

  // Insert 3 OLDER matching episodes + swipes (orbiflow, target01, github-pages)
  const targetEpIds = [];
  for (let i = 0; i < 3; i++) {
    const ts = now - 3 * 86400_000 + i * 1000;
    const epId = Number(insEp.run(ts, ts, ts - 1000, 'github-pages', 'https://yaroslavvb.github.io', 'orbiflow', 'target01', 5).lastInsertRowid);
    targetEpIds.push(epId);
    insSw.run(epId, ts - 200, 2900 + i, 5);
  }

  // Insert 4,250 NEWER unrelated episodes + swipes (cut, noise999, spacesheep)
  for (let i = 0; i < 4250; i++) {
    const ts = now - 2 * 86400_000 + i * 1000;
    const epId = Number(insEp.run(ts, ts, ts - 1000, 'spacesheep', 'https://ed8be094.spacesheep.app', 'cut', 'noise999', 0).lastInsertRowid);
    insSw.run(epId, ts - 200, 900 + (i % 100), 0);
  }
  sqlite.exec('COMMIT');

  // Filtered query MUST find all 3 older matching rows (previously pushed out by LIMIT 4000!)
  const filtered = await (await callApi(worker, env, '/api/swipes?window=7d&app=orbiflow&buildId=target01&host=github-pages&includeCorpus=1')).json();
  assert.equal(filtered.total, 3);
  assert.equal(filtered.totalSwipes, 3);
  assert.equal(filtered.matchedSwipes, 3);
  assert.equal(filtered.sampledSwipes, 3);
  assert.equal(filtered.rowCap, 4000);
  assert.equal(filtered.capped, false);
  assert.equal(filtered.truncated, false);
  assert.equal(filtered.swipes.length, 3);
  assert.deepEqual(filtered.parentEpisodeIds, targetEpIds);
  assert.equal(filtered.corpus.summary.totalSwipes, 3);
  assert.equal(filtered.corpus.capped, false);

  // Agent report with the same filter agrees 100%
  const agent = await (await callApi(worker, env, '/agent.json?window=7d&app=orbiflow&buildId=target01&host=github-pages')).json();
  assert.equal(agent.kpis.totalEpisodes, 3);
  assert.equal(agent.swipesSummary.totalSwipes, 3);
  assert.equal(agent.swipesSummary.capped, false);

  // Unfiltered query matches 4,253 rows (>4,000 ceiling) -> MUST expose cap/truncation + sample count accurately!
  const cappedRes = await (await callApi(worker, env, '/api/swipes?window=7d&limit=10')).json();
  assert.equal(cappedRes.total, 4253);
  assert.equal(cappedRes.matchedSwipes, 4253);
  assert.equal(cappedRes.sampledSwipes, 4000);
  assert.equal(cappedRes.totalSwipes, 4000);
  assert.equal(cappedRes.rowCap, 4000);
  assert.equal(cappedRes.capped, true);
  assert.equal(cappedRes.truncated, true);
  assert.equal(cappedRes.filtering.capped, true);
  assert.equal(cappedRes.filtering.sampledSwipes, 4000);
  assert.equal(cappedRes.filtering.matchedSwipes, 4253);
  assert.equal(cappedRes.filtering.parentEpisodeCount, 4253);
  assert.equal(cappedRes.filtering.eligibleEpisodeCount, 4253);

  // Paging past 4,000 still reaches the 3 oldest rows accurately
  const deepPage = await (await callApi(worker, env, '/api/swipes?window=7d&offset=4250&limit=10')).json();
  assert.equal(deepPage.swipes.length, 3);
  assert.deepEqual(deepPage.swipes.map((s) => s.episodeId).sort((a, b) => a - b), targetEpIds);
});

// ---------------------------------------------------------------------------
// 4. Orphan, duplicate, and ambiguous legacy app rows
// ---------------------------------------------------------------------------
test('4. Orphan, duplicate, and ambiguous legacy app rows are excluded from filtered results, never inferred from shared GitHub Pages origin, and counted in metadata', async () => {
  const now = 1797123697912;
  const { sqlite, worker, env } = makeTestEnv(now);

  // Unit check: classifyApp & pageOf MUST NOT infer app from shared GitHub Pages origin alone
  assert.equal(isSharedGitHubPagesOrigin('https://yaroslavvb.github.io'), true);
  assert.equal(isSharedGitHubPagesOrigin('https://yaroslavvb.github.io/'), true);
  assert.equal(isSharedGitHubPagesOrigin('https://yaroslavvb.github.io/orbiflow/'), false);
  assert.equal(classifyApp('', 'https://yaroslavvb.github.io', 'github-pages'), '');
  assert.equal(classifyApp('unknown', 'https://yaroslavvb.github.io', 'github-pages'), '');
  assert.equal(classifyApp('orbiflow', 'https://yaroslavvb.github.io', 'github-pages'), 'orbiflow');
  assert.equal(classifyApp('cut', 'https://yaroslavvb.github.io', 'github-pages'), 'cut');
  assert.equal(pageOf({ app: '', origin: 'https://yaroslavvb.github.io' }), 'unknown');

  // 1) Ingest explicit orbiflow episode with 2 distinct swipes
  const rOrbi = await callApi(worker, env, '/api/ingest', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Origin: 'https://yaroslavvb.github.io' },
    body: JSON.stringify({
      ts: now - 50_000,
      episodeStartTs: now - 55_000,
      durationMs: 5000,
      deviceId: 'dev_clean',
      host: 'github-pages',
      app: 'orbiflow',
      buildId: 'b_shared',
      sig: '3333',
      print: 'jets',
      chart: 'disc',
      frames: 120,
      skips: 2,
      swipes: [
        makeSwipePayload({ t: 100, dt: 100, vPeakPx: 1500, skips: 2 }),
        makeSwipePayload({ t: 600, dt: 140, x0: 0.2, y0: 0.5, x1: 0.8, y1: 0.5, dir: 'horiz', vPeakPx: 1700, skips: 0 }),
      ],
    }),
  });
  const orbiId = (await rOrbi.json()).ids[0];

  // 2) Ingest explicit cut episode with 1 swipe
  const rCut = await callApi(worker, env, '/api/ingest', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Origin: 'https://yaroslavvb.github.io' },
    body: JSON.stringify({
      ts: now - 40_000,
      episodeStartTs: now - 45_000,
      durationMs: 5000,
      deviceId: 'dev_clean',
      host: 'github-pages',
      app: 'cut',
      buildId: 'b_shared',
      sig: '3333',
      print: 'jets',
      chart: 'disc',
      frames: 120,
      skips: 1,
      swipes: [makeSwipePayload({ t: 150, dt: 95, vPeakPx: 1200, skips: 1 })],
    }),
  });
  const cutId = (await rCut.json()).ids[0];

  // 3) Ingest untagged legacy payload from shared GitHub Pages origin (NO app field!) -> MUST stay unassignable!
  const rUntagged = await callApi(worker, env, '/api/ingest', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Origin: 'https://yaroslavvb.github.io' },
    body: JSON.stringify({
      ts: now - 30_000,
      episodeStartTs: now - 35_000,
      durationMs: 5000,
      deviceId: 'dev_clean',
      host: 'github-pages',
      buildId: 'b_shared',
      sig: '3333',
      print: 'jets',
      chart: 'disc',
      frames: 120,
      skips: 0,
      swipes: [makeSwipePayload({ t: 200, dt: 80, vPeakPx: 999, skips: 0 })],
    }),
  });
  const untaggedId = (await rUntagged.json()).ids[0];
  const untaggedEp = await (await callApi(worker, env, `/api/episodes/${untaggedId}`)).json();
  assert.equal(untaggedEp.app, '');
  assert.equal(untaggedEp.appAmbiguous, true);
  assert.equal(untaggedEp.page, 'unknown');

  // 4) Insert 3 more legacy ambiguous app rows directly in SQLite ('', NULL, 'unknown'),
  //    PLUS 1 exact duplicate swipe row for orbiId, PLUS 2 orphan swipes (no parent episode)!
  const insEpRaw = sqlite.prepare(`
    INSERT INTO episodes (ts, received_at, episode_start_ts, duration_ms, device_id, host, origin, app, build_id, sig, print, chart, frames, skips)
    VALUES (?, ?, ?, 1000, 'dev_clean', 'github-pages', 'https://yaroslavvb.github.io', ?, 'b_shared', '3333', 'jets', 'disc', 60, 0)
  `);
  const insSwRaw = sqlite.prepare(`
    INSERT INTO swipes (episode_id, ts, device_id, sig, kind, print, chart, op, target, t_rel_ms, dt_ms, coast_ms, x0, y0, x1, y1, dist, path_len, dir, flick, ptr, v_mean, v_peak_px, frames, skips)
    VALUES (?, ?, 'dev_clean', '3333', '', 'jets', 'disc', 'drag', 'pattern', ?, ?, ?, ?, ?, ?, ?, 0.45, 0.46, 'vert', 1, 'touch', 4.09, 1500, 24, ?)
  `);
  for (const [idx, rawApp] of [['', 0], [null, 1], ['unknown', 2]].map((x, i) => [i, x[0]])) {
    const ts = now - 20_000 + idx * 1000;
    const epId = Number(insEpRaw.run(ts, ts, ts - 1000, rawApp).lastInsertRowid);
    insSwRaw.run(epId, ts - 100, 100, 100, 220, 0.4, 0.7, 0.4, 0.25, 0);
  }
  // Exact duplicate of orbiId's first swipe (same kinematics & episode_id, different swipes.id)
  const firstOrbiSwipe = sqlite.prepare('SELECT * FROM swipes WHERE episode_id = ? ORDER BY id ASC LIMIT 1').get(orbiId);
  sqlite.prepare(`
    INSERT INTO swipes (
      episode_id, ts, device_id, sig, kind, print, chart, mode, op, target, t_rel_ms, dt_ms, coast_ms,
      x0, y0, x1, y1, dist, path_len, straightness, angle_deg, dir, flick, ptr, fingers,
      v_mean, v_release, v_peak_px, step_max_px, frames, skips, pops, tier_changes, ghost_max, first_frame_ms, handed_max_ms, surrogate, backfilled
    ) VALUES (
      ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?,
      ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?,
      ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?
    )
  `).run(
    firstOrbiSwipe.episode_id, firstOrbiSwipe.ts, firstOrbiSwipe.device_id, firstOrbiSwipe.sig, firstOrbiSwipe.kind,
    firstOrbiSwipe.print, firstOrbiSwipe.chart, firstOrbiSwipe.mode, firstOrbiSwipe.op, firstOrbiSwipe.target,
    firstOrbiSwipe.t_rel_ms, firstOrbiSwipe.dt_ms, firstOrbiSwipe.coast_ms, firstOrbiSwipe.x0, firstOrbiSwipe.y0,
    firstOrbiSwipe.x1, firstOrbiSwipe.y1, firstOrbiSwipe.dist, firstOrbiSwipe.path_len, firstOrbiSwipe.straightness,
    firstOrbiSwipe.angle_deg, firstOrbiSwipe.dir, firstOrbiSwipe.flick, firstOrbiSwipe.ptr, firstOrbiSwipe.fingers,
    firstOrbiSwipe.v_mean, firstOrbiSwipe.v_release, firstOrbiSwipe.v_peak_px, firstOrbiSwipe.step_max_px,
    firstOrbiSwipe.frames, firstOrbiSwipe.skips, firstOrbiSwipe.pops, firstOrbiSwipe.tier_changes,
    firstOrbiSwipe.ghost_max, firstOrbiSwipe.first_frame_ms, firstOrbiSwipe.handed_max_ms,
    firstOrbiSwipe.surrogate, firstOrbiSwipe.backfilled
  );
  // 2 orphan swipes (non-existent parent episode_ids, as left behind by un-enforced legacy migrations)
  sqlite.exec('PRAGMA foreign_keys = OFF');
  insSwRaw.run(999901, now - 5_000, 100, 100, 220, 0.4, 0.7, 0.4, 0.25, 1);
  insSwRaw.run(999902, now - 4_000, 100, 100, 220, 0.4, 0.7, 0.4, 0.25, 1);
  sqlite.exec('PRAGMA foreign_keys = ON');

  // Query app=orbiflow -> ONLY the 2 unique orbiflow swipes; excludes 2 orphans, 1 duplicate, 4 ambiguous legacy rows, and 1 cut swipe!
  const swOrbi = await (await callApi(worker, env, '/api/swipes?window=7d&app=orbiflow&host=github-pages')).json();
  assert.equal(swOrbi.total, 2);
  assert.equal(swOrbi.totalSwipes, 2);
  assert.deepEqual(swOrbi.parentEpisodeIds, [orbiId]);
  assert.equal(swOrbi.filtering.excludedOrphans, 2);
  assert.equal(swOrbi.filtering.excludedDuplicates, 1);
  assert.equal(swOrbi.filtering.excludedAmbiguousApp, 4);
  assert.equal(swOrbi.filtering.excludedUnassignable, 6);

  // Query app=cut -> ONLY the 1 cut swipe; excludes ALL 4 ambiguous GitHub Pages rows (never guessed as cut!) and 2 orphans!
  const swCut = await (await callApi(worker, env, '/api/swipes?window=7d&app=cut&host=github-pages')).json();
  assert.equal(swCut.total, 1);
  assert.equal(swCut.totalSwipes, 1);
  assert.deepEqual(swCut.parentEpisodeIds, [cutId]);
  assert.equal(swCut.filtering.excludedOrphans, 2);
  assert.equal(swCut.filtering.excludedAmbiguousApp, 4);
  assert.equal(swCut.filtering.excludedUnassignable, 6);

  // Episodes, summary, agent, export all exclude the 4 ambiguous rows and report excludedAmbiguousApp === 4
  const [epOrbi, sumOrbi, agOrbi, expOrbi] = await Promise.all([
    callApi(worker, env, '/api/episodes?window=7d&app=orbiflow&host=github-pages').then((r) => r.json()),
    callApi(worker, env, '/api/summary?window=7d&app=orbiflow&host=github-pages').then((r) => r.json()),
    callApi(worker, env, '/agent.json?window=7d&app=orbiflow&host=github-pages').then((r) => r.json()),
    callApi(worker, env, '/api/export?window=7d&app=orbiflow&host=github-pages&format=json').then((r) => r.json()),
  ]);
  assert.deepEqual(epOrbi.episodes.map((e) => e.id), [orbiId]);
  assert.equal(epOrbi.filtering.excludedAmbiguousApp, 4);
  assert.equal(sumOrbi.kpis.totalEpisodes, 1);
  assert.equal(sumOrbi.filtering.excludedAmbiguousApp, 4);
  assert.equal(agOrbi.kpis.totalEpisodes, 1);
  assert.equal(agOrbi.filtering.excludedAmbiguousApp, 4);
  assert.equal(agOrbi.swipesSummary.totalSwipes, 2);
  assert.equal(agOrbi.swipesSummary.filtering.excludedUnassignable, 6);
  assert.equal(expOrbi.total, 1);
  assert.equal(expOrbi.filtering.excludedAmbiguousApp, 4);

  // Unfiltered reconciliation: swipes(orbiflow) + swipes(cut) + ambiguousAppSwipes === swipes(all) (orphans & dupes excluded)
  const swAll = await (await callApi(worker, env, '/api/swipes?window=7d&host=github-pages')).json();
  assert.equal(swAll.filtering.excludedOrphans, 2);
  assert.equal(swAll.filtering.excludedDuplicates, 1);
  assert.equal(swAll.filtering.ambiguousAppSwipes, 4);
  assert.equal(swOrbi.totalSwipes + swCut.totalSwipes + swAll.filtering.ambiguousAppSwipes, swAll.totalSwipes);
});

// ---------------------------------------------------------------------------
// 5. Cross-endpoint parity + explicit time-window boundary anchoring
// ---------------------------------------------------------------------------
test('5. Cross-endpoint parity & time-window boundary: list, swipes, corpus, summary, agent, and export agree on parent IDs & denominators', async () => {
  const now = 1797123697912;
  const { worker, env } = makeTestEnv(now);

  const bucketFrom = now - 60_000;
  const bucketTo = now - 10_000;

  // 5 episodes testing exact boundary behavior + multi-swipe vs 0-swipe reconciliation:
  //   E1: e.ts = bucketFrom - 1 (just BEFORE inclusive lower bound) -> EXCLUDED everywhere
  //   E2: e.ts = bucketFrom (EXACT inclusive lower bound), 3 distinct swipes -> INCLUDED everywhere
  //   E3: e.ts = bucketFrom + 5000 (inside window), episodeStartTs = bucketFrom - 15000, swipe at t_rel=1000 => s.ts = bucketFrom - 14000 < bucketFrom!
  //       Because time window anchors to parent episode `e.ts`, E3 and its swipe MUST be INCLUDED everywhere!
  //   E4: e.ts = bucketFrom + 10000 (inside window), Play-only (0 swipes) -> INCLUDED in episode denominator, 0 swipes!
  //   E5: e.ts = bucketTo (EXACT exclusive upper bound `<`) -> EXCLUDED everywhere
  const ing = await callApi(worker, env, '/api/ingest', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      episodes: [
        {
          ts: bucketFrom - 1,
          episodeStartTs: bucketFrom - 5000,
          durationMs: 4999,
          deviceId: 'dev_par',
          host: 'github-pages',
          app: 'orbiflow',
          buildId: 'par0001',
          sig: '*237',
          print: 'clocks',
          chart: 'uhp',
          frames: 100,
          skips: 1,
          swipes: [makeSwipePayload({ t: 100 })],
        },
        {
          ts: bucketFrom,
          episodeStartTs: bucketFrom - 3000,
          durationMs: 3000,
          deviceId: 'dev_par',
          host: 'github-pages',
          app: 'orbiflow',
          buildId: 'par0001',
          sig: '*237',
          print: 'clocks',
          chart: 'uhp',
          frames: 120,
          skips: 3,
          swipes: [
            makeSwipePayload({ t: 100, dt: 80 }),
            makeSwipePayload({ t: 500, dt: 110, x0: 0.2, x1: 0.7, dir: 'horiz' }),
            makeSwipePayload({ t: 900, dt: 130, x0: 0.7, y0: 0.2, x1: 0.3, y1: 0.8, dir: 'diag' }),
          ],
        },
        {
          ts: bucketFrom + 5_000,
          episodeStartTs: bucketFrom - 15_000,
          durationMs: 20_000,
          deviceId: 'dev_par',
          host: 'github-pages',
          app: 'orbiflow',
          buildId: 'par0001',
          sig: '*237',
          print: 'clocks',
          chart: 'uhp',
          frames: 240,
          skips: 2,
          swipes: [
            // s.ts = episodeStartTs + 1000 = bucketFrom - 14000 (< bucketFrom!), while parent e.ts is inside [bucketFrom, bucketTo)
            makeSwipePayload({ t: 1000, dt: 120, vPeakPx: 2222 }),
          ],
        },
        {
          ts: bucketFrom + 10_000,
          episodeStartTs: bucketFrom + 7_000,
          durationMs: 3_000,
          deviceId: 'dev_par',
          host: 'github-pages',
          app: 'orbiflow',
          buildId: 'par0001',
          sig: '*237',
          print: 'clocks',
          chart: 'uhp',
          playing: true,
          frames: 180,
          skips: 0,
          actions: ['play'],
        },
        {
          ts: bucketTo,
          episodeStartTs: bucketTo - 2000,
          durationMs: 2000,
          deviceId: 'dev_par',
          host: 'github-pages',
          app: 'orbiflow',
          buildId: 'par0001',
          sig: '*237',
          print: 'clocks',
          chart: 'uhp',
          frames: 100,
          skips: 4,
          swipes: [makeSwipePayload({ t: 100 })],
        },
      ],
    }),
  });
  const ids = (await ing.json()).ids;
  const [, idE2, idE3, idE4] = ids;

  const qs = `app=orbiflow&buildId=par0001&host=github-pages&bucketFrom=${bucketFrom}&bucketTo=${bucketTo}`;
  const [epList, swList, swCorpus, summary, agentJson, agentMd, expJson, expCsv] = await Promise.all([
    callApi(worker, env, `/api/episodes?${qs}`).then((r) => r.json()),
    callApi(worker, env, `/api/swipes?${qs}&includeCorpus=1`).then((r) => r.json()),
    callApi(worker, env, `/api/swipes/corpus?${qs}`).then((r) => r.json()),
    callApi(worker, env, `/api/summary?${qs}`).then((r) => r.json()),
    callApi(worker, env, `/agent.json?${qs}`).then((r) => r.json()),
    callApi(worker, env, `/agent.md?${qs}`).then((r) => r.text()),
    callApi(worker, env, `/api/export?${qs}&format=json`).then((r) => r.json()),
    callApi(worker, env, `/api/export?${qs}&format=csv`).then((r) => r.text()),
  ]);

  const expectedEpIds = [idE2, idE3, idE4];
  const epIdsFromList = epList.episodes.map((e) => e.id).sort((a, b) => a - b);
  const epIdsFromExport = expJson.episodes.map((e) => e.id).sort((a, b) => a - b);
  const csvDataLines = expCsv.trim().split('\n').slice(1);
  const epIdsFromCsv = csvDataLines.map((line) => Number(line.split(',')[0])).sort((a, b) => a - b);

  // Identical parent episode IDs and denominator across ALL endpoints
  assert.deepEqual(epIdsFromList, expectedEpIds);
  assert.deepEqual(epIdsFromExport, expectedEpIds);
  assert.deepEqual(epIdsFromCsv, expectedEpIds);
  assert.equal(epList.total, 3);
  assert.equal(summary.kpis.totalEpisodes, 3);
  assert.equal(agentJson.kpis.totalEpisodes, 3);
  assert.equal(expJson.total, 3);
  assert.equal(expJson.summary.kpis.totalEpisodes, 3);

  // Swipes endpoint & agent report select exact matching swipes (3 from E2 + 1 boundary swipe from E3 = 4 swipes)
  assert.equal(swList.timeAnchor, 'episode_ts');
  assert.equal(swList.total, 4);
  assert.equal(swList.totalSwipes, 4);
  assert.equal(swCorpus.summary.totalSwipes, 4);
  assert.equal(agentJson.swipesSummary.totalSwipes, 4);
  assert.deepEqual(swList.parentEpisodeIds, [idE2, idE3]);
  assert.deepEqual(agentJson.swipesSummary.parentEpisodeIds, [idE2, idE3]);

  // Verify the boundary swipe from E3 (whose own s.ts < bucketFrom) WAS included because parent e.ts is in [bucketFrom, bucketTo)
  const e3Swipe = swList.swipes.find((s) => s.episodeId === idE3);
  assert.ok(e3Swipe, 'swipe from boundary episode E3 must be included under episode_ts anchor');
  assert.ok(e3Swipe.ts < bucketFrom, 'swipe timestamp itself precedes bucketFrom');
  assert.equal(e3Swipe.episodeTs, bucketFrom + 5_000);

  // Multi-swipe-per-episode + 0-swipe denominator explanation
  assert.equal(swList.filtering.eligibleEpisodeCount, 3);
  assert.equal(swList.filtering.parentEpisodeCount, 2);
  assert.equal(swList.filtering.multiSwipeEpisodes, 1);
  assert.equal(swList.filtering.maxSwipesPerEpisode, 3);
  assert.equal(swList.filtering.swipesPerMatchedEpisode, 2);
  assert.match(swList.filtering.denominatorNote, /4 swipes across 2 parent episodes/);
  assert.match(swList.filtering.denominatorNote, /1 episode with multiple swipes/);
  assert.match(swList.filtering.denominatorNote, /3 eligible parent episodes total/);
  assert.match(agentMd, /4 matched across 2 parent ep\(s\)/);
});

// ---------------------------------------------------------------------------
// 6. Cache key isolation across app, buildId, host, device, window, metricVersion
// ---------------------------------------------------------------------------
test('6. Cache key isolation: memCache and D1 cache_snapshots never bleed across app, buildId, host, device, window, or metricVersion', async () => {
  const now = 1797123697912;
  const sqlite = new DatabaseSync(':memory:');
  sqlite.exec(SCHEMA_SQL);
  const baseDb = createD1Adapter(sqlite);

  let heavyReads = 0;
  const meteredDb = {
    prepare(sql) {
      const wrap = (stmt) => ({
        bind(...args) { return wrap(stmt.bind(...args)); },
        run: () => stmt.run(),
        first(col) {
          if (/\bFROM\s+(episodes|swipes)\b/i.test(sql) && !/MAX\(id\)/i.test(sql)) heavyReads++;
          return stmt.first(col);
        },
        all() {
          if (/\bFROM\s+(episodes|swipes)\b/i.test(sql)) heavyReads++;
          return stmt.all();
        },
      });
      return wrap(baseDb.prepare(sql));
    },
    batch: baseDb.batch,
    exec: baseDb.exec,
  };

  // Two isolates sharing D1 (tests both memCache AND cross-isolate D1 cache_snapshots)
  const isoA = createWorkerHandler({ now: () => now, cacheTtlMs: 60_000 });
  const isoB = createWorkerHandler({ now: () => now, cacheTtlMs: 60_000 });
  const env = { DB: meteredDb, WRITE_KEY_SHA256: TEST_WRITE_KEY_SHA256 };

  // Seed 6 distinct cohorts differing along each cache-key axis:
  //   (orbiflow vs cut), (b1 vs b2), (github-pages vs spacesheep), (dev_a vs dev_b), (30m ago vs 2d ago), (mv=1 vs mv=2)
  await callApi(isoA, env, '/api/ingest', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      episodes: [
        { ts: now - 10 * 60_000, deviceId: 'dev_a', host: 'github-pages', app: 'orbiflow', buildId: 'b1', sig: '3333', print: 'jets', chart: 'disc', frames: 60, skips: 1, metricVersion: 2, swipes: [makeSwipePayload({ vPeakPx: 1111 })] },
        { ts: now - 10 * 60_000, deviceId: 'dev_a', host: 'github-pages', app: 'cut', buildId: 'b1', sig: '3333', print: 'jets', chart: 'disc', frames: 60, skips: 2, metricVersion: 2, swipes: [makeSwipePayload({ vPeakPx: 2222 })] },
        { ts: now - 10 * 60_000, deviceId: 'dev_a', host: 'github-pages', app: 'orbiflow', buildId: 'b2', sig: '3333', print: 'jets', chart: 'disc', frames: 60, skips: 3, metricVersion: 2, swipes: [makeSwipePayload({ vPeakPx: 3333 })] },
        { ts: now - 10 * 60_000, deviceId: 'dev_a', host: 'spacesheep', app: 'orbiflow', buildId: 'b1', sig: '3333', print: 'jets', chart: 'disc', frames: 60, skips: 4, metricVersion: 2, swipes: [makeSwipePayload({ vPeakPx: 4444 })] },
        { ts: now - 10 * 60_000, deviceId: 'dev_b', host: 'github-pages', app: 'orbiflow', buildId: 'b1', sig: '3333', print: 'jets', chart: 'disc', frames: 60, skips: 5, metricVersion: 2, swipes: [makeSwipePayload({ vPeakPx: 5555 })] },
        { ts: now - 10 * 60_000, deviceId: 'dev_a', host: 'github-pages', app: 'orbiflow', buildId: 'b1', sig: '3333', print: 'jets', chart: 'disc', frames: 60, skips: 6, swipes: [makeSwipePayload({ vPeakPx: 6666 })] }, // legacy v1
        { ts: now - 2 * 86400_000, deviceId: 'dev_a', host: 'github-pages', app: 'orbiflow', buildId: 'b1', sig: '3333', print: 'jets', chart: 'disc', frames: 60, skips: 7, metricVersion: 2, swipes: [makeSwipePayload({ vPeakPx: 7777 })] }, // outside 1h, inside 7d
      ],
    }),
  });

  const baseQ = 'app=orbiflow&buildId=b1&host=github-pages&device=dev_a&window=1h&metricVersion=2';
  const variants = [
    { label: 'base', qs: baseQ, wantSkips: 1, wantPeak: 1111 },
    { label: 'diff app', qs: 'app=cut&buildId=b1&host=github-pages&device=dev_a&window=1h&metricVersion=2', wantSkips: 2, wantPeak: 2222 },
    { label: 'diff buildId', qs: 'app=orbiflow&buildId=b2&host=github-pages&device=dev_a&window=1h&metricVersion=2', wantSkips: 3, wantPeak: 3333 },
    { label: 'diff host', qs: 'app=orbiflow&buildId=b1&host=spacesheep&device=dev_a&window=1h&metricVersion=2', wantSkips: 4, wantPeak: 4444 },
    { label: 'diff device', qs: 'app=orbiflow&buildId=b1&host=github-pages&device=dev_b&window=1h&metricVersion=2', wantSkips: 5, wantPeak: 5555 },
    { label: 'diff metricVersion=1', qs: 'app=orbiflow&buildId=b1&host=github-pages&device=dev_a&window=1h&metricVersion=1', wantSkips: 6, wantPeak: 6666 },
    { label: 'diff window=7d', qs: 'app=orbiflow&buildId=b1&host=github-pages&device=dev_a&window=7d&metricVersion=2', wantSkips: 8, wantPeak: 7777 },
  ];

  // Warm cache on isoA for every variant across /api/swipes, /api/summary, /api/episodes, /agent.json
  for (const v of variants) {
    const sw = await (await callApi(isoA, env, `/api/swipes?${v.qs}`)).json();
    const sum = await (await callApi(isoA, env, `/api/summary?${v.qs}`)).json();
    const ag = await (await callApi(isoA, env, `/agent.json?${v.qs}`)).json();
    assert.equal(sum.kpis.totalSkips, v.wantSkips, `summary ${v.label}`);
    assert.equal(ag.kpis.totalSkips, v.wantSkips, `agent ${v.label}`);
    assert.equal(sw.quantiles.vPeakPx.max, v.wantPeak, `swipes ${v.label}`);
    assert.equal(ag.swipesSummary.quantiles.vPeakPx.max, v.wantPeak, `agent swipes ${v.label}`);
  }

  // Repeat reads on BOTH isoA (memCache) and isoB (D1 cache_snapshots) hit cache with 0 heavy reads and ZERO cross-bleed!
  heavyReads = 0;
  for (const v of variants) {
    const swA = await (await callApi(isoA, env, `/api/swipes?${v.qs}`)).json();
    const swB = await (await callApi(isoB, env, `/api/swipes?${v.qs}`)).json();
    const sumB = await (await callApi(isoB, env, `/api/summary?${v.qs}`)).json();
    assert.equal(swA.quantiles.vPeakPx.max, v.wantPeak, `memCache swipes ${v.label}`);
    assert.equal(swB.quantiles.vPeakPx.max, v.wantPeak, `D1 snapshot swipes ${v.label}`);
    assert.equal(sumB.kpis.totalSkips, v.wantSkips, `D1 snapshot summary ${v.label}`);
  }
  assert.equal(heavyReads, 0, 'cached reads across distinct keys must reuse snapshots without scanning episodes/swipes');

  // Synonym telemetryVersion=2 reuses metricVersion=2 cache cleanly and does not bleed into metricVersion=1
  heavyReads = 0;
  const tvAlias = await (await callApi(isoB, env, '/api/swipes?app=orbiflow&buildId=b1&host=github-pages&device=dev_a&window=1h&telemetryVersion=2')).json();
  assert.equal(tvAlias.quantiles.vPeakPx.max, 1111);
  assert.equal(heavyReads, 0, 'telemetryVersion=2 should normalize to the same cache key as metricVersion=2');
});

// ---------------------------------------------------------------------------
// 7. Tolerant versioned ingest + blank-probe / anomaly metric-version safety
// ---------------------------------------------------------------------------
test('7. Tolerant versioned ingest (E1/E2/E3) & blank-probe metric-version safety preserve raw legacy rows while preventing cumulative inflation', async () => {
  const now = 1797123697912;
  const { sqlite, worker, env } = makeTestEnv(now);

  // Reconstruct the field-evidence historical blank-probe scenario from the repair guide:
  //   - 33 legacy v1 rows with direct anomaly_count > 0:
  //       * 10 of them carry cumulative blank_frames = 37
  //       * 1 carries blank_frames = 31, 1 carries blank_frames = 4
  //       * 21 carry blank_frames = 0
  //   - 76 legacy v1 rows with anomaly_count = 0 and cumulative blank_frames = 37 (including 17 zero-frame rows)
  //   => 86 rows carry 37, plus 31 + 4 => legacy raw sum = 86*37 + 31 + 4 = 3,217!
  //   => Under the old OR predicate, 33 + 76 = 109 anomaly episodes (76 ambiguous!).
  sqlite.exec('BEGIN');
  sqlite.prepare(`
    INSERT INTO devices (device_id, auto_name, device_class, os, browser, last_ip, first_seen, last_seen, episode_count)
    VALUES ('dev_hist', 'iPad Chrome 159', 'tablet', 'iPadOS', 'Chrome', '198.51.100.18', ?, ?, 109)
  `).run(now - 3600_000, now);

  const insHist = sqlite.prepare(`
    INSERT INTO episodes (
      ts, received_at, episode_start_ts, duration_ms, device_id, device_name, host, origin, app, build_id,
      sig, kind, print, chart, frames, skips, blank_frames, anomaly_count, anomalies_json, diagnostics_json, device_json
    ) VALUES (?, ?, ?, 1000, 'dev_hist', 'iPad Chrome 159', 'github-pages', 'https://yaroslavvb.github.io', 'orbiflow', '18d7f19',
      '*237', 'H', 'clocks', 'uhp', ?, 1, ?, ?, ?, '{}', '{"ip":"198.51.100.18","loc":"Portland, OR, US"}')
  `);

  let seq = 0;
  for (let i = 0; i < 33; i++) {
    seq++;
    const ts = now - 600_000 + seq * 1000;
    const bf = i < 10 ? 37 : (i === 10 ? 31 : (i === 11 ? 4 : 0));
    insHist.run(ts, ts, ts - 1000, 120, bf, 1, '[{"tRelMs":100,"kind":"severe-ghosting"}]');
  }
  for (let i = 0; i < 76; i++) {
    seq++;
    const ts = now - 600_000 + seq * 1000;
    const frames = i < 17 ? 0 : 120;
    insHist.run(ts, ts, ts - 1000, frames, 37, 0, '[]');
  }
  sqlite.exec('COMMIT');

  // Ingest 2 new versioned (metricVersion: 2 / telemetryVersion: 2) episodes with E1/E2/E3 fields!
  const v2EpA = {
    ts: now - 20_000,
    episodeStartTs: now - 25_000,
    durationMs: 5000,
    deviceId: 'dev_hist',
    host: 'github-pages',
    origin: 'https://yaroslavvb.github.io',
    app: 'orbiflow',
    buildId: 'v2build',
    metricVersion: 2,
    sealId: 'seal_ep_a_001',
    episodeSeq: 1,
    resetGeneration: 0,
    cursorRange: { skips: { from: 0, to: 4, gen: 0 }, blanks: { from: 0, to: 2, gen: 0 } },
    sig: '*237',
    kind: 'H',
    print: 'clocks',
    chart: 'uhp',
    frames: 300,
    skips: 4,
    causeCounts: { 'work-overrun': 2, handover: 1, unknown: 1 },
    lostRefreshes: 6,
    blankFrames: 2,
    anomalyCount: 0,
    firstInteractionMs: null,
    firstDraw: {
      inputToDrawMs: null,
      inputToHandoffMs: null,
      inputToShownMs: null,
      reason: 'no-draw-before-flush',
    },
    skipEvents: [
      {
        tRelMs: 250,
        eventId: 101,
        primaryCause: 'work-overrun',
        cause: 'work-overrun',
        signals: ['work-overrun', 'late'],
        workMs: 20.16,
        budgetMs: 16.67,
        observer: 'handover',
        handedMs: 2.04,
        refreshes: 2,
      },
      {
        tRelMs: 410,
        eventId: 102,
        primaryCause: 'unknown',
        cause: 'unknown',
        observer: 'clock',
        missingFields: ['handoverMs', 'workMs'],
        refreshes: 1,
      },
    ],
    swipes: [
      makeSwipePayload({ t: 120, firstFrameMs: null, skips: 2 }),
    ],
  };

  const v2EpB = {
    ts: now - 10_000,
    episodeStartTs: now - 14_000,
    durationMs: 4000,
    deviceId: 'dev_hist',
    host: 'github-pages',
    origin: 'https://yaroslavvb.github.io',
    app: 'orbiflow',
    buildId: 'v2build',
    telemetryVersion: 2, // synonym for metricVersion!
    sig: '*237',
    kind: 'H',
    print: 'clocks',
    chart: 'uhp',
    frames: 240,
    skips: 1,
    causeCounts: { unknown: 1 },
    lostRefreshes: 1,
    blankProbes: 1, // tolerant alias for blankFrames!
    anomalyCount: 0,
    firstInteractionMs: 0, // genuine measured zero!
    firstDraw: {
      inputToDrawMs: 0,
      inputToHandoffMs: 4.2,
      inputToShownMs: 11.5,
      firstEventLatencyMs: 10.0,
      lastEventLatencyMs: 2.0,
    },
    swipes: [
      makeSwipePayload({ t: 100, firstFrameMs: 0, skips: 1 }), // genuine 0
      makeSwipePayload({ t: 500, x0: 0.2, x1: 0.7, dir: 'horiz', firstFrameMs: '', skips: 0 }), // empty string -> null (NOT 0!)
    ],
  };

  const ing1 = await (await callApi(worker, env, '/api/ingest', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'CF-Connecting-IP': '198.51.100.18' },
    body: JSON.stringify({ episodes: [v2EpA, v2EpB] }),
  })).json();
  assert.equal(ing1.ok, true);
  assert.equal(ing1.inserted, 2);
  const [idV2A, idV2B] = ing1.ids;

  // Retrying transport with the SAME immutable sealId deduplicates idempotently
  const retry = await (await callApi(worker, env, '/api/ingest', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(v2EpA),
  })).json();
  assert.equal(retry.ok, true);
  assert.equal(retry.inserted, 0);
  assert.equal(retry.deduplicated, 1);

  // Verify raw stored legacy records were NEVER mutated!
  const rawLegacySum = sqlite.prepare("SELECT SUM(blank_frames) AS s, COUNT(*) AS c FROM episodes WHERE build_id = '18d7f19'").get();
  assert.equal(rawLegacySum.c, 109);
  assert.equal(rawLegacySum.s, 3217);

  // Verify versioned fields survive ingest -> episode detail -> markdown -> swipes
  const detA = await (await callApi(worker, env, `/api/episodes/${idV2A}`)).json();
  assert.equal(detA.metricVersion, 2);
  assert.equal(detA.blankFramesMode, 'window-delta');
  assert.deepEqual(detA.causes, { 'work-overrun': 2, handover: 1, unknown: 1 });
  assert.deepEqual(detA.causeCounts, { 'work-overrun': 2, handover: 1, unknown: 1 });
  assert.equal(Object.values(detA.causeCounts).reduce((a, b) => a + b, 0), detA.skips);
  assert.equal(detA.lostRefreshes, 6);
  assert.equal(detA.firstInteractionMs, null);
  assert.equal(detA.firstDraw.inputToDrawMs, null);
  assert.equal(detA.firstDraw.inputToHandoffMs, null);
  assert.equal(detA.firstDraw.inputToShownMs, null);
  assert.equal(detA.firstDraw.reason, 'no-draw-before-flush');
  assert.equal(detA.skipEvents[0].eventId, 101);
  assert.equal(detA.skipEvents[0].primaryCause, 'work-overrun');
  assert.deepEqual(detA.skipEvents[0].signals, ['work-overrun', 'late']);
  assert.equal(detA.skipEvents[0].workMs, 20.16);
  assert.equal(detA.skipEvents[0].budgetMs, 16.67);
  assert.equal(detA.skipEvents[1].primaryCause, 'unknown');
  assert.deepEqual(detA.skipEvents[1].missingFields, ['handoverMs', 'workMs']);
  assert.equal(detA.clientIp, '198.51.100.18', 'IP fields must stay intact per AGENTS.md');
  assert.equal(detA.reproUrls.githubPages, `https://yaroslavvb.github.io/orbiflow/#repro=${idV2A}`, 'app=orbiflow link intact');

  const detB = await (await callApi(worker, env, `/api/episodes/${idV2B}`)).json();
  assert.equal(detB.metricVersion, 2);
  assert.equal(detB.blankFrames, 1);
  assert.equal(detB.firstInteractionMs, 0);
  assert.strictEqual(detB.firstDraw.inputToDrawMs, 0);
  assert.equal(detB.firstDraw.inputToHandoffMs, 4.2);
  assert.equal(detB.firstDraw.inputToShownMs, 11.5);
  assert.equal(detB.firstDraw.firstEventLatencyMs, 10);
  assert.equal(detB.firstDraw.lastEventLatencyMs, 2);

  // Swipes preserve null vs genuine 0 for firstFrameMs
  const swV2 = await (await callApi(worker, env, '/api/swipes?window=7d&metricVersion=2')).json();
  assert.equal(swV2.totalSwipes, 3);
  const swForA = swV2.swipes.find((s) => s.episodeId === idV2A);
  const swForB = swV2.swipes.filter((s) => s.episodeId === idV2B);
  assert.strictEqual(swForA.firstFrameMs, null);
  assert.ok(swForB.some((s) => s.firstFrameMs === 0), 'genuine 0ms firstFrameMs preserved');
  assert.ok(swForB.some((s) => s.firstFrameMs === null), 'empty string firstFrameMs becomes null, NOT 0');

  // Summary & JS reference & agent.json & agent.md: metric-version-safe blank probes & anomalies
  const sqlSum = await (await callApi(worker, env, '/api/summary?window=7d')).json();
  const epRows = sqlite.prepare('SELECT * FROM episodes ORDER BY ts ASC, id ASC').all();
  const devRows = sqlite.prepare('SELECT * FROM devices ORDER BY last_seen DESC').all();
  const refSum = buildSummary({
    window: '7d',
    windowStartTs: now - 7 * 86400_000,
    windowEndTs: now,
    episodeRows: epRows,
    noDeviceEpisodeRows: epRows,
    noBuildEpisodeRows: epRows,
    deviceRows: devRows,
  });
  assert.deepEqual(sqlSum.kpis, refSum.kpis, 'SQL and JS summary KPIs must match identically');

  // Legacy cumulative blankFrames (3,217) MUST NOT inflate totalBlankFrames (which is strictly v2 delta = 2 + 1 = 3)!
  assert.equal(sqlSum.kpis.totalBlankFrames, 3);
  assert.equal(sqlSum.kpis.legacyBlankFrameRows, 88);
  assert.equal(sqlSum.kpis.legacyBlankFramesRawSum, 3217);
  assert.equal(sqlSum.kpis.legacyBlankFramesMax, 37);

  // Ambiguous legacy blank-only rows (76) MUST NOT inflate anomalyEpisodes (33 direct + 2 v2 delta = 35, NOT 111)!
  assert.equal(sqlSum.kpis.directAnomalyEpisodes, 33);
  assert.equal(sqlSum.kpis.ambiguousBlankAnomalyEpisodes, 76);
  assert.equal(sqlSum.kpis.anomalyEpisodes, 35);
  assert.deepEqual(sqlSum.kpis.metricVersions, { '1': 109, '2': 2 });

  // ?onlyAnomalies=1 agrees with anomalyEpisodes (35, excluding the 76 ambiguous legacy blank-only rows)
  const anomList = await (await callApi(worker, env, '/api/episodes?window=7d&onlyAnomalies=1&limit=200')).json();
  assert.equal(anomList.total, 35);

  // ?metricVersion=1 and ?metricVersion=2 filter cleanly across episodes, summary, swipes, and agent
  const v1Only = await (await callApi(worker, env, '/api/summary?window=7d&metricVersion=1')).json();
  assert.equal(v1Only.kpis.totalEpisodes, 109);
  assert.equal(v1Only.kpis.totalBlankFrames, 0);
  assert.equal(v1Only.kpis.legacyBlankFramesRawSum, 3217);
  assert.equal(v1Only.kpis.ambiguousBlankAnomalyEpisodes, 76);

  const v2Only = await (await callApi(worker, env, '/api/summary?window=7d&metricVersion=2')).json();
  assert.equal(v2Only.kpis.totalEpisodes, 2);
  assert.equal(v2Only.kpis.totalBlankFrames, 3);
  assert.equal(v2Only.kpis.legacyBlankFrameRows, 0);
  assert.equal(v2Only.kpis.ambiguousBlankAnomalyEpisodes, 0);

  // Agent JSON & Markdown surface the metric-version caveat cleanly
  const agJson = await (await callApi(worker, env, '/agent.json?window=7d')).json();
  assert.equal(agJson.kpis.totalBlankFrames, 3);
  assert.equal(agJson.kpis.legacyBlankFramesRawSum, 3217);
  assert.equal(agJson.kpis.ambiguousBlankAnomalyEpisodes, 76);
  const agMd = await (await callApi(worker, env, '/agent.md?window=7d')).text();
  assert.match(agMd, /3 delta blank probes/);
  assert.match(agMd, /legacy v1 blank_frames: 88 ops \(raw sum 3217, 76 blank-only ambiguous; excluded from delta totals\)/);

  // WRITE_KEY_SHA256 write protection remains intact
  const unauthedDel = await callApi(worker, env, '/api/episodes?confirm=1', { method: 'DELETE', keyed: false });
  assert.equal(unauthedDel.status, 401);
});

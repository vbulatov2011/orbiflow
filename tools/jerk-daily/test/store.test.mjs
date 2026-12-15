// Tests for lib/store.mjs, offline: a fake worker answers /api/usage, /api/health and /api/export the way the real one
// does (bucketFrom is ts >= ?, bucketTo is ts < ?, sort=ts is newest first), from the synthetic rows of
// fixtures/store-rows.json; each test has its own data folder under the system's temp folder.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { appendFileSync, existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, unlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadConfig, dayBounds } from '../lib/day.mjs';
import { slim } from '../lib/telemetry.mjs';
import {
  syncStore, readRange, seedStore, storeStatus, readBudget, readCursor, scrubRow, storeDir, storeDayFile,
  DEFAULT_MAX_READ_SHARE, DEFAULT_PAGES_PAST_SHARE, DEFAULT_OVERLAP_MIN, DEFAULT_BACKFILL_DAYS, SCRUBBED_FIELDS,
} from '../lib/store.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, '..');
const baseConfig = loadConfig(join(ROOT, 'config.json'), join(ROOT, 'fixtures', 'no-such-private-config.json'));
const fixture = JSON.parse(readFileSync(join(ROOT, 'fixtures', 'store-rows.json'), 'utf8'));
const ROWS = fixture.episodes; // newest first
const byId = (id) => ROWS.find((r) => r.id === id);
const ts = (id) => byId(id).ts;
const NOW = ts(521) + 5 * 60000;
const SINCE = ts(501) - 3600000;
const MIN = 60000;

function setup(telemetry = {}) {
  const dir = mkdtempSync(join(tmpdir(), 'jerk-store-'));
  const config = { ...baseConfig, dataDir: dir, telemetry: { ...baseConfig.telemetry, ...telemetry } };
  return { dir, config, done: () => rmSync(dir, { recursive: true, force: true }) };
}

const usageOf = (share) => ({
  dayUtc: '2026-12-10', resetsAtUtc: '2026-12-11T00:00:00.000Z', updatedAt: 0,
  limits: { rowsReadDaily: 5000000, rowsWrittenDaily: 100000 },
  today: { rowsRead: Math.round(share * 5000000), rowsWritten: 10 },
  pct: { rowsRead: Math.round(share * 10000) / 100 },
});

// The worker, as far as the store sees it. `rows` is a function so a test can add rows between syncs. `exportScript`
// plays failures (or nothing: null) for the export calls in order; `ignoreTo` and `ascending` make it misbehave.
function fakeWorker(rows, { usage = usageOf(0.1), usageStatus = 200, health = null, healthStatus = 200, exportScript = [], ignoreTo = false, ascending = false } = {}) {
  const calls = [];
  const answer = (status, body) => ({
    status, ok: status >= 200 && status < 300, statusText: status === 200 ? 'OK' : 'Error',
    text: async () => (typeof body === 'string' ? body : JSON.stringify(body)), headers: { get: () => null },
  });
  const fetchImpl = async (url, init = {}) => {
    calls.push({ url, headers: init.headers || {} });
    const u = new URL(url);
    if (u.pathname === '/api/usage') return usageStatus === 200 ? answer(200, usage) : answer(usageStatus, 'no');
    if (u.pathname === '/api/health') return healthStatus === 200 ? answer(200, { ok: true, cfUsage: health ?? usage }) : answer(healthStatus, 'no');
    if (u.pathname !== '/api/export') return answer(404, 'Not found');
    const step = exportScript.shift();
    if (step?.status) return answer(step.status, step.body || '');
    const p = u.searchParams;
    const from = p.has('bucketFrom') ? Number(p.get('bucketFrom')) : -Infinity;
    const to = p.has('bucketTo') && !ignoreTo ? Number(p.get('bucketTo')) : Infinity;
    const list = rows().filter((r) => r.ts >= from && r.ts < to)
      .sort((a, b) => (ascending ? (a.ts - b.ts) || (a.id - b.id) : (b.ts - a.ts) || (b.id - a.id)));
    const limit = Number(p.get('limit')) || 100, offset = Number(p.get('offset')) || 0;
    const page = list.slice(offset, offset + limit);
    return answer(200, { exportedAt: 0, total: page.length, episodes: page });
  };
  const exportCalls = () => calls.filter((c) => new URL(c.url).pathname === '/api/export').map((c) => Object.fromEntries(new URL(c.url).searchParams));
  return { fetchImpl, calls, exportCalls };
}
const noWait = async () => {};
const lines = (file) => readFileSync(file, 'utf8').split('\n').filter(Boolean);
const storedIds = (config) => readRange({ config, fromMs: 0, toMs: 4e12 }).map((r) => r.id);

// ---------------------------------------------------------------------------------------------------------------
// syncStore

test('syncStore into an empty store: from sinceMs, paged down by bucketTo, never by offset; filed by day; no addresses', async () => {
  const { config, done } = setup({ pageSize: 6 });
  try {
    const w = fakeWorker(() => ROWS);
    const said = [];
    const r = await syncStore({ config, fetchImpl: w.fetchImpl, now: () => NOW, sinceMs: SINCE, sleepImpl: noWait, log: (s) => said.push(s) });
    assert.deepEqual([r.fetched, r.pages, r.seen, r.skipped, r.readShare], [20, 4, 23, null, 0.1]);
    assert.deepEqual([r.fromTs, r.cursorTs, r.coveredFrom], [SINCE, ts(521), SINCE]);
    assert.deepEqual(r.days, ['2026-12-08', '2026-12-09', '2026-12-10']);
    assert.equal(new URL(w.calls[0].url).pathname, '/api/usage', 'the budget first');
    assert.equal(w.calls[0].headers['User-Agent'], config.telemetry.userAgent);
    const ex = w.exportCalls();
    // 20 rows, newest first in pages of 6: 521–516, 516–510, 510–505, 505–501 (each page asks again for its last ms)
    assert.deepEqual(ex.map((p) => p.bucketTo === undefined ? null : Number(p.bucketTo)), [null, ts(516) + 1, ts(510) + 1, ts(505) + 1]);
    for (const p of ex) {
      assert.equal(p.offset, undefined, 'never an offset');
      assert.deepEqual([p.format, p.window, p.sort, Number(p.bucketFrom), p.limit], ['json', 'all', 'ts', SINCE, '6']);
    }
    assert.deepEqual(readdirSync(storeDir(config)).sort(), ['2026-12-08.jsonl', '2026-12-09.jsonl', '2026-12-10.jsonl', 'cursor.json']);
    assert.deepEqual(lines(storeDayFile(config, '2026-12-08')).map((l) => JSON.parse(l).id).sort(), [501, 502, 503], 'before 03:00 is the day before');
    assert.equal(lines(storeDayFile(config, '2026-12-09')).length, 10, '03:00 itself belongs to the day');
    for (const f of ['2026-12-08', '2026-12-09', '2026-12-10']) {
      const text = readFileSync(storeDayFile(config, f), 'utf8');
      assert.doesNotMatch(text, /clientIp|clientLocation|"ip"|"loc"|"location"|redacted-test-address|Testville/);
      for (const l of lines(storeDayFile(config, f))) assert.match(l, /^\{"id":\d+,"ts":\d+,/, 'id and ts first');
    }
    const c = readCursor(config);
    assert.deepEqual(c, { lastTs: ts(521), idsAtLastTs: ['521'], coveredFrom: SINCE, syncedAt: NOW });
    assert.ok(said.some((s) => /read budget at 10%/.test(s)));
    assert.ok(said.some((s) => /20 new rows in 4 pages/.test(s)));
  } finally { done(); }
});

test('syncStore again: only the overlap before the newest row; a late row inside 90 min is caught, one older is not', async () => {
  const { config, done } = setup();
  try {
    let rows = [...ROWS];
    const w = fakeWorker(() => rows);
    await syncStore({ config, fetchImpl: w.fetchImpl, now: NOW, sinceMs: SINCE, sleepImpl: noWait });
    const at = (id, t) => ({ ...byId(521), id, ts: t, receivedAt: NOW + MIN });
    // 100 min late is outside the 90-min overlap; 81.4 min late (Pixel 10 #13098) and 5 min after are caught
    rows = [at(522, ts(521) - 100 * MIN), at(523, ts(521) - 81 * MIN), at(524, ts(521) + 5 * MIN), ...rows];
    const before = w.exportCalls().length;
    const r = await syncStore({ config, fetchImpl: w.fetchImpl, now: NOW + 10 * MIN, sleepImpl: noWait });
    const ex = w.exportCalls().slice(before);
    assert.equal(ex.length, 1);
    assert.equal(DEFAULT_OVERLAP_MIN, 90);
    assert.equal(Number(ex[0].bucketFrom), ts(521) - DEFAULT_OVERLAP_MIN * MIN);
    assert.equal(ex[0].bucketTo, undefined);
    assert.deepEqual([r.fetched, r.pages, r.cursorTs, r.coveredFrom], [2, 1, ts(521) + 5 * MIN, SINCE]);
    const ids = storedIds(config);
    assert.ok(ids.includes(523) && ids.includes(524) && !ids.includes(522));
    const s = storeStatus(config);
    assert.equal(s.rows, 22);
    assert.equal(s.missingIds, 2, '512 (never sent) and 522 (came 100 minutes late)');
    // a third sync finds nothing new and stores nothing twice
    const again = await syncStore({ config, fetchImpl: w.fetchImpl, now: NOW + 20 * MIN, sleepImpl: noWait });
    assert.equal(again.fetched, 0);
    assert.equal(storeStatus(config).rows, 22);
    const all = ['2026-12-08', '2026-12-09', '2026-12-10'].flatMap((d) => lines(storeDayFile(config, d)));
    assert.equal(all.length, 22, 'no line written twice');
  } finally { done(); }
});

test('syncStore past the share of the read budget: a small sync goes through, as any other', async () => {
  const { config, done } = setup();
  try {
    let rows = [...ROWS];
    const w = fakeWorker(() => rows, { usage: usageOf(1.736) });
    const said = [];
    const r = await syncStore({ config, fetchImpl: w.fetchImpl, now: NOW, sinceMs: SINCE, sleepImpl: noWait, log: (s) => said.push(s) });
    assert.deepEqual([r.skipped, r.readShare, r.fetched, r.pages, r.cursorTs, r.coveredFrom], [null, 1.736, 20, 1, ts(521), SINCE]);
    assert.equal(readCursor(config).syncedAt, NOW, 'a complete pass: the store reaches now');
    assert.ok(said.some((s) => /over 90%: at most 8 pages this time/.test(s)), said.join('\n'));
    assert.deepEqual([DEFAULT_MAX_READ_SHARE, DEFAULT_PAGES_PAST_SHARE, baseConfig.telemetry.maxReadShare, baseConfig.telemetry.pagesPastShare], [0.9, 8, 0.9, 8]);
    rows = [{ ...byId(521), id: 530, ts: ts(521) + 5 * MIN, receivedAt: NOW + MIN }, ...rows];
    const next = await syncStore({ config, fetchImpl: w.fetchImpl, now: NOW + 10 * MIN, sleepImpl: noWait });
    assert.deepEqual([next.skipped, next.fetched, next.pages, next.cursorTs], [null, 1, 1, ts(521) + 5 * MIN]);
  } finally { done(); }
});

test('syncStore past the share: at most pagesPastShare pages in all; what it took is kept, the cursor waits, and a day with room completes it', async () => {
  const { config, done } = setup({ pageSize: 6, pagesPastShare: 2 });
  try {
    const spent = fakeWorker(() => ROWS, { usage: usageOf(0.934) });
    const said = [];
    const r = await syncStore({ config, fetchImpl: spent.fetchImpl, now: NOW, sinceMs: SINCE, sleepImpl: noWait, log: (s) => said.push(s) });
    assert.deepEqual([r.skipped, r.readShare, r.pages, spent.exportCalls().length], ['read budget at 93.4%', 0.934, 2, 2]);
    assert.ok(r.fetched > 0 && r.fetched < 20 && storeStatus(config).rows === r.fetched, 'the rows it took are stored');
    assert.deepEqual(readCursor(config), { lastTs: SINCE, idsAtLastTs: [], coveredFrom: SINCE, syncedAt: null }, 'the cursor stays at the start: the store does not claim the rows between');
    assert.ok(said.some((s) => /read budget at 93\.4%, over 90%: stopped after 2 pages \(\d+ new rows\), with more to fetch/.test(s)), said.join('\n'));
    // the budget's day has turned: the whole of it, nothing twice
    const room = fakeWorker(() => ROWS);
    const r2 = await syncStore({ config, fetchImpl: room.fetchImpl, now: NOW + MIN, sleepImpl: noWait });
    assert.deepEqual([r2.skipped, r.fetched + r2.fetched, storeStatus(config).rows, readCursor(config).lastTs], [null, 20, 20, ts(521)]);
  } finally { done(); }

  // the pages are counted over the whole sync: a forward pass that fits leaves the rest to the rows before the store
  const back = setup({ pageSize: 6, pagesPastShare: 3 });
  try {
    const all = fakeWorker(() => ROWS);
    await syncStore({ config: back.config, fetchImpl: all.fetchImpl, now: NOW, sinceMs: ts(516), sleepImpl: noWait });
    const from = readCursor(back.config);
    const spent = fakeWorker(() => ROWS, { usage: usageOf(2) });
    const r = await syncStore({ config: back.config, fetchImpl: spent.fetchImpl, now: NOW + MIN, sinceMs: SINCE, sleepImpl: noWait });
    assert.deepEqual([r.skipped, r.pages, spent.exportCalls().length], ['read budget at 200%', 3, 3]);
    const after = readCursor(back.config);
    assert.deepEqual([after.syncedAt, after.lastTs, after.coveredFrom, r.coveredFrom], [NOW + MIN, ts(521), from.coveredFrom, from.coveredFrom], 'the newest rows are in; the store is complete from where it was');
  } finally { back.done(); }

  // 0 pages: nothing is fetched past the share, and nothing is written
  const none = setup({ pagesPastShare: 0 });
  try {
    const w = fakeWorker(() => ROWS, { usage: usageOf(0.934) });
    const r = await syncStore({ config: none.config, fetchImpl: w.fetchImpl, now: NOW, sinceMs: SINCE, sleepImpl: noWait });
    assert.deepEqual([r.skipped, r.readShare, r.fetched, r.pages, r.cursorTs], ['read budget at 93.4%', 0.934, 0, 0, null]);
    assert.deepEqual([w.exportCalls().length, existsSync(storeDir(none.config))], [0, false]);
  } finally { none.done(); }

  // config.telemetry.maxReadShare: below it the cap is not asked
  const lenient = setup({ pageSize: 6, pagesPastShare: 1, maxReadShare: 0.95 });
  try {
    const r = await syncStore({ config: lenient.config, fetchImpl: fakeWorker(() => ROWS, { usage: usageOf(0.934) }).fetchImpl, now: NOW, sinceMs: SINCE, sleepImpl: noWait });
    assert.deepEqual([r.skipped, r.fetched, r.pages], [null, 20, 4]);
  } finally { lenient.done(); }
});

test('readBudget: /api/usage first (daily and paid monthly), /api/health fallback, polite bounded sync when unknown', async () => {
  const { config, done } = setup();
  try {
    const usage = await readBudget({ config, fetchImpl: fakeWorker(() => [], { usage: usageOf(0.6713) }).fetchImpl, sleepImpl: noWait });
    assert.deepEqual([usage.readShare, usage.rowsRead, usage.limit, usage.source, usage.dayUtc, usage.error], [0.6713, 3356500, 5000000, 'usage', '2026-12-10', null]);
    // Workers Paid plan: daily compatible limit (~833M/day) and monthly-only limit (25B/month)
    const paidDaily = await readBudget({ config, fetchImpl: fakeWorker(() => [], { usage: {
      plan: 'paid', dayUtc: '2026-12-14', limits: { rowsReadDaily: 833333333, rowsReadMonthly: 25000000000 },
      today: { rowsRead: 2500000 }, month: { rowsRead: 40000000 },
    } }).fetchImpl, sleepImpl: noWait });
    assert.equal(paidDaily.plan, 'paid');
    assert.ok(paidDaily.readShare > 0 && paidDaily.readShare < 0.01);
    const paidMonthlyOnly = await readBudget({ config, fetchImpl: fakeWorker(() => [], { usage: {
      plan: 'paid', limits: { rowsReadMonthly: 25000000000 }, month: { rowsRead: 2500000000 },
    } }).fetchImpl, sleepImpl: noWait });
    assert.deepEqual([paidMonthlyOnly.plan, paidMonthlyOnly.period, paidMonthlyOnly.readShare], ['paid', 'monthly', 0.1]);
    for (const unmatched of [
      { today: { rowsRead: 123 }, limitsMonthly: { rowsRead: 25_000_000_000 } },
      { month: { rowsRead: 2_500_000_000 }, limits: { rowsReadDaily: 833_333_333 } },
      { today: { rowsRead: -1 }, limits: { rowsReadDaily: 833_333_333 } },
    ]) {
      const fallback = fakeWorker(() => [], { usage: { plan: 'paid', ...unmatched }, health: usageOf(0.5) });
      const b = await readBudget({ config, fetchImpl: fallback.fetchImpl, sleepImpl: noWait });
      assert.deepEqual([b.readShare, b.source], [0.5, 'health']);
    }

    const w = fakeWorker(() => [], { usageStatus: 404, health: usageOf(0.5) });
    const health = await readBudget({ config, fetchImpl: w.fetchImpl, sleepImpl: noWait });
    assert.deepEqual([health.readShare, health.source], [0.5, 'health']);
    assert.deepEqual(w.calls.map((c) => new URL(c.url).pathname), ['/api/usage', '/api/health'], 'a 404 is not retried');
    const pctOnly = await readBudget({ config, fetchImpl: fakeWorker(() => [], { usage: { pct: { rowsRead: 42.5 } } }).fetchImpl, sleepImpl: noWait });
    assert.equal(pctOnly.readShare, 0.425);

    // When neither /api/usage nor /api/health answers, sync falls back to polite bounded paging (pagesPastShare) instead of aborting
    const none = fakeWorker(() => ROWS, { usageStatus: 404, healthStatus: 500 });
    const unknown = await readBudget({ config, fetchImpl: none.fetchImpl, sleepImpl: noWait });
    assert.equal(unknown.readShare, null);
    assert.match(unknown.error, /api\/usage.*404.*api\/health.*500/);
    const delays = [];
    const r = await syncStore({ config: { ...config, telemetry: { ...config.telemetry, pageSize: 10 } }, fetchImpl: none.fetchImpl, now: NOW, sinceMs: SINCE, sleepImpl: async (ms) => { delays.push(ms); } });
    assert.equal(r.readShare, null);
    assert.equal(r.skipped, null, 'fits inside pagesPastShare: sync succeeds cleanly');
    assert.equal(r.fetched, 20);
    assert.ok(delays.some((ms) => ms === 250), 'polite delay between pages when budget is unknown');
  } finally { done(); }

  // Unknown budget that exceeds pagesPastShare stops short without advancing cursor; pagesPastShare: 0 fetches nothing
  const short = setup({ pageSize: 6, pagesPastShare: 2 });
  try {
    const none = fakeWorker(() => ROWS, { usageStatus: 404, healthStatus: 500 });
    const r = await syncStore({ config: short.config, fetchImpl: none.fetchImpl, now: NOW, sinceMs: SINCE, sleepImpl: noWait });
    assert.match(r.skipped, /^read budget unknown \(.*api\/usage.*404/);
    assert.equal(r.pages, 2);
    assert.equal(readCursor(short.config).syncedAt, null);
  } finally { short.done(); }

  const zero = setup({ pagesPastShare: 0 });
  try {
    const none = fakeWorker(() => ROWS, { usageStatus: 404, healthStatus: 500 });
    const r = await syncStore({ config: zero.config, fetchImpl: none.fetchImpl, now: NOW, sinceMs: SINCE, sleepImpl: noWait });
    assert.match(r.skipped, /^read budget unknown/);
    assert.deepEqual([r.fetched, r.pages], [0, 0]);
  } finally { zero.done(); }
});

test('a sync that fails half way keeps what it stored and its cursor; the next one completes, nothing twice', async () => {
  const { config, done } = setup({ pageSize: 6 });
  try {
    const w = fakeWorker(() => ROWS, { exportScript: [null, { status: 403, body: 'error code: 1010' }] });
    await assert.rejects(syncStore({ config, fetchImpl: w.fetchImpl, now: NOW, sinceMs: SINCE, sleepImpl: noWait }), /403/);
    assert.deepEqual(storedIds(config), [516, 517, 518, 519, 520, 521], 'the first page is kept');
    assert.deepEqual(readCursor(config), { lastTs: SINCE, idsAtLastTs: [], coveredFrom: SINCE, syncedAt: null }, 'the cursor stays at the start');
    const r = await syncStore({ config, fetchImpl: w.fetchImpl, now: NOW + MIN, sleepImpl: noWait });
    assert.equal(Number(w.exportCalls().at(-r.pages).bucketFrom), SINCE - DEFAULT_OVERLAP_MIN * MIN);
    assert.equal(r.fetched, 14);
    assert.equal(storeStatus(config).rows, 20);
    assert.equal(['2026-12-08', '2026-12-09', '2026-12-10'].flatMap((d) => lines(storeDayFile(config, d))).length, 20);
    assert.equal(readCursor(config).lastTs, ts(521));
  } finally { done(); }
});

test('syncStore: rows sharing a ms across a page boundary are all stored; a whole page in one ms and an oldest-first answer throw', async () => {
  const four = setup({ pageSize: 4 });
  try {
    const w = fakeWorker(() => ROWS);
    const r = await syncStore({ config: four.config, fetchImpl: w.fetchImpl, now: NOW, sinceMs: SINCE, sleepImpl: noWait });
    assert.deepEqual([r.fetched, r.pages], [20, 7], '517 and 518 share a ms at the end of page 1; 506–508 at the end of page 4');
    assert.equal(storeStatus(four.config).rows, 20);
  } finally { four.done(); }
  const two = setup({ pageSize: 2 });
  try {
    await assert.rejects(syncStore({ config: two.config, fetchImpl: fakeWorker(() => ROWS).fetchImpl, now: NOW, sinceMs: SINCE, sleepImpl: noWait }), /does not advance/);
    assert.equal(readCursor(two.config).lastTs, SINCE, 'the cursor did not move');
  } finally { two.done(); }
  const asc = setup({ pageSize: 6 });
  try {
    await assert.rejects(syncStore({ config: asc.config, fetchImpl: fakeWorker(() => ROWS, { ascending: true }).fetchImpl, now: NOW, sinceMs: SINCE, sleepImpl: noWait }), /newest first/);
  } finally { asc.done(); }
  const stuck = setup({ pageSize: 6 });
  try {
    await assert.rejects(syncStore({ config: stuck.config, fetchImpl: fakeWorker(() => ROWS, { ignoreTo: true }).fetchImpl, now: NOW, sinceMs: SINCE, sleepImpl: noWait }), /does not advance/);
  } finally { stuck.done(); }
});

test('syncStore: an empty store with no start fetches backfillDays; a start older than the store is fetched backward', async () => {
  const { config, done } = setup();
  try {
    const w = fakeWorker(() => ROWS);
    const r = await syncStore({ config, fetchImpl: w.fetchImpl, now: NOW, sleepImpl: noWait });
    assert.equal(Number(w.exportCalls()[0].bucketFrom), NOW - DEFAULT_BACKFILL_DAYS * 86400000);
    assert.equal(r.coveredFrom, NOW - DEFAULT_BACKFILL_DAYS * 86400000);
    assert.equal(DEFAULT_BACKFILL_DAYS, 8);
  } finally { done(); }
  const late = setup();
  try {
    // the store is complete from 09:00 on 9 Dec; a run that needs the 8th as well asks for the rows before
    const w = fakeWorker(() => ROWS);
    const nine = ts(505) - 10 * MIN;
    await syncStore({ config: late.config, fetchImpl: w.fetchImpl, now: NOW, sinceMs: nine, sleepImpl: noWait });
    assert.equal(storeStatus(late.config).rows, 16);
    const r = await syncStore({ config: late.config, fetchImpl: w.fetchImpl, now: NOW + MIN, sinceMs: SINCE, sleepImpl: noWait });
    const back = w.exportCalls().at(-1);
    assert.deepEqual([Number(back.bucketFrom), Number(back.bucketTo)], [SINCE, nine + 1]);
    assert.deepEqual([r.fetched, r.coveredFrom], [4, SINCE]);
    assert.equal(storeStatus(late.config).rows, 20);
    assert.equal(readCursor(late.config).coveredFrom, SINCE);
  } finally { late.done(); }
});

test('syncStore drops a line cut short by a crash during an append, and fetches its row again', async () => {
  const { config, done } = setup();
  try {
    const file = join(config.dataDir, 'seed.json');
    writeFileSync(file, JSON.stringify(ROWS.filter((r) => r.id !== 521)));
    seedStore({ config, file });
    appendFileSync(storeDayFile(config, '2026-12-10'), JSON.stringify(scrubRow(byId(521))).slice(0, 120));
    assert.equal(storeStatus(config).rows, 19, 'the cut line is not a row');
    const r = await syncStore({ config, fetchImpl: fakeWorker(() => ROWS).fetchImpl, now: NOW, sleepImpl: noWait });
    assert.equal(r.fetched, 1);
    const day = lines(storeDayFile(config, '2026-12-10'));
    assert.equal(day.length, 7);
    for (const l of day) assert.doesNotThrow(() => JSON.parse(l));
    assert.equal(storeStatus(config).rows, 20);
  } finally { done(); }
});

test('syncStore rebuilds a missing cursor from the day files', async () => {
  const { config, done } = setup();
  try {
    const file = join(config.dataDir, 'seed.json');
    writeFileSync(file, JSON.stringify(fixture));
    seedStore({ config, file });
    unlinkSync(join(storeDir(config), 'cursor.json'));
    const w = fakeWorker(() => ROWS);
    const r = await syncStore({ config, fetchImpl: w.fetchImpl, now: NOW, sleepImpl: noWait });
    assert.equal(Number(w.exportCalls()[0].bucketFrom), ts(521) - DEFAULT_OVERLAP_MIN * MIN);
    assert.deepEqual([r.fetched, r.coveredFrom], [0, ts(501)]);
    assert.deepEqual(readCursor(config), { lastTs: ts(521), idsAtLastTs: ['521'], coveredFrom: ts(501), syncedAt: NOW });
  } finally { done(); }
});

test('syncStore refuses to run without a data folder, a worker address or a fetch', async () => {
  const w = fakeWorker(() => ROWS);
  await assert.rejects(syncStore({ config: { ...baseConfig, dataDir: '', data: '' }, fetchImpl: w.fetchImpl, now: NOW }), /dataDir/);
  await assert.rejects(syncStore({ config: { ...baseConfig, dataDir: '/nowhere', telemetry: {} }, fetchImpl: w.fetchImpl, now: NOW }), /telemetry\.base/);
  await assert.rejects(syncStore({ config: { ...baseConfig, dataDir: '/nowhere' }, fetchImpl: null, now: NOW }), /fetch/);
  assert.equal(w.calls.length, 0);
});

// ---------------------------------------------------------------------------------------------------------------
// seedStore

test('seedStore imports a saved export (JSONL, a JSON array or its JSON answer), scrubbed, each id once, and sets the cursor', () => {
  const { config, dir, done } = setup();
  try {
    const older = ROWS.slice(8); // 513 and older
    const jsonl = join(dir, 'older.jsonl');
    writeFileSync(jsonl, older.map((r) => JSON.stringify(r)).join('\n') + '\n');
    const sourceBefore = readFileSync(jsonl, 'utf8');
    const a = seedStore({ config, file: jsonl });
    assert.deepEqual([a.added, a.skipped, a.days, a.cursorTs, a.coveredFrom], [12, 0, ['2026-12-08', '2026-12-09'], ts(513), ts(501)]);
    assert.equal(readFileSync(jsonl, 'utf8'), sourceBefore, 'the source is only read');
    const b = seedStore({ config, file: jsonl });
    assert.deepEqual([b.added, b.skipped, b.cursorTs], [0, 12, ts(513)]);
    // the whole export answer: the 8 newer rows are added and the cursor moves to its newest row
    const answer = join(dir, 'answer.json');
    writeFileSync(answer, JSON.stringify(fixture, null, 1));
    const c = seedStore({ config, file: answer });
    assert.deepEqual([c.added, c.skipped, c.cursorTs, c.coveredFrom], [8, 12, ts(521), ts(501)]);
    assert.deepEqual(readCursor(config).idsAtLastTs, ['521']);
    // rows that do not reach back to the cursor are stored, but the cursor does not jump over the gap
    const gap = join(dir, 'gap.json');
    writeFileSync(gap, JSON.stringify([{ ...byId(521), id: 530, ts: ts(521) + 3600000 }]));
    assert.deepEqual([seedStore({ config, file: gap }).added, readCursor(config).lastTs], [1, ts(521)]);
    // older rows that reach forward to the start move it back; ones that do not, do not
    const before = join(dir, 'before.json');
    writeFileSync(before, JSON.stringify([{ ...byId(501), id: 400, ts: ts(501) - 3600000 }, byId(501)]));
    assert.equal(seedStore({ config, file: before }).coveredFrom, ts(501) - 3600000);
    const island = join(dir, 'island.json');
    writeFileSync(island, JSON.stringify([{ ...byId(501), id: 300, ts: ts(501) - 86400000 }]));
    assert.equal(seedStore({ config, file: island }).coveredFrom, ts(501) - 3600000);
    for (const d of readdirSync(storeDir(config)).filter((f) => f.endsWith('.jsonl'))) {
      assert.doesNotMatch(readFileSync(join(storeDir(config), d), 'utf8'), /clientIp|clientLocation|"ip"|"loc"|"location"|redacted-test-address/);
    }
    assert.equal(storeStatus(config).rows, 23);
  } finally { done(); }
});

test('seedStore: a row without an id or a time is skipped; a line that is not JSON stops it with its number', () => {
  const { config, dir, done } = setup();
  try {
    const file = join(dir, 'odd.json');
    writeFileSync(file, JSON.stringify([{ id: 1 }, { ts: 5 }, null, byId(504)]));
    assert.deepEqual(seedStore({ config, file }).added, 1);
    const bad = join(dir, 'bad.jsonl');
    writeFileSync(bad, `${JSON.stringify(byId(505))}\n{oops\n`);
    assert.throws(() => seedStore({ config, file: bad }), /line 2/);
    assert.throws(() => seedStore({ config }), /no file/);
  } finally { done(); }
});

// ---------------------------------------------------------------------------------------------------------------
// readRange and storeStatus

function seeded() {
  const s = setup();
  const file = join(s.dir, 'all.json');
  writeFileSync(file, JSON.stringify(fixture));
  seedStore({ config: s.config, file });
  return s;
}

test('readRange: the rows with from <= ts < to, oldest first, each id once, mapped as read', () => {
  const { config, done } = seeded();
  try {
    const nine = dayBounds('2026-12-09', config);
    assert.deepEqual(readRange({ config, ...nine }).map((r) => r.id), [504, 505, 506, 507, 508, 509, 510, 511, 513, 514],
      'three rows in one ms by id; 03:00 starts the day and the next 03:00 does not belong to it');
    assert.deepEqual(readRange({ config, ...dayBounds('2026-12-08', config) }).map((r) => r.id), [501, 502, 503]);
    assert.deepEqual(readRange({ config, fromMs: ts(503), toMs: ts(504) }).map((r) => r.id), [503]);
    assert.deepEqual(readRange({ config, fromMs: ts(504), toMs: ts(504) + 1 }).map((r) => r.id), [504]);
    const ten = readRange({ config, ...dayBounds('2026-12-10', config), map: (r) => slim(r, config) });
    assert.deepEqual(ten.map((e) => [e.id, e.devKey]), [[515, 'm5'], [516, 'ipad'], [517, 'm5'], [518, 'pixel10'], [519, 'ipad'], [520, 'm5'], [521, 'pixel10']]);
    assert.match(ten[0].sess, /^s[0-9a-f]{12}$/);
    const raw = readRange({ config, fromMs: ts(505), toMs: ts(505) + 1 })[0];
    assert.equal(raw.clientIp, undefined);
    assert.equal(raw.device.ip, undefined);
    assert.equal(raw.device.ua, 'Mozilla/5.0 (synthetic)', 'the rest of the device record is kept');
    // a line written twice, and a last line cut short, change nothing
    appendFileSync(storeDayFile(config, '2026-12-09'), `${JSON.stringify(scrubRow(byId(509)))}\n{"id":999,"ts":${ts(509)},"fra`);
    assert.deepEqual(readRange({ config, ...nine }).map((r) => r.id), [504, 505, 506, 507, 508, 509, 510, 511, 513, 514]);
    assert.deepEqual(readRange({ config, fromMs: 5, toMs: 5 }), []);
    assert.throws(() => readRange({ config, fromMs: NaN, toMs: 5 }), /numbers/);
  } finally { done(); }
});

test('storeStatus: first and last row, distinct rows, per day, missing ids, cursor; an empty store', () => {
  const { config, done } = seeded();
  try {
    const s = storeStatus(config);
    assert.deepEqual([s.firstTs, s.lastTs, s.rows, s.missingIds], [ts(501), ts(521), 20, 1]);
    assert.deepEqual(s.days.map((d) => [d.date, d.rows, d.firstTs, d.lastTs]), [
      ['2026-12-08', 3, ts(501), ts(503)], ['2026-12-09', 10, ts(504), ts(514)], ['2026-12-10', 7, ts(515), ts(521)],
    ]);
    assert.deepEqual(s.cursor, { lastTs: ts(521), idsAtLastTs: ['521'], coveredFrom: ts(501), syncedAt: null });
  } finally { done(); }
  const empty = setup();
  try {
    assert.deepEqual(storeStatus(empty.config), { firstTs: null, lastTs: null, rows: 0, days: [], missingIds: 0, cursor: null });
  } finally { empty.done(); }
});

// ---------------------------------------------------------------------------------------------------------------
// Pieces

test('storeDir needs a data folder; scrubRow drops the address fields and leaves its input alone', () => {
  assert.equal(storeDir({ dataDir: '/data/jd' }), join('/data/jd', 'store'));
  assert.ok(!storeDir({ data: '~/x' }).startsWith('~'));
  assert.throws(() => storeDir({}), /dataDir/);
  const row = byId(505);
  const copy = JSON.parse(JSON.stringify(row));
  const s = scrubRow(row);
  assert.deepEqual(row, copy, 'the input is untouched');
  for (const f of SCRUBBED_FIELDS) {
    const [a, b] = f.split('.');
    assert.equal(b ? s[a][b] : s[a], undefined, `${f} dropped`);
  }
  assert.deepEqual(Object.keys(s).slice(0, 2), ['id', 'ts']);
  assert.equal(s.device.autoName, row.device.autoName);
  assert.equal(scrubRow(null), null);
  assert.deepEqual(scrubRow({ id: 1, ts: 2, device: 'x' }), { id: 1, ts: 2, device: 'x' });
});

test('the store fixture is synthetic', () => {
  const text = readFileSync(join(ROOT, 'fixtures', 'store-rows.json'), 'utf8');
  assert.doesNotMatch(text, /\b\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}\b/, 'no addresses');
  assert.doesNotMatch(text, /@[a-z0-9-]+\.[a-z]/i, 'no email');
  for (const r of ROWS) {
    assert.match(r.deviceId, /^dev_fixture_/);
    assert.match(r.sessionId, /^ses_fixture_/);
    assert.equal(r.clientIp, 'redacted-test-address');
  }
  assert.equal(ROWS.length, 20);
});

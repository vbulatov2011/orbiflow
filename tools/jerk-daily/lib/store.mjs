// A local, append-only store of the telemetry worker's raw export rows, so a daily run reads its days (and the seven
// before them, for baselines) from disk instead of the worker, whose daily read budget other sessions share.
//
// Layout, under <dataDir>/store/ (private: the rows describe his devices and sessions):
//   <date>.jsonl   one row per line, filed under his day (lib/day.mjs dayOf: 03:00 to 03:00 in his zone), in the
//                  order they arrived; a row is never rewritten, and readers keep each id once
//   cursor.json    {lastTs, idsAtLastTs, coveredFrom, syncedAt}: the newest stored row's time and the ids at that ms,
//                  the time from which the store is complete, and when it last synced (ms)
// Rows are stored as the export gives them, less the client's address and location (SCRUBBED_FIELDS), which nothing
// here reads and which must not sit in a store that other tools read.
//
// Nothing here touches the network except through `fetchImpl`, waits except through `sleepImpl`, or reads the clock
// except through `now`.
import {
  appendFileSync, closeSync, existsSync, ftruncateSync, mkdirSync, openSync, readFileSync, readSync, readdirSync, renameSync,
  statSync, writeFileSync,
} from 'node:fs';
import { join } from 'node:path';
import { addDays, dayOf, expandHome, pacific } from './day.mjs';
import { compareIds, defaultSleep, exportHeaders, exportUrl, fetchJson, nextUpper, pageSizeOf } from './telemetry.mjs';

// Defaults for what config.telemetry may set.
// config.telemetry.maxReadShare: above this share of the worker's reads of the day a sync is a small one, of at most
// config.telemetry.pagesPastShare pages (0: it fetches nothing). On Sat 12 Dec 2026 at 01:26 a sync was refused at
// 173.6 %, and the day's page stopped at 17:48 the evening before; the whole of that day was 3,343 rows, four pages: a
// tenth of a percent of the budget.
export const DEFAULT_MAX_READ_SHARE = 0.9;
export const DEFAULT_PAGES_PAST_SHARE = 8;
// config.telemetry.overlapMin: each sync asks again for the 90 minutes before the newest stored row. A row's `ts` is
// the end of its episode on the client's clock, and backgrounded mobile tabs can queue uploads far past 15 minutes
// (Pixel 10 #13098 uploaded 81.4 minutes late; iPad Chrome up to 12.6 minutes late). Device clocks ran up to 2.2 s
// ahead, and the worker clamps ts to receivedAt, so no row is dated after it arrived.
export const DEFAULT_OVERLAP_MIN = 90;
// Polite pause between pages when the budget endpoint is unavailable and we fall back to bounded paging.
export const DEFAULT_UNKNOWN_BUDGET_DELAY_MS = 250;
// config.telemetry.backfillDays: what an empty store fetches when the caller names no start (a day and the seven
// before it, which baselines need).
export const DEFAULT_BACKFILL_DAYS = 8;
// The client's address and location: the worker adds them to every row (clientIp, clientLocation) and to its device
// record (device.ip, device.loc, device.location). Nothing else in a row holds one: on the export of 6–11 Dec 2026 the
// only other values shaped like an IPv4 address were the page's own `tc` parameter and trace labels ("h:" and dotted
// numbers).
export const SCRUBBED_FIELDS = ['clientIp', 'clientLocation', 'device.ip', 'device.loc', 'device.location'];

const CURSOR_FILE = 'cursor.json';
const DAY_FILE = /^(\d{4}-\d{2}-\d{2})\.jsonl$/;
// The export writes `id` and `ts` first ({"id":11208,"ts":1797019779035,...}), and so does the store: a line's id and
// time are read without parsing it (JSON.parse only when the line has another shape).
const HEAD = /^\{"id":(-?\d+),"ts":(-?\d+(?:\.\d+)?)[,}]/;
const isNum = (v) => v !== null && v !== undefined && v !== '' && typeof v !== 'boolean' && Number.isFinite(Number(v));

// ---------------------------------------------------------------------------------------------------------------
// Paths and rows

/** <dataDir>/store; throws when the config names no data folder (a store must never land in the working folder). */
export function storeDir(config) {
  const root = config?.dataDir || (config?.data ? expandHome(config.data) : '');
  if (!root) throw new Error('store: config.dataDir (config.data) is not set');
  return join(root, 'store');
}

/** The file one of his days is kept in. */
export function storeDayFile(config, date) {
  return join(storeDir(config), `${date}.jsonl`);
}

/** The row without the client's address and location (a copy; the input is untouched). */
export function scrubRow(row) {
  if (!row || typeof row !== 'object') return row;
  const out = { ...row };
  delete out.clientIp;
  delete out.clientLocation;
  if (out.device && typeof out.device === 'object' && !Array.isArray(out.device)) {
    const device = { ...out.device };
    delete device.ip;
    delete device.loc;
    delete device.location;
    out.device = device;
  }
  return out;
}

// id and ts of a stored line, or null for a line that is not a row. `strict` parses the line whatever its shape (for a
// file's last line, which a crash during an append can leave cut short).
function headOf(line, strict = false) {
  const m = strict ? null : HEAD.exec(line);
  if (m) return { id: m[1], ts: Number(m[2]) };
  try {
    return rowHead(JSON.parse(line));
  } catch { return null; }
}

function rowHead(r) {
  if (!r || typeof r !== 'object' || r.id === undefined || r.id === null) return null;
  return isNum(r.ts) ? { id: String(r.id), ts: Number(r.ts) } : null;
}

function listDays(dir) {
  if (!existsSync(dir)) return [];
  return readdirSync(dir).map((f) => DAY_FILE.exec(f)?.[1]).filter(Boolean).sort();
}

function readLines(file) {
  if (!existsSync(file)) return [];
  return readFileSync(file, 'utf8').split('\n').filter((l) => l.trim() !== '');
}

// Each stored line's head; the last line is parsed in full (it may be cut short).
function* heads(file) {
  const lines = readLines(file);
  for (let i = 0; i < lines.length; i++) {
    const h = headOf(lines[i], i === lines.length - 1);
    if (h) yield h;
  }
}

// A line cut short by a crash during an append is dropped before anything is added to its file, so that its row is
// fetched again (the cursor had not moved) instead of being taken for stored.
function repairTail(file) {
  if (!existsSync(file)) return false;
  const size = statSync(file).size;
  if (!size) return false;
  const fd = openSync(file, 'r+');
  try {
    const last = Buffer.alloc(1);
    readSync(fd, last, 0, 1, size - 1);
    if (last[0] === 0x0a) return false;
    const cut = readFileSync(file).lastIndexOf(0x0a);
    ftruncateSync(fd, cut + 1);
    return true;
  } finally { closeSync(fd); }
}

function writeJsonAtomic(file, obj) {
  const tmp = `${file}.${process.pid}.tmp`;
  writeFileSync(tmp, JSON.stringify(obj, null, 1) + '\n');
  renameSync(tmp, file);
}

// The ids already in the store, by day, read on first use (after repairTail).
function dayIds(config) {
  const cache = new Map();
  return (date) => {
    let s = cache.get(date);
    if (!s) {
      const file = storeDayFile(config, date);
      repairTail(file);
      s = new Set();
      for (const h of heads(file)) s.add(h.id);
      cache.set(date, s);
    }
    return s;
  };
}

// Appends the rows not yet stored, each to its day's file, scrubbed; returns {added, days}.
function appendRows(config, rows, idsOf, { scrub = true } = {}) {
  const byDay = new Map();
  for (const r of rows || []) {
    const h = rowHead(r);
    if (!h) continue;
    const date = dayOf(h.ts, config);
    const ids = idsOf(date);
    if (ids.has(h.id)) continue;
    ids.add(h.id);
    if (!byDay.has(date)) byDay.set(date, []);
    byDay.get(date).push(JSON.stringify(scrub ? scrubRow(r) : r));
  }
  if (byDay.size) mkdirSync(storeDir(config), { recursive: true });
  let added = 0;
  for (const [date, lines] of byDay) {
    appendFileSync(storeDayFile(config, date), lines.join('\n') + '\n');
    added += lines.length;
  }
  return { added, days: [...byDay.keys()].sort() };
}

// ---------------------------------------------------------------------------------------------------------------
// The cursor

/** cursor.json, or null when there is none (or it cannot be read). */
export function readCursor(config) {
  const file = join(storeDir(config), CURSOR_FILE);
  if (!existsSync(file)) return null;
  try {
    const c = JSON.parse(readFileSync(file, 'utf8'));
    return c && isNum(c.lastTs) ? c : null;
  } catch { return null; }
}

function writeCursor(config, cursor) {
  mkdirSync(storeDir(config), { recursive: true });
  const { rebuilt, ...c } = cursor;
  writeJsonAtomic(join(storeDir(config), CURSOR_FILE), c);
}

// The cursor as the day files say it (when cursor.json is missing): the newest row, and the oldest as the start of
// what is complete.
function cursorFromFiles(config) {
  const s = scanStore(config);
  if (!s.rows) return null;
  return { lastTs: s.lastTs, idsAtLastTs: s.idsAtLastTs, coveredFrom: s.firstTs, syncedAt: null, rebuilt: true };
}

const newTop = () => ({ ts: null, ids: new Set() });
function trackTop(top, h) {
  if (top.ts === null || h.ts > top.ts) { top.ts = h.ts; top.ids = new Set([h.id]); } else if (h.ts === top.ts) top.ids.add(h.id);
}

// Moves the cursor's newest row forward to what a pass saw (never back).
function advance(cursor, top) {
  const c = { ...cursor };
  if (!top || top.ts === null) return c;
  if (!isNum(c.lastTs) || top.ts > Number(c.lastTs)) {
    c.lastTs = top.ts;
    c.idsAtLastTs = [...top.ids].sort(compareIds);
  } else if (top.ts === Number(c.lastTs)) {
    c.idsAtLastTs = [...new Set([...(c.idsAtLastTs || []).map(String), ...top.ids])].sort(compareIds);
  }
  return c;
}

// ---------------------------------------------------------------------------------------------------------------
// The read budget

/**
 * How much of the worker's daily D1 read budget is spent: {readShare (0..1, or null when unknown), rowsRead, limit,
 * dayUtc, resetsAtUtc, source: 'usage'|'health'|null, error}. Asks /api/usage first: it answers the worker's own
 * counters (readCfUsage in the collector's src/worker.js, in animated-groups-fable) from one row, cached 30 s.
 * /api/health carries the same object as `cfUsage`, but counts the episodes, swipes and devices tables to answer (some
 * 20,000 rows read when its 5-minute cache is cold), so it is only the fallback. The budget is a UTC day: on Fri 11 Dec
 * 2026 at 13:48 his time it read 3,356,477 of 5,000,000 (67.13 %), resetting at 16:00 his time.
 */
export async function readBudget({ config, fetchImpl = globalThis.fetch, sleepImpl = defaultSleep, timeoutMs = 30000, retries = 1 } = {}) {
  const base = String(config?.telemetry?.base || '').replace(/\/+$/, '');
  const headers = exportHeaders(config);
  const errors = [];
  for (const [source, path, pick] of [['usage', '/api/usage', (b) => b], ['health', '/api/health', (b) => b?.cfUsage]]) {
    try {
      const body = await fetchJson(`${base}${path}`, { fetchImpl, headers, retries, backoffMs: 1000, sleepImpl, timeoutMs });
      const u = pick(body);
      const share = shareOf(u);
      if (share === null) { errors.push(`${path} had no read counters`); continue; }
      const { rowsRead, limit, period } = readCountersOf(u);
      return {
        readShare: share, rowsRead, limit, period, plan: u?.plan ?? null,
        dayUtc: u?.dayUtc ?? null, resetsAtUtc: u?.resetsAtUtc ?? null, source, error: null,
      };
    } catch (err) {
      errors.push(`${path}: ${err?.message || err}`);
    }
  }
  return { readShare: null, rowsRead: null, limit: null, period: null, plan: null, dayUtc: null, resetsAtUtc: null, source: null, error: errors.join('; ') };
}

const num = (v) => (isNum(v) ? Number(v) : null);

function readCountersOf(u) {
  if (!u || typeof u !== 'object') return { rowsRead: null, limit: null, period: null };
  const dRead = num(u.today?.rowsRead), dLimit = num(u.limits?.rowsReadDaily);
  const mRead = num(u.month?.rowsRead ?? u.thisMonth?.rowsRead ?? u.monthly?.rowsRead);
  const mLimit = num(u.limits?.rowsReadMonthly ?? u.limitsMonthly?.rowsRead);
  // Prefer monthly counters when the worker explicitly reports paid monthly usage and monthly counters are present,
  // or when daily counters are absent; otherwise use daily counters (which paid-plan /api/usage keeps backward-compatible).
  if (dRead !== null && dLimit) return { rowsRead: dRead, limit: dLimit, period: 'daily' };
  if (mRead !== null && mLimit) return { rowsRead: mRead, limit: mLimit, period: 'monthly' };
  return { rowsRead: dRead ?? mRead, limit: dLimit ?? mLimit, period: mLimit && !dLimit ? 'monthly' : dLimit ? 'daily' : null };
}

function shareOf(u) {
  if (!u || typeof u !== 'object') return null;
  const { rowsRead, limit } = readCountersOf(u);
  if (rowsRead !== null && limit) return rowsRead / limit;
  const pct = num(u.pct?.rowsRead ?? u.pct?.rowsReadMonthly);
  return pct !== null ? pct / 100 : null;
}

const pctText = (share) => `${Math.round(share * 1000) / 10}%`;

// ---------------------------------------------------------------------------------------------------------------
// Syncing

// Pages the export down from `to` (null: from the newest row) to `from`, newest first, by bucketTo (nextUpper),
// until a short page; never by offset (lib/telemetry.mjs exportUrl says why). Each page goes to onPage. More than
// `maxPages` is an error, unless `room` (the pages a spent budget leaves) runs out first: then it stops there, `short`.
async function pageDown({ base, from, to, pageSize, fetchOpts, maxPages, room = Infinity, pageDelayMs = 0, sleepImpl = defaultSleep, onPage }) {
  let upper = Number.isFinite(to) ? to : null;
  let pages = 0, seen = 0;
  for (;;) {
    if (pages >= room) return { pages, seen, short: true };
    if (pages >= maxPages) throw new Error(`store: more than ${maxPages} pages of ${pageSize}; stopped (the next sync goes on from the cursor)`);
    if (pages > 0 && pageDelayMs > 0) await sleepImpl(pageDelayMs);
    const url = exportUrl(base, { from, to: upper, limit: pageSize });
    const body = await fetchJson(url, fetchOpts);
    const rows = body && Array.isArray(body.episodes) ? body.episodes : null;
    if (!rows) throw new Error(`telemetry export answered without an episodes list (${url})`);
    pages++; seen += rows.length;
    onPage(rows, { page: pages, upper });
    if (rows.length < pageSize) break;
    upper = nextUpper(rows, upper);
    if (Number.isFinite(from) && upper <= from) break;
  }
  return { pages, seen, short: false };
}

const configured = (v, dflt) => (isNum(v) ? Number(v) : dflt);

/**
 * Brings the store up to date from the worker's export: {fetched, pages, skipped, readShare, cursorTs, fromTs,
 * coveredFrom, seen, days, budget}.
 *  - First the read budget (readBudget). Above config.telemetry.maxReadShare (DEFAULT_MAX_READ_SHARE) it asks for at
 *    most config.telemetry.pagesPastShare pages (DEFAULT_PAGES_PAST_SHARE) in all: enough for days of his use, and
 *    under half a percent of the budget. When that is not enough it stops, says so in `skipped` ('read budget at
 *    93.4%'; `pages` says how many it took), and leaves the cursor where it was, as a sync that failed does. When
 *    neither endpoint answers, the budget counts as spent: nothing is fetched (readShare null, `skipped` 'read budget
 *    unknown (…)', budget.error says why). Other sessions share the budget, and a worker that cannot say how much is
 *    left may well have none.
 *  - Then every row from the cursor's newest row less config.telemetry.overlapMin (DEFAULT_OVERLAP_MIN) on, paged down
 *    from the newest by bucketTo, `bucketFrom` that start. An empty store starts at `sinceMs`, else
 *    config.telemetry.backfillDays (DEFAULT_BACKFILL_DAYS) before `now`.
 *  - Then, when `sinceMs` is older than the time the store is complete from (cursor.coveredFrom), the rows between.
 * Rows already stored (by id) are not stored again; each page is appended as it comes, and the cursor moves only when
 * a pass is complete, so a sync that fails half way loses nothing: the next one asks again from the old cursor.
 * Cost: one /api/usage read, then about two rows read for each row a page brings (its index entry and itself), plus
 * the worker's devices table (49 rows) per export call: a day of his use (1,000–3,400 rows) is one to four pages, at
 * most 8,000 of the 5,000,000 rows of a day.
 */
export async function syncStore({
  config, fetchImpl = globalThis.fetch, now = Date.now, sinceMs = null, log = null, sleepImpl = defaultSleep,
  retries = 3, backoffMs = 2000, timeoutMs = 120000, maxPages = 2000,
} = {}) {
  if (typeof fetchImpl !== 'function') throw new Error('syncStore: no fetch implementation (pass fetchImpl)');
  const t = config?.telemetry || {};
  const base = String(t.base || '').replace(/\/+$/, '');
  if (!base) throw new Error('syncStore: config.telemetry.base is not set');
  storeDir(config); // throws without a data folder, before anything is fetched
  const nowMs = Number(typeof now === 'function' ? now() : now);
  if (!Number.isFinite(nowMs)) throw new Error('syncStore: `now` gave no time');
  const since = Number.isFinite(sinceMs) ? Math.floor(sinceMs) : null;
  const maxShare = configured(t.maxReadShare, DEFAULT_MAX_READ_SHARE);
  const pagesPast = Math.max(0, configured(t.pagesPastShare, DEFAULT_PAGES_PAST_SHARE));
  const overlapMs = configured(t.overlapMin, DEFAULT_OVERLAP_MIN) * 60000;
  const backfillDays = configured(t.backfillDays, DEFAULT_BACKFILL_DAYS);
  const say = typeof log === 'function' ? log : () => {};

  let cursor = readCursor(config) || cursorFromFiles(config);
  const budget = await readBudget({ config, fetchImpl, sleepImpl, timeoutMs: Math.min(timeoutMs, 30000) });
  const result = {
    fetched: 0, pages: 0, skipped: null, readShare: budget.readShare, cursorTs: cursor ? Number(cursor.lastTs) : null,
    fromTs: null, coveredFrom: cursor && isNum(cursor.coveredFrom) ? Number(cursor.coveredFrom) : null, seen: 0, days: [], budget,
  };
  const unknown = budget.readShare === null;
  const spent = !unknown && budget.readShare > maxShare;
  const bounded = unknown || spent;
  const pageDelayMs = unknown ? Math.max(0, configured(t.unknownBudgetDelayMs, DEFAULT_UNKNOWN_BUDGET_DELAY_MS)) : 0;
  if (unknown) {
    say(`store: read budget unknown (${budget.error}): polite bounded sync${pagesPast ? ` of at most ${pagesPast} ${pagesPast === 1 ? 'page' : 'pages'}` : ': nothing fetched'}`);
  } else {
    say(`store: read budget at ${pctText(budget.readShare)}${budget.plan ? ` (${budget.plan}, ${budget.source})` : ` (${budget.source})`}`);
  }
  // the sync stopped short of what it was asked for, because the budget is spent or unknown: the cursor stays as the
  // last complete pass left it, so the next sync asks again
  const stopShort = () => {
    result.skipped = unknown ? `read budget unknown (${budget.error})` : `read budget at ${pctText(budget.readShare)}`;
    result.days = [...days].sort();
    const how = result.pages ? `stopped after ${result.pages} ${result.pages === 1 ? 'page' : 'pages'} (${result.fetched} new rows), with more to fetch` : 'nothing fetched';
    say(unknown ? `store: ${result.skipped}: ${how}` : `store: ${result.skipped}, over ${pctText(maxShare)}: ${how}`);
    return result;
  };
  const days = new Set();
  if (bounded && pagesPast === 0) return stopShort();
  if (spent) say(`store: over ${pctText(maxShare)}: at most ${pagesPast} ${pagesPast === 1 ? 'page' : 'pages'} this time`);

  const pageSize = pageSizeOf(config);
  const fetchOpts = { fetchImpl, headers: exportHeaders(config), retries, backoffMs, sleepImpl, timeoutMs, say };
  const idsOf = dayIds(config);
  const pass = async (label, from, to) => {
    const top = newTop();
    const { pages, seen, short } = await pageDown({
      base, from, to, pageSize, fetchOpts, maxPages, room: bounded ? pagesPast - result.pages : Infinity,
      pageDelayMs, sleepImpl,
      onPage: (rows, { page, upper }) => {
        for (const r of rows) { const h = rowHead(r); if (h) trackTop(top, h); }
        const { added, days: d } = appendRows(config, rows, idsOf);
        result.fetched += added;
        for (const x of d) days.add(x);
        say(`store ${label}: page ${page} (${upper === null ? 'newest' : `before ${pacific(upper, config)}`}): ${rows.length} rows, ${added} new`);
      },
    });
    result.pages += pages; result.seen += seen;
    return { top, short };
  };

  // forward: from the newest stored row, less the overlap, to now. An empty store first writes a cursor at its start,
  // so that a first sync cut short is taken up from there, not from the newest row it stored.
  const fromTs = cursor ? Number(cursor.lastTs) - overlapMs : (since ?? Math.floor(nowMs - backfillDays * 86400000));
  result.fromTs = fromTs;
  if (!cursor) {
    cursor = { lastTs: fromTs, idsAtLastTs: [], coveredFrom: fromTs, syncedAt: null };
    writeCursor(config, cursor);
  }
  const { top, short } = await pass('sync', fromTs, null);
  if (short) return stopShort();
  cursor = advance(cursor, top);
  if (!isNum(cursor.coveredFrom)) cursor.coveredFrom = Math.min(fromTs, Number(cursor.lastTs));
  cursor.syncedAt = nowMs;
  writeCursor(config, cursor);

  result.cursorTs = Number(cursor.lastTs);
  result.coveredFrom = Number(cursor.coveredFrom);

  // backward: what the caller needs from before the time the store is complete from
  if (since !== null && since < Number(cursor.coveredFrom)) {
    if ((await pass('backfill', since, Number(cursor.coveredFrom) + 1)).short) return stopShort();
    cursor = { ...cursor, coveredFrom: since };
    writeCursor(config, cursor);
    result.coveredFrom = since;
  }

  result.days = [...days].sort();
  say(`store: ${result.fetched} new rows in ${result.pages} pages; newest ${pacific(result.cursorTs, config)}, complete from ${pacific(result.coveredFrom, config)}`);
  return result;
}

// ---------------------------------------------------------------------------------------------------------------
// Seeding, reading, status

/**
 * Imports a saved export into the store: a JSONL file of raw rows (one per line), a JSON array of them, or the
 * export's JSON answer ({episodes: [...]}). Rows already stored (by id) are skipped, the rest filed by day and
 * scrubbed (SCRUBBED_FIELDS). An export with no filters (window=all, every host and app) is complete from its oldest
 * row to its newest, so into an empty store it sets the cursor (lastTs: the newest row; coveredFrom: the oldest);
 * into a store with a cursor it moves lastTs forward only when the file reaches back to it, and coveredFrom back only
 * when the file reaches forward to it. Returns {added, skipped, days, cursorTs, coveredFrom}.
 */
export function seedStore({ config, file, scrub = true } = {}) {
  if (!file) throw new Error('seedStore: no file');
  storeDir(config);
  const text = readFileSync(file, 'utf8');
  let rows = null;
  try {
    const one = JSON.parse(text);
    rows = Array.isArray(one) ? one : Array.isArray(one?.episodes) ? one.episodes : [one];
  } catch {
    rows = text.split('\n').filter((l) => l.trim() !== '').map((l, i) => {
      try { return JSON.parse(l); } catch (err) { throw new Error(`seedStore: line ${i + 1} of ${file} is not JSON (${err.message})`); }
    });
  }
  let first = Infinity;
  const top = newTop();
  for (const r of rows) {
    const h = rowHead(r);
    if (!h) continue;
    if (h.ts < first) first = h.ts;
    trackTop(top, h);
  }
  const before = readCursor(config) || cursorFromFiles(config);
  const { added, days } = appendRows(config, rows, dayIds(config), { scrub });
  let cursor = before;
  if (top.ts !== null) {
    if (!before) {
      cursor = advance({ lastTs: null, idsAtLastTs: [], coveredFrom: first, syncedAt: null }, top);
    } else {
      cursor = { ...before };
      if (first <= Number(before.lastTs)) cursor = advance(cursor, top);
      if (!isNum(before.coveredFrom)) cursor.coveredFrom = Math.min(first, Number(before.lastTs));
      else if (top.ts >= Number(before.coveredFrom) && first < Number(before.coveredFrom)) cursor.coveredFrom = first;
    }
    writeCursor(config, cursor);
  }
  return {
    added, skipped: rows.length - added, days,
    cursorTs: cursor ? Number(cursor.lastTs) : null, coveredFrom: cursor && isNum(cursor.coveredFrom) ? Number(cursor.coveredFrom) : null,
  };
}

/**
 * The stored rows with fromMs <= ts < toMs, oldest first (then by id), each id once, parsed. `map` (for instance
 * (r) => slim(r, config)) is applied to each row as it is read, so a week of raw rows (some 7 KB each) need not be
 * held at once. Reads the day files that can hold that span, and the day on either side (in case config.day changed).
 */
export function readRange({ config, fromMs, toMs, map = null } = {}) {
  if (!Number.isFinite(fromMs) || !Number.isFinite(toMs)) throw new Error('readRange: fromMs and toMs must be numbers (ms)');
  if (toMs <= fromMs) return [];
  const dir = storeDir(config);
  const lo = addDays(dayOf(fromMs, config), -1), hi = addDays(dayOf(toMs - 1, config), 1);
  const seen = new Set();
  const out = [];
  for (const date of listDays(dir)) {
    if (date < lo || date > hi) continue;
    for (const l of readLines(join(dir, `${date}.jsonl`))) {
      const h = headOf(l);
      if (!h || h.ts < fromMs || h.ts >= toMs || seen.has(h.id)) continue;
      let r;
      try { r = JSON.parse(l); } catch { continue; } // a line cut short
      seen.add(h.id);
      out.push({ ts: h.ts, id: r.id, v: map ? map(r) : r });
    }
  }
  out.sort((a, b) => (a.ts - b.ts) || compareIds(a.id, b.id));
  return out.map((x) => x.v);
}

// Every stored line's id and time, without parsing rows (but each file's last line).
function scanStore(config) {
  const dir = storeDir(config);
  const ids = new Set();
  const perDay = [];
  let firstTs = null, lastTs = null, idsAtLastTs = [];
  for (const date of listDays(dir)) {
    let n = 0, f = null, l = null;
    for (const h of heads(join(dir, `${date}.jsonl`))) {
      if (ids.has(h.id)) continue;
      ids.add(h.id); n++;
      if (f === null || h.ts < f) f = h.ts;
      if (l === null || h.ts > l) l = h.ts;
      if (firstTs === null || h.ts < firstTs) firstTs = h.ts;
      if (lastTs === null || h.ts > lastTs) { lastTs = h.ts; idsAtLastTs = [h.id]; } else if (h.ts === lastTs) idsAtLastTs.push(h.id);
    }
    perDay.push({ date, rows: n, firstTs: f, lastTs: l });
  }
  return { rows: ids.size, firstTs, lastTs, idsAtLastTs: idsAtLastTs.sort(compareIds), perDay, ids };
}

/**
 * What the store holds: {firstTs, lastTs, rows (distinct ids), days: [{date, rows, firstTs, lastTs}], missingIds,
 * cursor}. `missingIds` counts the ids missing between the lowest and the highest stored id: the worker numbers rows
 * as they arrive, so a gap is a row deleted on the worker or one a sync did not reach (the export of 6–11 Dec 2026 had
 * 9 ids missing, in 2 gaps, between ids 6 and 11,208).
 */
export function storeStatus(config) {
  const s = scanStore(config);
  let missingIds = 0;
  const nums = [...s.ids].map(Number).filter(Number.isFinite).sort((a, b) => a - b);
  for (let i = 1; i < nums.length; i++) missingIds += Math.max(0, nums[i] - nums[i - 1] - 1);
  return { firstTs: s.firstTs, lastTs: s.lastTs, rows: s.rows, days: s.perDay, missingIds, cursor: readCursor(config) };
}

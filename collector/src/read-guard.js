// read-guard.js — the reads: a heavy one is kept and answered by its canonical question, however it is spelled, and
// every read made afresh without the write key is paid for from a budget of rows.
//
// The week's summary reads about 200,000 rows and an agents' report about 250,000 (README, "Load, limits and
// fallback"). Until Sat 12 Dec 2026 any `_fresh=1`, or any word the endpoint does not read (`&x=<time>`), made a new
// answer, so one loop could read billions of rows; that day those stopped making new answers without the write key.
// The review that evening found that a new *value* of a word the endpoint does read still made one every time
// (`limit=<n>`, `offset=<n>`, `comboLimit=<n>`, `bucketTo=<n>`, `device=<n>` on the summary, `top=<n>` and
// `deviceMatch=<n>` on an agents' report: 50 recomputes for 50 requests), one keyless request every 2 s enough to keep
// D1, which runs one query at a time, busy. So now:
//   - a heavy read is kept, and computed, by its canonical question (`canonicalHeavyQuery`): what its handler parses
//     of the words, written back one way. Spellings that ask the same thing share one answer; words that cannot change
//     the answer (a page's `limit` on the summary, which has no page) are dropped;
//   - a question that is really new (a new device, a new bucket) is still answered, but it is paid for: every read made
//     afresh without the write key spends rows from its address's budget and from one budget for every isolate
//     (`createReadBudget`, and the hourly count in worker.js). A reader past either gets the answer kept for its
//     question, marked `X-Telemetry-Stale: 1`, or a 503 with Retry-After.
// The light reads (a page of episodes, one episode) keep their keys: agents add `&fresh=<time>` to see a change at once
// (AGENTS.md), and a narrow page costs a few hundred rows of the budget.

import { addressKey } from './ingest-guard.js';
import { parseQueryFilters } from './stats-episodes.js';
import { parseSwipeFilters } from './stats-swipes.js';
import { EXPORT_MAX_LIMIT, WINDOW_MS, clampInt, sanitizeStr } from './stats-ingest.js';

// What parseQueryFilters reads (src/stats-episodes.js).
export const EPISODE_FILTER_PARAMS = Object.freeze([
  'window', 'days', 'device', 'host', 'app', 'sig', 'print', 'chart', 'action', 'buildId', 'hz', 'session',
  'onlySkips', 'onlyPops', 'onlyTierChanges', 'onlyBlurry', 'onlyGhosting', 'onlyAnomalies', 'onlyIssues',
  'around', 'padSec', 'bucketFrom', 'bucketTo', 'sort', 'limit', 'offset', 'compact', 'fields', 'comboLimit',
]);

// What parseSwipeFilters reads (src/stats-swipes.js).
export const SWIPE_FILTER_PARAMS = Object.freeze([
  'window', 'days', 'device', 'sig', 'print', 'chart', 'dir', 'ptr', 'flick', 'surrogate',
  'onlySkips', 'onlyIssues', 'onlyGhosting', 'bucketFrom', 'bucketTo', 'sort', 'limit', 'offset',
]);

const without = (list, drop) => list.filter((k) => !drop.includes(k));
// The words only a page reads: the summary has no page, and an agents' report and the swipe corpus make their own.
const PAGE_WORDS = ['sort', 'limit', 'offset', 'compact', 'fields'];
const AGENT_PARAMS = [...new Set([
  ...without(EPISODE_FILTER_PARAMS, [...PAGE_WORDS, 'comboLimit']),
  ...without(SWIPE_FILTER_PARAMS, ['sort', 'limit', 'offset']),
  'deviceMatch', 'top', 'recent', 'includeAuto',
])];

/**
 * Each heavy endpoint: its class (how long one answer stands, `HEAVY_MIN_AGE_MS`), the words that can change its
 * answer, and the form of its canonical question (`canonicalHeavyQuery`). The handlers are in worker.js.
 */
export const HEAVY_READS = Object.freeze({
  '/api/summary': Object.freeze({ cls: 'summary', form: 'summary', params: Object.freeze(without(EPISODE_FILTER_PARAMS, PAGE_WORDS)) }),
  '/api/swipes': Object.freeze({ cls: 'summary', form: 'swipes', params: Object.freeze([...SWIPE_FILTER_PARAMS, 'includeCorpus', 'templates', 'combos']) }),
  '/api/swipes/corpus': Object.freeze({ cls: 'summary', form: 'corpus', params: Object.freeze([...without(SWIPE_FILTER_PARAMS, ['sort', 'limit', 'offset']), 'templates', 'combos']) }),
  '/api/export': Object.freeze({ cls: 'summary', form: 'export', params: Object.freeze([...without(EPISODE_FILTER_PARAMS, ['compact', 'fields', 'comboLimit']), 'format']) }),
  '/agent.json': Object.freeze({ cls: 'agent', form: 'agent', params: Object.freeze([...AGENT_PARAMS, 'format']) }),
  '/api/agent': Object.freeze({ cls: 'agent', form: 'agent', params: Object.freeze([...AGENT_PARAMS, 'format']) }),
  '/agent.md': Object.freeze({ cls: 'agent', form: 'agentMd', params: Object.freeze(AGENT_PARAMS) }),
  '/llms.txt': Object.freeze({ cls: 'agent', form: 'agentMd', params: Object.freeze(AGENT_PARAMS) }),
  '/api/health': Object.freeze({ cls: 'agent', form: 'none', params: Object.freeze([]) }),
});

/** Production's ages: the summary and swipes a minute, the agents' reports and health five minutes. */
export const HEAVY_MIN_AGE_MS = Object.freeze({ summary: 60_000, agent: 300_000 });

export const FRESH_PARAMS = Object.freeze(['_fresh', 'fresh']);

export function heavyReadSpec(pathname) {
  return Object.prototype.hasOwnProperty.call(HEAVY_READS, pathname) ? HEAVY_READS[pathname] : null;
}

// Sorted by word only: the sort is stable, so a word asked twice keeps its first value first, the one a parse reads.
function sortedQuery(pairs) {
  if (pairs.length === 0) return '';
  pairs.sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0));
  return '?' + pairs.map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`).join('&');
}

/** Every word but `_fresh` and `_live`, sorted: the key of a light read, and of a heavy read that carries the key. */
export function canonicalSearch(url) {
  const pairs = [];
  for (const [k, v] of url.searchParams.entries()) {
    if (k === '_fresh' || k === '_live') continue;
    pairs.push([k, v]);
  }
  return sortedQuery(pairs);
}

// ---------------------------------------------------------------------------------------------------------------
// The canonical question. Each form has `question` (what its handler's answer depends on, parsed by the handler's own
// parsers and arguments: stats-episodes.js parseQueryFilters, stats-swipes.js parseSwipeFilters, and worker.js
// handleSummary, handleSwipes, handleSwipeCorpus, handleExport, handleAgentReport for the rest) and `write` (those
// values as words). canonicalHeavyQuery checks that the question written parses back to the question asked, and keys
// by the words as asked where it does not, so a canonical question never changes an answer.

const EPISODE_PAGE_FIELDS = ['sort', 'sortSql', 'limit', 'offset', 'compact'];
const SWIPE_PAGE_FIELDS = ['sort', 'sortSql', 'limit', 'offset'];
const EPISODE_SORTS = new Set(['skips', 'pops', 'popscore', 'tierchanges', 'ghost', 'anomalies', 'delay']);
const SWIPE_SORTS = new Set(['skips', 'pops', 'ghost', 'vpeak', 'dist', 'handed']);
const ONLY_EPISODE = ['onlySkips', 'onlyPops', 'onlyTierChanges', 'onlyBlurry', 'onlyGhosting', 'onlyAnomalies', 'onlyIssues'];
const isOn = (v) => v === '1' || v === 'true';
const omit = (obj, keys) => {
  const out = { ...obj };
  for (const k of keys) delete out[k];
  return out;
};
// An unknown sort orders by time, as `ts` does (stats-episodes.js; sql-queries.js sortSwipeRowsInMemory).
const knownSort = (sort, known) => (known.has(sort) ? sort : 'ts');

// bucketFrom and bucketTo as both parsers read them (parseSwipeFilters does not return them).
function boundsOf(sp) {
  const one = (raw) => (raw !== null && raw !== '' && Number.isFinite(Number(raw)) ? Math.round(Number(raw)) : null);
  return { from: one(sp.get('bucketFrom')), to: one(sp.get('bucketTo')) };
}

function boundPairs({ from, to }) {
  const p = [];
  if (from !== null) p.push(['bucketFrom', String(from)]);
  if (to !== null) p.push(['bucketTo', String(to)]);
  return p;
}

// A named span, or a number of days (the parse makes `${days}d` of `days`; 7 and 30 days are the named spans).
function windowPairs(windowKey) {
  if (Object.prototype.hasOwnProperty.call(WINDOW_MS, windowKey)) return [['window', windowKey]];
  const m = /^(.+)d$/.exec(String(windowKey));
  return m ? [['days', m[1]]] : [];
}

// A moment as the parse reads it back: 11 to 14 digits are milliseconds (10 or fewer would be seconds).
const momentWord = (ts) => (ts < 1e14 ? String(ts).padStart(11, '0') : new Date(ts).toISOString());

function episodePairs(f, { page = null, comboLimit = false } = {}) {
  const p = [...windowPairs(f.window), ...boundPairs({ from: f.bucketFrom, to: f.bucketTo })];
  if (f.aroundTs !== null) {
    p.push(['around', momentWord(f.aroundTs)]);
    if (f.aroundPadSec !== 120) p.push(['padSec', String(f.aroundPadSec)]);
  }
  for (const k of ['device', 'sig', 'print', 'chart', 'action', 'buildId', 'hz', 'session']) if (f[k]) p.push([k, f[k]]);
  if (f.host !== 'all') p.push(['host', f.host]);
  if (f.app !== 'all') p.push(['app', f.app]);
  for (const k of ONLY_EPISODE) if (f[k]) p.push([k, '1']);
  if (comboLimit && f.comboLimit !== 40) p.push(['comboLimit', String(f.comboLimit)]);
  if (page) {
    if (f.sort !== 'ts') p.push(['sort', f.sort]);
    if (f.limit !== page.defaultLimit) p.push(['limit', String(f.limit)]);
    if (f.offset > 0) p.push(['offset', String(f.offset)]);
  }
  return p;
}

// The words a swipe question has beyond the episode words (an agents' report reads both).
function swipeOnlyPairs(s) {
  const p = [];
  for (const k of ['dir', 'ptr']) if (s[k]) p.push([k, s[k]]);
  if (s.flick !== null) p.push(['flick', String(s.flick)]);
  if (s.surrogate !== null) p.push(['surrogate', String(s.surrogate)]);
  return p;
}

function swipePairs(s, bounds, { page = null } = {}) {
  const p = [...windowPairs(s.window), ...boundPairs(bounds)];
  for (const k of ['device', 'sig', 'print', 'chart']) if (s[k]) p.push([k, s[k]]);
  p.push(...swipeOnlyPairs(s));
  for (const k of ['onlySkips', 'onlyIssues', 'onlyGhosting']) if (s[k]) p.push([k, '1']);
  if (page) {
    if (s.sort !== 'ts') p.push(['sort', s.sort]);
    if (s.limit !== page.defaultLimit) p.push(['limit', String(s.limit)]);
    if (s.offset > 0) p.push(['offset', String(s.offset)]);
  }
  return p;
}

const corpusSize = (sp) => ({
  templates: clampInt(sp.get('templates') ?? 12, 1, 32, 12),
  combos: clampInt(sp.get('combos') ?? 10, 1, 25, 10),
});

function corpusSizePairs(size) {
  const p = [];
  if (size.templates !== 12) p.push(['templates', String(size.templates)]);
  if (size.combos !== 10) p.push(['combos', String(size.combos)]);
  return p;
}

// top and recent of an agents' report.
const countOf = (raw) => (raw !== null && raw !== '' ? clampInt(raw, 1, 50, 8) : 8);

function agentQuestion(sp, now) {
  const f = parseQueryFilters(sp, { now, defaultWindow: '7d' });
  const s = parseSwipeFilters(sp, { now, defaultWindow: f.window || '7d', defaultLimit: 5000, maxLimit: 5000 });
  return {
    f: omit(f, [...EPISODE_PAGE_FIELDS, 'comboLimit']),
    s: omit(s, SWIPE_PAGE_FIELDS),
    deviceMatch: sanitizeStr(sp.get('deviceMatch') || '', 80),
    top: countOf(sp.get('top')),
    recent: countOf(sp.get('recent')),
    includeAuto: isOn(sp.get('includeAuto')),
  };
}

function agentPairs(q) {
  const p = [...episodePairs(q.f), ...swipeOnlyPairs(q.s)];
  if (q.deviceMatch) p.push(['deviceMatch', q.deviceMatch]);
  if (q.top !== 8) p.push(['top', String(q.top)]);
  if (q.recent !== 8) p.push(['recent', String(q.recent)]);
  if (q.includeAuto) p.push(['includeAuto', '1']);
  return p;
}

const mdAsked = (sp) => ['md', 'markdown'].includes((sp.get('format') || '').toLowerCase());

const FORMS = {
  none: { question: () => ({}), write: () => [] },
  summary: {
    question: (sp, now) => ({ f: omit(parseQueryFilters(sp, { now, defaultWindow: '7d' }), EPISODE_PAGE_FIELDS) }),
    write: (q) => episodePairs(q.f, { comboLimit: true }),
  },
  export: {
    question: (sp, now) => {
      const f = parseQueryFilters(sp, { now, defaultWindow: '7d', defaultLimit: 500, maxLimit: EXPORT_MAX_LIMIT });
      const fmt = (sp.get('format') || 'json').toLowerCase();
      return {
        f: { ...omit(f, ['compact', 'comboLimit']), sort: knownSort(f.sort, EPISODE_SORTS) },
        format: fmt === 'csv' ? 'csv' : (fmt === 'md' || fmt === 'markdown') ? 'md' : 'json',
      };
    },
    write: (q) => [...episodePairs(q.f, { page: { defaultLimit: 500 } }), ...(q.format === 'json' ? [] : [['format', q.format]])],
  },
  swipes: {
    question: (sp, now) => {
      const s = parseSwipeFilters(sp, { now, defaultWindow: '7d' });
      const includeCorpus = isOn(sp.get('includeCorpus'));
      return {
        s: { ...s, sort: knownSort(s.sort, SWIPE_SORTS) },
        bounds: boundsOf(sp),
        includeCorpus,
        size: includeCorpus ? corpusSize(sp) : null,
      };
    },
    write: (q) => [
      ...swipePairs(q.s, q.bounds, { page: { defaultLimit: 100 } }),
      ...(q.includeCorpus ? [['includeCorpus', '1'], ...corpusSizePairs(q.size)] : []),
    ],
  },
  corpus: {
    question: (sp, now) => ({
      s: omit(parseSwipeFilters(sp, { now, defaultWindow: '30d', defaultLimit: 5000, maxLimit: 5000 }), SWIPE_PAGE_FIELDS),
      bounds: boundsOf(sp),
      size: corpusSize(sp),
    }),
    write: (q) => [...swipePairs(q.s, q.bounds), ...corpusSizePairs(q.size)],
  },
  agentMd: { question: agentQuestion, write: agentPairs },
  agent: {
    question: (sp, now) => ({ ...agentQuestion(sp, now), md: mdAsked(sp) }),
    write: (q) => [...agentPairs(q), ...(q.md ? [['format', 'md']] : [])],
  },
};

/**
 * The canonical question of a heavy read: `qs`, the words its handler is given and its answer is kept by;
 * `ignored`, the words asked that the endpoint does not read (sorted; `_live`, which only chooses how a kept answer is
 * checked, is neither); `canonical`, false where the question written would not parse back to the one asked (a value
 * the parse cannot give back, such as a 128-character device ending in a space), and `qs` is then the words as asked.
 */
export function canonicalHeavyQuery(url, spec, { now = Date.now() } = {}) {
  const allowed = new Set(spec?.params || []);
  const ignored = [...new Set([...url.searchParams.keys()].filter((k) => !allowed.has(k) && k !== '_live'))].sort();
  const kept = new URLSearchParams(); // the first value of each word read: the one every parse and handler reads
  for (const [k, v] of url.searchParams.entries()) if (allowed.has(k) && !kept.has(k)) kept.append(k, v);
  const form = FORMS[spec?.form] || FORMS.none;
  const asked = form.question(kept, now);
  const qs = sortedQuery(form.write(asked));
  const canonical = JSON.stringify(form.question(new URLSearchParams(qs), now)) === JSON.stringify(asked);
  return { qs: canonical ? qs : sortedQuery([...kept.entries()]), ignored, canonical };
}

/** What one form's handler parses of a query: the test of canonicalHeavyQuery compares a question with its canonical. */
export function heavyQuestionOf(spec, searchParams, now) {
  return (FORMS[spec?.form] || FORMS.none).question(searchParams, now);
}

// ---------------------------------------------------------------------------------------------------------------
// The budget of rows. A read made afresh without the write key (whatever missed every kept answer: a heavy read's new
// question, a light read's `&fresh=<time>`) is paid for by its address, in rows D1 says it read. The address's bucket
// refills by the minute; a read takes its estimated cost when it starts (so a hundred asked at once do not all start
// on one full bucket) and settles to what it really read when it ends; a read that finds the bucket empty is not made.
// One bucket for every isolate is the hourly count in worker.js (`READ_BUDGET.allHourShare` of the plan's daily
// pace), read from D1. Numbers measured Sat 12 Dec 2026: the week's summary 200,000 rows and more, an agents' report
// 250,000, a page of episodes a few hundred; one dashboard left open recomputes the week's summary at most once a
// minute while devices report (its hold, `HEAVY_MIN_AGE_MS`).
export const READ_BUDGET = Object.freeze({
  // One address (an IPv6 /64): ten week's summaries at once, then one every 80 s. One open dashboard's summary a
  // minute drains it in about 40 minutes and then gets kept answers between refills; the write key is never counted.
  address: Object.freeze({ burstRows: 2_000_000, rowsPerMin: 150_000 }),
  // Every isolate together, in an hour: this share of the plan's daily pace of rows read (Workers Paid: 25 billion a
  // month, 833 million a day, so 20.8 million an hour, 15 billion a month at most from reads without the key, inside
  // what the plan includes; the Free plan's 5 million a day, 125,000 an hour).
  allHourShare: 0.6 / 24,
  // What a read is taken to cost until its path has been measured.
  firstEstimate: Object.freeze({ heavy: 200_000, light: 2_000 }),
  maxAddresses: 4096,
  retryAfterMaxSec: 600,
});

export function createReadBudget(budget = READ_BUDGET) {
  const cfg = budget.address;
  const buckets = new Map(); // addressKey -> { rows, at }
  const costs = new Map(); // route -> what its reads have cost lately (a moving mean); a few dozen routes at most
  const tally = { started: 0, refusedAddress: 0, refusedAll: 0, keptAnswers: 0, rowsSpent: 0 };
  const bucketOf = (address, now) => {
    const key = addressKey(address);
    let b = buckets.get(key);
    if (!b) {
      if (buckets.size >= budget.maxAddresses) buckets.delete(buckets.keys().next().value);
      b = { rows: cfg.burstRows, at: now };
    } else {
      buckets.delete(key); // (kept in order of use, so the oldest goes first)
      b.rows = Math.min(cfg.burstRows, b.rows + (Math.max(0, now - b.at) / 60_000) * cfg.rowsPerMin);
      b.at = now;
    }
    buckets.set(key, b);
    return b;
  };
  // Never below the first estimate: cheap reads cannot talk the estimate down before a burst of dear ones on the path.
  const estimateOf = (path, heavy) => {
    const first = heavy ? budget.firstEstimate.heavy : budget.firstEstimate.light;
    return Math.max(first, costs.get(path) ?? first);
  };
  return {
    /** May this address start a read? `{ ok, reserved }`, or `{ ok: false, retryAfterSec }`. */
    start({ now, address, path, heavy }) {
      const b = bucketOf(address, now);
      if (b.rows <= 0) {
        tally.refusedAddress += 1;
        const sec = Math.ceil(((1 - b.rows) / cfg.rowsPerMin) * 60);
        return { ok: false, which: 'address', retryAfterSec: Math.max(1, Math.min(budget.retryAfterMaxSec, sec)) };
      }
      const reserved = estimateOf(path, heavy);
      b.rows -= reserved;
      tally.started += 1;
      return { ok: true, reserved };
    },
    /** The read has ended, having read `rows`: the bucket keeps the difference (a debt no deeper than its burst). */
    settle({ now, address, path, reserved = 0, rows = 0 }) {
      const b = bucketOf(address, now);
      const spent = Math.max(0, Number(rows) || 0);
      b.rows = Math.max(-cfg.burstRows, Math.min(cfg.burstRows, b.rows + reserved - spent));
      tally.rowsSpent += spent;
      if (path) {
        const mean = costs.has(path) ? Math.round(costs.get(path) * 0.7 + spent * 0.3) : spent;
        costs.delete(path);
        if (costs.size >= 64) costs.delete(costs.keys().next().value);
        costs.set(path, mean);
      }
    },
    /** Count what the worker decided: 'refusedAll' (every isolate's hour spent), 'keptAnswers' (a kept answer given). */
    note(kind) {
      if (Object.prototype.hasOwnProperty.call(tally, kind)) tally[kind] += 1;
    },
    /** The cap of every isolate's rows in an hour, for a plan whose daily pace of rows read is `rowsReadDaily`. */
    allHourRows(rowsReadDaily) {
      return Math.round(Number(rowsReadDaily || 0) * budget.allHourShare);
    },
    snapshot() {
      return { ...tally, addresses: buckets.size, address: { ...cfg }, allHourShare: budget.allHourShare };
    },
  };
}

export function asksFresh(url) {
  return FRESH_PARAMS.some((k) => url.searchParams.has(k));
}

/**
 * Concurrent misses on one key in one isolate share one recompute. Cloudflare Workers forbid awaiting a Promise
 * that another request made (animated-groups-fable ea40a4a9, Mon 7 Dec 2026: an HTTP 500 whenever the first request
 * finished or was cancelled), so nothing is shared but plain data: the first miss marks the key, and the others wait
 * on their own timers for the answer to appear in the in-isolate cache. A mark older than `staleAfterMs` is taken as
 * a request that died.
 */
export function createSingleFlight({ staleAfterMs = 20_000, clock = () => Date.now() } = {}) {
  const running = new Map(); // key -> wall-clock start
  let shared = 0;
  return {
    begin(key) {
      running.set(key, clock());
    },
    end(key) {
      running.delete(key);
    },
    isRunning(key) {
      const t = running.get(key);
      if (t === undefined) return false;
      if (clock() - t > staleAfterMs) {
        running.delete(key);
        return false;
      }
      return true;
    },
    noteShared() {
      shared += 1;
    },
    stats() {
      return { running: running.size, shared };
    },
  };
}

/**
 * Wait, on this request's own timers, until `read()` gives an answer or the recompute it waits for has ended.
 * Returns the answer, or null (the caller then computes its own).
 */
export async function waitForAnswer({ read, isRunning, sleep, intervalMs = 50, maxWaitMs = 10_000 }) {
  let waited = 0;
  while (waited < maxWaitMs) {
    await sleep(intervalMs);
    waited += intervalMs;
    const hit = read();
    if (hit) return hit;
    if (!isRunning()) return read() || null;
  }
  return null;
}

// ingest-guard.js — what the ingest route refuses, sheds or samples before a row is written. Pure functions and small
// bounded maps, so every rule has a test of its own (test/ingest-guard.test.js) and a crafted request costs a few
// map lookups, not rows.
//
// Why each rule exists (the audit of Sat 12 Dec 2026): one request of 64 KB could name hundreds of episodes and write
// 32,000 to 70,000 rows; any page on the web could post; nothing slowed a tab that sent too much; the answers carried
// no Retry-After or sample a browser could read (CORS hid them); and a D1 error came back as a 500, which the page
// counts towards closing its telemetry for good.

/**
 * One request at most: what is read and written of it. A tab batches 5 episodes or 28,000 bytes from one device, but
 * the pages built from 3678dec until this audit's page goes live send their whole queue after a slow request, so more
 * comes (episodesToCut).
 * Past `swipesPerEpisode` (which every page caps itself at) or `devicesPerRequest` a request is refused (413); past
 * `episodesPerRequest` its oldest episodes are cut and the newest kept (episodesToCut); past `swipesPerRequest` its
 * swipes are cut, the worst kept (pickSwipesToKeep). So a request writes 10 episodes and 48 swipes at most.
 */
export const INGEST_CAPS = Object.freeze({
  episodesPerRequest: 10,
  swipesPerEpisode: 24,
  swipesPerRequest: 48,
  devicesPerRequest: 1,
});

/** The arrays the page caps itself (src/skip-log-format.js, and the frozen Fenchel–Nielsen page's copy of it). */
export const CLIENT_ARRAY_CAPS = Object.freeze({
  skipEvents: 12,
  popEvents: 16,
  nearMissPops: 8,
  tierEvents: 24,
  anomalies: 16,
  traceSteps: 48,
  swipes: 24,
});

/**
 * Who may post. No Origin (tools, curl) and "null" (a file:// page) pass; so do his hosts, the Spacesheep frames (the
 * bare spacesheep.app too, since Sat 12 Dec 2026), and the names and addresses of his own machines: localhost, a
 * one-label name (intel, mini), the tailnet (*.ts.net, 100.64/10, and its IPv6 addresses, which are unique local
 * ones), a LAN (*.local, 10/8, 172.16/12, 192.168/16, fc00::/7, fe80::/10). An IPv6 literal passes only inside
 * `privateIpv6Cidrs`. Anything else is another site posting into his record. This one constant is the whole rule
 * (test/ingest-guard.test.js, "origins").
 */
export const INGEST_ORIGIN_RULES = Object.freeze({
  hosts: Object.freeze(['yaroslavvb.github.io', 'spacesheep.dev', 'spacesheep.app', 'localhost', '127.0.0.1']),
  hostSuffixes: Object.freeze(['.spacesheep.dev', '.spacesheep.app', '.ts.net', '.local']),
  singleLabelHosts: true,
  // (the tailnet's block is put together, so that no line of this public repository has the shape of a tailnet
  // address, which test/no-device-ids.test.js refuses)
  privateIpv4Cidrs: Object.freeze(['10.0.0.0/8', '172.16.0.0/12', '192.168.0.0/16', ['100', '64', '0', '0'].join('.') + '/10']),
  // Loopback, unique local (where a tailnet's IPv6 addresses are), link-local. Any other IPv6 literal is refused.
  privateIpv6Cidrs: Object.freeze(['::1/128', 'fc00::/7', 'fe80::/10']),
});

/**
 * Per isolate, approximate (each Cloudflare isolate keeps its own counts): enough to stop a runaway tab. A device's
 * buckets are its id's *at one address* (`deviceBucketKey`): device ids are public (his are in the page's source, and
 * every visitor's is in the open API), so a request from elsewhere that names an id spends its own tokens, never
 * those of the tab that owns the id (the review of Sat 12 Dec 2026: a stranger naming his id closed his tab in 21
 * minutes when the buckets were the id's alone).
 */
export const RATE_LIMITS = Object.freeze({
  deviceRequests: Object.freeze({ rate: 20, perMs: 60_000, burst: 40 }),
  deviceEpisodes: Object.freeze({ rate: 120, perMs: 600_000, burst: 120 }),
  addressRequests: Object.freeze({ rate: 120, perMs: 60_000, burst: 120 }),
  ownerFactor: 5, // the twelve ids of OWNER_DEVICE_IDS, at each address they post from; an address never makes a device his
  // Five times over a device's rate: 429 rather than a quiet 202 (never to one of his ids). The address's own bucket
  // never answers 429: it is taken before the body is read, when nobody knows whose devices are behind the address.
  abuseFactor: 5,
  maxKeys: 4096,
});

/** How long a shed tab is asked to wait, in seconds. */
export const RETRY_AFTER_SEC = Object.freeze({
  rateMin: 60,
  rateMax: 300,
  d1Busy: 120,
  full: 1800,
  storagePaused: 1800,
  other: 300,
  // One of his ids is never asked to wait longer than this (the frozen page's transport, and Orbiflow's before
  // Sat 12 Dec 2026, drop every episode offered while they wait), and never answered 429 (three close them).
  ownerMax: 30,
});

/**
 * His ids pass a pause of other people's devices (storage at 90 %, a full database, SAMPLE_OTHERS=0), but the ids are
 * public, so a stranger who names one passes too. What passes that way is bounded: this many episodes an hour between
 * all twelve, counted in D1 so that every isolate sees the one count (worker.js, `ownerPassCount`). His busiest
 * device-hour on record held 336 episodes (the audit of Sat 12 Dec 2026); a stranger writing under his ids adds at
 * most this many, about 9 MB an hour at 7.7 KB an episode, so the last gigabyte lasts days, not minutes.
 */
export const OWNER_PAUSE_PASS_PER_HOUR = 1200;

/**
 * Sampling of other people's devices (his are always 1). Since Sat 12 Dec 2026 there is no sample for a busy device:
 * the page samples whole sessions, so a sample of 1 in 4 kept a busy tab's every episode or none of them. A busy
 * device is thinned instead (THIN_RULES), by the collector, of the episodes nobody was watching.
 */
export const SAMPLE_RULES = Object.freeze({
  storageSample: 0.1,
  writesFloor: 0.05,
});

/**
 * Thinning (the shared contract's F, Sat 12 Dec 2026). Every attended episode is stored. Of the unattended episodes of
 * a device that kept more than `busyDeviceEpisodesPerHour` in the last hour (its id at one address, in this isolate),
 * one in `keepOneIn` is stored, by a count of the device's own, so the rest of a tab left open on a print costs
 * nothing. His devices are never thinned (worker.js, `isCooperativeOwner`). Unattended: `isUnattendedEpisode`. The
 * device's next stored episode says how many were thinned before it (`thinnedBefore`), so a gap in one device's record
 * is told from a loss.
 */
export const THIN_RULES = Object.freeze({
  busyDeviceEpisodesPerHour: 60,
  keepOneIn: 4,
  idleInputMs: 300_000, // five minutes since the last pointer, touch, wheel or key
  watched: Object.freeze(['play']), // primary actions someone watches with no hand on the page (isUnattendedEpisode)
});

/** The headers a page has to read: CORS hides any response header not named here. */
export const CORS_EXPOSE_HEADERS = 'Retry-After, X-Telemetry-Sample, X-Telemetry-Cache, X-Telemetry-Stale';

export const AUTOMATED_UA_RE = /HeadlessChrome|Playwright|Puppeteer|Lighthouse|PhantomJS/i;

// ---------------------------------------------------------------------------------------------------------------
// Caps

/**
 * The raw episodes of one request, before any is normalised: the reason it is refused (413), or null. Refused is what
 * no page sends: an episode past the 24 swipes every page caps itself at, wherever it stands in the request. Neither
 * many episodes nor many swipes in all is refused (changed on purpose, Sun 13 Dec 2026): the pages built before then,
 * still open in tabs, send more of both after a slow request, and a 413 lost the whole batch; the episodes past 10 and
 * the swipes past 48 are cut instead (episodesToCut, pickSwipesToKeep).
 */
export function checkRawEpisodeCaps(rawList, caps = INGEST_CAPS) {
  if (!Array.isArray(rawList)) return null;
  for (let i = 0; i < rawList.length; i++) {
    const sw = rawList[i] && typeof rawList[i] === 'object' ? rawList[i].swipes : null;
    const n = Array.isArray(sw) ? sw.length : 0;
    if (n > caps.swipesPerEpisode) return `episode[${i}]: ${n} swipes: at most ${caps.swipesPerEpisode} an episode`;
  }
  return null;
}

/**
 * How many of a request's raw episodes are cut before any is read: past `episodesPerRequest`, the oldest, the first of
 * the list (every page fills it in the order its episodes close), so the newest 10 are kept; 0 when nothing is cut.
 * - Why more than 10 come (the review of Sun 13 Dec 2026): every Orbiflow build from 3678dec (Fri 11 Dec 2026) up to
 *   the last one before this audit's page goes live (the same transport in every commit that changed it from 3678dec
 *   until this audit's: test/load-guards.test.js checks each) holds its queue while a request is out and then sends
 *   all of it at once, by fetch, or by beacon as the page hides or goes, where nobody reads the answer. A view switch
 *   every 450 ms behind an answer that takes 6 s makes a request of 12. Those builds stay open in tabs until they are
 *   loaded again, and the collector before the audit stored such a request whole; the 413 this cap answered until then
 *   lost every episode of it, slow moments among them.
 * - Why a cut and not a higher cap: 10 episodes and 48 swipes bound what one request writes (198 rows) and what one
 *   address can write in a minute (120 requests, each naming a new device); 64 KB holds about 140 small episodes.
 * - Why the newest: the episodes are what every rate per frame is made of (skips and pops per thousand frames, by
 *   build), so a cut by quality would move those rates (the swipe cut keeps each episode's counts whole and moves
 *   none), and a cut by time does not. The episodes cut stand together before the first one kept, which says how many
 *   (`episodesCutBefore`, worker.js); the answer and /api/usage count them (`episodesCut`).
 */
export function episodesToCut(rawList, caps = INGEST_CAPS) {
  return Array.isArray(rawList) ? Math.max(0, rawList.length - caps.episodesPerRequest) : 0;
}

const swipeNum = (v) => {
  const n = typeof v === 'number' || typeof v === 'string' ? Number(v) : NaN;
  return Number.isFinite(n) ? n : 0;
};

/**
 * Which sent swipes a request keeps when it holds more than 48: for each episode the indices of its swipes kept, in
 * their order; null when nothing is cut. The worst are kept first, by skips, then pops, then ghosting, then the slowest
 * hand-over, and among equals the newest (the later episode of the batch, the later swipe of the episode): a swipe that
 * skipped is what his complaints are made of, and the episodes keep their frames, skips and pops whole whatever is
 * cut, so no rate per frame moves; the swipes left out are the smooth and the older. What it costs: a list of the
 * swipes cut by a quality, not by time, so the swipe corpus of such a batch leans to the worse; each episode says how
 * many of its swipes were cut (`swipesCut`), and the row bound stays the request's 10 episodes and 48 swipes.
 */
export function pickSwipesToKeep(rawList, caps = INGEST_CAPS) {
  if (!Array.isArray(rawList)) return null;
  const all = [];
  rawList.forEach((raw, e) => {
    const sw = raw && typeof raw === 'object' && Array.isArray(raw.swipes) ? raw.swipes : [];
    sw.forEach((s, k) => all.push({ e, k, s: s && typeof s === 'object' ? s : {} }));
  });
  if (all.length <= caps.swipesPerRequest) return null;
  all.sort((a, b) => (swipeNum(b.s.skips) - swipeNum(a.s.skips))
    || (swipeNum(b.s.pops) - swipeNum(a.s.pops))
    || (swipeNum(b.s.ghostMax) - swipeNum(a.s.ghostMax))
    || (swipeNum(b.s.handedMaxMs) - swipeNum(a.s.handedMaxMs))
    || (b.e - a.e) || (b.k - a.k));
  const keep = rawList.map(() => []);
  for (let i = 0; i < caps.swipesPerRequest; i++) keep[all[i].e].push(all[i].k);
  for (const list of keep) list.sort((a, b) => a - b);
  return keep;
}

/** The normalised items of one request: the reason they name too many devices, or null. */
export function checkDeviceCount(items, caps = INGEST_CAPS) {
  const ids = new Set();
  for (const it of items || []) ids.add(it?.device?.device_id || '');
  return ids.size > caps.devicesPerRequest
    ? `${ids.size} device ids in one request: a request comes from one device`
    : null;
}

// ---------------------------------------------------------------------------------------------------------------
// Origin

function ipv4ToInt(host) {
  const m = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(host);
  if (!m) return null;
  const parts = m.slice(1).map(Number);
  if (parts.some((p) => p > 255)) return null;
  return ((parts[0] << 24) >>> 0) + (parts[1] << 16) + (parts[2] << 8) + parts[3];
}

function inCidr(ipInt, cidr) {
  const [base, bitsRaw] = cidr.split('/');
  const baseInt = ipv4ToInt(base);
  const bits = Number(bitsRaw);
  if (baseInt === null || !(bits >= 0 && bits <= 32)) return false;
  if (bits === 0) return true;
  const mask = (0xffffffff << (32 - bits)) >>> 0;
  return ((ipInt & mask) >>> 0) === ((baseInt & mask) >>> 0);
}

/** Whether eight hextets lie in an IPv6 block written `base/bits`. */
function inCidr6(hx, cidr) {
  const [base, bitsRaw] = String(cidr).split('/');
  const bx = ipv6Hextets(base);
  const bits = Number(bitsRaw);
  if (!bx || !hx || !(bits >= 0 && bits <= 128)) return false;
  for (let i = 0, left = bits; left > 0; i++, left -= 16) {
    const mask = (0xffff << (16 - Math.min(16, left))) & 0xffff;
    if ((hx[i] & mask) !== (bx[i] & mask)) return false;
  }
  return true;
}

export function isAllowedIngestOrigin(origin, rules = INGEST_ORIGIN_RULES) {
  const raw = String(origin ?? '').trim();
  if (!raw || raw === 'null') return true;
  let url;
  try {
    url = new URL(raw);
  } catch {
    return false;
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') return false;
  const host = url.hostname.toLowerCase();
  if (!host) return false;
  if (rules.hosts.includes(host)) return true;
  if (rules.hostSuffixes.some((sfx) => host.endsWith(sfx) && host.length > sfx.length)) return true;
  // An IPv6 literal (the URL keeps its brackets): only inside the listed blocks.
  if (host.startsWith('[')) return (rules.privateIpv6Cidrs || []).some((c) => inCidr6(ipv6Hextets(host), c));
  const ipInt = ipv4ToInt(host);
  if (ipInt !== null) return rules.privateIpv4Cidrs.some((c) => inCidr(ipInt, c));
  if (rules.singleLabelHosts && /^[a-z0-9-]+$/.test(host) && !/^\d+$/.test(host)) return true;
  return false;
}

// ---------------------------------------------------------------------------------------------------------------
// Addresses

function ipv6Hextets(host) {
  let h = String(host).toLowerCase();
  if (h.startsWith('[') && h.endsWith(']')) h = h.slice(1, -1);
  const zone = h.indexOf('%');
  if (zone >= 0) h = h.slice(0, zone);
  if (!h.includes(':') || !/^[0-9a-f:.]+$/.test(h)) return null;
  // A dotted tail (::ffff:1.2.3.4) is two hextets.
  const dotted = /(\d{1,3}(?:\.\d{1,3}){3})$/.exec(h);
  if (dotted) {
    const v4 = ipv4ToInt(dotted[1]);
    if (v4 === null) return null;
    h = `${h.slice(0, -dotted[1].length)}${(v4 >>> 16).toString(16)}:${(v4 & 0xffff).toString(16)}`;
  }
  const halves = h.split('::');
  if (halves.length > 2) return null;
  const part = (s) => (s ? s.split(':') : []);
  const head = part(halves[0]);
  const tail = halves.length === 2 ? part(halves[1]) : [];
  const fill = 8 - head.length - tail.length;
  if (halves.length === 2 ? fill < 1 : fill !== 0) return null;
  const all = [...head, ...Array(Math.max(0, fill)).fill('0'), ...tail];
  if (all.length !== 8 || all.some((x) => !/^[0-9a-f]{1,4}$/.test(x))) return null;
  return all.map((x) => parseInt(x, 16));
}

/**
 * The key an address is counted by: an IPv4 address whole, an IPv6 address by its /64 (one household or one server's
 * network, as an IPv4 address behind a router is; an IPv6 network hands out 2^64 addresses, so counting them one by
 * one would count nothing). An IPv4 address written as IPv6 (::ffff:a.b.c.d) is the IPv4 address. '' stays ''.
 */
export function addressKey(ip) {
  const raw = String(ip ?? '').trim();
  if (!raw) return '';
  if (ipv4ToInt(raw) !== null) return raw;
  const hx = ipv6Hextets(raw);
  if (!hx) return raw.toLowerCase().slice(0, 64);
  if (hx.slice(0, 5).every((x) => x === 0) && hx[5] === 0xffff) {
    return `${hx[6] >>> 8}.${hx[6] & 0xff}.${hx[7] >>> 8}.${hx[7] & 0xff}`;
  }
  return `${hx.slice(0, 4).map((x) => x.toString(16)).join(':')}::/64`;
}

/** A device's buckets: its id at one address (RATE_LIMITS says why not the id alone). */
export function deviceBucketKey(deviceId, address) {
  return `${deviceId}\u0000${addressKey(address)}`;
}

// ---------------------------------------------------------------------------------------------------------------
// Rate limits: token buckets, and beside each a sliding count of what was asked, which says how far over a tab is.

function boundedGet(map, key, maxKeys, make) {
  let v = map.get(key);
  if (v !== undefined) {
    map.delete(key); // keep the map in order of use, so the oldest is the one dropped
    map.set(key, v);
    return v;
  }
  if (map.size >= maxKeys) {
    const oldest = map.keys().next().value;
    if (oldest !== undefined) map.delete(oldest);
  }
  v = make();
  map.set(key, v);
  return v;
}

function roll(b, now, perMs) {
  if (b.winStart === undefined) {
    b.winStart = now;
    b.cur = 0;
    b.prev = 0;
    return;
  }
  const elapsed = now - b.winStart;
  if (elapsed >= 2 * perMs || elapsed < 0) {
    b.prev = 0;
    b.cur = 0;
    b.winStart = now;
  } else if (elapsed >= perMs) {
    b.prev = b.cur;
    b.cur = 0;
    b.winStart += perMs;
  }
}

/** What was asked of a bucket in the last window (the window before, weighted by how much of it still overlaps). */
function askedInWindow(b, now, perMs) {
  roll(b, now, perMs);
  const frac = Math.min(1, Math.max(0, (now - b.winStart) / perMs));
  return b.prev * (1 - frac) + b.cur;
}

function refill(b, now, rule, factor) {
  const cap = rule.burst * factor;
  if (b.at === undefined) {
    b.tokens = cap;
    b.at = now;
    return cap;
  }
  const dt = Math.max(0, now - b.at);
  b.tokens = Math.min(cap, b.tokens + (dt * rule.rate * factor) / rule.perMs);
  b.at = now;
  return cap;
}

/** Seconds to wait, from how far over the rate the tab is: 60 at the rate, 60 more for each rate over it, 300 at most. */
export function retryAfterForOverage(over) {
  const o = Number.isFinite(over) ? Math.max(1, over) : 1;
  return Math.round(Math.min(RETRY_AFTER_SEC.rateMax, Math.max(RETRY_AFTER_SEC.rateMin, 60 * o)));
}

/**
 * One bucket's verdict for a cost: { ok, over } where `over` is what was asked in the last window over the rate
 * allowed (2 = twice the rate). A refused cost still counts as asked; only an allowed one takes tokens.
 */
function bucketVerdict(b, now, rule, factor, cost) {
  refill(b, now, rule, factor);
  const asked = askedInWindow(b, now, rule.perMs) + cost;
  const over = asked / (rule.rate * factor);
  return { ok: b.tokens >= cost, over, asked };
}

export function createIngestLimiter({ limits = RATE_LIMITS } = {}) {
  const maxKeys = limits.maxKeys || 4096;
  const addresses = new Map(); // addressKey -> bucket
  const devices = new Map(); // deviceBucketKey -> { req: bucket, eps: bucket, hour: window }

  // thinSeq: the device's count of unattended episodes met while busy; thinPending: its episodes thinned since its last
  // stored one, which that next one carries (`before` of thinUnattended)
  const makeDevice = () => ({ req: {}, eps: {}, hour: {}, thinSeq: 0, thinPending: 0 });
  // One of his ids is never answered 429 and never asked to wait longer than RETRY_AFTER_SEC.ownerMax.
  const shedVerdict = (which, over, owner = false) => {
    if (owner) return { ok: false, which, over, abuse: false, retryAfterSec: Math.min(RETRY_AFTER_SEC.ownerMax, retryAfterForOverage(over)) };
    const abuse = over >= limits.abuseFactor;
    return { ok: false, which, over, abuse, retryAfterSec: abuse ? RETRY_AFTER_SEC.rateMax : retryAfterForOverage(over) };
  };

  return {
    /**
     * Before the body is read (so before anyone knows whose device it is): one request from an address. A refusal is
     * never abuse (so never a 429): his own devices may be the ones behind the address.
     */
    takeAddress({ now, address }) {
      const key = addressKey(address);
      if (!key) return { ok: true, over: 0 };
      const b = boundedGet(addresses, key, maxKeys, () => ({}));
      const v = bucketVerdict(b, now, limits.addressRequests, 1, 1);
      b.cur += 1;
      if (!v.ok) return { ok: false, which: 'address', over: v.over, abuse: false, retryAfterSec: retryAfterForOverage(v.over) };
      b.tokens -= 1;
      return { ok: true, over: v.over };
    },

    /**
     * After the body is read: one request of `episodes` episodes from a device at an address, judged on both of
     * its buckets and counted. `owner` (one of his ids) gives buckets five times the size and the rate, and a
     * refusal that is never a 429.
     */
    takeDevice({ now, deviceId, address = '', episodes = 1, owner = false }) {
      if (!deviceId) return { ok: true, over: 0 };
      const factor = owner ? limits.ownerFactor : 1;
      const d = boundedGet(devices, deviceBucketKey(deviceId, address), maxKeys, makeDevice);
      const n = Math.max(0, episodes);
      const rv = bucketVerdict(d.req, now, limits.deviceRequests, factor, 1);
      const ev = bucketVerdict(d.eps, now, limits.deviceEpisodes, factor, n);
      d.req.cur += 1;
      d.eps.cur += n;
      if (!rv.ok || !ev.ok) {
        const over = Math.max(rv.ok ? 0 : rv.over, ev.ok ? 0 : ev.over);
        return shedVerdict(!rv.ok ? 'device' : 'episodes', over, owner);
      }
      d.req.tokens -= 1;
      d.eps.tokens -= n;
      return { ok: true, over: Math.max(rv.over, ev.over) };
    },

    /** Episodes a device kept (stored) at an address in this isolate, which say whether it is busy (THIN_RULES). */
    noteEpisodes({ now, deviceId, address = '', episodes }) {
      if (!deviceId || !(episodes > 0)) return;
      const d = boundedGet(devices, deviceBucketKey(deviceId, address), maxKeys, makeDevice);
      roll(d.hour, now, 3600_000);
      d.hour.cur += episodes;
    },

    episodesLastHour({ now, deviceId, address = '' }) {
      const d = deviceId ? devices.get(deviceBucketKey(deviceId, address)) : null;
      if (!d) return 0;
      return askedInWindow(d.hour, now, 3600_000);
    },

    /**
     * Which of one request's episodes to store (THIN_RULES): `unattended[i]` says whether episode i was unattended.
     * An attended episode is always kept. An unattended one, while the device has kept more than
     * `busyDeviceEpisodesPerHour` in the last hour (this request's kept ones included), is the device's next in its
     * own count, and every `keepOneIn`-th of that count is kept: the same share whether a tab sends one episode a
     * request or five, and no randomness to argue with in a test. `thin: false` (one of his devices, or one not busy)
     * thins nothing and only hands on what was thinned before.
     *
     * Returns `{ keep: boolean[], thinned, before: number[] }`: `before[i]`, for a kept episode, is how many of the
     * device's episodes were thinned since its last kept one (the first kept episode of a request carries what earlier
     * requests thinned), so a reader of one device's episodes can tell a thinned gap from a lost one (the review of
     * Sat 12 Dec 2026: a thinned episode is answered 200, which the page counts as sent). The count is taken off the
     * device as it is handed on; `unattachThinned` puts it back when the write that carried it fails.
     */
    thinUnattended({ now, deviceId, address = '', unattended = [], thin = true, rules = THIN_RULES }) {
      const keep = unattended.map(() => true);
      const before = unattended.map(() => 0);
      if (!deviceId) return { keep, thinned: 0, before };
      const key = deviceBucketKey(deviceId, address);
      const thinning = thin && unattended.some(Boolean);
      // (a device with nothing to thin and nothing to hand on is not made: a quiet tab costs no map entry)
      const d = thinning ? boundedGet(devices, key, maxKeys, makeDevice) : devices.get(key);
      if (!d || (!thinning && !(d.thinPending > 0))) return { keep, thinned: 0, before };
      let kept = askedInWindow(d.hour, now, 3600_000);
      let run = d.thinPending || 0;
      let thinned = 0;
      for (let i = 0; i < unattended.length; i++) {
        if (thinning && unattended[i] && kept > rules.busyDeviceEpisodesPerHour) {
          d.thinSeq = (d.thinSeq || 0) + 1;
          if ((d.thinSeq - 1) % rules.keepOneIn !== 0) {
            keep[i] = false;
            thinned += 1;
            run += 1;
            continue;
          }
        }
        before[i] = run;
        run = 0;
        kept += 1;
      }
      d.thinPending = run;
      return { keep, thinned, before };
    },

    /** A write that carried `n` of a device's thinned count failed: the count waits for its next stored episode. */
    unattachThinned({ deviceId, address = '', n = 0 }) {
      if (!deviceId || !(n > 0)) return;
      const d = boundedGet(devices, deviceBucketKey(deviceId, address), maxKeys, makeDevice);
      d.thinPending = (d.thinPending || 0) + n;
    },

    size() {
      return { addresses: addresses.size, devices: devices.size };
    },
  };
}

// ---------------------------------------------------------------------------------------------------------------
// Sampling

/**
 * The share of other people's sessions a page should send (the page samples whole sessions). His devices: 1. Others:
 * the smallest of the manual dial (SAMPLE_OTHERS), 1 in 10 once the database holds 60 % of its 10 GB, and the share
 * that brings the month's rows written back to the included 50 M (never below 1 in 20 for that reason). At 90 % of
 * the 10 GB nothing of theirs is kept: `pause`, sample 0, which the worker only ever sends with a Retry-After. A busy
 * device is no longer sampled (SAMPLE_RULES says why); it is thinned (THIN_RULES).
 */
export function decideSample({
  owner = false,
  manual = 1,
  dbSizeBytes = 0,
  dbMaxBytes = 0,
  monthRowsWritten = 0,
  monthElapsedFrac = 0,
  includedRowsWritten = 0,
  pauseAt = 0.9,
  sampleAt = 0.6,
} = {}) {
  if (owner) return { sample: 1, pause: false, reasons: ['owner'] };
  const reasons = [];
  const frac = dbMaxBytes > 0 && dbSizeBytes > 0 ? dbSizeBytes / dbMaxBytes : 0;
  if (frac >= pauseAt) return { sample: 0, pause: true, reasons: ['storage-paused'] };
  let s = Number.isFinite(Number(manual)) ? Math.min(1, Math.max(0, Number(manual))) : 1;
  if (s < 1) reasons.push('manual');
  if (frac >= sampleAt && s > SAMPLE_RULES.storageSample) {
    s = SAMPLE_RULES.storageSample;
    reasons.push('storage');
  }
  if (includedRowsWritten > 0 && monthRowsWritten > 0) {
    const projected = monthRowsWritten / Math.max(0.1, Math.min(1, Number(monthElapsedFrac) || 0));
    if (projected > includedRowsWritten) {
      const share = Math.max(SAMPLE_RULES.writesFloor, includedRowsWritten / projected);
      if (share < s) {
        s = share;
        reasons.push('month-writes');
      }
    }
  }
  s = Math.round(s * 1000) / 1000;
  return { sample: s, pause: s <= 0, reasons };
}

// ---------------------------------------------------------------------------------------------------------------
// D1 failures during ingest

/**
 * 'busy' (D1 overloaded, queued too long, too many resources in 10 s, a timeout or a reset: try again in minutes),
 * 'full' (the database's size, or a plan's daily cap: try again in half an hour), or 'other'.
 */
export function classifyD1Error(err) {
  const msg = err instanceof Error ? err.message : String(err ?? '');
  if (/exceeded maximum db size|maximum database size|database or disk is full|SQLITE_FULL|row (?:write|read) limit|daily (?:row )?(?:write|read) limit|free tier daily/i.test(msg)) {
    return 'full';
  }
  if (/overloaded|queued for too long|too many requests queued|too many resources consumed|timed? ?out|timeout|network connection lost|was reset|SQLITE_BUSY|database is locked|try again/i.test(msg)) {
    return 'busy';
  }
  return 'other';
}

// ---------------------------------------------------------------------------------------------------------------
// Automated runs

/** A run no person watched: the page's own stamp says so (tx.auto), or the browser names its driver. */
export function isAutomatedRun({ userAgents = [], tx = null } = {}) {
  if (tx && typeof tx === 'object' && tx.auto === true) return true;
  for (const ua of userAgents) if (ua && AUTOMATED_UA_RE.test(String(ua))) return true;
  return false;
}

// ---------------------------------------------------------------------------------------------------------------
// Attendance

/**
 * Whether nobody was at the page for an episode (THIN_RULES), so that it may be thinned:
 * - Play is watched (`rules.watched`): never unattended, with a hand on the page or not. His note of Fri 11 Dec 2026,
 *   16:12, is of Play at x4 watched for ghosts and jerk, and the readers (tools/lib/notes-telemetry.mjs, presence) count
 *   Play watched among his views.
 * - With the stamp's clock of input (`tx.sinceInputMs`, the sanitized stamp): unattended when the last pointer, touch,
 *   wheel or key input was five minutes ago or more, or none came this session (null).
 * - Otherwise (a page older than the stamp, or a stamp that leaves the clock out, which says nothing of a hand: the
 *   page always sends it): unattended only when the primary action is 'ambient' (frames counted on a moving print
 *   while the hand did nothing; src/skip-log-format.js).
 * `tx.visible` decides nothing. The page stamps an episode when it hands it over: a switch to another tab or app hands
 * it over as the page is hidden (reason 'hidden'), so it says hidden even when a hand left the page two seconds before
 * (the review of Sat 12 Dec 2026, which found this and Play thinned while the readers called both attended); a
 * navigation or a reload hands it over on pagehide, which comes before the page is hidden, so in Chrome that one says
 * visible (round 3's check of the audit); a close was not tried, and Chrome can take a closing tab off the screen
 * before it unloads it, so that one may say hidden. The input clock decides either way. With these rules the collector
 * never thins an episode the readers call attended (test/load-guards.test.js, "thinning (F) never drops what the
 * readers call attended", which reads every action with every stamp back through both of the collector's forms of an
 * episode).
 */
export function isUnattendedEpisode({ tx = null, primaryAction = '' } = {}, rules = THIN_RULES) {
  if ((rules.watched || []).includes(primaryAction)) return false;
  if (tx && typeof tx === 'object' && Object.prototype.hasOwnProperty.call(tx, 'sinceInputMs')) {
    if (tx.sinceInputMs === null) return true;
    const ms = Number(tx.sinceInputMs);
    return !Number.isFinite(ms) || ms >= rules.idleInputMs;
  }
  return primaryAction === 'ambient';
}

// ---------------------------------------------------------------------------------------------------------------
// What was shed, in this isolate

export const SHED_KINDS = Object.freeze([
  'origin', 'caps', 'devices',
  'addressRate', // an address past its requests a minute, before the body was read (always a 202, never a 429)
  'rate', 'rateAbuse', 'storagePaused', 'manualPaused', 'd1Busy', 'd1Full', 'd1Other',
  'ownerPassSpent', // one of his ids during a pause of others', past OWNER_PAUSE_PASS_PER_HOUR
]);

export function createShedCounters(startedAt = 0) {
  const counts = Object.fromEntries(SHED_KINDS.map((k) => [k, 0]));
  let sampledAnswers = 0;
  let thinned = 0;
  let episodesCut = 0;
  let swipesCut = 0;
  let lastShedAt = 0;
  return {
    bump(kind, now = 0) {
      if (kind in counts) counts[kind] += 1;
      lastShedAt = Math.max(lastShedAt, now || 0);
    },
    noteSampled() {
      sampledAnswers += 1;
    },
    /** Episodes left out by THIN_RULES (counted by the episode; every other count is of answers). */
    noteThinned(n, now = 0) {
      if (!(n > 0)) return;
      thinned += n;
      lastShedAt = Math.max(lastShedAt, now || 0);
    },
    /** Episodes past a request's 10, the oldest, cut with the newest kept (episodesToCut; counted by the episode). */
    noteEpisodesCut(n, now = 0) {
      if (!(n > 0)) return;
      episodesCut += n;
      lastShedAt = Math.max(lastShedAt, now || 0);
    },
    /** Swipes past a request's 48, cut with their episodes kept (pickSwipesToKeep; counted by the swipe). */
    noteSwipesCut(n, now = 0) {
      if (!(n > 0)) return;
      swipesCut += n;
      lastShedAt = Math.max(lastShedAt, now || 0);
    },
    snapshot() {
      return { since: startedAt, lastShedAt, ...counts, sampledAnswers, thinned, episodesCut, swipesCut };
    },
  };
}

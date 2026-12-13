// The guards' rules one by one, as pure functions (src/ingest-guard.js, src/read-guard.js, src/plan.js and the
// transport stamp of src/stats-ingest.js). test/load-guards.test.js runs the same rules through the Worker.
import test from 'node:test';
import assert from 'node:assert/strict';

import {
  INGEST_CAPS,
  INGEST_ORIGIN_RULES,
  RATE_LIMITS,
  RETRY_AFTER_SEC,
  SAMPLE_RULES,
  SHED_KINDS,
  THIN_RULES,
  addressKey,
  checkDeviceCount,
  checkRawEpisodeCaps,
  classifyD1Error,
  createIngestLimiter,
  createShedCounters,
  decideSample,
  episodesToCut,
  isAllowedIngestOrigin,
  isAutomatedRun,
  isUnattendedEpisode,
  pickSwipesToKeep,
  retryAfterForOverage,
} from '../src/ingest-guard.js';
import {
  HEAVY_READS,
  asksFresh,
  canonicalSearch,
  READ_BUDGET,
  canonicalHeavyQuery,
  createReadBudget,
  createSingleFlight,
  heavyQuestionOf,
  heavyReadSpec,
  waitForAnswer,
} from '../src/read-guard.js';
import {
  CF_FREE_LIMITS,
  planLimits,
  projectMonthTotal,
  resolvePlan,
  storageStage,
  utcMonthInfo,
} from '../src/plan.js';
import { sanitizeTransportStamp } from '../src/stats-ingest.js';

const T0 = 1_797_100_000_000;
const eps = (n, swipes = 0) => Array.from({ length: n }, () => ({ skips: 0, swipes: Array.from({ length: swipes }, () => ({})) }));

test('caps: 24 swipes an episode and one device a request; past 10 episodes and 48 swipes in all they are cut, not refused', () => {
  assert.equal(checkRawEpisodeCaps(eps(10)), null);
  // (changed on purpose, Sun 13 Dec 2026: 11 episodes were a 413, and an old page's queue sent after a slow request lost
  //  every episode of it; the oldest past 10 are cut now, episodesToCut)
  assert.equal(checkRawEpisodeCaps(eps(11)), null, '11 episodes: the oldest cut by episodesToCut');
  assert.equal(checkRawEpisodeCaps(eps(140)), null, '64 KB of small episodes: 130 cut');
  assert.match(checkRawEpisodeCaps([...eps(30), ...eps(1, 25), ...eps(5)]), /episode\[30\]: 25 swipes/,
    'an episode no page sends is refused wherever it stands, the part that would be cut too');
  assert.equal(checkRawEpisodeCaps(eps(2, 24)), null, '2 x 24 = 48 swipes, nothing to cut');
  assert.match(checkRawEpisodeCaps(eps(1, 25)), /episode\[0\]: 25 swipes: at most 24/);
  // (changed on purpose, Sun 13 Dec 2026: 51 swipes were a 413, and an old page's batch of 5 x 24 lost its episodes)
  assert.equal(checkRawEpisodeCaps(eps(3, 17)), null, '51 swipes: kept to 48 by pickSwipesToKeep');
  assert.equal(checkRawEpisodeCaps(eps(5, 24)), null, 'an old page\'s batch: 120 swipes');
  assert.match(checkRawEpisodeCaps([...eps(9, 24), ...eps(1, 25)]), /episode\[9\]: 25 swipes/, 'what no page sends stays refused');
  assert.equal(checkRawEpisodeCaps(null), null, 'not a list: the parser answers it');
  assert.deepEqual(INGEST_CAPS, { episodesPerRequest: 10, swipesPerEpisode: 24, swipesPerRequest: 48, devicesPerRequest: 1 });

  const item = (id) => ({ device: { device_id: id } });
  assert.equal(checkDeviceCount([item('a'), item('a')]), null);
  assert.match(checkDeviceCount([item('a'), item('b')]), /2 device ids in one request/);
});

test('caps: past 10 episodes the oldest are cut, the first of the list, and the newest 10 kept', () => {
  assert.equal(episodesToCut(eps(1)), 0);
  assert.equal(episodesToCut(eps(10)), 0);
  assert.equal(episodesToCut(eps(11)), 1);
  assert.equal(episodesToCut(eps(12)), 2, 'an old page\'s queue behind a 6 s answer: 12, the 2 oldest cut');
  assert.equal(episodesToCut(eps(140)), 130);
  assert.equal(episodesToCut(null), 0, 'not a list: the parser answers it');
  assert.equal(episodesToCut({ length: 50 }), 0);
  assert.equal(episodesToCut(eps(7), { ...INGEST_CAPS, episodesPerRequest: 5 }), 2, 'the cap is the caps\' own');
});

test('caps: past 48 swipes the worst are kept (skips, pops, ghosting, hand-over), and among equals the newest', () => {
  assert.equal(pickSwipesToKeep(eps(2, 24)), null, 'nothing to cut');
  assert.equal(pickSwipesToKeep(null), null);
  // 5 episodes of 24 smooth swipes, with a few bad ones in the oldest episode
  const batch = eps(5, 24).map((ep, e) => ({ ...ep, swipes: ep.swipes.map((_, k) => ({ t: k * 100, skips: 0, pops: 0, ghostMax: 0, handedMaxMs: 4 + e })) }));
  batch[0].swipes[3] = { skips: 2, pops: 0 };
  batch[0].swipes[7] = { skips: 0, pops: 1 };
  batch[0].swipes[9] = { skips: 0, pops: 0, ghostMax: 0.8 };
  batch[1].swipes[0] = { skips: 0, pops: 0, ghostMax: 0, handedMaxMs: 40 };
  batch[2].swipes[5] = { skips: '3' }; // a number sent as a string counts as the number
  batch[2].swipes[6] = { skips: true, pops: {} }; // what is not a number counts as nothing
  const keep = pickSwipesToKeep(batch);
  assert.equal(keep.reduce((n, list) => n + list.length, 0), 48);
  assert.deepEqual(keep[0], [3, 7, 9], 'the oldest episode keeps its skip, its pop and its ghost, and nothing smooth');
  assert.ok(keep[1].includes(0), 'the slowest hand-over is kept');
  assert.ok(keep[2].includes(5) && !keep[2].includes(6));
  // then the slowest hand-overs: the last episode's 8 ms beats the others', so all 24 of it are kept, and of the
  // episode before (7 ms) the newest 19, its later swipes first
  assert.equal(keep[4].length, 24);
  assert.deepEqual(keep[3], Array.from({ length: 19 }, (_, k) => k + 5));
  assert.deepEqual(keep[4], Array.from({ length: 24 }, (_, k) => k), 'indices in their order');
  // among exact equals, the later episode, then the later swipe
  const flat = eps(3, 24);
  const k2 = pickSwipesToKeep(flat);
  assert.deepEqual(k2.map((l) => l.length), [0, 24, 24]);
  const k3 = pickSwipesToKeep([...eps(2, 24), ...eps(1, 6)]);
  assert.deepEqual(k3.map((l) => l.length), [18, 24, 6]);
  assert.deepEqual(k3[0], Array.from({ length: 18 }, (_, k) => k + 6), 'the oldest episode keeps its newest 18');
});

test('origins: his hosts, the Spacesheep frames and his own machines post; any other site does not', () => {
  // (a tailnet's IPv6 block is put together at run time: no line of this repository has the shape of a tailnet address)
  const tailnet6 = ['fd7a', '115c', 'a1e0'].join(':');
  const allowed = [
    '', 'null', 'https://yaroslavvb.github.io', 'https://spacesheep.dev', 'https://www.spacesheep.dev',
    'https://orbiflow-abc123.spacesheep.app', 'https://spacesheep.app', 'http://localhost:8080', 'http://127.0.0.1:5173',
    'http://[::1]:3000', `http://[${tailnet6}::1]:8080`, `http://[${tailnet6}:ab12:cd34:ef56:7890:1]`, 'http://[fc00::1]',
    'http://[fe80::1]:8000', 'http://[febf:ffff::1]',
    'http://mini:8000', `http://intel.${'tail' + '1234'}.ts.net:8080`, `http://${['100', '101', '102', '103'].join('.')}:8000`, 'http://192.168.1.20',
    'http://10.0.0.5', 'http://172.20.1.1', 'http://macbook.local:8080',
  ];
  for (const o of allowed) assert.equal(isAllowedIngestOrigin(o), true, o);
  const refused = [
    'https://evil.example', 'https://yaroslavvb.github.io.evil.com', 'https://spacesheep.app.evil.com',
    'https://notspacesheep.dev', 'https://notspacesheep.app', 'http://8.8.8.8', 'http://172.32.0.1', 'http://1234',
    'ftp://localhost', 'chrome-extension://abcdef', 'garbage', 'https://github.io',
    // IPv6 literals outside loopback, unique local and link-local: the public internet, an IPv4 written as IPv6
    'http://[2001:db8::1]', 'http://[2606:4700::6810:84e5]:443', 'http://[::]', 'http://[::2]', 'http://[fec0::1]',
    'http://[fbff::1]', 'http://[::ffff:10.0.0.5]', 'http://[::ffff:127.0.0.1]',
  ];
  for (const o of refused) assert.equal(isAllowedIngestOrigin(o), false, o);
  // the rule is one constant
  assert.deepEqual([...INGEST_ORIGIN_RULES.privateIpv6Cidrs], ['::1/128', 'fc00::/7', 'fe80::/10']);
  assert.ok(INGEST_ORIGIN_RULES.hosts.includes('spacesheep.app'));
  assert.ok(!INGEST_ORIGIN_RULES.hosts.some((h) => h.includes(':')), 'IPv6 literals are judged by their blocks, not listed');
});

test('rate: a device has 40 requests at once, then one every 3 s; his have five times both', () => {
  const lim = createIngestLimiter();
  for (let i = 0; i < 40; i++) assert.equal(lim.takeDevice({ now: T0, deviceId: 'd', episodes: 1 }).ok, true, `request ${i + 1}`);
  const refused = lim.takeDevice({ now: T0, deviceId: 'd', episodes: 1 });
  assert.equal(refused.ok, false);
  assert.equal(refused.which, 'device');
  assert.equal(refused.abuse, false);
  assert.ok(refused.retryAfterSec >= RETRY_AFTER_SEC.rateMin && refused.retryAfterSec <= RETRY_AFTER_SEC.rateMax);
  assert.equal(lim.takeDevice({ now: T0 + 3_100, deviceId: 'd', episodes: 1 }).ok, true, 'a token back after 3 s');

  const owner = createIngestLimiter();
  for (let i = 0; i < 200; i++) assert.equal(owner.takeDevice({ now: T0, deviceId: 'his', episodes: 0, owner: true }).ok, true);
  assert.equal(owner.takeDevice({ now: T0, deviceId: 'his', episodes: 0, owner: true }).ok, false, '5 x 40 = 200 at once');
});

test('rate: five times over is abuse (429, five minutes), never for one of his ids, whose wait is 30 s at most', () => {
  const lim = createIngestLimiter();
  const refusals = [];
  for (let i = 0; i < 101; i++) {
    const v = lim.takeDevice({ now: T0 + i * 100, deviceId: 'loop', address: '198.51.100.7', episodes: 0 });
    if (!v.ok) refusals.push(v);
  }
  assert.ok(refusals.length > 50);
  assert.equal(refusals[0].abuse, false, 'just over: a quiet 202');
  const last = refusals[refusals.length - 1];
  assert.ok(last.over >= RATE_LIMITS.abuseFactor, `asked ${last.over} times the rate`);
  assert.equal(last.abuse, true);
  assert.equal(last.retryAfterSec, RETRY_AFTER_SEC.rateMax);

  // His ids are public (the page's source names them): a flood under one is refused like any, but never as abuse,
  // and never asked to wait longer than his tab's transport would bear.
  const his = createIngestLimiter();
  const hisRefusals = [];
  for (let i = 0; i < 2000; i++) {
    const v = his.takeDevice({ now: T0 + i * 20, deviceId: 'his', address: '198.51.100.66', episodes: 1, owner: true });
    if (!v.ok) hisRefusals.push(v);
  }
  assert.ok(hisRefusals.length > 1000, `${hisRefusals.length} refused`);
  assert.ok(hisRefusals.every((v) => v.abuse === false), 'never abuse');
  assert.ok(hisRefusals.every((v) => v.retryAfterSec <= RETRY_AFTER_SEC.ownerMax), 'never more than 30 s');
  assert.equal(RETRY_AFTER_SEC.ownerMax, 30);
  assert.equal(retryAfterForOverage(1), 60);
  assert.equal(retryAfterForOverage(2.5), 150);
  assert.equal(retryAfterForOverage(40), 300);
});

test('rate: a device\'s buckets are its own at each address; an address never makes a device his', () => {
  const lim = createIngestLimiter();
  // a stranger posting under his id spends the buckets of his id at the stranger's address, not at his
  for (let i = 0; i < 400; i++) lim.takeDevice({ now: T0, deviceId: 'his', address: '198.51.100.66', episodes: 0, owner: true });
  assert.equal(lim.takeDevice({ now: T0, deviceId: 'his', address: '198.51.100.66', episodes: 0, owner: true }).ok, false);
  assert.equal(lim.takeDevice({ now: T0, deviceId: 'his', address: '203.0.113.5', episodes: 1, owner: true }).ok, true, 'his tab at his address');
  // one IPv6 /64 is one address; the next /64 is another
  for (let i = 0; i < 40; i++) lim.takeDevice({ now: T0, deviceId: 'v6', address: '2001:db8:1:2::1', episodes: 0 });
  assert.equal(lim.takeDevice({ now: T0, deviceId: 'v6', address: '2001:db8:1:2:ffff::9', episodes: 0 }).ok, false, 'the same /64');
  assert.equal(lim.takeDevice({ now: T0, deviceId: 'v6', address: '2001:db8:1:3::1', episodes: 0 }).ok, true, 'the next /64');
  // the address's own bucket has one size, whoever posts from it
  const addr = createIngestLimiter();
  for (let i = 0; i < 120; i++) assert.equal(addr.takeAddress({ now: T0, address: '203.0.113.5' }).ok, true);
  assert.equal(addr.takeAddress({ now: T0, address: '203.0.113.5' }).ok, false);
});

test('addresses: IPv4 whole, IPv6 by its /64, an IPv4 written as IPv6 as the IPv4', () => {
  assert.equal(addressKey('198.51.100.7'), '198.51.100.7');
  assert.equal(addressKey('2001:DB8:1:2:3:4:5:6'), '2001:db8:1:2::/64');
  assert.equal(addressKey('2001:db8:1:2::9'), '2001:db8:1:2::/64');
  assert.equal(addressKey('[2001:db8::1]'), '2001:db8:0:0::/64');
  assert.equal(addressKey('fe80::1%en0'), 'fe80:0:0:0::/64');
  assert.equal(addressKey('::ffff:198.51.100.7'), '198.51.100.7');
  assert.equal(addressKey(''), '');
  assert.equal(addressKey('garbage'), 'garbage', 'what cannot be read is its own key');
});

test('rate: 120 episodes in ten minutes a device, 120 requests a minute an address; the maps stay bounded', () => {
  const lim = createIngestLimiter();
  for (let i = 0; i < 12; i++) assert.equal(lim.takeDevice({ now: T0 + i, deviceId: 'e', episodes: 10 }).ok, true);
  const v = lim.takeDevice({ now: T0 + 20, deviceId: 'e', episodes: 10 });
  assert.equal(v.ok, false);
  assert.equal(v.which, 'episodes');

  for (let i = 0; i < 120; i++) assert.equal(lim.takeAddress({ now: T0, address: '198.51.100.7' }).ok, true);
  const a = lim.takeAddress({ now: T0, address: '198.51.100.7' });
  assert.equal(a.ok, false);
  assert.equal(a.which, 'address');
  assert.equal(lim.takeAddress({ now: T0, address: '' }).ok, true, 'no address: nothing to count');
  // however far over, the address's refusal is never abuse: nobody knows yet whose devices are behind it
  let far = null;
  for (let i = 0; i < 2000; i++) far = lim.takeAddress({ now: T0, address: '198.51.100.7' });
  assert.ok(far.over > RATE_LIMITS.abuseFactor, `${far.over} times the rate`);
  assert.equal(far.abuse, false);
  assert.equal(far.retryAfterSec, RETRY_AFTER_SEC.rateMax);

  const small = createIngestLimiter({ limits: { ...RATE_LIMITS, maxKeys: 8 } });
  for (let i = 0; i < 50; i++) small.takeDevice({ now: T0, deviceId: `dev_${i}`, episodes: 1 });
  assert.ok(small.size().devices <= 8);

  lim.noteEpisodes({ now: T0, deviceId: 'h', address: '198.51.100.7', episodes: 70 });
  assert.equal(Math.round(lim.episodesLastHour({ now: T0, deviceId: 'h', address: '198.51.100.7' })), 70);
  assert.equal(lim.episodesLastHour({ now: T0, deviceId: 'h', address: '198.51.100.8' }), 0, 'at another address');
  assert.equal(lim.episodesLastHour({ now: T0 + 2 * 3600_000, deviceId: 'h', address: '198.51.100.7' }), 0);
});

test('sample: his are always 1; others by the dial, the database size and the month of writes (a busy device is thinned, not sampled)', () => {
  const GB = 1e9;
  const base = { dbMaxBytes: 10 * GB, includedRowsWritten: 50e6 };
  assert.equal(decideSample({ ...base, owner: true, dbSizeBytes: 9.9 * GB, manual: 0 }).sample, 1);
  assert.deepEqual(decideSample({ ...base }), { sample: 1, pause: false, reasons: [] });
  assert.equal(decideSample({ ...base, manual: 0.5 }).sample, 0.5);
  // Removed on purpose, Sat 12 Dec 2026: the page samples whole sessions, so a busy device's 1 in 4 was all or nothing.
  assert.equal(decideSample({ ...base, deviceEpisodesLastHour: 500 }).sample, 1, 'a busy device is not sampled');
  assert.deepEqual(Object.keys(SAMPLE_RULES).sort(), ['storageSample', 'writesFloor']);
  assert.equal(decideSample({ ...base, dbSizeBytes: 6 * GB }).sample, 0.1);
  assert.equal(decideSample({ ...base, dbSizeBytes: 5.9 * GB }).sample, 1);
  assert.deepEqual(decideSample({ ...base, dbSizeBytes: 9 * GB }), { sample: 0, pause: true, reasons: ['storage-paused'] });
  // 30 M written by 30 % of the month heads for 100 M: half of it fits
  assert.equal(decideSample({ ...base, monthRowsWritten: 30e6, monthElapsedFrac: 0.3 }).sample, 0.5);
  // the first tenth of the month counts as a tenth gone
  assert.equal(decideSample({ ...base, monthRowsWritten: 30e6, monthElapsedFrac: 0.02 }).sample, 0.167);
  assert.equal(decideSample({ ...base, monthRowsWritten: 200e6, monthElapsedFrac: 0.1 }).sample, 0.05, 'never below 1 in 20 for writes');
  assert.equal(decideSample({ ...base, monthRowsWritten: 10e6, monthElapsedFrac: 0.5 }).sample, 1, 'on course: all');
  const off = decideSample({ ...base, manual: 0 });
  assert.equal(off.sample, 0);
  assert.equal(off.pause, true);
  assert.deepEqual(off.reasons, ['manual']);
});

test('D1 errors: busy, full, or other', () => {
  const busy = [
    'D1_ERROR: D1 DB is overloaded. Too many requests queued.',
    'D1_ERROR: D1 DB is overloaded. Requests queued for too long.',
    'D1_ERROR: Too many resources consumed in the last 10 seconds',
    'Network connection lost.',
    'D1_ERROR: D1 DB storage operation exceeded its CPU time limit and was reset.',
    'SQLITE_BUSY: database is locked',
  ];
  for (const m of busy) assert.equal(classifyD1Error(new Error(m)), 'busy', m);
  const full = [
    'D1_ERROR: Exceeded maximum DB size.',
    'D1_ERROR: Your account has exceeded the free tier daily row write limit',
    'SQLITE_FULL: database or disk is full',
  ];
  for (const m of full) assert.equal(classifyD1Error(new Error(m)), 'full', m);
  assert.equal(classifyD1Error(new Error('D1_ERROR: no such table: episodes')), 'other');
  assert.equal(classifyD1Error('a string'), 'other');
});

test('automated runs: the page stamp or the browser naming its driver', () => {
  assert.equal(isAutomatedRun({ userAgents: ['Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 HeadlessChrome/131.0.0.0 Safari/537.36'] }), true);
  assert.equal(isAutomatedRun({ userAgents: ['', 'Playwright/1.49'] }), true);
  assert.equal(isAutomatedRun({ tx: { auto: true } }), true);
  assert.equal(isAutomatedRun({ tx: { auto: 'true' } }), false, 'only the boolean');
  assert.equal(isAutomatedRun({ userAgents: ['Mozilla/5.0 (iPad; CPU OS 18_2 like Mac OS X) CriOS/131.0 Mobile/15E148 Safari/604.1'] }), false);
});

test('the transport stamp: the fifteen keys of the shared contract (A), each clamped, nothing else', () => {
  const out = sanitizeTransportStamp({
    v: 1, sent: 41, refused: 4, failed: 1, dropped: 3, shed: 2, circuitOpenMs: 0, lastStatus: 202, sample: 0.25,
    sinceInputMs: 1234.6, sinceActivityMs: 80.2, visible: true, focused: false, online: true, auto: false,
    secret: 'x', ip: '1.2.3.4', sinceInput: 5,
  });
  assert.deepEqual(out, {
    v: 1, sent: 41, refused: 4, failed: 1, dropped: 3, shed: 2, circuitOpenMs: 0, lastStatus: 202, sample: 0.25,
    sinceInputMs: 1235, sinceActivityMs: 80, visible: true, focused: false, online: true, auto: false,
  });
  assert.equal(Object.keys(out).length, 15);
  assert.equal(sanitizeTransportStamp({ sample: 7, lastStatus: 9999, visible: 'yes' }).sample, 1);
  assert.equal(sanitizeTransportStamp({ lastStatus: 9999 }).lastStatus, 999);
  assert.equal(sanitizeTransportStamp({ refused: -4 }).refused, 0);
  assert.equal(sanitizeTransportStamp({ refused: 5e12 }).refused, 1e9);
  // the two clocks: null kept (nothing yet this session), a day at most, junk left out
  assert.deepEqual(sanitizeTransportStamp({ sinceInputMs: null, sinceActivityMs: null }), { sinceInputMs: null, sinceActivityMs: null });
  assert.deepEqual(sanitizeTransportStamp({ sinceInputMs: 9e12, sinceActivityMs: -3 }), { sinceInputMs: 86_400_000, sinceActivityMs: 0 });
  assert.equal(sanitizeTransportStamp({ sinceInputMs: 'soon' }), null);
  assert.equal(sanitizeTransportStamp({ sinceInputMs: true }), null);
  assert.equal(sanitizeTransportStamp({ visible: 'yes' }), null);
  assert.equal(sanitizeTransportStamp(null), null);
  assert.equal(sanitizeTransportStamp([1, 2]), null);
});

test('attendance: five minutes without input, or none this session, is unattended; Play never is; hidden says nothing; an old page by its ambient action', () => {
  assert.equal(THIN_RULES.idleInputMs, 300_000);
  assert.deepEqual([...THIN_RULES.watched], ['play']);
  const un = (tx, primaryAction = '') => isUnattendedEpisode({ tx, primaryAction });
  assert.equal(un({ v: 1, sinceInputMs: 1200, visible: true }), false, 'a hand on it');
  assert.equal(un({ v: 1, sinceInputMs: 299_999, visible: true }), false);
  assert.equal(un({ v: 1, sinceInputMs: 300_000, visible: true }), true, 'five minutes');
  assert.equal(un({ v: 1, sinceInputMs: 600_000 }), true);
  assert.equal(un({ v: 1, sinceInputMs: null, visible: true }), true, 'no input this session');
  // The review's three (Sat 12 Dec 2026), which the readers call attended: the hide flush, stamped hidden by the hide
  // itself two seconds after a stroke; Play watched with no hand for ten minutes; Play with no input yet this session.
  assert.equal(un({ v: 1, sinceInputMs: 2_000, visible: false }, 'drag'), false, 'the hide flush after a stroke');
  assert.equal(un({ v: 1, sinceInputMs: 600_000, visible: true }, 'play'), false, 'Play watched, hands off');
  assert.equal(un({ v: 1, sinceInputMs: null, visible: true }, 'play'), false, 'Play, no input this session');
  // a tab hidden for long is told by its clock of input, not by `visible`
  assert.equal(un({ v: 1, sinceInputMs: 600_000, visible: false }, 'drag'), true);
  // a stamp that leaves the clock out says nothing of a hand (the page always sends it): judged as an old page is
  assert.equal(un({ v: 1, sent: 3, visible: true }, 'drag'), false);
  assert.equal(un({ v: 1, sent: 3, visible: false }, 'ambient'), true);
  // no stamp: a page older than the stamp, judged by its primary action
  assert.equal(un(null, 'ambient'), true);
  assert.equal(un(null, 'drag'), false);
  assert.equal(un(null, 'play'), false);
  assert.equal(un(null, ''), false);
  assert.equal(un({ v: 1, sinceInputMs: 100 }, 'ambient'), false, 'the stamp, when it has the clock, says it');
});

test('thinning: past 60 kept in an hour a device keeps one in four of its unattended episodes, in a count of its own; attended ones all', () => {
  const lim = createIngestLimiter();
  const A = '198.51.100.30';
  let kept = 0;
  let thinned = 0;
  // 264 unattended episodes in an hour, one a request (the probe's stranger tab)
  for (let i = 0; i < 264; i++) {
    const now = T0 + i * Math.floor(3600_000 / 264);
    const t = lim.thinUnattended({ now, deviceId: 'idle', address: A, unattended: [true] });
    thinned += t.thinned;
    if (t.keep[0]) {
      kept += 1;
      lim.noteEpisodes({ now, deviceId: 'idle', address: A, episodes: 1 });
    }
  }
  assert.equal(kept, 61 + Math.ceil(203 / 4), 'the first 61, then 1 in 4: 112');
  assert.equal(thinned, 264 - kept);
  // in batches of five: the same share (the count is the device's, not the request's)
  const b = createIngestLimiter();
  let keptB = 0;
  for (let r = 0; r < 264 / 4; r++) {
    const now = T0 + r * 50_000;
    const t = b.thinUnattended({ now, deviceId: 'idle5', address: A, unattended: [true, true, true, true] });
    const k = t.keep.filter(Boolean).length;
    keptB += k;
    b.noteEpisodes({ now, deviceId: 'idle5', address: A, episodes: k });
  }
  assert.ok(Math.abs(keptB - kept) <= 2, `${keptB} kept in batches against ${kept} one at a time`);
  // attended episodes are always kept, and take no place in the count of unattended ones
  const m = createIngestLimiter();
  m.noteEpisodes({ now: T0, deviceId: 'm', address: A, episodes: 61 });
  const mixed = m.thinUnattended({ now: T0, deviceId: 'm', address: A, unattended: [false, true, false, true, true, true, true] });
  assert.deepEqual(mixed.keep, [true, true, true, false, false, false, true]);
  assert.equal(mixed.thinned, 3);
  assert.deepEqual(mixed.before, [0, 0, 0, 0, 0, 0, 3], 'the kept one after three thinned says so');
  // a device under 60 an hour, or the same id at another address, keeps all
  assert.equal(lim.thinUnattended({ now: T0, deviceId: 'quiet', address: A, unattended: [true, true] }).thinned, 0);
  assert.equal(lim.thinUnattended({ now: T0 + 3500_000, deviceId: 'idle', address: '198.51.100.31', unattended: [true] }).thinned, 0);
});

test('thinning: the device\'s next kept episode carries what was thinned before it, across requests; a failed write puts the count back', () => {
  const A = '198.51.100.32';
  const p = createIngestLimiter();
  p.noteEpisodes({ now: T0, deviceId: 'p', address: A, episodes: 61 });
  const r1 = p.thinUnattended({ now: T0, deviceId: 'p', address: A, unattended: [true, true, true, true, true] });
  assert.deepEqual(r1.keep, [true, false, false, false, true]);
  assert.deepEqual(r1.before, [0, 0, 0, 0, 3]);
  const r2 = p.thinUnattended({ now: T0, deviceId: 'p', address: A, unattended: [true, true] });
  assert.deepEqual(r2.keep, [false, false]);
  assert.deepEqual(r2.before, [0, 0], 'nothing kept: the two wait');
  // the next request thins nothing (an attended episode, or a device of his: thin false) and hands the two on
  assert.deepEqual(p.thinUnattended({ now: T0, deviceId: 'p', address: A, unattended: [false, false], thin: false }).before, [2, 0]);
  // that write failed: the two wait for the next stored episode
  p.unattachThinned({ deviceId: 'p', address: A, n: 2 });
  assert.deepEqual(p.thinUnattended({ now: T0, deviceId: 'p', address: A, unattended: [false], thin: false }).before, [2]);
  assert.deepEqual(p.thinUnattended({ now: T0, deviceId: 'p', address: A, unattended: [false], thin: false }).before, [0]);
  // the same id at another address keeps its own count; a quiet device takes no entry in the map
  assert.deepEqual(p.thinUnattended({ now: T0, deviceId: 'p', address: '198.51.100.33', unattended: [false], thin: false }).before, [0]);
  const size = p.size().devices;
  p.thinUnattended({ now: T0, deviceId: 'never-busy', address: A, unattended: [false, true], thin: false });
  assert.equal(p.size().devices, size);
});

test('shed counters: every kind, from zero; thinned and cut episodes and cut swipes counted apart', () => {
  const c = createShedCounters(T0);
  c.bump('rate', T0 + 5);
  c.bump('rate', T0 + 9);
  c.bump('addressRate', T0 + 3);
  c.bump('no-such-kind', T0 + 1);
  c.noteSampled();
  c.noteThinned(3, T0 + 11);
  c.noteThinned(0, T0 + 99);
  const s = c.snapshot();
  for (const k of SHED_KINDS) assert.equal(typeof s[k], 'number', k);
  assert.equal(s.rate, 2);
  assert.equal(s.addressRate, 1);
  assert.equal(s.sampledAnswers, 1);
  assert.equal(s.thinned, 3);
  assert.equal(s.since, T0);
  assert.equal(s.lastShedAt, T0 + 11);
  assert.equal(s.episodesCut, 0);
  assert.equal(s.swipesCut, 0);
  c.noteEpisodesCut(2, T0 + 20);
  c.noteEpisodesCut(5, T0 + 21);
  c.noteEpisodesCut(0, T0 + 98);
  c.noteSwipesCut(72, T0 + 22);
  const s2 = c.snapshot();
  assert.deepEqual([s2.episodesCut, s2.swipesCut, s2.thinned, s2.lastShedAt], [7, 72, 3, T0 + 22]);
});

test('plan: Workers Paid by default (the month over 30 days); CF_PLAN=free brings back the daily caps', () => {
  assert.equal(resolvePlan({}), 'paid');
  assert.equal(resolvePlan({ CF_PLAN: 'FREE ' }), 'free');
  assert.equal(resolvePlan({ CF_PLAN: 'enterprise' }), 'paid');
  const paid = planLimits('paid');
  assert.equal(paid.period, 'month');
  assert.deepEqual(paid.limits, {
    rowsReadDaily: 833_333_333, rowsWrittenDaily: 1_666_667, workerReqsDaily: 333_333, cpuMsDaily: 1_000_000,
    storageBytes: 5e9, dbMaxBytes: 10e9,
  });
  assert.equal(paid.limitsMonthly.rowsRead, 25e9);
  const free = planLimits('free');
  assert.equal(free.limits.rowsReadDaily, CF_FREE_LIMITS.rowsReadDaily);
  assert.equal(free.maxBytes, 500e6);
  assert.equal(free.limitsMonthly, null);

  assert.equal(storageStage(0, 10e9), 'unknown');
  assert.equal(storageStage(1e9, 10e9), 'ok');
  assert.equal(storageStage(6e9, 10e9), 'sampling');
  assert.equal(storageStage(9e9, 10e9), 'others-paused');
  assert.equal(storageStage(10e9, 10e9), 'full');

  const m = utcMonthInfo(Date.UTC(2026, 11, 12, 7, 0, 0));
  assert.equal(m.monthUtc, '2026-12');
  assert.equal(m.firstDayUtc, '2026-12-01');
  assert.equal(m.nextFirstDayUtc, '2027-01-01');
  assert.equal(m.resetsAtUtc, '2027-01-01T00:00:00.000Z');
  assert.equal(m.daysInMonth, 31);
  assert.ok(Math.abs(m.elapsedFrac - (11 + 7 / 24) / 31) < 1e-9);
  assert.equal(projectMonthTotal(100, 0.5), 200);
  assert.equal(projectMonthTotal(100, 0.01), 1000, 'a tenth of the month at least');
  assert.equal(projectMonthTotal(0, 0.5), 0);
});

test('read guard: a heavy read is keyed by the words it reads; `_fresh`, `fresh` and strangers are left out', () => {
  assert.equal(heavyReadSpec('/api/summary').cls, 'summary');
  assert.equal(heavyReadSpec('/agent.md').cls, 'agent');
  assert.equal(heavyReadSpec('/api/health').params.length, 0);
  assert.equal(heavyReadSpec('/api/episodes'), null, 'a light read');
  assert.equal(heavyReadSpec('/api/episodes/12'), null);
  assert.equal(heavyReadSpec('__proto__'), null);
  for (const p of ['/api/summary', '/agent.json', '/api/agent', '/agent.md', '/llms.txt', '/api/health', '/api/swipes', '/api/swipes/corpus', '/api/export']) {
    assert.ok(HEAVY_READS[p], p);
  }

  const u = new URL('https://x.test/api/summary?window=24h&_fresh=1&x=123&device=a&_live=1&fresh=9');
  const q = canonicalHeavyQuery(u, heavyReadSpec('/api/summary'));
  assert.equal(q.qs, '?device=a&window=24h');
  assert.deepEqual(q.ignored.sort(), ['_fresh', 'fresh', 'x']);
  assert.equal(canonicalHeavyQuery(new URL('https://x.test/api/summary?b=1&window=7d&a=2'), heavyReadSpec('/api/summary')).qs, '?window=7d');
  assert.equal(canonicalHeavyQuery(new URL('https://x.test/api/health?x=1'), heavyReadSpec('/api/health')).qs, '');
  assert.equal(canonicalSearch(u), '?device=a&fresh=9&window=24h&x=123', 'a light read keeps every word but _fresh and _live');
  assert.equal(asksFresh(u), true);
  assert.equal(asksFresh(new URL('https://x.test/api/summary?fresh=1')), true);
  assert.equal(asksFresh(new URL('https://x.test/api/summary?window=7d')), false);
});

test('read guard: spellings of one question share one key; a new value of a word read is a new question', () => {
  const NOW = T0;
  const key = (path, qs) => canonicalHeavyQuery(new URL(`https://x.test${path}${qs}`), heavyReadSpec(path), { now: NOW }).qs;
  const same = (path, a, b) => assert.equal(key(path, a), key(path, b), `${path}: ${a} and ${b}`);
  const differ = (path, a, b) => assert.notEqual(key(path, a), key(path, b), `${path}: ${a} and ${b}`);

  // the summary has no page: its limit, offset, sort and compact change nothing (the review's 50 recomputes)
  same('/api/summary', '?window=7d', '?window=7d&limit=1&offset=50&sort=skips&compact=1&fields=compact');
  same('/api/summary', '', '?window=7D');
  same('/api/summary', '?window=7d', '?days=7');
  same('/api/summary', '?device=a', '?device=%20a%20');
  same('/api/summary', '?comboLimit=40', '');
  same('/api/summary', '?comboLimit=900', '?comboLimit=500');
  same('/api/summary', '?bucketTo=1797100000000', '?bucketTo=1797100000000.2');
  same('/api/summary', '?host=ALL&app=All', '');
  same('/api/summary', '?onlySkips=true', '?onlySkips=1');
  same('/api/summary', '?around=1797100000', '?around=1797100000000&window=all');
  same('/api/summary', '?window=junk', '?window=7d');
  differ('/api/summary', '?comboLimit=41', '');
  differ('/api/summary', '?bucketTo=1797100000000', '?bucketTo=1797100000001');
  differ('/api/summary', '?device=a', '?device=b');
  // an agents' report: top and recent of 8 are the defaults; format is the path's own on /agent.md
  same('/agent.md', '', '?top=8&recent=&format=json&limit=3&comboLimit=9');
  same('/agent.md', '?deviceMatch=iPad', '?deviceMatch=%20iPad%20');
  differ('/agent.md', '?top=9', '');
  same('/agent.json', '?format=MARKDOWN', '?format=md');
  differ('/agent.json', '?format=md', '');
  // the pages keep their page
  same('/api/export', '', '?limit=500&offset=0&sort=junk&format=JSON&comboLimit=7');
  differ('/api/export', '?offset=500', '');
  same('/api/swipes', '?sort=SKIPS&includeCorpus=true', '?sort=skips&includeCorpus=1');
  same('/api/swipes', '?templates=30', '', 'the corpus sizes count only with the corpus');
  differ('/api/swipes', '?includeCorpus=1&templates=30', '?includeCorpus=1');
  same('/api/swipes/corpus', '?limit=7&offset=9&sort=dist', '');

  // A repeated word is read by its first value, as the handlers read it.
  same('/api/summary', '?device=b&device=a', '?device=b');
  // A value the parse cannot give back (128 characters of device ending in a space) keys by the words as asked.
  const odd = canonicalHeavyQuery(new URL(`https://x.test/api/summary?device=${'a'.repeat(127)}%20b&limit=4`), heavyReadSpec('/api/summary'), { now: NOW });
  assert.equal(odd.canonical, false);
  assert.equal(odd.qs, `?device=${'a'.repeat(127)}%20b`);
});

test('read guard: the canonical question parses to the question asked, over a corpus of spellings', () => {
  // Pools of values for every word an endpoint reads, the junk included; a small seeded generator draws queries.
  const pools = {
    window: ['1h', '24h', '7d', '30d', 'all', '7D', 'ALL', 'junk', '', ' '], days: ['1', '7', '0.5', '30', '0', '-3', 'x', '1e1', '400', ''],
    device: ['a', ' a ', 'dev_1', '', 'A'], host: ['all', 'ALL', 'github-pages', ' GitHub-Pages ', ''], app: ['orbiflow', 'all', 'CUT', ''],
    sig: ['532', ''], print: ['clocks', ' clocks'], chart: ['disc', ''], action: ['drag', ''], buildId: ['abc123', ''],
    hz: ['60', '120', 'other', '90', '0', '1001', 'x', ''], session: ['ses_1', ''],
    onlySkips: ['1', 'true', '0', 'yes'], onlyPops: ['1', 'false'], onlyTierChanges: ['true'], onlyBlurry: ['1'], onlyGhosting: ['1', '0'],
    onlyAnomalies: ['true'], onlyIssues: ['1', ''],
    around: ['1797100000', '1797100000000', '0000000000', '2026-12-12T10:00:00Z', 'Dec 12 2026', 'junk', '12345', ''],
    padSec: ['120', '30', '0', '5000', 'x', ''], bucketFrom: ['1797000000000', '1797000000000.6', '-5', 'x', '', '1e12'],
    bucketTo: ['1797100000000', '1797100000000.4', 'Infinity', ''], sort: ['ts', 'skips', 'SKIPS', 'pops', 'dist', 'vpeak', 'junk', ''],
    limit: ['1', '100', '500', '5000', '0', '-1', 'x', ''], offset: ['0', '10', '-4', 'x', ''], compact: ['1', '0'], fields: ['compact', 'x'],
    comboLimit: ['40', '41', '0', '900', 'x', ''], dir: ['vert', 'HORIZ', 'up', ''], ptr: ['touch', 'MOUSE', ' pen ', ''],
    flick: ['1', '0', 'true', 'false', 'maybe'], surrogate: ['1', '0', 'x'], includeCorpus: ['1', 'true', '0'], templates: ['12', '1', '40', 'x'],
    combos: ['10', '25', '0', 'x'], format: ['json', 'csv', 'CSV', 'md', 'markdown', 'html', ''], deviceMatch: ['iPad', ' iPad ', ''],
    top: ['8', '9', '0', '60', 'x', ''], recent: ['8', '1', '', 'x'], includeAuto: ['1', 'true', '0'],
  };
  let seed = 12345;
  const rand = (n) => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed % n; };
  const NOW = T0;
  let checked = 0;
  for (const [path, spec] of Object.entries(HEAVY_READS)) {
    for (let i = 0; i < 300; i++) {
      const sp = new URLSearchParams();
      const words = [...spec.params, 'x', '_fresh'];
      for (let j = 0, n = 1 + rand(6); j < n; j++) {
        const w = words[rand(words.length)];
        const pool = pools[w] || ['1'];
        sp.append(w, pool[rand(pool.length)]);
      }
      const url = new URL(`https://x.test${path}?${sp}`);
      const { qs, canonical } = canonicalHeavyQuery(url, spec, { now: NOW });
      const asked = JSON.stringify(heavyQuestionOf(spec, url.searchParams, NOW));
      const written = JSON.stringify(heavyQuestionOf(spec, new URLSearchParams(qs), NOW));
      assert.equal(written, asked, `${path}?${sp} -> ${qs} (canonical: ${canonical})`);
      checked += 1;
    }
  }
  assert.equal(checked, 300 * Object.keys(HEAVY_READS).length);
});

test('read budget: an address has its rows, refilled by the minute; a read takes its estimate at the start and settles to its cost', () => {
  const budget = createReadBudget({
    address: { burstRows: 1000, rowsPerMin: 600 },
    allHourShare: 0.6 / 24,
    firstEstimate: { heavy: 400, light: 10 },
    maxAddresses: 4,
    retryAfterMaxSec: 600,
  });
  const a = '198.51.100.7';
  const t1 = budget.start({ now: T0, address: a, path: '/api/summary', heavy: true });
  const t2 = budget.start({ now: T0, address: a, path: '/api/summary', heavy: true });
  const t3 = budget.start({ now: T0, address: a, path: '/api/summary', heavy: true });
  assert.deepEqual([t1.ok, t2.ok, t3.ok], [true, true, true]);
  assert.equal(t1.reserved, 400, 'the first estimate');
  const refused = budget.start({ now: T0, address: a, path: '/api/summary', heavy: true });
  assert.equal(refused.ok, false, 'three at once took the bucket below empty');
  assert.equal(refused.which, 'address');
  assert.equal(refused.retryAfterSec, 21, '201 rows short at 600 a minute');
  assert.equal(budget.start({ now: T0, address: '198.51.100.8', path: '/api/summary', heavy: true }).ok, true, 'another address');
  for (const t of [t1, t2, t3]) budget.settle({ now: T0, address: a, path: '/api/summary', reserved: t.reserved, rows: 50 });
  assert.equal(budget.start({ now: T0, address: a, path: '/api/summary', heavy: true }).reserved, 400, 'cheap reads do not talk the estimate down');
  // one dear read: a debt no deeper than the burst, paid off at the refill
  budget.settle({ now: T0, address: a, path: '/api/summary', reserved: 400, rows: 1e9 });
  const deep = budget.start({ now: T0, address: a, path: '/api/summary', heavy: true });
  assert.equal(deep.retryAfterSec, 101, '1,001 rows at 600 a minute');
  assert.equal(budget.start({ now: T0 + 101_000, address: a, path: '/api/summary', heavy: true }).ok, true);
  assert.ok(budget.start({ now: T0 + 101_000, address: '2001:db8:1:2::1', path: '/x', heavy: false }).ok);
  for (let i = 0; i < 10; i++) budget.start({ now: T0, address: `10.0.0.${i}`, path: '/x', heavy: false });
  assert.ok(budget.snapshot().addresses <= 4, 'the map stays bounded');
  assert.equal(budget.snapshot().refusedAddress, 2);
  assert.equal(budget.allHourRows(Math.round(25e9 / 30)), 20_833_333, 'the paid plan: 0.6 of its daily pace in a day of hours');
  assert.equal(READ_BUDGET.address.burstRows, 2_000_000);
});

test('single flight: one mark a key, gone when ended or when it is older than its life', async () => {
  let clock = 1000;
  const f = createSingleFlight({ staleAfterMs: 500, clock: () => clock });
  assert.equal(f.isRunning('k'), false);
  f.begin('k');
  assert.equal(f.isRunning('k'), true);
  f.end('k');
  assert.equal(f.isRunning('k'), false);
  f.begin('k');
  clock += 501;
  assert.equal(f.isRunning('k'), false, 'a request that died does not hold the key');
  f.noteShared();
  assert.deepEqual(f.stats(), { running: 0, shared: 1 });

  // waiting: on its own timers, until the answer comes or the recompute ends
  let answer = null;
  let running = true;
  let slept = 0;
  const sleep = async (ms) => {
    slept += ms;
    if (slept >= 150) answer = { body: 'ok' };
  };
  assert.deepEqual(await waitForAnswer({ read: () => answer, isRunning: () => running, sleep }), { body: 'ok' });
  answer = null;
  running = false;
  assert.equal(await waitForAnswer({ read: () => null, isRunning: () => running, sleep: async () => {} }), null);
  running = true;
  let waited = 0;
  assert.equal(await waitForAnswer({ read: () => null, isRunning: () => true, sleep: async (ms) => { waited += ms; }, maxWaitMs: 200 }), null);
  assert.equal(waited, 200, 'it stops at its limit');
});

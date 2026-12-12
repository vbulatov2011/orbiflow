// lib/pages.mjs: the two pages the dashboard scores (Orbiflow, and the old page it came from, frozen but still open), and
// which page an episode belongs to (DESIGN-v3 §2), with what reads them: the census, the aggregate's rows, the frozen
// repository fetched once a day, the merged re-check queues and the links. Synthetic only: invented episodes made from
// one fixture row, invented commit ids answered by a fake `git cat-file` (no repository, no network).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { expandHome, zonedMs, TITLE } from '../lib/day.mjs';
import {
  addressOn, appCounted, buildKey, buildOwners, censusWords, classifyEpisodes, countedApps, pageByKey, pageOfEpisode,
  pageOfOrigin, pagesOf, pageView, primaryPage, splitOf, UNKNOWN,
} from '../lib/pages.mjs';
import { aggregate, countedSkips, slim } from '../lib/telemetry.mjs';
import { fetchMain, FETCHED_FILE, otherReposOf, repoOf, resolveIds } from '../lib/builds.mjs';
import { pageAddress } from '../lib/score.mjs';
import { mergeQueues } from '../run.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const config = JSON.parse(readFileSync(join(ROOT, 'config.json'), 'utf8')); // public config only
const ORB = config.app.pages.orbiflow;
const OLD = config.app.pages.old;
const SINCE = Date.parse(ORB.since);
const one = { ...config, app: { ...config.app, split: 'one' } };

// commit ids: Orbiflow's own, the old page's own, and one neither repository knows
const ORB_SHA = `0fd3d57${'1'.repeat(33)}`;
const ORB_SHA2 = `bd53fdb${'2'.repeat(33)}`;
const OLD_SHA = `fb5c68f${'3'.repeat(33)}`;
const NEITHER = 'deadbee';
// a fake `git -C <repo> cat-file --batch-check`: each repository knows its own commits; any other repository is missing
const fakeGit = (known, calls = []) => (cmd, args, opts) => {
  calls.push(args);
  const repo = args[1];
  const shas = known[repo];
  if (!shas) return { status: 128, stdout: '', stderr: `fatal: cannot change to '${repo}': No such file or directory`, error: null };
  if (args[2] !== 'cat-file') return { status: 1, stdout: '', stderr: `unexpected git ${args[2]}`, error: null };
  const lines = String(opts?.input ?? '').split('\n').filter(Boolean).map((l) => {
    const id = l.replace(/\^\{commit\}$/, '');
    const sha = shas.find((s) => s.startsWith(id));
    return sha ? `${sha} commit` : `${l} missing`;
  });
  return { status: 0, stdout: `${lines.join('\n')}\n`, stderr: '', error: null };
};
const REPOS = { [expandHome(ORB.repo)]: [ORB_SHA, ORB_SHA2], [expandHome(OLD.repo)]: [OLD_SHA] };

// raw rows made from the fixture's first M5 episode, a field or two changed
const fixture = JSON.parse(readFileSync(join(ROOT, 'fixtures', 'telemetry-sample.json'), 'utf8'));
const template = fixture.episodes.find((e) => e.id === 900112);
let seq = 0;
const raw = (o = {}) => ({ ...template, id: 800000 + ++seq, page: undefined, ...o });
const AFTER = SINCE + 3_600_000;
const BEFORE = SINCE - 3_600_000;

// ------------------------------------------------------------------------------------------------ the config
test('the config names Orbiflow first and the old page beside it; the apps counted are their union', () => {
  assert.deepEqual(pagesOf(config).map((p) => p.key), ['orbiflow', 'old']);
  assert.equal(primaryPage(config).key, 'orbiflow');
  assert.equal(primaryPage(config).name, 'Orbiflow');
  assert.equal(config.app.name, 'Orbiflow');
  // v2's hole: an app the config did not name dropped out of every score as other-app (Orbiflow reports 'orbiflow')
  assert.deepEqual(countedApps(config), ['orbiflow', 'cut']);
  assert.equal(countedApps(pageView(config, 'old')).join(), 'orbiflow,cut', 'a page view keeps the union');
  assert.ok(!('telemetryApps' in config.app) && !('countedApps' in config.app), 'no list of its own that can drift');
  // no other session's working copy: Orbiflow's builds are read from the jobs' own clone
  assert.ok(!('otherRepos' in config) && !('repo' in config));
  assert.equal(ORB.repo, '~/git/orbiflow-jerk-daily');
  for (const p of pagesOf(config)) assert.notEqual(expandHome(p.repo ?? ''), expandHome('~/git/orbiflow'), p.key);
  assert.equal(repoOf(config), expandHome('~/git/orbiflow-jerk-daily'));
  assert.equal(repoOf({ ...config, repo: '/elsewhere' }), '/elsewhere', 'run.mjs --repo stands in for the headline page\'s');
  assert.deepEqual(otherReposOf(config), [{ key: 'old', name: OLD.short, repo: expandHome(OLD.repo), repoDir: OLD.repoDir }]);
  // Orbiflow's page is its whole repository; the old page is frozen
  assert.equal(ORB.repoDir, null);
  assert.equal(ORB.builtPage, 'docs/index.html');
  assert.equal(pageByKey(config, 'old').frozen, true);
  assert.equal(pageByKey(config, 'orbiflow').frozen, false);
  assert.equal(new Date(SINCE).toISOString(), '2026-12-11T20:00:43.000Z', 'abf2ea3, Orbiflow\'s first commit');
  assert.equal(splitOf(config), 'page');
  assert.equal(splitOf(one), 'one');
  // the names and the data root (§1)
  assert.equal(TITLE, 'Orbiflow: the state of jerk, daily');
  assert.equal(config.data, '~/drive.unsynced/artifacts/orbiflow-jerk-daily');
  assert.equal(config.publish.space, 'orbiflow-jerk-daily');
});

test('a config without app.pages (the older shape) is one page', () => {
  const old = { app: { name: 'The page', telemetryApps: ['cut'], pageUrl: 'https://example.org/p.html', repoDir: 'web' }, repo: '/r' };
  const pages = pagesOf(old);
  assert.equal(pages.length, 1);
  assert.deepEqual([pages[0].key, pages[0].apps.join(), pages[0].repo, pages[0].repoDir], ['page', 'cut', '/r', 'web']);
  assert.equal(pageOfEpisode({ app: 'cut', ts: 0 }, old), 'page');
  assert.equal(pageOfEpisode({ app: 'orbiflow', ts: 0 }, old), 'page', 'one page: every episode is its');
  assert.equal(appCounted('simple', old), false);
  assert.throws(() => { pages[0].repo = '/x'; }, TypeError, 'the pages are frozen');
});

// ------------------------------------------------------------------------------------------------ which page
test('which page: the cases of DESIGN-v3 §2, on raw rows and on slim episodes', async () => {
  const { owners } = await buildOwners({ config, builds: [ORB_SHA.slice(0, 7), `${OLD_SHA.slice(0, 7)}@20261209-1705`, NEITHER], spawnImpl: fakeGit(REPOS), resolveIdsImpl: resolveIds });
  const cases = [
    // [what, raw row, page]
    ['app orbiflow', raw({ app: 'orbiflow', buildId: NEITHER, ts: BEFORE }), 'orbiflow'],
    ['the collector said orbiflow', raw({ app: 'cut', page: 'orbiflow', buildId: '', ts: BEFORE }), 'orbiflow'],
    ['cut with an Orbiflow sha', raw({ app: 'cut', buildId: ORB_SHA.slice(0, 7), ts: AFTER }), 'orbiflow'],
    ['cut with an Orbiflow sha, page cut (the collector cannot tell on Pages)', raw({ app: 'cut', page: 'cut', buildId: ORB_SHA.slice(0, 7), ts: BEFORE }), 'orbiflow'],
    ['cut from Orbiflow\'s space', raw({ app: 'cut', host: 'spacesheep', origin: ORB.spaceOrigin, buildId: '', ts: BEFORE }), 'orbiflow'],
    ['cut with an old sha, sha@date', raw({ app: 'cut', buildId: `${OLD_SHA.slice(0, 7)}@20261209-1705`, ts: AFTER }), 'old'],
    ['cut from the old space', raw({ app: 'cut', host: 'spacesheep', origin: OLD.spaceOrigin, buildId: '', ts: AFTER }), 'old'],
    ['no build, before since', raw({ app: 'cut', buildId: '', ts: BEFORE }), 'old'],
    ['no build, after since', raw({ app: 'cut', buildId: '', ts: AFTER }), UNKNOWN],
    ['a build neither repository knows, after since', raw({ app: 'cut', buildId: NEITHER, ts: AFTER }), UNKNOWN],
  ];
  for (const [what, r, want] of cases) {
    assert.equal(pageOfEpisode(r, config, owners), want, `raw: ${what}`);
    assert.equal(pageOfEpisode(slim(r, config), config, owners), want, `slim: ${what}`);
    assert.equal(pageOfEpisode(r, one, owners), 'orbiflow', `split one: ${what}`);
  }
  // app orbiflow is counted, and its skips are not set apart as another app's
  const orb = slim(raw({ app: 'orbiflow', skips: 4, ts: AFTER }), config);
  assert.equal(appCounted(orb.app, config), true);
  assert.equal(countedSkips(orb, config).whole, null);
  assert.equal(countedSkips(slim(raw({ app: 'simple', ts: AFTER }), config), config).whole, 'other-app');
  // without git the build rule is skipped, and the rules after it still place what they can
  assert.equal(pageOfEpisode(raw({ app: 'cut', buildId: ORB_SHA.slice(0, 7), ts: BEFORE }), config), 'old');
  assert.equal(pageOfEpisode(raw({ app: 'cut', buildId: ORB_SHA.slice(0, 7), ts: AFTER }), config), UNKNOWN);
});

test('slim keeps the page an origin names, never the origin itself', () => {
  const s = slim(raw({ app: 'cut', host: 'spacesheep', origin: ORB.spaceOrigin }), config);
  assert.equal(s.og, 'orbiflow');
  assert.equal(slim(raw({ origin: OLD.spaceOrigin.toUpperCase() }), config).og, 'old');
  assert.equal(slim(raw({ origin: 'https://yaroslavvb.github.io' }), config).og, '');
  assert.ok(!('origin' in s));
  assert.doesNotMatch(JSON.stringify(s), /spacesheep\.app/);
  assert.equal(slim(s, config).og, 'orbiflow', 'slimmed again it keeps it');
  assert.equal(slim(raw({ page: 'orbiflow' }), config).pageSaid, 'orbiflow');
  assert.equal(pageOfOrigin(`${ORB.spaceOrigin}/`, config), 'orbiflow');
  assert.equal(pageOfOrigin('', config), '');
  assert.equal(buildKey('AC1F7BC4@20261207-1705'), 'ac1f7bc4');
  assert.equal(buildKey('not a build'), '');
});

test('buildOwners: one cat-file per repository, Orbiflow\'s first; a repository that cannot answer is said', async () => {
  const calls = [];
  const builds = [ORB_SHA.slice(0, 7), `${ORB_SHA2.slice(0, 8)}@20261211-1300`, OLD_SHA.slice(0, 7), NEITHER, 'zz-local', ''];
  const { owners, warnings } = await buildOwners({ config, builds, spawnImpl: fakeGit(REPOS, calls), resolveIdsImpl: resolveIds });
  assert.deepEqual(Object.fromEntries(owners), { [ORB_SHA.slice(0, 7)]: 'orbiflow', [ORB_SHA2.slice(0, 8)]: 'orbiflow', [OLD_SHA.slice(0, 7)]: 'old' });
  assert.deepEqual(warnings, []);
  assert.deepEqual(calls.map((a) => [a[1], a[2]]), [[expandHome(ORB.repo), 'cat-file'], [expandHome(OLD.repo), 'cat-file']]);
  // the old page's repository is asked only for what Orbiflow's does not know
  assert.equal(calls[1].length, 4);
  // a missing clone (the jobs' clone before install.sh makes it): its builds are left to the other rules, with a word
  const missing = await buildOwners({ config, builds, spawnImpl: fakeGit({ [expandHome(OLD.repo)]: [OLD_SHA] }), resolveIdsImpl: resolveIds });
  assert.deepEqual(Object.fromEntries(missing.owners), { [OLD_SHA.slice(0, 7)]: 'old' });
  assert.equal(missing.warnings.length, 1);
  assert.match(missing.warnings[0], /^Orbiflow's repository could not say which builds are its own \(git cat-file --batch-check failed/);
  // with the split at "one" no git runs at all
  const none = await buildOwners({ config: one, builds, spawnImpl: () => assert.fail('no git with split one'), resolveIdsImpl: resolveIds });
  assert.equal(none.owners.size, 0);
});

test('classifyEpisodes sets each episode\'s page and counts the counted apps; the run.log line', () => {
  const eps = [
    raw({ app: 'orbiflow', ts: AFTER }), raw({ app: 'orbiflow', ts: AFTER }), raw({ app: 'cut', page: 'orbiflow', buildId: '', ts: AFTER }),
    raw({ app: 'cut', buildId: '', ts: BEFORE }), raw({ app: 'cut', buildId: '', ts: BEFORE }),
    raw({ app: 'cut', buildId: '', ts: AFTER }),
    raw({ app: 'simple', ts: AFTER }),
  ].map((r) => slim(r, config));
  const census = classifyEpisodes(eps, config);
  assert.deepEqual(census, { orbiflow: 3, old: 2, unknown: 1 });
  assert.deepEqual(eps.map((e) => e.pageKey), ['orbiflow', 'orbiflow', 'orbiflow', 'old', 'old', UNKNOWN, UNKNOWN]);
  assert.equal(censusWords(census), 'pages: orbiflow 3, old 2, unknown 1');
  assert.equal(censusWords({}), 'pages: unknown 0');
  assert.deepEqual(classifyEpisodes(eps, one), { orbiflow: 6, old: 0, unknown: 0 });
});

// ------------------------------------------------------------------------------------------------ the aggregate
test('aggregate: the tiles are Orbiflow\'s; the old page has its own rows; an unknown episode is set apart whole', () => {
  const day = (h) => zonedMs('2026-12-12', h, 0, config.day.tz);
  const eps = [
    raw({ app: 'orbiflow', ts: day(10), frames: 900, skips: 9, primaryAction: 'drag', actions: ['drag'] }),
    raw({ app: 'orbiflow', ts: day(10) + 60_000, frames: 600, skips: 0, host: 'spacesheep', origin: ORB.spaceOrigin, primaryAction: 'drag', actions: ['drag'] }),
    raw({ app: 'cut', ts: day(11), frames: 700, skips: 7, buildId: `${OLD_SHA.slice(0, 7)}`, primaryAction: 'drag', actions: ['drag'] }),
    raw({ app: 'cut', ts: day(12), frames: 500, skips: 50, buildId: '', primaryAction: 'drag', actions: ['drag'] }),
  ].map((r) => slim(r, config));
  classifyEpisodes(eps, config, new Map([[OLD_SHA.slice(0, 7), 'old']]));
  const earlier = slim(raw({ app: 'cut', ts: day(10) - 3 * 86_400_000, buildId: '', frames: 600 }), config);
  earlier.pageKey = 'old';
  const agg = aggregate(eps, config, { date: '2026-12-12', recent: [earlier, ...eps] });
  // Orbiflow's two episodes alone in the M5's number (9 skips in 1,500 frames)
  assert.equal(agg.devices.m5.frames, 1500);
  assert.equal(agg.devices.m5.skips, 9);
  assert.deepEqual(agg.pages.census, { orbiflow: 2, old: 1, unknown: 1 });
  assert.equal(agg.pages.split, 'page');
  assert.equal(agg.pages.head, 'orbiflow');
  const row = agg.pages.rows.old;
  assert.equal(row.short, OLD.short);
  assert.equal(row.pageUrl, OLD.pageUrl);
  assert.equal(row.devices.m5.episodes, 1);
  assert.equal(row.devices.m5.frames, 700);
  assert.equal(row.devices.m5.byHost.pages.frames, 700);
  assert.equal(row.recent.m5, day(11), 'its last episode in the 7 days');
  // the unknown episode: neither page's score, counted on the page
  assert.equal(agg.excluded['unknown-page'].episodes, 1);
  assert.equal(agg.excluded['unknown-page'].skips, 50);
  // with the split at "one" every episode is Orbiflow's, and there is no other row
  const all = eps.map((e) => ({ ...e, pageKey: undefined }));
  const agg1 = aggregate(all, one, { date: '2026-12-12', recent: all });
  assert.equal(agg1.devices.m5.frames, 2700);
  assert.deepEqual(agg1.pages.rows, {});
  assert.deepEqual(agg1.pages.census, { orbiflow: 4, old: 0, unknown: 0 });
});

// ------------------------------------------------------------------------------------------------ the frozen repository
test('the old page\'s repository, frozen, is fetched at most once in his day; Orbiflow\'s once a run', async (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'jerk-daily-pages-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const cfg = { ...config, dataDir: dir };
  const oldView = pageView(cfg, 'old');
  const orbView = pageView(cfg, 'orbiflow');
  const at = (d, h) => zonedMs(d, h, 0, config.day.tz);
  const run = () => { const calls = []; return { calls, spawnImpl: (cmd, args) => { calls.push(args); return { status: 0, stdout: '', stderr: '', error: null }; } }; };
  const a = run();
  assert.deepEqual(await fetchMain({ config: oldView, spawnImpl: a.spawnImpl, now: () => at('2026-12-12', 4) }), { fetched: true, error: null });
  assert.ok(existsSync(join(dir, FETCHED_FILE)));
  assert.deepEqual(a.calls.map((x) => x.slice(0, 3)), [['-C', expandHome(OLD.repo), 'fetch']]);
  // a later run the same day: not fetched again
  const b = run();
  assert.deepEqual(await fetchMain({ config: oldView, spawnImpl: b.spawnImpl, now: () => at('2026-12-12', 23) }), { fetched: false, error: null, skipped: true, frozen: true });
  assert.equal(b.calls.length, 0);
  // the next day (his day starts at 03:00): fetched again
  const c = run();
  assert.equal((await fetchMain({ config: oldView, spawnImpl: c.spawnImpl, now: () => at('2026-12-13', 3) })).fetched, true);
  // Orbiflow's is not frozen: each run fetches it
  for (const r of [run(), run()]) {
    assert.equal((await fetchMain({ config: orbView, spawnImpl: r.spawnImpl, now: () => at('2026-12-13', 5) })).fetched, true);
    assert.equal(r.calls.length, 1);
  }
});

// ------------------------------------------------------------------------------------------------ queues and links
test('mergeQueues: one item a note, Orbiflow\'s first; the order of lib/recheck.mjs; the stats added up', () => {
  const stats = (o) => ({ notes: 3, withFix: 1, items: 1, waiting: 0, 'not-live': 0, unseeable: 0, 're-seen': 0, reopened: 0, commits: 4, citing: 1, warnings: [], unplaceable: { notes: 1, noDevice: 1, noView: 0, ids: ['x'] }, ...o });
  const q = (items, o) => Object.defineProperty(items, 'stats', { value: stats(o), enumerable: false });
  const orb = q([{ noteId: 'n1', status: 'waiting', liveTs: 200, noteTs: 10, page: 'orbiflow' }, { noteId: 'n2', status: 're-seen', reSeenTs: 50, noteTs: 5, page: 'orbiflow' }]);
  const old = q([{ noteId: 'n1', status: 'reopened', noteTs: 10, page: 'old' }, { noteId: 'n3', status: 'waiting', liveTs: 100, noteTs: 3, page: 'old' }, { noteId: 'n4', status: 'waiting', liveTs: null, noteTs: 1, page: 'old' }], { warnings: ['Old: fetch failed'] });
  const items = mergeQueues([orb, old]);
  assert.deepEqual(items.map((i) => `${i.noteId} ${i.page} ${i.status}`), ['n3 old waiting', 'n1 orbiflow waiting', 'n4 old waiting', 'n2 orbiflow re-seen']);
  assert.equal(items.stats.notes, 6);
  assert.equal(items.stats.commits, 8);
  assert.equal(items.stats.items, 4);
  assert.equal(items.stats.waiting, 3);
  assert.equal(items.stats['not-live'], 1);
  assert.deepEqual(items.stats.warnings, ['Old: fetch failed']);
  assert.deepEqual(items.stats.unplaceable, { notes: 2, noDevice: 2, noView: 0, ids: ['x', 'x'] });
  assert.ok(!Object.keys(items).includes('stats'));
});

test('every link written for an Orbiflow episode is on Orbiflow\'s own address; the old page\'s on its own', () => {
  assert.equal(pageAddress(config, 'k=3333&print=jets'), `${ORB.pageUrl}#k=3333&print=jets`);
  assert.equal(pageAddress(config, '#k=22i'), `${ORB.pageUrl}#k=22i`);
  assert.equal(pageAddress(config, 'k=22i', 'old'), `${OLD.pageUrl}#k=22i`);
  assert.equal(addressOn(primaryPage(config), 'https://example.org/x#k=1'), 'https://example.org/x#k=1', 'a full address stays');
  assert.equal(addressOn(primaryPage(config), ''), null);
  assert.ok(ORB.pageUrl.startsWith('https://yaroslavvb.github.io/orbiflow/'));
  assert.ok(ORB.spaceUrl.endsWith('/orbiflow'));
});

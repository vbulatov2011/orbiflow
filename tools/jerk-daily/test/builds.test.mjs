// lib/builds.mjs: telemetry build ids to commits on main, how far behind main each is, a build made before its
// session's rebase, and git batched with one fetch a run. Synthetic only: an invented history answered by
// spawnFromHistory (no repository, no network).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { zonedMs } from '../lib/day.mjs';
import {
  buildIdOf, buildWords, DEFAULT_REPO, fetchMain, findBuild, inUseTable, lagAtFrom, lagBetween, mainHead, recordsBuild, repoOf,
  resolveBuilds, runCommand, spawnFromHistory,
} from '../lib/builds.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const loaded = JSON.parse(readFileSync(join(ROOT, 'config.json'), 'utf8'));
// Public config only, with one page: no other page's repository, so the call counts below are this repository's own (the
// other-pages test names its own). The page lives in a folder of its own (PAGE_DIR, as the old page did; Orbiflow's page
// is its whole repository, repoDir null), so the page's own commits are counted apart; the mechanics are every page's.
const PAGE_DIR = 'web/page';
const config = { ...loaded, repo: '/repo/test', app: { ...loaded.app, pages: { orbiflow: { ...loaded.app.pages.orbiflow, repoDir: PAGE_DIR } } } };
const withPages = (pages) => ({ ...config, app: { ...config.app, pages: { orbiflow: config.app.pages.orbiflow, ...pages } } });
const H = (name) => createHash('sha1').update(name).digest('hex');
const HOUR = 3600;
const T0 = Math.floor(zonedMs('2026-12-10', 9, 0, config.day.tz) / 1000);
const PAGE = [`${PAGE_DIR}/src/page.js`];
const c = (name, hours, parents, subject, o = {}) => ({ sha: H(name), ct: T0 + hours * HOUR, parents: parents.map(H), subject, paths: PAGE, ...o });

// main: m1 - m2 - x3 - r4 - m5 - m6. A session branched b1 off m2, built and deployed it, then rebased it onto x3 as r4
// (same author time, same subject) and pushed with m5, the commit that records b1's bundles. w1 is work in progress
// that never reached main.
const history = () => [
  c('m1', 0, [], 'Page: a start'),
  c('m2', 1, ['m1'], 'Page: the Jets'),
  c('b1', 2, ['m2'], 'Page: the cusp Unfold'),
  c('w1', 2, ['m2'], 'wip: Time + Color (to be squashed)'),
  c('x3', 2.5, ['m2'], 'Notes: another session', { paths: ['docs/notes.md'] }),
  c('r4', 3, ['x3'], 'Page: the cusp Unfold', { at: T0 + 2 * HOUR }),
  c('m5', 3, ['r4'], `build: page bundles (${H('b1').slice(0, 8)})`, { paths: [`${PAGE_DIR}/dist/page.js`] }),
  c('m6', 4, ['m5'], 'Page: the Clocks'),
];
const fake = (o = {}) => {
  const calls = [];
  return { calls, spawnImpl: spawnFromHistory({ commits: history(), main: H('m6'), calls, ...o }) };
};
const short = (name, n = 7) => H(name).slice(0, n);

test('buildIdOf strips the builder\'s time and lets only a hex id through', () => {
  assert.equal(buildIdOf('f8e7e84'), 'f8e7e84');
  assert.equal(buildIdOf('AC1F7BC4@20261207-1705'), 'ac1f7bc4');
  assert.equal(buildIdOf(' 81a52ac '), '81a52ac');
  for (const bad of ['', null, undefined, 'abc', 'HEAD', 'origin/main', '--upload-pack=touch x', 'f8e7e84; rm -rf', 'g8e7e84', 'a'.repeat(41)]) {
    assert.equal(buildIdOf(bad), null, String(bad));
  }
});

test('repoOf takes config.repo and falls back to the main checkout', () => {
  assert.equal(repoOf({ repo: '/x/y' }), '/x/y');
  assert.equal(repoOf({}), DEFAULT_REPO);
  assert.equal(repoOf(null), DEFAULT_REPO);
});

test('recordsBuild knows the commit that records a build\'s bundles', () => {
  // the old page's stamp ("build: <page> bundles (<id>)")
  assert.equal(recordsBuild('build: page bundles (81a52ac1)', `81a52ac1${'0'.repeat(32)}`), true);
  assert.equal(recordsBuild('build: page bundles (81a52ac1)', `0ac309d4${'0'.repeat(32)}`), false);
  assert.equal(recordsBuild('Page: the Clocks (81a52ac1)', `81a52ac1${'0'.repeat(32)}`), false);
  assert.equal(recordsBuild(null, null), false);
  // Orbiflow's stamp: by the id it names, or, naming none, by its one parent
  assert.equal(recordsBuild('Stamp built Orbiflow release artifacts (bd53fdb)', `bd53fdb${'0'.repeat(33)}`), true);
  assert.equal(recordsBuild('Stamp built Orbiflow release artifacts (bd53fdb)', H('o2'), [`bd53fdb${'0'.repeat(33)}`]), false);
  assert.equal(recordsBuild('Stamp built Orbiflow release artifacts', H('o2'), [H('o2')]), true);
  assert.equal(recordsBuild('Stamp built Orbiflow release artifacts', H('o2'), [H('o1')]), false);
  assert.equal(recordsBuild('Stamp built Orbiflow release artifacts', H('o2'), [H('o2'), H('o1')]), false);
  assert.equal(recordsBuild('Stamp built Orbiflow release artifacts', H('o2')), false);
  assert.equal(recordsBuild('build.mjs: the bundles stop at 2 MB', H('o2'), [H('o2')]), false); // a change, not a stamp
});

test('resolveBuilds: on main, before a rebase, off main, unknown and not an id, in six git calls', async () => {
  const { calls, spawnImpl } = fake();
  const m2key = `${short('m2', 8)}@20261210-1000`;
  const res = await resolveBuilds({ config, spawnImpl, builds: [short('m6'), m2key, short('b1'), short('w1'), 'fb5c68f', 'zz-local', m2key, ''] });
  assert.deepEqual(Object.keys(res).sort(), [short('m6'), m2key, short('b1'), short('w1'), 'fb5c68f', 'zz-local'].sort());

  const head = res[short('m6')];
  assert.equal(head.sha, H('m6'));
  assert.equal(head.known, true);
  assert.equal(head.onMain, true);
  assert.equal(head.state, 'on-main');
  assert.equal(head.commitsBehind, 0);
  assert.equal(head.hoursBehind, 0);
  assert.equal(head.subject, 'Page: the Clocks');
  assert.equal(head.commitTs, (T0 + 4 * HOUR) * 1000);
  assert.equal(buildWords(head), 'main\'s head');

  // m2 lacks x3, r4, m5, m6; three of them touch the page; x3, the oldest, is 1.5 h before the head
  const old = res[m2key];
  assert.equal(old.id, short('m2', 8));
  assert.equal(old.onMain, true);
  assert.equal(old.commitsBehind, 4);
  assert.equal(old.pageCommitsBehind, 3);
  assert.equal(old.hoursBehind, 1.5);
  assert.equal(buildWords(old), 'on main, 4 commits (1.5 h) behind');

  // b1 holds r4's change (the rebase) and m5 only records its bundles: it lacks x3 and m6
  const pre = res[short('b1')];
  assert.equal(pre.known, true);
  assert.equal(pre.onMain, false);
  assert.equal(pre.state, 'rebased');
  assert.equal(pre.rebasedAs, H('r4'));
  assert.equal(pre.commitsBehind, 2);
  assert.equal(pre.pageCommitsBehind, 1);
  assert.equal(pre.hoursBehind, 1.5);
  assert.match(pre.why, /before a rebase/);
  assert.equal(buildWords(pre), `rebased as ${short('r4')}, 2 commits (1.5 h) behind`);

  const wip = res[short('w1')];
  assert.equal(wip.state, 'off-main');
  assert.equal(wip.onMain, false);
  assert.equal(wip.rebasedAs, null);
  assert.equal(wip.commitsBehind, 4);
  assert.match(wip.why, /never merged/);
  assert.match(buildWords(wip), /^not on main, 4 commits/);

  for (const k of ['fb5c68f', 'zz-local']) {
    assert.equal(res[k].known, false);
    assert.equal(res[k].onMain, false);
    assert.equal(res[k].state, 'unknown');
    assert.equal(res[k].commitsBehind, null);
    assert.equal(buildWords(res[k]), 'unknown to git');
  }
  assert.match(res['fb5c68f'].why, /does not know/);
  assert.equal(res['zz-local'].why, 'not a commit id');

  // batched: fetch, main's head, one cat-file for every id, one log for their times, one walk, the page's commits
  assert.deepEqual(calls.map((a) => a[0]), ['fetch', 'log', 'cat-file', 'log', 'log', 'rev-list']);
  assert.deepEqual(calls[0], ['fetch', '-q', 'origin', 'main']);
  assert.equal(res.head.sha, H('m6'));
  assert.deepEqual(res.warnings, []);
  assert.ok(res.graph.contains(H('b1'), H('r4')));
  assert.ok(!Object.keys(res).includes('head'), 'head is not enumerable');
});

test('a build this repository does not know is looked up in the other pages\' repositories and judged against that repository\'s main', async () => {
  // The second page's repository: o1 - o2 - s3 (stamps o2, naming no build) - o4 - s5 (stamps o4 by its id); the stamps
  // are in Orbiflow's form, and either form is read in any page's repository
  const orb = [
    c('o1', 0, [], 'Initial extraction'),
    c('o2', 1, ['o1'], 'Fix the wheel zoom'),
    c('s3', 1.01, ['o2'], 'Stamp built Orbiflow release artifacts'),
    c('o4', 3, ['s3'], 'Default dark theme'),
    c('s5', 4, ['o4'], `Stamp built Orbiflow release artifacts (${short('o4')})`),
  ];
  const mainCalls = [], orbCalls = [];
  const mine = spawnFromHistory({ commits: history(), main: H('m6'), calls: mainCalls });
  const theirs = spawnFromHistory({ commits: orb, main: H('s5'), calls: orbCalls });
  const missing = () => ({ status: 128, stdout: '', stderr: 'fatal: cannot change to the folder: No such file or directory', error: null });
  const spawnImpl = (cmd, args, opts) => (args[1] === '/repo/orbiflow' ? theirs : args[1] === '/repo/gone' ? missing : mine)(cmd, args, opts);
  // a page with no repository named is not asked (it would be answered by `mine` and count a second fetch there)
  const cfg = withPages({
    second: { name: 'the second page', short: 'Second', apps: ['second'], repo: '/repo/orbiflow', repoDir: null },
    gone: { short: 'Gone', apps: ['gone'], repo: '/repo/gone' },
    none: { short: 'No repository', apps: ['none'] },
  });
  const res = await resolveBuilds({ config: cfg, spawnImpl, builds: [short('m6'), short('o4'), short('o2'), 'fb5c68f', 'zz-local'] });

  assert.equal(res[short('m6')].repoName, undefined);
  assert.equal(buildWords(res[short('m6')]), 'main\'s head');
  const o4 = res[short('o4')];
  assert.equal(o4.known, true);
  assert.equal(o4.repoName, 'Second');
  assert.equal(o4.onMain, true);
  assert.equal(o4.commitsBehind, 0); // s5 records its bundles
  assert.equal(o4.hoursBehind, 0);
  assert.equal(buildWords(o4), 'Second: main\'s head');
  // o2 lacks o4 and s5 (s3 records o2's own bundles, naming no build): 1 h behind the second page's head, not this one's
  const o2 = res[short('o2')];
  assert.equal(o2.repoName, 'Second');
  assert.equal(o2.commitsBehind, 2);
  assert.equal(o2.pageCommitsBehind, null); // no page folder named for the second page
  assert.equal(o2.hoursBehind, 1);
  assert.equal(buildWords(o2), 'Second: on main, 2 commits (1 h) behind');
  // in neither: unknown, and the repository that could not answer is said
  assert.equal(res['fb5c68f'].known, false);
  assert.equal(res['fb5c68f'].repoName, undefined);
  assert.equal(res['zz-local'].why, 'not a commit id');
  assert.equal(res.otherHeads.Second.sha, H('s5'));
  assert.ok(!('No repository' in res.otherHeads), 'a page with no repository is never asked');
  assert.equal(res.head.sha, H('m6'));
  assert.ok(res.warnings.some((w) => /^Gone: /.test(w)), res.warnings.join(' | '));
  assert.ok(!Object.keys(res).includes('otherHeads'), 'otherHeads is not enumerable');
  // each repository fetched once, and only the ids left unknown went to the second page's
  assert.equal(orbCalls.filter((a) => a[0] === 'fetch').length, 1);
  assert.equal(mainCalls.filter((a) => a[0] === 'fetch').length, 1);
  const asked = orbCalls.find((a) => a[0] === 'cat-file');
  assert.ok(asked, 'the second page was asked');
});

test('no other repository is asked when every build is known', async () => {
  const calls = [];
  const mine = spawnFromHistory({ commits: history(), main: H('m6'), calls });
  const spawnImpl = (cmd, args, opts) => (args[1] === '/repo/orbiflow' ? assert.fail('the second page asked') : mine(cmd, args, opts));
  const res = await resolveBuilds({ config: withPages({ second: { short: 'Second', apps: ['second'], repo: '/repo/orbiflow' } }), spawnImpl, builds: [short('m6'), 'zz-local'] });
  assert.deepEqual(res.otherHeads, {});
});

test('lags in use: each episode and note is judged against the newest live build of its time, not main\'s head at the end', async () => {
  const { spawnImpl } = fake();
  const res = await resolveBuilds({ config, spawnImpl, builds: [short('m2'), short('b1'), short('m6'), short('w1'), 'fb5c68f'] });
  // m2 against m6: it lacks x3, r4, m5 (b1's bundles: m2 is not b1, so counted) and m6 - 4 commits, 3 on the page; the
  // hours run from the oldest page commit (r4, 1 h before m6), not from x3 (another folder's)
  assert.deepEqual(lagBetween(res, short('m2'), short('m6')), { commitsBehind: 4, pageCommitsBehind: 3, hoursBehind: 1, basis: 'page' });
  assert.deepEqual(lagBetween(res, short('m6'), short('m6')), { commitsBehind: 0, pageCommitsBehind: 0, hoursBehind: 0, basis: 'page' });
  // a repository that names no page folder: every commit counts, from x3 (1.5 h before m6)
  const noPage = Object.defineProperties({ ...res }, { graph: { value: res.graph }, pageCommits: { value: null } });
  assert.deepEqual(lagBetween(noPage, short('m2'), short('m6')), { commitsBehind: 4, pageCommitsBehind: null, hoursBehind: 1.5, basis: 'all' });

  assert.equal(lagBetween(res, 'fb5c68f', short('m6')), null); // unknown to git
  // b1 (built before its rebase) against m6: it holds r4's change and m5 records its bundles; it lacks x3 and m6
  assert.equal(lagBetween(res, short('b1'), short('m6')).commitsBehind, 2);

  const at = (h) => (T0 + h * HOUR) * 1000;
  const ep = (devKey, h, build, frames, o = {}) => ({ devKey, ts: at(h), build, frames, attended: true, host: 'github-pages', ...o });
  const episodes = [
    ep('ipad', 1.2, short('m2'), 1000), // m2 is the newest live then: nothing behind
    ep('m5', 4.5, short('m6'), 500), // m6 goes live
    ep('ipad', 5, short('m2'), 3000), // now 4 commits / 1.5 h behind: not stale at 2 h
    ep('ipad', 7, short('m2'), 2000, { attended: false }), // left running: not judged
    ep('m5', 6, short('w1'), 400, { host: 'local' }), // a local copy never makes a build live
    ep('m5', 6.5, short('w1'), 600), // off main: judged against m6 (it lacks 4)
    ep('pixel10', 7, 'fb5c68f', 900), // unknown to git: not judged
  ];
  const dirty = short('m6') + '@dirty.behind';
  episodes.push(ep('other', 1.3, short('m6'), 400), ep('ipad', 1.4, dirty, 200));
  const t = inUseTable({ resolved: res, episodes, staleHours: 0.5, devKeys: ['ipad', 'm5', 'pixel10'] });
  assert.equal(lagAtFrom(t, res, at(2), dirty), null, 'uncommitted changes cannot be placed on the live timeline');
  assert.deepEqual(t.timeline, { '': [{ ts: at(1.2), build: short('m2') }, { ts: at(4.5), build: short('m6') }] });
  assert.deepEqual(Object.keys(t.pairs).sort(), [short('m2'), short('m6'), short('w1')].sort()); // m6 against m2: nothing behind
  assert.equal(t.pairs[short('m6')][short('m2')].commitsBehind, 0);
  assert.equal(lagAtFrom(t, res, at(1.2), short('m2')).commitsBehind, 0);
  assert.equal(lagAtFrom(t, res, at(3), short('m2')).commitsBehind, 0); // m6 not live yet
  assert.deepEqual(lagAtFrom(t, res, at(5), short('m2')), { commitsBehind: 4, pageCommitsBehind: 3, hoursBehind: 1, basis: 'page', newest: short('m6'), stale: true });
  assert.equal(lagAtFrom(t, res, at(5), short('m6')).commitsBehind, 0);
  assert.equal(lagAtFrom(t, res, at(5), 'fb5c68f'), null);
  assert.equal(lagAtFrom(t, res, at(0.5), short('m6')).commitsBehind, 0); // before anything was live, a build is the newest
  // the iPad: 1000 frames fresh, 3000 frames stale (1 h > 0.5 h); the left-running 2000 not judged
  assert.deepEqual(t.devices.ipad, { frames: 4000, staleFrames: 3000, judgedFrames: 4000, stale: 0.75 });
  assert.equal(t.rows.ipad[short('m2')].lastTs, at(5));
  assert.equal(t.devices.pixel10.stale, null); // nothing it ran could be judged
  assert.equal(t.devices.m5.frames, 1500);
  // JSON round trip: the table needs no git afterwards
  const back = JSON.parse(JSON.stringify(t));
  assert.deepEqual(lagAtFrom(back, res, at(5), short('m2')), lagAtFrom(t, res, at(5), short('m2')));
});

test('one fetch a run: mainHead and resolveBuilds share it; fetch: false skips it', async () => {
  const { calls, spawnImpl } = fake();
  const head = await mainHead({ config, spawnImpl });
  await resolveBuilds({ config, spawnImpl, builds: [short('m2')] });
  await mainHead({ config, spawnImpl });
  assert.equal(calls.filter((a) => a[0] === 'fetch').length, 1);
  assert.deepEqual({ sha: head.sha, short: head.short, commitTs: head.commitTs }, { sha: H('m6'), short: short('m6'), commitTs: (T0 + 4 * HOUR) * 1000 });

  const other = fake();
  await resolveBuilds({ config, spawnImpl: other.spawnImpl, builds: [short('m2')], fetch: false });
  assert.equal(other.calls.filter((a) => a[0] === 'fetch').length, 0);
  assert.deepEqual(await fetchMain({ config, spawnImpl: other.spawnImpl, fetch: false }), { fetched: false, error: null, skipped: true });
});

test('a failed fetch is said, and the run goes on with the origin/main it has', async () => {
  const { spawnImpl } = fake({ failFetch: true });
  const head = await mainHead({ config, spawnImpl });
  assert.equal(head.sha, H('m6'));
  assert.match(head.warning, /fetch origin main failed \(exit 128: fatal: unable to access/);
  const res = await resolveBuilds({ config, spawnImpl, builds: [short('m2')] });
  assert.equal(res[short('m2')].commitsBehind, 4);
  assert.equal(res.warnings.length, 1);
});

test('mainHead throws when git cannot name main', async () => {
  const spawnImpl = spawnFromHistory({ commits: history(), main: null });
  await assert.rejects(mainHead({ config, spawnImpl, fetch: false }), /git log origin\/main failed/);
});

test('a build on a branch older than the window is counted exactly, without its own bundles commit', async () => {
  const commits = [
    c('o0', -100, [], 'Page: an old start'),
    c('o1', -40, ['o0'], 'wip: an old branch'),
    c('n1', 0, ['o0'], 'Page: the start of the week'),
    c('n2', 1, ['n1'], 'Notes: no page change', { paths: ['docs/notes.md'] }),
    c('n3', 2, ['n2'], `build: page bundles (${H('o1').slice(0, 8)})`),
  ];
  const calls = [];
  const spawnImpl = spawnFromHistory({ commits, main: H('n3'), calls });
  const res = await resolveBuilds({ config, spawnImpl, builds: [short('o1')], fetch: false });
  const b = res[short('o1')];
  assert.equal(b.state, 'off-main');
  assert.equal(b.commitsBehind, 2);
  assert.equal(b.pageCommitsBehind, 1);
  assert.equal(b.hoursBehind, 2);
  assert.ok(calls.some((a) => a[0] === 'log' && a.includes(`${H('o1')}..origin/main`)), 'the exact count asks git');
  assert.ok(calls.some((a) => a[0] === 'rev-list' && a.includes(`${H('o1')}..origin/main`) && a.includes(PAGE_DIR)));
});

test('an id two commits share is asked again alone, and stays unknown when git cannot tell', async () => {
  const twins = [
    { sha: `abcd1${'0'.repeat(35)}`, ct: T0, parents: [], subject: 'Page: one' },
    { sha: `abcd1${'1'.repeat(35)}`, ct: T0 + HOUR, parents: [`abcd1${'0'.repeat(35)}`], subject: 'Page: two', paths: PAGE },
  ];
  const calls = [];
  const spawnImpl = spawnFromHistory({ commits: twins, main: twins[1].sha, calls });
  const res = await resolveBuilds({ config, spawnImpl, builds: ['abcd1', 'abcd11'], fetch: false });
  assert.equal(res.abcd1.known, false);
  assert.match(res.abcd1.why, /ambiguous/);
  assert.equal(res.abcd11.sha, twins[1].sha);
  assert.equal(res.abcd11.commitsBehind, 0);
  assert.ok(calls.some((a) => a[0] === 'rev-parse' && a.includes('abcd1^{commit}')));
});

test('telemetry\'s build strings never reach git\'s command line unless they are hex ids', async () => {
  const seen = [];
  const inner = spawnFromHistory({ commits: history(), main: H('m6') });
  const spawnImpl = (cmd, args, opts) => { seen.push([...args, opts?.input ?? '']); return inner(cmd, args, opts); };
  const res = await resolveBuilds({ config, spawnImpl, builds: ['--output=/tmp/x', '$(touch x)', short('m6')], fetch: false });
  assert.equal(res['--output=/tmp/x'].known, false);
  assert.equal(res['$(touch x)'].known, false);
  const text = JSON.stringify(seen);
  assert.ok(!text.includes('--output=/tmp/x') && !text.includes('touch x'), text);
});

test('no builds: main\'s head only', async () => {
  const { calls, spawnImpl } = fake();
  const res = await resolveBuilds({ config, spawnImpl, builds: [], fetch: false });
  assert.deepEqual(Object.keys(res), []);
  assert.equal(res.head.sha, H('m6'));
  assert.deepEqual(calls.map((a) => a[0]), ['log']);
});

test('findBuild: by the build as given, its bare id, or a prefix of its sha', async () => {
  const { spawnImpl } = fake();
  const key = `${short('m2', 8)}@20261210-1000`;
  const res = await resolveBuilds({ config, spawnImpl, builds: [key], fetch: false });
  assert.equal(findBuild(res, key).sha, H('m2'));
  assert.equal(findBuild(res, short('m2', 8)).sha, H('m2'));
  assert.equal(findBuild(res, short('m2', 7)).sha, H('m2'));
  assert.equal(findBuild(res, 'fb5c68f'), null);
  assert.equal(findBuild(null, key), null);
  assert.equal(findBuild(res, null), null);
});

test('runCommand: a promise, a throw, a timeout and an exit code all resolve to {ok, status, stdout, stderr, error}', async () => {
  const p = await runCommand(async () => ({ status: 0, stdout: 'yes\n', stderr: '' }), 'git', ['x']);
  assert.deepEqual(p, { ok: true, status: 0, stdout: 'yes\n', stderr: '', error: null });
  const thrown = await runCommand(() => { throw Object.assign(new Error('spawn git ENOENT'), { code: 'ENOENT' }); }, 'git', ['x']);
  assert.equal(thrown.ok, false);
  assert.match(thrown.error, /ENOENT/);
  const killed = await runCommand(() => ({ status: null, signal: 'SIGTERM', stdout: '', stderr: '' }), 'git', ['x'], { timeoutMs: 30_000 });
  assert.equal(killed.ok, false);
  assert.match(killed.error, /killed by SIGTERM \(timeout 30 s\?\)/);
  const exit = await runCommand(() => ({ status: 128, stdout: '', stderr: 'fatal: no\n' }), 'git', ['x']);
  assert.deepEqual([exit.ok, exit.status, exit.error], [false, 128, null]);
  // what reaches spawnImpl: utf8, a timeout, a prompt never waited on, the input when given
  let got;
  await runCommand((cmd, args, opts) => { got = { cmd, args, opts }; return { status: 0, stdout: '', stderr: '' }; }, 'git', ['-C', '/r', 'log'], { input: 'a\n' });
  assert.equal(got.cmd, 'git');
  assert.equal(got.opts.encoding, 'utf8');
  assert.equal(got.opts.input, 'a\n');
  assert.ok(got.opts.timeout > 0);
  assert.equal(got.opts.env.GIT_TERMINAL_PROMPT, '0');
});

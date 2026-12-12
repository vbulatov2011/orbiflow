// lib/live.mjs: the build each live copy serves (GitHub Pages over HTTP, the spacesheep space through `sheep read`)
// and where it stands against main. Synthetic only: invented pages, a fake fetch, a fake sheep and an invented history.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { zonedMs } from '../lib/day.mjs';
import { resolveBuilds, spawnFromHistory } from '../lib/builds.mjs';
import { liveCopies, liveWords, RANGE_BYTES, readPagesStamp, readSpaceStamp, readStamp, SPACESHEEP_ERROR } from '../lib/live.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const loaded = JSON.parse(readFileSync(join(ROOT, 'config.json'), 'utf8'));
// Public config only, with its headline page alone (the two-page test at the end names both), in a folder of its own so
// that "on the page" is counted apart (Orbiflow's page is its whole repository: repoDir null).
const PAGE_DIR = 'web/page';
const APP = { ...loaded.app.pages.orbiflow, repoDir: PAGE_DIR };
const config = { ...loaded, repo: '/repo/test', app: { ...loaded.app, pages: { orbiflow: APP } } };
const H = (name) => createHash('sha1').update(name).digest('hex');
const short = (name) => H(name).slice(0, 7);
const HOUR = 3600;
const T0 = Math.floor(zonedMs('2026-12-10', 9, 0, config.day.tz) / 1000);
const PAGE = [`${PAGE_DIR}/src/page.js`];
const c = (name, hours, parents, subject, o = {}) => ({ sha: H(name), ct: T0 + hours * HOUR, parents: parents.map(H), subject, paths: PAGE, ...o });
// main m1 - m2 - x3 - r4 - m6; b1 is r4 before its session's rebase (same author time and subject)
const commits = [
  c('m1', 0, [], 'Page: a start'),
  c('m2', 1, ['m1'], 'Page: the Jets'),
  c('b1', 2, ['m2'], 'Page: the cusp Unfold'),
  c('x3', 2.5, ['m2'], 'Notes: another session', { paths: ['docs/notes.md'] }),
  c('r4', 3, ['x3'], 'Page: the cusp Unfold', { at: T0 + 2 * HOUR }),
  c('m6', 4, ['r4'], 'Page: the Clocks'),
];

const page = (build, ts = '2026-12-11T18:25:07.778Z', pad = 1000) =>
  `<!DOCTYPE html><html><head><script>${' '.repeat(pad)}window.__FN_BUILD__="${build}";window.__FN_BUILD_TS__="${ts}";</script></head><body></body></html>`;
// a fetch that answers from a list of [status, body, headers], recording what it was asked
const fetchFrom = (answers) => {
  const asked = [];
  const fetchImpl = async (url, init = {}) => {
    asked.push({ url, headers: { ...(init.headers ?? {}) } });
    const [status, body, headers = {}] = answers[Math.min(asked.length - 1, answers.length - 1)];
    return new Response(body, { status, headers });
  };
  return { asked, fetchImpl };
};
// sheep answering `read <space> --full` with a page, an exit code, or nothing
const sheepFrom = ({ html = null, status = 0, stderr = '' } = {}, seen = []) => (cmd, args) => {
  seen.push({ cmd, args });
  return status === 0 ? { status: 0, stdout: html ?? '', stderr: '' } : { status, stdout: '', stderr };
};

test('readStamp reads the build and its time, for this app or another app\'s prefix', () => {
  assert.deepEqual(readStamp(page('15f06a2')), { build: '15f06a2', buildTs: '2026-12-11T18:25:07.778Z' });
  assert.deepEqual(readStamp('window.__OF_BUILD__ = "abc1234"; window.__OF_BUILD_TS__="2026-12-11T10:00:00Z"'), { build: 'abc1234', buildTs: '2026-12-11T10:00:00.000Z' });
  assert.deepEqual(readStamp('window.__FN_BUILD__="ac1f7bc4@20261207-1705"'), { build: 'ac1f7bc4@20261207-1705', buildTs: null });
  assert.deepEqual(readStamp('<html>no stamp</html>'), { build: null, buildTs: null });
  assert.deepEqual(readStamp(null), { build: null, buildTs: null });
});

test('Pages: one range request when the stamp is in its first part, with the configured User-Agent', async () => {
  const { asked, fetchImpl } = fetchFrom([[206, page('81a52ac'), { 'last-modified': 'Fri, 11 Dec 2026 21:17:08 GMT' }]]);
  const p = await readPagesStamp({ url: APP.pageUrl, fetchImpl, userAgent: config.telemetry.userAgent });
  assert.deepEqual(p, { url: APP.pageUrl, build: '81a52ac', buildTs: '2026-12-11T18:25:07.778Z', lastModified: 'Fri, 11 Dec 2026 21:17:08 GMT', error: null });
  assert.equal(asked.length, 1);
  assert.equal(asked[0].headers.Range, `bytes=0-${RANGE_BYTES - 1}`);
  assert.equal(asked[0].headers['User-Agent'], 'curl/8.7.1');
});

test('Pages: the whole page once when the stamp lies past the first part', async () => {
  const { asked, fetchImpl } = fetchFrom([[206, '<html>'.padEnd(2000, ' ')], [200, page('81a52ac')]]);
  const p = await readPagesStamp({ url: APP.pageUrl, fetchImpl });
  assert.equal(p.build, '81a52ac');
  assert.equal(p.error, null);
  assert.equal(asked.length, 2);
  assert.equal(asked[1].headers.Range, undefined);
});

test('Pages: a server that ignores the range answers once, whole', async () => {
  const { asked, fetchImpl } = fetchFrom([[200, page('81a52ac', '2026-12-11T18:25:07.778Z', 600_000)]]);
  const p = await readPagesStamp({ url: APP.pageUrl, fetchImpl });
  assert.equal(p.build, '81a52ac');
  assert.equal(asked.length, 1);
});

test('Pages: an error status, no stamp, a refused fetch and no answer in time are said, never guessed', async () => {
  const e404 = await readPagesStamp({ url: APP.pageUrl, fetchImpl: fetchFrom([[404, 'not found']]).fetchImpl });
  assert.equal(e404.build, null);
  assert.equal(e404.error, 'could not read the Pages copy\'s build: answered 404');
  const bare = await readPagesStamp({ url: APP.pageUrl, fetchImpl: fetchFrom([[200, '<html>an old page</html>']]).fetchImpl });
  assert.equal(bare.error, 'could not read the Pages copy\'s build: the page carries no build stamp');
  const refused = await readPagesStamp({ url: APP.pageUrl, fetchImpl: async () => { throw new TypeError('fetch failed'); } });
  assert.equal(refused.error, 'could not read the Pages copy\'s build: fetch failed');
  const hang = (url, init) => new Promise((resolve, reject) => {
    init.signal.addEventListener('abort', () => reject(Object.assign(new Error('aborted'), { name: 'AbortError' })));
  });
  const slow = await readPagesStamp({ url: APP.pageUrl, fetchImpl: hang, timeoutMs: 30 });
  assert.match(slow.error, /^could not read the Pages copy's build: no answer in \d+ s$/);
});

test('spacesheep: `sheep read <space> --full` (read-only) gives the served file\'s stamp', async () => {
  const seen = [];
  const s = await readSpaceStamp({ space: APP.spaceUrl, sheep: '/opt/flush-util/sheep', spawnImpl: sheepFrom({ html: page('81a52ac') }, seen) });
  assert.deepEqual(s, { url: APP.spaceUrl, build: '81a52ac', buildTs: '2026-12-11T18:25:07.778Z', error: null });
  assert.deepEqual(seen, [{ cmd: '/opt/flush-util/sheep', args: ['read', APP.spaceUrl, '--full'] }]);
});

test('spacesheep: when sheep cannot read the space, or gives no stamp, the error says so', async () => {
  const failed = await readSpaceStamp({ space: APP.spaceUrl, sheep: '/opt/sheep', spawnImpl: sheepFrom({ status: 3, stderr: 'not a file\n' }) });
  assert.equal(failed.build, null);
  assert.ok(failed.error.startsWith(SPACESHEEP_ERROR), failed.error);
  assert.match(failed.error, /sheep exited 3: not a file/);
  const empty = await readSpaceStamp({ space: APP.spaceUrl, sheep: '/opt/sheep', spawnImpl: sheepFrom({ html: '' }) });
  assert.equal(empty.error, `${SPACESHEEP_ERROR} (sheep read gave nothing)`);
  const bare = await readSpaceStamp({ space: APP.spaceUrl, sheep: '/opt/sheep', spawnImpl: sheepFrom({ html: 'x'.repeat(4096) }) });
  assert.equal(bare.error, `${SPACESHEEP_ERROR} (sheep read gave 4 KB without a build stamp)`);
  const missing = await readSpaceStamp({ space: APP.spaceUrl, sheep: '/opt/sheep', spawnImpl: () => { throw new Error('spawn /opt/sheep ENOENT'); } });
  assert.match(missing.error, /could not read the spacesheep copy's build \(spawn \/opt\/sheep ENOENT\)/);
});

const sheepAndGit = ({ html, sheepStatus = 0, calls = [], failGit = false }) => {
  const git = spawnFromHistory({ commits, main: H('m6'), calls });
  const sheep = sheepFrom({ html, status: sheepStatus, stderr: 'refused' });
  return (cmd, args, opts) => (cmd === 'git' ? (failGit ? { status: 128, stdout: '', stderr: 'fatal: not a git repository' } : git(cmd, args, opts)) : sheep(cmd, args, opts));
};

test('liveCopies: Pages at main\'s head, the space on a build made before its rebase', async () => {
  const calls = [];
  const copies = await liveCopies({
    config, fetchImpl: fetchFrom([[206, page(short('m6'))]]).fetchImpl, spawnImpl: sheepAndGit({ html: page(short('b1')), calls }), fetch: false,
  });
  assert.equal(copies.length, 2);
  const [pages, space] = copies;
  assert.equal(pages.where, 'pages');
  assert.equal(pages.url, APP.pageUrl);
  assert.equal(pages.build, short('m6'));
  assert.equal(pages.onMain, true);
  assert.equal(pages.behindMain, 0);
  assert.equal(pages.state, 'on-main');
  assert.equal(pages.error, null);
  assert.equal(liveWords(pages), `Pages serves ${short('m6')}, main's head`);

  assert.equal(space.where, 'spacesheep');
  assert.equal(space.url, APP.spaceUrl);
  assert.equal(space.build, short('b1'));
  assert.equal(space.onMain, false);
  assert.equal(space.state, 'rebased');
  assert.equal(space.rebasedAs, H('r4'));
  // it lacks x3 (not the page's) and m6, and holds r4's change
  assert.equal(space.behindMain, 2);
  assert.equal(space.pageBehindMain, 1);
  assert.equal(space.hoursBehind, 1.5);
  assert.equal(space.known, true);
  assert.equal(liveWords(space), `Spacesheep serves ${short('b1')}, main's ${short('r4')} built before its rebase, 2 commits behind main (1 on the page)`);
  // both builds placed in one batch
  assert.equal(calls.filter((a) => a[0] === 'cat-file').length, 1);
});

test('liveCopies: builds already resolved by the caller cost no git call', async () => {
  const calls = [];
  const spawnImpl = sheepAndGit({ html: page(short('m2')), calls });
  const builds = await resolveBuilds({ config, spawnImpl, builds: [short('m6'), short('m2')], fetch: false });
  const before = calls.length;
  const copies = await liveCopies({ config, fetchImpl: fetchFrom([[206, page(short('m6'))]]).fetchImpl, spawnImpl, builds });
  assert.equal(calls.length, before);
  assert.equal(copies[1].behindMain, 3);
  assert.equal(liveWords(copies[1]), `Spacesheep serves ${short('m2')}, 3 commits behind main (2 on the page)`);
});

test('liveCopies: an unreadable copy has its error and nothing that reads as up to date; a build git does not know is said', async () => {
  const copies = await liveCopies({
    config, fetchImpl: fetchFrom([[206, page('fb5c68f')]]).fetchImpl, spawnImpl: sheepAndGit({ html: '', sheepStatus: 3 }), fetch: false,
  });
  const [pages, space] = copies;
  assert.equal(pages.known, false);
  assert.equal(pages.onMain, false);
  assert.equal(pages.behindMain, null);
  assert.equal(liveWords(pages), 'Pages serves fb5c68f, a build git does not know');
  assert.equal(space.build, null);
  assert.equal(space.onMain, null);
  assert.equal(space.behindMain, null);
  assert.ok(space.error.startsWith(SPACESHEEP_ERROR));
  assert.ok(liveWords(space).startsWith(`Spacesheep: ${SPACESHEEP_ERROR}`));
});

test('liveCopies: when git cannot place a served build, the build is still given, with the reason', async () => {
  const copies = await liveCopies({
    config, fetchImpl: fetchFrom([[206, page(short('m6'))]]).fetchImpl, spawnImpl: sheepAndGit({ html: page(short('m6')), failGit: true }), fetch: false,
  });
  for (const copy of copies) {
    assert.equal(copy.build, short('m6'));
    assert.equal(copy.onMain, null);
    assert.match(copy.error, /^could not place the build against main: git log origin\/main failed/);
  }
});

test('liveCopies: only the copies config names', async () => {
  const only = { ...config, app: { ...config.app, pages: { orbiflow: { ...APP, spaceUrl: null } } } };
  const copies = await liveCopies({ config: only, fetchImpl: fetchFrom([[206, page(short('m6'))]]).fetchImpl, spawnImpl: sheepAndGit({}), fetch: false });
  assert.deepEqual(copies.map((x) => x.where), ['pages']);
  assert.deepEqual(await liveCopies({ config: { ...config, app: {} }, fetchImpl: () => assert.fail('no fetch'), spawnImpl: () => assert.fail('no spawn') }), []);
});

test('liveCopies: every page\'s two copies, the headline page first, each build placed in its own page\'s repository', async () => {
  // the second page: frozen, in a repository of its own (q1 - q2, its page in old/), its copies still live
  const OLD = { ...loaded.app.pages.old, repo: '/repo/old', repoDir: 'old' };
  const two = { ...config, app: { ...config.app, pages: { orbiflow: APP, old: OLD } } };
  const theirs = [c('q1', 0, [], 'Old page: a start', { paths: ['old/src/page.js'] }), c('q2', 1, ['q1'], 'Old page: the Jets', { paths: ['old/src/page.js'] })];
  const mineCalls = [], oldCalls = [];
  const gitMine = spawnFromHistory({ commits, main: H('m6'), calls: mineCalls });
  const gitOld = spawnFromHistory({ commits: theirs, main: H('q2'), calls: oldCalls });
  const spawnImpl = (cmd, args, opts) => {
    if (cmd === 'git') return (args[1] === '/repo/old' ? gitOld : gitMine)(cmd, args, opts);
    return { status: 0, stdout: args[1] === APP.spaceUrl ? page(short('m6')) : page(short('q1')), stderr: '' }; // sheep read <space> --full
  };
  const fetchImpl = async (url) => new Response(url === APP.pageUrl ? page(short('m6')) : page(short('q2')), { status: 206 });
  const copies = await liveCopies({ config: two, fetchImpl, spawnImpl, fetch: false });
  assert.deepEqual(copies.map((x) => `${x.page} ${x.where} ${x.url}`), [
    `orbiflow pages ${APP.pageUrl}`, `orbiflow spacesheep ${APP.spaceUrl}`, `old pages ${OLD.pageUrl}`, `old spacesheep ${OLD.spaceUrl}`]);
  assert.equal(liveWords(copies[0]), `${APP.short} · Pages serves ${short('m6')}, main's head`);
  assert.equal(liveWords(copies[1]), `${APP.short} · Spacesheep serves ${short('m6')}, main's head`);
  // judged against the old page's own main, never Orbiflow's
  assert.equal(liveWords(copies[2]), `${OLD.short} · Pages serves ${short('q2')}, main's head`);
  assert.equal(copies[3].behindMain, 1);
  assert.equal(copies[3].pageBehindMain, 1);
  assert.equal(liveWords(copies[3]), `${OLD.short} · Spacesheep serves ${short('q1')}, 1 commit behind main (1 on the page)`);
  // the old page's repository is asked only for the builds Orbiflow's does not know, and the frozen one is not fetched
  assert.equal(oldCalls.filter((a) => a[0] === 'fetch').length, 0);
  assert.ok(oldCalls.some((a) => a[0] === 'cat-file'));
});

// The orchestrator: the whole chain on the synthetic day (fixtures/day) in a dry run, and its own pieces (flags and
// modes, the default date, the fixture readers, the lab's targets, the publish commands, fix-queue.md); the mini lab
// (--mini-lab: his day's cells, then the mini's lab into the night's folder), the daily lab step reading the night after
// the day, the STOP file, and a re-run that keeps a better day. The night's rounds and the on-demand run
// (--night, --now, --approve-lab, launchd/) are test/night.test.mjs's.
//
// Checks that need a part not written yet (lib/telemetry.mjs, lib/notes.mjs, lib/score.mjs, lib/page.mjs) are skipped
// with the part's name, so this file can simply be run again once they are there.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { defaultDate, fixQueueMarkdown, fixtureFetch, main, parseArgs, privatePathFor, readFixtureNotes, UsageError } from '../run.mjs';
import { labKind, labTargets, runLab, NO_MODE_WHY } from '../lib/lab/index.mjs';
import { commands, parseInfo, publish } from '../lib/publish.mjs';
import { loadConfig, zonedMs } from '../lib/day.mjs';
import { spawnFromHistory } from '../lib/builds.mjs';
import { seedStore } from '../lib/store.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const FIX = join(ROOT, 'fixtures', 'day');
const DATE = '2026-12-09';
const config = loadConfig(join(ROOT, 'config.json'), join(ROOT, 'no-such-private-file.json'));
// git for the in-process runs, offline: an invented main of one commit (no real repository is read, nothing is
// fetched); `sheep read` is "not found", so the live step says it could not read the spacesheep copy. Those runs also
// inject other dependencies, so main loads no private config (run.mjs main, deps.privatePath).
const MAIN_SHA = `c0ffee0${'0'.repeat(33)}`;
const offlineGit = (calls = null) => spawnFromHistory({
  commits: [{ sha: MAIN_SHA, ct: Math.floor(zonedMs('2026-12-09', 12, 0, config.day.tz) / 1000), subject: 'Page: an invented commit' }],
  main: MAIN_SHA, calls,
});
const LABELS = config.devices.map(d => d.label);

function scratch(t) {
  const dir = mkdtempSync(join(tmpdir(), 'jerk-daily-run-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  return dir;
}

// run.mjs as launchd would start it, with HOME pointed at an empty folder: whatever it writes outside --data shows up.
function runCli(args, home) {
  return spawnSync(process.execPath, [join(ROOT, 'run.mjs'), ...args], {
    encoding: 'utf8', timeout: 120_000, env: { ...process.env, HOME: home },
  });
}

function snapshot(dir) {
  return readdirSync(dir).sort().map(f => {
    const s = statSync(join(dir, f));
    return `${f} ${s.size} ${s.mtimeMs}`;
  });
}

// ------------------------------------------------------------------------------------------------ flags and dates
test('parseArgs reads every flag of the CONTRACT, and the modes of the night', () => {
  assert.deepEqual(parseArgs([]), { mode: 'daily', date: null, steps: null, dryRun: false, noPublish: false, fixtures: null,
    data: null, config: null, repo: null, seed: null, device: null, hash: null, attended: false, yes: false, sha: null, help: false });
  const r = parseArgs(['--repo', '/some/checkout', '--seed=export.jsonl', '--steps', 'store,telemetry']);
  assert.equal(r.repo, '/some/checkout');
  assert.equal(r.seed, 'export.jsonl');
  assert.deepEqual(r.steps, ['store', 'telemetry']);
  const o = parseArgs(['--date', '2026-12-09', '--steps', 'score,page', '--dry-run', '--no-publish', '--fixtures', 'f', '--data=d']);
  assert.equal(o.date, '2026-12-09');
  assert.deepEqual(o.steps, ['score', 'page']);
  assert.ok(o.dryRun && o.noPublish);
  assert.equal(o.fixtures, 'f');
  assert.equal(o.data, 'd');
  // the modes (parsed only: nothing runs here)
  const m = parseArgs(['--mini-lab', '--date', '2026-12-09', '--fixtures', 'f']);
  assert.deepEqual([m.mode, m.date, m.fixtures], ['mini-lab', '2026-12-09', 'f']);
  assert.equal(parseArgs(['--night', '--dry-run']).mode, 'night');
  const n = parseArgs(['--now', '--device', 'pixel9', '--hash=#k=2223&print=jets', '--attended']);
  assert.deepEqual([n.mode, n.device, n.hash, n.attended], ['now', 'pixel9', '#k=2223&print=jets', true]);
  const a = parseArgs(['--approve-lab', '--sha', 'abc1234']);
  assert.deepEqual([a.mode, a.sha, a.yes], ['approve-lab', 'abc1234', false]);
  assert.throws(() => parseArgs(['--date', '2026-02-30']), UsageError);
  assert.throws(() => parseArgs(['--steps', 'telemetry,bake']), UsageError);
  assert.throws(() => parseArgs(['--fixtures']), UsageError);
  assert.throws(() => parseArgs(['--wat']), UsageError);
  // v2's devices job is gone, and says where the device runs went
  for (const gone of ['--devices-only', '--if-idle']) {
    assert.throws(() => parseArgs([gone]), e => e instanceof UsageError && e.message.startsWith(`${gone} is gone: the device runs are the night's (--night`));
  }
  for (const bad of [
    ['--night', '--now', '--device', 'm5'], ['--mini-lab', '--night'], ['--now'], ['--now', '--device', 'Pixel 9'],
    ['--now', '--device', 'pixel9', '--hash', '#'], ['--device', 'm5'], ['--hash', 'k=1'], ['--attended'], ['--yes'],
    ['--sha', 'abc1234'], ['--approve-lab', '--sha', 'not-a-sha'], ['--night', '--steps', 'lab'], ['--mini-lab', '--steps', 'lab'],
    ['--night', '--date', '2026-12-09'], ['--now', '--device', 'm5', '--date', '2026-12-09'], ['--night', '--fixtures', 'f'],
    ['--night', '--repo', 'r'], ['--mini-lab', '--seed', 'x'], ['--mini-lab', '--no-publish'], ['--approve-lab', '--dry-run'],
    ['--approve-lab', '--data', 'd'], ['--night=1'],
  ]) assert.throws(() => parseArgs(bad), UsageError, bad.join(' '));
});

test('the default date: yesterday\'s day before noon, today\'s day after (Pacific, DST included)', () => {
  const tz = config.day.tz;
  assert.equal(defaultDate(zonedMs('2026-12-11', 4, 5, tz), config), '2026-12-10');    // the 04:05 run
  assert.equal(defaultDate(zonedMs('2026-12-11', 2, 0, tz), config), '2026-12-09');    // his 10th has not ended yet
  assert.equal(defaultDate(zonedMs('2026-12-11', 11, 59, tz), config), '2026-12-10');
  assert.equal(defaultDate(zonedMs('2026-12-11', 12, 0, tz), config), '2026-12-11');
  assert.equal(defaultDate(zonedMs('2026-07-01', 9, 0, tz), config), '2026-06-30');    // summer time
  assert.equal(defaultDate(zonedMs('2026-07-01', 21, 0, tz), config), '2026-07-01');
});

test('fixture notes are kept to his day, 03:00 to 03:00', () => {
  const notes = readFixtureNotes(FIX, DATE, config);
  assert.equal(notes.length, 9);
  assert.ok(notes.every(n => n.pt >= '2026-12-09 03:00' && n.pt < '2026-12-10 03:00'));
  assert.deepEqual(Object.keys(notes[0]).sort(), ['id', 'pt', 'text', 'ts']);
});

// ------------------------------------------------------------------------------------------------ the lab
test('the lab\'s targets: the mini nightly; the M5 and the Pixel 9 in the night\'s device rounds; the iPad and the Pixel 10 not at night; a device run names its mode', async () => {
  assert.deepEqual(labTargets(config), ['m5', 'mini', 'ipad', 'pixel10', 'pixel9']);
  assert.deepEqual(labTargets(config, { physicalOnly: true }), ['m5', 'ipad', 'pixel10', 'pixel9']);
  assert.deepEqual(labTargets(config).map(t => labKind(t, config)), ['devices', 'mini', 'on-demand', 'on-demand', 'devices']);
  const now = () => Date.UTC(2026, 11, 10, 12);
  for (const target of ['ipad', 'pixel10', 'm5', 'pixel9']) {
    const r = await runLab({ target, date: DATE, config, now, spawnImpl: () => { throw new Error('must not spawn'); } });
    assert.equal(r.target, target);
    assert.equal(r.reached, false);
    assert.equal(r.why, NO_MODE_WHY);
    assert.deepEqual(r.scenarios, []);
    assert.equal(r.ranAt, '2026-12-10T12:00:00.000Z');
  }
  // without the private file a gated target touches nothing and says what is missing
  for (const target of ['m5', 'mini', 'pixel9']) {
    const asked = target === 'mini' ? {} : { mode: 'now', onDemand: true };
    const r = await runLab({ target, date: DATE, config: { ...config, private: {}, dataDir: join(tmpdir(), 'jerk-daily-none') }, now, spawnImpl: () => { throw new Error('must not spawn'); }, ...asked });
    assert.equal(r.reached, false, target);
    assert.match(r.why, /^not configured: /, target);
  }
});

test('the lab reports a module that throws, hangs or answers, and touches nothing in a dry run', async () => {
  const at = { target: 'pixel9', date: DATE, config, now: 0, mode: 'night', night: '2026-12-10' };
  const dry = await runLab({ ...at, dryRun: true, importImpl: () => { throw new Error('must not load'); } });
  assert.equal(dry.reached, false);
  assert.match(dry.why, /dry run/);
  const thrown = await runLab({ ...at, importImpl: async () => ({ runLab: async () => { throw new Error('adb: no devices'); } }) });
  assert.equal(thrown.why, 'error: adb: no devices');
  const hung = await runLab({ ...at, timeoutMs: 30, importImpl: async () => ({ runLab: () => new Promise(() => {}) }) });
  assert.match(hung.why, /^timeout/);
  const locked = await runLab({ ...at, importImpl: async () => ({ runLab: async () => ({ reached: false, why: 'locked' }) }) });
  assert.equal(locked.why, 'locked');
  assert.equal(locked.target, 'pixel9');
  const good = await runLab({ ...at, importImpl: async () => ({ runLab: async () => ({ machine: 'M5', reached: true, scenarios: [{ id: 's', frames: 600, skips: 0 }] }) }) });
  assert.equal(good.reached, true);
  assert.equal(good.why, null);
  assert.equal(good.scenarios.length, 1);
});

// ------------------------------------------------------------------------------------------------ publishing
function fakeSpawn(answers) {
  const calls = [];
  const impl = async (cmd, args) => {
    calls.push([cmd, ...args]);
    const a = answers[args[0]];
    return typeof a === 'function' ? a(args) : (a ?? { code: 1, stdout: '', stderr: 'unexpected call' });
  };
  return { calls, impl };
}

function pageFile(t, headline = 'M5 green, Pixel 10 red') {
  const dir = scratch(t);
  mkdirSync(join(dir, 'out'));
  writeFileSync(join(dir, 'out', 'index.html'), '<!DOCTYPE html><title>x</title>');
  writeFileSync(join(dir, 'out', 'headline.txt'), `${headline}\n`);
  return join(dir, 'out', 'index.html');
}

test('publish: a dry run spawns nothing and says what it would run', async t => {
  const out = pageFile(t);
  const { calls, impl } = fakeSpawn({});
  const r = await publish(out, config, { dryRun: true, spawnImpl: impl });
  assert.equal(calls.length, 0);
  assert.equal(r.published, false);
  assert.equal(r.dryRun, true);
  assert.match(r.command, /publish .*index\.html --space orbiflow-jerk-daily --private --as-rendered --name 'M5 green, Pixel 10 red'/);
  assert.match(r.ifNew, /--new --slug orbiflow-jerk-daily .*--private/);
});

test('publish: the first time makes a private space, later days update it in place', async t => {
  const out = pageFile(t);
  const created = fakeSpawn({
    info: { code: 0, stdout: '{"query": "orbiflow-jerk-daily", "found": false}\n', stderr: '' },
    publish: { code: 0, stdout: '{"ok": true, "action": "new", "url": "https://spacesheep.dev/@someone/orbiflow-jerk-daily", "tier": "private", "sha": "abc123"}\n', stderr: '' },
  });
  const first = await publish(out, config, { spawnImpl: created.impl });
  assert.equal(created.calls.length, 2);
  assert.deepEqual(created.calls[0].slice(1), ['info', 'orbiflow-jerk-daily', '--json', '--max-bytes', '0']);
  const argv = created.calls[1];
  assert.equal(argv[1], 'publish');
  assert.equal(argv[2], out);
  for (const flag of ['--new', '--private', '--as-rendered', '--json']) assert.ok(argv.includes(flag), flag);
  assert.equal(argv[argv.indexOf('--slug') + 1], 'orbiflow-jerk-daily');
  assert.equal(argv[argv.indexOf('--title') + 1], 'Orbiflow: the state of jerk, daily');
  assert.equal(argv[argv.indexOf('--name') + 1], 'M5 green, Pixel 10 red');
  assert.ok(!argv.includes('--space'));
  assert.ok(!argv.includes('--background'), 'a first deploy is never background');
  assert.equal(first.published, true);
  assert.equal(first.action, 'create');
  assert.equal(first.url, 'https://spacesheep.dev/@someone/orbiflow-jerk-daily');

  const updated = fakeSpawn({
    info: { code: 0, stdout: '{"id": "00000000-0000-4000-8000-000000000000", "slug": "orbiflow-jerk-daily", "visibility": "private"}\n', stderr: '' },
    publish: { code: 0, stdout: '{"ok": true, "action": "updated", "url": "https://spacesheep.dev/@someone/orbiflow-jerk-daily", "tier": "private"}\n', stderr: '' },
  });
  const later = await publish(out, config, { spawnImpl: updated.impl, headline: 'All five green' });
  const argv2 = updated.calls[1];
  // a scheduled refresh: saved without moving the space to the top of his Recent list
  assert.deepEqual(argv2.slice(1), ['publish', out, '--space', 'orbiflow-jerk-daily', '--private', '--as-rendered', '--name', 'All five green', '--background', '--json']);
  assert.equal(later.published, true);
  assert.equal(later.action, 'update');

  const loud = fakeSpawn({
    info: { code: 0, stdout: '{"id": "00000000-0000-4000-8000-000000000000", "visibility": "private"}\n', stderr: '' },
    publish: { code: 0, stdout: '{"ok": true, "action": "updated"}\n', stderr: '' },
  });
  await publish(out, { ...config, publish: { ...config.publish, background: false } }, { spawnImpl: loud.impl, headline: 'x' });
  assert.ok(!loud.calls[1].includes('--background'), 'config.publish.background false: the update moves the space in Recent');
});

test('publish: nothing is sent when it cannot tell whether the space exists, and a refusal comes back in words', async t => {
  const out = pageFile(t);
  const unread = fakeSpawn({ info: { code: 3, stdout: '', stderr: 'spacesheep is not signed in' } });
  const r = await publish(out, config, { spawnImpl: unread.impl });
  assert.equal(unread.calls.length, 1);
  assert.equal(r.published, false);
  assert.match(r.why, /could not tell whether the space orbiflow-jerk-daily exists .*not signed in/);

  const refused = fakeSpawn({
    info: { code: 0, stdout: '{"id": "00000000-0000-4000-8000-000000000000", "visibility": "private"}\n' },
    publish: { code: 1, stdout: '{"ok": false, "message": "refused: 2 recording words in index.html. Nothing sent."}\n', stderr: '' },
  });
  const r2 = await publish(out, config, { spawnImpl: refused.impl });
  assert.equal(r2.published, false);
  assert.match(r2.why, /refused: 2 recording words/);

  const none = await publish(join(dirname(out), 'missing.html'), config, { spawnImpl: unread.impl });
  assert.equal(none.published, false);
  assert.match(none.why, /no page/);
});

test('publish: sheep info answers are read for found, not found and nothing', () => {
  assert.deepEqual(parseInfo('{"query": "x", "found": false}\n'), { exists: false });
  assert.equal(parseInfo('{"id": "u-1", "visibility": "private", "url": "https://spacesheep.dev/@a/x"}').exists, true);
  assert.equal(parseInfo('# 0 of 1 spaces\n'), null);
  assert.equal(parseInfo(''), null);
  const c = commands('/d/out/index.html', config, 'h\nline two');
  assert.ok(c.create.includes('--private'));
  assert.equal(c.update[c.update.indexOf('--name') + 1], 'h line two');
  // no config makes the first publish anything but private
  for (const tier of ['link', 'signed-in', 'everyone']) {
    assert.throws(() => commands('/x', { ...config, publish: { ...config.publish, tier } }, 'h'), /refused: .*only ever published private/, tier);
  }
  assert.ok(commands('/x', { ...config, publish: { ...config.publish, tier: 'private' } }, 'h').create.includes('--private'));
});

test('publish: an update goes only to a space that is private; a shared one, or one of unknown visibility, gets nothing', async t => {
  const out = pageFile(t);
  for (const [stdout, said] of [
    ['{"id": "00000000-0000-4000-8000-000000000000", "visibility": "link", "url": "https://spacesheep.dev/@someone/orbiflow-jerk-daily"}\n', /is link, not private: nothing was sent/],
    ['{"id": "00000000-0000-4000-8000-000000000000", "visibility": "signed-in"}\n', /is signed-in, not private/],
    ['{"id": "00000000-0000-4000-8000-000000000000"}\n', /of a visibility sheep info did not say: nothing was sent/],
  ]) {
    const s = fakeSpawn({ info: { code: 0, stdout, stderr: '' }, publish: { code: 0, stdout: '{"ok": true}\n', stderr: '' } });
    const r = await publish(out, config, { spawnImpl: s.impl });
    assert.equal(s.calls.length, 1, 'only sheep info ran');
    assert.equal(r.published, false);
    assert.match(r.why, said);
  }
});

// ------------------------------------------------------------------------------------------------ fix-queue.md
test('fix-queue.md: ranked items with paste-ready prompts, fenced safely', () => {
  assert.match(fixQueueMarkdown(DATE, [], config), /The queue is empty for this day/);
  const md = fixQueueMarkdown(DATE, [
    { rank: 1, title: 'Pixel 10 skips on 22∞ chain', devKey: 'pixel10', view: '22∞ · chain · disc', evidence: ['224 skips in 9,000 frames'], prompt: 'Fix it.\n```js\nx()\n```' },
    { rank: 2, title: 'Pixel 9 jerk the instruments missed', devKey: 'pixel9', view: null, evidence: 'note at 13:25', prompt: 'Look.' },
  ], config);
  assert.match(md, /^# Fix queue, 2026-12-09/);
  assert.match(md, /## 1\. Pixel 10 skips on 22∞ chain\n\n- Device: Pixel 10 Pro XL\n- View: 22∞ · chain · disc\n- Evidence:\n {2}- 224 skips/);
  assert.match(md, /````text\nFix it\.\n```js\nx\(\)\n```\n````/);
  assert.match(md, /## 2\. .*\n\n- Device: Pixel 9 Pro XL\n- Evidence: note at 13:25/);
});

test('producer filtering on a saved day happens before attendance and scoring', t => {
  const tmp = scratch(t), data = join(tmp, 'data'), home = join(tmp, 'home');
  const day = join(data, 'days', DATE);
  mkdirSync(day, { recursive: true });
  mkdirSync(home);
  const ts = zonedMs(DATE, 12, 0, config.day.tz);
  const rows = ['agent', undefined, 'lab', 'human'].map((producer, i) => ({
    id: i + 1, ts: ts + i * 1000, producer, app: 'orbiflow', host: 'github-pages', devKey: 'm5',
    sess: 's', view: '3333 · jets · disc', sig: '3333', print: 'jets', chart: 'disc',
    frames: 600, skips: 2, counted: 2, act: i === 1 ? 'play' : 'drag', attended: true,
  }));
  const file = join(day, 'telemetry.jsonl');
  writeFileSync(file, rows.map(e => JSON.stringify(e)).join('\n') + '\n');
  const r = runCli(['--dry-run', '--fixtures', FIX, '--data', data, '--date', DATE, '--steps', 'telemetry'], home);
  assert.equal(r.status, 0, r.stdout + r.stderr);
  const stored = readFileSync(file, 'utf8').trim().split('\n').map(l => JSON.parse(l));
  assert.deepEqual(stored.map(e => [e.id, e.attended]), [[2, false], [4, true]]);
  assert.equal(JSON.parse(readFileSync(join(day, 'agg.json'), 'utf8')).devices.m5.attended.skips, 2);
});

// ------------------------------------------------------------------------------------------------ the whole chain
test('the whole chain, dry run on the synthetic day', async t => {
  const tmp = scratch(t);
  const data = join(tmp, 'data');
  const home = join(tmp, 'home');
  mkdirSync(home);
  const fixturesBefore = snapshot(FIX);
  const r = runCli(['--dry-run', '--fixtures', FIX, '--data', data, '--date', DATE], home);
  const log = existsSync(join(data, 'run.log')) ? readFileSync(join(data, 'run.log'), 'utf8') : '';
  const day = join(data, 'days', DATE);

  await t.test('it ran, logged every step and wrote only inside the data root', () => {
    assert.equal(r.error, undefined, String(r.error));
    assert.equal(r.status, 0, `${r.stdout}\n${r.stderr}`);
    assert.match(log, /start daily: store,telemetry,builds,notes,live,recheck,cells,lab,score,page,publish \(dry run, fixtures /);
    assert.match(log, /\bdone in [\d.]+ s:/);
    for (const step of ['store', 'telemetry', 'builds', 'notes', 'live', 'recheck', 'cells', 'lab', 'score', 'page', 'publish']) {
      assert.match(log, new RegExp(`${DATE} ${step} (ok|FAILED|skipped)`), step);
    }
    assert.match(log, /store: read budget at 0% \(paid, usage\)/, 'the fixture worker answers its budget: the sync goes on');
    assert.match(log, /builds skipped: a fixture run without git-history\.json reads no git/);
    assert.deepEqual(readdirSync(home), [], 'nothing written under HOME');
    assert.deepEqual(readdirSync(tmp).sort(), ['data', 'home']);
    assert.deepEqual(snapshot(FIX), fixturesBefore, 'the fixtures are only read');
    assert.ok(!existsSync(join(data, 'run.lock')), 'the lock is released');
    assert.ok(!readdirSync(day).some(f => f.endsWith('.tmp')), 'no temp file left');
  });

  await t.test('a lab result for each of the five targets, gray where nothing was measured', () => {
    for (const key of ['m5', 'mini', 'ipad', 'pixel10', 'pixel9']) assert.ok(existsSync(join(day, `lab-${key}.json`)), key);
    const lab = key => JSON.parse(readFileSync(join(day, `lab-${key}.json`), 'utf8'));
    assert.equal(lab('m5').reached, true);
    assert.equal(lab('ipad').why, 'locked');
    for (const key of ['mini', 'pixel10', 'pixel9']) {
      assert.equal(lab(key).reached, false);
      assert.match(lab(key).why, /fixture run/);
    }
  });

  await t.test('telemetry: the day only, each episode once, from the store; attended marks, baselines, cells', () => {
    const lines = readFileSync(join(day, 'telemetry.jsonl'), 'utf8').trim().split('\n');
    assert.equal(lines.length, 126);
    const eps = lines.map(l => JSON.parse(l));
    assert.ok(eps.every(e => typeof e.attended === 'boolean'), 'each saved episode carries its attended mark');
    // each on its page (lib/pages.mjs): Orbiflow's by its app, the old page's six by the time (no git in a fixture run);
    // the other app's one episode ('simple') is in neither count
    const ofOld = eps.filter(e => e.pageKey === 'old' && e.app !== 'simple');
    assert.equal(ofOld.length, 6);
    assert.ok(ofOld.every(e => e.app === 'cut' && e.devKey === 'ipad'));
    assert.ok(eps.filter(e => e.app === 'orbiflow').every(e => e.pageKey === 'orbiflow'));
    const agg = JSON.parse(readFileSync(join(day, 'agg.json'), 'utf8'));
    const counted = eps.filter(e => e.app !== 'simple');
    assert.deepEqual(agg.pages.census, { orbiflow: counted.length - 6, old: 6, unknown: 0 });
    assert.match(log, new RegExp(`pages: orbiflow ${counted.length - 6}, old 6, unknown 0`));
    // the old page's sitting is scored in its own row, never in the iPad's number
    const oldIpad = agg.pages.rows.old.devices.ipad;
    assert.equal(oldIpad.episodes, 6);
    assert.ok(oldIpad.byHost.pages.frames > 0 && oldIpad.byHost.spacesheep.frames === 0);
    const ipadFrames = eps.filter(e => e.devKey === 'ipad' && e.pageKey === 'orbiflow').reduce((n, e) => n + e.frames, 0);
    assert.equal(agg.devices.ipad.frames, ipadFrames);
    assert.equal(agg.devices.m5.per1k, 0);
    assert.ok(agg.devices.pixel10.per1k > config.devices.find(d => d.key === 'pixel10').target.redPer1k);
    assert.ok(agg.devices.pixel10.byHost, 'the attended use split by host');
    assert.equal(agg.devices.mini, undefined);
    assert.ok(existsSync(join(data, 'store', 'cursor.json')), 'the store was synced from the fixture worker');
    assert.equal(JSON.parse(readFileSync(join(day, 'baselines.json'), 'utf8')).days, 7);
    const cells = JSON.parse(readFileSync(join(day, 'cells.json'), 'utf8'));
    assert.ok(Array.isArray(cells.cells) && cells.cells.length > 0);
    assert.ok(!existsSync(join(data, 'cells.json')), 'a dry run leaves the standing cells list alone');
    // Play at x4 (DESIGN-v3 §6) beside v2's cells: the views he used most, each at x4 on its own address
    assert.ok(cells.play && Array.isArray(cells.play.named) && Array.isArray(cells.play.used), 'the Play cells');
    assert.ok(cells.play.used.length >= 3, `${cells.play.used.length} most used views`);
    assert.ok(cells.play.used.every(c => /(?:^|&)rate=4(?:&|$)/.test(c.hash) && /(?:^|&)play=1(?:&|$)/.test(c.hash)), 'each plays at x4');
    assert.match(log, /cells ok .*Play at x4: \d+ named, \d+ most used/);
    // his ghosts of 7 days on Orbiflow (DESIGN-v3 §7), from the top line's count differenced within each session
    const g = JSON.parse(readFileSync(join(day, 'ghosts.json'), 'utf8'));
    assert.equal(g.page, 'orbiflow');
    assert.equal(g.ghosts.devices.m5.ghostFrames, 0, 'the laptop counted none');
    // the evening's Jets, dragged; the afternoon's severe chain sitting only played (unattended): not counted
    assert.ok(g.ghosts.devices.pixel10.per1k > 20 && g.ghosts.devices.pixel10.per1k < 100, `Pixel 10: ${g.ghosts.devices.pixel10.per1k} per 1000`);
    assert.ok(eps.every(e => typeof e.face === 'string'), 'each episode keeps its top line');
  });

  await t.test('notes: the page notes of the day, joined', () => {
    const notes = JSON.parse(readFileSync(join(day, 'notes.json'), 'utf8'));
    assert.equal(notes.date, DATE);
    assert.equal(notes.clips, 9);
    assert.ok(notes.notes.length >= 5 && notes.notes.length <= 9, `${notes.notes.length} page notes`);
    assert.ok(!notes.notes.some(n => /coffee filters/.test(n.text)), 'a note not about the page stays out');
  });

  await t.test('score, page and publish: every file appears, the page names the five devices, nothing is sent', () => {
    for (const f of ['telemetry.jsonl', 'agg.json', 'notes.json', 'summary.json', 'fix-queue.md']) assert.ok(existsSync(join(day, f)), f);
    for (const f of ['history.json', join('out', 'index.html'), join('out', 'headline.txt')]) assert.ok(existsSync(join(data, f)), f);
    assert.equal(readFileSync(join(day, 'index.html'), 'utf8'), readFileSync(join(data, 'out', 'index.html'), 'utf8'), "the day's own copy of its page");
    const html = readFileSync(join(data, 'out', 'index.html'), 'utf8').replace(/&nbsp;|&#160;|\u00a0/g, ' ');
    for (const label of LABELS) assert.ok(html.includes(label), `the page names ${label}`);
    assert.ok(html.includes('<title>Orbiflow: the state of jerk, daily · '), 'the new title');
    assert.ok(html.includes('https://yaroslavvb.github.io/orbiflow/'), 'Orbiflow\'s own address');
    assert.ok(readFileSync(join(data, 'out', 'headline.txt'), 'utf8').trim().length > 0);
    const summary = JSON.parse(readFileSync(join(day, 'summary.json'), 'utf8'));
    assert.equal(summary.date, DATE);
    assert.deepEqual(Object.keys(summary.devices).sort(), ['ipad', 'm5', 'mini', 'pixel10', 'pixel9']);
    assert.equal(summary.run.dryRun, true);
    assert.equal(summary.run.publish.dryRun, true);
    assert.equal(summary.run.publish.published, false);
    assert.deepEqual(summary.run.failures, []);
    assert.equal(summary.devices.m5.ghosts.verdict, 'green');
    assert.equal(summary.devices.pixel10.ghosts.verdict, 'red');
    assert.match(html, /ghosts <b>[\d.,]+<\/b> per 1000 frames/, 'the ghosts line on a tile');
    assert.equal(summary.leak, null, 'a fixture run makes no leak check');
    assert.match(html, /The leak check was not made today\./);
    assert.ok(summary.play4x && Array.isArray(summary.play4x.columns), 'the Play at 4x panel');
    assert.ok(html.includes('data-ss-id="play4x"'));
    assert.match(log, /publish ok .*dry run, nothing sent/);
    assert.match(readFileSync(join(day, 'fix-queue.md'), 'utf8'), /^# Fix queue, /);
  });

  await t.test('a second run replaces the day in history.json, never adds it twice', () => {
    const again = runCli(['--dry-run', '--fixtures', FIX, '--data', data, '--date', DATE], home);
    assert.equal(again.status, 0, again.stderr);
    const history = JSON.parse(readFileSync(join(data, 'history.json'), 'utf8'));
    assert.equal(history.days.filter(d => d.date === DATE).length, 1);
  });
});

// A copy of the synthetic day without some of its files (a day's lab file, its notes).
function fixturesWithout(t, ...leaveOut) {
  const dir = join(scratch(t), 'fixtures');
  mkdirSync(dir);
  for (const f of readdirSync(FIX)) if (f.endsWith('.json') && !leaveOut.includes(f)) copyFileSync(join(FIX, f), join(dir, f));
  return dir;
}

// ------------------------------------------------------------------------------------------------ the night's files
test('--mini-lab on the synthetic day: his day\'s store, telemetry, notes and cells, then the mini\'s lab into the night\'s folder; no page', t => {
  const tmp = scratch(t);
  const data = join(tmp, 'data');
  const home = join(tmp, 'home');
  mkdirSync(home);
  const r = runCli(['--mini-lab', '--fixtures', FIX, '--data', data, '--date', DATE], home);
  assert.equal(r.status, 0, `${r.stdout}\n${r.stderr}`);
  const log = readFileSync(join(data, 'run.log'), 'utf8');
  assert.match(log, /start mini-lab: store,telemetry,builds,notes,cells,lab \(dry run, fixtures /);
  for (const step of ['store', 'telemetry', 'builds', 'notes', 'cells', 'lab']) assert.match(log, new RegExp(`${DATE} ${step} (ok|skipped)`), step);
  for (const step of ['live', 'recheck', 'score', 'page', 'publish']) assert.ok(!new RegExp(`${DATE} ${step} `).test(log), `no ${step} step`);
  const night = join(data, 'nights', '2026-12-10');
  const mini = JSON.parse(readFileSync(join(night, 'lab-mini.json'), 'utf8'));
  assert.equal(mini.reached, false);
  assert.match(mini.why, /fixture run/);
  assert.equal(mini.night, '2026-12-10');
  const rec = JSON.parse(readFileSync(join(night, 'night.json'), 'utf8'));
  assert.deepEqual([rec.key, rec.day, rec.cellsDate], ['2026-12-10', DATE, DATE], 'the night after his day runs his day\'s cells');
  assert.ok(Number.isFinite(rec.mini.window.from) && rec.mini.window.to >= rec.mini.window.from, 'the mini lab\'s window, for the leak line');
  assert.equal(rec.mini.reached, false);
  assert.deepEqual(rec.rounds, [], 'no device round');
  const day = join(data, 'days', DATE);
  assert.ok(existsSync(join(day, 'cells.json')), 'the cells the night runs');
  for (const f of ['summary.json', 'index.html', 'fix-queue.md', 'lab-mini.json', 'lab-m5.json']) assert.ok(!existsSync(join(day, f)), f);
  assert.ok(!existsSync(join(data, 'out')), 'no page');
  assert.ok(!existsSync(join(data, 'run.lock')), 'the lock is released');
  assert.deepEqual(readdirSync(home), [], 'nothing written under HOME');
});

test('--mini-lab\'s day is the one before the night\'s key: at 00:20 it is his day that ends at 03:00', async t => {
  const data = join(scratch(t), 'data');
  const lines = [];
  const r = await main(['--mini-lab', '--fixtures', FIX, '--data', data],
    { now: () => zonedMs('2026-12-10', 0, 20, config.day.tz), print: l => lines.push(l) });
  assert.equal(r.code, 0, lines.join('\n'));
  assert.match(lines.join('\n'), new RegExp(`${DATE} start mini-lab: `));
  assert.ok(existsSync(join(data, 'days', DATE, 'cells.json')));
  assert.ok(existsSync(join(data, 'nights', '2026-12-10', 'lab-mini.json')));
});

// The night after DATE (key DATE + 1) as the rounds and the mini lab leave it, and an on-demand run of DATE.
function nightAfter(data) {
  const key = '2026-12-10';
  const at = (d, h, m) => new Date(zonedMs(d, h, m, config.day.tz)).toISOString();
  const put = (file, obj) => { mkdirSync(dirname(file), { recursive: true }); writeFileSync(file, `${JSON.stringify(obj)}\n`); };
  const dir = join(data, 'nights', key);
  const sign = 'a sign of you: Pixel 9 Pro XL sent an episode with drag at 01:40 (the night ended there)';
  put(join(dir, 'night.json'), { key, day: DATE, rounds: [{ at: at(key, 1, 15) }], devices: { pixel9: { status: 'refused', why: sign } },
    ended: { why: sign }, approval: { sha: 'a'.repeat(40) }, cellsDate: DATE, usedMin: 12, firstDeviceStartAt: zonedMs(key, 1, 16, config.day.tz) });
  put(join(dir, 'lab-m5.json'), { target: 'm5', reached: true, started: true, ranAt: at(key, 1, 16), build: 'abc1234', scenarios: [{ id: 'c1', frames: 600, skips: 0 }] });
  put(join(dir, 'lab-mini.json'), { target: 'mini', reached: true, ranAt: at(key, 0, 21), night: key, scenarios: [] });
  put(join(dir, 'lab-pixel9.json'), { target: 'pixel9', reached: false, why: sign, ranAt: at(key, 1, 45), scenarios: [] });
  put(join(data, 'now', '2026-12-09T1400-pixel10.json'), { target: 'pixel10', reached: true, onDemand: true, ranAt: at(DATE, 14, 0), scenarios: [{ id: 'c2', frames: 300, skips: 1 }] });
  return key;
}

const noMachine = lines => ({
  now: () => zonedMs('2026-12-10', 6, 5, config.day.tz), print: l => lines.push(l),
  runLab: async () => { throw new Error('the daily run touches no machine'); },
  fetchImpl: async () => { throw new Error('the worker must not be asked: no store step'); },
  gitSpawnImpl: offlineGit(),
});

test('typed reports enter the daily page without a voice clip or a nearby replay', async t => {
  const temp = scratch(t), data = join(temp, 'data'), fixtures = join(temp, 'fixtures');
  mkdirSync(fixtures);
  for (const file of ['raw-telemetry.json', 'raw-notes.json']) writeFileSync(join(fixtures, file), '[]');
  const id = 'n-1209-112233-1';
  writeFileSync(join(fixtures, 'REQUESTS.md'), [
    '## Wed 9 Dec 2026 · ' + id + ' · typed',
    '<!-- orbiflow-report visual 2026-12-09T11:22:33-08:00 -->',
    '> The Jets look blurry to me.',
  ].join('\n'));
  const out = [];
  const gitSpawnImpl = spawnFromHistory({ main: MAIN_SHA, commits: [{ sha: MAIN_SHA,
    ct: zonedMs(DATE, 12, 0, config.day.tz) / 1000, subject: 'Dye', body: 'Dye\n\nAnswers: ' + id }] });
  const result = await main(['--date', DATE, '--steps', 'notes,recheck,score,page', '--fixtures', fixtures,
    '--data', data, '--dry-run'], { ...noMachine(out), gitSpawnImpl });
  assert.equal(result.code, 0, out.join('\n'));
  const saved = JSON.parse(readFileSync(join(data, 'days', DATE, 'notes.json')));
  assert.equal(saved.clips, 0);
  assert.deepEqual(saved.notes.map(n => [n.id, n.source, n.episodes]), [[id, 'typed', []]]);
  assert.equal(result.summary.reportCoverage.total, 1);
  const page = readFileSync(join(data, 'out', 'index.html'), 'utf8');
  assert.ok(page.includes('id="report-' + id + '"'));
  assert.match(page, /Typed report/);
  assert.match(page, /its entry in REQUESTS\.md/);
  assert.ok(page.includes('Linked change <a href="https://github.com/yaroslavvb/orbiflow/commit/' + MAIN_SHA + '"'));
  assert.equal(result.summary.recheck.length, 0, 'an unpinned quote establishes no return visit');
  // A later score-only run reads the same citations from disk.
  const rerun = await main(['--date', DATE, '--steps', 'score,page', '--fixtures', fixtures,
    '--data', data, '--dry-run'], noMachine(out));
  assert.equal(rerun.code, 0, out.join('\n'));
  assert.deepEqual(rerun.summary.typedChanges.map(c => c.fixSha), [MAIN_SHA]);
});

test('the live page alone shows incoming speech until its own day is scored', async t => {
  const temp = scratch(t), data = join(temp, 'data'), fixtures = join(temp, 'fixtures');
  mkdirSync(fixtures);
  const id = 'n-1210-030001', next = '2026-12-10';
  const ts = zonedMs(next, 3, 0, config.day.tz) + 1000;
  const notes = [
    { id, ts, text: 'Feedback for Orbi Flow. The Jets have a blurry center.' },
    { id: 'n-1210-030002', ts: ts + 1000, text: 'Feedback for gyroscope. My private video is blurry.' },
    { id: 'n-1210-090000', ts: ts + 6 * 3600000, text: 'Feedback for Orbiflow. A future jerk.' },
  ];
  writeFileSync(join(fixtures, 'raw-telemetry.json'), '[]');
  writeFileSync(join(fixtures, 'raw-notes.json'), JSON.stringify(notes));
  const run = async (date, at) => {
    const out = [];
    const deps = { ...noMachine(out), notesSpawnImpl() { throw Error('never read real notes'); } };
    if (at) deps.now = () => at;
    const result = await main(['--date', date, '--steps', 'notes,recheck,score,page', '--fixtures', fixtures,
      '--data', data, '--dry-run'], deps);
    assert.equal(result.code, 0, out.join('\n'));
    return readFileSync(join(data, 'out', 'index.html'), 'utf8');
  };
  const before = await run(DATE);
  assert.match(before, /Spoken report.*blurry center.*Awaiting daily episode matching/s);
  assert.doesNotMatch(before, /private video|future jerk/);
  const day = join(data, 'days', DATE);
  for (const file of ['index.html', 'notes.json', 'summary.json', 'fix-queue.md'])
    assert.ok(!readFileSync(join(day, file), 'utf8').includes(id), file);
  const embedded = html => html.split('id="jerk-data">')[1].split('</script>')[0];
  assert.equal(embedded(before), embedded(readFileSync(join(day, 'index.html'), 'utf8')));
  const after = await run(next, zonedMs('2026-12-11', 6, 5, config.day.tz));
  assert.equal(after.split('id="report-' + id + '"').length, 2);
  assert.doesNotMatch(after, /Awaiting daily episode matching|private video/);
  const { rows, meterRows = [], queueOnly = [] } = JSON.parse(embedded(after)).summary.reportCoverage;
  assert.equal([...rows, ...meterRows, ...queueOnly].filter(n => n.id === id).length, 1);
});

test('the daily lab step runs nothing on a machine: the night after the day, else his day\'s on-demand run, else the night\'s words', async t => {
  const data = join(scratch(t), 'data');
  const key = nightAfter(data);
  const lines = [];
  const r = await main(['--steps', 'lab', '--data', data, '--date', DATE], noMachine(lines));
  assert.equal(r.code, 0, lines.join('\n'));
  const lab = k => JSON.parse(readFileSync(join(data, 'days', DATE, `lab-${k}.json`), 'utf8'));
  assert.equal(lab('m5').reached, true);
  assert.equal(lab('m5').night, key, 'each result names its night');
  assert.equal(lab('mini').reached, true);
  assert.match(lab('pixel9').why, /^a sign of you: /, 'the night\'s refusal, as the night wrote it');
  assert.equal(lab('pixel10').onDemand, true, 'no night file: his day\'s on-demand run that reached it');
  assert.match(lab('ipad').why, /^not run at night: /);
  assert.match(lines.join('\n'), /lab ok \([\d.]+ s\): m5 measured; mini measured; ipad not run at night: .*; pixel10 measured \(on demand\); pixel9 a sign of you: /);
  // no night at all: each gap says why (the jobs did not run), and a measurement of v3's the day already holds (a
  // night's, naming it) is kept
  const bare = join(scratch(t), 'data');
  mkdirSync(join(bare, 'days', DATE), { recursive: true });
  writeFileSync(join(bare, 'days', DATE, 'lab-m5.json'), JSON.stringify({ target: 'm5', reached: true, ranAt: '2026-12-09T20:00:00.000Z', scenarios: [], night: key }));
  const lines2 = [];
  assert.equal((await main(['--steps', 'lab', '--data', bare, '--date', DATE], noMachine(lines2))).code, 0, lines2.join('\n'));
  const lab2 = k => JSON.parse(readFileSync(join(bare, 'days', DATE, `lab-${k}.json`), 'utf8'));
  assert.equal(lab2('m5').ranAt, '2026-12-09T20:00:00.000Z', 'kept');
  assert.match(lab2('pixel9').why, /^no night round ran \(the jobs did not run/);
  assert.match(lab2('mini').why, /^no night ran/);
  assert.match(lines2.join('\n'), /m5 measured earlier \(kept\)/);
  // v2's result of the old page, copied into the day folder at the cutover (no `night`, no `onDemand`, a build that is
  // not Orbiflow's), is never kept as Orbiflow's: the gap words say the jobs did not run (review F1); a hold written
  // for the day stays in its file, and the page says the jobs did not run beside it
  const v2 = join(scratch(t), 'data');
  mkdirSync(join(v2, 'days', DATE), { recursive: true });
  writeFileSync(join(v2, 'days', DATE, 'lab-mini.json'), JSON.stringify({ target: 'mini', machine: 'M4 mini', reached: true, build: '0716fa7',
    ranAt: '2026-12-10T23:14:03.000Z', headless: true, scenarios: [{ id: 't1', costP50Ms: 7.5 }], checks: { failing: 96, total: 2246, failingNames: ['old check'] } }));
  const hold = { target: 'pixel9', reached: false, why: 'held: another session was testing this device today', held: { by: 'a synthetic session' }, scenarios: [] };
  writeFileSync(join(v2, 'days', DATE, 'lab-pixel9.json'), JSON.stringify(hold));
  const lines3 = [];
  const r3 = await main(['--steps', 'lab,score', '--data', v2, '--date', DATE], noMachine(lines3));
  assert.equal(r3.code, 0, lines3.join('\n'));
  const lab3 = k => JSON.parse(readFileSync(join(v2, 'days', DATE, `lab-${k}.json`), 'utf8'));
  assert.equal(lab3('mini').reached, false, "v2's lab is not Orbiflow's");
  assert.match(lab3('mini').why, /^no night ran/);
  assert.deepEqual(lab3('pixel9'), hold, 'the hold stays as it was written');
  assert.equal(r3.summary.main.measured, false);
  assert.equal(r3.summary.builds.tested, null, 'no "lab build" of the old page in the header');
  assert.match(r3.summary.play4x.columns.find(c => c.key === 'pixel9').why, /^no night round ran \(the jobs did not run.*; a hold is written for the day \(held: another session/);
});

test('the leak check reads the store from the night\'s first lab start to 06:00: a lab copy\'s episode is a leak, his own tab inside a run is listed', async t => {
  const data = join(scratch(t), 'data');
  const key = '2026-12-10';
  const ms = (d, h, m) => zonedMs(d, h, m, config.day.tz);
  const put = (file, obj) => { mkdirSync(dirname(file), { recursive: true }); writeFileSync(file, `${JSON.stringify(obj)}\n`); };
  put(join(data, 'nights', key, 'night.json'), { key, day: DATE, rounds: [], devices: { m5: { status: 'ran', window: { from: ms(key, 1, 16), to: ms(key, 1, 30) } } },
    mini: { reached: true, window: { from: ms(key, 0, 20), to: ms(key, 0, 40) } }, firstLabStartAt: ms(key, 0, 20), usedMin: 14 });
  // synthetic rows: before the night (not read), his own tab on the laptop inside its run (listed), a copy on 127.0.0.1
  // that sent (a leak), and one after 06:00 (not read)
  const raw = (id, ts, host) => ({ id, ts, durationMs: 5000, deviceLabel: 'macOS 26 · Chrome 158 · M5 Max', deviceId: 'syn-dev-m5', host, app: 'orbiflow',
    sig: '*238', print: 'clocks', chart: 'disc', frames: 300, skips: 0, sessionId: `syn-leak-${id}` });
  const file = join(scratch(t), 'rows.jsonl');
  writeFileSync(file, [raw(9001, ms(DATE, 23, 0), 'local'), raw(9002, ms(key, 1, 20), 'github-pages'), raw(9003, ms(key, 2, 0), 'local'),
    raw(9004, ms(key, 7, 0), 'local')].map(r => JSON.stringify(r)).join('\n'));
  seedStore({ config: { ...config, dataDir: data }, file });
  const lines = [];
  const r = await main(['--steps', 'lab,score', '--data', data, '--date', DATE], noMachine(lines));
  assert.equal(r.code, 0, lines.join('\n'));
  const leak = r.summary.leak;
  assert.equal(leak.ok, false);
  assert.deepEqual(leak.leaks.map(x => x.id), [9003]);
  assert.deepEqual(leak.listed.map(x => x.id), [9002]);
  assert.equal(leak.checked, 2, 'from the first lab start (00:20) to 06:00 only');
  assert.equal(leak.firstStart, ms(key, 0, 20));
  assert.match(lines.join('\n'), /lab ok .*leak check: 1 episodes from lab copies reached the collector/);
  assert.deepEqual(JSON.parse(readFileSync(join(data, 'days', DATE, 'leak.json'), 'utf8')).leak, leak, 'kept in the day\'s folder');
  // a score step alone reads it back
  const again = await main(['--steps', 'score', '--data', data, '--date', DATE], noMachine([]));
  assert.deepEqual(again.summary.leak, leak);
  // a night in which no lab copy ran: nothing could leak; no night at all: the check was not made
  const quiet = join(scratch(t), 'data');
  put(join(quiet, 'nights', key, 'night.json'), { key, day: DATE, rounds: [{ at: new Date(ms(key, 1, 15)).toISOString() }], devices: {} });
  assert.equal((await main(['--steps', 'lab,score', '--data', quiet, '--date', DATE], noMachine([]))).summary.leak.ok, null);
  const none = join(scratch(t), 'data');
  assert.equal((await main(['--steps', 'lab,score', '--data', none, '--date', DATE], noMachine([]))).summary.leak, null);
});

test('--mini-lab keeps a night the mini has measured already: its "measured already" answer never replaces the result', async t => {
  const data = join(scratch(t), 'data');
  const dir = join(data, 'nights', '2026-12-10');
  mkdirSync(dir, { recursive: true });
  const had = { target: 'mini', reached: true, ranAt: '2026-12-10T08:30:00.000Z', night: '2026-12-10', build: 'abc1234', scenarios: [] };
  writeFileSync(join(dir, 'lab-mini.json'), `${JSON.stringify(had)}\n`);
  const lines = [];
  const r = await main(['--mini-lab', '--fixtures', FIX, '--data', data, '--date', DATE], { print: l => lines.push(l) });
  assert.equal(r.code, 0, lines.join('\n'));
  assert.match(lines.join('\n'), /lab ok .*mini measured already for the night of 2026-12-10 \(at 00:30\): kept/);
  assert.deepEqual(JSON.parse(readFileSync(join(dir, 'lab-mini.json'), 'utf8')), had, 'the measurement stands');
});

test('the STOP file stops the daily run and the mini lab before anything is written; a dry run still reads', async t => {
  const data = join(scratch(t), 'data');
  nightAfter(data);
  writeFileSync(join(data, 'STOP'), '');
  const lines = [];
  const r = await main(['--steps', 'lab', '--data', data, '--date', DATE], noMachine(lines));
  assert.equal(r.code, 0);
  assert.equal(r.stopped, true);
  assert.match(lines.join('\n'), /stopped by the STOP file \(.*STOP\): nothing runs until it is removed/);
  assert.ok(!existsSync(join(data, 'days')), 'nothing written');
  const m = await main(['--mini-lab', '--data', data, '--date', DATE], noMachine(lines));
  assert.equal(m.stopped, true);
  assert.deepEqual(readdirSync(join(data, 'nights', '2026-12-10')).sort(), ['lab-m5.json', 'lab-mini.json', 'lab-pixel9.json', 'night.json'], 'the night is left as it was');
  const d = await main(['--steps', 'lab', '--dry-run', '--data', data, '--date', DATE], noMachine(lines));
  assert.equal(d.code, 0);
  assert.equal(d.stopped, undefined, 'a dry run is no job');
  assert.equal(d.run.steps.lab.status, 'ok');
  assert.ok(!existsSync(join(data, 'days', DATE, 'lab-m5.json')), 'and a dry run writes no lab file');
});

test('the store step when the read budget is spent: a day that fits is fetched; one that does not says what it took and how far the store reaches', async t => {
  const worker = fixtureFetch(FIX);
  const spent = async (url, init) => (new URL(String(url)).pathname.endsWith('/api/usage')
    ? new Response(JSON.stringify({ today: { rowsRead: 8_680_000 }, limits: { rowsReadDaily: 5_000_000 } }), { status: 200, headers: { 'content-type': 'application/json' } })
    : worker(url, init));
  const run = async (telemetry, fetchImpl = spent) => {
    const dir = scratch(t), data = join(dir, 'data'), lines = [];
    const own = JSON.parse(readFileSync(join(ROOT, 'config.json'), 'utf8'));
    writeFileSync(join(dir, 'config.json'), JSON.stringify({ ...own, telemetry: { ...own.telemetry, ...telemetry } }));
    const r = await main(['--steps', 'store', '--config', join(dir, 'config.json'), '--data', data, '--date', DATE], { ...noMachine(lines), fetchImpl });
    return { r, log: lines.join('\n') };
  };
  const fits = await run({});
  assert.equal(fits.r.run.steps.store.status, 'ok', fits.log);
  const ids = new Set(JSON.parse(readFileSync(join(FIX, 'raw-telemetry.json'), 'utf8')).episodes.map(e => e.id));
  assert.equal(fits.r.run.steps.store.detail, `${ids.size} new rows in 1 page; read budget at 173.6%`);
  const cut = await run({ pageSize: 20, pagesPastShare: 2 });
  assert.equal(cut.r.run.steps.store.status, 'failed', cut.log);
  assert.match(cut.r.run.steps.store.error, /read budget at 173\.6%, over the limit of 90%: stopped after 2 pages \(\d+ new rows\), with more to fetch/);
  const none = await run({ pagesPastShare: 0 });
  assert.match(none.r.run.steps.store.error, /read budget at 173\.6%, over the limit of 90%: nothing fetched/);
  const mixed = await run({ pageSize: 20, pagesPastShare: 2, unknownBudgetDelayMs: 0 }, (url, init) =>
    new URL(String(url)).pathname.endsWith('/api/usage')
      ? Response.json({ plan: 'paid', today: { rowsRead: 123 }, limitsMonthly: { rowsRead: 25_000_000_000 } })
      : worker(url, init));
  assert.match(mixed.r.run.steps.store.error, /read budget unknown.*stopped after 2 pages \([1-9]\d* new rows\), with more to fetch/);
  assert.doesNotMatch(mixed.r.run.steps.store.error, /nothing fetched/);
});

test('a re-run whose data step fails keeps the day\'s earlier summary, fix queue and history entry', t => {
  const tmp = scratch(t);
  const data = join(tmp, 'data');
  const home = join(tmp, 'home');
  mkdirSync(home);
  const good = runCli(['--fixtures', FIX, '--data', data, '--date', DATE], home);
  assert.equal(good.status, 0, good.stdout + good.stderr);
  const day = join(data, 'days', DATE);
  const keep = ['summary.json', 'fix-queue.md'].map(f => readFileSync(join(day, f), 'utf8'));
  const history = readFileSync(join(data, 'history.json'), 'utf8');
  const page = readFileSync(join(data, 'out', 'index.html'), 'utf8');

  const bad = runCli(['--fixtures', fixturesWithout(t, 'raw-notes.json'), '--data', data, '--date', DATE], home);
  assert.equal(bad.status, 1, 'a step failed');
  const log = readFileSync(join(data, 'run.log'), 'utf8');
  assert.match(log, /notes FAILED/);
  assert.match(log, /score skipped: the notes step failed: the day's earlier summary \(made [^)]*\) is kept, with its fix queue and history entry/);
  assert.match(log, /page skipped: the day's earlier page stands/);
  assert.deepEqual(['summary.json', 'fix-queue.md'].map(f => readFileSync(join(day, f), 'utf8')), keep);
  assert.equal(readFileSync(join(data, 'history.json'), 'utf8'), history);
  assert.equal(readFileSync(join(data, 'out', 'index.html'), 'utf8'), page);
});

test('a usage error exits 2 and writes nothing', t => {
  const tmp = scratch(t);
  const r = runCli(['--steps', 'bake', '--data', join(tmp, 'data')], tmp);
  assert.equal(r.status, 2);
  assert.match(r.stderr, /unknown step bake/);
  assert.ok(!existsSync(join(tmp, 'data')));
  const gone = runCli(['--devices-only', '--if-idle', '--data', join(tmp, 'data')], tmp);
  assert.equal(gone.status, 2);
  assert.match(gone.stderr, /--devices-only is gone: the device runs are the night's \(--night, 01:15 to 04:45, from launchd\/run-job\.sh\) and on demand \(--now --device <key>\)/);
  assert.ok(!existsSync(join(tmp, 'data')));
});

test('main reads no private config when its dependencies are injected, unless deps.privatePath names one', () => {
  assert.equal(privatePathFor({}), undefined, 'the command line: the default file');
  assert.equal(privatePathFor({ now: () => 0 }), null, 'a test: none');
  assert.equal(privatePathFor({ now: () => 0, privatePath: '/x/private.json' }), '/x/private.json');
  assert.equal(privatePathFor({ privatePath: null }), null);
  const none = loadConfig(join(ROOT, 'config.json'), null);
  assert.deepEqual(none.private, {}, 'loadConfig with no private file');
});

test('standalone visual alerts survive scoring without notes and distinguish a missing archive', async t => {
  const data = join(scratch(t), 'data'), d = join(data, 'days', DATE);
  mkdirSync(d, { recursive: true });
  const scoreDay = async () => {
    const out = [];
    const result = await main(['--steps', 'score', '--data', data, '--date', DATE], noMachine(out));
    assert.equal(result.code, 0, out.join('\n'));
    return result.summary;
  };
  const before = await scoreDay();
  assert.equal(before.visualAlerts, undefined);
  writeFileSync(join(d, 'telemetry.jsonl'), JSON.stringify({ id: 83, ts: zonedMs(DATE, 12, 0, config.day.tz),
    devKey: 'ipad', app: 'orbiflow', pageKey: 'orbiflow', host: 'github-pages', attended: true, frames: 120,
    skips: 0, pops: 0, anom: ['sampled-scene-pulse'] }) + '\n');
  const after = await scoreDay();
  assert.equal(after.visualAlerts.flagged, 1);
  assert.deepEqual(after.fixQueue, before.fixQueue);
  assert.deepEqual(after.devices, before.devices);
});

// The night (DESIGN-v3 §3; §4 "the first run is attended"; §8 "the approved commit"; §11 launchd): lib/night.mjs's
// rules, run.mjs's night modes, and launchd/run-job.sh, install.sh and uninstall.sh, against temporary repositories, a
// fake node, a fake launchctl and fake device runs. Nothing here reaches a device, a machine, the network, the real data
// root or the real private file, and nothing writes into this checkout (the night's self-test runs this file in the
// jobs' clone, which must stay clean). Every value is synthetic.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import {
  chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync, statSync, writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

import * as N from '../lib/night.mjs';
import { addDays, dayOf, loadConfig, zonedMs } from '../lib/day.mjs';
import { main } from '../run.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');   // tools/jerk-daily
const LAUNCHD = join(ROOT, 'launchd');
const base = loadConfig(join(ROOT, 'config.json'), null);
const TZ = base.day.tz;
const at = (date, h, m = 0, s = 0) => zonedMs(date, h, m, TZ) + s * 1000;
const MIN = 60_000;
const SAT = '2026-12-12';             // a night keyed Sat 12 Dec: his Friday's night
const FRI = '2026-12-11';

// ------------------------------------------------------------------------------------------------ helpers
function scratch(t) {
  const dir = realpathSync(mkdtempSync(join(tmpdir(), 'jerk-daily-night-')));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  return dir;
}

function write(dir, rel, text) {
  mkdirSync(dirname(join(dir, rel)), { recursive: true });
  writeFileSync(join(dir, rel), text);
}

const read = (file) => (existsSync(file) ? readFileSync(file, 'utf8') : '');
const readJ = (file) => JSON.parse(readFileSync(file, 'utf8'));

// git for the repositories the tests make: no global or system config (no signing, no hooks), a fixed author
const GIT_ENV = {
  ...process.env, GIT_CONFIG_GLOBAL: '/dev/null', GIT_CONFIG_NOSYSTEM: '1', GIT_TERMINAL_PROMPT: '0',
  GIT_AUTHOR_NAME: 'Test', GIT_AUTHOR_EMAIL: 'test@example.com', GIT_COMMITTER_NAME: 'Test', GIT_COMMITTER_EMAIL: 'test@example.com',
};
function git(cwd, ...args) {
  const r = spawnSync('git', ['-C', cwd, ...args], { encoding: 'utf8', env: GIT_ENV });
  if (r.status !== 0) throw new Error(`git ${args.join(' ')}: ${r.stderr}`);
  return r.stdout.trim();
}

const shq = (s) => `'${String(s).replace(/'/g, `'\\''`)}'`;

function onPath(name) {
  for (const d of String(process.env.PATH ?? '').split(':')) {
    if (d && existsSync(join(d, name))) return join(d, name);
  }
  return null;
}

// A repository laid out as orbiflow: the dashboard, its tests, fixtures and README, the suite run on the phones and
// the file it imports, and the page.
function makeRepo(t) {
  const dir = join(scratch(t), 'repo');
  mkdirSync(dir);
  git(dir, 'init', '-q', '-b', 'main');
  write(dir, 'tools/jerk-daily/run.mjs', '// the dashboard\n');
  write(dir, 'tools/jerk-daily/lib/lab/x.mjs', 'export const x = 1;\n');
  write(dir, 'tools/jerk-daily/test/y.test.mjs', '// a test\n');
  write(dir, 'tools/jerk-daily/README.md', '# readme\n');
  write(dir, 'tools/jerk-daily/fixtures/f.json', '{}\n');
  write(dir, 'tools/sync-android.mjs', "import { h } from './lib/helper.mjs';\nexport const s = h;\n");
  write(dir, 'tools/lib/helper.mjs', 'export const h = 1;\n');
  write(dir, 'docs/index.html', '<!DOCTYPE html>\n');
  const commit = (msg) => {
    git(dir, 'add', '-A');
    git(dir, 'commit', '-q', '-m', msg);
    return git(dir, 'rev-parse', 'HEAD');
  };
  const head = commit('A');
  return { dir, commit, head, write: (rel, text) => write(dir, rel, text) };
}

// A night: a repository at the approved commit, attended first runs, a store synced a minute ago, fake device runs that
// take `minutes` each, and a clock they move.
function setup(t, { priv = {}, lab = {}, attended = ['m5', 'pixel9'], start = at(SAT, 1, 15), plan = {} } = {}) {
  const repo = makeRepo(t);
  const data = join(scratch(t), 'data');
  const config = { ...base, dataDir: data, private: { labApproved: repo.head, ...priv }, lab: { ...base.lab, ...lab } };
  for (const k of attended) N.writeAttended(data, k, { device: k, passed: true, at: '2026-12-10T20:00:00.000Z', context: k === 'm5' ? 'temporary profile' : 'context' });
  const h = { repo, data, config, t: start, episodes: [], syncDue: false, selfTests: 0, syncs: 0, calls: [], plan };
  h.now = () => h.t;
  h.reach = () => h.t - MIN;
  h.selfTestResult = { ok: true, pass: 12, fail: 0 };
  h.runLab = async (p) => {
    h.calls.push(p);
    const step = h.plan[p.target] ?? {};
    const startedAt = h.t;
    h.t += (step.minutes ?? 10) * MIN;
    const ranAt = new Date(startedAt).toISOString();
    if (step.result) return { target: p.target, ranAt, ...step.result };
    return { target: p.target, machine: 'a test', ranAt, build: 'abc1234', reached: true, why: null, started: true, scenarios: [{ id: 'c1', frames: 600, skips: 0 }] };
  };
  h.round = async (extra = {}) => {
    const lines = [];
    const res = await N.nightRound({
      config: h.config, dataRoot: data, now: h.now, say: (l) => lines.push(l), codeRoot: repo.dir, runLab: h.runLab,
      selfTest: async () => { h.selfTests++; return { ...h.selfTestResult, head: git(repo.dir, 'rev-parse', 'HEAD') }; },
      syncDue: () => h.syncDue, syncStore: async () => { h.syncs++; return { status: 'ok', detail: 'synced' }; },
      storeReach: () => h.reach(), readEpisodes: async (a, b) => h.episodes.filter((e) => e.ts >= a && e.ts < b), ...extra,
    });
    return { res, lines, text: lines.join('\n') };
  };
  h.key = () => N.nightKey(h.t, h.config);
  h.night = () => N.readNight(data, SAT);
  h.lab = (k) => N.readNightLab(data, SAT, k);
  h.ran = () => h.calls.map((c) => c.target);
  return h;
}

const hand = (devKey, ts, act = 'drag', id = 1) => ({ id, ts, devKey, act, acts: [act] });
const handFree = (devKey, ts, id = 2) => ({ id, ts, devKey, act: 'play', acts: ['play'] });

// ------------------------------------------------------------------------------------------------ time
test('the window: 01:00 runs, 00:59 and 05:30 refuse; the night key is the morning after, one key from 00:20 to 04:45', () => {
  assert.equal(N.inWindow(at(SAT, 1, 0), base), true);
  assert.equal(N.inWindow(at(SAT, 0, 59), base), false);
  assert.equal(N.inWindow(at(SAT, 5, 30), base), false);
  assert.equal(N.inWindow(at(SAT, 5, 29), base), true);
  for (const [h, m] of [[0, 20], [1, 15], [3, 15], [4, 45], [6, 5]]) assert.equal(N.nightKey(at(SAT, h, m), base), SAT, `${h}:${m}`);
  assert.equal(N.nightKey(at(FRI, 23, 0), base), SAT, 'the evening before is that night too');
  assert.equal(N.nightKey(at(SAT, 12, 0), base), '2026-12-13', 'the key turns at noon');
  assert.equal(N.nightDay(SAT), FRI);
  assert.equal(dayOf(at(SAT, 1, 15), base), FRI, 'his day (03:00) would cut the night in two: the key does not');
  // summer time
  assert.equal(N.nightKey(zonedMs('2026-07-04', 1, 15, TZ), base), '2026-07-04');
});

test('a device starts only if its 25-minute limit ends by 05:30: 05:04 and 05:05 start, 05:06 does not', () => {
  assert.equal(N.deviceLimitMs(), 25 * MIN);
  assert.deepEqual(N.deviceFits(at(SAT, 5, 4), base), { ok: true, until: '05:29' });
  assert.deepEqual(N.deviceFits(at(SAT, 5, 5), base), { ok: true, until: '05:30' });
  assert.deepEqual(N.deviceFits(at(SAT, 5, 6), base), { ok: false, until: '05:31' });
  assert.equal(N.deviceFits(at(SAT, 0, 59), base).ok, false, 'not before the window either');
  // each device counts its cap plus 2 minutes: 14 + 8 + 8 = 30, the night's 30
  assert.deepEqual(['m5', 'pixel9', 'pixel10'].map((k) => N.countedMinOf(base, k)), [14, 8, 8]);
});

test('the store sync of a round: due when the last attempt is 25 minutes old (00:20, then each round that can start a device)', () => {
  const t = at(SAT, 1, 15);
  assert.equal(N.nightSyncDue(null, t, base), true, 'never synced');
  assert.equal(N.nightSyncDue(t - 55 * MIN, t, base), true, 'the 00:20 sync, at 01:15');
  assert.equal(N.nightSyncDue(t - 30 * MIN, t, base), true, 'the 01:15 sync, at 01:45: every round may sync once');
  assert.equal(N.nightSyncDue(t - 25 * MIN, t, base), true);
  assert.equal(N.nightSyncDue(t - 10 * MIN, t, base), false, 'a sync 10 minutes old (a run by hand) is not repeated');
  assert.equal(N.nightSyncDue(t + 5 * MIN, t, base), true, 'an attempt stamped in the future counts as long ago');
});

// ------------------------------------------------------------------------------------------------ which devices
test('the labs switches: night for the M5 and the Pixel 9, on demand for the Pixel 10, off for the iPad (night refused)', () => {
  const c = (labs) => ({ ...base, private: { labs } });
  assert.deepEqual(N.nightTargets(c(undefined)), ['m5', 'pixel9']);
  assert.equal(N.labSwitchOf(c(undefined), 'pixel10').why, 'on demand only; nights if you set labs.pixel10');
  assert.deepEqual(N.nightTargets(c({ pixel10: 'night' })), ['m5', 'pixel10', 'pixel9']);
  const ipad = N.labSwitchOf(c({ ipad: 'night' }), 'ipad');
  assert.equal(ipad.mode, 'off');
  assert.match(ipad.why, /^not run at night: no lock check that fails closed exists yet, and a run would have to open a browser on it \(labs\.ipad "night" is refused\)/);
  assert.equal(N.labSwitchOf(c({ m5: 'off' }), 'm5').mode, 'off');
  assert.deepEqual(N.labSwitchOf(c({ pixel9: 'sometimes' }), 'pixel9').mode, 'off', 'a word that is not one of the three is off');
  assert.deepEqual(N.nightTargets(c({ m5: 'on-demand', pixel9: 'off' })), []);
});

test('who stopped a run, and what counts as a run: a refused gate is not one', () => {
  assert.equal(N.stopKind({ stoppedBy: 'another-tool', stopped: 'stopped: you came back' }), 'another-tool', 'the runner says');
  assert.equal(N.stopKind({ stopped: 'stopped: you came back' }), 'you');
  assert.equal(N.stopKind({ stopped: 'stopped: AC power lost' }), 'you', 'a stop it did not attribute is his');
  assert.equal(N.stopKind({ stopped: 'stopped: busy: adb install -r' }), 'another-tool');
  assert.equal(N.stopKind({ stopped: 'stopped: the 12-minute cap' }), null);
  assert.equal(N.stopKind({}), null);
  assert.equal(N.isRun({ reached: false, why: 'refused: the screen is locked' }), false);
  assert.equal(N.isRun({ reached: false, why: 'not configured: no host' }), false);
  assert.equal(N.isRun({ reached: false, started: true, why: 'the run gave no result' }), true);
  assert.equal(N.isRun({ reached: true, scenarios: [] }), true);
  assert.equal(N.isRun({ reached: false, stopped: 'stopped: you came back' }), true);
  assert.equal(N.isRun({ reached: false, scenarios: [{ frames: 120 }] }), true);
  assert.equal(N.isRun(null), false);
});

// ------------------------------------------------------------------------------------------------ signs of him
test('the episodes: a hand action after the first start ends the night; a hand-free page refuses its own device; the echo is ignored', () => {
  const t = at(SAT, 1, 30);
  const runs = [{ devKey: 'm5', fromMs: at(SAT, 1, 15), toMs: at(SAT, 1, 25) }];
  const j = (episodes, o = {}) => N.judgeEpisodes({ episodes, config: base, nowMs: t, firstStartAt: at(SAT, 1, 15), runs, ...o });
  // a hand action from any of his devices
  const e1 = j([hand('ipad', at(SAT, 1, 20), 'drag', 9)]);
  assert.equal(e1.end.devKey, 'ipad');
  assert.equal(e1.end.id, 9);
  assert.match(e1.end.why, /^a sign of you: M4 iPad Pro sent an episode with drag at 01:20$/);
  // a page left playing: its own device only
  const e2 = j([handFree('pixel9', at(SAT, 1, 22))]);
  assert.equal(e2.end, null);
  assert.deepEqual(Object.keys(e2.refuse), ['pixel9']);
  assert.match(e2.refuse.pixel9, /^an Orbiflow page is open and sending on Pixel 9 Pro XL \(an episode with no hand action at 01:22\): leave a tab other than Orbiflow in front$/);
  // the lab's echo: hand-free, the device it ran on, inside its run plus 1 min
  const echo = j([handFree('m5', at(SAT, 1, 25, 50))]);
  assert.equal(echo.end, null);
  assert.deepEqual(echo.refuse, {});
  const late = j([handFree('m5', at(SAT, 1, 26, 30))]);
  assert.ok(late.refuse.m5, 'past the run plus 1 min it counts');
  // the same episode with a hand action still ends the night
  assert.equal(j([hand('m5', at(SAT, 1, 25, 50))]).end.devKey, 'm5');
  // the stricter rule, if he wants it: a hand-free episode ends the night too, the echo still does not
  assert.equal(j([handFree('m5', at(SAT, 1, 25, 50))], { handFreeEndsNight: true }).end, null);
  assert.equal(j([handFree('pixel9', at(SAT, 1, 22))], { handFreeEndsNight: true }).end.devKey, 'pixel9');
  // other people's devices are no sign of him
  assert.deepEqual(j([hand('other', at(SAT, 1, 28))]), { end: null, refuse: {}, refuseAll: null });
  // before any device started there is nothing to end: a hand action in the last 15 minutes refuses the round
  const before = N.judgeEpisodes({ episodes: [hand('ipad', at(SAT, 1, 20))], config: base, nowMs: t, firstStartAt: null });
  assert.equal(before.end, null);
  assert.match(before.refuseAll, /^a sign of you: M4 iPad Pro sent an episode with drag at 01:20, in the last 15 minutes$/);
  assert.match(before.refuse.ipad, /^used in the last 15 minutes \(drag at 01:20\)$/);
  const old = N.judgeEpisodes({ episodes: [hand('ipad', at(SAT, 1, 10))], config: base, nowMs: t, firstStartAt: null });
  assert.deepEqual(old, { end: null, refuse: {}, refuseAll: null }, '20 minutes ago is not a sign now');
});

// ------------------------------------------------------------------------------------------------ one round
test('a round runs each device once, one after another; a second round skips a device already run', async (t) => {
  const h = setup(t);
  const r1 = await h.round();
  assert.equal(r1.res.code, 0);
  assert.equal(r1.res.key, SAT);
  assert.deepEqual(h.ran(), ['m5', 'pixel9']);
  assert.deepEqual(r1.res.ran, ['m5', 'pixel9']);
  const p = h.calls[0];
  assert.equal(p.force, true);
  assert.equal(p.mode, 'night');
  assert.equal(p.night, SAT);
  assert.equal(p.date, FRI, 'the cells of his day');
  assert.deepEqual(p.runs, [], 'no run yet tonight');
  assert.deepEqual(h.calls[1].runs, [{ devKey: 'm5', fromMs: at(SAT, 1, 15), toMs: at(SAT, 1, 25) }], 'the device gate gets tonight\'s run windows (its echo rule)');
  const night = h.night();
  assert.equal(night.usedMin, 22);
  assert.deepEqual(Object.keys(night.devices).sort(), ['ipad', 'm5', 'pixel10', 'pixel9']);
  assert.equal(night.devices.m5.status, 'ran');
  assert.equal(night.devices.m5.countedMin, 14);
  assert.deepEqual(night.devices.m5.window, { from: at(SAT, 1, 15), to: at(SAT, 1, 25) });
  assert.equal(night.devices.pixel10.status, 'not-a-night-target');
  assert.equal(night.firstDeviceStartAt, at(SAT, 1, 15));
  assert.equal(night.selftest.ok, true);
  assert.equal(h.lab('m5').reached, true);
  assert.equal(h.lab('m5').round, 1);
  assert.match(r1.text, /round 1: to try: m5, pixel9/);
  assert.match(r1.text, /round 1 done: ran m5, pixel9; 22 of 30 min of device time used/);

  h.t = at(SAT, 1, 45);
  const r2 = await h.round();
  assert.deepEqual(h.ran(), ['m5', 'pixel9'], 'nothing more ran');
  assert.match(r2.text, /round 2: every device has had its run tonight/);
  assert.equal(h.night().rounds.length, 2);
  const files = readdirSync(N.nightDir(h.data, SAT)).filter((f) => f.startsWith('lab-'));
  assert.deepEqual(files.sort(), ['lab-m5.json', 'lab-pixel9.json'], 'at most one lab file per device');
  assert.equal(h.selfTests, 1, 'the self-test ran once for the night');
});

test('the laptop asleep or not answering is not asked again that night (safety review, nit 7)', async (t) => {
  // the display asleep: the laptop's own run rests for the night; the Pixel 9 (through the laptop's adb) goes on
  const h = setup(t, { plan: { m5: { minutes: 0, result: { reached: false, started: false, why: 'the display is asleep (never woken); the lid is shut' } } } });
  const r1 = await h.round();
  assert.deepEqual(h.ran(), ['m5', 'pixel9']);
  assert.deepEqual(r1.res.ran, ['pixel9']);
  assert.equal(h.night().laptopRest.devices[0], 'm5');
  h.t = at(SAT, 1, 45);
  const r2 = await h.round();
  assert.deepEqual(h.ran(), ['m5', 'pixel9'], 'the laptop was not asked again');
  assert.equal(r2.res.refused.m5, 'the laptop was asleep at 01:15: it is not asked again tonight (each connection could wake it)');
  // no answer at all: every device goes through the laptop, so none is tried again that night
  const g = setup(t, { plan: { m5: { minutes: 1, result: { reached: false, started: false, why: 'the laptop did not answer (lid shut?): ssh timed out' } } } });
  const g1 = await g.round();
  assert.deepEqual(g.ran(), ['m5'], 'the Pixel 9 was not tried after it');
  assert.match(g1.res.refused.pixel9, /^the laptop did not answer at 01:16: it is not asked again tonight/);
  g.t = at(SAT, 2, 15);
  await g.round();
  assert.deepEqual(g.ran(), ['m5']);
  // another refusal (in use) is tried again next round
  const u = setup(t, { plan: { m5: { minutes: 0, result: { reached: false, started: false, why: 'in use: the keyboard or mouse was touched 3 min ago (needs 15 min idle)' } } } });
  await u.round();
  u.t = at(SAT, 1, 45);
  await u.round();
  assert.deepEqual(u.ran().filter((k) => k === 'm5').length, 2);
  assert.equal(u.night().laptopRest ?? null, null);
});

test('outside the window, or with the STOP file, a round does nothing and writes nothing', async (t) => {
  const h = setup(t, { start: at(SAT, 0, 59) });
  const r = await h.round();
  assert.equal(r.res.skipped, 'window');
  assert.match(r.text, /outside the night's window \(01:00 to 05:30\): no device round/);
  h.t = at(SAT, 5, 30);
  assert.equal((await h.round()).res.skipped, 'window');
  h.t = at(SAT, 1, 0);
  writeFileSync(N.stopFile(h.data), '');
  const s = await h.round();
  assert.equal(s.res.skipped, 'stop');
  assert.match(s.text, /stopped by the STOP file .*: nothing runs until it is removed/);
  assert.deepEqual(h.ran(), []);
  assert.ok(!existsSync(join(h.data, 'nights')), 'nothing written');
});

test('the night cap: each device counts at its cap + 2 min; one that would pass the night\'s minutes does not start', async (t) => {
  const h = setup(t, { priv: { labs: { pixel10: 'night' } }, attended: ['m5', 'pixel9', 'pixel10'], lab: { night: { ...base.lab.night, budgetMin: 29 } } });
  const r = await h.round();
  assert.deepEqual(h.ran(), ['m5', 'pixel10']);
  assert.equal(r.res.refused.pixel9, "the night's device time would be passed: Pixel 9 Pro XL counts 8 min (its cap and 2), and 7 of 29 min are left");
  assert.equal(h.lab('pixel9').reached, false);
  assert.equal(h.night().usedMin, 22);
  // the brief's 30 minutes hold all three
  const all = setup(t, { priv: { labs: { pixel10: 'night' } }, attended: ['m5', 'pixel9', 'pixel10'] });
  await all.round();
  assert.deepEqual(all.ran(), ['m5', 'pixel10', 'pixel9']);
  assert.equal(all.night().usedMin, 30);
});

test('each device is checked at its own start: after a 16-minute first run, 05:06 is too late for the second', async (t) => {
  const h = setup(t, { start: at(SAT, 4, 50), plan: { m5: { minutes: 16 } } });
  const r = await h.round();
  assert.deepEqual(h.ran(), ['m5']);
  assert.equal(r.res.refused.pixel9, 'too late tonight: a run started now could last to 05:31, past 05:30');
  const ok = setup(t, { start: at(SAT, 4, 50), plan: { m5: { minutes: 14 } } });
  await ok.round();
  assert.deepEqual(ok.ran(), ['m5', 'pixel9'], 'at 05:04 the second still fits');
  const late = setup(t, { start: at(SAT, 5, 6) });
  assert.equal((await late.round()).res.refused.m5, 'too late tonight: a run started now could last to 05:31, past 05:30');
  const edge = setup(t, { start: at(SAT, 5, 4) });
  await edge.round();
  assert.deepEqual(edge.ran().slice(0, 1), ['m5'], '05:04 starts');
});

test('a stop by him ends the night for every device; a stop by another tool ends only that device\'s night', async (t) => {
  const h = setup(t, { plan: { m5: { result: { reached: false, started: true, why: 'stopped', stopped: 'stopped: you came back', stoppedBy: 'you' } } } });
  const r = await h.round();
  assert.deepEqual(h.ran(), ['m5']);
  assert.match(r.res.refused.pixel9, /^the night ended at 01:25 \(the run on M5 Max laptop was stopped by you \(stopped: you came back\)\): no device until tomorrow night$/);
  assert.equal(h.night().ended.by, 'you');
  h.t = at(SAT, 2, 15);
  const r2 = await h.round();
  assert.deepEqual(h.ran(), ['m5'], 'no later round starts a device');
  assert.match(r2.res.refused.pixel9, /^the night ended at 01:25/);

  const o = setup(t, { plan: { m5: { result: { reached: false, started: true, why: 'stopped', stopped: 'stopped: busy: adb install', stoppedBy: 'another-tool' } } } });
  await o.round();
  assert.deepEqual(o.ran(), ['m5', 'pixel9'], 'the other devices go on');
  assert.equal(o.night().devices.m5.status, 'another-tool');
  assert.equal(o.night().ended, null);
  o.t = at(SAT, 2, 15);
  const o2 = await o.round();
  assert.deepEqual(o.ran(), ['m5', 'pixel9'], 'the M5 is not tried again tonight');
  assert.match(o2.text, /every device has had its run tonight/);
});

test('from the store: a hand action ends the night, a page left open refuses its own device, the echo is ignored', async (t) => {
  // the M5 ran at 01:15; the Pixel 9's gate refused (not a run); a hand action on the iPad at 01:30 ends the night
  const h = setup(t, { plan: { pixel9: { minutes: 0, result: { reached: false, why: 'refused: the screen is off' } } } });
  await h.round();
  assert.deepEqual(h.ran(), ['m5', 'pixel9']);
  assert.equal(h.night().devices.pixel9.status, 'refused', 'a refused gate is not a run');
  h.t = at(SAT, 1, 45);
  h.episodes = [hand('ipad', at(SAT, 1, 30), 'pinch', 41)];
  const r = await h.round();
  assert.equal(h.ran().length, 2, 'nothing more ran');
  assert.match(r.res.refused.pixel9, /^the night ended at 01:45 \(a sign of you: M4 iPad Pro sent an episode with pinch at 01:30\)/);
  assert.equal(h.night().ended.device, 'ipad');
  assert.equal(h.night().ended.episode, 41);

  // a hand-free page on the Pixel 9: the Pixel 9 alone is refused
  const p = setup(t);
  p.episodes = [handFree('pixel9', at(SAT, 1, 20))];
  const rp = await p.round();
  assert.deepEqual(p.ran(), ['m5']);
  assert.match(rp.res.refused.pixel9, /^an Orbiflow page is open and sending on Pixel 9 Pro XL/);
  assert.equal(p.night().ended, null);

  // the M5's echo (hand-free, inside its run plus 1 min) is ignored when the Pixel 9 starts at 01:25
  const e = setup(t);
  e.episodes = [handFree('m5', at(SAT, 1, 24, 50))];
  await e.round();
  assert.deepEqual(e.ran(), ['m5', 'pixel9']);
  // the same episode with a hand action ends the night
  const eh = setup(t);
  eh.episodes = [hand('m5', at(SAT, 1, 24, 50))];
  const reh = await eh.round();
  assert.deepEqual(eh.ran(), ['m5']);
  assert.match(reh.res.refused.pixel9, /^the night ended at 01:25 \(a sign of you: M5 Max laptop sent an episode with drag at 01:24\)/);

  // before any device starts, a hand action in the last 15 minutes refuses the round; a later round may run
  const b = setup(t);
  b.episodes = [hand('ipad', at(SAT, 1, 10))];
  const rb = await b.round();
  assert.deepEqual(b.ran(), []);
  assert.match(rb.res.refused.m5, /^a sign of you: M4 iPad Pro sent an episode with drag at 01:10, in the last 15 minutes$/);
  assert.equal(b.night().ended, null);
  b.t = at(SAT, 1, 45);
  await b.round();
  assert.deepEqual(b.ran(), ['m5', 'pixel9']);

  // other people's devices are no sign of him
  const x = setup(t);
  x.episodes = [hand('other', at(SAT, 1, 14))];
  await x.round();
  assert.deepEqual(x.ran(), ['m5', 'pixel9']);
});

test('the store must reach the last 15 minutes; a round syncs it when due, once, and only when a device could start', async (t) => {
  const h = setup(t);
  h.reach = () => at(SAT, 0, 55);
  const r = await h.round();
  assert.deepEqual(h.ran(), []);
  assert.equal(r.res.refused.m5, 'the store does not reach 15 minutes back (its last good sync at 00:55)');
  h.reach = () => null;
  assert.equal((await h.round()).res.refused.pixel9, 'the store does not reach 15 minutes back (it was never synced)');
  const s = setup(t);
  s.syncDue = true;
  await s.round();
  assert.equal(s.syncs, 1);
  assert.match(s.night().rounds[0].sync, /^ok: synced/);
  const none = setup(t, { attended: [] });
  none.syncDue = true;
  await none.round();
  assert.equal(none.syncs, 0, 'no device could start: no sync');
  const quiet = setup(t);
  quiet.syncDue = false;
  await quiet.round();
  assert.equal(quiet.syncs, 0);
});

test('a hold written for his day keeps a device off until 03:00', async (t) => {
  const h = setup(t);
  write(h.data, `days/${FRI}/lab-m5.json`, JSON.stringify({ target: 'm5', reached: false, why: 'held: another session tests it', held: { by: 'a session' } }));
  const r = await h.round();
  assert.deepEqual(h.ran(), ['pixel9']);
  assert.equal(r.res.refused.m5, 'held for the day (held: another session tests it)');
  h.t = at(SAT, 3, 15);
  await h.round();
  assert.deepEqual(h.ran(), ['pixel9', 'm5'], 'his new day has no hold');
});

test('the attended rule: no attended run refuses a device at night; a refused browser context points to decision 10', async (t) => {
  const h = setup(t, { attended: ['m5'] });
  const r = await h.round();
  assert.deepEqual(h.ran(), ['m5']);
  assert.match(r.res.refused.pixel9, /^not yet tried with you there: its first run is on demand, with you there \(run\.mjs --now --device pixel9 --attended\)$/);
  N.writeAttended(h.data, 'pixel9', { device: 'pixel9', passed: false, context: 'refused', why: 'no context' });
  h.t = at(SAT, 1, 45);
  const r2 = await h.round();
  assert.match(r2.res.refused.pixel9, /made no browser context of the run's own at its attended run: your decision 10 \(approvals\.pixel9OwnProfile/);
});

test('the approved commit: none, or device code that differs, refuses every device; the tests and the README do not', async (t) => {
  const none = setup(t, { priv: { labApproved: undefined } });
  const r = await none.round();
  assert.deepEqual(none.ran(), []);
  assert.equal(r.res.refused.m5, N.NO_APPROVAL_WHY);
  assert.equal(r.res.refused.pixel9, N.NO_APPROVAL_WHY);
  assert.equal(none.selfTests, 0, 'no self-test without an approved commit');

  const h = setup(t);
  const approved = h.repo.head;
  h.repo.write('tools/jerk-daily/test/y.test.mjs', '// a test, changed\n');
  h.repo.write('tools/jerk-daily/README.md', '# readme, changed\n');
  h.repo.write('tools/jerk-daily/fixtures/f.json', '{"x":1}\n');
  h.repo.write('docs/index.html', '<!DOCTYPE html><p>the page moved on</p>\n');
  h.repo.commit('tests, README, fixtures and the page');
  assert.equal(N.approvalCheck({ repo: h.repo.dir, sha: approved }).ok, true, 'only tests, the README, fixtures and the page changed');
  await h.round();
  assert.deepEqual(h.ran(), ['m5', 'pixel9']);

  const c = setup(t);
  c.repo.write('tools/jerk-daily/lib/lab/x.mjs', 'export const x = 2;\n');
  c.repo.commit('the lab changed');
  const rc = await c.round();
  assert.deepEqual(c.ran(), []);
  assert.match(rc.res.refused.m5, new RegExp(`^the device code differs from the approved commit ${c.repo.head.slice(0, 7)}: not run until you approve it \\(1 file differs from it: tools/jerk-daily/lib/lab/x\\.mjs\\)$`));
  assert.equal(c.night().approval.ok, false);
});

test('the device paths: the suite and what it imports count; a change not committed counts; a commit the checkout lacks refuses', (t) => {
  const r = makeRepo(t);
  const a = r.head;
  assert.deepEqual(N.devicePaths({ repo: r.dir, revs: ['HEAD'] }), [...N.DEVICE_PATHSPEC, 'tools/lib/helper.mjs']);
  r.write('tools/lib/helper.mjs', 'export const h = 2;\n');
  const b = r.commit('the suite\'s helper changed');
  const cb = N.approvalCheck({ repo: r.dir, sha: a });
  assert.equal(cb.ok, false);
  assert.deepEqual(cb.files, ['tools/lib/helper.mjs']);
  assert.match(cb.fix, new RegExp(`git worktree add --detach <folder> ${a.slice(0, 7)}`));
  r.write('tools/sync-android.mjs', "import { h } from './lib/helper.mjs';\nexport const s = h + 1;\n");
  r.commit('the suite changed');
  assert.deepEqual(N.approvalCheck({ repo: r.dir, sha: b }).files, ['tools/sync-android.mjs']);
  const c = git(r.dir, 'rev-parse', 'HEAD');
  assert.equal(N.approvalCheck({ repo: r.dir, sha: c }).ok, true);
  // not committed: a change, then a new file
  r.write('tools/jerk-daily/lib/lab/x.mjs', 'export const x = 3;\n');
  const dirty = N.approvalCheck({ repo: r.dir, sha: c });
  assert.equal(dirty.ok, false);
  assert.match(dirty.why, /\(1 not committed: tools\/jerk-daily\/lib\/lab\/x\.mjs\)$/);
  git(r.dir, 'checkout', '-q', '--', 'tools/jerk-daily/lib/lab/x.mjs');
  r.write('tools/jerk-daily/lib/new.mjs', '// new\n');
  assert.match(N.approvalCheck({ repo: r.dir, sha: c }).why, /1 not committed: tools\/jerk-daily\/lib\/new\.mjs/);
  r.write('tools/jerk-daily/test/z.test.mjs', '// new test\n');
  rmSync(join(r.dir, 'tools/jerk-daily/lib/new.mjs'));
  assert.equal(N.approvalCheck({ repo: r.dir, sha: c }).ok, true, 'a new test file is not device code');
  assert.match(N.approvalCheck({ repo: r.dir, sha: 'ab'.repeat(20) }).why, /^the approved commit abababa is not in this checkout/);
  assert.match(N.approvalCheck({ repo: r.dir, sha: 'not a sha' }).why, /^labApproved is not a commit id/);
  assert.equal(N.approvalCheck({ repo: r.dir, sha: null }).why, N.NO_APPROVAL_WHY);
});

test('the device paths: the page files a device run loads into its own process count, and nothing else of the page (safety review, finding 5)', (t) => {
  const r = makeRepo(t);
  r.write('tools/lib/devices.mjs', 'export const DEVICES = [];\n');
  r.write('src/signature.js', 'export const s = 1;\n');
  r.write('src/kinds.js', "import './signature.js';\nexport const k = 1;\n");
  r.write('src/view.js', '// the page: no device module loads it\n');
  const a = r.commit('his screens, the signatures, the kinds');
  for (const [rel, text] of [['tools/lib/devices.mjs', 'export const DEVICES = [{ key: "laptop" }];\n'], ['src/kinds.js', "import './signature.js';\nexport const k = 2;\n"], ['src/signature.js', 'export const s = 2;\n']]) {
    git(r.dir, 'checkout', '-q', '--detach', a);
    r.write(rel, text);
    r.commit(`${rel} changed`);
    const c = N.approvalCheck({ repo: r.dir, sha: a });
    assert.equal(c.ok, false, rel);
    assert.deepEqual(c.files, [rel]);
  }
  git(r.dir, 'checkout', '-q', '--detach', a);
  r.write('src/view.js', '// the page moved on\n');
  r.commit('the page changed');
  assert.equal(N.approvalCheck({ repo: r.dir, sha: a }).ok, true, 'the rest of the page is what the lab measures, not device code');
  for (const rel of ['tools/lib/devices.mjs', 'src/signature.js', 'src/kinds.js', 'tools/jerk-daily/lib/lab/devices.mjs', 'tools/jerk-daily/lab/parse.mjs', 'tools/sync-android.mjs']) assert.equal(N.inDevicePathspec(rel), true, rel);
  for (const rel of ['src/view.js', 'tools/jerk-daily/test/lab.test.mjs', 'tools/jerk-daily/README.md', 'tools/jerk-daily/lab/play4x.mjs', 'tools/jerk-dailyx/a.mjs', 'docs/index.html']) assert.equal(N.inDevicePathspec(rel), false, rel);
});

// Every file a device run loads into its own process: run.mjs and the modules lib/night.mjs and the lab load for a
// round or an on-demand run, recorded by a resolve hook in a child node (no device, no network: it only imports them).
const HOOKS = typeof (await import('node:module')).registerHooks === 'function';
test('the device paths: every file a device run loads, in this checkout, is device code (safety review, finding 5)', { skip: HOOKS ? false : 'this node has no module.registerHooks' }, (t) => {
  const dir = scratch(t);
  const probe = join(dir, 'probe.mjs');
  writeFileSync(probe, [
    "import { registerHooks } from 'node:module';",
    'const seen = new Set();',
    "registerHooks({ resolve(specifier, context, nextResolve) { const r = nextResolve(specifier, context); if (r.url.startsWith('file:')) seen.add(r.url); return r; } });",
    'const root = new URL(process.argv[2]);',
    "for (const rel of ['run.mjs', 'lib/night.mjs', 'lib/lab/index.mjs', 'lib/lab/devices.mjs', 'lib/lab/cells.mjs', 'lib/lab/approval.mjs', 'lib/store.mjs', 'lib/telemetry.mjs', 'lab/parse.mjs']) await import(new URL(rel, root).href);",
    'process.stdout.write(JSON.stringify([...seen]));',
  ].join('\n'));
  const r = spawnSync(process.execPath, [probe, `${pathToFileURL(ROOT).href}/`], { encoding: 'utf8', timeout: 60_000, env: { ...process.env, NODE_OPTIONS: '' } });
  assert.equal(r.status, 0, r.stderr);
  const repoRoot = join(ROOT, '..', '..');
  const files = JSON.parse(r.stdout).map((u) => fileURLToPath(u));
  const outside = files.filter((f) => !f.startsWith(`${repoRoot}/`));
  assert.deepEqual(outside, [], 'a device run loads nothing from outside the repository');
  const rels = files.map((f) => f.slice(repoRoot.length + 1));
  assert.ok(rels.includes('tools/jerk-daily/lib/lab/devices.mjs') && rels.includes('tools/jerk-daily/lab/parse.mjs'), 'the probe loaded the device modules');
  if (existsSync(join(repoRoot, 'src', 'signature.js'))) assert.ok(rels.includes('src/signature.js') && rels.includes('tools/lib/devices.mjs'), "in orbiflow's layout the page's files load too");
  assert.deepEqual(rels.filter((rel) => !N.inDevicePathspec(rel)), [], 'every file a device run loads is in DEVICE_PATHSPEC');
});

test('main has moved on: the page says so, and it refuses nothing; --approve-lab prints the diff from the approved commit', (t) => {
  const r = makeRepo(t);
  const a = r.head;
  r.write('tools/jerk-daily/lib/lab/x.mjs', 'export const x = 5;\n');
  r.write('tools/jerk-daily/README.md', '# moved\n');
  const b = r.commit('main moved on');
  git(r.dir, 'update-ref', 'refs/remotes/origin/main', b);
  git(r.dir, 'checkout', '-q', '--detach', a);
  const m = N.mainDiffers({ repo: r.dir, sha: a });
  assert.equal(m.mainSha, b);
  assert.equal(m.mainFiles, 1);
  assert.equal(m.words, `main's device code has changed since the approved ${a.slice(0, 7)}: the night ran ${a.slice(0, 7)} (1 file)`);
  assert.equal(N.approvalCheck({ repo: r.dir, sha: a }).ok, true, 'the night runs the approved commit');
  const d = N.approvalDiff({ repo: r.dir, from: a });
  assert.equal(d.from, a);
  assert.equal(d.to, b);
  assert.match(d.stat, /tools\/jerk-daily\/lib\/lab\/x\.mjs/);
  assert.ok(!/README/.test(d.stat), 'the README is not device code');
  const all = N.approvalDiff({ repo: r.dir, from: null });
  assert.equal(all.from, N.EMPTY_TREE);
  for (const p of ['tools/jerk-daily/run.mjs', 'tools/sync-android.mjs', 'tools/lib/helper.mjs']) assert.match(all.stat, new RegExp(p.replace(/[./]/g, '\\$&')), p);
  for (const p of ['README', 'test/y.test', 'fixtures', 'docs/index']) assert.ok(!all.stat.includes(p), p);
  const lost = N.approvalDiff({ repo: r.dir, from: 'cd'.repeat(20) });
  assert.equal(lost.fromMissing, true);
  assert.equal(lost.from, N.EMPTY_TREE);
});

test('writeApproval keeps every other key of the private file, its mode, and the commit it replaced', (t) => {
  const dir = scratch(t);
  const file = join(dir, 'private.json');
  writeFileSync(file, `${JSON.stringify({ hosts: { m5: 'example-host' }, labApproved: 'a'.repeat(40) })}\n`, { mode: 0o600 });
  const res = N.writeApproval(file, 'b'.repeat(40), Date.UTC(2026, 11, 12, 9));
  assert.equal(res.before, 'a'.repeat(40));
  const j = readJ(file);
  assert.deepEqual(j.hosts, { m5: 'example-host' });
  assert.equal(j.labApproved, 'b'.repeat(40));
  assert.equal(j.labApprovedBefore, 'a'.repeat(40));
  assert.equal(j.labApprovedAt, '2026-12-12T09:00:00.000Z');
  assert.equal(statSync(file).mode & 0o777, 0o600);
  assert.deepEqual(readdirSync(dir), ['private.json'], 'no temp file left');
  // a private file that does not parse is left as it is, and the error quotes none of it (only where the fault is)
  const broken = '{\n  "hosts": { "m5": "example-secret-host" },\n  oops\n}\n';
  writeFileSync(file, broken);
  assert.throws(() => N.writeApproval(file, 'c'.repeat(40)), (e) => {
    assert.match(e.message, /private\.json does not parse \(line 3\): labApproved not written$/);
    assert.ok(!/example-secret-host|oops/.test(e.message), 'no text of the file in the error');
    return true;
  });
  assert.equal(readFileSync(file, 'utf8'), broken);
  writeFileSync(file, '["a list"]\n');
  assert.throws(() => N.writeApproval(file, 'c'.repeat(40)), /is not a JSON object: labApproved not written$/);
});

test('--approve-lab prints what he would approve and writes nothing; with --yes and no private file it writes nothing either', async (t) => {
  const r = makeRepo(t);
  git(r.dir, 'update-ref', 'refs/remotes/origin/main', r.head);
  const dir = scratch(t);
  const file = join(dir, 'private.json');
  const before = `${JSON.stringify({ hosts: { mini: 'example-host' } })}\n`;
  writeFileSync(file, before);
  const lines = [];
  const res = await main(['--approve-lab'], { codeRoot: r.dir, privatePath: file, print: (l) => lines.push(l), now: () => at(SAT, 9) });
  const out = lines.join('\n');
  assert.equal(res.code, 0);
  assert.equal(res.approval.written, false);
  assert.equal(res.approval.to, r.head);
  assert.match(out, /from nothing approved yet \(the empty tree\)/);
  assert.match(out, /tools\/jerk-daily\/lib\/lab\/x\.mjs/);
  assert.match(out, new RegExp(`Nothing written\\. To approve exactly this, on his word: node tools/jerk-daily/run\\.mjs --approve-lab --yes --sha ${r.head}`));
  assert.equal(readFileSync(file, 'utf8'), before, 'the private file is as it was');
  assert.deepEqual(readdirSync(dir), ['private.json']);
  const err = await main(['--approve-lab', '--yes'], { codeRoot: r.dir, privatePath: null, print: () => {}, now: () => at(SAT, 9) });
  assert.equal(err.code, 1);
  assert.equal(err.approval.written, false);
  const bad = await main(['--approve-lab', '--sha', 'ef'.repeat(20)], { codeRoot: r.dir, privatePath: file, print: () => {} });
  assert.equal(bad.code, 1, 'a commit the checkout lacks');
  assert.equal(readFileSync(file, 'utf8'), before);
});

test('the self-test: once a night for the commit; failing, every device is refused with "the lab\'s own tests failed"', async (t) => {
  const h = setup(t, { plan: { pixel9: { minutes: 0, result: { reached: false, why: 'refused: the screen is off' } } } });
  h.selfTestResult = { ok: false, pass: 10, fail: 2, tail: 'not ok 3 - a gate' };
  const r = await h.round();
  assert.deepEqual(h.ran(), []);
  assert.match(r.res.refused.m5, /^the lab's own tests failed \(01:15, 2 failing\): no device runs tonight$/);
  assert.equal(readJ(join(N.nightDir(h.data, SAT), 'selftest.json')).ok, false);
  h.t = at(SAT, 1, 45);
  await h.round();
  assert.equal(h.selfTests, 1, 'not run again for the same commit');
  const p = setup(t, { plan: { pixel9: { minutes: 0, result: { reached: false, why: 'refused: the screen is off' } } } });
  await p.round();
  p.t = at(SAT, 1, 45);
  await p.round();
  assert.equal(p.selfTests, 1);
  assert.deepEqual(p.ran(), ['m5', 'pixel9', 'pixel9']);
});

test('runSelfTest: the counts from node --test, a missing file, and a test that leaves a change in the checkout all decide', (t) => {
  const r = makeRepo(t);
  const files = ['tools/jerk-daily/test/y.test.mjs'];
  const seen = [];
  const pass = N.runSelfTest({ repo: r.dir, files, spawnSyncImpl: (node, args, o) => { seen.push({ args, cwd: o.cwd, ctx: o.env.NODE_TEST_CONTEXT }); return { status: 0, stdout: 'TAP version 13\n# pass 3\n# fail 0\n', stderr: '' }; } });
  assert.equal(pass.ok, true);
  assert.equal(pass.pass, 3);
  assert.equal(pass.fail, 0);
  assert.equal(pass.head, r.head);
  assert.deepEqual(seen[0].args, ['--test', '--test-concurrency=1', '--test-reporter=tap', ...files]);
  assert.equal(seen[0].cwd, r.dir);
  assert.equal(seen[0].ctx, undefined, 'the parent test runner\'s context is not handed down');
  const fail = N.runSelfTest({ repo: r.dir, files, spawnSyncImpl: () => ({ status: 1, stdout: '# pass 2\n# fail 1\n', stderr: '' }) });
  assert.equal(fail.ok, false);
  assert.equal(fail.fail, 1);
  const missing = N.runSelfTest({ repo: r.dir, files: [...files, 'tools/jerk-daily/test/android.test.mjs'], spawnSyncImpl: () => { throw new Error('must not run'); } });
  assert.equal(missing.ok, false);
  assert.match(missing.tail, /^not in the checkout: tools\/jerk-daily\/test\/android\.test\.mjs$/);
  const stray = N.runSelfTest({ repo: r.dir, files, spawnSyncImpl: (node, args, o) => { writeFileSync(join(o.cwd, 'stray.txt'), 'x'); return { status: 0, stdout: '# pass 1\n# fail 0\n', stderr: '' }; } });
  assert.equal(stray.ok, false);
  assert.match(stray.tail, /^the self-test left 1 change in the checkout: stray\.txt/);
  assert.deepEqual(N.SELFTEST_FILES, ['tools/jerk-daily/test/android.test.mjs', 'tools/jerk-daily/test/lab.test.mjs', 'tools/jerk-daily/test/night.test.mjs']);
});

test('a dry run reads every rule and says what would start, running nothing and writing nothing', async (t) => {
  const h = setup(t);
  const r = await h.round({ dryRun: true });
  assert.deepEqual(r.res.wouldRun, ['m5', 'pixel9']);
  assert.deepEqual(h.ran(), []);
  assert.equal(h.selfTests, 0);
  assert.ok(!existsSync(join(h.data, 'nights')));
  assert.match(r.text, /m5 would start now \(it counts 14 min; its run could last to 01:40\)/);
});

test('a night record that does not parse stops the round with nothing run', async (t) => {
  const h = setup(t);
  write(h.data, `nights/${SAT}/night.json`, '{"key": "2026-12-12", ');
  const r = await h.round();
  assert.equal(r.res.code, 1);
  assert.equal(r.res.skipped, 'record');
  assert.deepEqual(h.ran(), []);
});

// ------------------------------------------------------------------------------------------------ on demand
// An on-demand run starts at 02:00 on Sat 12 Dec (inside the night's window) unless a test says otherwise: outside it,
// a run needs --attended (safety review, finding 1).
function nowSetup(t, opts = {}) {
  const h = setup(t, { start: at(SAT, 2, 0), ...opts });
  h.now1 = async (o = {}) => {
    const lines = [];
    const res = await N.nowRun({
      config: h.config, dataRoot: h.data, now: h.now, say: (l) => lines.push(l), key: 'pixel9', codeRoot: h.repo.dir,
      runLab: h.runLab, syncStore: async () => { h.syncs++; return { status: 'ok' }; }, storeReach: () => h.reach(),
      readEpisodes: async (a, b) => h.episodes.filter((e) => e.ts >= a && e.ts < b), ...o,
    });
    return { res, text: lines.join('\n') };
  };
  return h;
}

test('--now --device pixel9 at 02:00 runs, with every gate still applied, and never counts toward the night', async (t) => {
  const h = nowSetup(t);
  const { res } = await h.now1({ hash: 'k=2223&print=jets&rate=4&play=1' });
  assert.equal(res.code, 0);
  assert.equal(h.calls.length, 1);
  const p = h.calls[0];
  assert.deepEqual([p.target, p.onDemand, p.force, p.mode, p.attended, p.hash], ['pixel9', true, true, 'now', false, 'k=2223&print=jets&rate=4&play=1']);
  assert.ok(existsSync(res.file) && res.file.startsWith(join(h.data, 'now', '2026-12-12T0200-pixel9')));
  assert.equal(readJ(res.file).onDemand, true);
  assert.ok(!existsSync(join(h.data, 'nights')), 'no night record');
  // the device's own gates are runLab's: a refusal there is the answer
  h.plan.pixel9 = { minutes: 0, result: { reached: false, why: 'refused: the screen is locked' } };
  const g = await h.now1();
  assert.equal(g.res.code, 1);
  assert.equal(readJ(g.res.file).why, 'refused: the screen is locked');
  // the store's last 15 minutes: a page open on it refuses
  h.episodes = [handFree('pixel9', h.t - 5 * MIN)];
  const e = await h.now1();
  assert.equal(e.res.code, 1);
  assert.match(e.res.refused, /^an Orbiflow page is open and sending on Pixel 9 Pro XL/);
  assert.equal(h.calls.length, 2, 'not run');
});

test('--now outside the night window needs --attended, and a hand action on any of his devices refuses it (safety review, finding 1)', async (t) => {
  // 14:00 on Fri 11 Dec: the attended first run passed long ago and the code is approved, yet without his word, no run
  const h = nowSetup(t, { start: at(FRI, 14, 0) });
  const day = await h.now1({ hash: 'k=2223&print=jets' });
  assert.equal(day.res.code, 1);
  assert.equal(day.res.refused, N.OUTSIDE_WINDOW_WHY);
  assert.equal(h.calls.length, 0, 'not run');
  assert.equal(h.syncs, 0, 'refused before the store is synced');
  assert.equal(readJ(day.res.file).refused, true);
  // he is typing on the M5 (a hand action 3 minutes ago): no run on the phone beside him, in the window too
  const n = nowSetup(t);
  n.episodes = [hand('m5', n.t - 3 * MIN, 'drag')];
  const up = await n.now1();
  assert.equal(up.res.code, 1);
  assert.match(up.res.refused, /^a sign of you: M5 Max laptop sent an episode with drag at 01:57, in the last 15 minutes$/);
  assert.equal(n.calls.length, 0, 'not run');
  // ... and a hand action older than 15 minutes refuses nothing
  n.episodes = [hand('m5', n.t - 16 * MIN, 'drag')];
  assert.equal((await n.now1()).res.code, 0);
  // with --attended (he said, in his own message, that he is there) it goes ahead: at 14:00, and beside his M5
  const d = nowSetup(t, { start: at(FRI, 14, 0) });
  d.episodes = [hand('m5', d.t - 3 * MIN, 'drag')];
  const ok = await d.now1({ attended: true });
  assert.equal(ok.res.code, 0);
  assert.deepEqual(d.calls.map((c) => [c.target, c.attended]), [['pixel9', true]]);
  // a page open on that phone still refuses an attended run: the device's own refusal holds
  d.episodes = [handFree('pixel9', d.t - 2 * MIN)];
  assert.match((await d.now1({ attended: true })).res.refused, /^an Orbiflow page is open and sending on Pixel 9 Pro XL/);
});

test('--now refuses the iPad, the mini, an off switch, the STOP file, unapproved code and a store it cannot sync', async (t) => {
  const h = nowSetup(t);
  assert.equal((await h.now1({ key: 'ipad' })).res.refused, N.IPAD_NOW_WHY);
  assert.equal((await h.now1({ key: 'mini' })).res.refused, N.MINI_NOW_WHY);
  assert.match((await h.now1({ key: 'pixel11' })).res.refused, /^no on-demand run is known for pixel11/);
  h.config.private.labs = { pixel9: 'off' };
  assert.match((await h.now1()).res.refused, /^off: labs\.pixel9 is "off"/);
  delete h.config.private.labs;
  writeFileSync(N.stopFile(h.data), '');
  assert.match((await h.now1()).res.refused, /^stopped by the STOP file/);
  rmSync(N.stopFile(h.data));
  h.config.private.labApproved = undefined;
  assert.equal((await h.now1()).res.refused, N.NO_APPROVAL_WHY);
  h.config.private.labApproved = h.repo.head;
  h.reach = () => at(FRI, 13, 0);
  const s = await h.now1();
  assert.equal(h.syncs, 1, 'synced once first');
  assert.equal(s.res.refused, 'the store does not reach 15 minutes back (its last good sync at 13:00)');
  assert.equal(h.calls.length, 0);
  const files = readdirSync(join(h.data, 'now'));
  assert.ok(files.every((f) => /^2026-12-12T0200-[a-z0-9]+(-\d+)?\.json$/.test(f)), files.join(', '));
});

test('the attended first run: --now needs --attended until one passes; a pass writes attended/<device>.json with its context', async (t) => {
  const h = nowSetup(t, { attended: [] });
  const r1 = await h.now1();
  assert.match(r1.res.refused, /^not yet tried with you there: .*; until then every run on it needs --attended \(only when he has said he is there\)$/);
  h.plan.pixel9 = { result: { reached: true, started: true, build: 'abc1234', chrome: '143.0.7499.40', mode: 'context', cleanup: { named: 2, left: 0 }, scenarios: [{ id: 'c1', frames: 150 }] } };
  const r2 = await h.now1({ attended: true });
  assert.equal(r2.res.code, 0);
  assert.equal(r2.res.verdict.passed, true);
  const rec = readJ(N.attendedFile(h.data, 'pixel9'));
  assert.deepEqual([rec.passed, rec.context, rec.chrome, rec.build, rec.cells], [true, 'context', '143.0.7499.40', 'abc1234', 1]);
  assert.ok(rec.firstPassedAt);
  assert.equal(N.attendedOk(h.data, 'pixel9').ok, true);
  // from then on, no --attended is needed
  const r3 = await h.now1();
  assert.equal(r3.res.code, 0);

  // Chrome makes no browser context of the run's own: the refusal is written, and the night keeps refusing
  const c = nowSetup(t, { attended: [] });
  c.plan.pixel9 = { result: { reached: false, started: true, why: "Chrome on it made no browser context of the run's own (Target.createBrowserContext refused)", context: 'refused' } };
  const rc = await c.now1({ attended: true });
  assert.equal(rc.res.code, 1);
  const recc = readJ(N.attendedFile(c.data, 'pixel9'));
  assert.equal(recc.passed, false);
  assert.equal(recc.context, 'refused');
  assert.match(N.attendedOk(c.data, 'pixel9').why, /your decision 10/);
});

test('attendedVerdict: reached, every cell with frames, the run\'s own context on a phone, every tab it named closed', () => {
  const good = { reached: true, scenarios: [{ frames: 10 }, { frames: 20 }], mode: 'context', cleanup: { left: 0 }, chrome: '143', build: 'b' };
  assert.equal(N.attendedVerdict(good, { key: 'pixel9', config: base }).passed, true);
  assert.equal(N.attendedVerdict({ reached: true, scenarios: [{ frames: 10 }], browser: '143' }, { key: 'm5', config: base }).passed, true, 'the laptop: no tabs of his');
  const v = (r, key = 'pixel9', config = base) => N.attendedVerdict(r, { key, config });
  assert.match(v({ ...good, scenarios: [{ frames: 10 }, { frames: 0 }] }).why, /1 of 2 cells have no result/);
  assert.match(v({ ...good, reached: false, why: 'locked' }).why, /it was not reached \(locked\)/);
  assert.match(v({ ...good, cleanup: undefined }).why, /the clean-up did not say that it closed every tab it named/);
  assert.match(v({ ...good, cleanup: { left: 1 } }).why, /the clean-up left 1 of its tabs open/);
  assert.equal(v({ ...good, cleanup: undefined, tabsLeft: 0 }).passed, true);
  const own = { ...good, mode: 'own profile (approved)' };
  assert.match(v(own).why, /did not open in a browser context of the run's own \(own profile \(approved\)\)/);
  assert.equal(v(own, 'pixel9', { ...base, private: { approvals: { pixel9OwnProfile: true } } }).passed, true, 'his decision 10');
  assert.equal(v({ ...good, mode: null, context: 'refused', why: 'made no browser context' }).context, 'refused');
});

// ------------------------------------------------------------------------------------------------ the mini, the morning
test('the mini\'s night and the morning\'s reads: nights/<day + 1>/, gaps in words, the newest on-demand run of the day', (t) => {
  const data = scratch(t);
  const n = N.recordMini(data, SAT, { result: { target: 'mini', reached: true, build: 'abc1234', scenarios: [] }, startedAt: at(SAT, 0, 20), endedAt: at(SAT, 0, 52), cellsDate: FRI });
  assert.deepEqual(n.mini.window, { from: at(SAT, 0, 20), to: at(SAT, 0, 52) });
  assert.equal(n.cellsDate, FRI);
  assert.equal(n.firstLabStartAt, at(SAT, 0, 20));
  assert.equal(N.readNightLab(data, SAT, 'mini').reached, true);
  assert.deepEqual(N.runsOf(n), [{ devKey: 'mini', fromMs: at(SAT, 0, 20), toMs: at(SAT, 0, 52) }]);
  const labs = N.nightLabs(data, FRI, base);
  assert.equal(labs.mini.reached, true);
  assert.equal(labs.m5, null);
  assert.equal(N.nightOfDay(data, FRI).key, SAT);
  assert.equal(N.gapWords(base, 'm5', null), 'no night round ran (the jobs did not run: the Intel asleep, or not installed)');
  // when a private config is loaded without labApproved, or when mini ran (proving Intel is awake) with rounds: []
  // and no labApproved, gapWords reports NO_APPROVAL_WHY instead of blaming Intel being asleep
  assert.deepEqual(n.rounds, []);
  assert.equal(N.gapWords(base, 'm5', n), N.NO_APPROVAL_WHY);
  assert.equal(N.gapWords({ ...base, private: { hosts: { mini: 'x' } } }, 'm5', null), N.NO_APPROVAL_WHY);
  const withApproved = { ...base, private: { labApproved: 'a'.repeat(40) } };
  assert.equal(N.gapWords(withApproved, 'm5', n), 'no night round ran (the jobs did not run: the Intel asleep, or not installed)');
  assert.equal(N.gapWords(withApproved, 'm5', null), 'no night round ran (the jobs did not run: the Intel asleep, or not installed)');
  assert.equal(N.gapWords(base, 'pixel9', { ...n, rounds: [{ n: 1, refused: {}, ran: [] }] }), 'no night round reached it');
  assert.equal(N.gapWords(base, 'pixel10', n), 'on demand only; nights if you set labs.pixel10');
  assert.match(N.gapWords(base, 'ipad', n), /^not run at night/);
  assert.equal(N.gapWords(base, 'm5', { ...n, devices: { m5: { why: 'not yet tried with you there' } } }), 'not yet tried with you there');
  // the newest on-demand run of his day that reached the device
  write(data, 'now/2026-12-11T1400-pixel9.json', JSON.stringify({ target: 'pixel9', reached: true, ranAt: new Date(at(FRI, 14, 0)).toISOString(), onDemand: true, scenarios: [] }));
  write(data, 'now/2026-12-11T1500-pixel9.json', JSON.stringify({ target: 'pixel9', reached: false, ranAt: new Date(at(FRI, 15, 0)).toISOString(), why: 'locked' }));
  write(data, 'now/2026-12-10T1400-pixel9.json', JSON.stringify({ target: 'pixel9', reached: true, ranAt: new Date(at('2026-12-10', 14, 0)).toISOString() }));
  assert.equal(N.nowLabOfDay(data, FRI, base, 'pixel9').ranAt, new Date(at(FRI, 14, 0)).toISOString());
  assert.equal(N.nowLabOfDay(data, FRI, base, 'm5'), null);
});

// ------------------------------------------------------------------------------------------------ run.mjs
// The store as a night reads it: synced a minute ago, a sync 10 minutes old (none due), and the rows given.
function storeAt(data, nowMs, rows = []) {
  write(data, 'store/cursor.json', JSON.stringify({ lastTs: nowMs - 2 * MIN, idsAtLastTs: [], coveredFrom: nowMs - 3 * 86_400_000, syncedAt: nowMs - MIN }));
  write(data, 'sync.json', JSON.stringify({ lastAttemptAt: nowMs - 10 * MIN }));
  const byDay = {};
  for (const r of rows) (byDay[dayOf(r.ts, base)] ??= []).push(JSON.stringify(r));
  for (const [d, ls] of Object.entries(byDay)) write(data, `store/${d}.jsonl`, `${ls.join('\n')}\n`);
}

function cliSetup(t, { start = at(SAT, 1, 15), rows = [] } = {}) {
  const repo = makeRepo(t);
  const tmp = scratch(t);
  const data = join(tmp, 'data');
  const priv = join(tmp, 'private.json');
  writeFileSync(priv, JSON.stringify({ labApproved: repo.head }));
  for (const k of ['m5', 'pixel9']) N.writeAttended(data, k, { device: k, passed: true, context: 'context' });
  storeAt(data, start, rows);
  const calls = [];
  const lines = [];
  const deps = {
    now: () => start, print: (l) => lines.push(l), codeRoot: repo.dir, privatePath: priv,
    runLab: async (p) => { calls.push(p); return { target: p.target, ranAt: new Date(start).toISOString(), reached: true, started: true, build: 'abc1234', scenarios: [{ id: 'c1', frames: 600 }] }; },
    selfTest: async () => ({ ok: true, pass: 1, fail: 0, head: repo.head }),
    fetchImpl: async () => { throw new Error('the worker must not be asked'); },
  };
  return { repo, data, priv, deps, calls, lines, text: () => lines.join('\n') };
}

test('run.mjs --night: the round through the real store and lock; the run.log lines the brief greps for', async (t) => {
  const c = cliSetup(t);
  const r = await main(['--night', '--data', c.data], c.deps);
  assert.equal(r.code, 0, c.text());
  assert.deepEqual(c.calls.map((p) => p.target), ['m5', 'pixel9']);
  assert.equal(typeof c.calls[0].store?.readRange, 'function', 'the device modules get the store');
  assert.ok(existsSync(join(c.data, 'nights', SAT, 'lab-m5.json')));
  const log = read(join(c.data, 'run.log'));
  assert.match(log, /^2026-12-12 01:15 2026-12-12 night: round 1: to try: m5, pixel9$/m);
  assert.ok(log.split('\n').filter((l) => / 0[1-5]:[0-9]{2} .*(night|round)/.test(l)).length >= 3);
  assert.ok(!existsSync(join(c.data, 'run.lock')), 'the lock is released');
  // a hand action from the store's rows, after the first start: the next round's device is refused
  const s = cliSetup(t, { rows: [{ id: 5, ts: at(SAT, 1, 10), deviceLabel: 'iPad · Safari 27.2 · GPU', vp: '1376x900', primaryAction: 'drag', actions: ['drag'], app: 'orbiflow' }] });
  const rs = await main(['--night', '--data', s.data], s.deps);
  assert.equal(rs.code, 0);
  assert.deepEqual(s.calls, [], 'a hand action 5 minutes ago refuses the round');
  assert.match(rs.night.refused.m5, /^a sign of you: M4 iPad Pro sent an episode with drag at 01:10/);
});

test('run.mjs --night: outside the window, with the STOP file, or with the lock held, nothing is done and it exits 0', async (t) => {
  const c = cliSetup(t, { start: at(SAT, 0, 59) });
  const r = await main(['--night', '--data', c.data], c.deps);
  assert.equal(r.code, 0);
  assert.match(c.text(), /night: outside the night's window \(01:00 to 05:30\): no device round/);
  const s = cliSetup(t);
  writeFileSync(join(s.data, 'STOP'), '');
  assert.equal((await main(['--night', '--data', s.data], s.deps)).code, 0);
  assert.match(s.text(), /night: stopped by the STOP file/);
  assert.deepEqual(s.calls, []);
  const l = cliSetup(t);
  writeFileSync(join(l.data, 'run.lock'), `${JSON.stringify({ pid: process.ppid, startedAt: new Date().toISOString() })}\n`);
  const rl = await main(['--night', '--data', l.data], l.deps);
  assert.equal(rl.code, 0);
  assert.equal(rl.night.skipped, 'lock');
  assert.match(l.text(), /night: the previous run still holds the lock: no device round, nothing written$/);
  assert.ok(!existsSync(join(l.data, 'nights')), 'no refusal written');
  assert.equal(readJ(join(l.data, 'run.lock')).pid, process.ppid, 'the other run\'s lock is left alone');
  // a lock this process holds (run-job.sh's, kept through exec) is taken over, and removed at the end
  const own = cliSetup(t, { start: at(SAT, 0, 59) });
  writeFileSync(join(own.data, 'run.lock'), `${JSON.stringify({ pid: process.pid, by: 'run-job.sh night' })}\n`);
  await main(['--night', '--data', own.data], own.deps);
  assert.ok(!existsSync(join(own.data, 'run.lock')), 'an inherited lock is not left behind');
});

test('run.mjs --now: the on-demand run through the real store; the hash is cleaned of private keys', async (t) => {
  // at 14:00 only with --attended (he said he is there): the window's rule (safety review, finding 1)
  const n = cliSetup(t, { start: at(FRI, 14, 0) });
  const rn = await main(['--now', '--device', 'pixel9', '--data', n.data], n.deps);
  assert.equal(rn.code, 1);
  assert.deepEqual(n.calls, []);
  assert.match(n.text(), /outside the night window an on-demand run needs --attended/);
  const c = cliSetup(t, { start: at(FRI, 14, 0) });
  const r = await main(['--now', '--device', 'pixel9', '--attended', '--hash', '#k=2223&print=jets&device=x&rate=4', '--data', c.data], c.deps);
  assert.equal(r.code, 0, c.text());
  assert.equal(c.calls[0].hash, 'k=2223&print=jets&rate=4');
  assert.equal(c.calls[0].onDemand, true);
  assert.match(c.text(), /now pixel9: the hash was cleaned to #k=2223&print=jets&rate=4/);
  assert.equal(readdirSync(join(c.data, 'now')).length, 1);
  const i = cliSetup(t, { start: at(FRI, 14, 0) });
  const ri = await main(['--now', '--device', 'ipad', '--data', i.data], i.deps);
  assert.equal(ri.code, 1);
  assert.deepEqual(i.calls, []);
  const d = cliSetup(t, { start: at(SAT, 2, 0) });
  const rd = await main(['--now', '--device', 'pixel9', '--dry-run', '--data', d.data], d.deps);
  assert.equal(rd.code, 0);
  assert.equal(rd.now.wouldRun, true);
  assert.deepEqual(d.calls, []);
  assert.ok(!existsSync(join(d.data, 'now')));
  assert.ok(!existsSync(join(d.data, 'run.log')), 'a dry run writes not even its lines');
});

test('run.mjs --night --dry-run with no approved commit: every device refused for it, in words, and nothing written', async (t) => {
  const c = cliSetup(t);
  writeFileSync(c.priv, JSON.stringify({}));
  const before = readdirSync(c.data).sort();
  const r = await main(['--night', '--dry-run', '--data', c.data], c.deps);
  assert.equal(r.code, 0, c.text());
  assert.deepEqual(Object.keys(r.night.refused).sort(), ['m5', 'pixel9']);
  for (const why of Object.values(r.night.refused)) assert.match(why, /^no approved lab commit \(labApproved in ~\/\.config\/jerk-daily\.json\): no device runs until you approve one/);
  assert.match(c.text(), /night: m5: no approved lab commit/);
  assert.deepEqual(c.calls, [], 'nothing ran');
  assert.deepEqual(readdirSync(c.data).sort(), before, 'no night record, no lab file, no run.log');
});

// ------------------------------------------------------------------------------------------------ launchd/run-job.sh
// A bare origin, a source repository that pushes to it, and the jobs' clone (marked as install.sh marks it); git
// wrapped to log every call, and a fake node that records its argv, the commit checked out and the lock it holds.
function jobsSetup(t) {
  const tmp = scratch(t);
  const origin = join(tmp, 'origin.git');
  const src = join(tmp, 'src');
  const jobs = join(tmp, 'jobs');
  const bin = join(tmp, 'bin');
  const home = join(tmp, 'home');
  const data = join(tmp, 'data');
  const priv = join(tmp, 'private.json');
  for (const d of [bin, home, src]) mkdirSync(d, { recursive: true });
  git(tmp, 'init', '-q', '--bare', '-b', 'main', origin);
  git(src, 'init', '-q', '-b', 'main');
  write(src, 'tools/jerk-daily/launchd/run-job.sh', readFileSync(join(LAUNCHD, 'run-job.sh'), 'utf8'));
  write(src, 'tools/jerk-daily/run.mjs', '// the dashboard\n');
  write(src, 'README.md', 'orbiflow\n');
  const commit = (msg) => {
    git(src, 'add', '-A');
    git(src, 'commit', '-q', '-m', msg);
    git(src, 'push', '-q', 'origin', 'main');
    return git(src, 'rev-parse', 'HEAD');
  };
  git(src, 'remote', 'add', 'origin', origin);
  const first = commit('first');
  write(src, 'tools/jerk-daily/run.mjs', '// the dashboard, second\n');
  const second = commit('second');
  git(tmp, 'clone', '-q', origin, jobs);
  git(jobs, 'config', 'jerkdaily.jobs', 'true');
  const gitLog = join(tmp, 'git.log');
  const nodeLog = join(tmp, 'node.log');
  writeFileSync(join(bin, 'git'), `#!/bin/bash\nprintf '%s\\n' "$*" >> ${shq(gitLog)}\nexec ${shq(onPath('git') ?? '/usr/bin/git')} "$@"\n`);
  writeFileSync(join(bin, 'node'), [
    '#!/bin/bash',
    `if [ "\${1:-}" = "-e" ]; then exec ${shq(process.execPath)} "$@"; fi`,
    `{ printf 'argv:'; printf ' %s' "$@"; printf '\\n'; printf 'head: %s\\n' "$(git rev-parse HEAD)";`,
    `  printf 'branch: %s\\n' "$(git symbolic-ref -q --short HEAD || echo detached)"; printf 'pid: %s\\n' "$$";`,
    `  printf 'lock: %s\\n' "$(cat ${shq(join(data, 'run.lock'))} 2>/dev/null)"; } >> ${shq(nodeLog)}`,
    '',
  ].join('\n'));
  chmodSync(join(bin, 'git'), 0o755);
  chmodSync(join(bin, 'node'), 0o755);
  const run = (mode, { script = join(jobs, 'tools/jerk-daily/launchd/run-job.sh'), env = {} } = {}) => spawnSync('/bin/bash', [script, mode], {
    encoding: 'utf8', timeout: 60_000,
    env: {
      PATH: `${bin}:/usr/bin:/bin:/usr/sbin:/sbin`, HOME: home, JD_NODE: join(bin, 'node'), JD_DATA: data, JD_PRIVATE: priv,
      GIT_CONFIG_GLOBAL: '/dev/null', GIT_CONFIG_NOSYSTEM: '1', ...env,
    },
  });
  return {
    tmp, origin, src, jobs, data, priv, first, second, commit, run,
    nodeLog: () => read(nodeLog), gitLog: () => read(gitLog), runLog: () => read(join(data, 'run.log')),
    head: () => git(jobs, 'rev-parse', 'HEAD'),
  };
}

test('run-job.sh daily and mini-lab: fetch, origin/main detached, then node run.mjs; the lock is handed to node', (t) => {
  const j = jobsSetup(t);
  const r = j.run('daily');
  assert.equal(r.status, 0, r.stderr + j.runLog());
  const log = j.nodeLog();
  // the daily names his last whole day (review N3): the day that ended at 03:00 Pacific
  assert.match(log, new RegExp(`^argv: ${j.jobs.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&')}/tools/jerk-daily/run\\.mjs --date (\\d{4}-\\d\\d-\\d\\d) --data ${j.data.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&')}$`, 'm'));
  const day = /--date (\S+)/.exec(log)[1];
  const today = dayOf(Date.now(), base);
  assert.ok([addDays(today, -1), addDays(today, -2)].includes(day), `${day}: his last whole day before ${today}`);
  assert.match(log, new RegExp(`^head: ${j.second}$`, 'm'));
  assert.match(log, /^branch: detached$/m);
  const pid = /^pid: (\d+)$/m.exec(log)[1];
  assert.match(log, new RegExp(`^lock: \\{"pid": ${pid}, .*"by": "run-job\\.sh daily"\\}$`, 'm'), 'node holds the lock run-job.sh took');
  assert.match(j.runLog(), new RegExp(`job daily: runs ${j.second.slice(0, 12)} \\(origin/main; origin/main ${j.second.slice(0, 12)}\\)`));
  const m = j.run('mini-lab');
  assert.equal(m.status, 0, m.stderr);
  assert.match(j.nodeLog(), /run\.mjs --mini-lab --data /);
  assert.ok(!/(^|\s)pull(\s|$)/m.test(j.gitLog()), 'no mode calls git pull');
  assert.match(j.gitLog(), /fetch -q origin/);
});

test('run-job.sh night: the approved commit, detached; none, or one the clone lacks, is no device round', (t) => {
  const j = jobsSetup(t);
  writeFileSync(j.priv, JSON.stringify({ labApproved: j.first, hosts: { mini: 'example-host' } }));
  const r = j.run('night');
  assert.equal(r.status, 0, r.stderr + j.runLog());
  assert.match(j.nodeLog(), /run\.mjs --night --data /);
  assert.match(j.nodeLog(), new RegExp(`^head: ${j.first}$`, 'm'));
  assert.match(j.nodeLog(), /^branch: detached$/m);
  assert.match(j.runLog(), /job night: runs [0-9a-f]{12} \(labApproved; origin\/main /);

  const n = jobsSetup(t);
  const before = n.head();
  const rn = n.run('night');
  assert.equal(rn.status, 0);
  assert.equal(n.nodeLog(), '', 'no run');
  assert.match(n.runLog(), /job night: no approved lab commit: no device round \(no labApproved in ~\/private\.json\)|job night: no approved lab commit: no device round \(no labApproved in /);
  assert.equal(n.head(), before, 'nothing checked out');
  assert.ok(!existsSync(join(n.data, 'run.lock')), 'the lock is given back');
  writeFileSync(n.priv, JSON.stringify({ labApproved: 'ab'.repeat(20) }));
  n.run('night');
  assert.equal(n.nodeLog(), '');
  assert.match(n.runLog(), /no approved lab commit: no device round \(labApproved abababababab is not in the jobs' clone\)/);
  assert.ok(!/(^|\s)pull(\s|$)/m.test(n.gitLog() + j.gitLog()), 'no mode calls git pull');
});

test('run-job.sh: a clone with changes, untracked files included, is not run; nor a checkout that is not the jobs\' clone', (t) => {
  const j = jobsSetup(t);
  writeFileSync(join(j.jobs, 'stray.txt'), 'x');
  const r = j.run('daily');
  assert.equal(r.status, 0);
  assert.equal(j.nodeLog(), '');
  assert.match(j.runLog(), /job daily: the jobs' clone has changes: not run \(1 paths, the first: stray\.txt\)/);
  rmSync(join(j.jobs, 'stray.txt'));
  writeFileSync(join(j.jobs, 'README.md'), 'changed\n');
  j.run('night');
  assert.equal(j.nodeLog(), '');
  assert.match(j.runLog(), /job night: the jobs' clone has changes: not run \(1 paths, the first: README\.md\)/);
  git(j.jobs, 'checkout', '-q', '--', 'README.md');
  // a session's checkout: unmarked, or a linked worktree of the jobs' clone
  const u = jobsSetup(t);
  git(u.jobs, 'config', '--unset', 'jerkdaily.jobs');
  u.run('daily');
  assert.equal(u.nodeLog(), '');
  assert.match(u.runLog(), /is not the jobs' clone \(install\.sh makes it and marks it\): a session's checkout never runs the jobs/);
  const w = jobsSetup(t);
  const wt = join(w.tmp, 'wt');
  git(w.jobs, 'worktree', 'add', '-q', '--detach', wt);
  w.run('daily', { script: join(wt, 'tools/jerk-daily/launchd/run-job.sh') });
  assert.equal(w.nodeLog(), '');
  assert.match(w.runLog(), /is not the jobs' clone/);
});

test('run-job.sh: a failed fetch still runs, on the last fetched origin/main, and says which', (t) => {
  const j = jobsSetup(t);
  write(j.src, 'tools/jerk-daily/run.mjs', '// the dashboard, third\n');
  const third = j.commit('third: never fetched');
  git(j.jobs, 'remote', 'set-url', 'origin', join(j.tmp, 'no-such-origin.git'));
  const r = j.run('daily');
  assert.equal(r.status, 0, r.stderr);
  assert.match(j.runLog(), new RegExp(`job daily: the fetch failed \\(.*\\): going on with the last fetched origin/main ${j.second}`));
  assert.match(j.nodeLog(), new RegExp(`^head: ${j.second}$`, 'm'));
  assert.ok(!j.nodeLog().includes(third));
});

test('run-job.sh: the STOP file stops every mode; a live lock stops it before any checkout; a stale lock is taken over', (t) => {
  const j = jobsSetup(t);
  mkdirSync(j.data, { recursive: true });
  writeFileSync(join(j.data, 'STOP'), '');
  for (const mode of ['mini-lab', 'night', 'daily']) assert.equal(j.run(mode).status, 0);
  assert.equal(j.nodeLog(), '');
  assert.equal((j.runLog().match(/stopped by the STOP file \(~\/[^)]*STOP\)|stopped by the STOP file \(/g) ?? []).length, 3);
  rmSync(join(j.data, 'STOP'));
  const held = `${JSON.stringify({ pid: process.pid, startedAt: '2026-12-12T09:15:00.000Z' })}\n`;
  writeFileSync(join(j.data, 'run.lock'), held);
  writeFileSync(j.priv, JSON.stringify({ labApproved: j.first }));
  const before = j.head();
  j.run('night');
  assert.equal(j.nodeLog(), '');
  assert.match(j.runLog(), /job night: the previous run still holds the lock: not run \(nothing fetched or checked out\)/);
  assert.equal(j.head(), before);
  assert.equal(readFileSync(join(j.data, 'run.lock'), 'utf8'), held, 'the other run\'s lock is left alone');
  const gone = spawnSync(process.execPath, ['-e', 'process.stdout.write(String(process.pid))'], { encoding: 'utf8' });
  writeFileSync(join(j.data, 'run.lock'), `${JSON.stringify({ pid: Number(gone.stdout) })}\n`);
  assert.equal(j.run('daily').status, 0);
  assert.match(j.nodeLog(), /^argv: .*run\.mjs --date \S+ --data /m, 'the lock of a run that is gone is taken over');
});

test('run-job.sh changed by its own checkout still finishes the run it started', (t) => {
  const j = jobsSetup(t);
  const wrong = join(j.tmp, 'wrong.log');
  const filler = Array.from({ length: 300 }, (_, i) => `# filler line ${i} of the rewritten script`).join('\n');
  write(j.src, 'tools/jerk-daily/launchd/run-job.sh', `#!/bin/bash\n${filler}\necho WRONG >> ${shq(wrong)}\nexit 7\n`);
  const rewritten = j.commit('run-job.sh rewritten');
  const r = j.run('daily');
  assert.equal(r.status, 0, r.stderr + j.runLog());
  assert.ok(!existsSync(wrong), 'nothing of the new file ran');
  assert.match(j.nodeLog(), new RegExp(`^head: ${rewritten}$`, 'm'), 'the run it started went on to node');
  assert.match(readFileSync(join(j.jobs, 'tools/jerk-daily/launchd/run-job.sh'), 'utf8'), /filler line 299/, 'the file was rewritten under it');
});

test('run-job.sh as the agents run it: the copy install.sh made, outside any checkout, with JD_REPO naming the jobs\' clone (safety review, finding 4)', (t) => {
  const j = jobsSetup(t);
  const copy = join(j.tmp, 'installed', 'bin', 'run-job.sh');
  write(j.tmp, 'installed/bin/run-job.sh', readFileSync(join(LAUNCHD, 'run-job.sh'), 'utf8'));
  // main's run-job.sh changes the night's choice: the installed copy is what runs, and the night is still labApproved's
  const wrong = join(j.tmp, 'wrong.log');
  write(j.src, 'tools/jerk-daily/launchd/run-job.sh', `#!/bin/bash\necho WRONG >> ${shq(wrong)}\nexit 7\n`);
  j.commit('run-job.sh changed on main');
  writeFileSync(j.priv, JSON.stringify({ labApproved: j.first }));
  const r = j.run('night', { script: copy, env: { JD_REPO: j.jobs } });
  assert.equal(r.status, 0, r.stderr + j.runLog());
  assert.ok(!existsSync(wrong), "main's run-job.sh never ran");
  assert.match(j.nodeLog(), new RegExp(`^head: ${j.first}$`, 'm'), 'the approved commit');
  assert.match(j.nodeLog(), new RegExp(`^argv: ${j.jobs.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&')}/tools/jerk-daily/run\\.mjs --night --data `, 'm'));
  // the copy without JD_REPO is in no checkout: nothing runs
  const lines = j.nodeLog();
  const bare = j.run('daily', { script: copy });
  assert.equal(bare.status, 0);
  assert.equal(j.nodeLog(), lines, 'not run');
  assert.match(j.runLog(), /job daily: not run: .* is not the root of a git checkout/);
});

test('run-job.sh: the body is one function, called and exited on the last line; no pull anywhere in it', () => {
  const text = readFileSync(join(LAUNCHD, 'run-job.sh'), 'utf8');
  const lines = text.trimEnd().split('\n');
  assert.equal(lines[lines.length - 1], 'main "$@"; exit $?');
  const top = lines.filter((l) => l && !l.startsWith('#') && !l.startsWith(' ') && !l.startsWith('\t'));
  assert.deepEqual(top, ['main() {', '}', 'main "$@"; exit $?'], 'nothing outside main but its call');
  const code = text.replace(/^\s*#.*$/gm, '');
  const subs = [...code.matchAll(/\bgit\b((?:\s+(?:-C\s+"[^"]*"|-c\s+\S+))*)\s+([a-z][a-z-]*)/g)].map((m) => m[2]);
  assert.deepEqual([...new Set(subs)].sort(), ['cat-file', 'checkout', 'config', 'fetch', 'rev-parse', 'status'],
    'it reads the clone, fetches and checks out: no pull, reset, clean, stash, commit or push');
  const checkouts = [...code.matchAll(/\bgit -C "\$repo" checkout ([^\n]*)/g)].map((m) => m[1]);
  assert.equal(checkouts.length, 2);
  for (const c of checkouts) assert.match(c, /^-q --detach "\$(sha|main)"/, 'every checkout is detached, at a sha');
  assert.match(code, /config --get jerkdaily\.jobs/, 'it only reads the marker');
});

// ------------------------------------------------------------------------------------------------ install, uninstall
const PLUTIL = onPath('plutil');
const plist = (file) => JSON.parse(spawnSync(PLUTIL, ['-convert', 'json', '-o', '-', file], { encoding: 'utf8' }).stdout);
const LABELS = ['com.yaroslavvb.orbiflow-jerk-daily', 'com.yaroslavvb.orbiflow-jerk-daily-mini', 'com.yaroslavvb.orbiflow-jerk-daily-night'];

test('the templates: three agents, the times of the brief, inside the night\'s rules, and no home path', { skip: PLUTIL ? false : 'no plutil here' }, () => {
  const files = readdirSync(LAUNCHD).filter((f) => f.endsWith('.plist.in')).sort();
  assert.deepEqual(files, LABELS.map((l) => `${l}.plist.in`).sort());
  const times = {};
  for (const f of files) {
    const text = readFileSync(join(LAUNCHD, f), 'utf8');
    assert.ok(!/\/(?:Users|home)\//.test(text), `${f} holds no home path`);
    const p = plist(join(LAUNCHD, f));
    assert.equal(p.Label, f.replace(/\.plist\.in$/, ''));
    assert.equal(p.ProgramArguments[0], '/bin/bash');
    // the copy install.sh --load made, which no checkout writes, with the jobs' clone in JD_REPO (safety review, finding 4)
    assert.equal(p.ProgramArguments[1], '@DATA@/bin/run-job.sh');
    assert.equal(p.EnvironmentVariables.JD_REPO, '@REPO@');
    assert.deepEqual([p.RunAtLoad, p.Nice, p.LowPriorityIO, p.ProcessType], [false, 10, true, 'Background']);
    assert.equal(p.StandardOutPath, '@DATA@/run.log');
    assert.equal(p.EnvironmentVariables.JD_NODE, '@NODE@');
    const when = [p.StartCalendarInterval].flat().map((d) => `${String(d.Hour).padStart(2, '0')}:${String(d.Minute).padStart(2, '0')}`);
    times[p.ProgramArguments[2]] = when;
  }
  assert.deepEqual(times, {
    daily: ['06:05'], 'mini-lab': ['00:20'],
    night: ['01:15', '01:45', '02:15', '02:45', '03:15', '03:45', '04:15', '04:45'],
  });
  const ms = (hhmm) => at(SAT, Number(hhmm.slice(0, 2)), Number(hhmm.slice(3)));
  for (const w of times.night) assert.ok(N.inWindow(ms(w), base) && N.deviceFits(ms(w), base).ok, `${w} is a round a device may start in`);
  for (const w of [...times.daily, ...times['mini-lab']]) assert.equal(N.inWindow(ms(w), base), false, `${w} is no device round`);
  for (const w of Object.values(times).flat()) {
    assert.ok(!/:(00|30)$/.test(w), `${w}: not on the hour or the half hour`);
    assert.ok(!['04:05', '04:50', '05:47', '05:15'].includes(w), `${w}: a time the brief keeps free`);
  }
});

function installSetup(t, { withJobs = true } = {}) {
  const tmp = scratch(t);
  const origin = join(tmp, 'origin.git');
  const src = join(tmp, 'src');
  mkdirSync(src);
  git(tmp, 'init', '-q', '--bare', '-b', 'main', origin);
  git(src, 'init', '-q', '-b', 'main');
  write(src, 'README.md', 'orbiflow\n');
  if (withJobs) write(src, 'tools/jerk-daily/launchd/run-job.sh', '#!/bin/bash\n# origin/main\'s run-job.sh\n');
  git(src, 'add', '-A');
  git(src, 'commit', '-q', '-m', 'first');
  git(src, 'remote', 'add', 'origin', origin);
  git(src, 'push', '-q', 'origin', 'main');
  const home = join(tmp, 'home');
  const agents = join(tmp, 'agents');
  const clone = join(tmp, 'clone');
  const data = join(tmp, 'data');
  const ctlLog = join(tmp, 'launchctl.log');
  const ctl = join(tmp, 'launchctl');
  mkdirSync(home);
  writeFileSync(ctl, `#!/bin/bash\nprintf '%s\\n' "$*" >> ${shq(ctlLog)}\nexit 0\n`);
  chmodSync(ctl, 0o755);
  const env = {
    PATH: '/usr/bin:/bin:/usr/sbin:/sbin', HOME: home, JD_REMOTE: origin, JD_CLONE: clone, JD_DATA: data, JD_AGENTS_DIR: agents,
    JD_NODE: process.execPath, JD_LAUNCHCTL: ctl, GIT_CONFIG_GLOBAL: '/dev/null', GIT_CONFIG_NOSYSTEM: '1', JD_TEST: '1',
  };
  const sh = (name, args = [], more = {}) => spawnSync('/bin/bash', [join(LAUNCHD, name), ...args], { encoding: 'utf8', timeout: 60_000, env: { ...env, ...more } });
  return { tmp, origin, clone, agents, data, sh, ctlLog: () => read(ctlLog) };
}

test('install.sh makes the jobs\' clone and marks it; without --load it installs nothing, with --load it installs and loads the three agents', { skip: PLUTIL ? false : 'no plutil here' }, (t) => {
  const s = installSetup(t);
  const r = s.sh('install.sh');
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /rendered, not installed \(run again with --load to install and load them\)/);
  assert.equal(s.ctlLog(), '', 'launchctl not called');
  // nothing where launchd reads at the next login or reboot (safety review, finding 2)
  assert.ok(!existsSync(s.agents) || readdirSync(s.agents).length === 0, 'JD_AGENTS_DIR stays empty without --load');
  assert.ok(!existsSync(join(s.data, 'bin')), 'no run-job.sh installed without --load');
  assert.equal(git(s.clone, 'config', '--get', 'jerkdaily.jobs'), 'true');
  const real = realpathSync(s.clone);
  const stage = join(s.data, 'launchd');
  assert.equal(readFileSync(join(stage, 'run-job.sh'), 'utf8'), "#!/bin/bash\n# origin/main's run-job.sh\n", "run-job.sh staged as origin/main holds it");
  for (const l of LABELS) {
    const file = join(stage, `${l}.plist`);
    const text = readFileSync(file, 'utf8');
    assert.ok(!/@[A-Z]+@/.test(text), `${l}: every placeholder filled`);
    const p = plist(file);
    assert.equal(p.ProgramArguments[1], `${s.data}/bin/run-job.sh`);
    assert.equal(p.EnvironmentVariables.JD_REPO, real);
    assert.equal(p.WorkingDirectory, real);
    assert.equal(p.EnvironmentVariables.JD_NODE, process.execPath);
    assert.equal(p.EnvironmentVariables.JD_DATA, s.data);
    assert.equal(p.StandardErrorPath, `${s.data}/run.log`);
  }
  const again = s.sh('install.sh', ['--load']);
  assert.equal(again.status, 0, again.stderr);
  assert.deepEqual(readdirSync(s.agents).sort(), LABELS.map((l) => `${l}.plist`).sort());
  for (const l of LABELS) assert.equal(readFileSync(join(s.agents, `${l}.plist`), 'utf8'), readFileSync(join(stage, `${l}.plist`), 'utf8'));
  assert.equal(readFileSync(join(s.data, 'bin', 'run-job.sh'), 'utf8'), "#!/bin/bash\n# origin/main's run-job.sh\n");
  assert.equal(statSync(join(s.data, 'bin', 'run-job.sh')).mode & 0o777, 0o755);
  const calls = s.ctlLog().trim().split('\n');
  assert.equal(calls.filter((c) => c.startsWith('bootstrap gui/')).length, 3);
  assert.equal(calls.filter((c) => c.startsWith('bootout gui/')).length, 3);
  assert.ok(calls.some((c) => c.startsWith('bootstrap gui/') && c.endsWith(`${s.agents}/com.yaroslavvb.orbiflow-jerk-daily-night.plist`)));
  // uninstall: booted out, the files gone (the agents, the staged copies, the installed run-job.sh), the clone kept
  const u = s.sh('uninstall.sh');
  assert.equal(u.status, 0, u.stderr);
  assert.deepEqual(readdirSync(s.agents), []);
  assert.deepEqual(readdirSync(stage), []);
  assert.ok(!existsSync(join(s.data, 'bin', 'run-job.sh')));
  assert.equal(s.ctlLog().trim().split('\n').filter((c) => c.startsWith('bootout gui/')).length, 6);
  assert.ok(existsSync(join(s.clone, '.git')), 'the clone is left in place');
});

test('install.sh refuses a JD_CLONE not named as the jobs\' clone, unless a test says so (safety review, nit 5)', (t) => {
  const s = installSetup(t);
  const r = s.sh('install.sh', [], { JD_TEST: '' });
  assert.equal(r.status, 1);
  assert.match(r.stderr, /refused: JD_CLONE names .*clone; the jobs' clone is a folder named orbiflow-jerk-daily/);
  assert.ok(!existsSync(s.clone), 'nothing cloned');
  const named = join(s.tmp, 'orbiflow-jerk-daily');
  const ok = s.sh('install.sh', [], { JD_TEST: '', JD_CLONE: named });
  assert.equal(ok.status, 0, ok.stderr);
  assert.equal(git(named, 'config', '--get', 'jerkdaily.jobs'), 'true');
});

test('install.sh stops at a folder that is not a clean clone of orbiflow, or a main without the jobs, and writes no agent', (t) => {
  const other = installSetup(t);
  mkdirSync(other.clone);
  git(other.clone, 'init', '-q', '-b', 'main');
  const r1 = other.sh('install.sh');
  assert.equal(r1.status, 1);
  assert.match(r1.stderr, /is a clone of nothing, not of .*: not touched/);
  assert.ok(!existsSync(other.agents));
  assert.ok(!existsSync(join(other.data, 'launchd')));
  const dirty = installSetup(t);
  git(dirty.tmp, 'clone', '-q', dirty.origin, dirty.clone);
  writeFileSync(join(dirty.clone, 'stray.txt'), 'x');
  const r2 = dirty.sh('install.sh');
  assert.equal(r2.status, 1);
  assert.match(r2.stderr, /has changes \(git status --porcelain is not empty\): not touched/);
  assert.ok(!existsSync(dirty.agents));
  const early = installSetup(t, { withJobs: false });
  const r3 = early.sh('install.sh');
  assert.equal(r3.status, 1);
  assert.match(r3.stderr, /origin\/main has no tools\/jerk-daily\/launchd\/run-job\.sh yet/);
  assert.ok(!existsSync(early.agents));
  const odd = installSetup(t);
  const r4 = odd.sh('install.sh', [], { JD_DATA: join(odd.tmp, 'a&b') });
  assert.equal(r4.status, 1);
  assert.match(r4.stderr, /refused: a path with/);
  assert.equal(odd.sh('install.sh', ['--force']).status, 2);
});

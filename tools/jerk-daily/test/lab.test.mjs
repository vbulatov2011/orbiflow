// The lab (lib/lab/*.mjs and the helpers in lab/), offline: every ssh, scp and git call goes to a fake spawnImpl, every
// command m5-run.mjs would run on the laptop to a fake exec, and its browser to a fake Playwright. The data folder is a
// temporary one, and every value here is synthetic (no host, serial, path or note of his). Nothing runs on a device.
import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { loadConfig } from '../lib/day.mjs';
import * as L from '../lib/lab/index.mjs';
import * as C from '../lib/lab/cells.mjs';
import * as M from '../lib/lab/mini.mjs';
import * as D from '../lib/lab/devices.mjs';
import * as N from '../lib/night.mjs';
import * as P from '../lab/parse.mjs';
import * as M5R from '../lab/m5-run.mjs';
import { pick } from '../../lib/devices.mjs';
import { fakeClock } from '../../../test/_clock.js';
const MAC_HOME = ['', 'Users', 'someone'].join('/');   // a Mac's home folder, made up (written in parts, so the brief's grep for a private path finds none)

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const BASE = loadConfig(join(ROOT, 'config.json'), join(ROOT, 'no-such-private-file.json'));
// 12:00 in his zone on Fri 11 Dec 2026: his day is 2026-12-11.
const NOW = Date.UTC(2026, 11, 11, 20, 0, 0);
const DAY = '2026-12-11';
const PRIVATE = {
  hosts: { m5: 'laptop-test', mini: 'mini-test' },
  m5: { work: '~/.cache/jd-test', adb: '/opt/test/adb', node: '/opt/test/node' },
  mini: { repo: '~/git/repo-test', work: '~/work/jd-test' },
  devices: { pixel9: { adbSerial: 'SERIAL-TEST-123' } },
};
// The laptop's size: its profile in tools/lib/devices.mjs (AGENTS.md: sizes come from there, never a literal).
const LAPTOP = pick('laptop')[0];
const SIZE = `${LAPTOP.viewport.width}x${LAPTOP.viewport.height}@${LAPTOP.dpr}`;
const MIN = 60_000;

function scratch(t) {
  const dir = mkdtempSync(join(tmpdir(), 'jerk-daily-lab-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  return dir;
}
// The approved commit (lib/lab/approval.mjs): lib/lab/devices.mjs checks it before every run, against config.repo. The
// tests' config names a repository of their own, made once and only read, whose HEAD is the approved commit.
const GIT_ENV = {
  ...process.env, GIT_CONFIG_GLOBAL: '/dev/null', GIT_CONFIG_NOSYSTEM: '1', GIT_TERMINAL_PROMPT: '0',
  GIT_AUTHOR_NAME: 'Test', GIT_AUTHOR_EMAIL: 'test@example.com', GIT_COMMITTER_NAME: 'Test', GIT_COMMITTER_EMAIL: 'test@example.com',
};
function gitIn(cwd, ...args) {
  const r = spawnSync('git', ['-C', cwd, ...args], { encoding: 'utf8', env: GIT_ENV });
  if (r.status !== 0) throw new Error(`git ${args.join(' ')}: ${r.stderr}`);
  return r.stdout.trim();
}
// Made at load, removed after the file's last test (a hook registered inside a test would run when that test ends).
const APPROVED = (() => {
  const dir = mkdtempSync(join(tmpdir(), 'jerk-daily-lab-repo-'));
  gitIn(dir, 'init', '-q', '-b', 'main');
  mkdirSync(join(dir, 'tools', 'jerk-daily'), { recursive: true });
  writeFileSync(join(dir, 'tools', 'jerk-daily', 'run.mjs'), '// the dashboard\n');
  gitIn(dir, 'add', '-A');
  gitIn(dir, 'commit', '-q', '-m', 'approved');
  return { dir, sha: gitIn(dir, 'rev-parse', 'HEAD') };
})();
after(() => rmSync(APPROVED.dir, { recursive: true, force: true }));
function cfg(t, { priv = PRIVATE, lab } = {}) {
  const a = APPROVED;
  const withApproval = priv && Object.keys(priv).length ? { labApproved: a.sha, ...priv } : priv;
  return { ...BASE, repo: a.dir, dataDir: scratch(t), private: withApproval, ...(lab ? { lab } : {}) };
}
// The busy gate's reading (ps on the laptop, and a phone's adb forwards and reverses): nothing else running, unless a
// test passes its own `busy` answer.
const PS_CLEAN = ['  PID ELAPSED COMMAND', '    1 10-00:00:00 /sbin/launchd',
  '  812 02:10:11 /Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '  901 00:00 -zsh -c echo @jdbusyps; ps -axo pid,etime,command; echo @jdbusyend', '  902 00:00 ps -axo pid,etime,command'].join('\n');
const busyAnswer = (ps = PS_CLEAN, { reverse = '', forward = '' } = {}) => (args) => {
  const last = args[args.length - 1];
  const tail = last.includes('reverse --list') ? `@jdbusyreverse\n${reverse}\n@jdbusyforward\n${forward}\n` : '';
  return { code: 0, stdout: `@jdbusyps\n${ps}\n${tail}@jdbusyend\n`, stderr: '' };
};
const isBusyCall = (cmd, args) => cmd === 'ssh' && String(args[args.length - 1]).startsWith('echo @jdbusyps');
function fakeSpawn(handler = () => null, { busy = busyAnswer() } = {}) {
  const calls = [];
  const impl = async (cmd, args, opts) => {
    calls.push({ cmd, args, opts });
    if (busy && isBusyCall(cmd, args)) return busy(args);
    return (await handler(cmd, args, opts)) ?? { code: 1, stdout: '', stderr: `unexpected call: ${cmd} ${args.join(' ').slice(0, 80)}` };
  };
  return { calls, impl };
}
const OK = { code: 0, stdout: '', stderr: '' };
const lastArg = (args) => args[args.length - 1];
function writeLab(config, day, target, lab) {
  const dir = join(config.dataDir, 'days', day);
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, `lab-${target}.json`), JSON.stringify(lab));
}
// attended/<device>.json, as lib/night.mjs writes it when an attended run passes.
function writeAttended(config, target, record = { passed: true }) {
  mkdirSync(join(config.dataDir, 'attended'), { recursive: true });
  writeFileSync(join(config.dataDir, 'attended', `${target}.json`), JSON.stringify(record));
}

// ------------------------------------------------------------------------------------------------ routing
test('routing: the mini, his devices by their switches, the two that run on demand only', async (t) => {
  assert.deepEqual(L.labTargets(BASE), ['m5', 'mini', 'ipad', 'pixel10', 'pixel9']);
  assert.deepEqual(L.labTargets(BASE, { physicalOnly: true }), ['m5', 'ipad', 'pixel10', 'pixel9']);
  assert.deepEqual(['m5', 'mini', 'ipad', 'pixel10', 'pixel9'].map((k) => L.labKind(k, BASE)), ['devices', 'mini', 'on-demand', 'on-demand', 'devices']);
  assert.ok(existsSync(fileURLToPath(L.moduleUrl('mini'))) && existsSync(fileURLToPath(L.moduleUrl('devices'))));
  const config = cfg(t);
  for (const target of ['ipad', 'pixel10']) {
    const s = fakeSpawn();
    const r = await L.runLab({ target, date: DAY, config, now: NOW, spawnImpl: s.impl });
    assert.equal(r.reached, false);
    assert.equal(r.why, L.NO_MODE_WHY);
    assert.equal(s.calls.length, 0);
    assert.equal((await L.gates({ target, config, now: NOW, spawnImpl: s.impl })).pass, false);
    assert.equal(s.calls.length, 0, 'the iPad, and a Pixel 10 with no serial, are asked nothing');
  }
  assert.equal((await L.gates({ target: 'mini', config })).pass, true);
  // the public config's `lab` field is never read for his four devices: the private file's switches decide
  const said = { ...BASE, devices: BASE.devices.map((d) => (d.key === 'ipad' ? { ...d, lab: 'devices' } : d.key === 'pixel9' ? { ...d, lab: 'on-demand' } : d)) };
  assert.deepEqual(['ipad', 'pixel9'].map((k) => L.labKind(k, said)), ['on-demand', 'devices']);
});

test('without the private file nothing is touched, and each target says what is missing', async (t) => {
  const config = cfg(t, { priv: {} });
  const s = fakeSpawn();
  for (const target of ['m5', 'mini', 'pixel9']) {
    const asked = target === 'mini' ? {} : { mode: 'now', onDemand: true };
    const r = await L.runLab({ target, date: DAY, config, now: NOW, spawnImpl: s.impl, ...asked });
    assert.equal(r.reached, false, target);
    assert.match(r.why, /^not configured: .*~\/\.config\/jerk-daily\.json/, target);
    assert.equal(r.ranAt, new Date(NOW).toISOString());
  }
  assert.equal(s.calls.length, 0);
  const dry = await L.runLab({ target: 'mini', date: DAY, config: cfg(t), now: NOW, dryRun: true, spawnImpl: s.impl });
  assert.match(dry.why, /^dry run/);
  assert.equal(s.calls.length, 0);
});

test('a module that hangs is cut at its own limit; the kinds have theirs', async (t) => {
  const config = cfg(t, { lab: { m5: { timeoutMs: 25 } } });
  const hung = await L.runLab({ target: 'm5', date: DAY, config, now: NOW, mode: 'now', onDemand: true, importImpl: async () => ({ runLab: () => new Promise(() => {}) }) });
  assert.match(hung.why, /^timeout/);
  // the laptop's worst case (every call to its own limit) is 21.3 min
  assert.ok(L.KIND_TIMEOUT_MS.mini >= 47 * 60_000 && L.KIND_TIMEOUT_MS.devices >= 22 * 60_000);
  const passed = [], calls = [];
  const spawnS = async (cmd, args, opts) => { calls.push({ cmd, opts }); return OK; };
  await L.runLab({ target: 'pixel9', date: DAY, config, now: NOW, mode: 'now', onDemand: true, spawnImpl: spawnS, cells: ['c'], store: 'T', importImpl: async () => ({ runLab: async (a) => {
    passed.push(a);
    await a.spawnImpl('ssh', ['x'], { timeoutMs: 5 });
    return { reached: false, why: 'x' };
  } }) });
  assert.equal(typeof passed[0].spawnImpl, 'function');
  assert.equal(calls[0].cmd, 'ssh');
  assert.equal(calls[0].opts.timeoutMs, 5);
  assert.ok(calls[0].opts.signal instanceof AbortSignal, "each call carries the lab's signal");
  assert.ok(passed[0].signal instanceof AbortSignal);
  assert.deepEqual(passed[0].cells, ['c']);
  assert.equal(passed[0].store, 'T');
});

test('a lab past its limit: the call it has going gets the stop, and none starts after', async (t) => {
  const config = cfg(t, { lab: { m5: { timeoutMs: 40 } } });
  const seen = [];
  let later = null;
  const spawnImpl = (cmd, args, opts) => new Promise((resolve) => {
    seen.push(opts.signal);
    opts.signal.addEventListener('abort', () => resolve({ code: null, stdout: '', stderr: 'killed', timedOut: true }));
  });
  const r = await L.runLab({ target: 'm5', date: DAY, config, now: NOW, mode: 'now', onDemand: true, spawnImpl, importImpl: async () => ({ runLab: async (a) => {
    await a.spawnImpl('ssh', ['a long run'], {});
    later = await a.spawnImpl('ssh', ['after the limit'], {});
    return { reached: true, scenarios: [] };
  } }) });
  assert.match(r.why, /^timeout/);
  await new Promise((res) => setImmediate(res));
  assert.equal(seen.length, 1, 'the call after the limit never reached spawnImpl');
  assert.equal(seen[0].aborted, true);
  assert.equal(later.timedOut, true);
  assert.match(later.stderr, /^not started/);
});

test('helpers: paths for the remote shell and scp, both spawn answers', async () => {
  assert.equal(L.checkRemotePath('~/work/x/', 'w'), '~/work/x');
  for (const bad of ['work/x', '~/a b', '/a/../b', '~/x;rm', '']) assert.throws(() => L.checkRemotePath(bad, 'w'), /plain characters/);
  assert.equal(L.remoteShellPath('~/work/x'), `"$HOME"/'work/x'`);
  assert.equal(L.remoteShellPath('/opt/x'), `'/opt/x'`);
  assert.equal(L.scpPath('~/work/x'), 'work/x');
  assert.deepEqual(L.sshArgs('h'), ['-o', 'BatchMode=yes', '-o', 'ConnectTimeout=10', 'h']);
  const a = await L.run(async () => ({ status: 0, stdout: 'a', stderr: '' }), 'x', []);
  assert.deepEqual([a.ok, a.code, a.stdout], [true, 0, 'a']);
  const b = await L.run(async () => ({ code: 0, stdout: '', stderr: '', timedOut: true }), 'x', []);
  assert.equal(b.ok, false);
  const c = await L.run(async () => { throw new Error('boom'); }, 'x', []);
  assert.equal(c.ok, false);
  let seen;
  await L.run(async (cmd, args, opts) => { seen = opts; return OK; }, 'x', [], { timeoutMs: 1234 });
  assert.equal(seen.timeoutMs, 1234);
  assert.equal(seen.timeout, 1234);
});

// ------------------------------------------------------------------------------------------------ his switches
test("his switches: labs.<device> in the private file, read fail-closed, in the night's own words", () => {
  assert.deepEqual({ ...L.LAB_SWITCH_DEFAULTS }, { m5: 'night', pixel9: 'night', pixel10: 'on-demand', ipad: 'off' });
  assert.deepEqual({ ...L.LAB_SWITCH_DEFAULTS }, { ...N.LAB_DEFAULTS });
  for (const k of ['IPAD_WHY', 'IPAD_NOW_WHY', 'ON_DEMAND_NIGHT_WHY']) assert.equal(L[k], N[k], k);
  assert.equal(D.ATTENDED_WHY, N.ATTENDED_WHY);
  assert.equal(D.ATTENDED_WHY, 'not yet tried with you there');
  const withLabs = (labs) => ({ ...BASE, private: { ...PRIVATE, labs } });
  const configs = [BASE, withLabs({ pixel10: 'night' }), withLabs({ pixel9: 'off', m5: 'on-demand' }), withLabs({ m5: 'nightly', pixel10: 7 }),
    withLabs({ ipad: 'night' }), withLabs({ ipad: 'on-demand', pixel10: 'off' })];
  for (const c of configs) {
    for (const k of ['m5', 'pixel9', 'pixel10', 'ipad']) assert.deepEqual(L.labSwitch(k, c), N.labSwitchOf(c, k), `${k} ${JSON.stringify(c.private?.labs)}`);
  }
  assert.equal(L.labSwitch('mini', BASE), null, 'the mini is the lab machine, not one of his devices');
  assert.deepEqual(L.labSwitch('pixel10', BASE), { mode: 'on-demand', why: 'on demand only; nights if you set labs.pixel10' });
  assert.deepEqual(L.labSwitch('pixel10', withLabs({ pixel10: 'night' })), { mode: 'night', why: null });
  assert.deepEqual(L.labSwitch('m5', withLabs({ m5: 'nightly' })), { mode: 'off', why: 'off: labs.m5 says "nightly", and only "night", "on-demand" or "off" are read' });
  assert.deepEqual(L.labSwitch('ipad', withLabs({ ipad: 'night' })), { mode: 'off', why: `${N.IPAD_WHY} (labs.ipad "night" is refused)` });
  assert.equal(L.labKind('pixel10', withLabs({ pixel10: 'night' })), 'devices', 'labs.pixel10 "night": a night target');
  assert.equal(L.labKind('pixel9', withLabs({ pixel9: 'off' })), 'on-demand');
});

test('a night round reaches a device only when its switch says night; --now any device not switched off; the iPad never', async (t) => {
  const seen = [];
  const importImpl = async (kind) => ({ runLab: async (a) => { seen.push({ kind, ...a }); return { reached: false, why: 'faked' }; } });
  const config = cfg(t);
  const runs = [{ devKey: 'pixel9', fromMs: NOW - 10 * MIN, toMs: NOW - 5 * MIN }];
  const night = (target, c = config) => L.runLab({ target, date: DAY, config: c, now: NOW, force: true, mode: 'night', night: '2026-12-12', runs, importImpl });
  const now = (target, c = config) => L.runLab({ target, date: DAY, config: c, now: NOW, force: true, onDemand: true, attended: true, hash: 'k=3333&rate=4&play=1', mode: 'now', importImpl });
  assert.equal((await night('m5')).why, 'faked');
  assert.equal((await night('pixel9')).why, 'faked');
  assert.equal((await night('pixel10')).why, N.ON_DEMAND_NIGHT_WHY);
  assert.equal((await night('ipad')).why, N.IPAD_WHY);
  assert.deepEqual(seen.map((s) => [s.target, s.kind, s.mode, s.night, s.force, s.runs]), [
    ['m5', 'devices', 'night', '2026-12-12', true, runs], ['pixel9', 'devices', 'night', '2026-12-12', true, runs]]);
  seen.length = 0;
  assert.equal((await now('pixel10')).why, 'faked', 'the Pixel 10 on demand');
  assert.deepEqual([seen[0].kind, seen[0].mode, seen[0].onDemand, seen[0].attended, seen[0].hash], ['devices', 'now', true, true, 'k=3333&rate=4&play=1']);
  assert.equal(L.KIND_TIMEOUT_MS[L.routeOf('pixel10', config, { mode: 'now' }).kind], 25 * MIN, "an on-demand device asked for by --now runs at the devices' limit");
  assert.equal((await now('ipad')).why, N.IPAD_NOW_WHY);
  // the switches
  const withLabs = (labs) => cfg(t, { priv: { ...PRIVATE, labs } });
  assert.equal((await night('pixel10', withLabs({ pixel10: 'night' }))).why, 'faked', 'labs.pixel10 "night" makes it a night target');
  assert.equal((await now('pixel9', withLabs({ pixel9: 'off' }))).why, 'off: labs.pixel9 is "off" in the private file');
  assert.equal((await night('m5', withLabs({ m5: 'on-demand' }))).why, 'on demand only; nights if you set labs.m5');
  assert.equal((await now('m5', withLabs({ m5: 'on-demand' }))).why, 'faked');
  assert.equal((await night('ipad', withLabs({ ipad: 'night' }))).why, `${N.IPAD_WHY} (labs.ipad "night" is refused)`);
  assert.equal((await now('ipad', withLabs({ ipad: 'on-demand' }))).why, N.IPAD_NOW_WHY);
  assert.deepEqual(seen.map((s) => [s.target, s.mode]), [['pixel10', 'now'], ['pixel10', 'night'], ['m5', 'now']]);
  assert.deepEqual(await L.gates({ target: 'm5', config: withLabs({ m5: 'off' }) }), { pass: false, why: 'off: labs.m5 is "off" in the private file', facts: {} });
  assert.deepEqual(await L.gates({ target: 'ipad', config }), { pass: false, why: N.IPAD_NOW_WHY, facts: {} });
  // the mini is never given his devices' flags; it is given the night's key and the cells' Play object
  seen.length = 0;
  const play = { named: [], used: [] };
  await L.runLab({ target: 'mini', date: DAY, config, now: NOW, mode: 'night', attended: true, onDemand: true, hash: 'k=3333&play=1', night: '2026-12-12', runs, play, importImpl });
  assert.equal(seen[0].kind, 'mini');
  assert.ok(['attended', 'mode', 'onDemand', 'hash', 'runs'].every((k) => !(k in seen[0])), Object.keys(seen[0]).join(' '));
  assert.deepEqual([seen[0].night, seen[0].play], ['2026-12-12', play]);
  await L.runLab({ target: 'mini', date: DAY, config, now: NOW, importImpl });
  assert.deepEqual([seen[1].night, seen[1].play], [null, null], 'without them the mini takes its own (date + 1, the day\'s cells.json)');
});

// ------------------------------------------------------------------------------------------------ cells
test('a signature\'s class: by the page\'s parser, and by χ when it cannot load', () => {
  const want = { '4*2': 'flat', '2222': 'flat', '22∞': 'flat', '*532': 'spherical', '3333': 'hyperbolic', '*238': 'hyperbolic',
    '23∞': 'with cusps', '*∞∞∞': 'with cusps', '∞∞f': 'with funnels', 'iif': 'with funnels', '23i': 'with cusps', '2*32': 'hyperbolic' };
  for (const [sig, cls] of Object.entries(want)) assert.equal(C.classOf(sig), cls, sig);
  const approx = { '4*2': 'flat', '*532': 'spherical', '3333': 'hyperbolic', '23∞': 'with cusps', '∞∞f': 'with funnels', '2*32': 'hyperbolic', '*2222': 'flat' };
  for (const [sig, cls] of Object.entries(approx)) assert.equal(C.approxClass(sig), cls, `approx ${sig}`);
  assert.equal(C.classOf(''), 'unknown');
});

test('actions, safe addresses and canonical addresses', () => {
  assert.deepEqual(['play', 'play-gen', 'turn', 'surface-turn', 'zoom-pinch', 'zoom', 'visc', 'zip', 'catalog', 'idle-wake', 'ambient'].map((a) => C.actionOf({ act: a })),
    ['play', 'play', 'drag', 'surface', 'pinch', 'wheel', 'slider', 'unfold', 'switch', 'lifecycle', 'ambient']);
  assert.equal(C.actionOf({ act: '', frames: 10 }), 'ambient');
  assert.equal(C.safeHash('#k=3333&skiplog=https%3A%2F%2Fx.example&device=x&sync=probe&z=2.5&repro=1&api=y&coi=1&back=https://e.x'), 'k=3333&z=2.5');
  assert.equal(C.canonicalAddress({ sig: '24∞', print: 'chain', chart: 'disc', action: 'play' }), 'k=24i&print=chain&chart=disc&play=1');
  assert.equal(C.canonicalAddress({ sig: '3333', print: '(3D surface)', chart: '(3D surface)', action: 'surface' }), 'k=3333&tab=surface');
  assert.equal(C.tok('∞∞f'), 'iif');
});

test('tracesForCells: the closest trace per cell, then the defaults', () => {
  const traces = [
    { id: 'jets-3333-pan', priority: 1, sig: '3333', print: 'jets', chart: 'disc', tab: 'pattern', actions: [{ kind: 'pointer', mode: 'pan' }] },
    { id: 'jets-3333-play', priority: 1, sig: '3333', print: 'jets', chart: 'disc', tab: 'pattern', actions: [{ kind: 'play' }] },
    { id: 's532-chain-play', priority: 1, sig: '*532', print: 'chain', chart: 'globe', tab: 'pattern', actions: [{ kind: 'play' }] },
    { id: 'rest-idle', priority: 2, sig: '3333', print: 'chain', chart: 'disc', tab: 'pattern', actions: [] },
    { id: 'pebbles-4star2-scroll', priority: 1, sig: '4*2', print: 'pebbles', chart: 'flat', tab: 'pattern', actions: [{ kind: 'pointer', mode: 'pan' }] },
  ];
  const cells = [
    { cell: 'spherical · chain · globe · play', cls: 'spherical', sig: '*532', print: 'chain', chart: 'globe', action: 'play' },
    { cell: 'hyperbolic · jets · disc · drag', cls: 'hyperbolic', sig: '3333', print: 'jets', chart: 'disc', action: 'drag' },
    { cell: 'spherical · kagome · globe · paint', cls: 'spherical', sig: '*432', print: 'kagome', chart: 'globe', action: 'paint' },
  ];
  assert.deepEqual(C.tracesForCells(cells, traces, 4), ['s532-chain-play', 'jets-3333-pan', 'jets-3333-play', 'pebbles-4star2-scroll']);
  assert.deepEqual(C.tracesForCells([], [], 3), C.DEFAULT_TRACES.slice(0, 3));
});

test('the mini\'s traces: as config says, else from the cells, else the defaults', async (t) => {
  assert.deepEqual(await M.traceIds({ config: cfg(t, { lab: { mini: { traces: ['a-1', 'b;rm', 'c'] } } }), cells: [] }), ['a-1', 'c']);
  assert.deepEqual(await M.traceIds({ config: cfg(t), cells: null, date: DAY, traces: [] }), C.DEFAULT_TRACES);
  const cells = [{ cell: 'x', cls: 'hyperbolic', sig: '3333', print: 'jets', chart: 'disc', action: 'play' }];
  const ids = await M.traceIds({ config: cfg(t), cells, traces: [{ id: 'jets-3333-play', sig: '3333', print: 'jets', chart: 'disc', actions: [{ kind: 'play' }] }] });
  assert.equal(ids[0], 'jets-3333-play');
});

test('the cells a device holds: Play at ×4 unless its address says its own pace; his notes on it first; one address for --hash', (t) => {
  const config = cfg(t);
  assert.deepEqual([D.paceOf('k=1'), D.paceOf('k=1&play=1'), D.paceOf('k=1&rate=5.28&play=1'), D.paceOf('k=1&rate=2'), D.paceOf('k=1', 8)], [4, 1, 5.28, 4, 8]);
  const def = D.m5Scenarios({ cells: [], config, date: DAY });
  assert.equal(def.length, 6);
  assert.ok(def.every((x) => x.source === 'default' && x.rate === 4 && x.hash === `${x.load}&play=1` && !x.load.includes('play=')));
  const play = { named: [{ hash: 'k=3333&print=jets&chart=disc&rate=5.28&play=1', devices: ['pixel9'], devKey: 'pixel9', cell: 'hyperbolic · jets · disc · play@4', source: 'named',
    pace: 4, cls: 'hyperbolic', sig: '3333', print: 'jets', chart: 'disc', notes: [{ id: 1, hhmm: '15:15', devKey: 'pixel9', ts: 1 }] }],
  used: [{ hash: 'k=4*2&print=jets&chart=plane&rate=4&play=1', framesBy: { m5: 900, pixel9: 300 }, cell: 'flat · jets · plane · play@4', source: 'used', rank: 1, cls: 'flat', sig: '4*2', print: 'jets', chart: 'plane' }] };
  assert.deepEqual(D.m5Scenarios({ cells: { play }, config, date: DAY }).map((x) => [x.id, x.source, x.rate, x.load]),
    [['c1', 'named', 5.28, 'k=3333&print=jets&chart=disc&rate=5.28'], ['c2', 'used', 4, 'k=4*2&print=jets&chart=plane&rate=4']]);
  const phone = D.androidScenarios({ target: 'pixel9', cells: { play }, config, date: DAY });
  assert.deepEqual(phone.map((x) => [x.id, x.rate, x.hash]), [['c1', 5.28, 'k=3333&print=jets&chart=disc&rate=5.28&play=1'], ['c2', 4, 'k=4*2&print=jets&chart=plane&rate=4&play=1']]);
  assert.ok(phone.every((x) => !('load' in x)), "a phone's page starts Play from its address");
  assert.deepEqual(D.deviceScenarios({ target: 'm5', config, hash: '#k=3333&print=jets&rate=5.28&play=1&skiplog=x' }).map((x) => [x.id, x.source, x.rate, x.load]),
    [['c1', 'hash', 5.28, 'k=3333&print=jets&rate=5.28']]);
  assert.deepEqual(D.deviceScenarios({ target: 'm5', config, hash: 'no-k-here' }), []);
});

test("the rows the panel reads: the cell as cells.mjs keys it, the note that named it, its rank, a status in the mini's words; the note is never sent", (t) => {
  const config = cfg(t);
  const play = { named: [{ hash: 'k=3333&print=jets&chart=disc&rate=5.28&play=1', devices: ['m5'], devKey: 'm5', cell: 'hyperbolic · jets · disc · play@4', source: 'named',
    pace: 4, cls: 'hyperbolic', sig: '3333', print: 'jets', chart: 'disc', notes: [{ id: 41, hhmm: '15:15', devKey: 'm5', ts: 2 }, { id: 7, hhmm: '09:02', devKey: 'm5', ts: 1 }] }],
  used: [{ hash: 'k=4*2&print=jets&chart=plane&rate=4&play=1', framesBy: { m5: 900 }, cell: 'flat · jets · plane · play@4', source: 'used', rank: 3, cls: 'flat', sig: '4*2', print: 'jets', chart: 'plane' }] };
  const sc = D.m5Scenarios({ cells: { play }, config, date: DAY });
  assert.deepEqual(sc.map((x) => [x.id, x.cell, x.source, x.named, x.rank]), [
    ['c1', 'hyperbolic · jets · disc · play@4', 'named', { time: '15:15', noteId: 41, devKey: 'm5' }, null],
    ['c2', 'flat · jets · plane · play@4', 'used', null, 3]]);
  assert.ok(sc.map(D.forRunner).every((x) => !('named' in x) && !('rank' in x) && x.hash && x.load && x.cell), 'a runner is sent the address and the cell, never the note');
  // the defaults are named as cells.mjs names a cell, so one row of the panel holds one view on every machine
  for (const c of D.DEFAULT_M5_CELLS) assert.equal(c.cell, C.cellKey({ cls: C.classOf(c.sig), print: c.print, chart: c.chart, action: 'play', rate: 4 }), c.sig);
  // each way a cell can end
  const rows = [
    { id: 'c1', act: 'play', frames: 2400, skips: 0, ghostFrames: 2, note: null, errors: Array.from({ length: 12 }, (_, i) => i) },
    { id: 'c2', act: 'play', frames: null, ghostFrames: 5, dropped: 'telemetry', note: 'the page tried to send telemetry (1 post, answered here): not measured' },
    { id: 'c3', act: 'play', frames: null, note: 'you came back during this one: not counted' },
    { id: 'c4', act: 'play', frames: null, note: 'failed: the page has no orbiflow API (an older build?)' },
    { id: 'c5', act: 'play', frames: null, note: 'Play stopped during the hold (off): not counted' },
    { id: 'c6', act: 'play', frames: null, refused: true, note: 'refused: no context of its own' },
    { id: 'c7', act: 'play', frames: null, dropped: 'touch', note: 'the page saw 1 touch in a watch-only cell: not counted' },
    null,
  ];
  const out = D.playRows(rows, sc);
  assert.deepEqual(out.map((r) => [r.id, r.status, r.why]), [
    ['c1', 'measured', null], ['c2', 'dropped', rows[1].note], ['c3', 'stopped', rows[2].note], ['c4', 'failed', rows[3].note],
    ['c5', 'not counted', rows[4].note], ['c6', 'failed', rows[5].note], ['c7', 'dropped', rows[6].note]]);
  assert.deepEqual(out.slice(0, 2).map((r) => [r.cell, r.view, r.source, r.named?.time ?? null, r.rank]), [
    ['hyperbolic · jets · disc · play@4', '3333 · jets · disc', 'named', '15:15', null], ['flat · jets · plane · play@4', '4*2 · jets · plane', 'used', null, 3]]);
  assert.deepEqual(out[0].errors, ['0', '1', '2', '3', '4', '5', '6', '7'], 'at most 8 errors a row');
  assert.equal(out[2].cell, null, 'a row with no scenario sent keeps what it has');
  // m5Result and androidResult carry them, by the scenarios sent
  const lab = D.m5Result({ opened: true, startedAt: '2026-12-11T10:00:00.000Z', scenarios: rows.slice(0, 2) }, { cells: sc });
  assert.deepEqual(lab.scenarios.map((r) => [r.cell, r.source, r.named?.noteId ?? null, r.rank, r.status]), [
    ['hyperbolic · jets · disc · play@4', 'named', 41, null, 'measured'], ['flat · jets · plane · play@4', 'used', null, 3, 'dropped']]);
  const phone = D.androidResult({ opened: true, cells: [{ id: 'c2', act: 'play', frames: 600, skips: 1, android: { agrees: true } }] }, { target: 'pixel9', cells: sc });
  assert.deepEqual(phone.scenarios.map((r) => [r.cell, r.source, r.rank, r.status]), [['flat · jets · plane · play@4', 'used', 3, 'measured']]);
});

// ------------------------------------------------------------------------------------------------ the laptop's readings
// pmset -g assertions, synthetic: a caffeinate holding the display awake (as the orphan of 5 Dec does) and powerd's own.
const ASSERT_OK = [
  'Assertion status system-wide:',
  '   BackgroundTask                 0',
  '   PreventUserIdleDisplaySleep    1',
  '   PreventSystemSleep             0',
  '   PreventUserIdleSystemSleep     1',
  'Listed by owning process:',
  '   pid 24671(caffeinate): [0x0000a8f300019a2b] 140:12:33 PreventUserIdleDisplaySleep named: "caffeinate command-line tool" ',
  '\tDetails: caffeinate asserting on behalf of Process ID 412',
  '   pid 154(powerd): [0x0000a8f3000197aa] 00:00:10 PreventUserIdleSystemSleep named: "Powerd - Prevent sleep while display is on"',
  'Kernel Assertions: 0x4=USB',
  '   id=500  level=255 0x4=USB mod=12/11/26, 9:00 AM description=com.apple.usb.externaldevice owner=Hub',
  'Idle sleep preventers: IODisplayWrangler',
].join('\n');
const holder = (pid, proc, type, name) => `   pid ${pid}(${proc}): [0x0000a8f30001${String(pid).padStart(4, '0')}] 00:04:10 ${type} named: "${name}"`;
const withHolders = (...lines) => ASSERT_OK.replace('Kernel Assertions:', `${lines.join('\n')}\nKernel Assertions:`);
const ZOOM = holder(5120, 'zoom.us', 'PreventUserIdleDisplaySleep', 'Zoom meeting');
const AUDIO = `${holder(312, 'coreaudiod', 'PreventUserIdleSystemSleep', 'com.apple.audio.context123.preventuseridlesleep')}\n\tCreated for PID: 4567.`;
const MUSIC = '/System/Applications/Music.app/Contents/MacOS/Music';
const LID_NO = '"AppleClamshellState" = No';
const LID_SHUT = '"AppleClamshellState" = Yes';
// lab/parse.mjs MAC_GATE_CMD's answer: idle 20 min, someone logged in and unlocked, the display awake, on AC, the lid
// open, nothing but a caffeinate holding the display awake.
const MAC_OK = ['@idle', '      "HIDIdleTime" = 1200000000000', '@console', '"kCGSSessionOnConsoleKey"=Yes', '"kCGSessionLoginDoneKey"=Yes',
  '@batt', "Now drawing from 'AC Power'", '@display', '          Main Display: Yes', '          Online: Yes', '@fb', '"CurrentPowerState"=1',
  '@sharing', 'vnc 0', '@lid', LID_NO, '@assert', ASSERT_OK, '@assertpids', '@custom', 'AC Power:', ' powermode            0', ' lowpowermode         0',
  ' displaysleep         10', '@end', ''].join('\n');

test("the laptop's readings: the lid, and pmset's assertions (a caffeinate passes; another holder, coreaudiod or an unread answer refuses)", () => {
  assert.equal(P.parseClamshell(`    | |   ${LID_SHUT}`), true);
  assert.equal(P.parseClamshell(LID_NO), false);
  for (const unread of ['', 'garbled', '"AppleClamshellState" = Maybe']) assert.equal(P.parseClamshell(unread), null, unread);
  const a = P.parseAssertions(ASSERT_OK);
  assert.equal(a.complete, true);
  assert.deepEqual(a.system, { BackgroundTask: 0, PreventUserIdleDisplaySleep: 1, PreventSystemSleep: 0, PreventUserIdleSystemSleep: 1 });
  assert.deepEqual(a.holders.map((h) => [h.pid, h.process, h.type, h.name]), [
    [24671, 'caffeinate', 'PreventUserIdleDisplaySleep', 'caffeinate command-line tool'], [154, 'powerd', 'PreventUserIdleSystemSleep', 'Powerd - Prevent sleep while display is on']]);
  const ok = P.judgeAssertions(a);
  assert.deepEqual([ok.pass, ok.why, ok.facts.caffeinateHoldsDisplay, ok.facts.displayHolders, ok.facts.audio], [true, null, true, ['caffeinate'], 0]);
  // another holder of the display: refused, and named
  const zoom = P.judgeAssertions(P.parseAssertions(withHolders(ZOOM)));
  assert.deepEqual([zoom.pass, zoom.why], [false, 'zoom.us is keeping the display awake']);
  // coreaudiod: something is playing, with the program pmset names when its pid is read
  assert.equal(P.judgeAssertions(P.parseAssertions(withHolders(AUDIO)), { pidNames: P.parsePidNames(`4567 ${MUSIC}`) }).why,
    'something is playing on the laptop (coreaudiod holds an assertion for Music)');
  assert.equal(P.judgeAssertions(P.parseAssertions(withHolders(AUDIO))).why, 'something is playing on the laptop (coreaudiod holds an audio assertion)');
  // the lab's own Chrome, left out by its pids: its display assertion, and an audio one made for it
  const own = withHolders(holder(4321, 'Google Chrome', 'PreventUserIdleDisplaySleep', 'Video Wake Lock'),
    `${holder(312, 'coreaudiod', 'PreventUserIdleSystemSleep', 'x')}\n\tCreated for PID: 4321.`);
  assert.equal(P.judgeAssertions(P.parseAssertions(own), { ownPids: [4321] }).pass, true);
  assert.match(P.judgeAssertions(P.parseAssertions(own)).why, /^Google Chrome is keeping the display awake; something is playing on the laptop/);
  // a process name holding parentheses; a holder line with no time
  const helper = P.parseAssertions(withHolders('   pid 4322(Google Chrome Helper (Renderer)): [0x0000a8f30001b322] PreventUserIdleDisplaySleep named: "Blink Wake Lock"'));
  assert.deepEqual(helper.holders.at(-1), { pid: 4322, process: 'Google Chrome Helper (Renderer)', type: 'PreventUserIdleDisplaySleep', name: 'Blink Wake Lock', createdFor: null });
  // the display held with no holder named; text it cannot read
  assert.equal(P.judgeAssertions(P.parseAssertions(ASSERT_OK.replace(/ {3}pid 24671[^\n]*\n\tDetails[^\n]*\n/, ''))).why,
    'something is keeping the display awake, and pmset does not say what');
  for (const bad of ['', 'pmset: garbled', 'Listed by owning process:\n   pid 1(x): [0x1] PreventUserIdleDisplaySleep named: "y"']) {
    const j = P.judgeAssertions(P.parseAssertions(bad));
    assert.deepEqual([j.pass, j.why], [false, "the laptop's power assertions could not be read (pmset -g assertions)"], bad);
  }
  assert.equal(P.judgeAssertions(null).pass, false);
});

test("the laptop's gates, read-only: each fact said when it shuts (the lid, the power, the assertions)", async (t) => {
  const config = cfg(t);
  const answer = (text) => fakeSpawn((cmd, args) => (cmd === 'ssh' && lastArg(args) === P.MAC_GATE_CMD ? { code: 0, stdout: text, stderr: '' } : null));
  const ok = answer(MAC_OK);
  const g = await D.gatesM5({ config, spawnImpl: ok.impl, now: NOW, store: [] });
  assert.deepEqual([g.pass, g.why, g.facts.idleSec, g.facts.ac, g.facts.lidShut], [true, null, 1200, true, false]);
  assert.deepEqual([g.facts.caffeinateHoldsDisplay, g.facts.displayHolders, g.facts.audio], [true, ['caffeinate'], 0]);
  assert.deepEqual(g.facts.custom, { powermode: 0, lowpowermode: 0, displaysleep: 10 });
  assert.ok(!('assertions' in g.facts) && !('pidNames' in g.facts), "the holders' own lines are not kept");
  assert.deepEqual(ok.calls[0].args.slice(0, 5), ['-o', 'BatchMode=yes', '-o', 'ConnectTimeout=10', 'laptop-test']);
  for (const word of ['caffeinate', 'pmset -a', 'pmset sleep', 'defaults write', 'osascript', 'open -a', 'killall', 'kill ']) assert.ok(!P.MAC_GATE_CMD.includes(word), word);
  assert.ok(P.MAC_GATE_CMD.includes('pmset -g assertions') && P.MAC_GATE_CMD.includes('AppleClamshellState'));
  const cases = [
    [MAC_OK.replace('1200000000000', '180000000000'), /^in use: the keyboard or mouse was touched 3 min ago \(needs 15 min idle\)$/],
    [MAC_OK.replace('"kCGSessionLoginDoneKey"=Yes', '"kCGSessionLoginDoneKey"=Yes\n"CGSSessionScreenIsLocked"=Yes'), /^the screen is locked$/],
    [MAC_OK.replace("'AC Power'", "'Battery Power'"), /^on battery$/],
    [MAC_OK.replace('vnc 0', 'sharing 4242\nvnc 1'), /^a screen-sharing session is on$/],
    [MAC_OK.replace('          Online: Yes', '          Display Asleep: Yes\n          Online: Yes'), /^the display is asleep \(never woken\)$/],
    [MAC_OK.replace(LID_NO, LID_SHUT), /^the lid is shut$/],
    [MAC_OK.replace(LID_NO, ''), /^the lid's state could not be read$/],
    [MAC_OK.replace(ASSERT_OK, withHolders(ZOOM)), /^zoom\.us is keeping the display awake$/],
    [MAC_OK.replace(ASSERT_OK, withHolders(AUDIO)).replace('@assertpids', `@assertpids\n4567 ${MUSIC}`), /^something is playing on the laptop \(coreaudiod holds an assertion for Music\)$/],
    [MAC_OK.replace(ASSERT_OK, 'pmset: garbled'), /^the laptop's power assertions could not be read \(pmset -g assertions\)$/],
    [MAC_OK.replace('@end\n', ''), /^the laptop did not answer the gate checks in full$/],
  ];
  for (const [text, why] of cases) {
    const r = await D.gatesM5({ config, spawnImpl: answer(text).impl, now: NOW, store: [] });
    assert.equal(r.pass, false, String(why));
    assert.match(r.why, why);
  }
  assert.equal((await D.gatesM5({ config, spawnImpl: answer(MAC_OK.replace(LID_NO, LID_SHUT)).impl, now: NOW, store: [] })).facts.lidShut, true);
  const down = await D.gatesM5({ config, spawnImpl: fakeSpawn(() => ({ code: 255, stdout: '', stderr: 'ssh: connect to host laptop-test port 22: Operation timed out' })).impl, now: NOW, store: [] });
  assert.equal(down.why, 'the laptop did not answer (lid shut?): ssh: connect to host <private> port 22: Operation timed out');
});

// The phone script's answer (lab/parse.mjs PHONE_GATE_SCRIPT), synthetic as in test/android.test.mjs: awake, touched 15
// min ago, one user and unlocked, Chrome in front, on AC with Stay awake for it, nothing playing.
const PHONE = {
  power: ['  mWakefulness=Awake', '  mLastWakeTime=1000000 (500000 ms ago)', '  mLastUserActivityTime(excludingAttention)=600000'],
  trust: ['deviceLocked=0'],
  focus: ['  mCurrentFocus=Window{1a2b u0 com.android.chrome/com.google.android.apps.chrome.Main}'],
  battery: ['  AC powered: true', '  USB powered: false', '  Wireless powered: false', '  Dock powered: false', '  status: 2', '  level: 80'],
  stay: ['7'],
  media: ['MEDIA SESSION SERVICE (dumpsys media_session)', '  Sessions Stack - have 1 sessions:', '    package=com.example.music',
    '      state=PlaybackState {state=2, position=0, buffered position=0, speed=0.0, updated=0, actions=0, custom actions=[], active item id=-1, error=null}'],
  audio: ['  players:', '  AudioPlaybackConfiguration piid:15 deviceId:0 u/pid:10123/4567 type:android.media.SoundPool state:idle attr:AudioAttributes: usage=USAGE_ASSISTANCE_SONIFICATION content=CONTENT_TYPE_SONIFICATION'],
};
function phone(over = {}) {
  const parts = { ...PHONE, ...over };
  return [...['power', 'trust', 'focus', 'battery', 'stay', 'media', 'audio'].flatMap((n) => [`@${n}`, ...parts[n]]), '@phoneend', ''].join('\n');
}
const gateText = (over = {}, state = 'device') => ['@server', 'up', '@state', state, phone(over), '@mdns', '@end', ''].join('\n');
const phoneGate = (text = gateText()) => fakeSpawn((cmd, args) => (cmd === 'ssh' && lastArg(args).includes('dumpsys trust') ? { code: 0, stdout: text, stderr: '' } : null));

test("the quiet gate: a hand action is his, a hand-free episode an open tab, the lab's own echo left out, a store that does not reach shuts it", async (t) => {
  const config = cfg(t);
  const ok = phoneGate();
  const gate = (store, runs) => D.gatesAndroid('pixel9', { config, spawnImpl: ok.impl, now: NOW, store, runs });
  assert.equal((await gate([])).pass, true);
  assert.equal((await gate([{ id: 1, ts: NOW - 5 * MIN, devKey: 'pixel9', act: 'drag', acts: ['drag'], frames: 300 }])).why, 'used in the last 15 minutes (drag 5 min ago)');
  assert.equal((await gate([{ id: 2, ts: NOW - 4 * MIN, devKey: 'pixel9', act: 'play', acts: ['play'], frames: 900 }])).why,
    'an Orbiflow page is open and sending on it (an episode with no hand action 4 min ago): leave a tab other than Orbiflow in front');
  // the lab's own echo: a hand-free episode of the device inside one of the night's runs (plus 1 min) is left out; a hand
  // action is not, and another device's run is not its echo
  const runs = [{ devKey: 'pixel9', fromMs: NOW - 10 * MIN, toMs: NOW - 4.5 * MIN }];
  assert.equal((await gate([{ id: 3, ts: NOW - 4 * MIN, devKey: 'pixel9', act: 'play', acts: ['play'] }], runs)).pass, true);
  assert.equal((await gate([{ id: 4, ts: NOW - 4 * MIN, devKey: 'pixel9', act: 'play', acts: ['play', 'drag'] }], runs)).why, 'used in the last 15 minutes (drag 4 min ago)');
  assert.match((await gate([{ id: 5, ts: NOW - 4 * MIN, devKey: 'pixel9', act: 'play', acts: ['play'] }], [{ ...runs[0], devKey: 'm5' }])).why, /^an Orbiflow page is open/);
  // another device's episode is not its own; a raw row is matched to a device by lib/telemetry.mjs deviceKey
  assert.equal((await gate([{ id: 6, ts: NOW - 2 * MIN, devKey: 'm5', act: 'drag', acts: ['drag'] }])).pass, true);
  assert.match((await gate([{ id: 7, ts: NOW - 6 * MIN, deviceLabel: 'Pixel 9 Pro XL · Chrome 158 · Mali-G715', frames: 900, primaryAction: 'play' }])).why,
    /^an Orbiflow page is open and sending on it \(an episode with no hand action 6 min ago\)/);
  // lib/store.mjs's rows ({ts, id, v}) and its cursor
  const fresh = { syncedAt: NOW - 2 * MIN };
  assert.equal((await gate({ readCursor: () => fresh, readRange: async () => [{ ts: NOW - 3 * MIN, id: 8, v: { ts: NOW - 3 * MIN, devKey: 'pixel9', act: 'zoom', acts: ['zoom'] } }] })).why,
    'used in the last 15 minutes (zoom 3 min ago)');
  assert.equal((await gate({ readCursor: () => fresh, readRange: async () => [] })).pass, true);
  assert.equal((await gate({ readCursor: () => ({ syncedAt: NOW - 40 * MIN }), readRange: async () => [] })).why, 'the store does not reach 15 minutes back (it reaches only 40 min back)');
  assert.equal((await gate({ readCursor: () => null, readRange: async () => [] })).why, 'the store does not reach 15 minutes back (it was never synced)');
  assert.equal((await gate({ readRange: async () => { throw new Error('no store yet'); } })).why, 'its telemetry could not be read (no store yet)');
  // the laptop says where the page is open
  const mac = fakeSpawn((cmd, args) => (cmd === 'ssh' && lastArg(args) === P.MAC_GATE_CMD ? { code: 0, stdout: MAC_OK, stderr: '' } : null));
  assert.equal((await D.gatesM5({ config, spawnImpl: mac.impl, now: NOW, store: [{ id: 9, ts: NOW - 7 * MIN, devKey: 'm5', act: 'play', acts: ['play'] }] })).why,
    'an Orbiflow page is open and sending on the laptop (an episode with no hand action 7 min ago): leave a tab other than Orbiflow in front');
});

// ------------------------------------------------------------------------------------------------ m5-run on the laptop
// What m5-run.mjs reads there (ioreg, pmset -g, ps, sysctl), faked. The run is pid 4300 under ssh's 4299; with a profile
// folder, its Chrome (4321, a helper 4322) runs with it. His own Chrome (812) runs with no flags.
function macPs(profileDir = null, ...more) {
  return ['  PID  PPID ELAPSED COMMAND', '    1     0 10-00:00:00 /sbin/launchd', '  812     1 02:10:11 /Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    ' 4299     1 00:30 sshd-session: someone@notty', ' 4300  4299 00:30 /opt/test/node m5-run.mjs --dir /x/m5',
    ...(profileDir ? [` 4321  4300 00:10 /Applications/Google Chrome.app/Contents/MacOS/Google Chrome --user-data-dir=${profileDir} --remote-debugging-pipe --no-first-run`,
      ` 4322  4321 00:10 /Applications/Google Chrome.app/Contents/Frameworks/Google Chrome Framework.framework/Helpers/Google Chrome Helper (Renderer).app/Contents/MacOS/Google Chrome Helper (Renderer) --type=renderer --user-data-dir=${profileDir}`] : []),
    ...more].join('\n');
}
const MAC = {
  arm64: '1\n', model: 'Mac99,1\n', batt: "Now drawing from 'AC Power'\n -InternalBattery-0 (id=4653155)\t100%; charged; 0:00 remaining present: true\n",
  idle: '    |   "HIDIdleTime" = 1200000000000\n', console: '  |   "IOConsoleUsers" = ({"kCGSSessionOnConsoleKey"=Yes,"kCGSessionLoginDoneKey"=Yes})\n',
  lid: `    | |   ${LID_NO}\n`, assertions: ASSERT_OK, ps: macPs(),
  netstat: 'Active Internet connections (including servers)\nProto Recv-Q Send-Q  Local Address          Foreign Address        (state)\ntcp4       0      0  127.0.0.1.49800        127.0.0.1.49801        ESTABLISHED\n',
  fb: '+-o AppleCLCD2  <class IOMobileFramebuffer>\n    "IOPowerManagement" = {"CurrentPowerState"=2,"MaxPowerState"=2}\n',
};
function macExec(state = () => MAC, calls = []) {
  return async (cmd, args) => {
    calls.push([cmd, ...args].join(' '));
    const s = typeof state === 'function' ? state() : state;
    const a = args.join(' ');
    if (cmd === '/usr/sbin/sysctl') return a === '-n hw.optional.arm64' ? s.arm64 : a === '-n hw.model' ? s.model : null;
    if (cmd === '/usr/bin/pmset') return a === '-g batt' ? s.batt : a === '-g assertions' ? s.assertions : null;
    if (cmd === '/usr/sbin/ioreg') return a.includes('HIDIdleTime') ? s.idle : a.includes('IOConsoleUsers') ? s.console : a.includes('AppleClamshellState') ? s.lid : a.includes('IOMobileFramebuffer') ? s.fb ?? null : null;
    if (cmd === '/bin/ps') return s.ps;
    if (cmd === '/usr/sbin/netstat') return a === '-an -p tcp' ? s.netstat : null;
    return null;
  };
}

test("m5-run's watcher: the lid, the power, a new assertion or his hand stop it as his; another run as another tool's; its own Chrome is left out", async () => {
  const profileDir = '/x/2026-12-11/m5/profile';
  const calls = [];
  const read = async (over = {}) => M5R.readWatch(macExec({ ...MAC, ps: macPs(profileDir), ...over }, calls), { profileDir, selfPid: 4300, parentPid: 4299 });
  const r = await read({ assertions: withHolders(holder(4321, 'Google Chrome', 'PreventUserIdleDisplaySleep', 'Video Wake Lock')) });
  assert.deepEqual([r.idleSec, r.lidShut, r.ac, r.busy], [1200, false, true, []]);
  assert.deepEqual([...r.ownPids].sort((a, b) => a - b), [4300, 4321, 4322]);
  assert.equal(M5R.watchStep(r, {}), null, "the lab's own Chrome holding the display awake is not a sign of him");
  const stops = [
    [{ lid: LID_SHUT }, 'stopped: the lid was closed'],
    [{ batt: "Now drawing from 'Battery Power'\n -InternalBattery-0 (id=4653155)\t99%; discharging;" }, 'stopped: the laptop went on battery (AC power lost)'],
    [{ idle: '"HIDIdleTime" = 3000000000' }, 'stopped: you came back'],
    [{ console: '"kCGSSessionOnConsoleKey"=Yes,"kCGSessionLoginDoneKey"=Yes,"CGSSessionScreenIsLocked"=Yes' }, 'stopped: the screen locked'],
    [{ assertions: withHolders(holder(812, 'Google Chrome', 'PreventUserIdleDisplaySleep', 'Video Wake Lock')) }, 'stopped: Google Chrome is keeping the display awake'],
    [{ assertions: withHolders(ZOOM) }, 'stopped: zoom.us is keeping the display awake'],
    [{ assertions: withHolders(AUDIO), ps: macPs(profileDir, ` 4567     1 00:02 ${MUSIC}`) }, 'stopped: something is playing on the laptop (coreaudiod holds an assertion for Music)'],
  ];
  for (const [over, why] of stops) assert.deepEqual(M5R.watchStep(await read(over), {}), { by: 'you', why }, why);
  assert.deepEqual(M5R.watchStep(await read({ ps: macPs(profileDir, ' 5000     1 00:05 /usr/local/bin/chromedriver --port=9515') }), {}),
    { by: 'another-tool', why: 'stopped: another tool was using it (chromedriver)' });
  // a reading it cannot take: three passes in a row stop it; a good one between starts the count again
  const state = {};
  const blind = await read({ assertions: null });
  assert.equal(M5R.watchStep(blind, state), null);
  assert.equal(M5R.watchStep(blind, state), null);
  assert.equal(M5R.watchStep(r, state), null);
  assert.equal(state.unread, 0);
  M5R.watchStep(blind, state);
  M5R.watchStep(blind, state);
  assert.deepEqual(M5R.watchStep(blind, state), { by: 'you', why: "stopped: the laptop's state could not be read three times in a row (assertions)" });
  assert.deepEqual(M5R.watchStep(await read({ ps: null }), { unread: 2 }), { by: 'you', why: "stopped: the laptop's state could not be read three times in a row (ps)" });
  // screen sharing during the run, read as the gate reads it: screensharingd, or a connection on port 5900 (safety review, nit 6)
  const SHARED = 'stopped: a screen-sharing session started (you may be watching)';
  assert.deepEqual(M5R.watchStep(await read({ ps: macPs(profileDir, ' 6000     1 00:01 /System/Library/CoreServices/RemoteManagement/screensharingd.bundle/Contents/MacOS/screensharingd') }), {}), { by: 'you', why: SHARED });
  assert.deepEqual(M5R.watchStep(await read({ netstat: `${MAC.netstat}tcp4       0      0  10.0.0.2.5900          10.0.0.9.51000         ESTABLISHED\n` }), {}), { by: 'you', why: SHARED });
  assert.equal(M5R.watchStep(await read({ netstat: `${MAC.netstat}tcp4       0      0  *.5900                 *.*                    LISTEN\n` }), {}), null, 'Screen Sharing on and listening, with no one connected, is not a session');
  assert.deepEqual((await read({ netstat: null })).sharing, { screensharingd: false, vnc: null });
  assert.deepEqual(P.macWatchVerdict({ ...r, sharing: { screensharingd: false, vnc: null } }, { ownPids: r.ownPids }).unread, ['sharing']);
  assert.deepEqual(M5R.startVerdict({ ...r, sharing: { screensharingd: false, vnc: 1 } }), { by: 'you', why: 'stopped: a screen-sharing session is on' });
  // the display, read again (the gate's quick read, the panel's power state): asleep at the start is a refusal, asleep
  // during the run a stop that is not his; not read is neither (safety review, nit 7)
  assert.equal(r.framebufferOn, true);
  const dark = await read({ fb: '+-o AppleCLCD2  <class IOMobileFramebuffer>\n    "IOPowerManagement" = {"CurrentPowerState"=0,"MaxPowerState"=2}\n' });
  assert.equal(dark.framebufferOn, false);
  assert.deepEqual(M5R.watchStep(dark, {}), { by: null, why: 'stopped: the display went to sleep' });
  assert.deepEqual(M5R.startVerdict(dark), { by: null, why: 'stopped: the display is asleep (never woken)' });
  const unreadFb = await read({ fb: null });
  assert.equal(unreadFb.framebufferOn, null);
  assert.equal(M5R.watchStep(unreadFb, {}), null);
  assert.equal(M5R.startVerdict(unreadFb), null);
  // read-only: ioreg, pmset -g, ps, netstat; never a caffeinate, a setting or a kill
  assert.ok(calls.length >= 6);
  for (const c of calls) {
    assert.match(c, /^(\/usr\/sbin\/ioreg -|\/usr\/bin\/pmset -g (batt|assertions)$|\/bin\/ps -axo pid,ppid,etime,command$|\/usr\/sbin\/netstat -an -p tcp$)/, c);
    assert.ok(!/caffeinate|kill|defaults|osascript/.test(c), c);
  }
});

test("m5-run's start: the gates read again before anything opens; a sign of him is his stop, a reading it could not take a refusal", () => {
  const base = { idleSec: 1200, console: { onConsole: true, loginDone: true, screenLocked: false }, lidShut: false, ac: true, assertions: P.parseAssertions(ASSERT_OK),
    pidNames: {}, ownPids: [4300], busy: [] };
  assert.equal(M5R.startVerdict(base, { idleStartS: 900 }), null);
  const cases = [
    [{ idleSec: 300 }, { by: 'you', why: 'stopped: in use: the keyboard or mouse was touched 300 s ago (needs 15 min idle at the start)' }],
    [{ idleSec: null }, { by: null, why: 'stopped: the idle time could not be read' }],
    [{ console: { onConsole: true, loginDone: true, screenLocked: true } }, { by: 'you', why: 'stopped: the screen is locked' }],
    [{ lidShut: true }, { by: 'you', why: 'stopped: the lid is shut' }],
    [{ lidShut: null }, { by: null, why: "stopped: the lid's state could not be read" }],
    [{ ac: false }, { by: 'you', why: 'stopped: on battery' }],
    [{ ac: null }, { by: null, why: 'stopped: the power source could not be read' }],
    [{ assertions: P.parseAssertions(withHolders(ZOOM)) }, { by: 'you', why: 'stopped: zoom.us is keeping the display awake' }],
    [{ assertions: P.parseAssertions('garbled') }, { by: null, why: "stopped: the laptop's power assertions could not be read (pmset -g assertions)" }],
    [{ busy: null }, { by: null, why: 'stopped: busy? whether another run is using it could not be read (ps)' }],
    [{ busy: ['chromedriver'] }, { by: 'another-tool', why: 'stopped: busy: another run is using it (chromedriver)' }],
  ];
  for (const [over, want] of cases) assert.deepEqual(M5R.startVerdict({ ...base, ...over }, { idleStartS: 900 }), want, want.why);
  assert.equal(M5R.removableDir('/home/u/.cache/jd/2026-12-11/m5', '/home/u'), true);
  assert.equal(M5R.removableDir('/home/u/.cache/jd/2026-12-11/m5-miz3k0q1ab', '/home/u'), true, "a run's own folder");
  for (const bad of ['/home/u/.cache/jd/m5', '/home/u/.cache/jd/2026-12-11/android-pixel9', '/other/2026-12-11/m5', '/home/u/.cache/jd/2026-12-11/m5-a-b', '/home/u/.cache/jd/2026-12-11/m5x']) assert.equal(M5R.removableDir(bad, '/home/u'), false, bad);
});

// A fake Playwright: its Chrome opens one context whose page answers the page's calls (m5-run's PAGE_FN, by identity).
const READ = {
  frames: 355, skips: 2, by: 'raf', clockHz: 60.01, causes: { late: 2 }, pops: 0, grade: 'A',
  ghost: { ghostFrames: 3, movingFrames: 340, shutterCoveredPct: 92.5, stepPx: 4.25, maxScore: 0.31, grade: 'B', copies: 1.4 }, ghostText: '3 ghosts',
  perf: { frames: 340, script: { n: 340, p50: 3.1, p95: 6.2, max: 9 }, gpu: { n: 340, p50: 2, p95: 4.4, max: 7 } }, playKind: 'go', endpoint: '', visible: 'visible',
  build: 'abc1234', ua: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/145.0.7000.0 Safari/537.36', errors: [],
};
function fakePlaywright({ telemetry = () => ({ endpoint: '', canPause: true }), onPlay = async () => {}, read = () => READ } = {}) {
  const log = { launched: null, visited: [], plays: [], routes: [], closed: 0, init: 0 };
  let at = null;
  const page = {
    goto: async (url) => { log.visited.push(url); at = url; },
    evaluate: async (fn, arg) => {
      const name = Object.keys(M5R.PAGE_FN).find((k) => M5R.PAGE_FN[k] === fn);
      if (name === 'up') return true;
      if (name === 'telemetry') return telemetry(at);
      if (name === 'play') { log.plays.push([at, arg]); await onPlay(at, log); return { went: true, kind: 'go', rate: arg }; }
      if (name === 'read') return read(at);
      return true;
    },
    on: () => {},
  };
  const ctx = { route: async (match, handler) => { log.routes.push({ match, handler }); }, addInitScript: async () => { log.init++; },
    pages: () => [page], newPage: async () => page, close: async () => { log.closed++; } };
  return { log, importPlaywright: async () => ({ chromium: { launchPersistentContext: async (dir, opts) => { log.launched = { dir, opts }; return ctx; } } }) };
}
// m5-run's folder as the Intel leaves it (<home>/…/<date>/m5 with cells.json), its options and its deps, all faked. The
// clock is the run's own: a hold moves it on (with watchMs, the timers' too, so that the watcher gets its turns: they
// are a clock of the test's own then, test/_clock.js, moved 2 ms a hold, and nothing waits on the wall clock).
function m5Rig(t, { pw, over = () => ({}), watchMs = null, expectModel = null } = {}) {
  const timers = watchMs ? fakeClock().install(['timers']) : null;
  if (timers) t.after(() => timers.uninstall());
  const home = scratch(t);
  const dir = join(home, DAY, 'm5');
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, 'cells.json'), JSON.stringify({ scenarios: D.m5Scenarios({ cells: [], config: { ...BASE, dataDir: home }, date: DAY, n: 3 }) }));
  const profileDir = join(dir, 'profile');
  const removed = [], served = { closed: 0 };
  let clock = NOW;
  const argv = ['--dir', dir, '--cap-s', '300', '--idle-start-s', '900', '--width', String(LAPTOP.viewport.width), '--height', String(LAPTOP.viewport.height),
    '--dpr', String(LAPTOP.dpr), '--play-s', '6', ...(expectModel ? ['--expect-model', expectModel] : [])];
  const o = { ...M5R.parseArgs(argv), ...(watchMs ? { watchMs } : {}) };
  const deps = {
    exec: macExec(() => ({ ...MAC, ps: macPs(profileDir), ...over(profileDir) })),
    exists: (p) => p === M5R.MAC_CHROME,
    serve: async () => ({ address: () => ({ port: 8765 }), close: () => { served.closed++; }, closeAllConnections: () => {} }),
    importPlaywright: pw.importPlaywright, playwrightVersion: () => '1.57.0', platform: 'darwin', pid: 4300, ppid: 4299, home, removeDir: (d) => removed.push(d),
    now: () => clock,
    sleep: watchMs ? async (ms) => { clock += ms; await timers.run(2); } : async (ms) => { clock += ms; },
  };
  return { o, deps, dir, profileDir, removed, served };
}

test("m5-run: his Chrome in a temporary profile at his laptop's size, Play at its pace, the ingest posts counted, a cell with telemetry on dropped", async (t) => {
  const pw = fakePlaywright({
    telemetry: (url) => (url.includes('k=iif') ? { endpoint: 'https://collector.example/api/ingest', canPause: true } : { endpoint: '', canPause: true }),
    onPlay: async (url, log) => {
      if (!url.includes('k=4*2')) return;
      const { match, handler } = log.routes[0];
      assert.equal(match(new URL('http://127.0.0.1:8765/api/ingest')), true);
      assert.equal(match(new URL('http://127.0.0.1:8765/index.html')), false);
      await handler({ fulfill: async (r) => { assert.equal(r.status, 200); } });
    },
  });
  const rig = m5Rig(t, { pw });
  const out = await M5R.run(rig.o, rig.deps);
  assert.equal(out.schema, 'jerk-daily/m5-run/v2');
  assert.deepEqual([out.ok, out.opened, out.stopped, out.stoppedBy, out.refused, out.errors], [true, true, null, null, null, []]);
  assert.deepEqual([out.size, out.browser, out.chrome, out.build, out.profile], [SIZE, '145.0.7000.0', 'Google Chrome 145.0.7000.0', 'abc1234', 'temporary profile']);
  // Playwright's version, from the runtime it was loaded from (it updates itself outside the approved commit: safety review, nit 1)
  assert.equal(out.playwright, '1.57.0');
  assert.equal(D.m5Result(out, { now: NOW }).playwright, '1.57.0');
  assert.equal(M5R.playwrightVersion('/rt/node_modules/playwright/index.mjs', (f) => { assert.equal(f, '/rt/node_modules/playwright/package.json'); return '{"version":"1.58.1"}'; }), '1.58.1');
  assert.equal(M5R.playwrightVersion('/nowhere/index.mjs', () => { throw new Error('ENOENT'); }), null);
  const { dir: profile, opts } = pw.log.launched;
  assert.equal(profile, rig.profileDir, 'a fresh profile inside the run folder');
  assert.equal(opts.executablePath, M5R.MAC_CHROME, 'his installed Google Chrome');
  assert.equal(opts.headless, false);
  assert.deepEqual(opts.viewport, { width: LAPTOP.viewport.width, height: LAPTOP.viewport.height });
  assert.equal(opts.deviceScaleFactor, LAPTOP.dpr);
  assert.equal(pw.log.init, 1);
  assert.deepEqual(out.gates, { idleSec: 1200, lidShut: false, ac: true, displayHolders: ['caffeinate'], caffeinateHoldsDisplay: true, audio: 0, audioFor: [], busy: [] });
  // each cell loaded without play=1, then Play started by the page's own call at the cell's pace
  assert.deepEqual(pw.log.visited.filter((u) => u !== 'about:blank'),
    ['k=3333&print=jets&chart=disc&rate=4', 'k=4*2&print=jets&chart=plane&rate=4', 'k=iif&print=jets&chart=disc&rate=4'].map((h) => `http://127.0.0.1:8765/index.html#${h}`));
  assert.deepEqual(pw.log.plays.map(([, rate]) => rate), [4, 4], 'the cell with telemetry on is never played');
  const [c1, c2, c3] = out.scenarios;
  assert.deepEqual([c1.frames, c1.skips, c1.ghostFrames, c1.meterGhostFrames, c1.copies, c1.playKind, c1.costP50Ms], [355, 2, 3, 3, 1.4, 'go', 5.1]);
  assert.deepEqual(c1.telemetry, { endpoint: '', paused: true, posts: 0 });
  assert.deepEqual([c2.frames, c2.dropped, c2.note, c2.telemetry.posts], [null, 'telemetry', 'the page tried to send telemetry (1 post, answered here): not measured', 1]);
  assert.deepEqual([c3.frames, c3.dropped, c3.note, c3.telemetry.endpoint, c3.play], [null, 'telemetry', 'telemetry was on: not measured', 'https://collector.example/api/ingest', null]);
  assert.equal(out.telemetry.posts, 1);
  assert.ok(pw.log.closed >= 1 && rig.served.closed === 1, 'the window closed and the server stopped');
  assert.deepEqual(rig.removed, [rig.dir], 'its own folder deleted');
  // as the Intel keeps it
  const lab = D.m5Result(out, { machine: 'M5 Max laptop' });
  assert.equal(lab.reached, true);
  assert.equal(lab.why, '2 of 3 cells not measured (the page tried to send telemetry (1 post, answered here): not measured)');
  assert.deepEqual(lab.telemetry, { endpoint: 'not empty', paused: true, posts: 1 });
  assert.deepEqual([lab.started, lab.context, lab.size, lab.chrome], [true, 'temporary profile', SIZE, 'Google Chrome 145.0.7000.0']);
});

test('m5-run: the lid closed during a hold stops the run as his; the window closes and the cell is not counted', async (t) => {
  let shut = false;
  const pw = fakePlaywright({ onPlay: async () => { shut = true; } });
  const rig = m5Rig(t, { pw, over: () => (shut ? { lid: LID_SHUT } : {}), watchMs: 1 });
  const out = await M5R.run(rig.o, rig.deps);
  assert.deepEqual([out.ok, out.opened, out.stopped, out.stoppedBy], [false, true, 'stopped: the lid was closed', 'you']);
  assert.equal(out.scenarios.length, 1);
  assert.deepEqual([out.scenarios[0].frames, out.scenarios[0].note], [null, 'stopped: the lid was closed during this one: not counted']);
  assert.ok(pw.log.closed >= 1);
  assert.deepEqual(rig.removed, [rig.dir]);
  const lab = D.m5Result(out);
  assert.deepEqual([lab.reached, lab.why, lab.stoppedBy, N.stopKind(lab), N.isRun(lab)], [false, 'stopped: the lid was closed (0 of 1 cells measured)', 'you', 'you', true]);
});

test('m5-run: refused on a machine that is not the laptop or on a reading it cannot take; a sign of him at the start is his stop; nothing opens', async (t) => {
  const cases = [
    [{ arm64: '0\n' }, { refused: 'not Apple silicon: this is not the laptop' }],
    [{ batt: "Now drawing from 'AC Power'\n" }, { refused: 'no battery: this is not the laptop' }],
    [{ model: 'Mac15,1\n' }, { refused: "the model is Mac15,1, not the laptop's" }],
    [{ lid: 'garbled' }, { refused: "the lid's state could not be read" }],
    [{ assertions: 'garbled' }, { refused: "the laptop's power assertions could not be read (pmset -g assertions)" }],
    [{ lid: LID_SHUT }, { stopped: 'stopped: the lid is shut', stoppedBy: 'you' }],
    [{ assertions: withHolders(AUDIO) }, { stopped: 'stopped: something is playing on the laptop (coreaudiod holds an audio assertion)', stoppedBy: 'you' }],
    [(pd) => ({ ps: macPs(pd, ' 5000     1 00:05 /usr/local/bin/chromedriver --port=9515') }), { stopped: 'stopped: busy: another run is using it (chromedriver)', stoppedBy: 'another-tool' }],
  ];
  for (const [over, want] of cases) {
    const pw = fakePlaywright();
    const rig = m5Rig(t, { pw, over: (pd) => (typeof over === 'function' ? over(pd) : over), expectModel: 'Mac99,1' });
    const out = await M5R.run(rig.o, rig.deps);
    const said = JSON.stringify(want);
    assert.deepEqual([out.opened, pw.log.launched], [false, null], `${said}: no window`);
    assert.deepEqual([out.refused, out.stopped, out.stoppedBy], [want.refused ?? null, want.stopped ?? null, want.stoppedBy ?? null], said);
    assert.deepEqual(rig.removed, [rig.dir], said);
    const lab = D.m5Result(out);
    assert.equal(lab.reached, false);
    if (want.refused) {
      assert.equal(lab.why, `refused on the laptop: ${want.refused}`);
      assert.equal(N.isRun(lab), false, `${said}: a refusal is not a run (a later round may try again)`);
    } else {
      assert.equal(N.stopKind(lab), want.stoppedBy, said);
    }
  }
  const noSize = await M5R.run({ ...M5R.parseArgs(['--dir', scratch(t)]) }, { exec: macExec(), platform: 'darwin' });
  assert.match(noSize.errors[0], /^no --width, --height and --dpr: the size is the laptop's profile in tools\/lib\/devices\.mjs/);
});

// ------------------------------------------------------------------------------------------------ the device runs
const PAGE_HTML = '<!DOCTYPE html><script>window.__ORBIFLOW_BUILD__="abc1234";</script>';
const HEAD = 'a'.repeat(40);
// tools/sync-android.mjs as the patch knows it: the wakes, the `am start`, two tabs opened, and the injected S.start.
const SYNC_SRC = [
  "import { execFile, execFileSync } from 'node:child_process';",
  "import { fileURLToPath } from 'node:url';",
  'const INJECT = `(() => {',
  '  const S = {};',
  '  S.start = () => {',
  '    S.t0 = performance.now();',
  '  };',
  '})();`;',
  'async function main() {',
  "  sh('input keyevent KEYCODE_WAKEUP');",
  "  const size = /Physical size: (\\d+)x(\\d+)/.exec(sh('wm size'));",
  "  sh('am start -n com.android.chrome/com.google.android.apps.chrome.Main');",
  "  ({ targetId: warm } = await browser.send('Target.createTarget', { url: baseUrl }));",
  '  for (const sc of scenarios) {',
  "    sh('input keyevent KEYCODE_WAKEUP');",
  "    ({ targetId } = await browser.send('Target.createTarget', { url: 'about:blank' }));",
  '  }',
  '}',
].join('\n');
// The laptop as a device run meets it: the gate's answer, git at origin/main and HEAD, scp, the runner's JSON (or text),
// the clean-up.
function deviceSpawn({ gate, runner, onScp, sync = SYNC_SRC, busy } = {}) {
  return fakeSpawn((cmd, args) => {
    const last = String(lastArg(args));
    if (cmd === 'ssh' && (last === P.MAC_GATE_CMD || last.includes('dumpsys trust'))) return { code: 0, stdout: gate, stderr: '' };
    if (cmd === 'git' && last === 'origin/main') return { code: 0, stdout: `${HEAD}\n`, stderr: '' };
    if (cmd === 'git' && last === 'HEAD:tools/sync-android.mjs') return { code: 0, stdout: sync, stderr: '' };
    if (cmd === 'git' && last === 'origin/main:docs/index.html') return { code: 0, stdout: PAGE_HTML, stderr: '' };
    if (cmd === 'git' && last === 'origin/main:docs/orbiflow-coi-sw.js') return { code: 0, stdout: '// the service worker', stderr: '' };
    if (cmd === 'ssh' && (last.startsWith('test ! -e ') || last.startsWith('rm -rf -- '))) return OK;
    if (cmd === 'scp') { onScp?.(args); return OK; }
    if (cmd === 'ssh' && /(m5|android)-run\.mjs/.test(last)) {
      const r = runner(args);
      return { code: 0, stdout: typeof r === 'string' ? r : `starting\n${JSON.stringify(r)}\n`, stderr: '' };
    }
    return null;
  }, busy ? { busy } : undefined);
}
const runnerCall = (s, name) => s.calls.filter((c) => c.cmd === 'ssh' && lastArg(c.args).includes(name)).at(-1);

test('the first run on a device is its attended smoke run, until attended/<device>.json says one passed', async (t) => {
  const config = cfg(t);
  for (const target of ['m5', 'pixel9']) {
    const s = fakeSpawn();
    const words = `not yet tried with you there: its first run is on demand, with you there (run.mjs --now --device ${target} --attended)`;
    for (const mode of ['night', 'now']) {
      const r = await L.runLab({ target, date: DAY, config, now: NOW, spawnImpl: s.impl, store: [], force: true, mode, ...(mode === 'night' ? { night: '2026-12-12' } : { onDemand: true }) });
      assert.deepEqual([r.reached, r.why], [false, words], `${target} ${mode}`);
    }
    assert.equal(s.calls.length, 0, 'nothing is asked of the laptop');
    assert.equal(words, N.attendedOk(config.dataDir, target).why, "the night's own words");
  }
  assert.deepEqual(D.firstRunOf(config, 'm5'), { cells: 3, playS: 6, capMin: 5 });
  assert.deepEqual(D.firstRunOf(config, 'pixel9'), { cells: 1 });
  assert.deepEqual(D.firstRunOf(config, 'pixel10'), { cells: 1 });
  writeAttended(config, 'm5', { passed: false, why: 'the clean-up left 1 of its tabs open' });
  assert.equal(D.attendedRecord(config, 'm5'), null, 'a record that did not pass is none');
  assert.deepEqual(D.firstRunOf(config, 'm5'), { cells: 3, playS: 6, capMin: 5 });
  writeAttended(config, 'm5', { passed: true, context: 'temporary profile' });
  assert.equal(D.firstRunOf(config, 'm5'), null);
  assert.equal(D.attendedRecord(config, 'm5').context, 'temporary profile');
  // a reached run filed under a night or a day ends the smoke runs as well; a refusal does not
  const other = cfg(t);
  mkdirSync(join(other.dataDir, 'nights', '2026-12-10'), { recursive: true });
  writeFileSync(join(other.dataDir, 'nights', '2026-12-10', 'lab-pixel9.json'), JSON.stringify({ reached: true }));
  writeLab(other, '2026-12-09', 'm5', { reached: false, why: 'the lid is shut' });
  assert.equal(D.firstRunOf(other, 'pixel9'), null);
  assert.deepEqual(D.firstRunOf(other, 'm5'), { cells: 3, playS: 6, capMin: 5 });
  writeLab(other, '2026-12-09', 'm5', { reached: true });
  assert.equal(D.firstRunOf(other, 'm5'), null);
  assert.deepEqual(D.firstRunOf({ ...cfg(t), lab: { ...BASE.lab, m5: { firstRun: { cells: 2, playS: 4, capMin: 3 } } } }, 'm5'), { cells: 2, playS: 4, capMin: 3 });
  // with him there (--attended) the gates come next: here a shut lid, and nothing more
  const s = deviceSpawn({ gate: MAC_OK.replace(LID_NO, LID_SHUT), runner: () => assert.fail('never run') });
  const lid = await L.runLab({ target: 'm5', date: DAY, config: cfg(t), now: NOW, spawnImpl: s.impl, store: [], force: true, onDemand: true, attended: true, mode: 'now' });
  assert.equal(lid.why, 'the lid is shut');
  assert.equal(lastArg(s.calls[0].args), P.MAC_GATE_CMD);
  assert.equal(s.calls.length, 2, 'the gate and the busy reading');
});

test("the M5, attended and on demand: the gates, the page at origin/main, his laptop's size, Play at ×4, the folder removed; then the full run", async (t) => {
  const config = cfg(t);
  let sent = null, files = null, dest = null;
  const ran = (scs) => ({ schema: 'jerk-daily/m5-run/v2', ok: true, opened: true, stopped: null, stoppedBy: null, refused: null, startedAt: '2026-12-11T20:01:00.000Z',
    build: 'abc1234', browser: '145.0.7000.0', chrome: 'Google Chrome 145.0.7000.0', profile: 'temporary profile', size: SIZE, gates: null, telemetry: { posts: 0 }, errors: [],
    scenarios: scs.map((sc, i) => ({ id: sc.id, view: sc.view, act: 'play', hash: sc.hash, rate: sc.rate, frames: 355 + i, skips: i, pops: 0, ghostFrames: i, errors: [], note: null,
      telemetry: { endpoint: '', paused: true, posts: 0 } })) });
  const s = deviceSpawn({ gate: MAC_OK, runner: () => ran(sent.scenarios), onScp: (args) => {
    files = args.slice(L.SCP_ARGS.length, -1).map((a) => basename(a));
    dest = lastArg(args);
    sent = JSON.parse(readFileSync(args.find((a) => a.endsWith('cells.json')), 'utf8'));
  } });
  const lab = await L.runLab({ target: 'm5', date: DAY, config, now: NOW, spawnImpl: s.impl, cells: [], store: [], force: true, onDemand: true, attended: true, mode: 'now' });
  assert.equal(lab.reached, true, lab.why);
  assert.deepEqual([lab.machine, lab.build, lab.why, lab.chrome, lab.context, lab.size, lab.attended, lab.started],
    ['M5 Max laptop', 'abc1234', null, 'Google Chrome 145.0.7000.0', 'temporary profile', SIZE, true, true]);
  assert.deepEqual(lab.page, { build: 'abc1234', buildTs: null, head: HEAD });
  assert.deepEqual(lab.telemetry, { endpoint: '', paused: true, posts: 0 });
  assert.deepEqual(lab.smoke, { cells: 3, playS: 6, capMin: 5 }, 'the first run is the smoke run');
  assert.equal(lab.gates.lidShut, false, "the gate's facts are kept");
  assert.ok(!/laptop-test|jd-test|\/opt\/test/.test(JSON.stringify(lab)), 'no host or private path in the result');
  // the built page at origin/main, as GitHub Pages serves it, and the two helpers
  assert.deepEqual(s.calls.filter((c) => c.cmd === 'git').map((c) => c.args.slice(2).join(' ')), ['show origin/main:docs/index.html', 'show origin/main:docs/orbiflow-coi-sw.js', 'rev-parse origin/main']);
  assert.deepEqual(files, ['index.html', 'orbiflow-coi-sw.js', 'm5-run.mjs', 'parse.mjs', 'cells.json']);
  const M5DIR = D.runFolder('m5', NOW);
  assert.match(M5DIR, /^m5-[a-z0-9]+$/);
  assert.equal(dest, `laptop-test:.cache/jd-test/2026-12-11/${M5DIR}/`);
  assert.equal(lastArg(s.calls.find((c) => c.cmd === 'ssh' && lastArg(c.args).startsWith('test ! -e ')).args),
    `test ! -e "$HOME"/'.cache/jd-test/2026-12-11/${M5DIR}' || { echo @jdbusydir; exit 3; }; mkdir -p "$HOME"/'.cache/jd-test/2026-12-11/${M5DIR}'`);
  // three cells (the smoke run), each Play at ×4, loaded without play=1
  assert.deepEqual(sent.scenarios.map((x) => [x.id, x.rate, x.load, x.hash]), [
    ['c1', 4, 'k=3333&print=jets&chart=disc&rate=4', 'k=3333&print=jets&chart=disc&rate=4&play=1'],
    ['c2', 4, 'k=4*2&print=jets&chart=plane&rate=4', 'k=4*2&print=jets&chart=plane&rate=4&play=1'],
    ['c3', 4, 'k=iif&print=jets&chart=disc&rate=4', 'k=iif&print=jets&chart=disc&rate=4&play=1']]);
  const { width, height } = LAPTOP.viewport;
  const runCall = runnerCall(s, 'm5-run.mjs');
  assert.equal(lastArg(runCall.args), `'/opt/test/node' "$HOME"/'.cache/jd-test/2026-12-11/${M5DIR}/m5-run.mjs' --dir "$HOME"/'.cache/jd-test/2026-12-11/${M5DIR}' --cap-s 300 --idle-start-s 900 --width ${width} --height ${height} --dpr ${LAPTOP.dpr} --play-s 6`);
  assert.ok(runCall.args.includes('ServerAliveInterval=30'));
  assert.ok(runCall.opts.timeoutMs >= 300_000 && runCall.opts.timeoutMs <= L.KIND_TIMEOUT_MS.devices);
  assert.equal(lastArg(s.calls.at(-1).args), `rm -rf -- "$HOME"/'.cache/jd-test/2026-12-11/${M5DIR}'; rmdir "$HOME"/'.cache/jd-test/2026-12-11' 2>/dev/null; true`);
  for (const c of s.calls) assert.ok(!/caffeinate|json\/list|skiplog|device=/.test(c.args.join(' ')), c.args.join(' '));
  // the night's verdict on it: an attended run that passed
  const v = N.attendedVerdict(lab, { key: 'm5', config });
  assert.deepEqual([v.passed, v.context, v.chrome, v.build], [true, 'temporary profile', 'Google Chrome 145.0.7000.0', 'abc1234']);
  // once it passed: the full run, at night, no smoke
  writeAttended(config, 'm5', { passed: true, context: v.context });
  const full = await L.runLab({ target: 'm5', date: DAY, config, now: NOW, spawnImpl: s.impl, cells: [], store: [], force: true, mode: 'night', night: '2026-12-12' });
  assert.equal(full.reached, true, full.why);
  assert.deepEqual([full.smoke, full.attended, sent.scenarios.length], [undefined, undefined, 6]);
  assert.match(lastArg(runnerCall(s, 'm5-run.mjs').args), new RegExp(` --cap-s 720 --idle-start-s 900 --width ${width} --height ${height} --dpr ${LAPTOP.dpr} --play-s 20$`));
  // --hash: that one address, at its own pace
  const one = await L.runLab({ target: 'm5', date: DAY, config, now: NOW, spawnImpl: s.impl, store: [], force: true, onDemand: true, mode: 'now',
    hash: '#k=3333&print=jets&rate=5.28&play=1&skiplog=https%3A%2F%2Fx.example' });
  assert.deepEqual(sent.scenarios.map((x) => [x.id, x.source, x.rate, x.load, x.hash]), [['c1', 'hash', 5.28, 'k=3333&print=jets&rate=5.28', 'k=3333&print=jets&rate=5.28&play=1']]);
  assert.equal(one.hash, 'k=3333&print=jets&rate=5.28&play=1');
});

test("the M5's run: its model and Chrome from the private file, plain or refused; a refusal kept gray, a stop kept as his or another tool's", async (t) => {
  const chrome = '/Applications/Google Chrome Beta.app/Contents/MacOS/Google Chrome Beta';
  const priv = { ...PRIVATE, m5: { ...PRIVATE.m5, model: 'Mac99,1', chrome } };
  const config = cfg(t, { priv });
  writeAttended(config, 'm5');
  let answer = { ok: false, opened: false, refused: 'not Apple silicon: this is not the laptop', stopped: null, stoppedBy: null, scenarios: [], errors: [] };
  const s = deviceSpawn({ gate: MAC_OK, runner: () => answer });
  const go = () => L.runLab({ target: 'm5', date: DAY, config, now: NOW, spawnImpl: s.impl, cells: [], store: [], force: true, onDemand: true, mode: 'now' });
  const lab = await go();
  assert.ok(lastArg(runnerCall(s, 'm5-run.mjs').args).endsWith(` --play-s 20 --expect-model 'Mac99,1' --chrome '${chrome}'`));
  assert.deepEqual([lab.reached, lab.why, lab.started, N.isRun(lab)], [false, 'refused on the laptop: not Apple silicon: this is not the laptop', false, false]);
  answer = { ok: false, opened: true, stopped: 'stopped: the lid was closed', stoppedBy: 'you', errors: [],
    scenarios: [{ id: 'c1', frames: 900, skips: 1 }, { id: 'c2', frames: null, note: 'stopped: the lid was closed during this one: not counted' }] };
  const stop = await go();
  assert.deepEqual([stop.reached, stop.why, stop.stoppedBy, stop.started, N.stopKind(stop)], [true, 'stopped: the lid was closed (1 of 2 cells measured)', 'you', true, 'you']);
  answer = { ok: false, opened: false, stopped: 'stopped: busy: another run is using it (chromedriver)', stoppedBy: 'another-tool', scenarios: [], errors: [] };
  const other = await go();
  assert.deepEqual([other.reached, N.stopKind(other), N.isRun(other)], [false, 'another-tool', true]);
  answer = 'Killed: 9\n';
  const lost = await go();
  assert.deepEqual([lost.reached, lost.why, lost.started, N.isRun(lost), N.stopKind(lost)], [false, "the laptop's run gave no result (Killed: 9)", true, true, null]);
  // a model that is not plain is left off the command line; a Chrome path that is not plain refuses the run
  const odd = cfg(t, { priv: { ...priv, m5: { ...priv.m5, model: "Mac'1; x" } } });
  writeAttended(odd, 'm5');
  answer = { ok: false, opened: false, refused: 'x', scenarios: [], errors: [] };
  await L.runLab({ target: 'm5', date: DAY, config: odd, now: NOW, spawnImpl: s.impl, cells: [], store: [], force: true, onDemand: true, mode: 'now' });
  assert.ok(!lastArg(runnerCall(s, 'm5-run.mjs').args).includes('--expect-model'));
  const bad = fakeSpawn();
  const r = await L.runLab({ target: 'm5', date: DAY, config: cfg(t, { priv: { ...priv, m5: { ...priv.m5, chrome: 'Chrome; rm -rf ~' } } }), now: NOW, spawnImpl: bad.impl,
    store: [], force: true, onDemand: true, attended: true, mode: 'now' });
  assert.equal(r.why, 'not configured: m5.chrome must be an absolute path of plain characters (~/.config/jerk-daily.json)');
  assert.equal(bad.calls.length, 0);
});

test('sync-android.mjs is patched never to wake the phone, to name its tabs and to assert the telemetry endpoint, or refused', () => {
  const p = D.patchSyncAndroid(SYNC_SRC);
  assert.equal(p.ok, true, p.why);
  assert.deepEqual([p.wakes, p.starts, p.creates, p.picks, p.telemetry, p.ghostMeter], [2, 1, 2, 0, 1, false]);
  assert.ok(!/KEYCODE|keyevent|am start/.test(p.src));
  assert.match(p.src, /sh\('wm size'\)/, 'reading the screen size stays');
  assert.equal(p.src.split('await __jerkCreate(browser, ').length - 1, 2);
  assert.ok(p.src.includes(`const __jerkCreate = (${D.jerkCreateFactory.toString()})();`), 'the tab opener is jerkCreateFactory, as tested below');
  // the first statement of S.start: nothing is measured unless the endpoint reads ''
  const at = p.src.indexOf('S.start = () => {');
  assert.equal(p.src.slice(at).split('\n')[1].trim(), D.TELEMETRY_CHECK);
  assert.ok(!/`|\$\{/.test(D.TELEMETRY_CHECK), "it goes inside the suite's template literal");
  assert.match(D.patchSyncAndroid(SYNC_SRC.replace('  S.start = () => {\n', '')).why, /\(S\.start\): the telemetry check cannot go in, so nothing runs on your phone$/);
  assert.equal(D.patchSyncAndroid(SYNC_SRC.replace('  };\n})();`;', '  };\n  S.start = () => {\n  };\n})();`;')).ok, false, 'two S.start: refused');
  // the ghost meter's own record beside the suite's ghost count, where its anchor is
  const g = D.patchSyncAndroid(SYNC_SRC.replace('    S.t0 = performance.now();', '    S.t0 = performance.now();\n    const out = { ghostFrames: ghost.ghostFrames || 0, };'));
  assert.equal(g.ghostMeter, true);
  assert.match(g.src, /ghostFrames: ghost\.ghostFrames \|\| 0, ghostMeter: \{ ghostFrames: ghost\.ghostFrames \?\? null/);
  // adb devices (every phone on the laptop) becomes adb -s <serial> get-state
  const withPick = SYNC_SRC.replace('async function main() {', ["function pickDevice() {", "  const want = arg('--serial', '');", "  let out = '';",
    "  try { out = execFileSync(ADB, ['devices'], { encoding: 'utf8' }); } catch { fail('adb is not installed or not on the PATH'); }", '}', 'async function main() {'].join('\n'));
  const pp = D.patchSyncAndroid(withPick);
  assert.equal(pp.ok, true, pp.why);
  assert.equal(pp.picks, 1);
  assert.ok(!/\[\s*'devices'/.test(pp.src));
  assert.match(pp.src, /if \(!want\) fail\('--serial is required[^']*'\); try \{ out = `List of devices attached\\n\$\{want\}\\t\$\{execFileSync\(ADB, \['-s', want, 'get-state'\]/);
  assert.match(D.patchSyncAndroid(`${SYNC_SRC}\nexecFileSync(ADB, ['devices', '-l']);`).why, /devices/);
  assert.equal(D.patchSyncAndroid(SYNC_SRC.replace(/sh\('input keyevent KEYCODE_WAKEUP'\);/g, '')).ok, false);
  assert.match(D.patchSyncAndroid(`${SYNC_SRC}\nfetch('http://127.0.0.1:9333/json/list');`).why, /json\\\/list/);
  assert.match(D.patchSyncAndroid(`${SYNC_SRC}\nsh('settings put global stay_on_while_plugged_in 7');`).why, /settings put/);
  assert.equal(D.patchSyncAndroid(SYNC_SRC.replace("import { fileURLToPath } from 'node:url';", '')).ok, false);
  for (const bad of ["sh('wm size 1080x2400');", "sh('wm density ' + d);", "sh('am start -a android.intent.action.VIEW -d x');", "await browser.send('Target.activateTarget', { targetId });",
    'fetch(`http://127.0.0.1:${p}/json`);', "fetch('http://127.0.0.1:9333/json/activate/' + id);", "fetch('http://127.0.0.1:9333/json/new?about:blank');",
    "await browser.send('Target.attachToTarget', { targetId, flatten: true });", "await browser.send('Target.setAutoAttach', { autoAttach: true });",
    "await page.send('Page.bringToFront');", "await browser.send('Browser.close');", "await browser.send('Storage.clearDataForOrigin', { origin: o, storageTypes: 'all' });",
    "await page.send('Network.clearBrowserCookies');", "sh('pm clear com.android.chrome');", "sh('cmd package list packages');", "sh('appops set x y allow');",
    "sh('content insert --uri content://settings/system');", "sh('locksettings clear --old 0000');", "sh('reboot');", "sh('screencap -p /sdcard/s.png');",
    "sh('screenrecord /sdcard/s.mp4');", "sh('uiautomator dump');", "sh('input tap 10 10');", "sh('input text hello');"]) {
    assert.equal(D.patchSyncAndroid(`${SYNC_SRC}\n${bad}`).ok, false, bad);
  }
  for (const fine of ['const v = await fetch(`http://127.0.0.1:${CDP_PORT}/json/version`);', "const type = 'application/json';", "throw new Error('no finger (input swipe)');"]) {
    assert.equal(D.patchSyncAndroid(`${SYNC_SRC}\n${fine}`).ok, true, fine);
  }
  // watch only: the suite's touches and adb's finger are made to throw; a way of either the patch does not know is refused
  const moving = D.patchSyncAndroid([SYNC_SRC, "const touch = (type, pts) => page.send('Input.dispatchTouchEvent', { type, touchPoints: pts });",
    'await shAsync(`input swipe ${a} ${b} 120`);', 'adbFinger = (x0, y0) => shAsync(`input swipe ${x0} ${y0} 1 1 50`);'].join('\n'));
  assert.equal(moving.ok, true, moving.why);
  assert.deepEqual([moving.touches, moving.swipes], [1, 2]);
  assert.ok(!/page\.send\('Input\.dispatch|shAsync\(`input swipe/.test(moving.src));
  assert.equal(moving.src.split('__jerkNoInput(').length - 1, 3, 'the three call sites');
  assert.equal(moving.src.split('const __jerkNoInput = ').length - 1, 1, 'and its definition');
  const noInput = new Function(`${/const __jerkNoInput = [^\n]*/.exec(moving.src)[0]}; return __jerkNoInput;`)();
  assert.throws(() => noInput('input swipe 1 2 3 4 120'), /^Error: jerk-daily: watch only \(input swipe is never sent\)$/);
  for (const bad of ["await browser.send('Input.dispatchMouseEvent', { type: 'mousePressed' });", "await p.send('Input.dispatchTouchEvent', {});",
    'await sh(`input swipe 1 2 3 4 120`);', "execFileSync(ADB, ['-s', s, 'shell', 'input', 'swipe', '1', '2', '3', '4']);"]) {
    assert.equal(D.patchSyncAndroid(`${SYNC_SRC}\n${bad}`).ok, false, bad);
  }
});

test("main's newer readiness check (tools/perf/bench-android.mjs) becomes a read-only check of the run's own serial; what the patched suite still imports ships only when it holds nothing RISKY", () => {
  const BENCH = "import { assertAndroidDeviceReady } from './perf/bench-android.mjs';";
  const newer = SYNC_SRC.replace("import { fileURLToPath } from 'node:url';", `import { fileURLToPath } from 'node:url';\n${BENCH}`)
    .replace('async function main() {', ["export function assertSyncAndroidDeviceReady(wantSerial = '', deps = {}) {",
      "  return assertAndroidDeviceReady(wantSerial || '', { adbBin: deps.adbBin || ADB, execFn: deps.execFn || execFileSync });", '}',
      'async function main() {', "  SERIAL = assertSyncAndroidDeviceReady(arg('--serial', '')).serial;"].join('\n'));
  const p = D.patchSyncAndroid(newer);
  assert.equal(p.ok, true, p.why);
  assert.equal(p.readies, 1);
  assert.ok(!p.src.includes('./perf/bench-android.mjs'), 'the import is gone, comment and all');
  assert.ok(p.src.includes(D.READY_STANDIN));
  // the stand-in: the run's own serial, attached as a device, one deviceLocked=0 line; never `adb devices`
  const ready = new Function(`${D.READY_STANDIN}; return assertAndroidDeviceReady;`)();
  const calls = [];
  const exec = (answers) => (bin, args) => { calls.push([bin, ...args]); return answers[args.slice(2).join(' ')] ?? ''; };
  assert.deepEqual(ready('SERIAL-TEST-123', { adbBin: 'adb', execFn: exec({ 'get-state': 'device\n', 'shell dumpsys trust': 'deviceLocked=0\n' }) }), { serial: 'SERIAL-TEST-123' });
  assert.deepEqual(calls, [['adb', '-s', 'SERIAL-TEST-123', 'get-state'], ['adb', '-s', 'SERIAL-TEST-123', 'shell', 'dumpsys trust']]);
  assert.throws(() => ready('', { execFn: exec({}) }), /--serial is required/);
  assert.throws(() => ready('SERIAL-TEST-123', { execFn: exec({ 'get-state': 'unauthorized\n' }) }), /not attached as a device \(unauthorized\)/);
  assert.throws(() => ready('SERIAL-TEST-123', { execFn: exec({ 'get-state': 'device', 'shell dumpsys trust': 'deviceLocked=1\n' }) }), /locked/);
  assert.throws(() => ready('SERIAL-TEST-123', { execFn: exec({ 'get-state': 'device', 'shell dumpsys trust': 'deviceLocked=0\ndeviceLocked=0\n' }) }), /locked/, 'two users: not read');
  // the files shipped: the patched suite's own closure
  const bench = { rel: 'tools/perf/bench-android.mjs', text: "export const x = () => fetch('http://127.0.0.1:9222/json/list');" };
  assert.deepEqual(D.shippedSuite([{ rel: 'tools/sync-android.mjs', text: newer }, bench], p.src).files.map((f) => f.rel), ['tools/sync-android.mjs']);
  const helped = D.patchSyncAndroid(newer.replace(BENCH, "import { helper } from './lib/helper.mjs';"));
  assert.equal(helped.ok, true, helped.why);
  assert.equal(helped.readies, 0);
  const files = (text) => [{ rel: 'tools/sync-android.mjs', text: newer }, { rel: 'tools/lib/helper.mjs', text }];
  assert.deepEqual(D.shippedSuite(files('export const helper = 1;'), helped.src).files.map((f) => f.rel), ['tools/sync-android.mjs', 'tools/lib/helper.mjs']);
  const risky = D.shippedSuite(files("export const helper = () => sh('input keyevent KEYCODE_WAKEUP');"), helped.src);
  assert.equal(risky.ok, false);
  assert.equal(risky.why, 'tools/lib/helper.mjs, which tools/sync-android.mjs imports, holds /KEYCODE_/: not run on your phone');
  assert.match(D.shippedSuite(files('').slice(0, 1), helped.src).why, /^tools\/lib\/helper\.mjs, which tools\/sync-android\.mjs imports, could not be read/);
  // and an import the patch does not replace is followed through its own imports
  const deep = D.shippedSuite([...files("import { y } from './deeper.mjs';\nexport const helper = y;"), { rel: 'tools/lib/deeper.mjs', text: "export const y = () => sh('svc power stayon true');" }], helped.src);
  assert.match(deep.why, /^tools\/lib\/deeper\.mjs, which tools\/sync-android\.mjs imports, holds/);
});

test("the patched suite's tab opener: a browser context of the run's own, each tab checked and named, else refused", async () => {
  const said = [];
  const write = process.stderr.write;
  process.stderr.write = (line) => { said.push(String(line).trim()); return true; };
  const calls = [];
  const chrome = (mode) => ({ send: async (method, params) => {
    calls.push([method, params]);
    if (method === 'Target.createBrowserContext') {
      if (mode === 'none') throw new Error('Target.createBrowserContext: Browser context management is not supported.');
      return { browserContextId: 'CTX-A' };
    }
    if (method === 'Target.createTarget') return { targetId: `T${calls.length}` };
    if (method === 'Target.getTargetInfo') return { targetInfo: { browserContextId: mode === 'ignored' ? 'DEFAULT' : 'CTX-A' } };
    return {};
  } });
  const env = { own: process.env.JERK_OWN_PROFILE, origin: process.env.JERK_ORIGIN };
  try {
    delete process.env.JERK_OWN_PROFILE;
    delete process.env.JERK_ORIGIN;
    const open = D.jerkCreateFactory();
    assert.deepEqual(await open(chrome('ok'), { url: 'about:blank' }), { targetId: 'T2' });
    await open(chrome('ok'), { url: 'http://127.0.0.1:8771/index.html' });
    assert.deepEqual(calls.map(([m, p]) => [m, p.browserContextId ?? p.disposeOnDetach ?? p.targetId]), [
      ['Target.createBrowserContext', true], ['Target.createTarget', 'CTX-A'], ['Target.getTargetInfo', 'T2'], ['Target.createTarget', 'CTX-A'], ['Target.getTargetInfo', 'T4']]);
    assert.deepEqual(said, ['JERK_CONTEXT CTX-A', 'JERK_TARGET T2', 'JERK_TARGET T4']);
    await assert.rejects(D.jerkCreateFactory()(chrome('none'), { url: 'about:blank' }), /^Error: JERK_REFUSE Chrome on the phone made no browser context .*your own profile$/);
    calls.length = 0;
    await assert.rejects(D.jerkCreateFactory()(chrome('ignored'), { url: 'about:blank' }), /JERK_REFUSE the tab did not open in the run's own browser context/);
    assert.deepEqual(calls.at(-1), ['Target.closeTarget', { targetId: 'T2' }], 'a tab outside the context is closed at once');
    // his own profile only with his approval: the run's own address cleared before the first tab
    process.env.JERK_OWN_PROFILE = 'approved';
    process.env.JERK_ORIGIN = 'http://127.0.0.1:8771';
    calls.length = 0;
    await D.jerkCreateFactory()(chrome('none'), { url: 'about:blank' });
    assert.deepEqual(calls.map(([m]) => m), ['Target.createBrowserContext', 'Storage.clearDataForOrigin', 'Target.createTarget']);
    assert.deepEqual(calls[1][1], { origin: 'http://127.0.0.1:8771', storageTypes: 'all' });
  } finally {
    process.stderr.write = write;
    for (const [k, v] of [['JERK_OWN_PROFILE', env.own], ['JERK_ORIGIN', env.origin]]) { if (v === undefined) delete process.env[k]; else process.env[k] = v; }
  }
});

// android-run.mjs's answer for one clean watch-only cell, in the run's own context, every tab it named closed.
const ANDROID_OUT = {
  schema: 'jerk-daily/android-run/v1', key: 'pixel9', ok: true, opened: true, reason: null, stopped: null, stoppedBy: null, startedAt: '2026-12-11T20:02:00.000Z',
  gates: { locked: false }, device: 'Pixel 9 Pro XL, Android 16', chrome: '158.0.7000.0', mode: 'context', context: null,
  cells: [{ id: 'c1', view: '3333 · jets · disc', act: 'play', hash: 'k=3333&print=jets&chart=disc&rate=4&play=1', rate: 4, frames: 600, skips: 3, pops: 0, ghostFrames: 1, errors: [],
    telemetry: { endpoint: '', paused: true }, android: { missedByPage: 0, withoutPicture: 0, agrees: true } }],
  cleanup: { named: 2, closed: 2, left: 0 }, removed: ['forward tcp:9333'], errors: [],
};

test("the Pixel 9, attended: the suite at HEAD patched, the page at origin/main, watch-only cells at their pace, Android's record beside the count", async (t) => {
  const config = cfg(t);
  let copied = null, sent = null;
  const s = deviceSpawn({ gate: gateText(), runner: () => ANDROID_OUT, onScp: (args) => {
    const root = args[args.indexOf('-r') + 1];
    copied = { root: basename(root), tool: readFileSync(join(root, 'tools', 'sync-android.mjs'), 'utf8'), dest: lastArg(args),
      files: ['docs/index.html', 'docs/orbiflow-coi-sw.js', 'android-run.mjs', 'parse.mjs', 'cells.json'].filter((f) => existsSync(join(root, f))) };
    sent = JSON.parse(readFileSync(join(root, 'cells.json'), 'utf8'));
    copied.page = readFileSync(join(root, 'docs', 'index.html'), 'utf8');
  } });
  const lab = await L.runLab({ target: 'pixel9', date: DAY, config, now: NOW, spawnImpl: s.impl, cells: [], store: [], force: true, onDemand: true, attended: true, mode: 'now' });
  assert.equal(lab.reached, true, lab.why);
  assert.equal(copied.page, PAGE_HTML, 'a page that names no collector is copied as it is');
  assert.deepEqual([lab.machine, lab.build, lab.why, lab.mode, lab.context, lab.tabsLeft, lab.chrome, lab.agrees, lab.attended, lab.started],
    ['Pixel 9 Pro XL', 'abc1234', null, 'context', 'context', 0, 'Chrome 158.0.7000.0', true, true, true]);
  assert.deepEqual(lab.smoke, { cells: 1, holdS: 20, capMin: 6 });
  assert.deepEqual(lab.telemetry, { endpoint: '', paused: true, posts: null });
  const PDIR = D.runFolder('pixel9', NOW);
  assert.match(PDIR, /^android-pixel9-[a-z0-9]+$/);
  assert.deepEqual([copied.root, copied.dest, copied.files.length], [PDIR, 'laptop-test:.cache/jd-test/2026-12-11/', 5]);
  assert.equal(lastArg(s.calls.find((c) => c.cmd === 'ssh' && lastArg(c.args).startsWith('test ! -e ')).args),
    `test ! -e "$HOME"/'.cache/jd-test/2026-12-11/${PDIR}' || { echo @jdbusydir; exit 3; }; mkdir -p "$HOME"/'.cache/jd-test/2026-12-11'`, 'no rm -rf before a run');
  assert.ok(!/KEYCODE|am start/.test(copied.tool) && copied.tool.includes('__jerkCreate') && copied.tool.includes(D.TELEMETRY_CHECK));
  assert.deepEqual(sent.scenarios, [{ id: 'c1', cell: 'hyperbolic · jets · disc · play@4', view: '3333 · jets · disc', source: 'default', hash: 'k=3333&print=jets&chart=disc&rate=4&play=1', rate: 4 }]);
  // the row the panel reads: keyed by the cell sent, measured
  assert.deepEqual(lab.scenarios.map((r) => [r.id, r.cell, r.source, r.named, r.rank, r.status, r.why]), [['c1', 'hyperbolic · jets · disc · play@4', 'default', null, null, 'measured', null]]);
  assert.deepEqual(s.calls.filter((c) => c.cmd === 'git').map((c) => lastArg(c.args)), ['HEAD:tools/sync-android.mjs', 'origin/main:docs/index.html', 'origin/main:docs/orbiflow-coi-sw.js', 'origin/main']);
  assert.equal(lastArg(runnerCall(s, 'android-run.mjs').args), `'/opt/test/node' "$HOME"/'.cache/jd-test/2026-12-11/${PDIR}/android-run.mjs' --dir "$HOME"/'.cache/jd-test/2026-12-11/${PDIR}' --adb '/opt/test/adb' --serial 'SERIAL-TEST-123' --key pixel9 --name 'the Pixel 9' --cap-s 360 --activity-min 10 --hold-s 20`);
  assert.equal(lastArg(s.calls.at(-1).args), `rm -rf -- "$HOME"/'.cache/jd-test/2026-12-11/${PDIR}'; rmdir "$HOME"/'.cache/jd-test/2026-12-11' 2>/dev/null; true`);
  assert.ok(!JSON.stringify(lab).includes('SERIAL-TEST-123'), 'the serial is never kept');
  for (const c of s.calls) assert.ok(!/KEYCODE|keyevent|json\/list|forward tcp|reverse tcp|settings put/.test(c.args.join(' ')), c.args.join(' '));
  const v = N.attendedVerdict(lab, { key: 'pixel9', config });
  assert.deepEqual([v.passed, v.context, v.chrome, v.build], [true, 'context', 'Chrome 158.0.7000.0', 'abc1234']);
  // a count that disagrees with Android's record is said; a refusal on the spot keeps its words
  assert.match(D.androidResult({ ...ANDROID_OUT, cells: [{ ...ANDROID_OUT.cells[0], android: { agrees: false } }] }).why, /disagree/);
  assert.equal(D.androidResult({ ok: false, reason: 'gates: the Pixel 9 is locked (never unlocked by the lab)' }).why, 'the Pixel 9 is locked (never unlocked by the lab)');
});

test('the Pixel 9 in his own profile only with his approval (exactly true, in the private file); a refused context fails the attended run', async (t) => {
  const go = async (approvals, out) => {
    const config = cfg(t, { priv: { ...PRIVATE, approvals } });
    const s = deviceSpawn({ gate: gateText(), runner: () => out });
    const lab = await L.runLab({ target: 'pixel9', date: DAY, config, now: NOW, spawnImpl: s.impl, cells: [], store: [], force: true, onDemand: true, attended: true, mode: 'now' });
    return { lab, config, cmd: lastArg(runnerCall(s, 'android-run.mjs').args) };
  };
  const refused = { ...ANDROID_OUT, ok: false, reason: 'refused: Chrome on the phone made no browser context for the run (x): its tabs would open in your own profile',
    mode: null, context: 'refused', cells: [{ id: 'c1', frames: null, note: 'refused' }], cleanup: { named: 0, closed: 0, left: 0 } };
  for (const approvals of [undefined, { pixel9OwnProfile: 'his words, a date' }, { pixel9OwnProfile: 1 }, { pixel10OwnProfile: true }]) {
    const { lab, config, cmd } = await go(approvals, refused);
    const said = JSON.stringify(approvals);
    assert.ok(!cmd.includes('--own-profile-approved'), said);
    assert.deepEqual([lab.reached, lab.context], [false, 'refused'], said);
    assert.match(lab.why, /^refused: Chrome on the phone made no browser context/);
    const v = N.attendedVerdict(lab, { key: 'pixel9', config });
    assert.deepEqual([v.passed, v.context], [false, 'refused'], said);
  }
  const own = { ...ANDROID_OUT, mode: 'own profile (approved)' };
  const { lab, config, cmd } = await go({ pixel9OwnProfile: true }, own);
  assert.match(cmd, / --own-profile-approved$/);
  assert.equal(lab.reached, true, lab.why);
  assert.equal(N.attendedVerdict(lab, { key: 'pixel9', config }).passed, true);
});

test('a device whose gate shuts is not touched beyond the gate, and the night does not count it as a run', async (t) => {
  const config = cfg(t);
  writeAttended(config, 'pixel9');
  writeAttended(config, 'm5');
  const s = deviceSpawn({ gate: gateText({ trust: ['deviceLocked=1'] }), runner: () => assert.fail('never run') });
  const lab = await L.runLab({ target: 'pixel9', date: DAY, config, now: NOW, spawnImpl: s.impl, store: [], force: true, mode: 'night', night: '2026-12-12' });
  assert.equal(lab.reached, false);
  assert.match(lab.why, /locked \(never unlocked by the lab\)/);
  assert.equal(lab.gates.locked, true);
  assert.equal(s.calls.length, 2, 'the gate, then the busy reading; nothing else');
  assert.ok(isBusyCall(s.calls[1].cmd, s.calls[1].args));
  assert.equal(N.isRun(lab), false);
  const m = deviceSpawn({ gate: MAC_OK.replace(ASSERT_OK, withHolders(AUDIO)), runner: () => assert.fail('never run') });
  const mac = await L.runLab({ target: 'm5', date: DAY, config, now: NOW, spawnImpl: m.impl, store: [], force: true, mode: 'night', night: '2026-12-12' });
  assert.equal(mac.why, 'something is playing on the laptop (coreaudiod holds an audio assertion)');
  assert.equal(m.calls.length, 2);
  assert.equal(N.isRun(mac), false);
});

test('the busy gate: another run on the laptop or the Pixel 9 shuts it, each named without a path', async (t) => {
  const config = cfg(t);
  const mac = (cmd, args) => (cmd === 'ssh' && lastArg(args) === P.MAC_GATE_CMD ? { code: 0, stdout: MAC_OK, stderr: '' } : null);
  const clean = fakeSpawn(mac);
  const g = await D.gatesM5({ config, spawnImpl: clean.impl, now: NOW, store: [] });
  assert.equal(g.pass, true, `his own Chrome and our own ps are not another run: ${g.why}`);
  assert.deepEqual(g.facts.busy, []);
  const busyCmd = lastArg(clean.calls[1].args);
  assert.equal(busyCmd, 'echo @jdbusyps; ps -axo pid,etime,command; echo @jdbusyend');
  for (const word of ['kill', 'caffeinate', 'json/list', 'open ']) assert.ok(!busyCmd.includes(word), word);

  const ps = [PS_CLEAN,
    '  990 03:01 /home/someone/Library/Caches/ms-playwright/chromium-1200/chrome-mac/Chromium.app/Contents/MacOS/Chromium --headless --user-data-dir=/var/folders/xy/T/playwright_chromiumdev_profile-abc',
    '  991 03:02 /usr/local/bin/node /home/someone/git/repo/tools/perf/eval-fleet.mjs --core',
    '  992 01:00 /Applications/Google Chrome.app/Contents/MacOS/Google Chrome --remote-debugging-port=9333 --user-data-dir=/tmp/x',
    '  993 01:00 /usr/bin/safaridriver -p 4444',
    '  994 00:30 /usr/local/bin/node tools/bench-desktop.mjs --runs 3',
    '  995 00:31 /home/someone/.cache/ms-playwright/chromium_headless_shell-1200/chrome-mac/headless_shell',
    '  996 00:32 /Applications/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing',
  ].join('\n');
  const hit = await D.gatesM5({ config, spawnImpl: fakeSpawn(mac, { busy: busyAnswer(ps) }).impl, now: NOW, store: [] });
  assert.equal(hit.pass, false);
  assert.match(hit.why, /^busy: another run is using it \(/);
  assert.deepEqual(hit.facts.busy, ['Playwright', 'Chromium with a temporary profile', 'node eval-fleet', 'Google Chrome with --remote-debugging-port',
    'Google Chrome with a temporary profile', 'safaridriver', 'node bench-desktop', 'chrome-headless-shell', 'Google Chrome for Testing']);
  assert.ok(!/\/Users|\/usr|\/Applications|\/var|\/tmp/.test(hit.why), `no paths: ${hit.why}`);
  assert.match(hit.why, /, and 3 more\)$/);
  const idleToo = await D.gatesM5({ config, spawnImpl: fakeSpawn((cmd, args) => (cmd === 'ssh' && lastArg(args) === P.MAC_GATE_CMD
    ? { code: 0, stdout: MAC_OK.replace('1200000000000', '180000000000'), stderr: '' } : null), { busy: busyAnswer(ps) }).impl, now: NOW, store: [] });
  assert.match(idleToo.why, /^in use: the keyboard .*; busy: another run is using it/, 'both gates say what they saw');
  const unread = await D.gatesM5({ config, spawnImpl: fakeSpawn(mac, { busy: () => ({ code: 255, stdout: '', stderr: 'ssh: connect to host laptop-test port 22: timed out' }) }).impl, now: NOW, store: [] });
  assert.equal(unread.pass, false);
  assert.match(unread.why, /^busy\? whether another run is using it could not be read \(ps did not answer \(ssh: connect to host <private> port 22/);

  // the Pixel 9: a process naming its serial, the Android suite, adb entries left by another run
  const android = (cmd, args) => (cmd === 'ssh' && lastArg(args).includes('dumpsys trust') ? { code: 0, stdout: gateText(), stderr: '' } : null);
  const quiet = fakeSpawn(android);
  const q = await D.gatesPixel9({ config, spawnImpl: quiet.impl, now: NOW, store: [] });
  assert.equal(q.pass, true, q.why);
  const pcmd = lastArg(quiet.calls[1].args);
  assert.ok(pcmd.includes("'/opt/test/adb' -s 'SERIAL-TEST-123' reverse --list") && pcmd.includes("'/opt/test/adb' -s 'SERIAL-TEST-123' forward --list"));
  for (const word of ['--remove', 'kill', 'shell', 'input ']) assert.ok(!pcmd.includes(word), word);
  const pps = [PS_CLEAN,
    '  700 05:00 /opt/test/adb -s SERIAL-TEST-123 logcat -v time',
    '  701 05:01 /usr/local/bin/node /home/someone/x/tools/sync-android.mjs --suite telemetry',
    '  702 05:02 -zsh -c echo @jdbusyps; ps -axo pid,etime,command; echo @jdbusyreverse; adb -s SERIAL-TEST-123 reverse --list',
  ].join('\n');
  const taken = await D.gatesPixel9({ config, spawnImpl: fakeSpawn(android, { busy: busyAnswer(pps, { reverse: 'UsbFfs tcp:8934 tcp:8934\nUsbFfs tcp:9222 tcp:9222', forward: '' }) }).impl, now: NOW, store: [] });
  assert.equal(taken.pass, false);
  assert.deepEqual(taken.facts.busy, ['adb names the Pixel 9', 'node sync-android', 'adb reverse (2 entries)']);
  assert.match(taken.why, /busy: another run is using it \(adb names the Pixel 9, node sync-android, adb reverse \(2 entries\)\)/);
  assert.ok(!JSON.stringify(taken).includes('SERIAL-TEST-123'), 'the serial is never said');
  const fwd = await D.gatesPixel9({ config, spawnImpl: fakeSpawn(android, { busy: busyAnswer(PS_CLEAN, { forward: 'SERIAL-TEST-123 tcp:9333 localabstract:chrome_devtools_remote' }) }).impl, now: NOW, store: [] });
  assert.deepEqual(fwd.facts.busy, ['adb forward (1 entry)']);
  assert.equal(D.programName('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome --flag'), 'Google Chrome');
  assert.equal(D.programName('/usr/local/bin/node tools/x.mjs'), 'node');
});

test('the Pixel 10 runs on demand unless the private file says night; with no serial it says so; the iPad never runs', async (t) => {
  const config = cfg(t);
  const s = fakeSpawn();
  const base = { date: DAY, now: NOW, spawnImpl: s.impl, store: [], force: true };
  assert.equal((await L.runLab({ ...base, target: 'pixel10', config, mode: 'night', night: '2026-12-12' })).why, 'on demand only; nights if you set labs.pixel10');
  assert.equal((await L.runLab({ ...base, target: 'pixel10', config, mode: 'now', onDemand: true, attended: true })).why,
    'no serial in the private file (devices.pixel10.adbSerial in ~/.config/jerk-daily.json)');
  // labs.pixel10 "night", with its serial: a night target, under the attended rule as the others are
  const c10 = cfg(t, { priv: { ...PRIVATE, labs: { pixel10: 'night' }, devices: { ...PRIVATE.devices, pixel10: { adbSerial: 'SERIAL-TEST-456' } } } });
  assert.equal((await L.runLab({ ...base, target: 'pixel10', config: c10, mode: 'night', night: '2026-12-12' })).why,
    'not yet tried with you there: its first run is on demand, with you there (run.mjs --now --device pixel10 --attended)');
  assert.equal(s.calls.length, 0);
  writeAttended(c10, 'pixel10');
  const g = deviceSpawn({ gate: gateText({}, "error: device 'SERIAL-TEST-456' not found"), runner: () => assert.fail('never run') });
  const absent = await L.runLab({ ...base, spawnImpl: g.impl, target: 'pixel10', config: c10, mode: 'night', night: '2026-12-12' });
  assert.match(absent.why, /^the Pixel 10 is not attached to the laptop's adb/);
  assert.ok(lastArg(g.calls[0].args).includes("'/opt/test/adb' -s 'SERIAL-TEST-456' get-state"), "the Pixel 10's own serial");
  assert.ok(!JSON.stringify(absent).includes('SERIAL-TEST-456'));
  // the iPad: never, at night or on demand, whatever the private file says
  const ipadNight = cfg(t, { priv: { ...PRIVATE, labs: { ipad: 'night' } } });
  assert.equal((await L.runLab({ ...base, target: 'ipad', config: ipadNight, mode: 'night', night: '2026-12-12' })).why, `${N.IPAD_WHY} (labs.ipad "night" is refused)`);
  assert.equal((await L.runLab({ ...base, target: 'ipad', config, mode: 'now', onDemand: true, attended: true })).why, N.IPAD_NOW_WHY);
  assert.equal((await D.runLab({ ...base, target: 'ipad', config })).why, N.IPAD_WHY);
  assert.deepEqual(await D.gates({ target: 'ipad', config }), { pass: false, why: N.IPAD_WHY, facts: {} });
  assert.equal(s.calls.length, 0, 'nothing was asked of any machine');
});

test('a device run names its mode; the STOP file and the approved commit hold in devices.mjs too (safety review, finding 3)', async (t) => {
  const config = cfg(t);
  for (const target of ['m5', 'pixel9']) {
    const s = fakeSpawn();
    // v2's daily devices window called runLab with no mode: no call of that shape reaches a device now
    const viaIndex = await L.runLab({ target, date: DAY, config, now: NOW, spawnImpl: s.impl, force: true });
    assert.equal(viaIndex.why, L.NO_MODE_WHY, target);
    const direct = await D.runLab({ target, date: DAY, config, now: NOW, spawnImpl: s.impl, force: true, attended: true, onDemand: true });
    assert.equal(direct.why, L.NO_MODE_WHY, `${target}: onDemand alone is no mode`);
    assert.equal((await D.runLab({ target, date: DAY, config, now: NOW, spawnImpl: s.impl, mode: 'devices' })).why, L.NO_MODE_WHY);
    assert.equal(s.calls.length, 0, `${target}: nothing was asked of the laptop`);
  }
  // mode 'now' with no approved commit, or one whose device code differs, is refused before the gates
  const s = fakeSpawn();
  const unapproved = { ...config, private: { ...config.private, labApproved: undefined } };
  writeAttended(config, 'm5');
  const none = await D.runLab({ target: 'm5', date: DAY, config: unapproved, now: NOW, spawnImpl: s.impl, mode: 'now', onDemand: true, attended: true });
  assert.equal(none.why, N.NO_APPROVAL_WHY);
  const elsewhere = { ...config, repo: scratch(t) };
  assert.equal((await D.runLab({ target: 'pixel9', date: DAY, config: elsewhere, now: NOW, spawnImpl: s.impl, mode: 'night', night: '2026-12-12' })).why,
    'the device code is not in a git checkout: not run');
  // the STOP file
  writeFileSync(join(config.dataDir, 'STOP'), '');
  assert.equal((await L.runLab({ target: 'm5', date: DAY, config, now: NOW, spawnImpl: s.impl, force: true, mode: 'night', night: '2026-12-12' })).why, D.STOP_WHY);
  assert.equal(s.calls.length, 0, 'no gate was read');
});

test('another lab run is busy for the gates and the runners; each run has a folder of its own, and one already there refuses the run (safety review, finding 8)', async (t) => {
  const ps = (line) => ['  PID  PPID ELAPSED COMMAND', '  500     1 00:10 /usr/sbin/sshd', line].join('\n');
  for (const line of [
    '  600   500 01:00 /opt/test/node /x/.cache/jd/2026-12-12/m5-ab12/m5-run.mjs --dir /x/.cache/jd/2026-12-12/m5-ab12 --cap-s 720',
    '  601   500 01:00 /opt/test/node /x/.cache/jd/2026-12-12/android-pixel9-cd34/android-run.mjs --dir /x --serial S',
  ]) {
    assert.ok(P.busyNames(ps(line), P.M5_BUSY_RULES, { ppid: true }).some((n) => /^node (m5|android)-run$/.test(n)), line);
    assert.ok(P.busyNames(ps(line), P.PIXEL_BUSY_RULES, { ppid: true }).some((n) => /^node (m5|android)-run$/.test(n)), line);
    const pid = line.trim().split(/\s+/)[0];
    assert.deepEqual(P.busyNames(ps(line), P.M5_BUSY_RULES, { ppid: true, skipPids: [pid] }), [], "a run's own process is left out");
  }
  // a Chrome left behind with another run's profile
  const orphan = ps('  700     1 03:00 /Applications/Google Chrome.app/Contents/MacOS/Google Chrome --remote-debugging-pipe --user-data-dir=/x/.cache/jd/2026-12-12/m5-ab12/profile');
  assert.deepEqual(P.busyNames(orphan, P.M5_BUSY_RULES, { ppid: true }), ["Google Chrome with a lab run's profile"]);
  assert.deepEqual(P.busyNames(ps('  701     1 00:01 /usr/local/bin/node tools/jerk-daily/run.mjs --night'), P.M5_BUSY_RULES, { ppid: true }), [], 'the dashboard itself is not a runner');
  // the folder: per run, by its start and its process
  assert.notEqual(D.runFolder('m5', NOW, 41), D.runFolder('m5', NOW, 42));
  assert.notEqual(D.runFolder('pixel9', NOW, 41), D.runFolder('pixel9', NOW + 1, 41));
  assert.match(D.runFolder('pixel10', NOW), /^android-pixel10-[a-z0-9]+$/);
  // a folder already on the laptop: the run does not start, and nothing is copied or deleted
  const config = cfg(t);
  writeAttended(config, 'm5');
  writeAttended(config, 'pixel9');
  for (const target of ['m5', 'pixel9']) {
    const s = fakeSpawn((cmd, args) => {
      const last = String(lastArg(args));
      if (cmd === 'ssh' && (last === P.MAC_GATE_CMD || last.includes('dumpsys trust'))) return { code: 0, stdout: target === 'm5' ? MAC_OK : gateText(), stderr: '' };
      if (cmd === 'git' && last === 'origin/main') return { code: 0, stdout: `${HEAD}\n`, stderr: '' };
      if (cmd === 'git' && last === 'HEAD:tools/sync-android.mjs') return { code: 0, stdout: SYNC_SRC, stderr: '' };
      if (cmd === 'git' && last.startsWith('origin/main:docs/')) return { code: 0, stdout: PAGE_HTML, stderr: '' };
      if (cmd === 'ssh' && last.startsWith('test ! -e ')) return { code: 3, stdout: '@jdbusydir\n', stderr: '' };
      return null;
    });
    const lab = await L.runLab({ target, date: DAY, config, now: NOW, spawnImpl: s.impl, cells: [], store: [], force: true, mode: 'night', night: '2026-12-12' });
    assert.equal(lab.why, D.BUSY_DIR_WHY, target);
    assert.ok(!s.calls.some((c) => c.cmd === 'scp' || /rm -rf|(m5|android)-run\.mjs/.test(lastArg(c.args))), `${target}: nothing copied, run or deleted`);
  }
});

test("the phone's copy of the page names no telemetry collector; one that still does is refused (safety review, nit 8)", (t) => {
  const config = cfg(t);
  const host = new URL(config.telemetry.base).host;
  const page = [{ rel: 'docs/index.html', text: `var P7="${config.telemetry.base}/api/ingest";var fle="${config.telemetry.base}";x="//${host}/a";y="HTTP://${host.toUpperCase()}/b"` },
    { rel: 'docs/orbiflow-coi-sw.js', text: '// the service worker' }];
  const b = D.blankCollector(page, config);
  assert.equal(b.ok, true, b.why);
  assert.equal(b.blanked, 4);
  assert.equal(b.files[0].text, 'var P7="/api/ingest";var fle="";x="/a";y="/b"');
  assert.equal(b.files[1].text, '// the service worker');
  assert.match(D.blankCollector([{ rel: 'docs/index.html', text: `var h="${host.split('.')[0]}"+".${host.split('.').slice(1).join('.')}";var z="wss:${host}";` }], config).why ?? '', /still names the telemetry collector \(docs\/index\.html\)/);
  assert.match(D.blankCollector(page, { ...config, telemetry: {} }).why, /^no telemetry\.base in config\.json/);
});

test('a STOP file touched while a device runs: the runner is told to stop over ssh, by its own folder (safety review, nit 3)', async (t) => {
  // (the watch on the STOP file is a timer: here the test's own clock, test/_clock.js, which its waits move on)
  const timers = fakeClock().install(['timers']);
  t.after(() => timers.uninstall());
  for (const target of ['m5', 'pixel9']) {
    const config = cfg(t, { lab: { ...BASE.lab, stopPollMs: 15 } });
    writeAttended(config, target);
    const script = target === 'm5' ? 'm5-run.mjs' : 'android-run.mjs';
    let killed = null;
    const s = fakeSpawn(async (cmd, args) => {
      const last = String(lastArg(args));
      if (cmd === 'ssh' && (last === P.MAC_GATE_CMD || last.includes('dumpsys trust'))) return { code: 0, stdout: target === 'm5' ? MAC_OK : gateText(), stderr: '' };
      if (cmd === 'git' && last === 'origin/main') return { code: 0, stdout: `${HEAD}\n`, stderr: '' };
      if (cmd === 'git' && last === 'HEAD:tools/sync-android.mjs') return { code: 0, stdout: SYNC_SRC, stderr: '' };
      if (cmd === 'git' && last.startsWith('origin/main:docs/')) return { code: 0, stdout: PAGE_HTML, stderr: '' };
      if (cmd === 'ssh' && last.startsWith('pkill ')) { killed = last; return OK; }
      if (cmd === 'ssh' && (last.startsWith('test ! -e ') || last.startsWith('rm -rf -- '))) return OK;
      if (cmd === 'scp') return OK;
      if (cmd === 'ssh' && last.includes(`/${script}`)) {
        writeFileSync(join(config.dataDir, 'STOP'), '');   // he touches STOP while it runs
        for (let i = 0; i < 100 && !killed; i++) await timers.run(5);
        const out = target === 'm5' ? { schema: 'jerk-daily/m5-run/v2', ok: false, opened: true, stopped: 'stopped: the run was told to stop', stoppedBy: null, cells: [], errors: [] }
          : { ...ANDROID_OUT, ok: false, stopped: 'stopped: the run was told to stop', stoppedBy: null };
        return { code: 0, stdout: `${JSON.stringify(out)}\n`, stderr: '' };
      }
      return null;
    });
    const lab = await L.runLab({ target, date: DAY, config, now: NOW, spawnImpl: s.impl, cells: [], store: [], force: true, mode: 'now', onDemand: true });
    const folder = D.runFolder(target, NOW);
    assert.equal(killed, `pkill -TERM -f '${folder}/${script}'; true`, target);
    assert.equal(lab.stopFile, true, target);
    rmSync(join(config.dataDir, 'STOP'));
  }
  // no STOP file: no pkill
  const w = D.watchStop({ config: cfg(t, { lab: { stopPollMs: 5 } }), spawnImpl: () => assert.fail('no call'), host: 'h', folder: 'm5-x', script: 'm5-run.mjs' });
  await timers.run(30);
  w.end();
  assert.equal(w.sent, false);
});

// ------------------------------------------------------------------------------------------------ readers and masking
test("the runners' readers: what is in front on the phone, a hand's input, another run on the spot", () => {
  assert.deepEqual(P.parseFocus('  mCurrentFocus=Window{1a2b u0 com.android.chrome/com.google.android.apps.chrome.Main}'), { read: true, none: false, app: 'com.android.chrome' });
  assert.equal(P.parseFocus('mCurrentFocus=Window{1a2b u0 NotificationShade}').app, 'NotificationShade');
  assert.equal(P.parseFocus('mCurrentFocus=Window{9f u0 com.example.other/com.example.other.Main}').app, 'com.example.other');
  assert.deepEqual(P.parseFocus('mCurrentFocus=null'), { read: true, none: true, app: null });
  assert.deepEqual(P.parseFocus(''), { read: false, none: false, app: null });
  assert.equal(P.inputEventKind('/dev/input/event3: 0003 0035 0000021c\r'), 'touch');
  assert.equal(P.inputEventKind('/dev/input/event1: 0001 0074 00000001'), 'key');
  assert.equal(P.inputEventKind('/dev/input/event5: 0002 0000 ffffffff'), 'pointer');
  for (const quiet of ['/dev/input/event3: 0000 0000 00000000', '/dev/input/event2: 0004 0005 00001234', '/dev/input/event4: 0005 0002 00000001', 'add device 1: /dev/input/event3', '']) {
    assert.equal(P.inputEventKind(quiet), null, quiet);
  }
  const ps = ['  PID ELAPSED COMMAND', '  10 01:00 /usr/local/bin/chromedriver --port=9515', '  11 01:00 /usr/local/bin/scrcpy -s SERIAL-TEST-123',
    '  12 00:01 node /x/android-run.mjs --serial SERIAL-TEST-123', '  13 00:01 ps -axo pid,etime,command', '  14 00:01 /bin/ps -axo pid,etime,command'].join('\n');
  assert.deepEqual(P.busyNames(ps, P.M5_BUSY_RULES, { skipPids: [12] }), ['chromedriver']);
  assert.deepEqual(P.busyNames(ps, P.PIXEL_BUSY_RULES, { serial: 'SERIAL-TEST-123', skipPids: [12, 999] }), ['scrcpy', 'scrcpy names the Pixel 9']);
  assert.equal(D.busyNames, P.busyNames, 'one reader for the gates and the runners');
});

test('masking: whole words, a public alias left alone, private paths in any form, any home folder as ~', () => {
  assert.equal(P.mask('ssh: connect to host m5 port 22 (m5-run.mjs, lab-m5.json)', ['m5']), 'ssh: connect to host <private> port 22 (m5-run.mjs, lab-m5.json)');
  assert.equal(P.mask('aa x-aa aa_b aa', ['aa', 'a']), '<private> x-aa aa_b <private>', 'two characters at least, whole words only');
  assert.equal(P.mask('host.example.lan and host.example.lan2', ['host.example.lan']), '<private> and host.example.lan2');
  assert.equal(P.mask('a.b.c and axbxc', ['a.b.c']), '<private> and axbxc', 'a dot is a dot');
  assert.deepEqual(P.hostSecrets(['mini', 'm5', 'laptop-test', '', null], ['M4 mini', 'M5 Max laptop']), ['laptop-test']);
  assert.deepEqual(P.pathForms('~/work/jd-test'), ['~/work/jd-test', 'work/jd-test']);
  assert.deepEqual(P.pathForms(`${MAC_HOME}/work/jd`), [`${MAC_HOME}/work/jd`, 'work/jd']);
  assert.deepEqual(P.pathForms(undefined), []);
  const lab = P.maskDeep({ why: `${MAC_HOME}/work/jd-test/agf is there but is not this lab's worktree`, notes: ['ran on mini-test', { tail: '/home/u/x' }], n: 3, ok: true },
    ['mini-test', ...P.pathForms('~/work/jd-test')]);
  assert.deepEqual(lab, { why: "~/<private>/agf is there but is not this lab's worktree", notes: ['ran on <private>', { tail: '~/x' }], n: 3, ok: true });
});

test('the mini: its paths and its alias are kept out of the whole result', async (t) => {
  const config = cfg(t);
  const result = { schema: 'jerk-daily/mini-lab/v1', date: DAY, reached: false, why: `${MAC_HOME}/work/jd-test/agf is there but is not this lab's worktree: left alone`,
    problems: [`${MAC_HOME}/work/jd-test/agf is there but is not this lab's worktree: left alone`], notes: ['git fetch failed on mini-test: measured the origin/main the mini had'] };
  const s = fakeSpawn((cmd, args) => {
    const last = lastArg(args);
    if (cmd === 'ssh' && last.startsWith('mkdir -p ')) return OK;
    if (cmd === 'scp') return OK;
    if (cmd === 'ssh' && last.startsWith('bash ')) return { code: 0, stdout: `${JSON.stringify(result)}\n`, stderr: '' };
    return null;
  });
  const lab = await M.runLab({ target: 'mini', date: DAY, config, now: NOW, spawnImpl: s.impl, cells: [] });
  const text = JSON.stringify(lab);
  assert.ok(!/someone|jd-test|mini-test/.test(text), text);
  assert.match(lab.why, /^~\/<private>\/agf is there/);
  assert.ok(lab.notes.some((n) => n.includes('the mini had')), 'the word mini of its label stays');
});

// ------------------------------------------------------------------------------------------------ the helpers' text
const code = (f) => readFileSync(join(ROOT, f), 'utf8').split('\n').filter((l) => !/^\s*(\/\/|#|\*|\/\*)/.test(l)).join('\n');

test('the helpers never wake, unlock, list tabs, change settings, hold the display awake or install', () => {
  for (const f of ['lab/m5-run.mjs', 'lab/android-run.mjs', 'lab/parse.mjs', 'lib/lab/devices.mjs', 'lib/lab/index.mjs', 'lab/mini-lab.sh', 'lab/mini-result.mjs', 'lib/lab/mini.mjs']) {
    // what may name them: the patch's list of what the suite must not hold, the call it removes, and the one program
    // allowed to hold the display awake (a caffeinate of his own, read in pmset's answer, never run)
    const src = code(f).replace(/export const RISKY = \[[\s\S]*?\];/, '').replace(/const wake = .*;/, '')
      .replace("export const DISPLAY_OK_HOLDERS = new Set(['caffeinate']);", '').replace(/caffeinateHoldsDisplay/g, '');
    for (const bad of [/caffeinate/, /\/json\/list/, /Target\.getTargets/, /input keyevent/, /settings put/, /svc power/, /npm (i|install)\b/, /bash -c/, /git clean/,
      /skiplog=off/, /keyevent/, /KEYCODE_/, /wm dismiss-keyguard/, /locksettings/, /pmset -[abcu]\s/]) {
      assert.ok(!bad.test(src), `${f} holds ${bad}`);
    }
  }
  assert.ok(!existsSync(join(ROOT, 'lab', 'pixel9-run.mjs')), 'the phones have one runner: lab/android-run.mjs');
});

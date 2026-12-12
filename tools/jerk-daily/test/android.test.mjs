// The phones' lab (DESIGN-v3 §4, §5): the gates by device key, the 2 s loop, a cell's outcome, android-run.mjs's whole
// run and the patch of tools/sync-android.mjs, offline. Every adb, ps and suite answer is faked; every value here is
// synthetic (no serial, host, path or note of his). Nothing runs against a device.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, posix } from 'node:path';
import { fileURLToPath } from 'node:url';

import { loadConfig } from '../lib/day.mjs';
import * as D from '../lib/lab/devices.mjs';
import * as P from '../lab/parse.mjs';
import * as A from '../lab/android-run.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const BASE = loadConfig(join(ROOT, 'config.json'), join(ROOT, 'no-such-private-file.json'));
const NOW = Date.UTC(2026, 11, 11, 20, 0, 0);
const SERIAL = 'SERIAL-TEST-123';
const SERIAL10 = 'SERIAL-TEST-456';
const PRIVATE = {
  hosts: { m5: 'laptop-test' },
  m5: { work: '~/.cache/jd-test', adb: '/opt/test/adb', node: '/opt/test/node' },
  devices: { pixel9: { adbSerial: SERIAL }, pixel10: { adbSerial: SERIAL10 } },
};

function scratch(t) {
  const dir = mkdtempSync(join(tmpdir(), 'jerk-daily-android-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  return dir;
}
const cfg = (t, priv = PRIVATE) => ({ ...BASE, dataDir: scratch(t), private: priv });
const lastArg = (args) => args[args.length - 1];

// ------------------------------------------------------------------------------------------------ synthetic dumps
// The phone script's answer (lab/parse.mjs PHONE_GATE_SCRIPT): awake, touched 15 min ago, one user and unlocked, Chrome
// in front, on AC with Stay awake for it, a paused music session, a system sound idle.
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
function phone(over = {}, { loop = false } = {}) {
  const parts = { ...PHONE, ...over };
  const names = loop ? ['power', 'trust', 'focus', 'battery', 'media', 'audio'] : ['power', 'trust', 'focus', 'battery', 'stay', 'media', 'audio'];
  return [...names.flatMap((n) => [`@${n}`, ...parts[n]]), '@phoneend', ''].join('\n');
}
const gateText = (over = {}, state = 'device') => ['@server', 'up', '@state', state, phone(over), '@mdns', '@end', ''].join('\n');
const STARTED = (usage = 'USAGE_MEDIA') => `  AudioPlaybackConfiguration piid:63 deviceId:2 u/pid:10171/12345 type:android.media.AudioTrack state:started attr:AudioAttributes: usage=${usage} content=CONTENT_TYPE_MUSIC`;

// ps on the laptop: the runners read `ps -axo pid,ppid,etime,command` (their own tree left out), the gate over ssh
// `ps -axo pid,etime,command`.
const PS_HEAD = '  PID  PPID ELAPSED COMMAND';
const psText = (...rows) => [PS_HEAD, '    1     0 10-00:00:00 /sbin/launchd', ...rows].join('\n');
const psGate = (...rows) => ['  PID ELAPSED COMMAND', '    1 10-00:00:00 /sbin/launchd', ...rows].join('\n');

// ------------------------------------------------------------------------------------------------ the gates
function gateSpawn(text, { ps = psGate(), reverse = '', forward = '' } = {}) {
  const calls = [];
  const impl = async (cmd, args) => {
    calls.push({ cmd, args });
    const last = String(lastArg(args));
    if (cmd !== 'ssh') return { code: 1, stdout: '', stderr: `unexpected ${cmd}` };
    if (last.startsWith('echo @jdbusyps')) return { code: 0, stdout: `@jdbusyps\n${ps}\n@jdbusyreverse\n${reverse}\n@jdbusyforward\n${forward}\n@jdbusyend\n`, stderr: '' };
    return { code: 0, stdout: text, stderr: '' };
  };
  return { calls, impl };
}

test('the gates by device key: one deviceLocked=0 line, on AC, Stay awake, nothing playing, no install running', async (t) => {
  const config = cfg(t);
  for (const key of ['pixel9', 'pixel10']) {
    const ok = gateSpawn(gateText());
    const g = await D.gatesAndroid(key, { config, spawnImpl: ok.impl, now: NOW, store: [] });
    assert.equal(g.pass, true, `${key}: ${g.why}`);
    assert.deepEqual([g.facts.locked, g.facts.trustLines, g.facts.plugged, g.facts.stayOn, g.facts.activityAgeMin], [false, 1, true, 7, 15]);
    const cmd = lastArg(ok.calls[0].args);
    assert.ok(cmd.includes(`'/opt/test/adb' -s '${key === 'pixel9' ? SERIAL : SERIAL10}' get-state`), 'always -s <serial>, the serial of that key');
    for (const word of ['KEYCODE', 'keyevent', 'input ', 'svc ', 'settings put', 'setprop', '/json/list', 'unlock', 'am start', 'forward tcp', 'reverse tcp']) {
      assert.ok(!cmd.includes(word), word);
    }
    assert.ok(!JSON.stringify(g).includes(SERIAL) && !JSON.stringify(g).includes(SERIAL10), 'no serial in what is kept');
  }
  const cases = [
    [gateText({ trust: ['deviceLocked=0', 'deviceLocked=0'] }), /its lock state cannot be told: dumpsys trust lists 2 users/],
    [gateText({ trust: ['deviceLocked=1'] }), /locked \(never unlocked by the lab\)/],
    [gateText({ trust: [] }), /its lock state is unknown/],
    [gateText({ battery: ['  AC powered: false', '  USB powered: false', '  Wireless powered: false', '  Dock powered: false'] }), /on battery/],
    [gateText({ battery: ['  AC powered: true', '  UPDATES STOPPED -- use \'reset\' to restart'] }), /its power source cannot be told/],
    [gateText({ stay: ['0'] }), /Stay awake is off \(stay_on_while_plugged_in=0\)/],
    [gateText({ stay: ['2'] }), /Stay awake is off for its charger \(stay_on_while_plugged_in=2, powered by AC\)/],
    [gateText({ media: [...PHONE.media.slice(0, 3), PHONE.media[3].replace('state=2', 'state=3')] }), /something is playing on it \(com\.example\.music\)/],
    [gateText({ audio: ['  players:', STARTED()] }), /something is playing on it \(a player \(media\)\)/],
    [gateText({ media: ['garbled'] }), /whether something is playing on it could not be read \(dumpsys media_session\)/],
    [gateText({ audio: ['nothing here'] }), /whether something is playing on it could not be read \(dumpsys audio\)/],
    [gateText({ power: ['  mWakefulness=Asleep', '  mLastWakeTime=1000000 (500000 ms ago)', '  mLastUserActivityTime=600000'] }), /its screen is off \(Asleep\): it is never woken/],
    [gateText({ focus: ['  mCurrentFocus=Window{9f u0 com.example.maps/com.example.maps.Main}'] }), /another app in front \(never switched\)/],
    [gateText({}, `error: device '${SERIAL}' not found`), /the Pixel 9 is not attached to the laptop's adb/],
    ['@state\ndevice\n@power\nnothing\n@end\n', /did not answer the gate checks in full/],
    ['complete garbage', /did not answer the gate checks in full|did not answer/],
  ];
  for (const [text, why] of cases) {
    const r = await D.gatesAndroid('pixel9', { config, spawnImpl: gateSpawn(text).impl, now: NOW, store: [] });
    assert.equal(r.pass, false, String(why));
    assert.match(r.why, why);
    assert.ok(!r.why.includes(SERIAL));
  }
  // a paused session (state=2) and a notification chime are not playing
  const paused = await D.gatesAndroid('pixel9', { config, spawnImpl: gateSpawn(gateText({ audio: ['  players:', STARTED('USAGE_NOTIFICATION')] })).impl, now: NOW, store: [] });
  assert.equal(paused.pass, true, paused.why);
  // an adb install running on the laptop is another tool on the phone: busy
  const install = gateSpawn(gateText(), { ps: psGate(`  700 00:03 /opt/test/adb -s ${SERIAL} install -r /tmp/app.apk`) });
  const busy = await D.gatesAndroid('pixel9', { config, spawnImpl: install.impl, now: NOW, store: [] });
  assert.equal(busy.pass, false);
  assert.match(busy.why, /busy: another run is using it \(adb install, adb names the Pixel 9\)/);
  assert.ok(!busy.why.includes(SERIAL));
  // the Pixel 10 is named as itself, by its own serial
  const absent10 = await D.gatesAndroid('pixel10', { config, spawnImpl: gateSpawn(gateText({}, `error: device '${SERIAL10}' not found`)).impl, now: NOW, store: [] });
  assert.match(absent10.why, /^the Pixel 10 is not attached to the laptop's adb/);
  // adb's server not running: the gate says so and asks adb nothing (a call would start it); the busy read is not made
  const cmd = P.androidGateCmd('/opt/test/adb', SERIAL);
  const firstAdb = cmd.indexOf("'/opt/test/adb'");
  assert.ok(cmd.indexOf(P.ADB_SERVER_UP) >= 0 && cmd.indexOf(P.ADB_SERVER_UP) < firstAdb, 'pgrep comes before any adb call');
  assert.ok(cmd.slice(cmd.lastIndexOf(`if ${P.ADB_SERVER_UP}; then`)).includes("'/opt/test/adb' -s"), 'every adb call is inside the check');
  assert.match(D.busyAndroidCmd('/opt/test/adb', SERIAL), /if pgrep -x adb >\/dev\/null 2>&1; then '\/opt\/test\/adb' -s '[^']+' reverse --list 2>&1; fi/);
  const down = gateSpawn('@server\ndown\n@end\n');
  const off = await D.gatesAndroid('pixel9', { config, spawnImpl: down.impl, now: NOW, store: [] });
  assert.deepEqual([off.pass, off.why, off.facts.server], [false, P.ADB_SERVER_WHY, false]);
  assert.equal(down.calls.length, 1, 'only the gate itself: no busy read');
  assert.match((await D.gatesAndroid('pixel9', { config, spawnImpl: gateSpawn(gateText().replace('@server\nup\n', '')).impl, now: NOW, store: [] })).why, /did not answer the gate checks in full/, 'no answer about the server: shut');
});

test('no serial in the private file: refused in words, nothing is asked of the laptop', async (t) => {
  const s = gateSpawn(gateText());
  const g = await D.gatesAndroid('pixel10', { config: cfg(t, { ...PRIVATE, devices: { pixel9: { adbSerial: SERIAL } } }), spawnImpl: s.impl, now: NOW, store: [] });
  assert.equal(g.pass, false);
  assert.match(g.why, /^no serial in the private file \(devices\.pixel10\.adbSerial in ~\/\.config\/jerk-daily\.json\)$/);
  assert.equal(s.calls.length, 0);
  const none = await D.gatesAndroid('pixel9', { config: cfg(t, {}), spawnImpl: s.impl, now: NOW, store: [] });
  assert.match(none.why, /^not configured: no hosts\.m5, m5\.work, m5\.node, m5\.adb, devices\.pixel9\.adbSerial in ~\/\.config\/jerk-daily\.json$/);
  assert.equal(s.calls.length, 0);
  assert.match(D.configMissing('pixel9', { private: { ...PRIVATE, devices: { pixel9: { adbSerial: 'a b;c' } } } }), /adbSerial must be plain characters/);
  assert.equal(D.configMissing('pixel9', { private: PRIVATE }), null);
});

test('the parsers: one deviceLocked line per user, the charger, the stay mask, sessions and players', () => {
  assert.deepEqual(P.parseTrust('deviceLocked=0'), { lines: 1, locked: false });
  assert.deepEqual(P.parseTrust('deviceLocked=0\ndeviceLocked=0'), { lines: 2, locked: null });
  assert.deepEqual(P.parseTrust('deviceLocked=0\ndeviceLocked=1'), { lines: 2, locked: true });
  assert.deepEqual(P.parseTrust(''), { lines: 0, locked: null });
  assert.deepEqual(P.parseBattery(PHONE.battery.join('\n')), { read: true, plugged: true, sources: ['AC'], updatesStopped: false, level: 80 });
  assert.equal(P.parseBattery('  USB powered: true\n  AC powered: false').plugged, true);
  assert.equal(P.parseBattery('nothing').plugged, null);
  assert.equal(P.parseStayOn('0'), 0);
  assert.equal(P.parseStayOn('null'), null);
  assert.deepEqual(P.parseMediaSessions(PHONE.media.join('\n')).playing, []);
  assert.deepEqual(P.parseMediaSessions(PHONE.media.join('\n').replace('{state=2', '{state=PLAYING(3)')).playing, ['com.example.music']);
  assert.deepEqual(P.parseAudioPlayers(`  players:\n${STARTED()}`).started, ['USAGE_MEDIA']);
  assert.deepEqual(P.parseAudioPlayers(`  players:\n${STARTED('USAGE_NOTIFICATION_RINGTONE')}`).started, []);
  assert.equal(P.parseAudioPlayers('').read, false);
  assert.equal(P.installAgeSec('NOW=2026-12-11 12:00:30\nlastUpdateTime=2026-12-11 12:00:00'), 30);
  assert.equal(P.installAgeSec('NOW=2026-12-11 12:00:30'), null);
  assert.deepEqual(P.foreignEntries({ forward: `${SERIAL} tcp:9333 localabstract:chrome_devtools_remote\nOTHER-PHONE tcp:9222 localabstract:x\n${SERIAL} tcp:5000 tcp:5000`,
    reverse: 'UsbFfs tcp:8771 tcp:8771', serial: SERIAL, ownForward: [9333], ownReverse: [8771] }), { forward: 1, reverse: 0 });
});

// ------------------------------------------------------------------------------------------------ the 2 s loop
test('the 2 s loop: AC lost and a player are his; an install or a foreign adb entry is another tool; a window after an install', async () => {
  const clean = { phone: P.parsePhoneReads(phone({}, { loop: true })), busy: [], install: false, foreign: { forward: 0, reverse: 0 } };
  assert.equal(P.androidLoopVerdict(clean, { now: NOW }).stop, null);
  const v = (over, opts = {}) => P.androidLoopVerdict({ ...clean, ...over }, { now: NOW, ...opts });
  assert.deepEqual(v({ phone: P.parsePhoneReads(phone({ battery: ['  AC powered: false', '  USB powered: false'] }, { loop: true })) }).stop,
    { by: 'you', why: 'stopped: the phone was unplugged (AC power lost)' });
  assert.deepEqual(v({ phone: P.parsePhoneReads(phone({ audio: ['  players:', STARTED()] }, { loop: true })) }).stop,
    { by: 'you', why: 'stopped: something started playing on it (a player (media))' });
  assert.equal(v({ phone: P.parsePhoneReads(phone({ trust: ['deviceLocked=1'] }, { loop: true })) }).stop.by, 'you');
  assert.deepEqual(v({ busy: ['adb install'], install: true }).stop, { by: 'another-tool', why: 'stopped: another tool was using it (adb install)' });
  assert.match(v({ foreign: { forward: 1, reverse: 0 } }).stop.why, /^stopped: another tool was using it \(1 adb forward entry not the run's own\)$/);
  assert.equal(v({ phone: P.parsePhoneReads(phone({ focus: ['  mCurrentFocus=Window{1 u0 com.google.android.packageinstaller/x.Y}'] }, { loop: true })) }).stop.by, 'another-tool');
  // three unread passes in a row are his; one is not
  let st = {};
  for (let i = 1; i <= 3; i++) {
    const r = P.androidLoopVerdict({ ...clean, phone: { complete: false } }, { now: NOW, state: st });
    st = r.state;
    assert.equal(r.stop?.by ?? null, i < 3 ? null : 'you');
  }
  // a window in front 30 s after an install seen in ps is the install's; 90 s after, his
  const other = P.parsePhoneReads(phone({ focus: ['  mCurrentFocus=Window{9f u0 com.example.other/com.example.other.Main}'] }, { loop: true }));
  const seen = P.androidLoopVerdict({ ...clean, busy: ['adb install'], install: true }, { now: NOW });
  assert.equal(seen.state.installSeenAt, NOW);
  assert.match(P.androidLoopVerdict({ ...clean, phone: other }, { now: NOW + 30_000, state: seen.state }).stop.why, /30 s after an adb install/);
  assert.equal(P.androidLoopVerdict({ ...clean, phone: other }, { now: NOW + 30_000, state: seen.state }).stop.by, 'another-tool');
  const late = P.androidLoopVerdict({ ...clean, phone: other }, { now: NOW + 90_000, state: seen.state });
  assert.equal(late.needInstallAge, true, 'not seen within 60 s: the phone is asked when its last package was installed');
  assert.deepEqual(P.androidLoopVerdict({ ...clean, phone: other, installAgeSec: 90 }, { now: NOW + 90_000, state: seen.state }).stop,
    { by: 'you', why: 'stopped: another app came to the front' });
  assert.equal(P.androidLoopVerdict({ ...clean, phone: other, installAgeSec: 30 }, { now: NOW + 90_000, state: seen.state }).stop.by, 'another-tool');
  assert.match(P.androidLoopVerdict({ ...clean, phone: P.parsePhoneReads(phone({ focus: ['  mCurrentFocus=Window{2 u0 NotificationShade}'] }, { loop: true })), installAgeSec: null }, { now: NOW }).stop.why,
    /the notification shade came down/);
});

test('loopOnce with a fake adb and ps: the reads, the run\'s own processes left out, the install asked for at a focus change', async () => {
  let psNow = psText('  500     1 00:10 node android-run.mjs --serial SERIAL-TEST-123', '  501   500 00:09 /opt/test/adb -s SERIAL-TEST-123 shell -tt getevent -q',
    '  502   400 00:10 bash -c node android-run.mjs --serial SERIAL-TEST-123');
  let focus = PHONE.focus;
  let fwd = `${SERIAL} tcp:9333 localabstract:chrome_devtools_remote`;
  let ageAnswer = 'NOW=2026-12-11 12:01:30\nlastUpdateTime=2026-12-11 12:00:00';
  const asked = [];
  let clock = NOW;
  const deps = {
    now: () => clock,
    ps: async () => ({ ok: true, out: psNow }),
    adb: async (args) => {
      asked.push(args[1] === P.PHONE_INSTALL_SCRIPT ? 'install-age' : args[0]);
      if (args[0] === 'shell' && args[1] === P.PHONE_LOOP_SCRIPT) return { ok: true, out: phone({ focus }, { loop: true }) };
      if (args[0] === 'shell' && args[1] === P.PHONE_INSTALL_SCRIPT) return { ok: true, out: ageAnswer };
      if (args[0] === 'forward') return { ok: true, out: fwd };
      if (args[0] === 'reverse') return { ok: true, out: 'UsbFfs tcp:8771 tcp:8771' };
      return { ok: false, out: '' };
    },
  };
  const ctx = { serial: SERIAL, name: 'the Pixel 9', own: { forward: [9333, 9373], reverse: [8771] }, state: {}, selfPid: 500, parentPid: 502 };
  assert.equal(await A.loopOnce(deps, ctx), null, 'its own tree and its parent shell name the serial, and are left out');
  assert.ok(!asked.includes('install-age'), 'the install age is read only at a focus change');
  // an adb install from another tool appears
  psNow = psText(`  800     1 00:01 /opt/test/adb -s ${SERIAL} install -r /tmp/app.apk`);
  const tool = await A.loopOnce(deps, ctx);
  assert.equal(tool.by, 'another-tool');
  assert.match(tool.why, /adb install/);
  // 30 s later the install is gone and a dialog is in front: still the install's
  psNow = psText();
  focus = ['  mCurrentFocus=Window{9f u0 com.example.updater/com.example.updater.Dialog}'];
  clock = NOW + 30_000;
  assert.equal((await A.loopOnce(deps, ctx)).by, 'another-tool');
  // 90 s later the phone says its last install was 90 s ago: his
  clock = NOW + 90_000;
  const his = await A.loopOnce(deps, ctx);
  assert.deepEqual(his, { by: 'you', why: 'stopped: another app came to the front' });
  assert.ok(asked.includes('install-age'));
  // a forward that is not the run's own
  focus = PHONE.focus;
  fwd = `${SERIAL} tcp:9333 localabstract:chrome_devtools_remote\n${SERIAL} tcp:5555 tcp:5555`;
  assert.equal((await A.loopOnce(deps, { ...ctx, state: {} })).by, 'another-tool');
  // an unread list is an unread pass, never a pass
  const blind = { ...deps, adb: async (args) => (args[0] === 'reverse' ? { ok: false, out: '' } : deps.adb(args)) };
  const c2 = { ...ctx, state: {} };
  fwd = `${SERIAL} tcp:9333 localabstract:chrome_devtools_remote`;
  assert.equal(await A.loopOnce(blind, c2), null);
  assert.equal(c2.state.unread, 1);
});

// ------------------------------------------------------------------------------------------------ a cell
const SC = { id: 'c1', cell: 'hyperbolic · jets · disc · play@4', view: '3333 · jets · disc', hash: 'k=3333&print=jets&chart=disc&rate=4&play=1', rate: 4 };
const SUITE_JSON = {
  ok: true, seconds: 20.1, panelHz: 120.02, touches: [], frames: 1200, late: 2, lost: 1, counted: 2, backed: 2, skips: 3, compared: 1100,
  device: 'Pixel 9 Pro XL, Android 16, Chrome 158.0.0.0', pops: 0, ghostFrames: 1, fidGrade: 'sharp', playKind: 'go', playRate: 4,
  ghostMeter: { ghostFrames: 1, movingFrames: 1100, shutterCoveredPct: 97.5, stepPx: 3.2, maxScore: 0.4, grade: 'clean', copies: 1 }, errors: [],
};

test('a cell: counted only when the telemetry check held, no touch came, and Play was going; Android\'s record beside it', () => {
  const ok = A.cellResult(SC, { code: 0, stdout: `${JSON.stringify(SUITE_JSON)}\n`, stderr: 'JERK_CONTEXT CTX-1\nJERK_TARGET T-1\n' });
  assert.deepEqual([ok.frames, ok.skips, ok.pops, ok.ghostFrames, ok.meterGhostFrames, ok.shutterCoveredPct, ok.playKind, ok.touches], [1200, 3, 0, 1, 1, 97.5, 'go', 0]);
  assert.deepEqual(ok.android, { agrees: true, late: 2, lost: 1, pictures: 3, atCountedSkip: 2, missedByPage: 1, withoutPicture: 1, panelHz: 120, seconds: 20.1, compared: 1100 });
  assert.deepEqual(ok.telemetry, { endpoint: '', paused: true, posts: null });
  assert.match(ok.note, /agrees/);
  const tel = A.cellResult(SC, { code: 2, stdout: '', stderr: 'sync-android: in the page: Error: JERK_TELEMETRY telemetry was on: not measured\n' });
  assert.deepEqual([tel.frames, tel.note, tel.dropped, tel.telemetry.endpoint], [null, 'telemetry was on: not measured', 'telemetry', 'not empty']);
  const touched = A.cellResult(SC, { code: 0, stdout: JSON.stringify({ ...SUITE_JSON, touches: [[10, 20, 'canvas']] }) });
  assert.deepEqual([touched.frames, touched.dropped, touched.note], [null, 'touch', 'the page saw 1 touch in a watch-only cell: not counted']);
  const refused = A.cellResult(SC, { code: 2, stderr: 'sync-android: Error: JERK_REFUSE Chrome on the phone made no browser context for the run (x): its tabs would open in your own profile' });
  assert.match(refused.note, /^refused: Chrome on the phone made no browser context/);
  const idle = A.cellResult(SC, { code: 0, stdout: JSON.stringify({ ...SUITE_JSON, playKind: 'idle' }) });
  assert.deepEqual([idle.frames, idle.note], [null, 'Play was not going on the phone at the end of the cell (idle): not counted']);
  const stopped = A.cellResult(SC, { code: null, stdout: '', stderr: '', stopped: 'stopped: the phone was touched (a hand on its screen or keys)' });
  assert.match(stopped.note, /during this one: not counted$/);
  const none = A.cellResult(SC, { code: 1, stdout: '', stderr: 'sync-android: Chrome on the phone does not answer' });
  assert.equal(none.note, 'the suite gave no result (exit 1): Chrome on the phone does not answer');
  assert.deepEqual(A.namedOf('JERK_CONTEXT C1\nJERK_TARGET T1\nJERK_TARGET T2\nJERK_TARGET T1\nJERK_TARGET undefined\n'), { targets: ['T1', 'T2'], contexts: ['C1'], own: false, refusal: null, telemetry: false });
});

// ------------------------------------------------------------------------------------------------ the whole run
function fakeChild() {
  const child = new EventEmitter();
  child.stdout = new EventEmitter();
  child.stderr = new EventEmitter();
  child.pid = 4242;
  return child;
}

/** A fake laptop and phone for android-run.mjs's run(): adb keeps its forward and reverse lists, the suite adds its own
 *  entries and answers after a few ms; `on` changes what a part says. */
function rig(t, { psRows = [], suite = () => ({ stdout: `${JSON.stringify(SUITE_JSON)}\n`, stderr: 'JERK_CONTEXT CTX-1\nJERK_TARGET T-1\n', code: 0, ms: 15 }),
  forward0 = '', reverse0 = '', gate = phone(), loop = () => phone({}, { loop: true }), touchAt = null, loopPs = null, serverUp = true } = {}) {
  const home = scratch(t);
  const dir = join(home, 'work', '2026-12-11', 'android-pixel9');
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, 'cells.json'), JSON.stringify({ scenarios: [SC, { ...SC, id: 'c2', hash: 'k=4*2&print=jets&chart=plane&rate=4&play=1' }] }));
  const lists = { forward: forward0 ? forward0.split('\n') : [], reverse: reverse0 ? reverse0.split('\n') : [] };
  const log = { adb: [], suites: [], killed: 0, removed: [], closeLeft: null };
  let started = false;
  const deps = {
    home, pid: 500, ppid: 499,
    now: Date.now,
    serverUp: async () => serverUp,
    sleep: (ms) => new Promise((r) => setTimeout(r, Math.min(ms, 5))),
    exists: () => true,
    freePort: async () => true,
    ps: async () => ({ ok: true, out: psText(...psRows, ...(started && loopPs ? [loopPs] : [])) }),
    adb: async (args) => {
      log.adb.push(args.join(' ').slice(0, 60));
      if (args[0] === 'get-state') return { ok: true, out: 'device\n' };
      if (args[0] === 'shell' && args[1] === P.PHONE_GATE_SCRIPT) return { ok: true, out: gate };
      if (args[0] === 'shell' && args[1] === P.PHONE_LOOP_SCRIPT) return { ok: true, out: loop() };
      if (args[0] === 'shell' && args[1] === P.PHONE_INSTALL_SCRIPT) return { ok: true, out: 'NOW=2026-12-11 12:10:00\nlastUpdateTime=2026-12-11 11:00:00' };
      if (args[0] === 'forward' && args[1] === '--list') return { ok: true, out: lists.forward.join('\n') };
      if (args[0] === 'reverse' && args[1] === '--list') return { ok: true, out: lists.reverse.join('\n') };
      if (args[1] === '--remove') {
        const k = args[0];
        lists[k] = lists[k].filter((l) => l.split(/\s+/)[1] !== args[2]);
        return { ok: true, out: '' };
      }
      return { ok: false, out: '', err: 'unexpected' };
    },
    spawnSuite: (args, env) => {
      started = true;
      const child = fakeChild();
      log.suites.push({ args, env });
      const port = args[args.indexOf('--port') + 1], cdp = args[args.indexOf('--cdp') + 1];
      if (!lists.reverse.some((l) => l.includes(`tcp:${port}`))) lists.reverse.push(`UsbFfs tcp:${port} tcp:${port}`);
      if (!lists.forward.some((l) => l.includes(`tcp:${cdp}`))) lists.forward.push(`${SERIAL} tcp:${cdp} localabstract:chrome_devtools_remote`);
      const a = suite(log.suites.length);
      child.timer = setTimeout(() => {
        if (a.stderr) child.stderr.emit('data', Buffer.from(a.stderr));
        if (a.stdout) child.stdout.emit('data', Buffer.from(a.stdout));
        child.emit('close', a.code, null);
      }, a.ms ?? 15);
      return child;
    },
    killSuite: (child) => { log.killed++; clearTimeout(child.timer); setTimeout(() => child.emit('close', null, 'SIGTERM'), 1); },
    watchInput: async (onHand) => {
      const timer = touchAt == null ? null : setTimeout(onHand, touchAt);
      return { stop: () => clearTimeout(timer) };
    },
    closeLeft: async (named, port) => { log.closeLeft = { named, port }; return { named: named.targets.length, closed: named.targets.length, left: 0, contexts: named.contexts.length, cleared: false }; },
    removeDir: (d) => log.removed.push(d),
  };
  const o = { dir, adb: '/opt/test/adb', serial: SERIAL, key: 'pixel9', name: 'the Pixel 9', capMs: 360_000, activityMin: 10, holdS: 20, ownProfile: false, loopMs: 5 };
  return { o, deps, log, lists, dir };
}

test('android-run: watch-only cells, the run\'s own context, its tabs closed by id, its adb entries removed, the folder gone', async (t) => {
  const r = rig(t);
  const out = await A.run(r.o, r.deps);
  assert.equal(out.ok, true, out.reason);
  assert.equal(out.opened, true);
  assert.deepEqual([out.stopped, out.stoppedBy], [null, null]);
  assert.equal(out.cells.length, 2);
  assert.ok(out.cells.every((c) => c.frames === 1200));
  assert.equal(out.mode, 'context');
  assert.equal(out.chrome, '158.0.0.0');
  assert.deepEqual(out.cleanup, { named: 1, closed: 1, left: 0, contexts: 1, cleared: false });
  assert.deepEqual(r.log.closeLeft.named.targets, ['T-1']);
  for (const s of r.log.suites) {
    assert.deepEqual(s.args.slice(1, 7), ['--serial', SERIAL, '--do', 'watch', '--hash', s.args[6]]);
    assert.ok(s.args.includes('--json') && s.args[s.args.indexOf('--seconds') + 1] === '20');
    assert.ok(!s.args.includes('--url') && !s.args.some((a) => /swipe|drag|turn|slide|riemann/.test(a)), 'watch only: no input');
    assert.equal(s.env.JERK_OWN_PROFILE, '');
    assert.match(s.env.JERK_ORIGIN, /^http:\/\/127\.0\.0\.1:\d+$/);
  }
  assert.deepEqual(r.lists, { forward: [], reverse: [] }, 'every entry the run added is removed');
  assert.deepEqual(out.removed.sort(), ['forward tcp:9333', 'reverse tcp:8771']);
  assert.deepEqual(r.log.removed, [r.dir]);
  assert.ok(!JSON.stringify(out).includes(SERIAL), 'the serial never leaves');
  assert.ok(!r.log.adb.some((a) => /keyevent|input |am start|settings put|svc |json\/list/.test(a)));
});

test('android-run: a touch stops it as yours; an install appearing stops it as another tool\'s; busy at the start is a refusal', async (t) => {
  const touched = rig(t, { touchAt: 5, suite: () => ({ stdout: '', stderr: '', code: null, ms: 5000 }) });
  const a = await A.run(touched.o, touched.deps);
  assert.deepEqual([a.stoppedBy, a.ok], ['you', false]);
  assert.match(a.stopped, /^stopped: the phone was touched/);
  assert.equal(touched.log.killed, 1);
  assert.equal(a.cells.length, 1, 'no cell starts after the stop');
  assert.match(a.cells[0].note, /during this one: not counted$/);
  assert.deepEqual(touched.lists, { forward: [], reverse: [] });

  const tool = rig(t, { loopPs: `  800     1 00:01 /opt/test/adb -s ${SERIAL} install -r /tmp/app.apk`, suite: () => ({ stdout: '', stderr: '', code: null, ms: 5000 }) });
  const b = await A.run(tool.o, tool.deps);
  assert.equal(b.stoppedBy, 'another-tool');
  assert.match(b.stopped, /another tool was using it \(adb install/);

  const unplugged = rig(t, { loop: () => phone({ battery: ['  AC powered: false', '  USB powered: false'] }, { loop: true }), suite: () => ({ stdout: '', stderr: '', code: null, ms: 5000 }) });
  const c = await A.run(unplugged.o, unplugged.deps);
  assert.deepEqual([c.stoppedBy, c.stopped], ['you', 'stopped: the phone was unplugged (AC power lost)']);

  const busy = rig(t, { psRows: [`  700     1 00:03 /opt/test/adb -s ${SERIAL} install -r /tmp/app.apk`] });
  const d = await A.run(busy.o, busy.deps);
  assert.deepEqual([d.opened, d.stoppedBy, d.stopped], [false, null, null]);
  assert.match(d.reason, /^busy: another run is using it \(adb install/);
  assert.equal(busy.log.suites.length, 0);

  const held = rig(t, { forward0: `${SERIAL} tcp:9222 localabstract:chrome_devtools_remote` });
  const e = await A.run(held.o, held.deps);
  assert.match(e.reason, /^busy: adb already holds 1 forward entry/);
  assert.equal(held.log.suites.length, 0);
  assert.deepEqual(held.lists.forward, [`${SERIAL} tcp:9222 localabstract:chrome_devtools_remote`], 'another run\'s entry is left alone');

  const noServer = rig(t, { serverUp: false });
  const g = await A.run(noServer.o, noServer.deps);
  assert.deepEqual([g.opened, g.stoppedBy, g.reason], [false, null, P.ADB_SERVER_WHY]);
  assert.deepEqual(noServer.log.adb, [], "adb's server not running: adb is asked nothing, so it is never started");

  const locked = rig(t, { gate: phone({ trust: ['deviceLocked=1'] }) });
  const f = await A.run(locked.o, locked.deps);
  assert.deepEqual([f.opened, f.stoppedBy], [false, 'you'], 'locked on the spot: he is there');
  assert.equal(locked.log.suites.length, 0);
});

test('android-run: the clean-up removes the run\'s own adb entries only; another tool\'s are left and named (safety review, finding 7)', async (t) => {
  const FOREIGN_F = `${SERIAL} tcp:9222 localabstract:chrome_devtools_remote`;
  const FOREIGN_R = 'UsbFfs tcp:8080 tcp:8080';
  const r = rig(t, { suite: (n) => ({ stdout: `${JSON.stringify(SUITE_JSON)}\n`, stderr: 'JERK_CONTEXT CTX-1\nJERK_TARGET T-1\n', code: 0, ms: n === 1 ? 40 : 15 }) });
  // another tool sets up its own forward and reverse while the first cell runs
  const spawn0 = r.deps.spawnSuite;
  r.deps.spawnSuite = (args, env) => { const c = spawn0(args, env); if (!r.lists.forward.includes(FOREIGN_F)) { r.lists.forward.push(FOREIGN_F); r.lists.reverse.push(FOREIGN_R); } return c; };
  const out = await A.run(r.o, r.deps);
  assert.equal(out.stoppedBy, 'another-tool', 'the loop saw the other tool');
  assert.deepEqual(out.removed.sort(), ['forward tcp:9333', 'reverse tcp:8771'], "the run's own entries");
  assert.deepEqual(r.lists, { forward: [FOREIGN_F], reverse: [FOREIGN_R] }, "the other tool's entries are left alone");
  assert.ok(out.errors.includes("left: another tool's forward tcp:9222") && out.errors.includes("left: another tool's reverse tcp:8080"), out.errors.join('; '));
  assert.deepEqual(A.ownEntries({ http: 8771, cdp: 9333, closer: 9373 }), ['forward tcp:9333', 'forward tcp:9373', 'reverse tcp:8771']);
});

test('android-run: Chrome\'s DevTools socket that never answers is cut at 5 s; past the cap + 60 s the last resort removes the run\'s own entries (safety review, finding 6)', async (t) => {
  // closeLeft: a fetch that never resolves and ignores its signal
  const adbCalls = [];
  const deps = { adb: async (args) => { adbCalls.push(args.join(' ')); return { ok: true, out: '' }; }, fetch: () => new Promise(() => {}), fetchTimeoutMs: 30 };
  const t0 = Date.now();
  const done = await A.closeLeft({ targets: ['T-1'], contexts: ['CTX-1'] }, 9373, deps);
  assert.ok(Date.now() - t0 < 3000, 'it gave up');
  assert.deepEqual(done, { named: 1, closed: 0, left: null, contexts: 0, cleared: false }, 'what it could not ask stays unknown');
  assert.deepEqual(adbCalls, ['forward tcp:9373 localabstract:chrome_devtools_remote']);
  // a fetch that honours its signal is aborted by it
  let aborted = false;
  const honours = { ...deps, fetch: (url, { signal }) => new Promise((_, rej) => signal.addEventListener('abort', () => { aborted = true; rej(signal.reason); })) };
  await A.closeLeft({ targets: ['T-1'] }, 9373, honours);
  assert.equal(aborted, true);

  // the last resort: the suite told to stop, exactly the run's own three entries removed (each with a timeout), the folder gone
  const home = scratch(t);
  const dir = join(home, 'work', '2026-12-11', 'android-pixel9-abc123');
  mkdirSync(dir, { recursive: true });
  const calls = [];
  let stopped = 0;
  const removedDirs = [];
  const o = { dir, adb: '/opt/test/adb', serial: SERIAL };
  const removed = A.lastResort(o, { http: 8771, cdp: 9333, closer: 9373 }, {
    stopRun: () => { stopped++; }, home, removeDir: (d) => removedDirs.push(d),
    execSync: (cmd, args, opts) => { calls.push({ cmd, args, timeout: opts.timeout }); if (args.includes('tcp:9373')) throw new Error('listener not found'); },
  });
  assert.equal(stopped, 1);
  assert.deepEqual(calls.map((c) => c.args.join(' ')), [
    `-s ${SERIAL} forward --remove tcp:9333`, `-s ${SERIAL} forward --remove tcp:9373`, `-s ${SERIAL} reverse --remove tcp:8771`]);
  assert.ok(calls.every((c) => c.cmd === '/opt/test/adb' && c.timeout === 10_000));
  assert.deepEqual(removed, ['forward tcp:9333', 'reverse tcp:8771'], 'one that was not there is not claimed');
  assert.deepEqual(removedDirs, [dir]);
  // before any port was chosen: no adb call; a folder that is not the run's own is kept
  calls.length = 0;
  removedDirs.length = 0;
  assert.deepEqual(A.lastResort({ ...o, dir: home }, null, { home, removeDir: (d) => removedDirs.push(d), execSync: (cmd, args) => calls.push(args) }), []);
  assert.deepEqual([calls, removedDirs], [[], []]);
});

test('android-run: a suite that finds telemetry on is not measured; one with no context is refused and nothing more runs', async (t) => {
  const tel = rig(t, { suite: () => ({ stdout: '', stderr: 'sync-android: in the page: Error: JERK_TELEMETRY telemetry was on: not measured\n', code: 2, ms: 5 }) });
  const a = await A.run(tel.o, tel.deps);
  assert.equal(a.ok, false);
  assert.ok(a.cells.every((c) => c.dropped === 'telemetry' && c.frames === null));
  const ref = rig(t, { suite: () => ({ stdout: '', stderr: 'JERK_REFUSE Chrome on the phone made no browser context for the run (none): its tabs would open in your own profile\n', code: 2, ms: 5 }) });
  const b = await A.run(ref.o, ref.deps);
  assert.equal(b.context, 'refused');
  assert.equal(b.cells.length, 1);
  assert.match(b.reason, /^refused: Chrome on the phone made no browser context/);
});

// ------------------------------------------------------------------------------------------------ the suite's patch
test('the patch of the repository\'s own tools/sync-android.mjs: the endpoint must read \'\' before anything is measured', () => {
  const file = join(ROOT, '..', 'sync-android.mjs');
  assert.ok(existsSync(file), 'tools/sync-android.mjs beside tools/jerk-daily');
  const p = D.patchSyncAndroid(readFileSync(file, 'utf8'));
  assert.equal(p.ok, true, p.why);
  assert.equal(p.telemetry, 1);
  const at = p.src.indexOf('S.start = () => {');
  assert.ok(at > 0);
  assert.equal(p.src.slice(at).split('\n')[1].trim(), D.TELEMETRY_CHECK, 'the first statement of S.start');
  assert.match(D.TELEMETRY_CHECK, /getEndpoint\(\) === ''/);
  assert.ok(!/[`]|\$\{/.test(D.TELEMETRY_CHECK), 'it sits inside the suite\'s template literal');
  assert.ok(!/KEYCODE|keyevent|am start -n/.test(p.src));
  // watch only: no touch and no adb finger is left that could be sent
  assert.ok(!/\.send\(\s*'Input\.dispatch|\bsh(?:Async)?\(`input swipe/.test(p.src), 'every input call site throws');
  // the patched suite still parses
  const dir = mkdtempSync(join(tmpdir(), 'jerk-daily-patch-'));
  try {
    writeFileSync(join(dir, 'sync-android.mjs'), p.src);
    const r = spawnSync(process.execPath, ['--check', join(dir, 'sync-android.mjs')], { encoding: 'utf8' });
    assert.equal(r.status, 0, r.stderr);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
  // the files the run ships with it: the patched suite's own closure, each holding nothing a run must not do (main's
  // suite of 11 Dec evening imports tools/perf/bench-android.mjs, which the patch replaces with a read-only check)
  const repo = join(ROOT, '..', '..');
  const closure = [];
  for (const queue = ['tools/sync-android.mjs'], seen = new Set(); queue.length;) {
    const rel = queue.shift();
    if (seen.has(rel)) continue;
    seen.add(rel);
    const text = readFileSync(join(repo, rel), 'utf8');
    closure.push({ rel, text });
    for (const m of text.matchAll(/(?:from\s+|import\s*\(\s*)['"](\.\.?\/[^'"]+)['"]/g)) queue.push(posix.normalize(posix.join(posix.dirname(rel), m[1])));
  }
  const shipped = D.shippedSuite(closure, p.src);
  assert.equal(shipped.ok, true, shipped.why);
  // without S.start the check cannot go in, and nothing runs on your phone
  const noStart = D.patchSyncAndroid(readFileSync(file, 'utf8').replace('S.start = () => {', 'S.begin = () => {'));
  assert.equal(noStart.ok, false);
  assert.match(noStart.why, /telemetry check cannot go in/);
});

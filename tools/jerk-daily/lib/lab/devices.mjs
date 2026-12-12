// Gated runs on his own devices (DESIGN-v3 §4, §5, §8), driven from the Intel over ssh to the laptop: the laptop's
// own screen ('m5', at night by default) and the phones on the laptop's adb ('pixel9' at night, 'pixel10' on demand
// unless labs.pixel10 says "night" in the private file). The iPad never runs: no lock check that fails closed exists,
// and a run would have to open a browser on it.
//
// Gates, read-only (lab/parse.mjs has the commands and the readers), before anything is copied. Each fails closed:
//   m5       the keyboard and mouse idle ≥ 15 min (HIDIdleTime), the screen not locked (IOConsoleUsers), the display
//            awake, on AC, the lid open (AppleClamshellState = No), nothing but a caffeinate holding the display awake
//            and no audio assertion of coreaudiod (pmset -g assertions: "<process> is keeping the display awake",
//            "something is playing on the laptop"), no screen sharing or screen saver, no other run on the laptop
//            (ps), and no episode from the laptop in the last 15 min, from a store that reaches that far back.
//   pixel9,  `adb -s <serial>` lists it as a device (else whether it advertises wireless debugging); dumpsys trust has
//   pixel10  exactly one deviceLocked= line, and it says 0; dumpsys power says Awake (it is never woken); its last
//            touch ≥ 10 min ago; Chrome already in front (no app is ever brought forward); on a charger (dumpsys
//            battery) with Stay awake on for it (stay_on_while_plugged_in); nothing playing (no media session at
//            state 3 and no audio player started); no other run on it (ps: a process naming its serial, a suite,
//            scrcpy, Appium, an `adb … install`; adb's forward and reverse lists empty); and no episode from it in
//            the last 15 min.
// The quiet gate's words follow DESIGN-v3 §3: "used in the last 15 minutes" for an episode with a hand action, "an
// Orbiflow page is open and sending on <device>" for one without (a tab left open), and the lab's own echo (a
// hand-free episode from the device inside a run of its own plus 1 min, `runs`) is left out.
//
// Runs (runLab):
//   m5       docs/index.html and docs/orbiflow-coi-sw.js at origin/main (the built, stamped pair GitHub Pages serves),
//            lab/m5-run.mjs, lab/parse.mjs and cells.json go to <m5.work>/<date>/m5-<run>/; m5-run.mjs serves them on
//            127.0.0.1 and holds each cell (at most 6: Play at its pace, ×4 unless the address says otherwise, 20 s)
//            in his Google Chrome with a temporary profile, at his laptop's size from tools/lib/devices.mjs.
//   phones   tools/sync-android.mjs and the files it imports at HEAD (the approved commit, in the night's checkout),
//            patched (never a KEYCODE_WAKEUP, an `am start` or `adb devices`; its tabs in a browser context of the run's
//            own, each named; the page's telemetry endpoint asserted '' before anything is measured), with the page at
//            origin/main, lab/android-run.mjs, lab/parse.mjs and cells.json, go to <m5.work>/<date>/android-<key>-<run>/;
//            each cell (at most 3) is watched only, 20 s, with Play started by the address (rate and play=1).
// The first run on a device is its attended smoke run (config lab.<device>.firstRun) until attended/<device>.json
// says it passed; until then a run needs `attended: true` (run.mjs --now --device <key> --attended). Each run has a
// folder of its own (<run>: its start and this process, runFolder), and a run whose folder is already there does not
// start; the folders are deleted afterwards, by the runners themselves and once more from here.
import { existsSync, mkdtempSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, posix } from 'node:path';
import { fileURLToPath } from 'node:url';
import { dayOf } from '../day.mjs';
import { readStamp } from '../live.mjs';
import { pick } from '../../../lib/devices.mjs';
import {
  ADB_SERVER_UP, androidGateCmd, BUSY_MARK, BUSY_PS, busyNames, hostSecrets, judgeAndroidGates, judgeMacGates, M5_BUSY_RULES, MAC_GATE_CMD, mask, maskDeep,
  parseAndroidGates, parseMacGates, pathForms, PIXEL_BUSY_RULES, programName,
} from '../../lab/parse.mjs';
import { canonicalAddress, cellsForDevice, playCellsFor, playOf, safeHash } from './cells.mjs';
import { cellsOf, lastJson } from './mini.mjs';
import { approvalCheck } from './approval.mjs';
import {
  checkRemotePath, dataDirOf, firstLine, IPAD_WHY, labelOf, NO_MODE_WHY, notReached, nowMs, readJson, remoteShellPath, repoOf, run,
  SCP_ARGS, scpPath, shq, sshArgs,
} from './index.mjs';

const LAB_DIR = fileURLToPath(new URL('../../lab/', import.meta.url));
/** The built page, as GitHub Pages serves it: read at origin/main, never built here. */
export const PAGE_FILES = ['docs/index.html', 'docs/orbiflow-coi-sw.js'];
export const SUITE = 'tools/sync-android.mjs';
export const PHONES = ['pixel9', 'pixel10'];
export const DEVICE_TARGETS = ['m5', ...PHONES];
const NAMES = { m5: 'the laptop', pixel9: 'the Pixel 9', pixel10: 'the Pixel 10' };
export const ATTENDED_WHY = 'not yet tried with you there';
/** The data root's STOP file, read again before a device run starts (lib/night.mjs reads it first). */
export const STOP_WHY = 'stopped by the STOP file in the data folder: nothing runs until it is removed';
/** The laptop's size: its profile in tools/lib/devices.mjs (AGENTS.md: sizes come from there, never a literal). */
export const M5_PROFILE = 'laptop';
export const PACE = 4;

// What a device holds when the day has no cells: kinds of view he uses most (findings/coverage.md §5.2), each as Play
// at ×4. Each is named as lib/lab/cells.mjs cellKey names it (class · print · chart · play@4), so a row of the panel
// holds the same view on every machine.
export const DEFAULT_M5_CELLS = [
  { cell: 'hyperbolic · jets · disc · play@4', sig: '3333', print: 'jets', chart: 'disc', action: 'play' },
  { cell: 'flat · jets · plane · play@4', sig: '4*2', print: 'jets', chart: 'plane', action: 'play' },
  { cell: 'with funnels · jets · disc · play@4', sig: '∞∞f', print: 'jets', chart: 'disc', action: 'play' },
  { cell: 'spherical · jets · globe · play@4', sig: '*532', print: 'jets', chart: 'globe', action: 'play' },
  { cell: 'with cusps · chain · disc · play@4', sig: '24∞', print: 'chain', chart: 'disc', action: 'play' },
  { cell: 'hyperbolic · chain · uhp · play@4', sig: '*642', print: 'chain', chart: 'uhp', action: 'play' },
];

function words(r, secrets) {
  return mask(r.timedOut ? 'it timed out' : firstLine(r.stderr.trim() || r.stdout.trim() || `exit ${r.code}`), secrets);
}
function unreachable(r, secrets, who = 'the laptop') {
  return `${who} did not answer (lid shut?): ${r.timedOut ? 'ssh timed out' : words(r, secrets)}`;
}

// ------------------------------------------------------------------------------------------------ the pace
/** One parameter of an address hash, or null. */
export function hashParam(hash, key) {
  for (const kv of String(hash ?? '').replace(/^#/, '').split('&')) {
    const k = kv.split('=')[0];
    if (k === key) return kv.slice(k.length + 1);
  }
  return null;
}
const withoutParams = (hash, keys) => String(hash ?? '').replace(/^#/, '').split('&').filter((kv) => kv && !keys.includes(kv.split('=')[0])).join('&');

/**
 * Play's pace for an address, by lab/play4x.mjs's rule (the mini's replays and the devices count the same pace): an
 * address that was playing (play=1) keeps its own rate (his 15:15 view keeps rate=5.28; 1 when it names none, the
 * page's own pace); one that was not playing gets ×4 (his ask: "pressing play at 4x the speed"). `override` (the cell's
 * own rate) wins when it is a number.
 */
export function paceOf(hash, override = null) {
  const o = Number(override);
  if (override != null && override !== '' && Number.isFinite(o) && o !== 0) return o;
  const r = Number(hashParam(hash, 'rate'));
  const own = Number.isFinite(r) && r !== 0 ? r : null;
  return hashParam(hash, 'play') === '1' ? own ?? 1 : PACE;
}
const fmtRate = (r) => String(Math.round(Number(r) * 100) / 100);

/** A cell as one Play scenario: {hash (safe, with rate=<r>&play=1: a phone's page starts Play from it), load (the same
 *  without play=1: the laptop starts Play itself, at that rate), rate}. The page's own pace of 1 is written as no rate=,
 *  as the page writes it. Null when the address is not fit for a run (no k=). */
export function playScenario(address, override = null) {
  const safe = safeHash(address ?? '');
  if (!safe || !/(^|&)k=/.test(safe)) return null;
  const rate = paceOf(safe, override);
  const base = withoutParams(safe, ['play', 'rate']);
  const load = rate === 1 ? base : `${base}&rate=${fmtRate(rate)}`;
  return { hash: `${load}&play=1`, load, rate: Number(fmtRate(rate)) };
}

const viewOfCell = (c) => c.view || [c.sig, c.print, c.chart].filter((x) => x && !String(x).startsWith('(')).join(' · ') || c.cell || null;
const untok = (s) => String(s ?? '').replace(/i/g, '∞').replace(/x/g, '×').replace(/\./g, '•');
function viewOfHash(hash) {
  const q = new URLSearchParams(String(hash ?? '').replace(/^#/, ''));
  const k = q.get('k');
  return k ? [untok(k), q.get('print') || 'jets', q.get('chart')].filter(Boolean).join(' · ') : null;
}

/**
 * The cells a device holds, as Play scenarios: [{id, cell, view, source, hash, load, rate}], at most `n`; a cell of the
 * day's Play cells adds what the panel shows beside it (lib/score.mjs play4xPanel, as lib/lab/mini.mjs cellOfCase
 * gives it for the mini): `named` {time, noteId, devKey} of the newest note that named it, and `rank`, its place among
 * the views he used most. Neither is sent to the device (forRunner).
 *  - The day's Play cells (lib/lab/cells.mjs playCells, in days/<date>/cells.json as `play`), this target's part
 *    (playCellsFor: the views his notes named on it first, then those it used most, at their own pace or ×4).
 *  - Else v2's cells (pickCells' list: cellsForDevice, the cells named on it first, then the most used), each as Play.
 *  - Else the defaults (DEFAULT_M5_CELLS).
 * `hash` (run.mjs --now --hash) replaces them all with that one address. `cells`: a play object ({named, used}), an
 * object holding one (`{play}`), or v2's list; without it the day's file is read.
 */
export function deviceScenarios({ target, cells, config, date, n, hash = null } = {}) {
  if (hash) {
    const s = playScenario(hash);
    return s ? [{ id: 'c1', cell: null, view: viewOfHash(s.hash), source: 'hash', ...s }] : [];
  }
  const cap = Math.max(0, Number.isFinite(Number(n)) ? Number(n) : 3);
  const out = [];
  const add = (c, address, override = null, more = {}) => {
    if (out.length >= cap) return;
    const s = playScenario(address, override);
    if (s && !out.some((x) => x.hash === s.hash)) out.push({ id: `c${out.length + 1}`, cell: c.cell ?? null, view: viewOfCell(c), source: c.source ?? null, ...s, ...more });
  };
  const given = cells && typeof cells === 'object' && !Array.isArray(cells) ? cells.play ?? cells : null;
  let play = null;
  try { play = playOf({ play: given, config, date }); } catch { play = null; }
  const namedOf = (c) => {
    const n0 = c.source === 'named' && Array.isArray(c.notes) ? c.notes[0] : null;
    return n0 ? { time: n0.hhmm ?? null, noteId: n0.id ?? null, devKey: n0.devKey ?? null } : null;
  };
  const rankOf = (c) => {
    const u = c.source === 'used' ? (Array.isArray(play?.used) ? play.used : []).find((x) => x?.cell === c.cell) : null;
    return Number.isFinite(u?.rank) ? u.rank : null;
  };
  for (const c of play ? playCellsFor(play, target, { n: cap, config }) : []) add(c, c.hash, c.rate, { named: namedOf(c), rank: rankOf(c) });
  if (out.length) return out;
  const list = cellsOf({ cells: Array.isArray(cells) ? cells : undefined, config, date });
  for (const c of list ? cellsForDevice(list, target, cap) : []) add({ ...c, source: 'cells' }, c.canonical || c.realUrl || (c.sig ? canonicalAddress({ ...c, action: 'play', rate: c.rate ?? null }) : ''));
  if (out.length) return out;
  for (const c of DEFAULT_M5_CELLS) add({ ...c, source: 'default' }, canonicalAddress({ ...c, action: 'play', rate: PACE }));
  return out;
}
/** The laptop's scenarios (at most config lab.m5.cells, 6). */
export const m5Scenarios = ({ cells, config, date, n, hash } = {}) => deviceScenarios({ target: 'm5', cells, config, date, n: n ?? (Number(config?.lab?.m5?.cells) || 6), hash });
/** A phone's scenarios (at most config lab.<key>.cells, 3). */
export const androidScenarios = ({ target = 'pixel9', cells, config, date, n, hash } = {}) => deviceScenarios({ target, cells, config, date, n: n ?? (Number(config?.lab?.[target]?.cells) || 3), hash })
  .map(({ load, ...sc }) => sc);

// ------------------------------------------------------------------------------------------------ gates
export async function gates({ target, config, spawnImpl, now = Date.now, store, runs } = {}) {
  if (target === 'm5') return gatesM5({ config, spawnImpl, now, store, runs });
  if (PHONES.includes(target)) return gatesAndroid(target, { config, spawnImpl, now, store, runs });
  if (target === 'ipad') return { pass: false, why: IPAD_WHY, facts: {} };
  return { pass: false, why: `no device lab is known for ${target}`, facts: {} };
}

export async function gatesM5({ config, spawnImpl, now = Date.now, store, runs } = {}) {
  const missing = configMissing('m5', config);
  if (missing) return { pass: false, why: missing, facts: {} };
  const host = config.private.hosts.m5;
  const r = await run(spawnImpl, 'ssh', [...sshArgs(host), MAC_GATE_CMD], { timeoutMs: 45_000 });
  if (!r.stdout.includes('@end')) return { pass: false, why: r.code === 0 ? 'the laptop did not answer the gate checks in full' : unreachable(r, [host]), facts: {} };
  const parsed = parseMacGates(r.stdout);
  const j = judgeMacGates(parsed, { idleMinSec: (Number(config?.lab?.m5?.idleMin) || 15) * 60 });
  const { assertions, pidNames, ...facts } = parsed;
  Object.assign(facts, j.assertions ?? {});
  const why = j.pass ? [] : [j.why];
  const busy = await busyM5({ config, spawnImpl });
  facts.busy = busy.names;
  if (busyWhy(busy)) why.push(busyWhy(busy));
  const quiet = await quietWhy({ config, store, now, devKey: 'm5', windowMin: Number(config?.lab?.m5?.quietMin) || 15, on: 'the laptop', runs, facts });
  if (quiet) why.push(quiet);
  return { pass: why.length === 0, why: why.length ? why.join('; ') : null, facts };
}

/** The phone's serial from the private file, and what is missing. */
function phoneConfig(key, config) {
  const P = config?.private ?? {};
  return { host: P.hosts?.m5, adb: P.m5?.adb, serial: P.devices?.[key]?.adbSerial };
}

export async function gatesAndroid(key, { config, spawnImpl, now = Date.now, store, runs } = {}) {
  const missing = configMissing(key, config);
  if (missing) return { pass: false, why: missing, facts: {} };
  const { host, adb, serial } = phoneConfig(key, config);
  const name = NAMES[key] ?? 'the phone';
  const r = await run(spawnImpl, 'ssh', [...sshArgs(host), androidGateCmd(adb, serial)], { timeoutMs: 60_000 });
  if (!r.stdout.includes('@end')) return { pass: false, why: r.code === 0 ? 'the laptop did not answer the gate checks in full' : unreachable(r, [host, serial]), facts: {} };
  const facts = parseAndroidGates(r.stdout, { serial });
  const j = judgeAndroidGates(facts, { activityMinMin: Number(config?.lab?.[key]?.idleMin) || 10, name });
  if (facts.server === false) return { pass: false, why: j.why, facts: maskDeep(facts, [serial]) };   // adb is asked nothing more
  const why = j.why ? [j.why] : [];
  const busy = await busyAndroid(key, { config, spawnImpl });
  facts.busy = busy.names;
  if (busyWhy(busy)) why.push(busyWhy(busy));
  const quiet = await quietWhy({ config, store, now, devKey: key, windowMin: Number(config?.lab?.[key]?.quietMin) || 15, on: 'it', runs, facts });
  if (quiet) why.push(quiet);
  return { pass: why.length === 0, why: why.length ? mask(why.join('; '), [serial]) : null, facts: maskDeep(facts, [serial]) };
}
/** v2's name for the Pixel 9's gates. */
export const gatesPixel9 = (o = {}) => gatesAndroid('pixel9', o);

/** The quiet gate's words (DESIGN-v3 §3), or null; its readings go into `facts`. */
async function quietWhy({ config, store, now, devKey, windowMin, on, runs, facts }) {
  const t = await recentTelemetry({ config, store, now, devKey, windowMin, ignore: runs });
  facts.lastEpisodeMinAgo = t.lastMinAgo;
  facts.lastEpisodeHand = t.hand;
  facts.storeRows = t.rows;
  facts.storeReachesMinAgo = t.reachesMinAgo;
  if (t.error) return t.reach === false ? `the store does not reach ${windowMin} minutes back (${t.error})` : `its telemetry could not be read (${t.error})`;
  if (t.lastMinAgo == null) return null;
  return t.hand
    ? `used in the last ${windowMin} minutes (${t.act ?? 'a hand action'} ${t.lastMinAgo} min ago)`
    : `an Orbiflow page is open and sending on ${on} (an episode with no hand action ${t.lastMinAgo} min ago): leave a tab other than Orbiflow in front`;
}

/**
 * The newest episode of a device in the last windowMin minutes, from the local store: {lastMinAgo|null, hand, act,
 * rows, reachesMinAgo, error, reach}. `hand`: whether any of them had a hand action (lib/telemetry.mjs hasHand); with
 * one, the newest such episode is the one said. `store`: raw rows (tests; taken to reach now unless `reachesMs` says
 * otherwise), or an object with readRange (and readCursor: lib/store.mjs's signatures), else lib/store.mjs itself. The
 * store must reach back over the window (its cursor's last good sync at or after now − windowMin): an older store does
 * not know the window (reach false), and that is an error, as is a store that cannot be read; the gate then stays shut.
 * `ignore`: run windows [{devKey, fromMs, toMs}]: a hand-free episode of that device inside one plus 1 min is the
 * lab's own echo, and left out.
 */
export async function recentTelemetry({ config, store, now = Date.now, devKey, windowMin = 15, reachesMs = null, ignore = [] } = {}) {
  const toMs = nowMs(now);
  const fromMs = toMs - windowMin * 60_000;
  let rows, reach = Number.isFinite(reachesMs) ? reachesMs : null;
  try {
    const S = Array.isArray(store) ? null : store && typeof store.readRange === 'function' ? store : await import('../store.mjs');
    rows = S ? await S.readRange({ config, fromMs, toMs: toMs + 60_000 }) : store;
    if (reach === null) {
      if (!S) reach = toMs;
      else if (typeof S.readCursor === 'function') {
        const c = S.readCursor(config);
        const at = Number(c?.syncedAt ?? c?.lastTs);
        reach = c && Number.isFinite(at) ? at : null;
      }
    }
  } catch (e) {
    return { lastMinAgo: null, hand: null, rows: null, reachesMinAgo: null, error: firstLine(e), reach: null };
  }
  const reachesMinAgo = Number.isFinite(reach) ? Math.round((toMs - reach) / 6000) / 10 : null;
  if (!Number.isFinite(reach) || reach < fromMs) {
    return { lastMinAgo: null, hand: null, rows: null, reachesMinAgo, reach: false,
      error: reach === null ? 'it was never synced' : `it reaches only ${reachesMinAgo} min back` };
  }
  let T;
  try { T = await import('../telemetry.mjs'); } catch (e) { return { lastMinAgo: null, hand: null, rows: null, reachesMinAgo, error: `lib/telemetry.mjs: ${firstLine(e)}`, reach: true }; }
  // lib/store.mjs readRange gives {ts, id, v: the row}; raw rows (tests) are taken as they are.
  const unwrap = (x) => (x && typeof x === 'object' && x.v && typeof x.v === 'object' ? { ...x.v, ts: x.v.ts ?? x.ts } : x);
  const list = (Array.isArray(rows) ? rows : []).map(unwrap).filter((x) => x && Number.isFinite(Number(x.ts)) && Number(x.ts) >= fromMs && Number(x.ts) <= toMs + 60_000);
  const slimAct = (x) => ({ act: x.act ?? x.primaryAction ?? '', acts: Array.isArray(x.acts) ? x.acts : Array.isArray(x.actions) ? x.actions : [] });
  const echo = (x, hand) => !hand && (ignore ?? []).some((w) => w && w.devKey === devKey && Number(x.ts) >= w.fromMs && Number(x.ts) <= w.toMs + 60_000);
  const mine = list.filter((x) => (x.devKey ?? T.deviceKey(x, config)) === devKey).map((x) => ({ x, a: slimAct(x), hand: T.hasHand(slimAct(x)) }))
    .filter((e) => !echo(e.x, e.hand));
  if (!mine.length) return { lastMinAgo: null, hand: null, rows: list.length, reachesMinAgo, error: null, reach: true };
  const hands = mine.filter((e) => e.hand);
  const said = (hands.length ? hands : mine).reduce((a, b) => (Number(b.x.ts) > Number(a.x.ts) ? b : a));
  const act = said.hand ? [said.a.act, ...said.a.acts].find((v) => v && T.hasHand({ act: v })) ?? null : null;
  return { lastMinAgo: Math.max(0, Math.round((toMs - Number(said.x.ts)) / 6000) / 10), hand: said.hand, act, rows: list.length, reachesMinAgo, error: null, reach: true };
}

// ------------------------------------------------------------------------------------------------ busy
// Another run using the device (read-only: ps, and adb's own lists of its forwards and reverses). The rules and the
// reader are lab/parse.mjs's, shared with the runners' own check on the spot. Our own ssh session's shell names the
// marker, and is left out.
export { BUSY_PS, busyNames, M5_BUSY_RULES, PIXEL_BUSY_RULES, programName };

export const busyM5Cmd = () => `echo ${BUSY_MARK}ps; ${BUSY_PS}; echo ${BUSY_MARK}end`;
export function busyAndroidCmd(adb, serial) {
  const a = `${shq(adb)} -s ${shq(serial)}`;
  // adb's lists only while its server runs: a call would start it (lab/parse.mjs ADB_SERVER_UP)
  return [`echo ${BUSY_MARK}ps`, BUSY_PS, `echo ${BUSY_MARK}reverse`, `if ${ADB_SERVER_UP}; then ${a} reverse --list 2>&1; fi`, `echo ${BUSY_MARK}forward`,
    `if ${ADB_SERVER_UP}; then ${a} forward --list 2>&1; fi`, `echo ${BUSY_MARK}end`].join('; ');
}
export const busyPixel9Cmd = busyAndroidCmd;

function busySections(text) {
  const out = {};
  let cur = null;
  for (const line of String(text ?? '').split('\n')) {
    const m = line.match(new RegExp(`^${BUSY_MARK}(\\w+)$`));
    if (m) { cur = m[1]; out[cur] ??= []; continue; }
    if (cur) out[cur].push(line);
  }
  return out;
}

const adbLines = (lines) => (lines ?? []).map((l) => l.trim()).filter((l) => l && !/^\* daemon|^adb server|^error: no devices/.test(l));

/** {names: [...], error} for the laptop's screen run. */
export async function busyM5({ config, spawnImpl } = {}) {
  const host = config?.private?.hosts?.m5;
  if (!host) return { names: [], error: 'no hosts.m5 in ~/.config/jerk-daily.json' };
  const r = await run(spawnImpl, 'ssh', [...sshArgs(host), busyM5Cmd()], { timeoutMs: 30_000 });
  const sec = busySections(r.stdout);
  if (!sec.end) return { names: [], error: r.timedOut ? 'ps timed out on the laptop' : `ps did not answer (${mask(firstLine(r.stderr || r.stdout || `exit ${r.code}`), [host])})` };
  return { names: busyNames((sec.ps ?? []).join('\n'), M5_BUSY_RULES), error: null };
}

/** {names: [...], error} for a phone on the laptop's adb: a process naming it, a suite, scrcpy, Appium or an `adb …
 *  install`; its forwards ("adb forward (1 entry)": `forward --list` lists every phone's, so only lines naming its
 *  serial) and reverses. */
export async function busyAndroid(key, { config, spawnImpl } = {}) {
  const { host, adb, serial } = phoneConfig(key, config);
  if (!host || !adb || !serial) return { names: [], error: 'not configured' };
  const r = await run(spawnImpl, 'ssh', [...sshArgs(host), busyAndroidCmd(adb, serial)], { timeoutMs: 45_000 });
  const sec = busySections(r.stdout);
  if (!sec.end) return { names: [], error: r.timedOut ? 'ps timed out on the laptop' : `ps did not answer (${mask(firstLine(r.stderr || r.stdout || `exit ${r.code}`), [host, serial])})` };
  const names = busyNames((sec.ps ?? []).join('\n'), PIXEL_BUSY_RULES, { serial, name: NAMES[key] ?? 'the phone' });
  const lists = { reverse: adbLines(sec.reverse), forward: adbLines(sec.forward).filter((l) => l.split(/\s+/)[0] === serial) };
  for (const kind of ['reverse', 'forward']) {
    const n = lists[kind].length;
    if (n) names.push(`adb ${kind} (${n} ${n === 1 ? 'entry' : 'entries'})`);
  }
  return { names, error: null };
}
export const busyPixel9 = (o = {}) => busyAndroid('pixel9', o);

/** The gate's words for a busy reading, or null when nothing else uses the device. */
export function busyWhy(busy) {
  if (!busy) return null;
  if (busy.error) return `busy? whether another run is using it could not be read (${busy.error})`;
  return busy.names.length ? `busy: another run is using it (${busy.names.slice(0, 6).join(', ')}${busy.names.length > 6 ? `, and ${busy.names.length - 6} more` : ''})` : null;
}

// ------------------------------------------------------------------------------------------------ first runs
/** attended/<device>.json (written by lib/night.mjs when an attended run passes) -> the record when it passed, else null. */
export function attendedRecord(config, target) {
  const r = readJson(join(dataDirOf(config), 'attended', `${target}.json`));
  return r && r.passed === true ? r : null;
}

/**
 * The first run's smoke setting while the device has no passing attended record and no reached run in nights/ or
 * days/; else null. The laptop: config lab.m5.firstRun ({cells: 3, playS: 6, capMin: 5}); a phone: lab.<key>.firstRun,
 * one cell by default.
 */
export function firstRunOf(config, target) {
  if (attendedRecord(config, target)) return null;
  const root = dataDirOf(config);
  for (const sub of ['nights', 'days']) {
    const dir = join(root, sub);
    if (!existsSync(dir)) continue;
    for (const d of readdirSync(dir)) {
      if (/^\d{4}-\d{2}-\d{2}$/.test(d) && readJson(join(dir, d, `lab-${target}.json`))?.reached === true) return null;
    }
  }
  const first = config?.lab?.[target]?.firstRun;
  if (first && typeof first === 'object') return first;
  return target === 'm5' ? { cells: 3, playS: 6, capMin: 5 } : { cells: 1 };
}

// ------------------------------------------------------------------------------------------------ the page and the suite
async function git(spawnImpl, repo, args) {
  return run(spawnImpl, 'git', ['-C', repo, ...args], { timeoutMs: 60_000 });
}

/** The built page at origin/main: [{rel, text}] (docs/index.html, docs/orbiflow-coi-sw.js), its stamp (the source
 *  commit it was built from) and the fetched head. Throws in words when a file cannot be read. */
export async function pageFiles(spawnImpl, repo, secrets = []) {
  const files = [];
  for (const rel of PAGE_FILES) {
    const r = await git(spawnImpl, repo, ['show', `origin/main:${rel}`]);
    if (!r.ok || !r.stdout) throw new Error(`${rel} could not be read at origin/main (${words(r, secrets)})`);
    files.push({ rel, text: r.stdout });
  }
  const head = await git(spawnImpl, repo, ['rev-parse', 'origin/main']);
  const stamp = readStamp(files[0].text);
  return { files, build: stamp.build, buildTs: stamp.buildTs, head: head.ok && /^[0-9a-f]{40}$/.test(head.stdout.trim()) ? head.stdout.trim() : null };
}

/**
 * The phone's copy of the page with the telemetry collector's address taken out (config.json telemetry.base, its
 * http, https and protocol-relative forms): the phones have no block on the network as the laptop's Chrome has (its
 * ingest route), so a page that would report from 127.0.0.1 posts to its own local server at most. A copy that still
 * names the collector's host is refused. -> {ok, files, blanked} | {ok: false, why}.
 */
export function blankCollector(files, config) {
  let host = '';
  try { host = new URL(String(config?.telemetry?.base ?? '')).host; } catch { host = ''; }
  if (!host) return { ok: false, why: 'no telemetry.base in config.json: the page copy cannot be checked for the collector, so nothing runs on your phone' };
  const re = new RegExp(`(?:https?:)?//${host.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`, 'gi');
  let blanked = 0;
  const out = files.map((f) => ({ ...f, text: String(f.text).replace(re, () => { blanked++; return ''; }) }));
  const still = out.filter((f) => f.text.toLowerCase().includes(host.toLowerCase())).map((f) => f.rel);
  if (still.length) return { ok: false, why: `the page copy still names the telemetry collector (${still.join(', ')}): not run on your phone` };
  return { ok: true, files: out, blanked };
}

/** The suite and every file it imports by a relative path, at HEAD (the approved commit in the night's checkout: the
 *  code that runs against his phone): [{rel, text}], rel from the repository's root. */
export async function suiteFiles(spawnImpl, repo, rev = 'HEAD') {
  const seen = new Map();
  const queue = [SUITE];
  while (queue.length) {
    const rel = queue.shift();
    if (seen.has(rel)) continue;
    if (seen.size >= 30) throw new Error(`${SUITE} imports more than 30 files`);
    const r = await git(spawnImpl, repo, ['show', `${rev}:${rel}`]);
    if (!r.ok) throw new Error(`${rel} could not be read at ${rev}`);
    seen.set(rel, r.stdout);
    for (const m of r.stdout.matchAll(/(?:from\s+|import\s*\(\s*)['"](\.\.?\/[^'"]+)['"]/g)) {
      const next = posix.normalize(posix.join(posix.dirname(rel), m[1]));
      if (next.startsWith('..')) throw new Error(`${SUITE} imports ${m[1]}, outside the repository`);
      queue.push(next);
    }
  }
  return [...seen].map(([rel, text]) => ({ rel, text }));
}

/** Each run's own folder on the laptop: m5-<run> or android-<key>-<run>, <run> the run's start and this process's id in
 *  base 36, so that two runs never share a folder (one run's clean-up would delete another's live profile). */
export function runFolder(target, now, pid = process.pid) {
  const id = `${Math.floor(nowMs(now)).toString(36)}${Number(pid).toString(36)}`;
  return target === 'm5' ? `m5-${id}` : `android-${target}-${id}`;
}
export const BUSY_DIR_WHY = "busy: the run's folder is already on the laptop (another run)";
const BUSY_DIR_MARK = '@jdbusydir';
// The remote command that refuses a folder already there, then makes `make`.
const freshDir = (dir, make) => `test ! -e ${remoteShellPath(dir)} || { echo ${BUSY_DIR_MARK}; exit 3; }; mkdir -p ${remoteShellPath(make)}`;

/**
 * While a device run goes (its ssh), the data root's STOP file is read every config lab.stopPollMs (10 s). When it
 * appears, the runner is sent SIGTERM over ssh (pkill -f on its own folder's script: no other process matches); the
 * runner's own stop then closes its window or tabs and cleans up, as at any signal. -> {end(), sent}.
 */
export function watchStop({ config, spawnImpl, host, folder, script }) {
  const file = join(dataDirOf(config), 'STOP');
  const every = Number(config?.lab?.stopPollMs) || 10_000;
  const w = { sent: false, end: () => clearInterval(timer) };
  const timer = setInterval(() => {
    if (w.sent || !existsSync(file)) return;
    w.sent = true;
    Promise.resolve(run(spawnImpl, 'ssh', [...sshArgs(host), `pkill -TERM -f ${shq(`${folder}/${script}`)}; true`], { timeoutMs: 30_000 })).catch(() => {});
  }, every);
  return w;
}

// Only a run's own folder: <work>/<YYYY-MM-DD>/(m5-<run>|android-<key>-<run>), or the names before runFolder.
async function removeRemote(spawnImpl, host, dir, work) {
  if (!dir.startsWith(`${work}/`) || !/\/\d{4}-\d{2}-\d{2}\/(m5(?:-[a-z0-9]+)?|android-[a-z0-9]+(?:-[a-z0-9]+)?)$/.test(dir)) return;
  await run(spawnImpl, 'ssh', [...sshArgs(host), `rm -rf -- ${remoteShellPath(dir)}; rmdir ${remoteShellPath(posix.dirname(dir))} 2>/dev/null; true`], { timeoutMs: 30_000 });
}

function devicePaths(config) {
  const P = config?.private ?? {};
  return { host: P.hosts?.m5, work: checkRemotePath(P.m5?.work, 'm5.work'), node: checkRemotePath(P.m5?.node, 'm5.node') };
}

/** m5.chrome from the private file (his Google Chrome when it is not in /Applications), or null for m5-run's own
 *  default. An absolute path of plain characters and spaces ("/Applications/Google Chrome.app/…"); it goes onto the
 *  remote command line quoted. Throws in words otherwise. */
export function chromePathOf(config) {
  const p = config?.private?.m5?.chrome;
  if (p == null || p === '') return null;
  const s = String(p);
  if (!/^\/[A-Za-z0-9._/ -]+$/.test(s) || s.includes('..')) throw new Error('m5.chrome must be an absolute path of plain characters');
  return s;
}

/**
 * What the private file lacks for a run on the target, in words, or null. Read before anything else (the attended
 * rule, the gates), so that an unconfigured device says so and touches nothing: "not configured: no hosts.m5, m5.work
 * in ~/.config/jerk-daily.json"; a phone whose serial alone is missing: "no serial in the private file (…)".
 */
export function configMissing(target, config) {
  const P = config?.private ?? {};
  const where = '~/.config/jerk-daily.json';
  const need = [!P.hosts?.m5 && 'hosts.m5', !P.m5?.work && 'm5.work', !P.m5?.node && 'm5.node', PHONES.includes(target) && !P.m5?.adb && 'm5.adb'].filter(Boolean);
  const serial = PHONES.includes(target) ? P.devices?.[target]?.adbSerial : 'n/a';
  if (need.length) return `not configured: no ${[...need, !serial && `devices.${target}.adbSerial`].filter(Boolean).join(', ')} in ${where}`;
  try {
    devicePaths(config);
    if (PHONES.includes(target)) checkRemotePath(P.m5.adb, 'm5.adb');
    if (target === 'm5') chromePathOf(config);
  } catch (e) {
    return `not configured: ${e.message} (${where})`;
  }
  if (!serial) return `no serial in the private file (devices.${target}.adbSerial in ${where})`;
  if (PHONES.includes(target) && !/^[A-Za-z0-9._:-]{4,80}$/.test(String(serial))) return `not configured: devices.${target}.adbSerial must be plain characters (${where})`;
  return null;
}

// What a device run's result must not carry: the laptop's alias (unless it is a word of a public label), the serials,
// and the private paths in any form (lab/parse.mjs maskDeep also says any home folder as ~).
function secretsOf(config, ...more) {
  const P = config?.private ?? {};
  const labels = (config?.devices ?? []).map((d) => d.label);
  return [...hostSecrets([P.hosts?.m5], labels), ...more.filter(Boolean), ...[P.m5?.work, P.m5?.node, P.m5?.adb].flatMap(pathForms)];
}

/** What a runner is sent of a scenario: the address and the names, never the note behind it. */
export const forRunner = ({ named, rank, ...s }) => s;

/** A row's status, in the mini's words where it has them (lab/play4x.mjs): measured; dropped (the page tried to send
 *  telemetry, or saw a touch in a watch-only cell); stopped (a sign of him or another tool, during it); failed (the
 *  page or the suite failed, or refused); else not counted (Play did not go, the page was not on screen). */
export function rowStatus(r) {
  if (r?.frames > 0) return 'measured';
  if (r?.dropped) return 'dropped';
  const note = String(r?.note ?? '');
  if (/during this one: not counted$/.test(note)) return 'stopped';
  if (r?.refused || /^(failed|refused|the suite gave no result)\b/.test(note)) return 'failed';
  return 'not counted';
}

/**
 * A runner's rows -> the rows the panel reads (lib/score.mjs play4xPanel: cell, source, named, rank, hash, rate, the
 * counts, status, why): the cell (the panel's row key, cells.mjs cellKey as the mini has it), its view, source, the
 * note that named it and its rank come from the scenario sent with the same id (`sent`) when the row lacks them;
 * status by rowStatus, and why (the row's note) when it was not measured; at most 8 errors a row. A row that is not an
 * object is left out.
 */
export function playRows(rows, sent = []) {
  const byId = new Map((Array.isArray(sent) ? sent : []).filter((s) => s?.id != null).map((s) => [String(s.id), s]));
  return (Array.isArray(rows) ? rows : []).filter((r) => r && typeof r === 'object').map((r) => {
    const sc = byId.get(String(r.id)) ?? {};
    const status = rowStatus(r);
    return {
      ...r, errors: Array.isArray(r.errors) ? r.errors.map(String).slice(0, 8) : [], cell: r.cell ?? sc.cell ?? null, view: r.view ?? sc.view ?? null, source: r.source ?? sc.source ?? null, named: r.named ?? sc.named ?? null,
      rank: Number.isFinite(r.rank) ? r.rank : Number.isFinite(sc.rank) ? sc.rank : null,
      status, why: status === 'measured' ? null : r.note ?? null,
    };
  });
}

/** How a run ended, in the result's words: the first stop or refusal, with the share of cells measured. */
function endWhy(res, scenarios) {
  const counted = scenarios.filter((s) => s.frames > 0).length;
  if (res.stopped) return `${res.stopped} (${counted} of ${scenarios.length} cells measured)`;
  if (counted === scenarios.length && counted > 0) return null;
  if (counted > 0) return `${scenarios.length - counted} of ${scenarios.length} cells not measured (${scenarios.find((s) => !(s.frames > 0))?.note ?? 'no reason given'})`;
  return null;
}

// ------------------------------------------------------------------------------------------------ m5
/** m5-run.mjs's output -> LabResult. Reached when a cell was measured; `started` once the browser opened on the laptop;
 *  `stoppedBy` as the runner said ('you', 'another-tool', or null for its cap or a signal). `cells`: the scenarios
 *  sent (playRows). */
export function m5Result(res, { target = 'm5', machine = null, build = null, page = null, now = Date.now, cells = [] } = {}) {
  if (!res || typeof res !== 'object') return notReached(target, "the laptop's run gave no result", { now, machine, build });
  const base = { stopped: res.stopped ?? null, stoppedBy: res.stoppedBy ?? null, started: res.opened === true, gates: res.gates ?? undefined, page };
  if (res.refused) return { ...notReached(target, `refused on the laptop: ${res.refused}`, { now, machine, build: res.build ?? build }), ...base };
  const scenarios = playRows(res.scenarios, cells);
  const counted = scenarios.filter((s) => s.frames > 0);
  const reached = counted.length > 0;
  const why = reached ? endWhy(res, scenarios)
    : res.stopped ? `${res.stopped}${scenarios.length ? ` (0 of ${scenarios.length} cells measured)` : ''}`
      : res.errors?.length ? (/^the browser could not be started/.test(String(res.errors[0])) ? String(res.errors[0]).slice(0, 240) : `the run failed: ${String(res.errors[0]).slice(0, 200)}`)
        : scenarios[0]?.note ?? 'the run measured nothing';
  return {
    target, machine, ranAt: res.startedAt ?? new Date(nowMs(now)).toISOString(), build: res.build ?? build,
    reached, why, scenarios, browser: res.browser ?? null, chrome: res.chrome ?? null, playwright: res.playwright ?? null, context: 'temporary profile', profile: res.profile ?? 'temporary profile',
    ...base, errors: Array.isArray(res.errors) ? res.errors : [],
    telemetry: { endpoint: scenarios.every((s) => s.telemetry?.endpoint === '' || s.telemetry == null) ? '' : 'not empty', paused: true, posts: Number(res.telemetry?.posts) || 0 },
    size: res.size ?? null, display: 'the main display',
  };
}

async function runM5({ target, date, config, now, spawnImpl, cells, machine, first, hash }) {
  let paths;
  try { paths = devicePaths(config); } catch (e) { return notReached(target, `not configured: ${e.message} (~/.config/jerk-daily.json)`, { now, machine }); }
  const { host, work, node } = paths;
  let chrome;
  try { chrome = chromePathOf(config); } catch (e) { return notReached(target, `not configured: ${e.message} (~/.config/jerk-daily.json)`, { now, machine }); }
  const secrets = secretsOf(config);
  const dir = `${work}/${dayOf(nowMs(now), config)}/${runFolder('m5', now)}`;
  const scenarios = m5Scenarios({ cells, config, date, n: first ? Number(first.cells) || 3 : undefined, hash });
  if (!scenarios.length) return notReached(target, 'no address to hold', { now, machine });
  const laptop = pick(M5_PROFILE)[0];
  const repo = repoOf(config);
  const tmp = mkdtempSync(join(tmpdir(), 'jerk-daily-m5-'));
  let page = null;
  try {
    try { page = await pageFiles(spawnImpl, repo, secrets); } catch (e) { return notReached(target, firstLine(e), { now, machine }); }
    for (const f of page.files) writeFileSync(join(tmp, posix.basename(f.rel)), f.text);
    for (const f of ['m5-run.mjs', 'parse.mjs']) writeFileSync(join(tmp, f), readFileSync(join(LAB_DIR, f)));
    writeFileSync(join(tmp, 'cells.json'), JSON.stringify({ scenarios: scenarios.map(forRunner) }));
    const build = page.build;
    const pageInfo = { build: page.build, buildTs: page.buildTs, head: page.head };
    let r = await run(spawnImpl, 'ssh', [...sshArgs(host), freshDir(dir, dir)], { timeoutMs: 30_000 });
    if (!r.ok) return notReached(target, r.stdout.includes(BUSY_DIR_MARK) ? BUSY_DIR_WHY : unreachable(r, secrets), { now, machine, build });
    const files = [...page.files.map((f) => posix.basename(f.rel)), 'm5-run.mjs', 'parse.mjs', 'cells.json'];
    r = await run(spawnImpl, 'scp', [...SCP_ARGS, ...files.map((f) => join(tmp, f)), `${host}:${scpPath(dir)}/`], { timeoutMs: 180_000 });
    if (!r.ok) {
      await removeRemote(spawnImpl, host, dir, work);
      return notReached(target, `the run could not be copied to the laptop (${words(r, secrets)})`, { now, machine, build });
    }
    const capS = Math.round((Number(first?.capMin) || Number(config?.lab?.m5?.capMin) || 12) * 60);
    const playS = Number(first?.playS) || Number(config?.lab?.m5?.playS) || 20;
    // The gate's idle time is asked for once more at the start (he may have come back while the run was copied), and
    // the run refuses on a machine that is not the laptop (Apple silicon, a battery, and the model when it is known).
    const idleS = Math.round((Number(config?.lab?.m5?.idleMin) || 15) * 60);
    const model = String(config?.private?.m5?.model ?? '');
    const expect = /^[A-Za-z0-9,._-]{2,40}$/.test(model) ? ['--expect-model', shq(model)] : [];
    const cmd = [remoteShellPath(node), remoteShellPath(`${dir}/m5-run.mjs`), '--dir', remoteShellPath(dir), '--cap-s', String(capS), '--idle-start-s', String(idleS),
      '--width', String(laptop.viewport.width), '--height', String(laptop.viewport.height), '--dpr', String(laptop.dpr), '--play-s', String(playS), ...expect,
      ...(chrome ? ['--chrome', shq(chrome)] : [])].join(' ');
    const halt = watchStop({ config, spawnImpl, host, folder: posix.basename(dir), script: 'm5-run.mjs' });
    try {
      r = await run(spawnImpl, 'ssh', [...sshArgs(host, { keepAlive: true }), cmd], { timeoutMs: capS * 1000 + 120_000 });
    } finally {
      halt.end();
    }
    const res = lastJson(r.stdout);
    await removeRemote(spawnImpl, host, dir, work);
    if (!res) return { ...notReached(target, r.timedOut ? "the laptop's run went past its limit and gave no result" : `the laptop's run gave no result (${words(r, secrets)})`, { now, machine, build }), started: true, page: pageInfo, ...(halt.sent ? { stopFile: true } : {}) };
    const lab = maskDeep(m5Result(res, { target, machine, build, page: pageInfo, now, cells: scenarios }), secrets);
    if (halt.sent) lab.stopFile = true;
    if (first) lab.smoke = { cells: scenarios.length, playS, capMin: capS / 60 };
    return lab;
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
}

// ------------------------------------------------------------------------------------------------ the phones
// What the suite must not hold once patched. `wm size` alone reads the screen size (the suite does, to aim its
// swipes); with an argument it would change it. `/json/version` is the one DevTools HTTP address it may read. No input
// at all: the patch turns the suite's two ways of moving the page (CDP's Input.dispatch… and adb's `input swipe`) into
// a throw ("jerk-daily: watch only"), and a call of either left after it is refused. An argv list starting 'devices' is
// `adb devices`, which lists every phone on the laptop (the patch gives it `adb -s <serial> get-state` instead).
export const RISKY = [/KEYCODE_/, /input keyevent/, /\/json\/list/, /(?<!application)\/json(?!\/version)\b/, /Target\.getTargets/, /setDiscoverTargets/,
  /Target\.activateTarget/, /Target\.attachToTarget/, /Target\.(?:setAutoAttach|attachToBrowserTarget|exposeDevToolsProtocol)/, /Page\.bringToFront/,
  /Browser\.close/, /Storage\.clear/, /Network\.clear/, /settings put/, /svc power/, /setprop/, /force-stop/, /\bam (start|broadcast|kill)/,
  /\bmonkey\b/, /\bcmd (statusbar|power|display|package)/, /\bpm\s/, /\bappops\b/, /\bcontent (?:insert|update|delete|call)\b/, /\blocksettings\b/,
  /\breboot\b/, /\bscreencap\b/, /\bscreenrecord\b/, /\buiautomator\b/,
  /\binput (?:tap|text|keycombination|roll|motionevent|draganddrop|press|mouse|touchscreen|touchpad|stylus|gamepad|trackball|joystick|keyboard)\b/,
  /\[\s*['"]devices['"]\s*[,\]]/, /skiplog=/, /[?&#]device=/, /\bwm (size|density)\s/,
  /\.send\(\s*['"`]Input\.dispatch/, /\bsh(?:Async)?\(\s*['"`]input swipe/, /['"`]input['"`]\s*,\s*['"`]swipe/];

/**
 * Never called here: its source becomes the patched suite's `__jerkCreate`, which opens every tab of the run. The
 * first call makes a browser context of the run's own (Target.createBrowserContext, disposed by Chrome when the
 * suite's connection closes, a stopped run's too): no history, cookie, storage or stored telemetry endpoint of his
 * profile is read or written. Each tab is checked to be in it, and named on stderr (JERK_TARGET <id>), as the context
 * is (JERK_CONTEXT <id>), so that android-run.mjs can close and dispose of them by id. When Chrome on the phone makes
 * no such context the run is refused (JERK_REFUSE), unless he approved his own profile for it (JERK_OWN_PROFILE=
 * approved, from config.private.approvals.<key>OwnProfile === true): then the run's own address (JERK_ORIGIN,
 * 127.0.0.1:<port>) has its storage cleared before the first tab, so no endpoint stored there can send the run's
 * episodes as his, and android-run.mjs clears it again afterwards.
 */
export function jerkCreateFactory() {
  const state = { ctx: null, mode: null };
  const say = (line) => { try { process.stderr.write(`${line}\n`); } catch { /* the pipe is gone */ } };
  return async (b, params, ...rest) => {
    if (!state.mode) {
      let why = 'no id';
      try {
        const c = await b.send('Target.createBrowserContext', { disposeOnDetach: true });
        state.ctx = (c && c.browserContextId) || null;
      } catch (e) {
        why = String((e && e.message) || e);
      }
      if (state.ctx) {
        state.mode = 'context';
        say(`JERK_CONTEXT ${state.ctx}`);
      } else if (process.env.JERK_OWN_PROFILE === 'approved' && process.env.JERK_ORIGIN) {
        state.mode = 'own';
        say('JERK_MODE own');
        await b.send('Storage.clearDataForOrigin', { origin: process.env.JERK_ORIGIN, storageTypes: 'all' });
      } else {
        throw new Error(`JERK_REFUSE Chrome on the phone made no browser context for the run (${why.slice(0, 160)}): its tabs would open in your own profile`);
      }
    }
    const r = await b.send('Target.createTarget', state.ctx ? { ...params, browserContextId: state.ctx } : params, ...rest);
    say(`JERK_TARGET ${r && r.targetId}`);
    if (state.ctx) {
      let at = null;
      try {
        const i = await b.send('Target.getTargetInfo', { targetId: r.targetId });
        at = i && i.targetInfo && i.targetInfo.browserContextId;
      } catch { /* unread: refused below */ }
      if (at !== state.ctx) {
        try { await b.send('Target.closeTarget', { targetId: r.targetId }); } catch { /* gone */ }
        throw new Error("JERK_REFUSE the tab did not open in the run's own browser context");
      }
    }
    return r;
  };
}

// The first statement of the injected S.start (DESIGN-v3 §5): nothing is measured unless the page's endpoint reads ''
// (an empty endpoint blocks every send), and the log can be paused. It runs in the page, inside the suite's template
// literal: no backtick and no `${` in it.
const S_START = 'S.start = () => {';
export const TELEMETRY_CHECK = "if (!(window.orbiflow.skipLog && typeof window.orbiflow.skipLog.getEndpoint === 'function' && window.orbiflow.skipLog.getEndpoint() === '' && typeof window.orbiflow.skipLog.setPaused === 'function')) throw new Error('JERK_TELEMETRY telemetry was on: not measured');";
// Beside the ghost count the suite already reads: the ghost meter's own record, and whether Play is going at the end
// (and at what rate). Optional: a suite without the anchor keeps its own fields.
const GHOST_ANCHOR = 'ghostFrames: ghost.ghostFrames || 0,';
const GHOST_MORE = ' ghostMeter: { ghostFrames: ghost.ghostFrames ?? null, movingFrames: ghost.movingFrames ?? null, shutterCoveredPct: ghost.shutterCoveredPct ?? null, stepPx: ghost.stepPx ?? null, maxScore: ghost.maxScore ?? null, grade: ghost.grade ?? null, copies: ghost.copies ?? null },'
  + " playKind: (window.orbiflow.play && window.orbiflow.play()) ? window.orbiflow.play().kind : null, playRate: (window.orbiflow.path && window.orbiflow.path.get && window.orbiflow.path.get()) ? window.orbiflow.path.get().rate : null,";

// main's suite, from the evening of Fri 11 Dec 2026, asks tools/perf/bench-android.mjs whether the phone is ready
// (assertAndroidDeviceReady): that lists every phone on the laptop (`adb devices -l`), and the file also holds tools
// that wake a phone and list its tabs, and imports the benches' touch driver. The patch puts this read-only check of
// the run's own serial in its place (the gate's rule: attached as a device, one `deviceLocked=0` line), so the run
// loads no file of the repository but the suite.
const BENCH_IMPORT = "import { assertAndroidDeviceReady } from './perf/bench-android.mjs';";
export const READY_STANDIN = "const assertAndroidDeviceReady = (serial, { adbBin = 'adb', execFn } = {}) => {"
  + " if (!serial) throw new Error('jerk-daily: --serial is required (adb devices is never run)');"
  + " const o = { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], timeout: 15000 };"
  + " const state = String(execFn(adbBin, ['-s', serial, 'get-state'], o)).trim();"
  + " if (state !== 'device') throw new Error('jerk-daily: the phone is not attached as a device (' + (state || 'no answer') + ')');"
  + " const unlocked = String(execFn(adbBin, ['-s', serial, 'shell', 'dumpsys trust'], o)).split('deviceLocked=0').length - 1;"
  + " if (unlocked !== 1) throw new Error('jerk-daily: the phone is locked, or its lock cannot be read');"
  + " return { serial }; };";

const RELATIVE_IMPORT = /(?:from\s+|import\s*\(\s*)['"](\.\.?\/[^'"]+)['"]/g;
const importsOf = (rel, text) => [...String(text).matchAll(RELATIVE_IMPORT)].map((m) => posix.normalize(posix.join(posix.dirname(rel), m[1])));

/** What a run ships for the phone: the patched suite, and the files it still imports by a relative path (their
 *  closure, read from `files`, suiteFiles's list). The run loads each of them beside the suite, so each must hold
 *  nothing RISKY, as the suite must. -> {ok: true, files: [{rel, text}]} | {ok: false, why}. */
export function shippedSuite(files, patchedSrc) {
  const byRel = new Map((files ?? []).map((f) => [f.rel, f.text]));
  const out = [{ rel: SUITE, text: String(patchedSrc ?? '') }];
  const seen = new Set([SUITE]);
  const queue = importsOf(SUITE, patchedSrc);
  while (queue.length) {
    const rel = queue.shift();
    if (seen.has(rel)) continue;
    seen.add(rel);
    if (rel.startsWith('..') || rel.startsWith('/')) return { ok: false, why: `${SUITE} imports ${rel}, outside the repository: not run on your phone` };
    if (!byRel.has(rel)) return { ok: false, why: `${rel}, which ${SUITE} imports, could not be read: not run on your phone` };
    const text = byRel.get(rel);
    const hit = RISKY.find((re) => re.test(text));
    if (hit) return { ok: false, why: `${rel}, which ${SUITE} imports, holds ${hit}: not run on your phone` };
    out.push({ rel, text });
    queue.push(...importsOf(rel, text));
  }
  return { ok: true, files: out };
}

/**
 * tools/sync-android.mjs, made fit for a run on his phone: its `sh('input keyevent KEYCODE_WAKEUP');` calls go (the
 * gate found the phone awake, and a sleeping phone is never woken), so does its `am start` of Chrome (the gate found
 * Chrome in front already, and no app is ever brought forward), its `adb devices` becomes `adb -s <serial>
 * get-state` (other phones on the laptop are left alone), and so does main's newer readiness check through
 * tools/perf/bench-android.mjs (READY_STANDIN takes the import's place), every Target.createTarget goes through `__jerkCreate`
 * (jerkCreateFactory: a browser context of the run's own, each tab checked and named on stderr, so that a tab left by
 * a stopped run can be closed by its id without listing his tabs), and the injected S.start first asserts that the
 * page's telemetry endpoint is '' (TELEMETRY_CHECK). Refused when the file no longer has what this patch knows, or
 * holds anything a run must not do (RISKY, read before the patch's own tab opener goes in).
 */
export function patchSyncAndroid(src) {
  let out = String(src ?? '');
  const wake = "sh('input keyevent KEYCODE_WAKEUP');";
  const wakes = out.split(wake).length - 1;
  if (!wakes) return { ok: false, why: 'tools/sync-android.mjs no longer wakes the phone the way the patch knows: read it again before a run' };
  out = out.split(wake).join('/* jerk-daily: never woken here */');
  const start = "sh('am start -n com.android.chrome/com.google.android.apps.chrome.Main');";
  const starts = out.split(start).length - 1;
  out = out.split(start).join('/* jerk-daily: Chrome was found in front by the gate; never started here */');
  const create = "await browser.send('Target.createTarget', ";
  const creates = out.split(create).length - 1;
  if (!creates) return { ok: false, why: 'tools/sync-android.mjs no longer opens its tabs the way the patch knows: read it again before a run' };
  out = out.split(create).join('await __jerkCreate(browser, ');
  const pick0 = "  try { out = execFileSync(ADB, ['devices'], { encoding: 'utf8' }); } catch { fail('adb is not installed or not on the PATH'); }";
  const picks = out.split(pick0).length - 1;
  out = out.split(pick0).join("  if (!want) fail('--serial is required (jerk-daily: adb devices is never run)'); try { out = `List of devices attached\\n${want}\\t${execFileSync(ADB, ['-s', want, 'get-state'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim()}\\n`; } catch { fail(`no device ${want} (adb -s get-state)`); }");
  const readies = out.split(BENCH_IMPORT).length - 1;
  out = out.split(BENCH_IMPORT).join(`${READY_STANDIN} // jerk-daily: in place of the benches' readiness check (never loaded here)`);
  const startsAt = out.split(S_START).length - 1;
  if (startsAt !== 1) return { ok: false, why: "tools/sync-android.mjs no longer starts its count the way the patch knows (S.start): the telemetry check cannot go in, so nothing runs on your phone" };
  out = out.replace(S_START, () => `${S_START}\n    ${TELEMETRY_CHECK}`);
  const ghosts = out.split(GHOST_ANCHOR).length - 1;
  if (ghosts === 1) out = out.replace(GHOST_ANCHOR, () => `${GHOST_ANCHOR}${GHOST_MORE}`);
  // watch only: the suite's touches (CDP) and adb's finger throw (RISKY refuses any call of either left after this)
  const touches = out.split("page.send('Input.dispatch").length - 1;
  out = out.split("page.send('Input.dispatch").join("__jerkNoInput('Input.dispatch");
  const swipes = out.split('shAsync(`input swipe ').length - 1;
  out = out.split('shAsync(`input swipe ').join('__jerkNoInput(`input swipe ');
  const anchor = "import { fileURLToPath } from 'node:url';";
  if (!out.includes(anchor)) return { ok: false, why: 'tools/sync-android.mjs changed its imports: read it again before a run' };
  const hit = RISKY.find((re) => re.test(out));
  if (hit) return { ok: false, why: `tools/sync-android.mjs now holds ${hit}: not run on your phone` };
  out = out.replace(anchor, () => `${anchor}\nconst __jerkCreate = (${jerkCreateFactory.toString()})();\nconst __jerkNoInput = (what) => { throw new Error('jerk-daily: watch only (' + String(what).split(' ').slice(0, 2).join(' ') + ' is never sent)'); };`);
  return { ok: true, src: out, wakes, starts, creates, picks, readies, touches, swipes, telemetry: 1, ghostMeter: ghosts === 1 };
}

/** android-run.mjs's output -> LabResult: per cell the page's frames, skips, pops and ghosts, and Android's record
 *  beside them; how the tabs were opened (`mode`: 'context', 'own profile (approved)'; `context: 'refused'` when Chrome
 *  made no context of the run's own), and the clean-up (`cleanup.left`: tabs it named still open; null when it could
 *  not ask). `cells`: the scenarios sent (playRows). */
export function androidResult(res, { target = 'pixel9', machine = null, build = null, page = null, now = Date.now, cells = [] } = {}) {
  if (!res || typeof res !== 'object') return notReached(target, "the laptop's run gave no result", { now, machine, build });
  const scenarios = playRows(res.cells, cells);
  const counted = scenarios.filter((s) => s.frames > 0);
  const base = {
    stopped: res.stopped ?? null, stoppedBy: res.stoppedBy ?? null, started: res.opened === true, gates: res.gates ?? undefined, page,
    mode: res.mode ?? null, context: res.context ?? res.mode ?? null, cleanup: res.cleanup ?? null, tabsLeft: res.cleanup ? res.cleanup.left ?? null : null,
    removed: res.removed ?? [], chrome: res.chrome ? `Chrome ${res.chrome}` : null, device: res.device ?? null, errors: Array.isArray(res.errors) ? res.errors : [],
  };
  if (!counted.length) {
    const why = String(res.reason || (res.errors?.length ? `failed: ${res.errors[0]}` : scenarios[0]?.note) || 'the run measured nothing').replace(/^gates: /, '');
    return { ...notReached(target, why, { now, machine, build }), scenarios, ...base };
  }
  return {
    target, machine, ranAt: res.startedAt ?? new Date(nowMs(now)).toISOString(), build, reached: true,
    why: endWhy(res, scenarios) ?? (scenarios.every((s) => s.android?.agrees) ? null : "in some cell the page's count and Android's record disagree"),
    scenarios, agrees: counted.every((s) => s.android?.agrees), ...base,
    telemetry: { endpoint: '', paused: true, posts: null },
  };
}
/** v2's name. */
export const pixel9Result = (res, o = {}) => androidResult(res, { target: 'pixel9', ...o });

async function runAndroid({ target, date, config, now, spawnImpl, cells, machine, first, hash }) {
  let paths;
  try { paths = devicePaths(config); } catch (e) { return notReached(target, `not configured: ${e.message} (~/.config/jerk-daily.json)`, { now, machine }); }
  const { host, work, node } = paths;
  const P = config.private;
  const { serial } = phoneConfig(target, config);
  let adb;
  try { adb = checkRemotePath(P.m5.adb, 'm5.adb'); } catch (e) { return notReached(target, `not configured: ${e.message} (~/.config/jerk-daily.json)`, { now, machine }); }
  const secrets = secretsOf(config, serial);
  const folder = runFolder(target, now);
  const dir = `${work}/${dayOf(nowMs(now), config)}/${folder}`;
  const scenarios = androidScenarios({ target, cells, config, date, n: first ? Number(first.cells) || 1 : undefined, hash });
  if (!scenarios.length) return notReached(target, 'no address to hold', { now, machine });
  const repo = repoOf(config);
  const tmp = mkdtempSync(join(tmpdir(), 'jerk-daily-android-'));
  let page = null;
  try {
    let files;
    try { files = await suiteFiles(spawnImpl, repo); } catch (e) { return notReached(target, firstLine(e), { now, machine }); }
    const patched = patchSyncAndroid(files[0].text);
    if (!patched.ok) return notReached(target, patched.why, { now, machine });
    const shipped = shippedSuite(files, patched.src);
    if (!shipped.ok) return notReached(target, shipped.why, { now, machine });
    files = shipped.files;
    try { page = await pageFiles(spawnImpl, repo, secrets); } catch (e) { return notReached(target, firstLine(e), { now, machine }); }
    const build = page.build;
    const pageInfo = { build: page.build, buildTs: page.buildTs, head: page.head };
    const blank = blankCollector(page.files, config);
    if (!blank.ok) return notReached(target, blank.why, { now, machine, build });
    page.files = blank.files;
    const root = join(tmp, folder);
    for (const f of [...files, ...page.files]) {
      mkdirSync(dirname(join(root, f.rel)), { recursive: true });
      writeFileSync(join(root, f.rel), f.text);
    }
    for (const f of ['android-run.mjs', 'parse.mjs']) writeFileSync(join(root, f), readFileSync(join(LAB_DIR, f)));
    writeFileSync(join(root, 'cells.json'), JSON.stringify({ scenarios: scenarios.map(forRunner) }));
    let r = await run(spawnImpl, 'ssh', [...sshArgs(host), freshDir(dir, posix.dirname(dir))], { timeoutMs: 30_000 });
    if (!r.ok) return notReached(target, r.stdout.includes(BUSY_DIR_MARK) ? BUSY_DIR_WHY : unreachable(r, secrets), { now, machine, build });
    r = await run(spawnImpl, 'scp', [...SCP_ARGS, '-r', root, `${host}:${scpPath(posix.dirname(dir))}/`], { timeoutMs: 180_000 });
    if (!r.ok) {
      await removeRemote(spawnImpl, host, dir, work);
      return notReached(target, `the run could not be copied to the laptop (${words(r, secrets)})`, { now, machine, build });
    }
    const capS = Math.round((Number(first?.capMin) || Number(config?.lab?.[target]?.capMin) || 6) * 60);
    const holdS = Number(first?.holdS) || Number(config?.lab?.[target]?.holdS) || 20;
    const cmd = [remoteShellPath(node), remoteShellPath(`${dir}/android-run.mjs`), '--dir', remoteShellPath(dir), '--adb', remoteShellPath(adb),
      '--serial', shq(serial), '--key', target, '--name', shq(NAMES[target] ?? 'the phone'), '--cap-s', String(capS),
      '--activity-min', String(Number(config?.lab?.[target]?.idleMin) || 10), '--hold-s', String(holdS),
      // His own Chrome profile only with his approval (private config, exactly true), when the phone's Chrome makes no
      // context of its own (his decision 10).
      ...(P.approvals?.[`${target}OwnProfile`] === true ? ['--own-profile-approved'] : [])].join(' ');
    const halt = watchStop({ config, spawnImpl, host, folder, script: 'android-run.mjs' });
    try {
      r = await run(spawnImpl, 'ssh', [...sshArgs(host, { keepAlive: true }), cmd], { timeoutMs: capS * 1000 + 120_000 });
    } finally {
      halt.end();
    }
    const res = lastJson(mask(r.stdout, [serial]));
    await removeRemote(spawnImpl, host, dir, work);
    if (!res) return { ...notReached(target, r.timedOut ? "the laptop's run went past its limit and gave no result" : `the laptop's run gave no result (${words(r, secrets)})`, { now, machine, build }), started: true, page: pageInfo, ...(halt.sent ? { stopFile: true } : {}) };
    const lab = maskDeep(androidResult(res, { target, machine, build, page: pageInfo, now, cells: scenarios }), secrets);
    if (halt.sent) lab.stopFile = true;
    if (first) lab.smoke = { cells: scenarios.length, holdS, capMin: capS / 60 };
    return lab;
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
}

// ------------------------------------------------------------------------------------------------ runLab
/**
 * runLab({target, date, config, now, spawnImpl, cells, store, force, mode, attended, onDemand, hash, runs}) -> LabResult
 * for 'm5', 'pixel9' or 'pixel10' (the iPad is refused).
 *  - mode 'night' (lib/night.mjs's rounds) or 'now' (run.mjs --now --device): the night's rules (the window, one run a
 *    night, signs of him) are lib/night.mjs's; here the device's own: the STOP file and the approved commit once more
 *    (a caller that skips lib/night.mjs still meets them), the attended rule, then the gates, then the run. Any other
 *    mode, or none, is refused (NO_MODE_WHY) before anything is read.
 *  - attended: he said he is there (run.mjs --attended). Until attended/<target>.json says a run passed, a run needs it,
 *    and it is the smoke run (firstRunOf).
 *  - hash: one address in place of the cells (run.mjs --now --hash).
 *  - runs: the night's run windows [{devKey, fromMs, toMs}], for the quiet gate's echo rule.
 */
export async function runLab({ target, date, config, now = Date.now, spawnImpl, cells, store, force = false, mode = null, attended = false, onDemand = false, hash = null, runs = [] } = {}) {
  const machine = labelOf(target, config);
  if (target === 'ipad') return notReached(target, IPAD_WHY, { now, machine });
  if (!DEVICE_TARGETS.includes(target)) return notReached(target, `no device lab is known for ${target}`, { now, machine });
  if (mode !== 'night' && mode !== 'now') return notReached(target, NO_MODE_WHY, { now, machine });
  const missing = configMissing(target, config);
  if (missing) return notReached(target, missing, { now, machine });
  const stop = join(dataDirOf(config), 'STOP');
  if (existsSync(stop)) return notReached(target, STOP_WHY, { now, machine });
  const approval = approvalCheck({ repo: repoOf(config), sha: config?.private?.labApproved });
  if (!approval.ok) return notReached(target, approval.why, { now, machine });
  const first = firstRunOf(config, target);
  if (!attendedRecord(config, target) && attended !== true) {
    return notReached(target, `${ATTENDED_WHY}: its first run is on demand, with you there (run.mjs --now --device ${target} --attended)`, { now, machine });
  }
  const g = await gates({ target, config, spawnImpl, now, store, runs });
  if (!g.pass) return { ...notReached(target, g.why, { now, machine }), gates: g.facts };
  const lab = target === 'm5'
    ? await runM5({ target, date, config, now, spawnImpl, cells, machine, first, hash })
    : await runAndroid({ target, date, config, now, spawnImpl, cells, machine, first, hash });
  return { ...lab, gates: lab.gates ?? g.facts, ...(attended ? { attended: true } : {}), ...(hash ? { hash: safeHash(hash) } : {}) };
}

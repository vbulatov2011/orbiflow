// The night (DESIGN-v3 §3, §4 "the first run is attended", §8 "the approved commit", §11): when a device of his may be
// measured while he sleeps, and what stops it. run.mjs owns the command line and the lock; this file holds the rules.
//
//   00:20         run.mjs --mini-lab   the store, telemetry, builds, notes and cells of his day, then the headless lab on
//                                      the mini (nights/<key>/lab-mini.json).
//   01:15..04:45  run.mjs --night      a device round every 30 minutes: each device not yet run tonight, one after another,
//                                      when everything below lets it (nightRound).
//   06:05         run.mjs              the daily page, which reads the night's files and runs nothing on a device
//                                      (nightLabs, then nowLabOfDay, then gapWords).
//   on his word   run.mjs --now --device <key> [--hash <h>] [--attended]   the on-demand run (nowRun): only when his
//                                      own message asks for it. Every gate, the approved commit, the attended rule and
//                                      the signs of him hold (a hand action on any of his devices in the last 15
//                                      minutes refuses it, as it refuses a round); outside 01:00-05:30 it needs
//                                      --attended, which says he is there; it does not count toward the night.
//
// What holds a device back, in the order it is read (the first that refuses is the one the page says):
//   0. the round itself: inside 01:00-05:30, no STOP file, a night record that reads, the night not ended, and the
//      device's switch (labs.<device> in the private file: the M5 and the Pixel 9 "night", the Pixel 10 "on-demand",
//      the iPad never);
//   1. the device code is the commit he approved (labApproved in the private file; approvalCheck);
//   2. its first run was attended (attended/<device>.json, written by a passing `--now --attended`);
//   3. no hold written for his day (days/<day>/lab-<device>.json with `held`, v2's rule: it runs out at 03:00);
//   4. its whole run fits before 05:30: now plus its limit (lib/lab/index.mjs KIND_TIMEOUT_MS.devices, 25 min) is no
//      later than 05:30, checked at that device's own start, so the second device of a round is checked when it starts;
//   5. the night's device time: each device counts at its cap plus 2 minutes (the longest its runner can hold it:
//      m5-run exits at the cap + 60 s, its ssh is killed at the cap + 120 s), 30 minutes in all;
//   6. the lab's own tests passed tonight (selftest.json; one run a night for the commit, before the first device);
//   7. the store reaches the last 15 minutes (a round that can start a device syncs it first, when its last sync is
//      25 minutes old: each round, never more than once a run);
//   8. no sign of him: an episode with a hand action from any of his devices since the night's first device start ends
//      the night for every device; before that start, one in the last 15 minutes refuses the round (he is up; a later
//      round tries again); an episode without one refuses only its own device ("an Orbiflow page is open and sending
//      on …"); the lab's own echo (a hand-free episode from the device it ran on, inside that run plus 1 min) is
//      ignored;
//   then the device's own gates and run (lib/lab/index.mjs runLab). A stop by him there (`stoppedBy: 'you'`) ends the
//   night for every device; a stop by another tool (`'another-tool'`) ends that device's night only.
// A refused gate is not a run: a later round tries the device again. One run per device per night.
//
// Files under the data root:
//   STOP                          touch it and no job runs anything until it is removed (run-job.sh and run.mjs).
//   nights/<key>/night.json       the night's record: its rounds, each device's state, the approval, the self-test,
//                                 the device time used, the runs' windows, and whether he ended it.
//   nights/<key>/lab-<device>.json  the device's run, or the latest refusal in words; lab-mini.json the mini's run.
//   nights/<key>/selftest.json    the self-test of the night.
//   attended/<device>.json        the attended first run: {passed, at, build, chrome, context, …}.
//   now/<YYYY-MM-DDTHHMM>-<device>.json  each on-demand run or refusal.
// The night's key is the local date of `ts + 12 h`: 00:20, 01:15 and 04:45 are one night, keyed by the morning after.
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, statSync, unlinkSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join, posix } from 'node:path';
import { addDays, dayOf } from './day.mjs';
import * as L from './lab/index.mjs';
import { approvalCheck, CODE_ROOT, gitRead, mainDiffers, NO_APPROVAL_WHY, resolveCommit } from './lab/approval.mjs';
import { hasHand } from './telemetry.mjs';

/** The approved commit's rules (lib/lab/approval.mjs), re-exported: run.mjs and the tests read them here. */
export {
  approvalCheck, approvalDiff, CODE_ROOT, DEVICE_PATHSPEC, devicePaths, EMPTY_TREE, inDevicePathspec, mainDiffers, NO_APPROVAL_WHY, SUITE,
  suiteImports,
} from './lab/approval.mjs';

// The night's numbers (DESIGN-v3 §3). config.json lab.night may set each; the code holds the brief's values.
export const NIGHT_DEFAULTS = Object.freeze({
  from: '01:00', to: '05:30', budgetMin: 30, slackMin: 2, keyShiftHours: 12, quietMin: 15, echoMin: 1, syncEveryMin: 25,
  handFreeEndsNight: false,
});
/** Each device's cap when config.json has none (lab.<device>.capMin): the M5 12 min, a phone 6. */
export const CAP_DEFAULTS = Object.freeze({ m5: 12, pixel9: 6, pixel10: 6 });
/** labs.<device> in the private file: night, on-demand or off; these when it says nothing (DESIGN-v3 §4). One table,
 *  lib/lab/index.mjs's: the night's rounds and runLab's routing read the same switches. */
export const LAB_DEFAULTS = L.LAB_SWITCH_DEFAULTS;
/** The devices an on-demand run can reach. */
export const NOW_DEVICES = Object.freeze(['m5', 'pixel9', 'pixel10']);
export const SELFTEST_FILES = Object.freeze([
  'tools/jerk-daily/test/android.test.mjs', 'tools/jerk-daily/test/lab.test.mjs', 'tools/jerk-daily/test/night.test.mjs',
]);

/** An on-demand run outside 01:00-05:30 without --attended (safety review, finding 1). */
export const OUTSIDE_WINDOW_WHY = 'outside the night window an on-demand run needs --attended: only when he has said, in his own message, that he is there';
export const ATTENDED_WHY = 'not yet tried with you there';
export const SELFTEST_WHY = "the lab's own tests failed";
export const IPAD_WHY = L.IPAD_WHY;
export const IPAD_NOW_WHY = L.IPAD_NOW_WHY;
export const MINI_NOW_WHY = "the mini is the lab machine: its lab runs with --mini-lab (00:20), not as a device run";
export const ON_DEMAND_NIGHT_WHY = L.ON_DEMAND_NIGHT_WHY;

// ------------------------------------------------------------------------------------------------ small helpers
const DAY_MS = 86_400_000;
const MIN = 60_000;

function settings(config) {
  return { ...NIGHT_DEFAULTS, ...(config?.lab?.night ?? {}) };
}

function tzOf(config) {
  return config?.day?.tz ?? 'America/Los_Angeles';
}

/** The wall clock in his zone: {date: 'YYYY-MM-DD', sec: seconds since midnight, hhmm: 'HH:MM'}. */
export function wall(ms, config) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', {
    timeZone: tzOf(config), hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit',
  }).formatToParts(new Date(ms)).filter((x) => x.type !== 'literal').map((x) => [x.type, x.value]));
  const h = Number(p.hour) % 24;
  return { date: `${p.year}-${p.month}-${p.day}`, sec: h * 3600 + Number(p.minute) * 60 + Number(p.second), hhmm: `${String(h).padStart(2, '0')}:${p.minute}` };
}

function secOf(hhmm) {
  const m = /^(\d{1,2}):(\d{2})$/.exec(String(hhmm ?? ''));
  if (!m) throw new Error(`a time of day wants HH:MM, got ${hhmm}`);
  return Number(m[1]) * 3600 + Number(m[2]) * 60;
}

const clock = (ms, config) => (Number.isFinite(ms) ? wall(ms, config).hhmm : '?');
const iso = (ms) => new Date(ms).toISOString();

function home(text) {
  const h = homedir();
  return h && h !== '/' ? String(text).split(h).join('~') : String(text);
}

function firstLine(e) {
  return home(String(e?.message ?? e).split('\n')[0]).slice(0, 300);
}

export function labelOf(config, key) {
  return (config?.devices ?? []).find((d) => d.key === key)?.label ?? key;
}

function readJsonFile(file) {
  let text;
  try { text = readFileSync(file, 'utf8'); } catch (e) { if (e.code === 'ENOENT') return null; throw e; }
  return JSON.parse(text);
}

/** null when absent or unreadable: for files whose absence and damage mean the same (a hold, an attended record). */
function readQuiet(file) {
  try { return readJsonFile(file); } catch { return null; }
}

let tmpCount = 0;
function writeAtomic(file, text, mode = undefined) {
  mkdirSync(join(file, '..'), { recursive: true });
  const tmp = `${file}.${process.pid}.${++tmpCount}.tmp`;
  try {
    writeFileSync(tmp, text, mode === undefined ? undefined : { mode });
    renameSync(tmp, file);
  } catch (e) {
    try { unlinkSync(tmp); } catch { /* never made */ }
    throw e;
  }
}
const json = (obj) => `${JSON.stringify(obj, null, 1)}\n`;

function notReached(target, why, { now, machine = null } = {}) {
  const t = typeof now === 'function' ? now() : Number.isFinite(now) ? now : Date.now();
  return typeof L.notReached === 'function' ? L.notReached(target, why, { now: t, machine })
    : { target, machine, ranAt: iso(t), build: null, reached: false, why, scenarios: [] };
}

// ------------------------------------------------------------------------------------------------ time
/** The night an instant belongs to: the local date of ts + 12 h (01:15 and 04:45 are one night, keyed by the morning
 *  after; his day starts at 03:00, which would cut the night in two). */
export function nightKey(ms, config) {
  return wall(ms + settings(config).keyShiftHours * 3_600_000, config).date;
}

/** His day whose night it is: the day before the key (the night keyed Sat ends his Friday). */
export function nightDay(key) {
  return addDays(key, -1);
}

export function windowWords(config) {
  const s = settings(config);
  return `${s.from} to ${s.to}`;
}

/** A device round may start: from 01:00 to before 05:30, local (launchd runs a missed job when the Mac wakes). */
export function inWindow(ms, config) {
  const s = settings(config);
  const { sec } = wall(ms, config);
  return sec >= secOf(s.from) && sec < secOf(s.to);
}

/** The device's limit (lib/lab/index.mjs KIND_TIMEOUT_MS.devices): its run, every call at its own limit, ends by then. */
export function deviceLimitMs() {
  return Number(L.KIND_TIMEOUT_MS?.devices) || 25 * MIN;
}

/** A device run started at `ms` ends, at its limit, no later than 05:30 the same night: {ok, until: 'HH:MM'}. */
export function deviceFits(ms, config, limitMs = deviceLimitMs()) {
  const s = settings(config);
  const a = wall(ms, config), b = wall(ms + limitMs, config);
  return { ok: b.date === a.date && b.sec <= secOf(s.to) && a.sec >= secOf(s.from), until: b.hhmm };
}

export function capMinOf(config, key) {
  const v = Number(config?.lab?.[key]?.capMin);
  return v > 0 ? v : (CAP_DEFAULTS[key] ?? 6);
}

/** What a device counts toward the night: its cap plus the slack its runner can hold it past the cap. */
export function countedMinOf(config, key) {
  return capMinOf(config, key) + settings(config).slackMin;
}

// ------------------------------------------------------------------------------------------------ which devices
/** labs.<key> in the private file, read fail-closed: {mode: 'night'|'on-demand'|'off', why}. The iPad never runs
 *  (labs.ipad "night" is refused); a word other than the three is off. */
export function labSwitchOf(config, key) {
  return L.labSwitch(key, config) ?? { mode: 'off', why: `off: no lab runs on ${key}` };
}

/** The devices a night round tries, in config order (the mini is the lab machine, never a device round). */
export function nightTargets(config) {
  return (config?.devices ?? []).map((d) => d.key).filter((k) => NOW_DEVICES.includes(k) && labSwitchOf(config, k).mode === 'night');
}

// ------------------------------------------------------------------------------------------------ files
export const nightDir = (dataRoot, key) => join(dataRoot, 'nights', key);
export const stopFile = (dataRoot) => join(dataRoot, 'STOP');
export const attendedFile = (dataRoot, key) => join(dataRoot, 'attended', `${key}.json`);

export function stopped(dataRoot) {
  return existsSync(stopFile(dataRoot));
}

export function stopWords(dataRoot) {
  return `stopped by the STOP file (${home(stopFile(dataRoot))}): nothing runs until it is removed`;
}

export function newNight(key) {
  return {
    key, day: nightDay(key), updatedAt: null, rounds: [], devices: {}, ended: null, approval: null, selftest: null,
    usedMin: 0, firstDeviceStartAt: null, firstLabStartAt: null, mini: null, cellsDate: null,
  };
}

/** nights/<key>/night.json, or null when there is none. A file that does not parse throws: no device runs on a night
 *  whose record cannot be read. */
export function readNight(dataRoot, key) {
  const file = join(nightDir(dataRoot, key), 'night.json');
  let night;
  try {
    night = readJsonFile(file);
  } catch (e) {
    throw new Error(`${home(file)} does not parse (${firstLine(e)})`);
  }
  if (!night) return null;
  return { ...newNight(key), ...night, devices: night.devices ?? {}, rounds: Array.isArray(night.rounds) ? night.rounds : [] };
}

export function writeNight(dataRoot, key, night) {
  writeAtomic(join(nightDir(dataRoot, key), 'night.json'), json(night));
}

export function writeLab(dataRoot, key, device, result) {
  writeAtomic(join(nightDir(dataRoot, key), `lab-${device}.json`), json(result));
}

export function readNightLab(dataRoot, key, device) {
  return readQuiet(join(nightDir(dataRoot, key), `lab-${device}.json`));
}

/** The device has had its run tonight, or another tool ended its night. */
export function doneTonight(night, key) {
  const s = night?.devices?.[key]?.status;
  return s === 'ran' || s === 'another-tool';
}

/** The run windows of the night, for the lab's echo and the 06:05 leak check: [{devKey, fromMs, toMs}]. */
export function runsOf(night) {
  const out = [];
  for (const [k, d] of Object.entries(night?.devices ?? {})) {
    if (Number.isFinite(d?.window?.from) && Number.isFinite(d?.window?.to)) out.push({ devKey: k, fromMs: d.window.from, toMs: d.window.to });
  }
  const m = night?.mini?.window;
  if (Number.isFinite(m?.from) && Number.isFinite(m?.to)) out.push({ devKey: 'mini', fromMs: m.from, toMs: m.to });
  return out;
}

/** A hold written for his day (v2's rule): days/<his day>/lab-<device>.json not reached and `held`. Words, or null. */
export function holdOf({ dataRoot, config, key, nowMs }) {
  const lab = readQuiet(join(dataRoot, 'days', dayOf(nowMs, config), `lab-${key}.json`));
  return lab && lab.reached !== true && lab.held ? `held for the day (${lab.why ?? 'a hold was written for it'})` : null;
}

// ------------------------------------------------------------------------------------------------ the attended run
/** attended/<key>.json: {ok, why, record}. ok only for a record of a run that passed. */
export function attendedOk(dataRoot, key) {
  const record = readQuiet(attendedFile(dataRoot, key));
  if (!record) return { ok: false, why: `${ATTENDED_WHY}: its first run is on demand, with you there (run.mjs --now --device ${key} --attended)`, record: null };
  if (record.passed === true) return { ok: true, why: null, record };
  if (record.context === 'refused') {
    return { ok: false, record, why: `Chrome on it made no browser context of the run's own at its attended run: your decision 10 (approvals.${key}OwnProfile in the private file); refused until then` };
  }
  return { ok: false, record, why: `${ATTENDED_WHY}: its attended run did not pass (${record.why ?? 'no reason kept'})` };
}

/**
 * Whether an attended run passes (DESIGN-v3 §4): reached, every cell with a result (frames > 0), and on a phone its
 * tabs in a browser context of the run's own (result.mode 'context'), or in his own profile under decision 10
 * ('own profile (approved)' with approvals.<key>OwnProfile), and its clean-up closed every tab it named
 * (result.cleanup.left === 0, or result.tabsLeft === 0: a run that does not say so does not pass).
 * -> {passed, why, context, chrome, build}.
 */
export function attendedVerdict(result, { key, config } = {}) {
  const phone = key !== 'm5';
  const scenarios = Array.isArray(result?.scenarios) ? result.scenarios : [];
  const why = [];
  if (result?.reached !== true) why.push(`it was not reached (${result?.why ?? 'no result'})`);
  if (!scenarios.length) why.push('no cell ran');
  const empty = scenarios.filter((s) => !(Number(s?.frames) > 0));
  if (scenarios.length && empty.length) why.push(`${empty.length} of ${scenarios.length} cells have no result`);
  let context = phone ? (result?.mode ?? result?.context ?? null) : 'temporary profile';
  if (phone) {
    const refusedContext = result?.context === 'refused' || /made no browser context/i.test(String(result?.why ?? ''));
    const own = context === 'own profile (approved)' && config?.private?.approvals?.[`${key}OwnProfile`] === true;
    if (refusedContext) {
      context = 'refused';
      why.push(`Chrome on it made no browser context of the run's own: your decision 10 (approvals.${key}OwnProfile)`);
    } else if (context !== 'context' && !own) {
      why.push(`its tabs did not open in a browser context of the run's own (${context ?? 'the run did not say where'})`);
    }
    const left = result?.cleanup && Number.isFinite(Number(result.cleanup.left)) ? Number(result.cleanup.left)
      : Number.isFinite(Number(result?.tabsLeft)) && result?.tabsLeft !== null ? Number(result.tabsLeft) : null;
    if (left !== 0) why.push(left === null ? 'the clean-up did not say that it closed every tab it named' : `the clean-up left ${left} of its tabs open`);
  }
  return {
    passed: why.length === 0, why: why.length ? why.join('; ') : null, context,
    chrome: result?.chrome ?? result?.browser ?? result?.device?.chrome ?? null, build: result?.build ?? null,
  };
}

export function writeAttended(dataRoot, key, record) {
  writeAtomic(attendedFile(dataRoot, key), json(record));
}

// ------------------------------------------------------------------------------------------------ what a result was
/** Who stopped a run: 'you', 'another-tool' or null. The runner's own `stoppedBy` wins; a stop it did not attribute is
 *  his (the safe side: it ends the night), except its cap and its own limit. */
export function stopKind(result) {
  const s = result?.stoppedBy;
  if (s === 'you' || s === 'another-tool') return s;
  const text = String(result?.stopped ?? '');
  if (!text) return null;
  if (/another (tool|run)|\bbusy\b|\binstall\b/i.test(text)) return 'another-tool';
  if (/minute cap|told to stop/i.test(text)) return null;
  return 'you';
}

/** A run happened (the device was held), as opposed to a refusal before it: a refused gate is not a run. The device
 *  modules say `started: true` once their runner is launched on the device; a reached result, a stop, or a cell with
 *  frames say so too. */
export function isRun(result) {
  if (!result || typeof result !== 'object') return false;
  if (result.started === true || result.reached === true || stopKind(result)) return true;
  if (Array.isArray(result.scenarios) && result.scenarios.some((s) => Number(s?.frames) > 0)) return true;
  return /^the laptop's run (went past its limit|gave no result)/.test(String(result.why ?? ''));
}

// ------------------------------------------------------------------------------------------------ signs of him
/**
 * His episodes, read from the store (slim episodes: devKey, ts, act, acts):
 *  - end: the first episode with a hand action from any of his devices since the night's first device start (null
 *    before any device started); with lab.night.handFreeEndsNight, an episode without one ends it too (not the echo).
 *  - refuse: {devKey: words} for each device with an episode in the last quietMin minutes, the lab's echo left out:
 *    "used in the last 15 minutes" when it had a hand action, "an Orbiflow page is open and sending on <device>" when
 *    it had none.
 *  - refuseAll: an episode with a hand action from any of his devices in the last quietMin minutes that does not end
 *    the night (it came before the night's first device start, or none has started) refuses every device of the round,
 *    in words (he is up); a later round tries again. An on-demand run reads it too, unless it is --attended (he said
 *    in his own message that he is there): nothing he is doing on another device may have a run start beside him.
 * The echo: an episode with no hand action, from the device a run of tonight was on, inside that run plus echoMin.
 * Episodes of other people's devices (devKey 'other') are not signs of him.
 */
export function judgeEpisodes({ episodes = [], config, nowMs, firstStartAt = null, runs = [], quietMin, echoMin, handFreeEndsNight } = {}) {
  const s = settings(config);
  quietMin ??= s.quietMin;
  echoMin ??= s.echoMin;
  handFreeEndsNight ??= s.handFreeEndsNight;
  const his = new Set((config?.devices ?? []).map((d) => d.key));
  const list = episodes.filter((e) => e && his.has(e.devKey) && Number.isFinite(e.ts) && e.ts <= nowMs + MIN).sort((a, b) => a.ts - b.ts);
  const echo = (e) => !hasHand(e) && runs.some((r) => r.devKey === e.devKey && e.ts >= r.fromMs && e.ts <= r.toMs + echoMin * MIN);
  const act = (e) => [e.act, ...(Array.isArray(e.acts) ? e.acts : [])].find((a) => a && hasHand({ act: a })) ?? 'a hand action';
  let end = null;
  if (Number.isFinite(firstStartAt)) {
    const e = list.find((x) => x.ts >= firstStartAt && (hasHand(x) || (handFreeEndsNight && !echo(x))));
    if (e) {
      end = {
        devKey: e.devKey, ts: e.ts, id: e.id ?? null, hand: hasHand(e),
        why: hasHand(e) ? `a sign of you: ${labelOf(config, e.devKey)} sent an episode with ${act(e)} at ${clock(e.ts, config)}`
          : `a sign of you: an Orbiflow page sent from ${labelOf(config, e.devKey)} at ${clock(e.ts, config)}`,
      };
    }
  }
  const refuse = {};
  const hand = {};
  let refuseAll = null;
  for (const e of list) {
    if (e.ts < nowMs - quietMin * MIN || echo(e)) continue;
    const h = hasHand(e);
    if (h && !end && !refuseAll) refuseAll = `a sign of you: ${labelOf(config, e.devKey)} sent an episode with ${act(e)} at ${clock(e.ts, config)}, in the last ${quietMin} minutes`;
    if (refuse[e.devKey] && (hand[e.devKey] || !h)) continue;
    refuse[e.devKey] = h ? `used in the last ${quietMin} minutes (${act(e)} at ${clock(e.ts, config)})`
      : `an Orbiflow page is open and sending on ${labelOf(config, e.devKey)} (an episode with no hand action at ${clock(e.ts, config)}): leave a tab other than Orbiflow in front`;
    hand[e.devKey] = h;
  }
  return { end, refuse, refuseAll };
}

// ------------------------------------------------------------------------------------------------ the approved commit
// lib/lab/approval.mjs holds it (approvalCheck, devicePaths, mainDiffers, approvalDiff): lib/lab/devices.mjs checks it
// too, and it cannot import this file (this file imports lib/lab/index.mjs). Re-exported above.
const git = gitRead;
const lines = (text) => String(text ?? '').split('\n').map((l) => l.trimEnd()).filter(Boolean);

/** Writes labApproved into the private file, keeping every other key (his word, through --approve-lab --yes). */
export function writeApproval(privateFile, sha, nowMs = Date.now()) {
  let cur = {};
  let mode = 0o600;
  if (existsSync(privateFile)) {
    cur = parsePrivate(privateFile, readFileSync(privateFile, 'utf8'));
    mode = statSync(privateFile).mode & 0o777;
  }
  const before = cur.labApproved ?? null;
  writeAtomic(privateFile, `${JSON.stringify({ ...cur, labApproved: sha, labApprovedAt: iso(nowMs), labApprovedBefore: before }, null, 2)}\n`, mode);
  return { before };
}

// The private file as an object. V8's parse error quotes the text near the fault, so the error says only where it is:
// no part of the private file reaches run.log, the terminal or a page.
function parsePrivate(file, text) {
  let v;
  try {
    v = JSON.parse(text);
  } catch (e) {
    const msg = String(e?.message ?? '');
    const at = /line (\d+)/.exec(msg)?.[1] ?? (/position (\d+)/.test(msg) ? text.slice(0, Number(/position (\d+)/.exec(msg)[1])).split('\n').length : null);
    throw new Error(`${home(file)} does not parse${at ? ` (line ${at})` : ''}: labApproved not written`);
  }
  if (!v || typeof v !== 'object' || Array.isArray(v)) throw new Error(`${home(file)} is not a JSON object: labApproved not written`);
  return v;
}

// ------------------------------------------------------------------------------------------------ the self-test
/** node --test on the lab's own tests (android, lab, night), in the checkout that runs: {ok, code, seconds, pass, fail,
 *  head, tail}. A file missing from the checkout fails it, and so does a test that leaves a change in the checkout (the
 *  jobs' clone must stay clean, or the next job refuses). */
export function runSelfTest({ repo = CODE_ROOT, node = process.execPath, files = SELFTEST_FILES, timeoutMs = 300_000, spawnSyncImpl = spawnSync } = {}) {
  const head = resolveCommit(repo, 'HEAD');
  const missing = files.filter((f) => !existsSync(join(repo, f)));
  if (missing.length) return { ok: false, code: null, timedOut: false, seconds: 0, pass: null, fail: null, head, tail: `not in the checkout: ${missing.join(', ')}` };
  const status = () => {
    const r = git(repo, ['status', '--porcelain', '--untracked-files=all']);
    return r.ok ? new Set(lines(r.stdout)) : null;
  };
  const before = status();
  const env = { ...process.env };
  delete env.NODE_TEST_CONTEXT;
  const t0 = Date.now();
  const r = spawnSyncImpl(node, ['--test', '--test-concurrency=1', '--test-reporter=tap', ...files], { cwd: repo, encoding: 'utf8', timeout: timeoutMs, env, maxBuffer: 64 << 20 });
  const text = `${r?.stdout ?? ''}${r?.stderr ?? ''}`;
  const num = (re) => { const m = re.exec(text); return m ? Number(m[1]) : null; };
  const timedOut = r?.error?.code === 'ETIMEDOUT' || r?.signal === 'SIGTERM';
  const after = status();
  const left = before && after ? [...after].filter((l) => !before.has(l)) : null;
  const out = {
    ok: r?.status === 0 && !r?.error, code: r?.status ?? null, timedOut, seconds: Math.round((Date.now() - t0) / 100) / 10,
    pass: num(/^# pass (\d+)/m), fail: num(/^# fail (\d+)/m), head,
    tail: home(text.split('\n').filter((l) => l.trim()).slice(-12).join('\n')).slice(0, 2000),
  };
  if (left === null) return { ...out, ok: false, tail: `git status could not be read in the checkout\n${out.tail}` };
  if (left.length) return { ...out, ok: false, left, tail: `the self-test left ${left.length} ${left.length === 1 ? 'change' : 'changes'} in the checkout: ${left.slice(0, 4).map((l) => l.slice(3)).join(', ')}\n${out.tail}` };
  return out;
}

// ------------------------------------------------------------------------------------------------ one round
/**
 * One device round (run.mjs --night, under the data root's lock). o: {config, dataRoot, now, say, dryRun, codeRoot,
 * runLab(params) -> LabResult, selfTest() -> {ok, …}, syncDue() -> bool, syncStore() -> {status, detail},
 * storeReach() -> ms|null, readEpisodes(fromMs, toMs) -> slim episodes}. A dry run reads everything, runs nothing (no
 * self-test, no sync, no device) and writes nothing. -> {code, key, round, ran, refused, wouldRun, skipped}.
 */
export async function nightRound(o) {
  const { config, dataRoot, dryRun = false, codeRoot = CODE_ROOT } = o;
  const say = typeof o.say === 'function' ? o.say : () => {};
  const now = typeof o.now === 'function' ? o.now : () => Date.now();
  const s = settings(config);
  const t0 = now();
  const key = nightKey(t0, config);
  const out = { code: 0, key, round: null, ran: [], refused: {}, wouldRun: [], skipped: null };
  if (!inWindow(t0, config)) {
    say(`outside the night's window (${windowWords(config)}): no device round`);
    out.skipped = 'window';
    return out;
  }
  if (stopped(dataRoot)) {
    say(stopWords(dataRoot));
    out.skipped = 'stop';
    return out;
  }
  let night;
  try {
    night = readNight(dataRoot, key) ?? newNight(key);
  } catch (e) {
    say(`the night's record could not be read: no device round (${firstLine(e)})`);
    out.code = 1;
    out.skipped = 'record';
    return out;
  }
  const round = { n: night.rounds.length + 1, at: iso(t0), refused: {}, ran: [], sync: null };
  out.round = round;
  const label = (k) => labelOf(config, k);
  const refuse = (k, why) => {
    round.refused[k] = why;
    out.refused[k] = why;
    say(`${k}: ${why}`);
    if (dryRun) return;
    night.devices[k] = { ...(night.devices[k] ?? {}), status: 'refused', why, round: round.n, at: iso(now()) };
    writeLab(dataRoot, key, k, { ...notReached(k, why, { now, machine: label(k) }), night: key, round: round.n, refused: true });
  };
  const save = () => {
    if (dryRun) return;
    night.rounds.push(round);
    night.updatedAt = iso(now());
    writeNight(dataRoot, key, night);
  };
  for (const d of config?.devices ?? []) {
    if (d.key === 'mini') continue;
    const sw = labSwitchOf(config, d.key);
    if (sw.mode !== 'night' && !doneTonight(night, d.key)) night.devices[d.key] = { status: 'not-a-night-target', why: sw.why };
  }
  const pending = nightTargets(config).filter((k) => !doneTonight(night, k));
  say(`round ${round.n}: ${pending.length ? `to try: ${pending.join(', ')}` : 'every device has had its run tonight'}`);
  if (!pending.length) { save(); return out; }
  if (night.ended) {
    for (const k of pending) refuse(k, endedWords(night.ended, config));
    save();
    return out;
  }
  if (config?.lab?.deviceRuns === false) {
    for (const k of pending) refuse(k, 'the device runs are off (config.json lab.deviceRuns)');
    save();
    return out;
  }

  // 1. the approved commit
  const appr = approvalCheck({ repo: codeRoot, sha: config?.private?.labApproved });
  night.approval = { ok: appr.ok, sha: appr.sha ?? null, short: appr.short ?? null, head: appr.head ?? null, why: appr.why ?? null, at: iso(t0) };
  if (appr.ok) {
    const m = mainDiffers({ repo: codeRoot, sha: appr.sha });
    Object.assign(night.approval, m);
    if (m.words) say(m.words);
  }
  if (!appr.ok) {
    for (const k of pending) refuse(k, appr.why);
    save();
    return out;
  }

  // 2-5. what each device needs before anything is read
  const budget = Number(s.budgetMin) || NIGHT_DEFAULTS.budgetMin;
  const beforeStart = (k, t) => {
    const att = attendedOk(dataRoot, k);
    if (!att.ok) return att.why;
    const hold = holdOf({ dataRoot, config, key: k, nowMs: t });
    if (hold) return hold;
    const fit = deviceFits(t, config);
    if (!fit.ok) return `too late tonight: a run started now could last to ${fit.until}, past ${s.to}`;
    const need = countedMinOf(config, k), left = budget - (Number(night.usedMin) || 0);
    if (need > left) return `the night's device time would be passed: ${label(k)} counts ${need} min (its cap and ${s.slackMin}), and ${Math.max(0, left)} of ${budget} min are left`;
    return null;
  };
  const candidates = [];
  for (const k of pending) {
    const why = beforeStart(k, t0);
    if (why) refuse(k, why); else candidates.push(k);
  }
  if (!candidates.length) { save(); return out; }

  // 6. the lab's own tests, once a night for the commit that runs
  let st = night.selftest && night.selftest.head === appr.head ? night.selftest : null;
  if (!st && dryRun) say('the self-test would run first');
  if (!st && !dryRun) {
    say(`self-test: ${SELFTEST_FILES.map((f) => posix.basename(f)).join(', ')}`);
    try {
      st = await o.selfTest();
    } catch (e) {
      st = { ok: false, code: null, tail: firstLine(e) };
    }
    st = { ...st, ok: st?.ok === true, at: iso(now()), head: st?.head ?? appr.head };
    night.selftest = st;
    writeAtomic(join(nightDir(dataRoot, key), 'selftest.json'), json(st));
    say(`self-test ${st.ok ? 'passed' : 'FAILED'}${Number.isFinite(st.pass) ? ` (${st.pass} passed, ${st.fail ?? 0} failed)` : ''}`);
  }
  if (st && !st.ok) {
    const why = `${SELFTEST_WHY} (${clock(Date.parse(st.at), config)}${Number.isFinite(st.fail) ? `, ${st.fail} failing` : ''}): no device runs tonight`;
    for (const k of candidates) refuse(k, why);
    save();
    return out;
  }

  // 7. the store, synced when due (at most once a run)
  if (!dryRun && typeof o.syncDue === 'function' && o.syncDue() && typeof o.syncStore === 'function') {
    try {
      const r = await o.syncStore();
      round.sync = `${r?.status ?? '?'}: ${r?.detail ?? ''}`;
    } catch (e) {
      round.sync = `failed: ${firstLine(e)}`;
    }
  }

  // 8. each device in turn, everything read again at its own start
  for (const k of candidates) {
    const t = now();
    if (stopped(dataRoot)) { refuse(k, stopWords(dataRoot)); continue; }
    if (night.ended) { refuse(k, endedWords(night.ended, config)); continue; }
    const rest = night.laptopRest;
    if (rest && (rest.devices === 'all' || rest.devices?.includes(k))) { refuse(k, laptopRestWords(rest, config)); continue; }
    const why = beforeStart(k, t);
    if (why) { refuse(k, why); continue; }
    const reach = typeof o.storeReach === 'function' ? o.storeReach() : null;
    if (!(Number.isFinite(reach) && reach >= t - s.quietMin * MIN)) {
      refuse(k, Number.isFinite(reach) ? `the store does not reach ${s.quietMin} minutes back (its last good sync at ${clock(reach, config)})` : `the store does not reach ${s.quietMin} minutes back (it was never synced)`);
      continue;
    }
    let episodes;
    try {
      const from = Math.min(Number.isFinite(night.firstDeviceStartAt) ? night.firstDeviceStartAt : Infinity, t - s.quietMin * MIN);
      episodes = await o.readEpisodes(from, t + MIN);
    } catch (e) {
      refuse(k, `the store could not be read (${firstLine(e)})`);
      continue;
    }
    const j = judgeEpisodes({ episodes, config, nowMs: t, firstStartAt: night.firstDeviceStartAt, runs: runsOf(night) });
    if (j.end) {
      night.ended = { by: 'you', at: iso(t), why: j.end.why, device: j.end.devKey, episode: j.end.id, episodeTs: j.end.ts };
      say(`the night ends: ${j.end.why}`);
      refuse(k, endedWords(night.ended, config));
      continue;
    }
    if (j.refuseAll) { refuse(k, j.refuseAll); continue; }
    if (j.refuse[k]) { refuse(k, j.refuse[k]); continue; }
    const need = countedMinOf(config, k);
    if (dryRun) {
      out.wouldRun.push(k);
      say(`${k} would start now (it counts ${need} min; its run could last to ${deviceFits(t, config).until})`);
      continue;
    }
    say(`${k} starts (round ${round.n}; it counts ${need} of the ${budget - (Number(night.usedMin) || 0)} min left; its run could last to ${deviceFits(t, config).until})`);
    let result;
    try {
      // runs: tonight's run windows, for the device gate's own echo rule (lib/lab/devices.mjs quietWhy)
      result = await o.runLab({ target: k, date: night.cellsDate ?? nightDay(key), config, now, force: true, mode: 'night', night: key, runs: runsOf(night) });
    } catch (e) {
      result = notReached(k, `error: ${firstLine(e)}`, { now, machine: label(k) });
    }
    const t1 = now();
    if (!isRun(result)) {
      const asleep = laptopRestOf(k, result?.why);
      if (asleep && !dryRun) night.laptopRest = { ...asleep, at: iso(t1), why: result.why, device: k };
      refuse(k, result?.why || 'the lab gave no reason');
      continue;
    }
    const by = stopKind(result);
    night.usedMin = (Number(night.usedMin) || 0) + need;
    if (!Number.isFinite(night.firstDeviceStartAt)) night.firstDeviceStartAt = t;
    if (!Number.isFinite(night.firstLabStartAt) || t < night.firstLabStartAt) night.firstLabStartAt = t;
    night.devices[k] = {
      status: by === 'another-tool' ? 'another-tool' : 'ran', reached: result.reached === true, why: result.why ?? null,
      round: round.n, at: iso(t), window: { from: t, to: t1 }, countedMin: need, stoppedBy: by,
      build: result.build ?? null,
    };
    writeLab(dataRoot, key, k, { ...result, night: key, round: round.n, window: { from: t, to: t1 }, countedMin: need, stoppedBy: by });
    round.ran.push(k);
    out.ran.push(k);
    say(`${k} ${result.reached ? 'measured' : `not reached: ${result.why}`} (${Math.round((t1 - t) / 6000) / 10} min)`);
    if (by === 'you') {
      night.ended = { by: 'you', at: iso(t1), why: `the run on ${label(k)} was stopped by you (${result.stopped ?? result.why ?? 'a sign of you'})`, device: k };
      say(`the night ends: ${night.ended.why}`);
    } else if (by === 'another-tool') {
      say(`${k}: another tool was using it: its night ends, the other devices go on`);
    }
  }
  save();
  const refusedKeys = Object.keys(round.refused);
  say(`round ${round.n} done: ${round.ran.length ? `ran ${round.ran.join(', ')}` : 'no device ran'}${refusedKeys.length ? `; refused ${refusedKeys.join(', ')}` : ''}; ${Number(night.usedMin) || 0} of ${budget} min of device time used`);
  return out;
}

/** A refusal that says the laptop is asleep or does not answer: asked again, each ssh may wake it (Wake for network
 *  access), so the night leaves it alone after the first. The display asleep rests the laptop's own run; no answer rests
 *  every device, each of which goes through it. -> {devices: 'all' | ['m5']} | null. */
export function laptopRestOf(key, why) {
  const w = String(why ?? '');
  if (/^the laptop did not answer \(lid shut\?\)/.test(w)) return { devices: 'all' };
  if (key === 'm5' && /\bthe display is asleep\b/.test(w)) return { devices: ['m5'] };
  return null;
}

export function laptopRestWords(rest, config) {
  return `the laptop ${rest?.devices === 'all' ? 'did not answer' : 'was asleep'} at ${clock(Date.parse(rest?.at ?? ''), config)}: it is not asked again tonight (each connection could wake it)`;
}

export function endedWords(ended, config) {
  return `the night ended at ${clock(Date.parse(ended?.at ?? ''), config)} (${ended?.why ?? 'a sign of you'}): no device until tomorrow night`;
}

// ------------------------------------------------------------------------------------------------ on demand
function nowFile(dataRoot, config, ms, key) {
  const w = wall(ms, config);
  const base = join(dataRoot, 'now', `${w.date}T${w.hhmm.replace(':', '')}-${key}`);
  let file = `${base}.json`;
  for (let i = 2; existsSync(file); i++) file = `${base}-${i}.json`;
  return file;
}

/**
 * The on-demand run of one device (run.mjs --now --device <key>, under the lock), only on his own message. The
 * approved commit, the attended rule, the hold, the STOP file, the store's last 15 minutes, the signs of him (a hand
 * action on any of his devices in the last 15 minutes) and the device's own gates all hold; outside the night's window
 * it needs `attended` (he has said he is there), which also lets it start beside his hand actions. It never counts
 * toward the night. A passing run with `attended` writes attended/<key>.json.
 * o: {config, dataRoot, now, say, key, hash, attended, dryRun, codeRoot, runLab, syncStore, storeReach, readEpisodes}.
 * -> {code (0: reached), key, refused, result, verdict, file, wouldRun}.
 */
export async function nowRun(o) {
  const { config, dataRoot, key, hash = null, attended = false, dryRun = false, codeRoot = CODE_ROOT } = o;
  const say = typeof o.say === 'function' ? o.say : () => {};
  const now = typeof o.now === 'function' ? o.now : () => Date.now();
  const s = settings(config);
  const t0 = now();
  const out = { code: 1, key, refused: null, result: null, verdict: null, file: null, wouldRun: false };
  const refuse = (why) => {
    out.refused = why;
    say(`refused: ${why}`);
    if (!dryRun && key && /^[a-z0-9]+$/i.test(key)) {
      out.file = nowFile(dataRoot, config, t0, key);
      writeAtomic(out.file, json({ ...notReached(key, why, { now }), onDemand: true, refused: true, attended: !!attended }));
    }
    return out;
  };
  if (key === 'ipad') return refuse(IPAD_NOW_WHY);
  if (key === 'mini') return refuse(MINI_NOW_WHY);
  if (!NOW_DEVICES.includes(key)) return refuse(`no on-demand run is known for ${key}`);
  const sw = labSwitchOf(config, key);
  if (sw.mode === 'off') return refuse(sw.why);
  if (stopped(dataRoot)) return refuse(stopWords(dataRoot));
  const att = attendedOk(dataRoot, key);
  if (!att.ok && !attended) return refuse(`${att.why}; until then every run on it needs --attended (only when he has said he is there)`);
  // outside the night's window a run starts only with him there: --attended, on his own message (safety review,
  // finding 1; which devices may run the lab while he is not using them, and when, waits on his word: orbiflow
  // QUEUE.md, decision 2)
  if (!attended && !inWindow(t0, config)) return refuse(OUTSIDE_WINDOW_WHY);
  const appr = approvalCheck({ repo: codeRoot, sha: config?.private?.labApproved });
  if (!appr.ok) return refuse(appr.fix ? `${appr.why}. ${appr.fix}` : appr.why);
  const hold = holdOf({ dataRoot, config, key, nowMs: t0 });
  if (hold) return refuse(hold);
  // the store: synced first when it does not reach the last 10 minutes (once), then it must reach the last 15
  let reach = typeof o.storeReach === 'function' ? o.storeReach() : null;
  if (!dryRun && typeof o.syncStore === 'function' && !(Number.isFinite(reach) && reach >= now() - 10 * MIN)) {
    try { await o.syncStore(); } catch (e) { say(`the store could not be synced (${firstLine(e)})`); }
    reach = typeof o.storeReach === 'function' ? o.storeReach() : null;
  }
  const t = now();
  if (!(Number.isFinite(reach) && reach >= t - s.quietMin * MIN)) {
    return refuse(Number.isFinite(reach) ? `the store does not reach ${s.quietMin} minutes back (its last good sync at ${clock(reach, config)})` : `the store does not reach ${s.quietMin} minutes back (it was never synced)`);
  }
  let episodes;
  try { episodes = await o.readEpisodes(t - s.quietMin * MIN, t + MIN); } catch (e) { return refuse(`the store could not be read (${firstLine(e)})`); }
  const j = judgeEpisodes({ episodes, config, nowMs: t, firstStartAt: null, runs: [] });
  // a hand action on any of his devices in the last 15 minutes: he is up, and no run starts beside him unless he said
  // he is there (--attended); then the device's own refusal
  if (j.refuseAll && !attended) return refuse(j.refuseAll);
  if (j.refuse[key]) return refuse(j.refuse[key]);
  if (dryRun) {
    out.code = 0;
    out.wouldRun = true;
    say(`would start now${attended ? ' (attended)' : ''}${hash ? ` at #${hash}` : ''}`);
    return out;
  }
  say(`starts${attended ? ' (attended)' : ''}${hash ? ` at #${hash}` : ''}`);
  let result;
  try {
    result = await o.runLab({ target: key, date: dayOf(t, config), config, now, force: true, onDemand: true, attended: !!attended, hash, mode: 'now' });
  } catch (e) {
    result = notReached(key, `error: ${firstLine(e)}`, { now, machine: labelOf(config, key) });
  }
  const t1 = now();
  result = { ...(result ?? notReached(key, 'the lab gave no result', { now })), onDemand: true, attended: !!attended, window: { from: t, to: t1 }, stoppedBy: stopKind(result) };
  if (attended) {
    const v = attendedVerdict(result, { key, config });
    out.verdict = v;
    result.attendedVerdict = v;
    if (v.passed || v.context === 'refused') {
      const prev = att.record?.passed === true ? att.record : null;
      writeAttended(dataRoot, key, {
        device: key, passed: v.passed, at: iso(t), build: v.build, chrome: v.chrome, context: v.context, why: v.why,
        smoke: result.smoke ?? null, cells: Array.isArray(result.scenarios) ? result.scenarios.length : 0,
        firstPassedAt: prev?.firstPassedAt ?? prev?.at ?? (v.passed ? iso(t) : null),
      });
    }
    say(v.passed ? `the attended run passed (context: ${v.context}): attended/${key}.json is written, and the device may run at night`
      : `the attended run did not pass: ${v.why}`);
  }
  out.file = nowFile(dataRoot, config, t0, key);
  writeAtomic(out.file, json(result));
  out.result = result;
  out.code = result.reached === true ? 0 : 1;
  say(`${result.reached ? 'measured' : `not reached: ${result.why}`} (${Math.round((t1 - t) / 6000) / 10} min)`);
  return out;
}

// ------------------------------------------------------------------------------------------------ the mini's night
/** What --mini-lab records: nights/<key>/lab-mini.json, and in night.json the mini's window and the day its cells
 *  are for (the device rounds hand those cells to the devices). */
export function recordMini(dataRoot, key, { result, startedAt, endedAt, cellsDate }) {
  const night = readNight(dataRoot, key) ?? newNight(key);
  night.mini = { reached: result?.reached === true, why: result?.why ?? null, build: result?.build ?? null, window: { from: startedAt, to: endedAt } };
  night.cellsDate = cellsDate ?? night.cellsDate;
  if (!Number.isFinite(night.firstLabStartAt) || startedAt < night.firstLabStartAt) night.firstLabStartAt = startedAt;
  night.updatedAt = iso(endedAt);
  writeLab(dataRoot, key, 'mini', { ...result, night: key, window: { from: startedAt, to: endedAt } });
  writeNight(dataRoot, key, night);
  return night;
}

// ------------------------------------------------------------------------------------------------ the morning
/** The words for a device that has no lab file for the night (the page shows them gray). A night.json with no round in
 *  it is the mini's alone (recordMini writes it at 00:20): no device round ran, which is the jobs' gap, not the
 *  device's. */
export function gapWords(config, key, night) {
  if (key === 'mini') return night ? 'the mini lab did not run that night' : 'no night ran (the jobs did not run: the Intel asleep, or not installed)';
  const sw = labSwitchOf(config, key);
  if (sw.mode !== 'night') return sw.why;
  const approved = typeof config?.private?.labApproved === 'string' && /^[0-9a-f]{7,40}$/i.test(config.private.labApproved.trim());
  const hasPrivate = config?.private && typeof config.private === 'object' && Object.keys(config.private).length > 0;
  const noRound = 'no night round ran (the jobs did not run: the Intel asleep, or not installed)';
  if (!night) return !approved && hasPrivate && config?.lab?.deviceRuns !== false ? NO_APPROVAL_WHY : noRound;
  if (night.devices?.[key]?.why) return night.devices[key].why;
  if (Array.isArray(night.rounds) && night.rounds.length) return 'no night round reached it';
  if (night.approval && night.approval.ok === false && night.approval.why) return night.approval.why;
  if (!approved && config?.lab?.deviceRuns !== false) return NO_APPROVAL_WHY;
  return noRound;
}

/** The night after his day `date` (keyed date + 1): each device's lab file, or null where it has none. */
export function nightLabs(dataRoot, date, config) {
  const key = addDays(date, 1);
  const out = {};
  for (const d of config?.devices ?? []) out[d.key] = readNightLab(dataRoot, key, d.key);
  return out;
}

/** The newest on-demand run of his day `date` on a device that reached it (now/<stamp>-<key>.json), or null: the page
 *  shows it where the night has no measurement. */
export function nowLabOfDay(dataRoot, date, config, key) {
  const dir = join(dataRoot, 'now');
  let names;
  try { names = readdirSync(dir); } catch { return null; }
  let best = null;
  for (const f of names) {
    if (!f.endsWith(`-${key}.json`) && !new RegExp(`-${key}-\\d+\\.json$`).test(f)) continue;
    const r = readQuiet(join(dir, f));
    const t = Date.parse(r?.ranAt ?? '');
    if (!r || r.reached !== true || r.target !== key || !Number.isFinite(t) || dayOf(t, config) !== date) continue;
    if (!best || t > Date.parse(best.ranAt)) best = r;
  }
  return best;
}

/** The night's record for the page of his day `date` (nights/<date + 1>/night.json), or null. */
export function nightOfDay(dataRoot, date) {
  try { return readNight(dataRoot, addDays(date, 1)); } catch { return null; }
}

/** The night's store sync rule: a round syncs when the last attempt (sync.json lastAttemptAt) is at least syncEveryMin
 *  old, or when there is none on record. */
export function nightSyncDue(lastAttemptAt, nowMs, config) {
  const every = Number(settings(config).syncEveryMin) || NIGHT_DEFAULTS.syncEveryMin;
  const age = Number.isFinite(lastAttemptAt) ? (nowMs - lastAttemptAt) / MIN : Infinity;
  return !(age >= 0) || age >= every;
}

export const _test = { secOf, DAY_MS };

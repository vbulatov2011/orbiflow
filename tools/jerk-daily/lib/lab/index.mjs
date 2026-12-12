// The lab: what each machine and device measures when the run can reach it (CONTRACT.md, "lib/lab/*.mjs";
// DESIGN-v3 §3, §4, §5).
//
// runLab routes a target to its module:
//   mini           -> mini.mjs      the nightly lab over ssh: a clone at origin/main, the committed page, the cost of a
//                                   frame, Play at ×4 and its ghosts, check results (unattended)
//   m5, pixel9,    -> devices.mjs   gated runs on his own devices, from lib/night.mjs (mode 'night': a night round;
//   pixel10                         mode 'now': run.mjs --now --device): the laptop's own screen (his Chrome, a
//                                   temporary profile, his laptop's size) and the phones (sync-android.mjs, watch only)
//   ipad           -> never run: no lock check that fails closed exists, and a run would open a browser on it
// Which of his devices may run at night is his, in the private file (`labs.<key>`: "night", "on-demand" or "off"; read
// fail-closed): by default the laptop and the Pixel 9 at night, the Pixel 10 on demand only, the iPad off ("night" is
// refused for it). The public config's `lab` field is never read for these four.
// A target it cannot measure answers {reached: false, why}, which the page shows gray, never as zero. A module that
// throws, hangs past its time limit or answers something malformed is reported the same way, with the reason.
//
// The device rules every module keeps (README.md, "Rules for his devices"): never unlock a device or type a PIN, never
// wake a sleeping one, never change a setting, never read his browser tabs, `adb -s <serial>` always, a fresh browser
// profile, and a locally served copy of the page with its telemetry off, so the live telemetry and his browser's
// storage for the live origins are never touched. Over ssh: BatchMode, a 10 s connect timeout and a hard limit on every
// call.
//
// The helpers below (spawning, ssh arguments, quoting, the data folder) are shared by mini.mjs and devices.mjs.
import { spawn } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { dayOf, expandHome } from '../day.mjs';

// Which module measures which target, by default. A device in config.json other than his four may name its own with
// `"lab": "<kind>"`; for his four the private file's switches decide (labSwitch).
export const LAB_KIND = { m5: 'devices', mini: 'mini', ipad: 'on-demand', pixel10: 'on-demand', pixel9: 'devices' };
// Kinds of his own devices (as opposed to the lab machine): the gated ones, and those that say "on demand".
export const PHYSICAL_KINDS = new Set(['devices', 'on-demand']);
export const ON_DEMAND_WHY = 'on demand only: needs you holding it unlocked';
/** A device run asked for with no mode: only lib/night.mjs's two calls (a night round, run.mjs --now) start one. */
export const NO_MODE_WHY = "a device run is the night's (--night) or on demand (--now --device): no other caller starts one";
// His devices' switches (`labs.<key>` in ~/.config/jerk-daily.json) and their defaults, in code: DESIGN-v3 §4, his
// decision 3 for the Pixel 10. lib/night.mjs reads the same switches (labSwitchOf, LAB_DEFAULTS); the words below are
// its words, kept equal by test/lab.test.mjs.
export const LAB_SWITCH_DEFAULTS = Object.freeze({ m5: 'night', pixel9: 'night', pixel10: 'on-demand', ipad: 'off' });
export const LAB_SWITCHES = ['night', 'on-demand', 'off'];
export const IPAD_WHY = 'not run at night: no lock check that fails closed exists yet, and a run would have to open a browser on it';
export const IPAD_NOW_WHY = 'no run on the iPad: no lock check that fails closed exists yet, and a run would have to open a browser on it (a replay at its size, headless on the mini: lab/play4x.mjs --device ipad-chrome)';
export const ON_DEMAND_NIGHT_WHY = 'on demand only; nights if you set labs.pixel10';
// Each kind's own limit: the mini's script stops itself at 45 min; a device run at 12 (laptop) or 6 (phone) min. The
// laptop's worst case, every call to its own limit, is 21.3 min (gates 75 s, two git shows 120 s, mkdir 30 s, scp 180 s,
// the run 12 min + 120 s, the clean-up 30 s): the devices' limit is above it. At the limit every ssh, scp or git call
// the module still has going is killed, and none starts after (runLab's signal); the helpers on the laptop stop at
// their own cap. An on-demand device asked for by --now runs at the devices' limit.
export const KIND_TIMEOUT_MS = { mini: 52 * 60_000, devices: 25 * 60_000, 'on-demand': 60_000 };
const DEFAULT_TIMEOUT_MS = 15 * 60_000;

/**
 * One of his devices' switch, read fail-closed: {mode: 'night'|'on-demand'|'off', why}, or null for a target that is
 * not one of his four devices (the mini). The iPad is always off ("night" is refused for it); a word other than the
 * three is off.
 */
export function labSwitch(target, config) {
  if (!Object.hasOwn(LAB_SWITCH_DEFAULTS, target)) return null;
  const said = config?.private?.labs?.[target];
  const v = said ?? LAB_SWITCH_DEFAULTS[target];
  if (target === 'ipad') return { mode: 'off', why: said === 'night' ? `${IPAD_WHY} (labs.ipad "night" is refused)` : IPAD_WHY };
  if (!LAB_SWITCHES.includes(v)) return { mode: 'off', why: `off: labs.${target} says ${JSON.stringify(v)}, and only "night", "on-demand" or "off" are read` };
  if (v === 'off') return { mode: 'off', why: `off: labs.${target} is "off" in the private file` };
  if (v === 'on-demand') return { mode: 'on-demand', why: target === 'pixel10' ? ON_DEMAND_NIGHT_WHY : `on demand only; nights if you set labs.${target}` };
  return { mode: 'night', why: null };
}

/** The module kind of a target: his devices by their switch ('devices' only when it says "night", else 'on-demand'),
 *  any other target by its config `lab` field or LAB_KIND. */
export function labKind(target, config) {
  const sw = labSwitch(target, config);
  if (sw) return sw.mode === 'night' ? 'devices' : 'on-demand';
  const device = (config?.devices ?? []).find((d) => d.key === target);
  return device?.lab ?? LAB_KIND[target] ?? null;
}

export function isPhysical(target, config) {
  return PHYSICAL_KINDS.has(labKind(target, config));
}

// Every target the lab knows, in config order; with physicalOnly, those of the devices window.
export function labTargets(config, { physicalOnly = false } = {}) {
  return (config?.devices ?? []).map((d) => d.key).filter((k) => labKind(k, config) && (!physicalOnly || isPhysical(k, config)));
}

export function nowMs(now) {
  const t = typeof now === 'function' ? now() : now;
  return Number.isFinite(t) ? t : Date.now();
}

export function labelOf(target, config) {
  return (config?.devices ?? []).find((d) => d.key === target)?.label ?? null;
}

// A result for a target that was not measured. `why` is said on the page in words (locked, absent, in use, timeout,
// not configured, dry run).
export function notReached(target, why, { now, machine = null, build = null } = {}) {
  return { target, machine, ranAt: new Date(nowMs(now)).toISOString(), build, reached: false, why, scenarios: [] };
}

// The module file for a kind, beside this one.
export function moduleUrl(kind) {
  return new URL(`./${kind}.mjs`, import.meta.url);
}

async function defaultImport(kind) {
  const url = moduleUrl(kind);
  if (!existsSync(fileURLToPath(url))) return null;   // not written: said as such, never as a load error
  return import(url.href);
}

// What a module answered, made safe for the page: the CONTRACT's fields always present, `reached` true only when the
// module said exactly true, and a reason whenever it is false.
export function normalize(result, target, now) {
  if (!result || typeof result !== 'object') return notReached(target, 'the lab module answered nothing', { now });
  const reached = result.reached === true;
  const scenarios = Array.isArray(result.scenarios) ? result.scenarios : [];
  return {
    ...result,
    target: result.target ?? target,
    machine: result.machine ?? null,
    ranAt: result.ranAt ?? new Date(nowMs(now)).toISOString(),
    build: result.build ?? null,
    reached,
    why: reached ? (result.why ?? null) : (result.why || 'the lab module gave no reason'),
    scenarios,
  };
}

function withTimeout(promise, ms, controller = null) {
  let timer;
  const limit = new Promise((_, reject) => {
    timer = setTimeout(() => {
      controller?.abort();
      reject(Object.assign(new Error(`timeout after ${Math.round(ms / 1000)} s`), { code: 'LAB_TIMEOUT' }));
    }, ms);
    timer.unref?.();
  });
  return Promise.race([promise, limit]).finally(() => clearTimeout(timer));
}

/** spawnImpl, stopped by a signal: each call is given it (defaultSpawn kills its child when it fires), and once it has
 *  fired no call starts (it answers as timed out). */
export function abortable(spawnImpl, signal) {
  const inner = spawnImpl ?? defaultSpawn;
  return (cmd, args, opts = {}) => {
    if (signal?.aborted) return Promise.resolve({ code: null, stdout: '', stderr: 'not started: the lab ran past its limit', timedOut: true });
    return inner(cmd, args, { ...opts, signal });
  };
}

/**
 * Which module a call goes to, or the words it is refused with: {kind} | {why}. For his devices the switch decides:
 *  - mode 'night' (a night round): only a device whose switch says "night"; the iPad never.
 *  - mode 'now' or onDemand (run.mjs --now --device): any device not switched off; the iPad never.
 *  - no mode: refused (NO_MODE_WHY). A device run is the night's or on demand, through lib/night.mjs's rules; no other
 *    caller starts one (safety review: v2's daily devices window called without a mode). lib/lab/devices.mjs refuses
 *    such a call too.
 */
export function routeOf(target, config, { mode = null, onDemand = false } = {}) {
  const sw = labSwitch(target, config);
  const kind = labKind(target, config);
  if (!kind) return { why: `no lab is known for ${target}` };
  if (!sw) return kind === 'on-demand' ? { why: ON_DEMAND_WHY } : { kind };
  const asked = mode === 'night' || mode === 'now' || onDemand === true;
  if (!asked) return { why: NO_MODE_WHY };
  if (target === 'ipad') return { why: mode === 'night' ? sw.why : IPAD_NOW_WHY };
  if (sw.mode === 'off') return { why: sw.why };
  if (mode === 'night' && sw.mode !== 'night') return { why: sw.why };
  return { kind: 'devices' };
}

/**
 * runLab({target, date, config, now, spawnImpl, cells, store}) -> LabResult (CONTRACT.md).
 *  - spawnImpl(cmd, args, opts): every ssh, scp and git call goes through it (tests pass a fake). It may answer as
 *    lib/publish.mjs's runCommand does ({code, stdout, stderr, timedOut}) or as spawnSync does ({status, …}).
 *  - cells: lib/lab/cells.mjs pickCells()'s list; without it the modules read days/<date>/cells.json, else their
 *    own defaults.
 *  - store: lib/store.mjs (or an object with readRange, or raw rows): the devices' quiet gate reads it.
 * His devices (lib/night.mjs's calls): mode ('night' | 'now'), onDemand, attended (he said he is there: the attended
 * first run), hash (one address instead of the cells), night (the night's key), runs (the night's run windows, for the
 * quiet gate's echo rule); all passed to devices.mjs (routeOf says which calls get there).
 * The mini gets night (the key its result is recorded under; it takes date + 1 without one) and play (the cells' Play
 * object; it reads days/<date>/cells.json without one), and none of his devices' flags.
 * Extra, optional: dryRun (touch nothing), importImpl(kind) -> module|null (tests), timeoutMs (default: the target's
 * config.lab.<target>.timeoutMs, else its kind's KIND_TIMEOUT_MS), force (run again on a day already measured).
 */
export async function runLab({
  target, date, config, now = Date.now, dryRun = false, importImpl = defaultImport, timeoutMs, spawnImpl, cells, store, force = false,
  mode = null, onDemand = false, attended = false, hash = null, night = null, runs = undefined, play = null,
} = {}) {
  if (!labKind(target, config)) return notReached(target, `no lab is known for ${target}`, { now });
  if (dryRun) return notReached(target, 'dry run: no machine or device was touched', { now });
  const route = routeOf(target, config, { mode, onDemand });
  if (!route.kind) return notReached(target, route.why, { now, machine: labelOf(target, config) });
  const kind = route.kind;
  let mod;
  try {
    mod = await importImpl(kind);
  } catch (e) {
    return notReached(target, `the ${kind} lab would not load: ${firstLine(e)}`, { now });
  }
  if (!mod || typeof mod.runLab !== 'function') return notReached(target, 'not built yet', { now });
  const limit = timeoutMs ?? config?.lab?.[target]?.timeoutMs ?? KIND_TIMEOUT_MS[kind] ?? config?.lab?.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const controller = new AbortController();
  const device = kind === 'devices' ? { mode, onDemand, attended, hash, night, ...(runs === undefined ? {} : { runs }) } : {};
  const mini = kind === 'mini' ? { night, play } : {};
  try {
    const job = Promise.resolve(mod.runLab({ target, date, config, now, spawnImpl: abortable(spawnImpl, controller.signal), cells, store, force, signal: controller.signal, ...device, ...mini }));
    return normalize(await withTimeout(job, limit, controller), target, now);
  } catch (e) {
    return notReached(target, e?.code === 'LAB_TIMEOUT' ? e.message : `error: ${firstLine(e)}`, { now });
  }
}

/**
 * gates({target, config, spawnImpl, now, store}) -> {pass, why, facts}: whether the target may be measured now, read
 * without changing anything (the laptop: idle 15 min, unlocked, display awake, on AC, the lid open, no assertion but a
 * caffeinate's, nothing playing, no screen sharing; a phone: attached, one user and unlocked, awake, untouched 10 min,
 * Chrome in front, on a charger with Stay awake, nothing playing; both: no other run on it and no episode of it in
 * 15 min). runLab checks them itself; this is for a caller that wants to know first. A device switched off, and the
 * iPad, are refused in words; a device on demand is read as for --now.
 */
export async function gates({ target, config, spawnImpl, now = Date.now, store, importImpl = defaultImport, runs } = {}) {
  const route = routeOf(target, config, { mode: labSwitch(target, config) ? 'now' : null });
  if (!route.kind) return { pass: false, why: route.why, facts: {} };
  const kind = route.kind;
  let mod;
  try {
    mod = await importImpl(kind);
  } catch (e) {
    return { pass: false, why: `the ${kind} lab would not load: ${firstLine(e)}`, facts: {} };
  }
  if (!mod) return { pass: false, why: 'not built yet', facts: {} };
  if (typeof mod.gates !== 'function') return { pass: true, why: null, facts: {} };
  try {
    return await mod.gates({ target, config, spawnImpl, now, store, ...(runs === undefined ? {} : { runs }) });
  } catch (e) {
    return { pass: false, why: `error: ${firstLine(e)}`, facts: {} };
  }
}

// ------------------------------------------------------------------------------------------------ shared helpers

// The reason goes onto the published page: one line, the home folder as ~.
export function firstLine(e) {
  const h = homedir();
  const line = String(e?.message ?? e).split('\n')[0];
  return (h && h !== '/' ? line.split(h).join('~') : line).slice(0, 300);
}

/** The default spawnImpl: (cmd, args, {timeoutMs, input, env, signal}) -> Promise<{code, stdout, stderr, timedOut}>.
 *  Never rejects; past its time, or when the signal fires, it is sent SIGTERM, then SIGKILL 5 s later. */
export function defaultSpawn(cmd, args = [], { timeoutMs = 120_000, input, env, maxBuffer = 64 << 20, signal } = {}) {
  return new Promise((resolve) => {
    if (signal?.aborted) { resolve({ code: null, stdout: '', stderr: 'not started: stopped', timedOut: true }); return; }
    let child;
    try {
      child = spawn(cmd, args, { env: env ?? process.env, stdio: [input === undefined ? 'ignore' : 'pipe', 'pipe', 'pipe'] });
    } catch (e) {
      resolve({ code: null, stdout: '', stderr: String(e?.message ?? e), timedOut: false });
      return;
    }
    const so = [], se = [];
    let size = 0, timedOut = false, settled = false;
    const take = (arr) => (d) => { size += d.length; if (size <= maxBuffer) arr.push(d); };
    child.stdout.on('data', take(so));
    child.stderr.on('data', take(se));
    const stopIt = () => {
      timedOut = true;
      try { child.kill('SIGTERM'); } catch { /* gone */ }
      setTimeout(() => { try { child.kill('SIGKILL'); } catch { /* gone */ } }, 5000).unref();
    };
    const timer = setTimeout(stopIt, timeoutMs);
    signal?.addEventListener('abort', stopIt, { once: true });
    const done = (code, err) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      signal?.removeEventListener('abort', stopIt);
      resolve({ code, stdout: Buffer.concat(so).toString('utf8'), stderr: Buffer.concat(se).toString('utf8') + (err ? String(err.message ?? err) : ''), timedOut });
    };
    child.on('error', (e) => done(null, e));
    child.on('close', (code) => done(code));
    if (input !== undefined) child.stdin.end(input);
  });
}

/** Runs a command through spawnImpl and always resolves to {ok, code, stdout, stderr, timedOut}. spawnImpl may answer
 *  as defaultSpawn does or as spawnSync does; both option names for the limit are passed (timeoutMs, timeout). */
export async function run(spawnImpl, cmd, args, { timeoutMs = 60_000, input, env, signal } = {}) {
  let r;
  try {
    r = await (spawnImpl ?? defaultSpawn)(cmd, args, { timeoutMs, timeout: timeoutMs, input, env, encoding: 'utf8', maxBuffer: 64 << 20, ...(signal ? { signal } : {}) });
  } catch (e) {
    return { ok: false, code: null, stdout: '', stderr: String(e?.message ?? e), timedOut: false };
  }
  const code = typeof r?.code === 'number' ? r.code : typeof r?.status === 'number' ? r.status : null;
  const timedOut = !!(r?.timedOut || r?.error?.code === 'ETIMEDOUT');
  return { ok: code === 0 && !timedOut, code, stdout: String(r?.stdout ?? ''), stderr: String(r?.stderr ?? '') + (r?.error && !r?.stderr ? String(r.error.message ?? r.error) : ''), timedOut };
}

/** ssh's own options, then the host: no prompt ever, 10 s to connect; a long call is kept alive. */
export function sshArgs(host, { keepAlive = false } = {}) {
  return ['-o', 'BatchMode=yes', '-o', 'ConnectTimeout=10', ...(keepAlive ? ['-o', 'ServerAliveInterval=30', '-o', 'ServerAliveCountMax=4'] : []), host];
}
export const SCP_ARGS = ['-q', '-o', 'BatchMode=yes', '-o', 'ConnectTimeout=10'];

/** POSIX single-quoting. */
export function shq(s) {
  return `'${String(s).replace(/'/g, `'\\''`)}'`;
}

// A remote path from config.private: `~/x` or `/x`, plain characters only (they go onto command lines).
export function checkRemotePath(p, what) {
  const s = String(p ?? '');
  if (!/^(~\/|\/)[A-Za-z0-9._/-]+$/.test(s) || s.includes('..')) throw new Error(`${what} must be an absolute or ~/ path of plain characters`);
  return s.replace(/\/+$/, '');
}
/** A remote path for the remote shell: `~/x` -> "$HOME"/'x'. */
export function remoteShellPath(p) {
  return p.startsWith('~/') ? `"$HOME"/${shq(p.slice(2))}` : shq(p);
}
/** A remote path for scp: `~/x` -> `x` (scp starts in the home folder). */
export function scpPath(p) {
  return p.startsWith('~/') ? p.slice(2) : p;
}

export function dataDirOf(config) {
  return config?.dataDir ?? expandHome(config?.data ?? '~/drive.unsynced/artifacts/orbiflow-jerk-daily');
}

export function readJson(file) {
  try { return JSON.parse(readFileSync(file, 'utf8')); } catch { return null; }
}

/** days/<day>/lab-<target>.json, or null. */
export function readDayLab(config, day, target) {
  return day ? readJson(join(dataDirOf(config), 'days', day, `lab-${target}.json`)) : null;
}

/** Today's (his day's) lab of the target, when it was measured today; else null. */
export function todaysLab(config, target, now) {
  const day = dayOf(nowMs(now), config);
  const lab = readDayLab(config, day, target);
  const t = Date.parse(lab?.ranAt ?? '');
  return lab?.reached === true && Number.isFinite(t) && dayOf(t, config) === day ? lab : null;
}

/** "13:05" in his zone, for "measured already at …". */
export function clockOf(iso, config) {
  const t = Date.parse(iso ?? '');
  if (!Number.isFinite(t)) return '?';
  return new Intl.DateTimeFormat('en-GB', { timeZone: config?.day?.tz ?? 'America/Los_Angeles', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(t);
}

/** The repository this folder lives in (tools/jerk-daily/lib/lab -> the repo's root: for the jobs, their own clone),
 *  unless config.repo (run.mjs --repo) says. */
export function repoOf(config) {
  return config?.repo ? expandHome(config.repo) : fileURLToPath(new URL('../../../../', import.meta.url)).replace(/\/$/, '');
}

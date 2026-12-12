// The nightly lab on the mini (DESIGN-v3 §4 "M4 mini", §5, §6c, §7, §8): the one machine the lab reaches unattended,
// driven from the Intel over ssh at 00:20.
//
// lab/mini-lab.sh, lab/mini-result.mjs and lab/play4x.mjs are copied to <work>/lab/ with the night's Play cells
// (cases.json, from lib/lab/cells.mjs playCellsFor: the views his notes named, then those he used most), and the script
// runs as `bash <file> <args>`. On the mini it keeps a clone of its own, <work>/orbiflow (made the first time from
// config.lab.mini.remote, then fetched and checked out detached at origin/main each night; never another session's
// clone), builds nothing (the committed docs/index.html is the stamped page Pages serves), and within 45 minutes runs,
// in this order of priority:
//   - tools/clocks-sweep.mjs as it is (its 27 cases, eight under Play);
//   - lab/play4x.mjs: Play at ×4 on each cell (at the size of the screen it came from), then the rotation over
//     every print (DESIGN-v3 §6c), read on the page's own meters: ghosts (the top line's count, beside the meter's moving
//     frames, shutter share and worst step), pops, the cost of a frame;
//   - tools/perf/stepped-cost.mjs on about ten traces, --repeats 3 (a cost per frame on a clock the tool owns, never a
//     skip count: headless skip counts are noise), at the laptop's size from tools/lib/devices.mjs;
//   - main's health: tools/ratchet.mjs --jobs 4, the whole run of the checks, which names the failures not in
//     test/check-baseline.json, when the load allows and enough time is left.
// Its gates are its own, on the mini: one run at a time, 5 GB free (else nothing runs), a load average over 8 waited out
// for up to 15 minutes. Its one JSON result comes back on its last line (else it is copied back with scp) and becomes
// the LabResult (CONTRACT.md), which lib/night.mjs recordMini writes as nights/<key>/lab-mini.json:
//   cells: one per Play case, for the panel (lib/score.mjs play4xPanel): ghost frames out of frames, pops, shutter %,
//     ms per frame, never a skip; status measured, not offered, replaced by the page, failed, dropped or not reached;
//   play4x: the run's counts, the rotation's night (its prints and surfaces), Chrome, the page's build;
//   clocksSweep: {line, fails, ran, ok, failed, cases, …}, its last line and FAIL lines;
//   scenarios: one per trace, {kind: 'cost', frames: null, skips: null, costP50Ms, …} (labTotals leaves them out;
//     costOnly and headless say so as well);
//   checks: v2's fields (failing, total, failingNames, prevFailing, …) from the ratchet's whole run, against the night
//     before, and checks.ratchet: the new failures against test/check-baseline.json, the mended, the gone;
//   load, freeMb, telemetry (the posts any browser answered: none should come).
// The ssh host comes from ~/.config/jerk-daily.json only; the work folder and the clone's address are public
// (config.json lab.mini.work, lab.mini.remote).
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { addDays } from '../day.mjs';
import { hostSecrets, maskDeep, pathForms } from '../../lab/parse.mjs';
import { DEFAULT_TRACES, playCellsFor, playOf, tracesForCells } from './cells.mjs';
import {
  checkRemotePath, clockOf, dataDirOf, firstLine, labelOf, notReached, nowMs, readJson, remoteShellPath, run, SCP_ARGS,
  scpPath, shq, sshArgs,
} from './index.mjs';

const LAB_DIR = fileURLToPath(new URL('../../lab/', import.meta.url));
export const LAB_FILES = ['mini-lab.sh', 'mini-result.mjs', 'play4x.mjs'];
export const RUN_TIMEOUT_MS = 47 * 60_000;
/** How long the ssh call may take: the script's own deadline (lab.mini.deadlineMin) and two minutes to write its
 *  result, never less than RUN_TIMEOUT_MS; lab.mini.runTimeoutMs, when set, decides. */
export function runTimeoutMs(config) {
  const k = config?.lab?.mini ?? {};
  const set = Number(k.runTimeoutMs);
  if (Number.isFinite(set) && set > 0) return set;
  const d = Number(k.deadlineMin);
  return Number.isInteger(d) && d > 0 ? Math.max(RUN_TIMEOUT_MS, (d + 2) * 60_000) : RUN_TIMEOUT_MS;
}
export const DEFAULT_WORK = '~/work/orbiflow-jerk-daily';
export const DEFAULT_REMOTE = 'https://github.com/yaroslavvb/orbiflow.git';
// The screen of tools/lib/devices.mjs a cell is replayed at, by the device its address came from (the mini has none of
// its own: it replays at the laptop's).
export const PROFILES = Object.freeze({ m5: 'laptop', mini: 'laptop', ipad: 'ipad-chrome', pixel9: 'pixel-9', pixel10: 'pixel-10' });
export const DEFAULT_PROFILE = 'laptop';
export const MAX_CELLS = 24;
export const STEPS = Object.freeze(['clocks', 'play4x', 'stepped', 'ratchet']);
const TRACE_ID = /^[a-z0-9][a-z0-9-]{0,80}$/i;
const PROFILE_ID = /^[a-z0-9][a-z0-9-]{0,40}$/;
// lab.mini.clocksOnly: clocks-sweep's --only (a part of a case's name or hash), for a smoke run of a few cases; the
// script takes plain words only (lab/mini-lab.sh)
const CLOCKS_ONLY = /^[A-Za-z0-9*_.=-]{1,60}$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/** The mini runs unattended: its gates (one run at a time, free disk, the load) are inside its script, on the mini. */
export async function gates() {
  return { pass: true, why: null, facts: { unattended: true, inScript: ['one run at a time', 'free disk', 'load average'] } };
}

export function lastJson(text) {
  const line = String(text ?? '').trim().split('\n').reverse().find((l) => l.trim().startsWith('{'));
  if (!line) return null;
  try { return JSON.parse(line); } catch { return null; }
}

function words(r) {
  return r.timedOut ? 'it timed out' : firstLine(r.stderr.trim() || r.stdout.trim() || `exit ${r.code}`);
}

/** pickCells()'s list for a day (v2's cells: the stepped-cost traces follow them): the argument, else
 *  days/<date>/cells.json, else the day before's. */
export function cellsOf({ cells, config, date }) {
  if (Array.isArray(cells) && cells.length) return cells;
  for (const d of [date, date ? addDays(date, -1) : null]) {
    if (!d) continue;
    const j = readJson(join(dataDirOf(config), 'days', d, 'cells.json'));
    const list = Array.isArray(j) ? j : Array.isArray(j?.cells) ? j.cells : null;
    if (list?.length) return list;
  }
  return null;
}

// Orbiflow's trace table (tools/perf/traces.mjs at the root of this repository). Exported for test/layout.test.mjs: the
// catch below would hide a wrong path, and the night would fall back to DEFAULT_TRACES without a word.
export async function localTraces() {
  try {
    const m = await import(new URL('../../../perf/traces.mjs', import.meta.url).href);
    return [...(m.TRACES ?? []), ...(m.TELEMETRY_TRACES ?? [])];
  } catch {
    return [];
  }
}

/** The trace ids to time: config.lab.mini.traces, else those closest to the ranked cells, else DEFAULT_TRACES. */
export async function traceIds({ config, cells, date, traces } = {}) {
  const n = Number(config?.lab?.mini?.traceCount) || 10;
  const explicit = config?.lab?.mini?.traces;
  if (Array.isArray(explicit) && explicit.length) return explicit.map(String).filter((id) => TRACE_ID.test(id)).slice(0, 30);
  const list = cellsOf({ cells, config, date });
  const ids = list ? tracesForCells(list, traces ?? await localTraces(), n) : DEFAULT_TRACES.slice(0, n);
  return ids.filter((id) => TRACE_ID.test(id));
}

/** The screen a Play cell is replayed at: the cell's own (cells.mjs gives the mini's cells one), else the one of the
 *  device its address came from, else the laptop's. */
export function profileOf(cell, config) {
  const map = { ...PROFILES, ...(config?.lab?.mini?.play4x?.profiles ?? {}) };
  const p = cell?.screen ?? map[cell?.from] ?? map[cell?.devKey] ?? config?.lab?.mini?.play4x?.profile ?? DEFAULT_PROFILE;
  return PROFILE_ID.test(String(p)) ? String(p) : DEFAULT_PROFILE;
}

/**
 * The night's Play cases for the mini, in order: the views his notes named, then those he used most (cells.mjs
 * playCellsFor(play, 'mini')), one per address, at most config.lab.mini.play4x.maxCells. Each: {id, source, cell, view,
 * hash, rate, pace, profile, from, rank, notes, why}; play4x.mjs reads them from cases.json (and the rotation follows).
 */
export function playCasesOf({ play = null, config = null, date = null, max } = {}) {
  const p = playOf({ play, config, date });
  if (!p) return [];
  const cap = Number.isFinite(max) ? max : Number(config?.lab?.mini?.play4x?.maxCells) || MAX_CELLS;
  const rankOf = new Map((Array.isArray(p.used) ? p.used : []).filter((u) => u?.hash).map((u) => [u.hash, u.rank ?? null]));
  return playCellsFor(p, 'mini', { config }).slice(0, Math.max(0, cap)).map((c) => ({
    id: c.id, source: c.source, cell: c.cell ?? null, view: c.view ?? null, hash: c.hash, rate: c.rate ?? null, pace: c.pace ?? null,
    profile: profileOf(c, config), from: c.from ?? null, rank: c.source === 'used' ? rankOf.get(c.hash) ?? null : null,
    notes: (c.notes ?? []).map((n) => ({ id: n.id ?? null, hhmm: n.hhmm ?? null, devKey: n.devKey ?? null })), why: c.why ?? null,
  }));
}

// The script's knobs from config.lab.mini, checked (they go onto a command line).
const NUM_KNOBS = { jobs: '--jobs', repeats: '--repeats', deadlineMin: '--deadline-min', loadWaitMin: '--load-wait-min', minFreeMb: '--min-free-mb',
  clocksMin: '--clocks-min', playMin: '--play-min', steppedMin: '--stepped-min', ratchetMin: '--ratchet-min', ratchetNeedMin: '--ratchet-need-min' };
export function knobs(config) {
  const k = config?.lab?.mini ?? {};
  const out = [];
  for (const [key, flag] of Object.entries(NUM_KNOBS)) {
    const v = Number(k[key]);
    if (Number.isInteger(v) && v > 0) out.push(flag, String(v));
  }
  if (Number.isFinite(Number(k.loadMax)) && Number(k.loadMax) > 0) out.push('--load-max', String(Number(k.loadMax)));
  const steps = Array.isArray(k.steps) ? k.steps.map(String) : typeof k.steps === 'string' ? k.steps.split(',').map((s) => s.trim()) : null;
  if (steps?.length && steps.every((s) => STEPS.includes(s))) out.push('--steps', steps.join(','));
  const pl = k.play4x ?? {};
  if (Number.isInteger(Number(pl.frames)) && Number(pl.frames) >= 10) out.push('--frames', String(Number(pl.frames)));
  if (Number.isInteger(Number(pl.maxCases)) && Number(pl.maxCases) > 0) out.push('--max-cases', String(Number(pl.maxCases)));
  if (pl.profile && PROFILE_ID.test(String(pl.profile))) out.push('--profile', String(pl.profile));
  if (pl.rotation === false) out.push('--rotation', '0');
  if (typeof k.clocksOnly === 'string' && CLOCKS_ONLY.test(k.clocksOnly)) out.push('--clocks-only', k.clocksOnly);
  return out;
}

const labOf = (config, dir, key) => (key ? readJson(join(dataDirOf(config), dir, key, 'lab-mini.json')) : null);

/** The last earlier night with a count of failing checks, up to a week back: nights/<key>/lab-mini.json only. The day
 *  folders are never read: v2's lab-mini.json there (copied in at the cutover) is the old page's checks, and Orbiflow's
 *  first ratchet must not be diffed against its names (review F1). -> {date, checks}. `date` is kept for the callers. */
export function previousChecks(config, date, night = null) {
  for (let i = 1; i <= 7; i++) {
    const n = night && DATE_RE.test(night) ? addDays(night, -i) : null;
    const viaNight = labOf(config, 'nights', n);
    if (viaNight?.checks && Number.isFinite(viaNight.checks.failing)) return { date: n, checks: viaNight.checks };
  }
  return null;
}

/** The last earlier night's Play at ×4 counts, up to a week back: {night, counts}. */
export function previousPlay(config, night) {
  if (!night || !DATE_RE.test(night)) return null;
  for (let i = 1; i <= 7; i++) {
    const n = addDays(night, -i);
    const lab = labOf(config, 'nights', n);
    if (lab?.play4x?.counts) return { night: n, counts: lab.play4x.counts };
  }
  return null;
}

const sum = (a, b) => (Number.isFinite(a) && Number.isFinite(b) ? Math.round((a + b) * 1000) / 1000 : null);
const fin = (v) => (Number.isFinite(v) ? v : null);

/** A Play case of play4x.mjs -> a row of the panel (lib/score.mjs play4xPanel reads cell, source, view, hash, named,
 *  rank, frames, ghostFrames, pops, shutterCoveredPct, msPerFrame, grade, status, errors). Never a skip: headless. */
export function cellOfCase(c) {
  const want = c?.want ?? {}, shows = c?.shows ?? {};
  const sig = shows.sig ?? want.sig ?? null, print = shows.print ?? want.print ?? null, chart = shows.chart ?? want.chart ?? null;
  const rotation = c?.source === 'rotation';
  const wantView = [want.sig, want.print, want.chart].filter(Boolean).join(' · ');
  const n0 = Array.isArray(c?.notes) ? c.notes[0] : null;
  return {
    id: c?.id ?? null,
    cell: rotation ? `rotation · ${wantView || c?.id || '?'}` : c?.cell ?? c?.id ?? null,
    source: c?.source ?? null,
    view: rotation ? wantView || null : c?.view ?? ([sig, print, chart].filter(Boolean).join(' · ') || null),
    shows: c?.shows ?? null,
    hash: c?.hash ?? null,
    rate: fin(c?.rate), pace: c?.pace ?? null,
    named: c?.source === 'named' && n0 ? { time: n0.hhmm ?? null, noteId: n0.id ?? null, devKey: n0.devKey ?? null } : null,
    rank: fin(c?.rank),
    profile: c?.profile ?? null, size: c?.size ?? null, engine: c?.engine ?? null, headless: true,
    status: c?.status ?? null, verdict: c?.verdict ?? null, flags: Array.isArray(c?.flags) ? c.flags : [],
    why: c?.status === 'measured' ? null : c?.why ?? null,
    picked: c?.picked ?? null,
    frames: fin(c?.frames), ghostFrames: fin(c?.ghostFrames), ghostText: c?.ghostText ?? null,
    meterGhostFrames: fin(c?.meterGhostFrames), movingFrames: fin(c?.movingFrames),
    shutterCoveredPct: fin(c?.shutterCoveredPct), ghostStepPx: fin(c?.ghostStepPx), ghostMax: fin(c?.ghostMax), grade: c?.ghostGrade ?? null,
    copies: fin(c?.copies), blurredFrames: fin(c?.blurredFrames), pops: fin(c?.pops),
    skips: null,
    msPerFrame: fin(c?.msP50), msP95: fin(c?.msP95), scriptP50Ms: fin(c?.scriptP50Ms), gpuP50Ms: fin(c?.gpuP50Ms),
    fps: fin(c?.fps), seconds: fin(c?.seconds), playKind: c?.playKind ?? null,
    telemetry: c?.telemetry ?? null,
    errors: Array.isArray(c?.errors) ? c.errors.map(String) : [],
  };
}

/** The script's result (jerk-daily/mini-lab/v2; v1's fields read the same) -> LabResult. */
export function toLabResult(res, { target = 'mini', date = null, night = null, config = null, now = Date.now, machine = null, traces = [], prev, prevPlay } = {}) {
  machine ??= labelOf(target, config) ?? 'M4 mini';
  if (!res || typeof res !== 'object') return notReached(target, "the mini's lab gave no result", { now, machine });
  const notes = Array.isArray(res.notes) ? res.notes.map(String) : [];
  const problems = Array.isArray(res.problems) ? res.problems.map(String) : [];
  const scenarios = (res.stepped?.summaries ?? []).map((s) => ({
    id: s.id,
    view: [s.sig, s.print, s.chart].filter(Boolean).join(' · ') || null,
    act: s.act ?? null,
    kind: 'cost',
    frames: null,
    skips: null,
    pops: null,
    costP50Ms: sum(s.scriptP50, s.gpuP50),
    costP95Ms: sum(s.scriptP95, s.gpuP95),
    scriptP50Ms: s.scriptP50 ?? null, scriptP95Ms: s.scriptP95 ?? null, gpuP50Ms: s.gpuP50 ?? null, gpuP95Ms: s.gpuP95 ?? null,
    steppedFrames: s.frames ?? null,
    repeats: s.repeats ?? null,
    errors: Array.isArray(s.errors) ? s.errors : [],
    note: s.label ?? null,
  }));
  const key = night ?? res.night ?? res.date ?? null;
  const p = prev === undefined ? previousChecks(config, date, key) : prev;
  const c = res.checks;
  let checks;
  if (c && typeof c === 'object') {
    const names = Array.isArray(c.failingNames) ? c.failingNames.map(String) : null;
    const prevNames = Array.isArray(p?.checks?.failingNames) ? p.checks.failingNames.map(String) : null;
    checks = {
      failing: Number.isFinite(c.failing) ? c.failing : null,
      total: Number.isFinite(c.total) ? c.total : null,
      passed: Number.isFinite(c.passed) ? c.passed : null,
      unjudged: Number.isFinite(c.unjudged) ? c.unjudged : null,
      failingNames: names,
      prevFailing: Number.isFinite(p?.checks?.failing) ? p.checks.failing : null,
      prevFailingNames: prevNames,
      prevDate: p?.date ?? null,
      newFailing: names && prevNames ? names.filter((n) => !prevNames.includes(n)) : null,
      fixed: names && prevNames ? prevNames.filter((n) => !names.includes(n)) : null,
      sections: c.sections ?? null,
      unplaced: c.unplaced ?? null,
      complete: c.complete === true,
      timedOut: !!c.timedOut,
      seconds: c.seconds ?? null,
      why: c.why ?? null,
      ratchet: res.ratchet ?? null,
    };
  }
  const pl = res.play4x;
  const cells = (Array.isArray(pl?.cases) ? pl.cases : []).map(cellOfCase);
  const play4x = pl ? {
    ran: pl.ran !== false, code: pl.code ?? null, seconds: pl.seconds ?? null, cap: pl.cap ?? null, timedOut: !!pl.timedOut, why: pl.why ?? null,
    build: pl.build ?? null, buildTs: pl.buildTs ?? null, chrome: pl.chrome ?? null, headless: true, frames: pl.frames ?? null, profile: pl.profile ?? null,
    night: pl.night ?? null, counts: pl.counts ?? null, notFound: pl.notFound ?? null, errors: Array.isArray(pl.errors) ? pl.errors : [],
    prev: prevPlay === undefined ? previousPlay(config, key) : prevPlay,
  } : null;
  const cs = res.clocks;
  const clocksSweep = cs ? { ran: cs.ran !== false, line: cs.line ?? null, fails: Array.isArray(cs.fails) ? cs.fails : [], ok: cs.ok ?? null, failed: cs.failed ?? null,
    cases: cs.cases ?? null, code: cs.code ?? null, seconds: cs.seconds ?? null, timedOut: !!cs.timedOut, posts: cs.posts ?? null, why: cs.why ?? null } : null;
  const reached = res.reached === true;
  return {
    target,
    machine,
    night: key,
    date: date ?? null,
    ranAt: res.startedAt ?? new Date(nowMs(now)).toISOString(),
    startedAt: res.startedAt ?? null,
    endedAt: res.endedAt ?? null,
    build: res.build?.id ?? (res.head?.sha ? String(res.head.sha).slice(0, 7) : null),
    buildTs: res.build?.ts ?? null,
    reached,
    why: reached ? (notes.length ? notes.join('; ') : null) : (res.why || problems[0] || "the mini's lab gave no reason"),
    costOnly: true,
    headless: true,
    cells,
    play4x,
    clocksSweep,
    scenarios,
    checks,
    ratchet: res.ratchet ?? null,
    load: res.load ? { first: res.load.first ?? null, before: res.load.before ?? null, after: res.load.after ?? null, ratchet: res.load.ratchet ?? null, waitedMin: res.load.waitedMin ?? 0, max: res.load.max ?? null, stillHigh: res.load.stillHigh ?? null } : undefined,
    head: res.head ?? null,
    buildOk: res.build?.ok ?? null,
    durationSec: res.durationSec ?? null,
    freeMb: res.freeMb ?? null,
    steppedSize: res.stepped?.size ?? null,
    telemetry: res.telemetry ?? null,
    traces,
    notes,
    problems,
  };
}

/**
 * runLab({target: 'mini', date, night, config, now, spawnImpl, cells, play, force}) -> LabResult.
 *  - date: his day the night follows (its cells: days/<date>/cells.json, `cells` for the traces and `play` for the
 *    Play cells); night: the night's key (lib/night.mjs nightKey; default the day after `date`), which names the run
 *    folder on the mini and turns the rotation.
 *  - Once per night: a night already measured (nights/<night>/lab-mini.json reached) answers "measured already", and
 *    the earlier result stands, unless force.
 */
export async function runLab({ target = 'mini', date, night = null, config, now = Date.now, spawnImpl, cells, play = null, force = false } = {}) {
  const P = config?.private ?? {};
  const K = config?.lab?.mini ?? {};
  const machine = labelOf(target, config) ?? 'M4 mini';
  const host = P.hosts?.mini;
  // What the result must not carry: the mini's alias (unless it is a word of a public label: "mini" of "M4 mini"), the
  // private paths v2 kept (mini.repo, mini.work), and (maskDeep) any home folder, said as ~.
  const secrets = [...hostSecrets([host], (config?.devices ?? []).map((d) => d.label)), ...pathForms(P.mini?.repo), ...pathForms(P.mini?.work)];
  const no = (why) => maskDeep(notReached(target, why, { now, machine }), secrets);
  if (!host) return no('not configured: no hosts.mini in ~/.config/jerk-daily.json');
  let work;
  try {
    work = checkRemotePath(K.work ?? DEFAULT_WORK, 'lab.mini.work');
  } catch (e) {
    return no(`not configured: ${e.message} (config.json)`);
  }
  if (/(^|\/)git(\/|$)/.test(work)) return no('not configured: lab.mini.work must not be in a git folder, where other sessions keep their clones (config.json)');
  const remote = String(K.remote ?? DEFAULT_REMOTE);
  if (!/^https:\/\/[A-Za-z0-9._/-]+$/.test(remote)) return no('not configured: lab.mini.remote must be an https:// address of plain characters (config.json)');
  if (!DATE_RE.test(String(date ?? ''))) return no('no date to run for');
  const key = night ?? addDays(date, 1);
  if (!DATE_RE.test(String(key))) return no('no night to run for');
  if (!force) {
    const had = labOf(config, 'nights', key);
    if (had?.reached === true) return no(`measured already for the night of ${key} (at ${clockOf(had.ranAt, config)}): that result stands`);
  }
  const traces = await traceIds({ config, cells, date });
  const cases = playCasesOf({ play, config, date });
  const labDir = `${work}/lab`;
  const runDir = `${work}/runs/${key}`;
  const out = `${runDir}/lab-mini.json`;

  let r = await run(spawnImpl, 'ssh', [...sshArgs(host), `mkdir -p ${remoteShellPath(labDir)} ${remoteShellPath(runDir)}`], { timeoutMs: 30_000 });
  if (!r.ok) return no(r.timedOut ? 'the mini did not answer (ssh timed out)' : `the mini could not be reached (${words(r)})`);
  const tmp = mkdtempSync(join(tmpdir(), 'jerk-daily-mini-'));
  let res = null;
  try {
    writeFileSync(join(tmp, 'cases.json'), `${JSON.stringify({ night: key, date, cases })}\n`);
    r = await run(spawnImpl, 'scp', [...SCP_ARGS, ...LAB_FILES.map((f) => join(LAB_DIR, f)), join(tmp, 'cases.json'), `${host}:${scpPath(labDir)}/`], { timeoutMs: 60_000 });
    if (!r.ok) return no(`the lab's scripts could not be copied to the mini (${words(r)})`);
    const cmd = ['bash', remoteShellPath(`${labDir}/mini-lab.sh`), '--work', remoteShellPath(work), '--remote', shq(remote), '--date', shq(key),
      '--spec', remoteShellPath(`${labDir}/cases.json`), '--traces', shq(traces.join(',')), '--out', remoteShellPath(out), ...knobs(config)].join(' ');
    r = await run(spawnImpl, 'ssh', [...sshArgs(host, { keepAlive: true }), cmd], { timeoutMs: runTimeoutMs(config) });
    res = lastJson(r.stdout);
    if (!res || res.dry) {
      res = null;
      const back = await run(spawnImpl, 'scp', [...SCP_ARGS, `${host}:${scpPath(out)}`, join(tmp, 'lab-mini.json')], { timeoutMs: 60_000 });
      if (back.ok) res = readJson(join(tmp, 'lab-mini.json'));
      // A file from an earlier night is not tonight's.
      if (res && (res.night ?? res.date) !== key) res = null;
    }
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
  if (!res) return no(r.timedOut ? "the mini's lab ran past its limit and gave no result" : `the mini's lab gave no result (${words(r)})`);
  return maskDeep(toLabResult(res, { target, date, night: key, config, now, machine, traces }), secrets);
}

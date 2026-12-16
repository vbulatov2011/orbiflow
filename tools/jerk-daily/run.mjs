#!/usr/local/bin/node
// Orbiflow: the state of jerk, daily: the orchestrator (CONTRACT.md, "run.mjs"; README.md says how to read the page and
// run it; lib/night.mjs holds the night's rules).
//
//   node run.mjs [--date YYYY-MM-DD] [--steps store,telemetry,builds,notes,live,recheck,cells,lab,score,page,publish]
//                [--dry-run] [--no-publish] [--fixtures DIR] [--data DIR] [--config FILE] [--repo DIR] [--seed FILE]
//   node run.mjs --mini-lab [--date D] [--dry-run] [--fixtures DIR] [--data DIR] [--config FILE] [--repo DIR]
//   node run.mjs --night [--dry-run] [--data DIR] [--config FILE]
//   node run.mjs --now --device <key> [--hash <h>] [--attended] [--dry-run] [--data DIR] [--config FILE]
//   node run.mjs --approve-lab [--sha <sha>] [--yes] [--config FILE]
//
// The jobs (launchd/run-job.sh; DESIGN-v3 §3, §11; local times):
//   00:20         --mini-lab   the store, telemetry, builds, notes and cells of his day, then the headless lab on the
//                              mini (nights/<key>/lab-mini.json). Nothing on his devices.
//   01:15..04:45  --night      a device round: each device not yet run tonight, when every rule of lib/night.mjs lets
//                              it (the window, the approved commit, the attended first run, the caps, the self-test,
//                              the store, the signs of him, then the device's own gates).
//   06:05         the daily    the steps below. Its lab step reads the night's files and runs nothing on a machine.
// By hand, only on his own message: --now --device <key> is the on-demand run (every rule of the night, the signs of
// him included; outside the night's window only with --attended, which says he is there; it never counts toward the
// night); --approve-lab prints the device code he would approve, and writes labApproved only with --yes, on his word.
//
// One day, in this order (each step calls one part and writes its files atomically: a temp name in the same folder,
// then rename):
//   store      lib/store.mjs syncStore: the worker's new rows into the local store (one /api/usage read first; above
//              config.telemetry.maxReadShare of the shared daily read budget, at most config.telemetry.pagesPastShare
//              pages of them)
//   telemetry  the store's rows of the day and the 14 days before (no network), slimmed and marked attended
//              (lib/telemetry.mjs), each placed on its page (lib/pages.mjs: Orbiflow or the old page; read-only git
//              says whose build it is), the day's aggregate, the 7-day baselines (lib/baselines.mjs), and his ghosts
//              of the 7 days on Orbiflow (lib/notes.mjs ghostSummary, from the top line's count)
//   builds     every build the day's episodes ran, against its page's main (lib/builds.mjs; read-only git, one fetch a
//              run; the old page's frozen repository at most once a day)
//   notes      his voice notes about the page, joined to the telemetry (lib/notes.mjs)
//   live       which build each live copy of each page serves (lib/live.mjs)
//   recheck    the fixes of the last 14 days waiting for his look (lib/recheck.mjs), each page's from its own repository
//   cells      the cells the lab holds next (lib/lab/cells.mjs)
//   lab        the daily run: the night's lab files (nights/<day + 1>/, lib/night.mjs), copied into the day's folder,
//              and the leak check of the store since the night's first lab start (lib/score.mjs leakCheck);
//              --mini-lab: the mini's headless lab (lib/lab/index.mjs), recorded in the night's folder
//   score, page, publish
// A step that fails is written to run.log and to summary.json's `run`, and the run goes on. A step whose input step
// failed in this run gets nothing from it (never an older file of the same name); a step whose input step was not asked
// for reads that step's file from the day's folder, so `--steps score,page` re-scores a day already made. The store
// is the exception: when its sync fails or is skipped, the telemetry is still read from the store, and the page says
// how far the store reaches. A re-run whose data step fails, on a day that already has a summary without that
// failure, keeps the day's earlier summary, fix queue and history entry (nothing is re-scored or republished).
import {
  appendFileSync, existsSync, fstatSync, mkdirSync, readFileSync, readdirSync, realpathSync, renameSync, statSync, unlinkSync,
  writeFileSync,
} from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';
import { homedir } from 'node:os';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { addDays, dayBounds, dayOf, expandHome, loadConfig, pacific, zonedMs } from './lib/day.mjs';
import * as Store from './lib/store.mjs';
import * as T from './lib/telemetry.mjs';
import * as Pages from './lib/pages.mjs';
import * as Night from './lib/night.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
export const STEPS = ['store', 'telemetry', 'builds', 'notes', 'live', 'recheck', 'cells', 'lab', 'score', 'page', 'publish'];
// The steps that make a section of the page from the store, git and the notes. When one fails in a re-run of a day
// whose earlier summary did not have that failure, the earlier summary is kept.
export const DATA_STEPS = ['telemetry', 'builds', 'notes', 'live', 'recheck', 'cells'];
// --mini-lab (00:20): his day's notes become cells before the mini's lab runs them (DESIGN-v3 §3); no page.
export const MINI_LAB_STEPS = ['store', 'telemetry', 'builds', 'notes', 'cells', 'lab'];
export const MODES = ['daily', 'mini-lab', 'night', 'now', 'approve-lab'];
const MODE_FLAGS = { '--mini-lab': 'mini-lab', '--night': 'night', '--now': 'now', '--approve-lab': 'approve-lab' };
const DAY_MS = 86_400_000;
const BASELINE_DAYS = 7;   // the day judged and the six before it (lib/baselines.mjs: they agree best with the perf lens)
const RECHECK_DAYS = 14;   // lib/recheck.mjs KEEP_DAYS
const NOTE_PAD_MS = 15 * 60_000;   // a note's window reaches 6 min back and 1 min on: episodes on either side of the day

export const USAGE = `Orbiflow: the state of jerk, daily: telemetry + his notes -> scores for his five devices, a page and a fix
queue; at night, the lab on the mini and on his devices.

  node run.mjs [--date YYYY-MM-DD] [--steps ${STEPS.join(',')}]
               [--dry-run] [--no-publish] [--fixtures DIR] [--data DIR] [--config FILE] [--repo DIR] [--seed FILE]
  node run.mjs --mini-lab [--date D] [--dry-run] [--fixtures DIR] [--data DIR] [--config FILE] [--repo DIR]
  node run.mjs --night [--dry-run] [--data DIR] [--config FILE]
  node run.mjs --now --device KEY [--hash H] [--attended] [--dry-run] [--data DIR] [--config FILE]
  node run.mjs --approve-lab [--sha SHA] [--yes] [--config FILE]

  (no mode)       the daily run (06:05): his day, every step; its lab step reads the night's files.
  --date D        his day D (03:00 to 03:00 Pacific). Default: yesterday's day before 12:00, else today's day so far.
                  With --mini-lab: the day whose cells the night runs (default: the day before the night's key).
  --steps LIST    run only these steps; the others' files are read from the day's folder (leave out store and the
                  telemetry worker is not asked).
  --mini-lab      the 00:20 job: ${MINI_LAB_STEPS.join(', ')} (the mini's headless lab, into nights/<key>/).
  --night         a device round (01:15 to 04:45): refused outside 01:00-05:30, and each device by the rules of
                  lib/night.mjs (the approved commit, its attended first run, the caps, the self-test, the store,
                  any sign of him, its own gates). A held run.lock: nothing done, exit 0.
  --now           the on-demand run of one device (--device m5, pixel9 or pixel10), only on his own message: every
                  rule of the night, a hand action on any of his devices in the last 15 minutes included; outside
                  01:00-05:30 only with --attended. It never counts toward the night.
  --device KEY    the device of --now.
  --hash H        --now: open this address (cleaned of its private keys) instead of the night's cells.
  --attended      --now: he has said, in his own message, that he is there. A device's first run needs it; a run
                  that passes writes attended/<device>.json, after which the night may run it.
  --approve-lab   print the device code (git diff) from the approved commit (labApproved in the private file, or
                  nothing) to origin/main, or to --sha; write nothing.
  --sha SHA       --approve-lab: the commit to compare to and approve (default origin/main as last fetched).
  --yes           --approve-lab: write that commit as labApproved, on his word only.
  --dry-run       never publish, never touch a machine or device, never write outside the data root (no git fetch);
                  --night and --now: read every rule and say what would start, writing nothing.
  --no-publish    the daily run: everything but the publish step.
  --fixtures DIR  read raw telemetry (raw-telemetry.json), notes (raw-notes.json), lab results (lab-<target>.json)
                  and, when there, git-history.json from DIR instead of the network, recent_checkins, the machines
                  and git. Implies --dry-run; the data root defaults to <data root>/fixture-runs.
  --data DIR      the data root (default: config.json's "data").
  --config FILE   another config.json.
  --repo DIR      the git checkout to read the headline page's builds from (default: config.json's
                  app.pages.orbiflow.repo, the jobs' own clone). The device code is always this checkout's.
  --seed FILE     first import a saved export (JSONL of raw rows, or the export's JSON) into the store: no network.
`;

export class UsageError extends Error {}
class Skip extends Error {}

// ------------------------------------------------------------------------------------------------ flags and dates
function validDate(s) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const d = new Date(`${s}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
}

export function parseArgs(argv) {
  const o = { mode: 'daily', date: null, steps: null, dryRun: false, noPublish: false, fixtures: null, data: null,
    config: null, repo: null, seed: null, device: null, hash: null, attended: false, yes: false, sha: null, help: false };
  const modes = [];
  for (let i = 0; i < argv.length; i++) {
    let a = argv[i];
    let val = null;
    const eq = a.indexOf('=');
    if (a.startsWith('--') && eq > 0) { val = a.slice(eq + 1); a = a.slice(0, eq); }
    const need = () => {
      if (val !== null) return val;
      const v = argv[++i];
      if (v === undefined || v.startsWith('--')) throw new UsageError(`${a} needs a value`);
      return v;
    };
    const flag = () => {
      if (val !== null) throw new UsageError(`${a} takes no value`);
      return true;
    };
    switch (a) {
      case '--date': o.date = need(); break;
      case '--steps': o.steps = need().split(',').map(s => s.trim()).filter(Boolean); break;
      case '--mini-lab': case '--night': case '--now': case '--approve-lab': flag(); modes.push(a); break;
      case '--device': o.device = need(); break;
      case '--hash': o.hash = need(); break;
      case '--attended': o.attended = flag(); break;
      case '--yes': o.yes = flag(); break;
      case '--sha': o.sha = need(); break;
      case '--devices-only': case '--if-idle':
        throw new UsageError(`${a} is gone: the device runs are the night's (--night, 01:15 to 04:45, from launchd/run-job.sh) and on demand (--now --device <key>)`);
      case '--dry-run': o.dryRun = flag(); break;
      case '--no-publish': o.noPublish = flag(); break;
      case '--fixtures': o.fixtures = need(); break;
      case '--data': o.data = need(); break;
      case '--config': o.config = need(); break;
      case '--repo': o.repo = need(); break;
      case '--seed': o.seed = need(); break;
      case '-h': case '--help': o.help = true; break;
      default: throw new UsageError(`unknown argument ${argv[i]}`);
    }
  }
  if (modes.length > 1) throw new UsageError(`one mode at a time: ${modes.join(' and ')}`);
  if (modes.length) o.mode = MODE_FLAGS[modes[0]];
  if (o.date !== null && !validDate(o.date)) throw new UsageError(`--date wants YYYY-MM-DD, got ${o.date}`);
  if (o.steps) {
    const bad = o.steps.filter(s => !STEPS.includes(s));
    if (bad.length) throw new UsageError(`unknown step ${bad.join(', ')}; the steps are ${STEPS.join(',')}`);
    if (!o.steps.length) throw new UsageError('--steps names no step');
  }
  const not = (cond, why) => { if (cond) throw new UsageError(why); };
  const mode = `--${o.mode}`;
  if (o.mode !== 'now') {
    not(o.device !== null, '--device goes with --now');
    not(o.hash !== null, '--hash goes with --now');
    not(o.attended, '--attended goes with --now');
  }
  if (o.mode !== 'approve-lab') {
    not(o.yes, '--yes goes with --approve-lab');
    not(o.sha !== null, '--sha goes with --approve-lab');
  }
  if (o.mode === 'now') {
    not(!o.device, `--now needs --device <key> (${Night.NOW_DEVICES.join(', ')})`);
    not(!/^[a-z][a-z0-9]*$/.test(o.device), `--device wants a device key (${Night.NOW_DEVICES.join(', ')}), got ${o.device}`);
    not(o.hash !== null && !String(o.hash).replace(/^#/, '').trim(), '--hash wants an address');
  }
  if (o.sha !== null) not(!/^[0-9a-f]{7,40}$/i.test(o.sha), `--sha wants a commit id, got ${o.sha}`);
  if (o.mode !== 'daily') {
    not(o.steps, `${mode} picks its own steps: leave out --steps`);
    not(o.seed, `${mode} takes no --seed: seed the store with a daily run`);
    not(o.noPublish, `--no-publish is for the daily run: ${mode} publishes nothing`);
  }
  if (['night', 'now', 'approve-lab'].includes(o.mode)) {
    not(o.date, `${mode} takes no --date: ${o.mode === 'approve-lab' ? 'it reads no day' : 'it runs now'}`);
    not(o.fixtures, `${mode} reads no fixtures: it is the device code`);
    not(o.repo, `${mode} takes no --repo: the device code is always the checkout run.mjs is in`);
  }
  if (o.mode === 'approve-lab') {
    not(o.dryRun, '--approve-lab writes only with --yes: it takes no --dry-run');
    not(o.data, '--approve-lab writes no data: it takes no --data');
  }
  return o;
}

// CONTRACT: yesterday's day if run before 12:00 (Pacific), else today's day so far. "Yesterday" is the day before his
// current day, so a run at 02:00, when his day has not ended, reports the day before that one: the last full day.
export function defaultDate(nowMs, config) {
  const hour = Number(pacific(nowMs, config).slice(11, 13));
  const today = dayOf(nowMs, config);
  return hour < 12 ? addDays(today, -1) : today;
}

// ------------------------------------------------------------------------------------------------ files
let tmpCount = 0;
export function writeAtomic(file, text) {
  mkdirSync(dirname(file), { recursive: true });
  const tmp = join(dirname(file), `.${basename(file)}.${process.pid}.${++tmpCount}.tmp`);
  try {
    writeFileSync(tmp, text);
    renameSync(tmp, file);
  } catch (e) {
    try { unlinkSync(tmp); } catch { /* never made */ }
    throw e;
  }
}

const json = obj => `${JSON.stringify(obj, null, 1)}\n`;

// null when the file is not there; a file that is there but does not parse throws (a broken history.json must stop the
// score step, not be replaced by one day).
export function readJson(file) {
  let text;
  try {
    text = readFileSync(file, 'utf8');
  } catch (e) {
    if (e.code === 'ENOENT') return null;
    throw e;
  }
  try {
    return JSON.parse(text);
  } catch (e) {
    throw new Error(`${home(file)} does not parse: ${e.message}`);
  }
}

function readJsonl(file) {
  if (!existsSync(file)) return [];
  return T.fromJsonl(readFileSync(file, 'utf8')).filter(T.isUserEpisode);
}

// The day's lab results, by target: {<devKey>: LabResult}.
export function readLabs(dayDir, config) {
  const labs = {};
  for (const d of config.devices ?? []) {
    const lab = readJson(join(dayDir, `lab-${d.key}.json`));
    if (lab) labs[d.key] = lab;
  }
  return labs;
}

function home(text) {
  const h = homedir();
  return h && h !== '/' ? String(text).split(h).join('~') : String(text);
}

function clean(e) {
  const msg = String(e?.message ?? e).split('\n')[0];
  return home(msg).slice(0, 400);
}

function sameFile(fd, path) {
  try {
    const a = fstatSync(fd);
    const b = statSync(path);
    return a.dev === b.dev && a.ino === b.ino;
  } catch {
    return false;
  }
}

function alive(pid) {
  try {
    process.kill(pid, 0);
    return true;
  } catch (e) {
    return e.code === 'EPERM';
  }
}

// One run at a time per data root (two publishes at once would race on the space's base version, and two syncs on the
// store's cursor). A lock whose process is gone is taken over.
function takeLock(dataRoot) {
  const file = join(dataRoot, 'run.lock');
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      writeFileSync(file, `${JSON.stringify({ pid: process.pid, startedAt: new Date().toISOString() })}\n`, { flag: 'wx' });
      return () => { try { unlinkSync(file); } catch { /* already gone */ } };
    } catch (e) {
      if (e.code !== 'EEXIST') throw e;
      let held = null;
      try { held = JSON.parse(readFileSync(file, 'utf8')); } catch { /* half written: treat as stale */ }
      if (held?.pid && held.pid !== process.pid && alive(held.pid)) return null;
      try { unlinkSync(file); } catch { /* raced */ }
    }
  }
  return null;
}

const pct = share => `${Math.round(share * 1000) / 10}%`;

// ------------------------------------------------------------------------------------------------ fixtures
// A fetchImpl that answers the telemetry export from DIR/raw-telemetry.json (the export's own envelope, or a bare array
// of rows): rows with bucketFrom <= ts < bucketTo, newest first, by limit (and offset, for older callers), like the
// worker. /api/usage answers a paid daily target and monthly allowance. /api/health answers 404.
export function fixtureFetch(dir) {
  const body = JSON.parse(readFileSync(join(dir, 'raw-telemetry.json'), 'utf8'));
  const rows = Array.isArray(body) ? body : (body.episodes ?? []);
  return async function fetchFixture(url) {
    const u = new URL(String(url));
    if (u.pathname.endsWith('/api/usage')) {
      return Response.json({ plan: 'paid', today: { rowsRead: 0 },
        limits: { rowsReadDaily: 833_333_333 }, limitsMonthly: { rowsRead: 25_000_000_000 } });
    }
    if (!u.pathname.endsWith('/api/export')) {
      return new Response(JSON.stringify({ error: 'not found' }), { status: 404, headers: { 'content-type': 'application/json' } });
    }
    const num = (k, d) => {
      const v = u.searchParams.get(k);
      return v === null || v === '' ? d : Number(v);
    };
    const from = num('bucketFrom', -Infinity);
    const to = num('bucketTo', Infinity);
    const offset = num('offset', 0);
    const limit = num('limit', 1000);
    const hits = rows.filter(r => r.ts >= from && r.ts < to).sort((a, b) => (b.ts - a.ts) || (Number(b.id) - Number(a.id)));
    const page = {
      exportedAt: Date.now(), total: hits.length,
      filters: { window: u.searchParams.get('window'), bucketFrom: Number.isFinite(from) ? from : null, bucketTo: Number.isFinite(to) ? to : null },
      episodes: hits.slice(offset, offset + limit),
    };
    return new Response(JSON.stringify(page), { status: 200, headers: { 'content-type': 'application/json' } });
  };
}

// DIR/raw-notes.json: RawNote[] ({id, ts, pt, text}, as readNotes returns them), kept to the day like readNotes does.
export function readFixtureNotes(dir, date, config) {
  const body = JSON.parse(readFileSync(join(dir, 'raw-notes.json'), 'utf8'));
  const notes = Array.isArray(body) ? body : (body.notes ?? []);
  const { fromMs, toMs } = dayBounds(date, config);
  return notes.filter(n => n.ts >= fromMs && n.ts < toMs)
    .map(n => ({ id: n.id, ts: n.ts, pt: n.pt ?? pacific(n.ts, config), text: n.text }));
}

// ------------------------------------------------------------------------------------------------ fix-queue.md
function fenceFor(text) {
  const runs = String(text).match(/`+/g) ?? [];
  return '`'.repeat(Math.max(2, ...runs.map(r => r.length)) + 1);
}

export function fixQueueMarkdown(date, items, config) {
  const label = k => (config.devices ?? []).find(d => d.key === k)?.label ?? k ?? 'no one device';
  const out = [`# Fix queue, ${date}`, '',
    `${config.app?.name ?? 'The page'}, his day ${date}: most important first. Each prompt is ready to paste into an agent session.`, ''];
  if (!items?.length) {
    out.push('The queue is empty for this day.', '');
    return out.join('\n');
  }
  items.forEach((it, i) => {
    out.push(`## ${it.rank ?? i + 1}. ${String(it.title ?? 'untitled').replace(/\s+/g, ' ').trim()}`, '');
    out.push(`- Device: ${label(it.devKey)}`);
    if (it.view) out.push(`- View: ${it.view}`);
    const ev = it.evidence;
    if (Array.isArray(ev)) {
      out.push('- Evidence:');
      for (const e of ev) out.push(`  - ${typeof e === 'string' ? e : JSON.stringify(e)}`);
    } else if (ev && typeof ev === 'object') {
      out.push(`- Evidence: \`${JSON.stringify(ev)}\``);
    } else if (ev) {
      out.push(`- Evidence: ${ev}`);
    }
    out.push('');
    if (it.prompt) {
      const fence = fenceFor(it.prompt);
      out.push(`${fence}text`, String(it.prompt).trimEnd(), fence, '');
    }
  });
  return out.join('\n');
}

// ------------------------------------------------------------------------------------------------ parts
// The pages' re-check queues as one: a note answered on two pages is kept once, its first page's (Orbiflow's) item;
// waiting first, the longest waiting first, then reopened, then re-seen (lib/recheck.mjs's order); stats added up.
export function mergeQueues(queues) {
  const seen = new Set();
  const items = [];
  for (const q of queues) for (const it of q ?? []) if (!seen.has(it.noteId)) { seen.add(it.noteId); items.push(it); }
  const ORDER = { waiting: 0, reopened: 1, 're-seen': 2 };
  items.sort((a, b) => (ORDER[a.status] ?? 3) - (ORDER[b.status] ?? 3)
    || (a.status === 'waiting' ? (a.liveTs ?? Infinity) - (b.liveTs ?? Infinity) || a.noteTs - b.noteTs
      : a.status === 're-seen' ? b.reSeenTs - a.reSeenTs : a.noteTs - b.noteTs));
  const stats = {};
  const add = (into, from) => {
    for (const [k, v] of Object.entries(from ?? {})) {
      if (typeof v === 'number') into[k] = (into[k] ?? 0) + v;
      else if (Array.isArray(v)) into[k] = [...(into[k] ?? []), ...v];
      else if (v && typeof v === 'object') add((into[k] ??= {}), v);
    }
  };
  for (const q of queues) add(stats, q?.stats);
  stats.items = items.length;
  for (const k of ['waiting', 'reopened', 're-seen']) stats[k] = items.filter(it => it.status === k).length;
  stats['not-live'] = items.filter(it => it.status === 'waiting' && it.liveTs == null).length;
  stats.unseeable = items.filter(it => it.seeable === false).length;
  return Object.defineProperty(items, 'stats', { value: stats, enumerable: false });
}

async function part(name) {
  const file = join(HERE, 'lib', `${name}.mjs`);
  if (!existsSync(file)) throw new Error(`lib/${name}.mjs is not there yet`);
  return import(pathToFileURL(file).href);
}

// ------------------------------------------------------------------------------------------------ the store's sync
// <data root>/sync.json: when the store was last asked to sync and how it went (a night round reads it so as to sync
// once a round at most, lib/night.mjs nightSyncDue; the cursor only knows good syncs).
function readSyncState(dataRoot) {
  try { return readJson(join(dataRoot, 'sync.json')) ?? {}; } catch { return {}; }
}
function writeSyncState(dataRoot, state) {
  try { writeAtomic(join(dataRoot, 'sync.json'), json(state)); } catch { /* the state is a convenience */ }
}

// A lab result v3 made: a night's (it carries `night`) or an on-demand run's (`onDemand`). v2's results, copied into
// the day folders at the cutover, carry neither (review F1).
const isV3Lab = (l) => Boolean(l?.night) || l?.onDemand === true;

// The store holds the day [fromMs, until) in full when its last good sync came after `until` (rows reach the worker
// seconds after their episode ends; each sync asks again for the 15 minutes before its newest row). A store seeded from
// a saved export and never synced reaches its newest row.
function storeReaches(config) {
  const c = Store.readCursor(config);
  if (Number.isFinite(Number(c?.syncedAt)) && c.syncedAt !== null) return Number(c.syncedAt);
  return Number.isFinite(Number(c?.lastTs)) && c?.lastTs !== null ? Number(c.lastTs) : null;
}

/**
 * One sync of the store, recorded in sync.json: {status: 'ok'|'skipped'|'failed', detail, result}. `sinceMs`: the
 * oldest row the run needs (the store backfills to it when it is not complete from there).
 */
async function syncOnce(env, { sinceMs, say }) {
  const { config, dataRoot, now } = env;
  const at = now();
  const state = readSyncState(dataRoot);
  try {
    const res = await Store.syncStore({ config, fetchImpl: env.fetchImpl, now, sinceMs, log: say, maxPages: Number(config.telemetry?.maxPagesPerSync) || 60 });
    const read = res.readShare === null ? 'read budget unknown' : `read budget at ${pct(res.readShare)}`;
    const record = {
      at, fetched: res.fetched, pages: res.pages, skipped: res.skipped, readShare: res.readShare,
      newestTs: res.cursorTs, coveredFrom: res.coveredFrom, syncedAt: storeReaches(config), budgetSource: res.budget?.source ?? null,
    };
    writeSyncState(dataRoot, { ...state, lastAttemptAt: at, lastOkAt: res.skipped ? state.lastOkAt ?? null : at, lastError: null, last: record });
    if (res.skipped) {
      const reason = res.readShare === null ? res.skipped
        : `${res.skipped}, over the limit of ${pct(Number(config.telemetry?.maxReadShare ?? Store.DEFAULT_MAX_READ_SHARE))}`;
      const progress = res.pages
        ? `stopped after ${res.pages} ${res.pages === 1 ? 'page' : 'pages'} (${res.fetched} new rows), with more to fetch`
        : 'nothing fetched';
      return { status: 'skipped', detail: `${reason}: ${progress}`, record };
    }
    return { status: 'ok', detail: `${res.fetched} new rows in ${res.pages} ${res.pages === 1 ? 'page' : 'pages'}; ${read}`, record };
  } catch (e) {
    const error = clean(e);
    writeSyncState(dataRoot, { ...state, lastAttemptAt: at, lastError: error });
    return { status: 'failed', detail: error, record: { at, error, syncedAt: storeReaches(config) } };
  }
}

// ------------------------------------------------------------------------------------------------ the cells' list
// <data root>/cells.json is the standing list: {date, cells, seed}. `seed` ({date, from, cells}) is a one-off list
// merged into that date's pick (coverage.md §5.2's top 24 on Fri 11 Dec 2026); from there the morning reselection
// carries each cell until its third clean night (lib/lab/cells.mjs).
function previousCells(dataRoot, date) {
  const prev = readJson(join(dataRoot, 'days', addDays(date, -1), 'cells.json'));
  const list = Array.isArray(prev) ? prev : prev?.cells;
  if (Array.isArray(list)) return list;
  const root = readJson(join(dataRoot, 'cells.json'));
  return root && root.date < date && Array.isArray(root.cells) ? root.cells : [];
}

function withSeed(picked, root, date) {
  const seed = root?.seed;
  if (!seed || seed.date !== date || !Array.isArray(seed.cells)) return picked;
  const have = new Set(picked.map(c => c.cell));
  const more = seed.cells.filter(c => c?.cell && !have.has(c.cell)).map(c => ({ ...c, carried: true, seeded: true,
    why: c.why ?? `seeded from ${seed.from ?? 'the coverage lens'}` }));
  return [...picked, ...more];
}

// ------------------------------------------------------------------------------------------------ one day
/**
 * Runs the steps of one day. mode: 'daily' (06:05: the page; its lab step reads the night's files) or 'mini-lab'
 * (00:20: the data steps and cells of his day, then the mini's lab into the night's folder). Returns {run, summary}.
 */
async function runDay(env, { date, steps, mode }) {
  const { config, fixtures, dryRun, dataRoot, deps, now } = env;
  const say = env.sayFor(date);
  const dayDir = join(dataRoot, 'days', date);
  const { fromMs, toMs } = dayBounds(date, config);
  const today = dayOf(now(), config);
  const asOf = Math.min(now(), toMs);   // a past day is judged as of its end (the re-check queue, the commits)
  const t0 = now();
  const run = {
    startedAt: new Date(t0).toISOString(), finishedAt: null, date, mode, dryRun, fixtures: Boolean(fixtures),
    steps: {}, failures: [], publish: null, store: null,
  };
  const ctx = {};
  const ran = name => name in run.steps;
  const ok = name => run.steps[name]?.status === 'ok';
  const failed = name => run.steps[name]?.status === 'failed';

  async function step(name, fn) {
    const start = now();
    const secs = () => Math.round((now() - start) / 100) / 10;
    try {
      const detail = await fn();
      run.steps[name] = { status: 'ok', seconds: secs(), detail: detail ?? '' };
      say(`${name} ok (${secs()} s)${detail ? `: ${detail}` : ''}`);
    } catch (e) {
      if (e instanceof Skip) {
        run.steps[name] = { status: 'skipped', seconds: secs(), detail: e.message };
        say(`${name} skipped: ${e.message}`);
        return;
      }
      const error = clean(e);
      run.steps[name] = { status: 'failed', seconds: secs(), error };
      run.failures = run.failures.filter(f => f.step !== name);
      run.failures.push({ step: name, error });
      say(`${name} FAILED (${secs()} s): ${error}`);
      const frames = String(e?.stack ?? '').split('\n').slice(1, 6).map(l => `    ${home(l.trim())}`);
      if (frames.length) env.emit(frames.join('\n'));
    }
  }

  // The episodes of the 14 days before the day to 15 minutes after it, slimmed and marked attended in one pass, so a
  // session's hand action at 02:58 makes its 03:01 episode attended. From the store; days the store does not hold are
  // read from their telemetry.jsonl (a day made before the store existed).
  function window() {
    if (ctx.window) return ctx.window;
    const from = fromMs - RECHECK_DAYS * DAY_MS, to = toMs + NOTE_PAD_MS;
    let eps = [];
    try {
      eps = Store.readRange({ config, fromMs: from, toMs: to, map: r => T.slim(r, config) });
    } catch (e) {
      if (!/not set/.test(String(e?.message))) throw e;
    }
    if (!eps.length) {
      for (let d = dayOf(from, config); d <= date; d = addDays(d, 1)) eps.push(...readJsonl(join(dataRoot, 'days', d, 'telemetry.jsonl')));
      eps = eps.filter(e => Number.isFinite(e?.ts) && e.ts >= from && e.ts < to);
      for (const e of eps) delete e.attended;
    }
    // Filter only the daily window. The separate leak check needs all
    // stored rows so it can still report an unexpected lab upload.
    eps = eps.filter(T.isUserEpisode);
    T.annotateAttended(eps, config);
    ctx.window = eps;
    return eps;
  }
  const between = (a, b) => window().filter(e => e.ts >= a && e.ts < b);
  // Each episode of the window on its page (lib/pages.mjs pageOfEpisode), once: read-only git says which page's
  // repository each build is a commit of (one cat-file per repository; none in a fixture run without git). A
  // repository that cannot answer leaves its builds to the rules that need no git, and says so.
  async function paged() {
    const eps = window();
    if (ctx.paged) return eps;
    let owners = null;
    const warnings = [];
    if (!env.noGit && Pages.splitOf(config) === 'page') {
      const B = await part('builds');
      const res = await Pages.buildOwners({ config, builds: new Set(eps.map(e => e.build).filter(Boolean)), spawnImpl: env.gitSpawn, resolveIdsImpl: B.resolveIds });
      owners = res.owners;
      warnings.push(...res.warnings);
    }
    Pages.classifyEpisodes(eps, config, owners);
    ctx.paged = { warnings };
    return eps;
  }
  // A step's answer: this run's when it ran (null when it failed), else the day's file.
  const input = (name, fromCtx, file, pick = x => x) => {
    if (ran(name)) return ok(name) ? fromCtx() : null;
    const j = readJson(join(dayDir, file));
    return j == null ? null : pick(j);
  };
  const labSpawn = deps.labSpawnImpl;
  const runLabFn = deps.runLab;

  const BODY = {
    async store() {
      const res = await syncOnce(env, { sinceMs: fromMs - BASELINE_DAYS * DAY_MS, say });
      run.store = res.record;
      if (res.status === 'failed') throw new Error(`${res.detail}${reachWords(res.record.syncedAt)}`);
      if (res.status === 'skipped') {
        const reach = res.record.syncedAt;
        if (!(Number.isFinite(reach) && reach >= asOf - NOTE_PAD_MS)) throw new Error(`${res.detail}${reachWords(reach)}`);
        throw new Skip(`${res.detail}; the store already holds the day`);
      }
      return res.detail;
    },

    async telemetry() {
      const eps = await paged();
      const day = eps.filter(e => e.ts >= fromMs && e.ts < toMs);
      // the other pages' rows show while that page was used on the device in the 7 days to the day's end
      const agg = T.aggregate(day, config, { date, recent: eps.filter(e => e.ts >= toMs - BASELINE_DAYS * DAY_MS && e.ts < toMs) });
      say(`${Pages.censusWords(agg.pages?.census)}${ctx.paged.warnings.length ? ` (${ctx.paged.warnings.join('; ')})` : ''}`);
      const B = await part('baselines');
      const baselines = B.computeBaselines(between(fromMs - (BASELINE_DAYS - 1) * DAY_MS, toMs), config);
      // ghosts beside skips (DESIGN-v3 §7): his use of the headline page in the 7 days to the day's end, from the top
      // line's "N ghosts" differenced within each session
      const N = await part('notes');
      const ghosts = N.ghostSummary(between(fromMs - (BASELINE_DAYS - 1) * DAY_MS, toMs), config, { pageKey: Pages.primaryPage(config).key });
      writeAtomic(join(dayDir, 'telemetry.jsonl'), T.toJsonl(day));
      writeAtomic(join(dayDir, 'agg.json'), json(agg));
      writeAtomic(join(dayDir, 'baselines.json'), json({ date, days: BASELINE_DAYS, baselines }));
      writeAtomic(join(dayDir, 'ghosts.json'), json({ date, days: BASELINE_DAYS, page: Pages.primaryPage(config).key, ghosts }));
      ctx.day = day;
      ctx.agg = agg;
      ctx.baselines = baselines;
      ctx.ghosts = ghosts;
      const theirs = day.filter(e => e.devKey && e.devKey !== 'other');
      const att = theirs.filter(e => e.attended).length;
      const reach = storeReaches(config);
      const through = Number.isFinite(reach) && reach < toMs ? `; the store reaches ${pacific(reach, config)}` : '';
      return `${day.length} episodes, ${theirs.length} from the five devices (${att} attended)${through}`;
    },

    async builds() {
      if (env.noGit) throw new Skip(env.noGit);
      const B = await part('builds');
      const day = ran('telemetry') ? (ctx.day ?? []) : readJsonl(join(dayDir, 'telemetry.jsonl'));
      const ids = [...new Set(day.map(e => e.build).filter(b => b && b !== 'unknown'))];
      const resolved = await B.resolveBuilds({ config, builds: ids, spawnImpl: env.gitSpawn, fetch: env.gitFetch });
      const head = resolved.head ?? await B.mainHead({ config, spawnImpl: env.gitSpawn, fetch: env.gitFetch });
      const warnings = [...(resolved.warnings ?? [])];
      // How far behind each build was when he used it (the newest build live then, DESIGN-v2 §1), not at the day's end;
      // a table score.mjs reads without git. Live = the copies he opens (Pages, spacesheep), not a local build.
      const inUse = typeof B.inUseTable === 'function' ? B.inUseTable({
        resolved, episodes: day, staleHours: config.score?.staleHours ?? 2, devKeys: config.devices.map(d => d.key),
        isLive: e => typeof T.hostClass === 'function' ? T.hostClass(e) !== 'other' : true,
      }) : null;
      writeAtomic(join(dayDir, 'builds.json'), json({ date, asOf: new Date(now()).toISOString(), head, otherHeads: resolved.otherHeads ?? {}, resolved, warnings, inUse }));
      ctx.builds = resolved;
      ctx.head = head;
      ctx.inUse = inUse;
      const vals = Object.values(resolved);
      const mine = vals.filter(b => !b.repoName);
      const off = mine.filter(b => b.known && !b.onMain && b.state !== 'rebased').length;
      const unknown = mine.filter(b => !b.known).length;
      const others = {};
      for (const b of vals) if (b.repoName) others[b.repoName] = (others[b.repoName] ?? 0) + 1;
      const otherWords = Object.entries(others).map(([name, n]) => `, ${n} of ${name}`).join('');
      return `${vals.length} builds: ${mine.filter(b => b.onMain).length} on main, ${mine.filter(b => b.state === 'rebased').length} rebased, ${off} off main${otherWords}, ${unknown} unknown to git; main ${head.short}${warnings.length ? ` (${warnings[0]})` : ''}`;
    },

    async notes() {
      await paged();
      const N = await part('notes');
      const raw = fixtures
        ? readFixtureNotes(fixtures, date, config)
        : await N.readNotes({ date, config, spawnImpl: deps.notesSpawnImpl });
      const { typedReports } = await part('typed-reports');
      const requests = await requestsText();
      const typed = typedReports(requests, date, config);
      if (requests == null && !fixtures && !env.noGit) typed.warnings.push('Could not read REQUESTS.md for typed reports');
      const builds = input('builds', () => ctx.builds, 'builds.json', j => j.resolved);
      const baselines = ran('telemetry') ? (ok('telemetry') ? ctx.baselines : null) : readJson(join(dayDir, 'baselines.json'))?.baselines ?? null;
      const notes = await N.joinNotesFull({
        notes: raw.concat(typed.notes), episodes: between(fromMs - NOTE_PAD_MS, toMs + NOTE_PAD_MS),
        history: between(fromMs - (BASELINE_DAYS - 1) * DAY_MS, toMs), config, spawnImpl: env.gitSpawn,
        builds: builds ?? (env.noGit ? {} : undefined), baselines: baselines ?? undefined, fetch: false,
        // where the store stops: a note after it is not judged yet, never "no telemetry" (review F2)
        reach: storeReaches(config),
      });
      const warnings = [...(raw.warnings ?? []), ...typed.warnings, ...(notes.warnings ?? [])].map(home);
      // Only the notes about the page are kept: his other notes of the day stay out of the data root.
      writeAtomic(join(dayDir, 'notes.json'), json({ date, clips: raw.length, notes, warnings }));
      ctx.notes = notes;
      // A ui, math or feature note is 'no' by design (no instrument looks for those): only jerk and visual count here.
      const missed = notes.filter(n => (n.category === 'jerk' || n.category === 'visual') && n.caught === 'no').length;
      const added = typed.notes.length ? `, ${typed.notes.length} typed` : '';
      return `${raw.length} clips${added}, ${notes.length} about the page, ${missed} jerk or visual complaints the instruments missed` +
        (typed.warnings.length ? ' · ' + typed.warnings.join(' · ') : '');
    },

    async live() {
      if (env.noGit) throw new Skip(env.noGit);
      if (fixtures) throw new Skip('a fixture run reads no live copy');
      if (date < addDays(today, -1)) throw new Skip(`a past day: the live copies are read for today and yesterday only`);
      const Live = await part('live');
      const builds = input('builds', () => ctx.builds, 'builds.json', j => j.resolved);
      const copies = await Live.liveCopies({ config, fetchImpl: env.httpFetch, spawnImpl: env.gitSpawn, builds: builds ?? null, fetch: env.gitFetch });
      writeAtomic(join(dayDir, 'live.json'), json({ date, readAt: new Date(now()).toISOString(), copies }));
      ctx.live = copies;
      return copies.map(c => Live.liveWords(c)).join('; ');
    },

    async recheck() {
      if (env.noGit) throw new Skip(env.noGit);
      await paged();
      const R = await part('recheck');
      const notes = [];
      for (let d = addDays(date, 1 - RECHECK_DAYS); d < date; d = addDays(d, 1)) notes.push(...(readJson(join(dataRoot, 'days', d, 'notes.json'))?.notes ?? []));
      const todays = input('notes', () => ctx.notes, 'notes.json', j => j.notes);
      if (todays) notes.push(...todays);
      // One queue per page, each from its own repository's commits (Orbiflow's, then the frozen old page's: a fix made
      // there before the freeze still waits for his look there) and that page's own episodes (all of them with
      // app.split 'one'), its links on that page's own address; merged.
      const episodes = between(asOf - RECHECK_DAYS * DAY_MS, asOf + 1);
      const queues = [];
      const typedIds = new Set(todays?.filter(n => n.source === 'typed').map(n => n.id));
      let typedChanges = [];
      for (const page of Pages.pagesOf(config)) {
        const own = Pages.splitOf(config) === 'page' ? episodes.filter(e => e.pageKey === page.key) : episodes;
        const q = await R.recheckQueue({ config: Pages.pageView(config, page.key), notes, episodes: own, spawnImpl: env.gitSpawn, now: asOf, fetch: env.gitFetch });
        for (const it of q) it.page = page.key;
        if (page.key === 'orbiflow') typedChanges = q.typedChanges.filter(c => typedIds.has(c.noteId));
        queues.push(q);
      }
      const items = mergeQueues(queues);
      const stats = items.stats ?? null;
      ctx.recheck = { date, asOf: new Date(asOf).toISOString(), items, stats, ...(typedChanges.length && { typedChanges }) };
      writeAtomic(join(dayDir, 'recheck.json'), json(ctx.recheck));
      const live = items.filter(r => r.status === 'waiting' && r.liveTs != null && r.seeable !== false).length;
      const s = stats ?? {};
      return `${s.notes ?? notes.length} notes of ${RECHECK_DAYS} days, ${s.withFix ?? '?'} answered by a commit on main; queue ${items.length}: ${live} waiting (live), ${s['not-live'] ?? 0} not live yet, ${s.unseeable ?? 0} cannot be re-seen, ${s['re-seen'] ?? 0} re-seen, ${s.reopened ?? 0} reopened; ${s.unplaceable?.notes ?? 0} left out`;
    },

    async cells() {
      const C = await import('./lib/lab/cells.mjs');
      const day = ctx.day ?? (ran('telemetry') ? [] : (await paged(), between(fromMs, toMs)));
      const notes = input('notes', () => ctx.notes, 'notes.json', j => j.notes) ?? [];
      const picked = C.pickCells({ episodes: day, notes, previous: previousCells(dataRoot, date), config, date });
      const root = readJson(join(dataRoot, 'cells.json'));
      const cells = withSeed(picked, root, date);
      // Play at x4 (DESIGN-v3 §6): (b) the views his notes named, on their stored address, and (a) the views he used most
      // in the 7 days to the day's end, each on its own longest address. The mini plays every one, the laptop and the
      // phones their own part (lib/lab/cells.mjs playCellsFor), read back from this file by the night.
      await paged();
      const week = between(toMs - C.USED_DAYS * DAY_MS, toMs + NOTE_PAD_MS);
      const play = C.playCells({ episodes: week, notes, config, date, toMs });
      writeAtomic(join(dayDir, 'cells.json'), json({ date, cells, play }));
      if (!dryRun && (!root?.date || date >= root.date)) writeAtomic(join(dataRoot, 'cells.json'), json({ ...(root ?? {}), date, cells, play }));
      ctx.cells = cells;
      ctx.play = play;
      const hot = cells.filter(c => c.hot).length, noted = cells.filter(c => c.noted).length;
      const left = play.left?.length ? `, ${play.left.length} named ${play.left.length === 1 ? 'note' : 'notes'} without an address` : '';
      return `${cells.length} cells (${hot} hot, ${noted} with notes, ${cells.filter(c => c.carried).length} carried); Play at x4: ${play.named.length} named, ${play.used.length} most used${left}`;
    },

    async lab() {
      const L = await import('./lib/lab/index.mjs');
      if (mode === 'mini-lab') return miniLab(L);
      // The daily run (06:05) runs nothing on a machine: each target's result is the night's after his day (keyed
      // date + 1), else his day's newest on-demand run that reached it, else what the day's folder holds (a
      // measurement made before, or a hold written for the day), else the night's words for the gap.
      const key = addDays(date, 1);
      const night = Night.nightOfDay(dataRoot, date);
      const fromNight = fixtures ? {} : Night.nightLabs(dataRoot, date, config);
      const labs = readLabs(dayDir, config);
      const said = [];
      for (const target of L.labTargets(config)) {
        const have = labs[target];
        const machine = L.labelOf(target, config);
        let result;
        if (fixtures) {
          result = readJson(join(fixtures, `lab-${target}.json`))
            ?? L.notReached(target, 'fixture run: no lab file for this target in the fixtures', { now });
        } else {
          const n = fromNight[target] ? { ...fromNight[target], night: fromNight[target].night ?? key } : null;
          const onDemand = n?.reached ? null : Night.nowLabOfDay(dataRoot, date, config, target);
          if (n?.reached) result = n;
          else if (onDemand) result = onDemand;
          // only v3's own measurement is kept: a night's (`night`) or an on-demand run's (`onDemand`). v2's result of
          // the old page, copied in at the cutover, carries neither and is never shown as Orbiflow's (review F1).
          else if (have?.reached && isV3Lab(have)) { said.push(`${target} measured earlier (kept)`); continue; }
          else if (n) result = n;
          else if (have?.held) {
            // A hold written for his day stays in its file (lib/night.mjs holdOf reads it before any device run), and
            // is never overwritten here. With no night, the page says the jobs did not run beside it, never the hold
            // alone as if a night had been held (review F1, N5).
            if (!night) labs[target] = { ...have, why: `${Night.gapWords(config, target, night)}; a hold is written for the day (${have.why})` };
            said.push(`${target} held for the day (${have.why})`);
            continue;
          }
          else result = L.notReached(target, Night.gapWords(config, target, night), { now, machine });
        }
        // a dry run leaves the day's real lab files as they are (a fixture run writes into its own data root)
        if (!dryRun || fixtures) writeAtomic(join(dayDir, `lab-${target}.json`), json(result));
        labs[target] = result;
        said.push(`${target} ${result.reached ? `measured${result.onDemand ? ' (on demand)' : ''}` : result.why}`);
      }
      ctx.labs = labs;
      ctx.night = night;
      // the leak check (DESIGN-v3 §5): the store, synced at the start of this run, since the night's first lab start
      const leak = fixtures ? null : await leakOf(night, key);
      if (!dryRun) writeAtomic(join(dayDir, 'leak.json'), json({ date, night: key, leak }));
      ctx.leak = leak;
      said.push(leakSaid(leak));
      return said.join('; ') || 'no lab target';
    },

    async score() {
      const S = await part('score');
      // A re-run that lost a section the day's earlier summary had keeps that summary (and its fix queue and history
      // entry): a worse page never replaces a better one.
      const lost = DATA_STEPS.filter(failed);
      if (lost.length) {
        const earlier = readJson(join(dayDir, 'summary.json'));
        const had = new Set((earlier?.run?.failures ?? []).map(f => f.step));
        const worse = lost.filter(s => !had.has(s));
        if (earlier && worse.length) {
          ctx.kept = true;
          throw new Skip(`the ${worse.join(' and ')} ${worse.length > 1 ? 'steps' : 'step'} failed: the day's earlier summary (made ${pacific(Date.parse(earlier.generatedAt), config)}) is kept, with its fix queue and history entry`);
        }
      }
      const agg = input('telemetry', () => ctx.agg, 'agg.json');
      const notes = input('notes', () => ctx.notes, 'notes.json', j => j.notes) ?? [];
      const labs = ctx.labs ?? readLabs(dayDir, config);
      const bj = ran('builds') ? null : readJson(join(dayDir, 'builds.json'));
      const builds = ran('builds') ? (ok('builds') ? ctx.builds : null) : bj?.resolved ?? null;
      const head = ran('builds') ? (ok('builds') ? ctx.head : null) : bj?.head ?? null;
      const inUse = ran('builds') ? (ok('builds') ? ctx.inUse : null) : bj?.inUse ?? null;
      const live = input('live', () => ctx.live, 'live.json', j => j.copies);
      const recheck = input('recheck', () => ctx.recheck, 'recheck.json');
      const cells = input('cells', () => ctx.cells, 'cells.json', j => j.cells);
      const history = readJson(join(dataRoot, 'history.json')) ?? { days: [] };
      const days = Array.isArray(history.days) ? history.days : [];
      // The trend is against the days before this one; a re-run replaces this day's entry, never adds a second.
      // `night`: the night after the day (nights/<date + 1>/night.json, lib/night.mjs): its rounds, refusals, the
      // approval and "main's device code has changed" words, the runs' windows (for the leak line).
      const night = ctx.night ?? Night.nightOfDay(dataRoot, date);
      // ghosts (the telemetry step's), the leak check (the lab step's), and REQUESTS.md of Orbiflow's repository as
      // origin/main has it (read-only git): each note's entry there, and the fix prompts' anchors
      const ghosts = input('telemetry', () => ctx.ghosts, 'ghosts.json', j => j.ghosts ?? null);
      const leak = ran('lab') ? (ok('lab') ? ctx.leak ?? null : null) : readJson(join(dayDir, 'leak.json'))?.leak ?? null;
      const requests = await requestsText();
      const summary = S.score({
        date, agg, notes, labs, history: { ...history, days: days.filter(d => d.date < date) }, config, now,
        builds, head, live, recheck: recheck?.items, cells, inUse, night, ghosts, requests, leak, reach: storeReaches(config),
      });
      if (recheck?.typedChanges?.length) summary.typedChanges = recheck.typedChanges;
      if (!Array.isArray(summary.fixQueue) && typeof S.fixQueue === 'function') summary.fixQueue = S.fixQueue(summary, config);
      const V = await part('verdicts');
      const baseline = fixtures ? null : readJson(join(HERE, '../../data/verdicts.json'));
      // A missed daily run should leave a gap, not erase all later history.
      const daysDir = join(dataRoot, 'days');
      let previous;
      for (const d of readdirSync(daysDir).sort().reverse()) {
        if (!/^\d{4}-\d\d-\d\d$/.test(d) || d >= date || (baseline && d < baseline.to)) continue;
        previous = readJson(join(daysDir, d, 'summary.json'))?.verdicts;
        if (previous) break;
      }
      const episodes = ctx.window ? between(fromMs - NOTE_PAD_MS, toMs + NOTE_PAD_MS)
        : readJsonl(join(dayDir, 'telemetry.jsonl'));
      // The note window includes neighbouring dates. Only the current
      // day contributes to visual warnings, even when no notes arrived.
      if (!failed('telemetry') && (ctx.window || existsSync(join(dayDir, 'telemetry.jsonl')))) {
        const A = await part('visual-alerts');
        summary.visualAlerts = A.visualAlerts(date, episodes, config);
      }
      summary.verdicts = V.updateVerdicts({ date, baseline, previous,
        notes: failed('notes') ? null : notes, episodes, config });
      if (!failed('notes') && summary.notes?.items) {
        const C = await part('report-coverage');
        summary.reportCoverage = C.reportCoverage(date, summary.notes.items, episodes, summary.verdicts, config, summary.fixQueue);
        // Ranking is independent of measurements. Once the selected notes
        // have readings, include them in the saved prompts and Markdown.
        if (summary.fixQueue?.length) summary.fixQueue = S.fixQueue(summary, config);
      }
      summary.telemetry = telemetryWords();
      summary.run = run;
      ctx.summary = summary;
      writeAtomic(join(dayDir, 'summary.json'), json(summary));
      // score.mjs owns the fix items, so its markdown is used when it has one; this file's is the fallback.
      const queue = typeof S.fixQueueMarkdown === 'function'
        ? S.fixQueueMarkdown(summary, config)
        : fixQueueMarkdown(date, summary.fixQueue ?? [], config);
      writeAtomic(join(dayDir, 'fix-queue.md'), queue);
      const rolled = S.rollHistory({ ...history, days: days.filter(d => d.date !== date) }, summary, undefined, config);
      if (Array.isArray(rolled?.days)) rolled.days.sort((a, b) => String(a.date).localeCompare(String(b.date)));
      // a dry run leaves history.json as it is (as cells.json): the page reads the rolled copy (review F5)
      if (!dryRun || fixtures) writeAtomic(join(dataRoot, 'history.json'), json(rolled));
      ctx.history = rolled;
      const counts = {};
      for (const d of Object.values(summary.devices ?? {})) counts[d.verdict] = (counts[d.verdict] ?? 0) + 1;
      const verdicts = ['green', 'amber', 'red', 'gray'].filter(v => counts[v]).map(v => `${v} ${counts[v]}`).join(', ');
      return `${verdicts || 'no device verdicts'}; ${(summary.fixQueue ?? []).length} in the fix queue`;
    },

    async page() {
      if (ran('score') && !ok('score')) throw new Skip(ctx.kept ? 'the day\'s earlier page stands' : 'the score step did not finish, so there is no new summary to render');
      const P = await part('page');
      const summary = ctx.summary ?? readJson(join(dayDir, 'summary.json'));
      if (!summary) throw new Error(`there is no summary for ${date}: run the score step first`);
      const history = ctx.history ?? readJson(join(dataRoot, 'history.json')) ?? { days: [] };
      // Keep the dated archive reproducible. The live copy alone adds
      // incoming reports to the latest complete day, outside its scores.
      const archived = P.renderPage({ summary, history, config });
      let html = archived;
      if (addDays(date, 1) === today) {
        const { reportsAfterCutoff } = await part('recent-reports');
        const { readNotes } = await part('notes');
        const recent = await reportsAfterCutoff({
          date, config, markdown: await requestsText(), now: now(), spawnImpl: env.gitSpawn,
          loadVoice: (day, throughMs) => fixtures ? readFixtureNotes(fixtures, day, config)
            : readNotes({ date: day, config, throughMs, spawnImpl: deps.notesSpawnImpl }),
          history: env.noGit ? async () => [] : undefined,
          loadEpisodes: notes => {
            const times = notes.filter(n => n.pin).map(n => n.ts);
            const eps = Store.readRange({ config, fromMs: Math.min(...times) - NOTE_PAD_MS,
              toMs: Math.max(...times) + NOTE_PAD_MS, map: raw => T.slim(raw, config) }).filter(T.isUserEpisode);
            T.annotateAttended(eps, config);
            Pages.classifyEpisodes(eps, config);
            return eps;
          },
        });
        for (const warning of recent.warnings) say(warning);
        if (recent.rows.length || recent.warnings.length) html = P.renderPage({ summary, history, config,
          recentReports: recent.rows, recentIncomplete: recent.warnings.length > 0 });
      }
      const headline = String(P.headline(summary) ?? '').replace(/\s+/g, ' ').trim();
      writeAtomic(join(dataRoot, 'out', 'index.html'), html);
      // The day's own copy: out/ holds the page the last run made, of whichever day; days/<date>/index.html keeps each
      // day's (its last render), so a past day's page can be checked against its summary.
      writeAtomic(join(dayDir, 'index.html'), archived);
      writeAtomic(join(dataRoot, 'out', 'headline.txt'), `${headline}\n`);
      ctx.headline = headline;
      return `${Math.round(Buffer.byteLength(html) / 1024)} KB, "${headline}"`;
    },

    async publish() {
      if (ran('page') && !ok('page')) throw new Skip('the page step did not finish, and the old page is not republished');
      const { publish } = await import('./lib/publish.mjs');
      const res = await publish(join(dataRoot, 'out', 'index.html'), config, { dryRun, spawnImpl: deps.spawnImpl, headline: ctx.headline });
      run.publish = Object.fromEntries(Object.entries(res).map(([k, v]) => [k, typeof v === 'string' ? home(v) : v]));
      // a dry run that the scan refused (a private value on the page), or that has no command, fails the step with its why
      if (res.dryRun && !res.refused && res.command) return `dry run, nothing sent; it would run: ${res.command}`;
      if (!res.published) throw new Error(res.why);
      return `${res.action === 'create' ? 'created' : 'updated'} ${res.url ?? config.publish.space} (${res.tier ?? 'tier unread'})`;
    },
  };

  // The leak check of the night after the day (keyed `key`): every episode the store holds from the night's first lab
  // start to 06:00 that morning, or to the store's reach when that is earlier. null when there is no night, or when the
  // store does not reach the night's first lab start (the page says the check was not made); {ok: null} when no lab
  // copy ran that night.
  async function leakOf(night, key) {
    if (!night) return null;
    const S = await part('score');
    const first = S.nightFirstStart(night, config);
    if (!Number.isFinite(first)) return S.leakCheck({ episodes: [], runs: [], firstStart: null });
    const reach = storeReaches(config);
    if (!Number.isFinite(reach) || reach < first) return null;
    const until = Math.min(reach, zonedMs(key, 6, 0, config.day.tz));
    let eps = [];
    try {
      eps = Store.readRange({ config, fromMs: first, toMs: until + 1, map: r => T.slim(r, config) });
    } catch (e) {
      if (!/not set/.test(String(e?.message))) throw e;
    }
    return { ...S.leakCheck({ episodes: eps, runs: S.nightRuns(night, config), firstStart: first }), through: until };
  }
  function leakSaid(leak) {
    if (!leak) return 'leak check not made';
    if (leak.ok == null) return 'no lab copy ran: nothing could leak';
    return leak.ok ? `leak check: 0 of ${leak.checked} episodes from lab copies` : `leak check: ${leak.leaks.length} episodes from lab copies reached the collector`;
  }
  // Use the same snapshot for report selection and links to their entries.
  async function requestsText() {
    if (!ctx.requests) ctx.requests = readRequests();
    return ctx.requests;
  }
  async function readRequests() {
    if (fixtures) {
      const file = join(fixtures, 'REQUESTS.md');
      return existsSync(file) ? readFileSync(file, 'utf8') : null;
    }
    if (env.noGit) return null;
    const B = await part('builds');
    const r = await B.git(env.gitSpawn, B.repoOf(config), ['show', `${B.MAIN_REF}:REQUESTS.md`]);
    return r.ok ? r.stdout : null;
  }

  function reachWords(reach) {
    if (!Number.isFinite(reach)) return '; the store holds nothing of this day';
    return reach >= toMs ? '; the store holds the whole day' : `; the store holds the day only to ${pacific(reach, config)}`;
  }

  // What the page says of the telemetry's reach: {syncedAt, through, complete, store}.
  function telemetryWords() {
    const reach = storeReaches(config);
    const c = Store.readCursor(config);
    return {
      syncedAt: Number.isFinite(reach) ? reach : null,
      newestTs: Number.isFinite(Number(c?.lastTs)) ? Number(c.lastTs) : null,
      complete: Number.isFinite(reach) ? reach >= toMs : null,
      through: Number.isFinite(reach) ? pacific(Math.min(reach, toMs), config) : null,
      store: run.store ?? null,
    };
  }

  // --mini-lab's lab step: the mini's headless lab (lib/lab/index.mjs KIND_TIMEOUT_MS.mini, 52 min; its script stops
  // itself at lab.mini.deadlineMin, 45), on the cells just picked (the Play at x4 cells too), recorded in the night's
  // folder (nights/<date + 1>/lab-mini.json and night.json: its window, and the day whose cells the device rounds run).
  // A dry run touches no machine and writes nothing there.
  async function miniLab(L) {
    const key = addDays(date, 1);
    const machine = L.labelOf('mini', config);
    const cells = Array.isArray(ctx.cells) ? ctx.cells : undefined;
    if (dryRun && !fixtures) {
      const r = await L.runLab({ target: 'mini', date, config, now, dryRun: true });
      ctx.labs = { mini: r };
      return `mini ${r.reached ? 'measured' : r.why} (a dry run writes nothing in nights/)`;
    }
    // A night the mini has measured already keeps its result: its runLab would answer "measured already", and that
    // answer must not replace the measurement in nights/<key>/.
    const had = Night.readNightLab(dataRoot, key, 'mini');
    if (had?.reached === true) {
      ctx.labs = { mini: had };
      return `mini measured already for the night of ${key} (at ${L.clockOf(had.ranAt, config)}): kept`;
    }
    const startedAt = now();
    let result;
    if (fixtures) {
      result = readJson(join(fixtures, 'lab-mini.json')) ?? L.notReached('mini', 'fixture run: no lab file for this target in the fixtures', { now });
    } else if (config.lab?.nightly === false) {
      result = L.notReached('mini', 'the nightly lab is off (config.json lab.nightly)', { now, machine });
    } else {
      try {
        result = await (runLabFn ?? L.runLab)({ target: 'mini', date, night: key, play: ctx.play ?? null, config, now, spawnImpl: labSpawn, cells, store: Store });
      } catch (e) {
        result = L.notReached('mini', `error: ${clean(e)}`, { now, machine });
      }
    }
    Night.recordMini(dataRoot, key, { result, startedAt, endedAt: now(), cellsDate: date });
    ctx.labs = { mini: result };
    return `mini ${result.reached ? 'measured' : result.why} (nights/${key}/lab-mini.json)`;
  }

  try {
    const flags = [dryRun && 'dry run', fixtures && `fixtures ${home(fixtures)}`].filter(Boolean).join(', ');
    say(`start ${mode}: ${steps.join(',')}${flags ? ` (${flags})` : ''}; data ${home(dataRoot)}`);
    for (const name of steps) await step(name, BODY[name]);
  } finally {
    run.finishedAt = new Date(now()).toISOString();
    if (ctx.summary) {
      try {
        writeAtomic(join(dayDir, 'summary.json'), json(ctx.summary));
      } catch (e) {
        say(`summary.json could not be rewritten with the run's record: ${clean(e)}`);
      }
    }
    const tally = { ok: 0, skipped: 0, failed: 0 };
    for (const s of Object.values(run.steps)) tally[s.status] = (tally[s.status] ?? 0) + 1;
    const names = run.failures.filter(f => !f.carried).map(f => f.step).join(', ');
    say(`done in ${Math.round((now() - t0) / 100) / 10} s: ${tally.ok} ok, ${tally.skipped} skipped, ${tally.failed} failed${names ? ` (${names})` : ''}`);
  }
  return { run, summary: ctx.summary ?? null };
}

// ------------------------------------------------------------------------------------------------ the night's modes
// What the night and the on-demand run read through run.mjs: the store (its reach, its rows slimmed as the telemetry
// step slims them) and its sync (one at most per run, through syncOnce's budget check).
function storeHooks(env, say) {
  const { config, now } = env;
  return {
    storeReach: () => storeReaches(config),
    readEpisodes: (fromMs, toMs) => Store.readRange({ config, fromMs, toMs, map: r => T.slim(r, config) }),
    syncStore: async () => {
      const r = await syncOnce(env, { sinceMs: now() - 3_600_000, say });
      say(`store ${r.status === 'ok' ? 'ok' : r.status === 'skipped' ? 'skipped' : 'FAILED'}: ${r.detail}`);
      return r;
    },
  };
}

// The lab's runLab as the night calls it: the device modules get the lab's spawn and the store.
async function labRunner(env) {
  const L = await import('./lib/lab/index.mjs');
  const fn = env.deps.runLab ?? L.runLab;
  return params => fn({ ...params, spawnImpl: env.deps.labSpawnImpl, store: Store });
}

// The self-test of the night (lib/night.mjs runSelfTest, in the checkout that runs). A run with injected dependencies
// runs none of its own: deps.selfTest gives it, else it fails (a test never starts node --test).
function selfTestFor(env) {
  const { deps, codeRoot } = env;
  if (typeof deps.selfTest === 'function') return deps.selfTest;
  if (Object.keys(deps).length) return async () => ({ ok: false, code: null, tail: 'a run with injected dependencies runs no self-test of its own (deps.selfTest)' });
  return async () => Night.runSelfTest({ repo: codeRoot });
}

// --night: one device round (lib/night.mjs nightRound). The window and the STOP file are read before the lock; a lock
// another run holds (the mini lab past 01:15, a round that ran long) ends this one with nothing written and exit 0.
async function nightMode(env) {
  const { config, dataRoot, now, dryRun, codeRoot } = env;
  const key = Night.nightKey(now(), config);
  const say = line => env.emit(`${pacific(now(), config)} ${key} night: ${home(line)}`);
  const none = { run: null, summary: null, runs: [] };
  if (!Night.inWindow(now(), config)) {
    say(`outside the night's window (${Night.windowWords(config)}): no device round`);
    return { code: 0, ...none, night: { key, skipped: 'window' } };
  }
  if (Night.stopped(dataRoot)) {
    say(Night.stopWords(dataRoot));
    return { code: 0, ...none, night: { key, skipped: 'stop' } };
  }
  const release = dryRun ? () => {} : takeLock(dataRoot);
  if (!release) {
    say('the previous run still holds the lock: no device round, nothing written');
    return { code: 0, ...none, night: { key, skipped: 'lock' } };
  }
  try {
    const hooks = storeHooks(env, say);
    const res = await Night.nightRound({
      config, dataRoot, now, say, dryRun, codeRoot, runLab: await labRunner(env), selfTest: selfTestFor(env),
      syncDue: () => Night.nightSyncDue(readSyncState(dataRoot).lastAttemptAt, now(), config),
      ...hooks,
    });
    return { code: res.code, ...none, night: res };
  } finally {
    release();
  }
}

// --now --device <key>: the on-demand run (lib/night.mjs nowRun). Its hash is cleaned of the keys a run must not load
// (lib/lab/cells.mjs safeHash). A lock another run holds: not run, exit 1.
async function nowMode(env) {
  const { opts, config, dataRoot, now, dryRun, codeRoot } = env;
  const key = opts.device;
  const say = line => env.emit(`${pacific(now(), config)} now ${key}: ${home(line)}`);
  const none = { run: null, summary: null, runs: [] };
  let hash = null;
  if (opts.hash !== null) {
    const C = await import('./lib/lab/cells.mjs');
    const given = String(opts.hash).replace(/^#/, '').trim();
    hash = C.safeHash(given) || null;
    if (!hash) {
      say('refused: the hash keeps nothing a run may load once its private keys are taken out');
      return { code: 2, ...none, now: { key, refused: 'hash' } };
    }
    if (hash !== given) say(`the hash was cleaned to #${hash}`);
  }
  const release = dryRun ? () => {} : takeLock(dataRoot);
  if (!release) {
    say('another run holds run.lock in this data root: not run');
    return { code: 1, ...none, now: { key, skipped: 'lock' } };
  }
  try {
    const res = await Night.nowRun({
      config, dataRoot, now, say, key, hash, attended: opts.attended, dryRun, codeRoot, runLab: await labRunner(env),
      ...storeHooks(env, say),
    });
    return { code: res.code, ...none, now: res };
  } finally {
    release();
  }
}

// --approve-lab [--sha S] [--yes]: prints the device code from the approved commit (or nothing) to origin/main (or S),
// in the checkout run.mjs is in; writes labApproved into the private file only with --yes (his word, in his own
// message). No fetch: origin/main as last fetched, named by its sha.
function approveLab({ opts, config, codeRoot, privatePath, now, print }) {
  const none = { run: null, summary: null, runs: [] };
  const current = config.private?.labApproved ?? null;
  const to = opts.sha ?? 'origin/main';
  let d;
  try {
    d = Night.approvalDiff({ repo: codeRoot, from: current, to });
  } catch (e) {
    process.stderr.write(`run.mjs --approve-lab: ${clean(e)}\n`);
    return { code: 1, ...none, approval: null };
  }
  const short = s => String(s).slice(0, 7);
  print(`The device code in ${home(codeRoot)}: ${d.paths.filter(p => !p.startsWith(':')).join(', ')} (not ${Night.DEVICE_PATHSPEC.filter(p => p.startsWith(':')).map(p => p.replace(/^:\(exclude\)/, '')).join(', ')})`);
  const fromWords = !current ? 'nothing approved yet (the empty tree)'
    : d.fromMissing ? `the approved ${short(current)}, which this checkout does not have, so from nothing (the empty tree)`
      : `the approved ${short(d.from)}`;
  print(`  from ${fromWords}`);
  print(`  to   ${opts.sha ? opts.sha : 'origin/main as last fetched'}: ${d.to}`);
  print('');
  print(d.stat.trimEnd() || '(the device code is the same)');
  if (d.diff.trim()) {
    print('');
    print(d.diff.trimEnd());
  }
  print('');
  if (!opts.yes) {
    print(`Nothing written. To approve exactly this, on his word: node tools/jerk-daily/run.mjs --approve-lab --yes --sha ${d.to}`);
    return { code: 0, ...none, approval: { from: d.from, to: d.to, written: false } };
  }
  const file = privatePath === undefined ? expandHome('~/.config/jerk-daily.json') : privatePath;
  if (!file) {
    process.stderr.write('run.mjs --approve-lab --yes: this run has no private file to write (its dependencies name none)\n');
    return { code: 1, ...none, approval: { from: d.from, to: d.to, written: false } };
  }
  let before;
  try {
    ({ before } = Night.writeApproval(file, d.to, now()));
  } catch (e) {
    // writeApproval's error names the file and the line, never its text
    process.stderr.write(`run.mjs --approve-lab --yes: ${clean(e)}\n`);
    return { code: 1, ...none, approval: { from: d.from, to: d.to, written: false } };
  }
  print(`labApproved is now ${d.to}${before ? ` (it was ${before})` : ''}, in ${home(file)}`);
  return { code: 0, ...none, approval: { from: d.from, to: d.to, written: true, before } };
}

// ------------------------------------------------------------------------------------------------ the run
// main(argv, deps) -> {code, run, summary, runs} (and night, now or approval for those modes). deps (all optional, for
// tests): now() -> ms, fetchImpl (the telemetry worker), httpFetch (the live copies; default fetchImpl), notesSpawnImpl
// (readNotes), gitSpawnImpl (git and `sheep read`), spawnImpl (publish), labSpawnImpl (the lab's ssh, scp and git),
// runLab (in place of lib/lab/index.mjs's), selfTest (the night's, in place of node --test), codeRoot (the checkout
// whose device code is checked; default the one run.mjs is in), print(line), privatePath (the private config to load).
// A call with any dependency injected loads no private file unless it names one in privatePath: a test never reads
// ~/.config/jerk-daily.json.
// The private config main loads: undefined for the default (~/.config/jerk-daily.json) when nothing is injected, null
// (none) when any dependency is, unless deps.privatePath names a file (null: none).
export function privatePathFor(deps = {}) {
  if (Object.hasOwn(deps, 'privatePath')) return deps.privatePath ? resolve(expandHome(deps.privatePath)) : null;
  return Object.keys(deps).length ? null : undefined;
}

export async function main(argv = process.argv.slice(2), deps = {}) {
  const now = deps.now ?? (() => Date.now());
  const print = deps.print ?? (line => process.stdout.write(`${line}\n`));
  let opts;
  try {
    opts = parseArgs(argv);
  } catch (e) {
    if (!(e instanceof UsageError)) throw e;
    process.stderr.write(`run.mjs: ${e.message}\n\n${USAGE}`);
    return { code: 2, run: null, summary: null, runs: [] };
  }
  if (opts.help) {
    print(USAGE);
    return { code: 0, run: null, summary: null, runs: [] };
  }

  const privatePath = privatePathFor(deps);
  const config = loadConfig(opts.config ? resolve(expandHome(opts.config)) : undefined, privatePath);
  // the device code that runs is this checkout's (the jobs' clone at night, at the approved commit)
  const codeRoot = deps.codeRoot ? resolve(deps.codeRoot) : Night.CODE_ROOT;
  if (opts.mode === 'approve-lab') return approveLab({ opts, config, codeRoot, privatePath, now, print });
  if (opts.repo) config.repo = resolve(expandHome(opts.repo));
  const fixtures = opts.fixtures ? resolve(expandHome(opts.fixtures)) : null;
  if (fixtures && !existsSync(join(fixtures, 'raw-telemetry.json'))) {
    process.stderr.write(`run.mjs: ${home(fixtures)} holds no raw-telemetry.json\n`);
    return { code: 2, run: null, summary: null, runs: [] };
  }
  const dryRun = opts.dryRun || Boolean(fixtures);
  const dataRoot = opts.data ? resolve(expandHome(opts.data)) : fixtures ? join(config.dataDir, 'fixture-runs') : config.dataDir;
  config.dataDir = dataRoot;
  mkdirSync(dataRoot, { recursive: true });
  try {
    return await runMode({ opts, config, deps, now, print, fixtures, dryRun, dataRoot, codeRoot });
  } finally {
    // launchd/run-job.sh takes run.lock with its own pid, which this process kept through exec: a mode that stops
    // before it takes the lock itself (outside the window, the STOP file) leaves none behind.
    dropInheritedLock(dataRoot);
  }
}

// run.lock written with this process's pid (by run-job.sh before its exec, or by takeLock) is removed.
function dropInheritedLock(dataRoot) {
  const file = join(dataRoot, 'run.lock');
  try {
    if (JSON.parse(readFileSync(file, 'utf8'))?.pid === process.pid) unlinkSync(file);
  } catch { /* none, or another run's */ }
}

async function runMode({ opts, config, deps, now, print, fixtures, dryRun, dataRoot, codeRoot }) {
  const runLog = join(dataRoot, 'run.log');
  // under launchd, stdout already is run.log; a dry --night or --now writes nothing at all (USAGE), not even its lines
  const logToo = !sameFile(1, runLog) && !(dryRun && (opts.mode === 'night' || opts.mode === 'now'));
  const emit = text => {
    print(text);
    if (logToo) appendFileSync(runLog, `${text}\n`);
  };
  const sayFor = d => line => emit(`${pacific(now(), config)} ${d} ${home(line)}`);

  // git: the real repository (a dry run never fetches: a fetch writes outside the data root), or in a fixture run an
  // invented history from DIR/git-history.json, else none.
  let gitSpawn = deps.gitSpawnImpl;
  let noGit = null;
  if (fixtures && !gitSpawn) {
    const hist = readJson(join(fixtures, 'git-history.json'));
    if (hist) gitSpawn = (await part('builds')).spawnFromHistory(hist);
    else noGit = 'a fixture run without git-history.json reads no git';
  }
  const fetchImpl = fixtures ? fixtureFetch(fixtures) : (deps.fetchImpl ?? globalThis.fetch);
  const env = {
    opts, config, fixtures, dryRun, dataRoot, deps, now, emit, sayFor, fetchImpl, codeRoot,
    httpFetch: deps.httpFetch ?? (fixtures ? fetchImpl : (deps.fetchImpl ?? globalThis.fetch)),
    gitSpawn, noGit, gitFetch: !dryRun,
  };
  if (opts.mode === 'night') return nightMode(env);
  if (opts.mode === 'now') return nowMode(env);

  // The daily run, or the mini lab (00:20: his day, the one before the night's key, unless --date names one).
  const date = opts.date ?? (opts.mode === 'mini-lab' ? addDays(Night.nightKey(now(), config), -1) : defaultDate(now(), config));
  const say = sayFor(date);
  if (!dryRun && Night.stopped(dataRoot)) {
    say(Night.stopWords(dataRoot));
    return { code: 0, run: null, summary: null, runs: [], stopped: true };
  }
  let steps = opts.mode === 'mini-lab' ? [...MINI_LAB_STEPS] : (opts.steps ?? [...STEPS]);
  if (opts.noPublish) steps = steps.filter(s => s !== 'publish');
  steps = STEPS.filter(s => steps.includes(s));

  const release = takeLock(dataRoot);
  if (!release) {
    say('another run holds run.lock in this data root: this one stops');
    return { code: 1, run: null, summary: null, runs: [] };
  }
  const records = [];
  try {
    if (opts.seed) {
      const file = resolve(expandHome(opts.seed));
      const res = Store.seedStore({ config, file });
      say(`store seeded from ${home(file)}: ${res.added} rows added, ${res.skipped} already there; newest ${Number.isFinite(res.cursorTs) ? pacific(res.cursorTs, config) : 'none'}`);
    }
    records.push(await runDay(env, { date, steps, mode: opts.mode }));
  } finally {
    release();
  }
  const last = records[records.length - 1] ?? { run: null, summary: null };
  const code = records.some(r => r.run.failures.length) ? 1 : 0;
  return { code, run: last.run, summary: last.summary, runs: records.map(r => r.run) };
}

function invokedDirectly() {
  try {
    return Boolean(process.argv[1]) && realpathSync(resolve(process.argv[1])) === realpathSync(fileURLToPath(import.meta.url));
  } catch {
    return false;
  }
}

if (invokedDirectly()) {
  main().then(
    r => { process.exitCode = r.code; },
    e => { process.stderr.write(`run.mjs: ${home(e?.stack ?? e)}\n`); process.exitCode = 1; },
  );
}

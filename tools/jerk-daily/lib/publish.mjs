// Publishing the page: one spacesheep space (config.publish.space), updated in place each day by flush-util's `sheep`,
// which scrubs the page, stages it, deploys it, re-reads the tier and writes the ledger line.
//
// How sheep is driven (from `sheep --help`, `sheep publish --help`, `sheep info --help`, and its source, Fri 11 Dec 2026):
//   * `sheep info <space> --json --max-bytes 0` says whether the space exists: a row {"query": ..., "found": false} when
//     it does not, the server's space object (id, visibility, url, ...) when it does; exit 3 when it cannot tell (not
//     signed in, no network). It only reads.
//   * An update: `sheep publish <out/index.html> --space <space> --private --as-rendered --name '<headline>'
//     --background`. It goes out only to a space `sheep info` says is private, and `--private` makes sheep check the
//     live tier again itself: on an update a tier flag is "the tier you expect", and sheep refuses with "Nothing sent"
//     when the space is anything else (a live space keeps its tier: sheep never changes it). The page carries his notes
//     word for word, so a space someone made link-shared or signed-in gets nothing, even if that happened between the
//     two reads.
//   * The first time: `--space <slug>` on a space that does not exist is refused ("A new page: --new"), so the first
//     publish is `--new --slug <space> --title <title> --private`, always private (config.publish.tier may only say
//     private; sharing the page wider is his own act on spacesheep), with the same `--as-rendered --name`.
//   * `--json` on both, so the answer is one JSON record ({ok, action, url, sha, ...} or {ok: false, message}).
//   * Never `--scrub-ok`, and no flag but these: `refusedArgv` checks every publish command before it is spawned.
// sheep refuses a page that names recording words (its scrub list) or the NDA box, before anything is sent; that comes
// back here as published: false with sheep's own words in `why`.
//
// Before any of that, a dry run included, the page is scanned for private values (DESIGN-v3 §9, §10): the host names,
// serials, UDIDs and `refuse` patterns of ~/.config/jerk-daily.json (config.private) and the home folder. A hit refuses
// the publish and names where (index.html:<line>) and which key, never the value. test/no-private.test.mjs runs the
// same scan over every file of this repository.
//
// Nothing here runs a shell: every command is an argv array handed to spawnImpl. A dry run spawns nothing at all (not
// even `sheep info`, which would write sheep's cache outside the data root).
import { spawn } from 'node:child_process';
import { existsSync, lstatSync, readFileSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';
import { homedir } from 'node:os';
import { expandHome, TITLE } from './day.mjs';

const MINUTE = 60_000;
// The only tier this tool publishes at, on every publish: the page holds his notes word for word.
export const TIER_FLAG = '--private';
export const DEFAULT_TITLE = TITLE;

// ------------------------------------------------------------------------------------------------ private values
// What may never leave in a published page, nor stand in this public repository (DESIGN-v3 §9): from the private
// config the values of hosts.*, devices.*.adbSerial, devices.*.udid and refuse[] that are at least MIN_PRIVATE_LEN
// characters long, and the home folder (this machine's, and any other a path of the private file names). Shorter
// values are skipped and said so: the two tailnet host names are words of 2 and 4 letters that stand in dozens of
// files as ordinary words, and no scan could tell them from prose (the page masks them as whole words instead,
// lab/parse.mjs `mask`). The tool paths under m5.* and mini.* (adb, node, work folders) are not secrets and are not
// scanned. A `refuse` entry is a pattern, as the page reads it (lib/page.mjs masker, flags giu); one that does not
// compile is looked for as written. A hit names a line and a key path, never the value.
export const MIN_PRIVATE_LEN = 6;

// The repository's own tree: a hit here always fails, whatever the allowlist says.
export const OWN_TREE = 'tools/jerk-daily/';

// The leaks already public in this repository before the dashboard came into it (DESIGN-v3 §9): the iPad's UDID in
// two bench tools (bench-ios.mjs at :33 and :39, bench-safari.mjs at :36-37 when this was written). Scrubbing them,
// from the tree and from its history, is his decision (§13, decision 7). Each is allowed for a device UDID only and
// only in its own file, so a serial or a host written there later still fails.
export const KNOWN_LEAKS = Object.freeze([
  Object.freeze({ file: 'tools/perf/bench-ios.mjs', key: /^devices\.[^.]+\.udid$/,
    why: 'the iPad UDID orbiflow published before the dashboard came; scrubbing it is his decision 7' }),
  Object.freeze({ file: 'tools/perf/bench-safari.mjs', key: /^devices\.[^.]+\.udid$/,
    why: 'the iPad UDID orbiflow published before the dashboard came; scrubbing it is his decision 7' }),
]);

// A home folder inside a path value: a macOS or Linux home (the folder named after the user under Users or home).
const HOME_IN = /(?:^|[^\w.~-])(\/(?:Users|home)\/[^/\s'"`:;,]+)/g;

function* leaves(o, path = '') {
  if (o == null) return;
  if (Array.isArray(o)) {
    for (let i = 0; i < o.length; i++) yield* leaves(o[i], `${path}[${i}]`);
  } else if (typeof o === 'object') {
    for (const [k, v] of Object.entries(o)) {
      if (k.startsWith('_')) continue;            // the file's own comments
      yield* leaves(v, path ? `${path}.${k}` : k);
    }
  } else if (typeof o === 'string') {
    yield [path, o];
  }
}

/**
 * privateNeedles(priv, {home, min, page}) -> {needles: [{key, kind: 'literal', value} | {key, kind: 'pattern', re}],
 * skipped: [{key, why}]}. `priv` is the private config (config.private); `home` this machine's home folder (default
 * os.homedir()); `page: true` leaves out what the published page may name (hostSplit.study.url, the private study it
 * links: the page is private), which the repository scan keeps.
 */
export function privateNeedles(priv, { home = homedir(), min = MIN_PRIVATE_LEN, page = false } = {}) {
  const P = priv && typeof priv === 'object' ? priv : {};
  const needles = [];
  const skipped = [];
  const seen = new Set();
  const literal = (key, v) => {
    if (typeof v !== 'string' || !v.trim()) {
      if (v != null) skipped.push({ key, why: 'not a text value' });
      return;
    }
    if (v.length < min) { skipped.push({ key, why: `shorter than ${min} characters: it would match ordinary words` }); return; }
    if (seen.has(v)) return;
    seen.add(v);
    needles.push({ key, kind: 'literal', value: v });
  };
  const pattern = (key, src) => {
    if (typeof src !== 'string' || !src) { if (src != null) skipped.push({ key, why: 'not a text value' }); return; }
    if (src.length < min) { skipped.push({ key, why: `shorter than ${min} characters: it would match ordinary words` }); return; }
    let re = null;
    for (const flags of ['giu', 'gi']) {
      try { re = new RegExp(src, flags); break; } catch { /* the next flags, then the text as written */ }
    }
    if (!re) return literal(key, src);
    if (new RegExp(re.source, re.flags.replace('g', '')).test('')) { skipped.push({ key, why: 'a pattern that matches nothing at all matches everywhere' }); return; }
    needles.push({ key, kind: 'pattern', re });
  };
  for (const [k, v] of Object.entries(P.hosts && typeof P.hosts === 'object' ? P.hosts : {})) literal(`hosts.${k}`, v);
  for (const [d, o] of Object.entries(P.devices && typeof P.devices === 'object' ? P.devices : {})) {
    if (!o || typeof o !== 'object') continue;
    for (const f of ['adbSerial', 'udid']) if (Object.hasOwn(o, f)) literal(`devices.${d}.${f}`, o[f]);
  }
  (Array.isArray(P.refuse) ? P.refuse : []).forEach((r, i) => pattern(`refuse[${i}]`, r));
  if (!page && P.hostSplit?.study?.url != null) literal('hostSplit.study.url', P.hostSplit.study.url);
  if (typeof home === 'string' && home && home !== '/') literal('home', home.replace(/\/+$/, ''));
  for (const [key, v] of leaves(P)) {
    for (const m of v.matchAll(HOME_IN)) literal(`home folder in ${key}`, m[1]);
  }
  return { needles, skipped };
}

function lineStarts(s) {
  const starts = [0];
  for (let i = s.indexOf('\n'); i !== -1; i = s.indexOf('\n', i + 1)) starts.push(i + 1);
  return starts;
}
function lineOf(starts, index) {
  let lo = 0;
  let hi = starts.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (starts[mid] <= index) lo = mid; else hi = mid - 1;
  }
  return lo + 1;
}

/** scanText(text, needles) -> [{line, key}], one per line and key, in line order. Never the value. */
export function scanText(text, needles) {
  const s = String(text ?? '');
  const out = new Map();
  if (!s || !needles?.length) return [];
  let starts = null;
  const hit = (index, key) => {
    starts ??= lineStarts(s);
    const line = lineOf(starts, index);
    out.set(`${line}\u0001${key}`, { line, key });
  };
  for (const n of needles) {
    if (n.kind === 'pattern') {
      for (const m of s.matchAll(n.re)) if (m[0]) hit(m.index, n.key);
    } else if (n.value) {
      for (let i = s.indexOf(n.value); i !== -1; i = s.indexOf(n.value, i + n.value.length)) hit(i, n.key);
    }
  }
  return [...out.values()].sort((a, b) => a.line - b.line || a.key.localeCompare(b.key));
}

/**
 * scanBuffer(buf, needles) -> [{line, key}]: a file's bytes. Text is read as UTF-8; a file with a NUL byte in its first
 * 8 KB is binary, and is searched byte for byte (patterns over its Latin-1 reading).
 */
export function scanBuffer(buf, needles) {
  const b = Buffer.isBuffer(buf) ? buf : Buffer.from(String(buf ?? ''));
  if (!b.length) return [];
  const binary = b.subarray(0, 8192).includes(0);
  return scanText(b.toString(binary ? 'latin1' : 'utf8'), binary
    ? needles.map((n) => (n.kind === 'literal' ? { ...n, value: Buffer.from(n.value, 'utf8').toString('latin1') } : n))
    : needles);
}

/** allowedLeak(file, key, allow?) -> why | null: a known leak is allowed, never one under tools/jerk-daily/. */
export function allowedLeak(file, key, allow = KNOWN_LEAKS) {
  const f = String(file ?? '').replaceAll('\\', '/').replace(/^\.\//, '');
  if (f.startsWith(OWN_TREE)) return null;
  const known = allow.find((a) => a.file === f && a.key.test(String(key)));
  return known ? known.why : null;
}

/**
 * scanFiles(root, files, needles, {allow}) -> {hits: [{file, line, key, allowed: why|null}], scanned}. `files` are
 * paths under `root` (git ls-files -z). A file gone from the tree is skipped, and so is a symlink: what it points at is
 * scanned as a file of its own.
 */
export function scanFiles(root, files, needles, { allow = KNOWN_LEAKS } = {}) {
  const hits = [];
  let scanned = 0;
  for (const file of files) {
    const full = join(root, file);
    let st;
    try { st = lstatSync(full); } catch { continue; }
    if (!st.isFile()) continue;
    scanned += 1;
    for (const h of scanBuffer(readFileSync(full), needles)) hits.push({ file, line: h.line, key: h.key, allowed: allowedLeak(file, h.key, allow) });
  }
  return { hits, scanned };
}

// The words of a publish command that go to spacesheep with the page: the space's card and the version's name.
const SENT_VALUES = new Set(['--title', '--description', '--name', '--emoji', '--slug', '--space']);

/** publishLeaks(outFile, argvs, needles) -> [{where, line, key}]: the page, and the words each command sends. */
export function publishLeaks(outFile, argvs, needles) {
  const where = basename(outFile);
  let buf;
  try { buf = readFileSync(outFile); } catch (e) { return [{ where, line: 0, key: `the page could not be read (${e.code ?? e.message})` }]; }
  const out = new Map();
  for (const h of scanBuffer(buf, needles)) out.set(`${where}:${h.line}:${h.key}`, { where, line: h.line, key: h.key });
  for (const argv of argvs) {
    for (let i = 3; i < argv.length - 1; i++) {
      if (!SENT_VALUES.has(argv[i])) continue;
      for (const h of scanText(argv[i + 1], needles)) out.set(`${argv[i]}:${h.line}:${h.key}`, { where: argv[i], line: h.line, key: h.key });
    }
  }
  return [...out.values()];
}

/** "index.html:12 devices.pixel9.adbSerial, --name home": places and keys, never values. */
export function leakWords(leaks, max = 6) {
  const words = leaks.slice(0, max).map((l) => `${l.where ?? l.file}${l.line ? `:${l.line}` : ''} ${l.key}`);
  return words.join(', ') + (leaks.length > max ? `, and ${leaks.length - max} more` : '');
}

// ------------------------------------------------------------------------------------------------ the commands
// The flags this tool ever passes to `sheep publish`. Anything else refuses the command: never `--scrub-ok` (the page
// masks sheep's recording words; their check is never overridden), never another tier (`--link`, `--signed-in`,
// `--visibility`), never `--drop` or `--base`.
const BARE_FLAGS = new Set(['--new', '--private', '--as-rendered', '--background', '--json']);
const VALUE_FLAGS = new Set(['--slug', '--title', '--description', '--emoji', '--name', '--space']);

/** refusedArgv(argv) -> why | null, for a `sheep publish` argv; null when it may be spawned. */
export function refusedArgv(argv) {
  if (!Array.isArray(argv) || argv[1] !== 'publish') return 'refused: not a sheep publish command';
  if (!argv[2] || String(argv[2]).startsWith('-')) return 'refused: the command names no page to publish';
  let tier = false;
  for (let i = 3; i < argv.length; i++) {
    const a = String(argv[i]);
    if (/^--scrub-ok(?:=|$)/.test(a)) return 'refused: --scrub-ok is never passed (the page masks sheep\'s recording words; their check is never overridden)';
    if (BARE_FLAGS.has(a)) {
      if (a === '--private') tier = true;
      continue;
    }
    if (VALUE_FLAGS.has(a)) {
      const v = argv[i + 1];
      if (v == null || String(v).startsWith('-')) return `refused: ${a} has no value of its own`;
      i += 1;
      continue;
    }
    return `refused: ${a.length > 40 ? `${a.slice(0, 39)}…` : a} is not a flag this tool passes to sheep (it publishes private, as rendered, and nothing else)`;
  }
  return tier ? null : 'refused: every publish is --private';
}

// A value never reads as a flag: leading dashes (and spaces) are dropped.
const flagSafe = (s) => String(s ?? '').replace(/^[\s-]+/, '');

// launchd starts jobs with PATH=/usr/bin:/bin:/usr/sbin:/sbin; sheep starts with `env -S uv run`, and uv lives in
// ~/.local/bin.
export function childEnv(base = process.env) {
  const home = homedir();
  const first = [`${home}/.local/bin`, '/usr/local/bin', '/opt/homebrew/bin'];
  return { ...base, PATH: [...first, base.PATH || '/usr/bin:/bin:/usr/sbin:/sbin'].join(':') };
}

// The default spawnImpl: (cmd, args, {timeoutMs, env}) -> Promise<{code, stdout, stderr, timedOut}>. It never rejects:
// a command that cannot start answers code null with the reason in stderr; one past its time is killed (timedOut).
export function runCommand(cmd, args = [], { timeoutMs = 2 * MINUTE, env } = {}) {
  return new Promise(resolve => {
    let stdout = '';
    let stderr = '';
    let timedOut = false;
    let settled = false;
    let timer = null;
    let child;
    const finish = (code, extra = '') => {
      if (settled) return;
      settled = true;
      if (timer) clearTimeout(timer);
      resolve({ code, stdout, stderr: stderr + extra, timedOut });
    };
    try {
      child = spawn(cmd, args, { env: env ?? childEnv(), stdio: ['ignore', 'pipe', 'pipe'] });
    } catch (e) {
      finish(null, String(e?.message ?? e));
      return;
    }
    child.stdout.setEncoding('utf8');
    child.stderr.setEncoding('utf8');
    child.stdout.on('data', d => { stdout += d; });
    child.stderr.on('data', d => { stderr += d; });
    child.on('error', e => finish(null, (stderr ? '\n' : '') + e.message));
    child.on('close', code => finish(code));
    timer = setTimeout(() => {
      timedOut = true;
      child.kill('SIGTERM');
      setTimeout(() => { try { child.kill('SIGKILL'); } catch { /* gone */ } }, 5000).unref();
    }, timeoutMs);
    timer.unref?.();
  });
}

// One line, short enough for a version name (the day's headline is about 200 characters).
export function oneLine(text, max = 240) {
  const s = String(text ?? '').replace(/\s+/g, ' ').trim();
  return s.length > max ? `${s.slice(0, max - 1)}…` : s;
}

// The commands for a page and a headline: {info, update, create}, each an argv array. Both publish commands carry
// `--private`, and each is checked by refusedArgv before it is returned.
export function commands(outFile, config, headline) {
  const pub = config?.publish ?? {};
  const sheep = expandHome(pub.sheep);
  const space = pub.space;
  const name = flagSafe(oneLine(headline)) || 'daily update';
  if ((pub.tier ?? 'private') !== 'private') {
    throw new Error(`config.publish.tier ${JSON.stringify(pub.tier)} refused: the page carries his notes, so it is only ever published private (share it wider on spacesheep yourself)`);
  }
  if (typeof space !== 'string' || !space || space.startsWith('-')) {
    throw new Error(`config.publish.space ${JSON.stringify(space)} refused: it names no space`);
  }
  const tierFlag = TIER_FLAG;
  const title = flagSafe(pub.title ?? DEFAULT_TITLE) || DEFAULT_TITLE;
  const description = flagSafe(pub.description ??
    `Each day: how smoothly ${config?.app?.name ?? 'the page'} ran on the five main devices, the problems the notes named that the instruments missed, and a fix queue.`);
  const create = [sheep, 'publish', outFile, '--new', '--slug', space, '--title', title, tierFlag,
    '--description', description, '--as-rendered', '--name', name, '--json'];
  if (pub.emoji) create.splice(create.indexOf('--as-rendered'), 0, '--emoji', flagSafe(pub.emoji));
  // An update is a scheduled refresh: `--background` saves the version without moving the space to the top of his
  // Recent list (his words, 25 Oct 2026, to tell automatic updates from human ones; gyroscope
  // _service/service-spacesheep.md). A first deploy is never background. config.publish.background false turns it off.
  // `--private` on an update is the tier expected: sheep refuses the update when the live space is anything else.
  const update = [sheep, 'publish', outFile, '--space', space, tierFlag, '--as-rendered', '--name', name];
  if (pub.background !== false) update.push('--background');
  update.push('--json');
  for (const argv of [create, update]) {
    const why = refusedArgv(argv);
    if (why) throw new Error(why);
  }
  return {
    info: [sheep, 'info', space, '--json', '--max-bytes', '0'],
    update,
    create,
  };
}

function jsonLines(stdout) {
  const out = [];
  for (const line of String(stdout ?? '').split('\n')) {
    const s = line.trim();
    if (!s.startsWith('{')) continue;
    try { out.push(JSON.parse(s)); } catch { /* a line that is not a record */ }
  }
  return out;
}

// `sheep info --json` -> {exists: true, uuid, visibility, url} | {exists: false} | null (cannot tell).
export function parseInfo(stdout) {
  for (const row of jsonLines(stdout)) {
    if (row.found === false) return { exists: false };
    if (row.id || row.uuid) return { exists: true, uuid: row.id ?? row.uuid, visibility: row.visibility ?? null, url: row.url ?? null };
  }
  return null;
}

// `sheep publish --json` -> its record (the last JSON line), or null.
export function parsePublish(stdout) {
  const rows = jsonLines(stdout);
  return rows.length ? rows[rows.length - 1] : null;
}

// For logs: the argv as one shell-quoted line (never run through a shell).
export function shellLine(argv) {
  return argv.map(a => (/^[\w@%+=:,./-]+$/.test(a) ? a : `'${String(a).replace(/'/g, `'\\''`)}'`)).join(' ');
}

function tail(text, max = 300) {
  const s = String(text ?? '').trim().replace(new RegExp(escapeRe(homedir()), 'g'), '~');
  return s.length > max ? `…${s.slice(-max)}` : s;
}
function escapeRe(s) { return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }

function readHeadline(outFile) {
  try {
    return readFileSync(join(dirname(outFile), 'headline.txt'), 'utf8').split('\n')[0].trim() || null;
  } catch {
    return null;
  }
}

// publish(outFile, config, {dryRun, spawnImpl, headline, privateValues, home}) -> {published, dryRun, action:
// 'update'|'create'|null, command, ifNew?, url, sha, tier, why, output, scan, refused?, leaks?}. `headline` defaults
// to out/headline.txt beside the page. `privateValues` (default config.private, which loadConfig reads from
// ~/.config/jerk-daily.json) and `home` (default os.homedir()) say what the page is scanned for; `scan` = {keys,
// skipped} names the key paths scanned and those left out, never a value. A page holding one of them is not sent, a
// dry run included: `refused: 'private'`, `leaks` = [{where, line, key}], and `why` says where and which key.
export async function publish(outFile, config, { dryRun = false, spawnImpl = runCommand, headline, privateValues, home } = {}) {
  const base = { published: false, dryRun: Boolean(dryRun), action: null, command: null, url: null, sha: null, tier: null, why: null, output: null };
  if (!config?.publish?.space || !config?.publish?.sheep) return { ...base, why: 'config.publish names no space or no sheep command' };
  if (!existsSync(outFile)) return { ...base, why: `there is no page at ${tail(outFile)}` };
  const name = headline ?? readHeadline(outFile) ?? `${config.publish.title ?? DEFAULT_TITLE}: update`;
  let cmds;
  try {
    cmds = commands(outFile, config, name);
  } catch (e) {
    return { ...base, why: e.message };
  }

  // No private value leaves: the page and the words sent with it are scanned before anything runs, a dry run included.
  const { needles, skipped } = privateNeedles(privateValues ?? config.private ?? {}, { home: home ?? homedir(), page: true });
  const scan = { keys: needles.map((n) => n.key), skipped: skipped.map((s) => s.key) };
  const leaks = publishLeaks(outFile, [cmds.create, cmds.update], needles);
  if (leaks.length) {
    return { ...base, scan, refused: 'private', leaks,
      why: `${dryRun ? 'dry run: ' : ''}the page holds a private value (${leakWords(leaks)}): nothing was sent. Mask it where the page writes it; it is never published as it is` };
  }
  if (dryRun) {
    return { ...base, scan, command: shellLine(cmds.update), ifNew: shellLine(cmds.create), why: 'dry run: nothing was sent' };
  }

  const info = await spawnImpl(cmds.info[0], cmds.info.slice(1), { timeoutMs: 2 * MINUTE });
  const state = info?.code === 0 ? parseInfo(info.stdout) : null;
  if (!state) {
    const how = info?.timedOut ? 'timed out' : `exit ${info?.code}`;
    return { ...base, scan, command: shellLine(cmds.info),
      why: `could not tell whether the space ${config.publish.space} exists (sheep info ${how}): ${tail(info?.stderr || info?.stdout) || 'no answer'}` };
  }
  if (state.exists && String(state.visibility ?? '').toLowerCase() !== 'private') {
    return { ...base, scan, command: shellLine(cmds.info), url: state.url ?? null, tier: state.visibility ?? null,
      why: `the space ${config.publish.space} is ${state.visibility ? `${state.visibility}, not private` : 'of a visibility sheep info did not say'}: nothing was sent (the page carries his notes; make the space private again, or name another space)` };
  }
  const argv = state.exists ? cmds.update : cmds.create;
  const refused = refusedArgv(argv);
  if (refused) return { ...base, scan, command: shellLine(argv), why: refused };
  const res = await spawnImpl(argv[0], argv.slice(1), { timeoutMs: 15 * MINUTE });
  const record = parsePublish(res?.stdout);
  const ok = res?.code === 0 && record?.ok !== false;
  const said = record?.message ?? (Array.isArray(record?.failures) ? record.failures.join('; ') : null);
  return {
    ...base,
    scan,
    published: ok,
    action: state.exists ? 'update' : 'create',
    command: shellLine(argv),
    url: record?.url ?? state.url ?? null,
    sha: record?.sha ?? null,
    tier: record?.tier ?? state.visibility ?? null,
    why: ok ? null : `sheep publish ${res?.timedOut ? 'timed out' : `exit ${res?.code}`}: ${tail(said || res?.stderr || res?.stdout) || 'no answer'}`,
    output: tail(res?.stdout, 600) || null,
  };
}

#!/usr/bin/env node
// ratchet.mjs — the browser checks, held: a change may not add a failing check or a new error.
//
// It builds once into a directory of its own (leaving docs/ and the checkout untouched), runs tools/check.mjs
// with digest + stamp verification on every worker, and evaluates the run against test/check-baseline.json through
// the unified verdict engine (tools/lib/ratchet.mjs). A new failure is run once more in isolation on the EXACT same
// built bytes; pass 2 is validated independently and compared against the SAME baseline.
//
// The build is kept, by its source: a later run whose page is made from the same source serves the same bytes
// without building again (the source is the commit, and the bytes of each file tools/build.mjs reads, its READS,
// that git says is not as the commit has it; the name the build gives itself, dirty or behind; esbuild's binary;
// the options). It says which, and how long the build took:
// "build: made afresh in 41.2 s" or "build: reused, made at 17:02:11 (41.2 s then)". Kept builds that no run used
// for twelve hours go, and all but the six newest once an hour has passed (a run that is going says every ten minutes
// that it uses its build). --fresh builds anew and keeps nothing.
//
//   node tools/ratchet.mjs                          every section (builds once, or reuses the build of this source)
//   node tools/ratchet.mjs --fresh                  every section, on a build made afresh for this run alone
//   node tools/ratchet.mjs --build-only             make (or find) the build and say where it is and its sha256; no run
//   node tools/ratchet.mjs --filter Clocks --filter "Time + Color"     the sections a change touches
//   node tools/ratchet.mjs --jobs 4 --url <url>     as tools/check.mjs takes them
//   node tools/ratchet.mjs --serve-dir <dir> [--manifest <file>]       serve a verified prebuilt directory
//   node tools/ratchet.mjs --prebuilt [dir]         alias for --serve-dir (defaults to docs/)
//   node tools/ratchet.mjs --log run.log            judge a saved run (check.mjs or ratchet.mjs output)
//   node tools/ratchet.mjs --json verdict.json      also write the structured verdict JSON to a file
//   node tools/ratchet.mjs ... --tighten            take explicitly mended checks out of the baseline (whole valid runs only)
//   node tools/ratchet.mjs --log run.log --init [--also second.log]    a first baseline from a whole run
//   node tools/ratchet.mjs --log run.log --accept '<section>' '<words>' [--fingerprint <fp>] --why '<reason>'
//   node tools/ratchet.mjs ... --baseline <file>    another list than test/check-baseline.json (a trial)
//   node tools/ratchet.mjs --list                   the baseline by section, the largest group first; no run
//
// Exit 0: valid run, no new failures (or flaky-only after complete clean retry, per project flake policy).
// Exit 1: valid run, one or more NEW failures (including new errors or failures first seen in retry).
// Exit 2: invalid run (bad footer, truncated/crashed pass, digest/stamp mismatch, empty selection, wrong args).
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn, spawnSync, execFileSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import {
  WHOLE, VERDICT_MARKER,
  parseRun, validatePass, compare, reconcileRuns, evaluateRatchetTranscript,
  tighten, firstBaseline, baselineText, report, entryOf, baselineKeys,
  errorCheckItem, manifestFromDir, verifyManifestFiles,
} from './lib/ratchet.mjs';

if (process.env.NODE_TEST_CONTEXT) process.exit(0);
const here = path.dirname(fileURLToPath(import.meta.url)), repo = path.join(here, '..');
let BASELINE = path.join(repo, 'test', 'check-baseline.json');
const opt = {
  log: '', also: '', tighten: false, init: false, accept: null, why: '', on: '',
  fingerprint: '', jsonOut: '', serveDir: '', prebuilt: null, manifest: '', url: '',
  noMinify: false, skipGen: false, pass: [], list: false, fresh: false, buildOnly: false,
};
const argv = process.argv.slice(2);
for (let i = 0; i < argv.length; i++) {
  const a = argv[i];
  if (a === '--log') opt.log = argv[++i] || '';
  else if (a === '--also') opt.also = argv[++i] || '';
  else if (a === '--tighten') opt.tighten = true;
  else if (a === '--init') opt.init = true;
  else if (a === '--accept') opt.accept = { section: argv[++i] || '', what: argv[++i] || '' };
  else if (a === '--fingerprint') opt.fingerprint = argv[++i] || '';
  else if (a === '--why') opt.why = argv[++i] || '';
  else if (a === '--on') opt.on = argv[++i] || '';
  else if (a === '--baseline') BASELINE = path.resolve(argv[++i] || '');
  else if (a === '--list') opt.list = true;
  else if (a === '--json') opt.jsonOut = argv[++i] || '';
  else if (a === '--serve-dir') opt.serveDir = path.resolve(argv[++i] || '');
  else if (a === '--prebuilt') {
    const next = argv[i + 1];
    opt.prebuilt = next && !next.startsWith('-') ? path.resolve(argv[++i]) : path.join(repo, 'docs');
  }
  else if (a === '--manifest') opt.manifest = path.resolve(argv[++i] || '');
  else if (a === '--no-minify') opt.noMinify = true;
  else if (a === '--skip-gen') opt.skipGen = true;
  else if (a === '--fresh') opt.fresh = true;
  else if (a === '--build-only') opt.buildOnly = true;
  else if (a === '--url') { opt.url = argv[++i] || ''; opt.pass.push('--url', opt.url); }
  else if (a === '--filter' || a === '--filter-exact' || a === '--section-id' || a === '--jobs' || a === '-j') opt.pass.push(a, argv[++i] || '');
  else if (a === '-h' || a === '--help') {
    const head = fs.readFileSync(fileURLToPath(import.meta.url), 'utf8').split('\n').slice(1);
    console.log(head.slice(0, head.findIndex((l) => !l.startsWith('//'))).map((l) => l.replace(/^\/\/ ?/, '')).join('\n'));
    process.exit(0);
  }
  else { console.error(`unknown argument ${a} (node tools/ratchet.mjs --help)`); process.exit(2); }
}

const today = () => { const d = new Date(), two = (x) => String(x).padStart(2, '0'); return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`; };
const buildOf = () => { try { return execFileSync('git', ['-C', repo, 'rev-parse', '--short', 'HEAD'], { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim(); } catch { return ''; } };

const checkScript = path.join(here, 'check.mjs');
const buildScript = path.join(here, 'build.mjs');
const checkSrc = fs.existsSync(checkScript) ? fs.readFileSync(checkScript, 'utf8') : '';
const buildSrc = fs.existsSync(buildScript) ? fs.readFileSync(buildScript, 'utf8') : '';
const checkSupportsServeDir = checkSrc.includes('--serve-dir');
const checkSupportsExact = checkSrc.includes('--filter-exact');
const buildSupportsOutDir = buildSrc.includes('--out-dir');

// ------------------------------------------------------------------------------------------------ the kept builds
const KEPT = path.join(os.tmpdir(), 'orbiflow-ratchet-builds');
const KEEP_HOURS = 12, KEEP_NEWEST = 6;
const hashOf = (data) => crypto.createHash('sha256').update(data).digest('hex');
const secs = (ms) => `${(ms / 1000).toFixed(1)} s`;
const clock = (iso) => { const d = new Date(iso), two = (x) => String(x).padStart(2, '0'); return `${two(d.getHours())}:${two(d.getMinutes())}:${two(d.getSeconds())}`; };

/** What tools/build.mjs reads to make the page (its READS, with its GENERATORS), from its text; null when it cannot be read. */
function readsOfBuild(src = buildSrc) {
  const gen = /const GENERATORS = \[([\s\S]*?)\];/.exec(src), reads = /const READS = \[([^\]]*)\];/.exec(src);
  if (!gen || !reads) return null;
  const names = (s) => [...s.matchAll(/'([^']+)'/g)].map((m) => m[1]);
  const out = [];
  for (const part of reads[1].split(',').map((x) => x.trim()).filter(Boolean)) {
    if (part === '...GENERATORS') out.push(...names(gen[1]));
    else if (/^'[^']+'$/.test(part)) out.push(part.slice(1, -1));
    else return null;
  }
  return out;
}

/**
 * The files under the READS that are not as the commit has them (changed, added, taken away, not yet added), each
 * with the sha256 of its bytes now, as one digest; with the commit, that is every byte the build reads. null when
 * git cannot say (no checkout).
 */
function changesOfReads(reads) {
  let out;
  try {
    out = execFileSync('git', ['-C', repo, 'status', '--porcelain=v1', '-z', '--untracked-files=all', '--', ...reads],
      { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 64 * 1024 * 1024, env: { ...process.env, GIT_OPTIONAL_LOCKS: '0' } });
  } catch { return null; }
  const entries = out.split('\0').filter(Boolean), lines = [];
  for (let i = 0; i < entries.length; i++) {
    const status = entries[i].slice(0, 2), names = [entries[i].slice(3)];
    if (status[0] === 'R' || status[0] === 'C') names.push(entries[++i]);   // (a rename: its old name follows)
    for (const rel of names) {
      let bytes = '-';
      try { bytes = hashOf(fs.readFileSync(path.join(repo, rel))); } catch {}
      lines.push(`${status}\0${rel}\0${bytes}`);
    }
  }
  return { digest: hashOf(lines.sort().join('\n')), files: lines.length };
}

/**
 * The key of a build: everything its bytes are made from (the commit, the READS that differ from it and their bytes,
 * the name the build gives itself, esbuild's binary and version, the options). { key: null, why } when one of them
 * cannot be known.
 */
async function keyOfBuild({ noMinify, skipGen }) {
  const reads = readsOfBuild();
  if (!reads) return { key: null, why: 'tools/build.mjs names what it reads in a way this ratchet cannot read' };
  let rev = '';
  try { rev = execFileSync('git', ['-C', repo, 'rev-parse', 'HEAD'], { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim(); } catch {}
  const changes = rev ? changesOfReads(reads) : null;
  if (!changes) return { key: null, why: 'not a git checkout with a commit' };
  const { buildNameOf } = await import(pathToFileURL(buildScript).href);
  const { findEsbuildBin } = await import(pathToFileURL(path.join(here, 'lib', 'esbuild.mjs')).href);
  const bin = findEsbuildBin(repo);
  if (!bin) return { key: null, why: 'no esbuild binary here: the build fetches one with npx' };
  const version = (spawnSync(bin, ['--version'], { encoding: 'utf8' }).stdout || '').trim();
  const name = await buildNameOf(repo);
  const key = hashOf(JSON.stringify({ schema: 'orbiflow-ratchet-build/v1', rev, changes: changes.digest, build: name.build, mark: name.mark, esbuild: [bin, version], noMinify: Boolean(noMinify), skipGen: Boolean(skipGen) }));
  return { key, files: changes.files, build: name.build };
}

const RECORD = 'ratchet-build.json';
const recordOf = (dir) => { try { return JSON.parse(fs.readFileSync(path.join(dir, RECORD), 'utf8')); } catch { return null; } };
/** A kept build's record, written whole or not at all: a run that read half of one would take the build for broken. */
function writeRecord(dir, rec) {
  const tmp = path.join(dir, `.${RECORD}.${process.pid}`);
  fs.writeFileSync(tmp, `${JSON.stringify(rec, null, 1)}\n`);
  fs.renameSync(tmp, path.join(dir, RECORD));
}
/**
 * While this run serves a kept build, its record says so every ten minutes: the prune of another run (all but the six
 * newest go once an hour has passed) never takes away the build of a run that is still going, its retry pass included.
 */
let keepAlive = null;
function holdWhileServing(dir) {
  keepAlive = setInterval(() => { const rec = recordOf(dir); if (rec) { try { writeRecord(dir, { ...rec, lastUsedAt: new Date().toISOString() }); } catch {} } }, 10 * 60e3);
  keepAlive.unref();
}

/** The kept build of a key, when it is there whole: its manifest, else null. */
function keptManifest(dir, key) {
  const rec = recordOf(dir);
  if (!rec || rec.key !== key) return null;
  try {
    const manifest = JSON.parse(fs.readFileSync(path.join(dir, 'manifest.json'), 'utf8'));
    return verifyManifestFiles(dir, manifest).ok ? manifest : null;
  } catch { return null; }
}

/**
 * Kept builds no run used for twelve hours go, and all but the six newest once an hour has passed; a build cut off
 * while it was made goes after an hour. (A run says it uses its build every ten minutes while it goes: holdWhileServing.)
 */
function prune(keep) {
  let entries = [];
  try { entries = fs.readdirSync(KEPT, { withFileTypes: true }).filter((e) => e.isDirectory()); } catch { return; }
  const now = Date.now(), hour = 3600e3, rows = [];
  for (const e of entries) {
    const dir = path.join(KEPT, e.name);
    if (dir === keep) continue;
    let used = Date.parse(recordOf(dir)?.lastUsedAt || '');
    if (!Number.isFinite(used)) { try { used = fs.statSync(dir).mtimeMs; } catch { used = 0; } }
    rows.push({ dir, used, making: e.name.startsWith('.') });
  }
  const kept = rows.filter((r) => !r.making).sort((a, b) => b.used - a.used);
  for (const r of rows) {
    const age = now - r.used;
    const gone = r.making ? age > hour : age > KEEP_HOURS * hour || (kept.indexOf(r) >= KEEP_NEWEST - 1 && age > hour);
    if (gone) { try { fs.rmSync(r.dir, { recursive: true, force: true }); } catch {} }
  }
}

/**
 * The page built into a folder kept for its source, or the build an earlier run kept for the same source; with
 * --fresh, or when the source cannot be known, a build for this run alone. { dir, manifest, words } or { error }.
 */
async function pageBuilt({ noMinify, skipGen, fresh }) {
  const t0 = Date.now();
  const make = (dir) => {
    try {
      execFileSync(process.execPath, [buildScript, '--out-dir', dir, '--manifest', path.join(dir, 'manifest.json'), '--quiet', ...(noMinify ? ['--no-minify'] : []), ...(skipGen ? ['--skip-gen'] : [])],
        { cwd: repo, stdio: ['ignore', 'pipe', 'pipe'], encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
      return JSON.parse(fs.readFileSync(path.join(dir, 'manifest.json'), 'utf8'));
    } catch (err) {
      const detail = (err?.stderr || err?.message || String(err)).trim().split('\n').slice(-4).join(' | ');
      return { error: `isolated temp build failed: ${detail}` };
    }
  };
  const k = fresh ? { key: null, why: '--fresh' } : await keyOfBuild({ noMinify, skipGen }).catch((err) => ({ key: null, why: `its source could not be read: ${err?.message || err}` }));
  if (!k.key) {
    tempBuildDir = fs.mkdtempSync(path.join(os.tmpdir(), 'orbiflow-ratchet-'));
    const manifest = make(tempBuildDir);
    if (manifest.error) return manifest;
    return { dir: tempBuildDir, manifest, words: `build: made afresh in ${secs(Date.now() - t0)}, for this run alone (${k.why})` };
  }
  fs.mkdirSync(KEPT, { recursive: true });
  const dir = path.join(KEPT, k.key.slice(0, 32));
  const kept = keptManifest(dir, k.key);
  if (kept) {
    const rec = recordOf(dir);
    try { writeRecord(dir, { ...rec, lastUsedAt: new Date().toISOString() }); } catch {}
    return { dir, manifest: kept, kept: true, words: `build: reused, made at ${clock(rec.madeAt)} from the same source (${secs(rec.buildMs)} then; ${secs(Date.now() - t0)} now to find it)` };
  }
  const making = fs.mkdtempSync(path.join(KEPT, '.making-'));
  const manifest = make(making);
  if (manifest.error) { fs.rmSync(making, { recursive: true, force: true }); return manifest; }
  const buildMs = Date.now() - t0, now = new Date().toISOString();
  writeRecord(making, { key: k.key, madeAt: now, lastUsedAt: now, buildMs, build: k.build, files: k.files });
  // Put in its place only where none stands (no system renames a folder onto one that is not empty): of two runs of
  // the same source, the second finds the first's build there, whole, and serves that.
  let at = dir;
  try { fs.renameSync(making, dir); }
  catch {
    const other = keptManifest(dir, k.key);
    if (other) {
      fs.rmSync(making, { recursive: true, force: true });
      return { dir, manifest: other, kept: true, words: `build: made afresh in ${secs(buildMs)}, but another run kept the same source's build first: served from that` };
    }
    try { fs.rmSync(dir, { recursive: true, force: true }); fs.renameSync(making, dir); } catch { at = making; }   // (one that did not hold)
  }
  prune(at);
  return { dir: at, manifest, kept: true, words: `build: made afresh in ${secs(buildMs)}, kept for the next run of the same source` };
}

function runChecks(args) {
  return new Promise((resolve) => {
    const env = { ...process.env };
    delete env.NODE_TEST_CONTEXT;
    const child = spawn(process.execPath, [checkScript, ...args], { stdio: ['ignore', 'pipe', 'inherit'], env });
    let out = '';
    child.stdout.on('data', (d) => { out += d; process.stdout.write(d); });
    child.on('error', (err) => resolve({ out, code: 127, signal: null, error: err.message }));
    child.on('close', (code, signal) => resolve({ out, code, signal }));
  });
}

// The ratchet leaves only once what it wrote has gone out, as tools/check.mjs does. process.exit() straight after a long
// print to a pipe dropped what the reader had not taken yet: over ssh on Mon 14 Dec 2026, 15:58, the M5's whole run
// printed 186 of its 229 section records, no count and no verdict line, though it exited 0. stderr is waited for too:
// the words that say why --tighten or --init was refused are written there last. The promise never settles: the
// process ends when both writes' callbacks have come, each after everything written to its stream before it (with an
// error when the reader has gone away, and then at once).
const leave = (code) => new Promise(() => {
  process.exitCode = code;
  let open = 2;
  for (const stream of [process.stdout, process.stderr]) stream.write('', () => { if (--open === 0) process.exit(code); });
});

function emitVerdict(verdict) {
  console.log(`${VERDICT_MARKER}${JSON.stringify(verdict)}`);
  if (opt.jsonOut) {
    const outPath = path.resolve(opt.jsonOut);
    fs.mkdirSync(path.dirname(outPath), { recursive: true });
    fs.writeFileSync(outPath, `${JSON.stringify(verdict, null, 2)}\n`);
  }
}

if (opt.list) {
  if (!fs.existsSync(BASELINE)) { console.error(`no ${path.relative(repo, BASELINE)}`); process.exit(2); }
  const b = JSON.parse(fs.readFileSync(BASELINE, 'utf8')), by = new Map();
  for (const e of b.failing || []) { const g = by.get(e.section) || { n: 0, flaky: 0 }; g.n += 1; g.flaky += e.flaky ? 1 : 0; by.set(e.section, g); }
  const r = b.recorded || {};
  console.log(`${path.relative(repo, BASELINE)}: ${(b.failing || []).length} checks named in ${by.size} sections (${(b.failing || []).filter((e) => e.flaky).length} flaky); first recorded ${r.at || '?'} at build ${r.build || '?'}`);
  for (const [name, g] of [...by.entries()].sort((x, y) => y[1].n - x[1].n)) console.log(`${String(g.n).padStart(4)}${g.flaky ? ` (${g.flaky} flaky)` : ''}  ${name.length > 150 ? `${name.slice(0, 149)}…` : name}`);
  process.exit(0);
}

const listed = (() => {
  const env = { ...process.env };
  delete env.NODE_TEST_CONTEXT;
  const r = spawnSync(process.execPath, [checkScript, '--list'], { encoding: 'utf8', env });
  return r.status === 0 ? r.stdout.split('\n').map((l) => l.trim()).filter(Boolean) : [];
})();

let tempBuildDir = null;
let tempManifestPath = null;
const cleanup = () => {
  if (keepAlive) { clearInterval(keepAlive); keepAlive = null; }
  if (tempManifestPath) { try { fs.rmSync(tempManifestPath, { force: true }); } catch {} tempManifestPath = null; }
  if (tempBuildDir) { try { fs.rmSync(tempBuildDir, { recursive: true, force: true }); } catch {} tempBuildDir = null; }
};

try {
  // ------------------------------------------------------------------ saved log mode
  if (opt.log) {
    if (!fs.existsSync(opt.log)) { console.error(`no such file: ${opt.log}`); process.exit(2); }
    const text = fs.readFileSync(opt.log, 'utf8');
    if (opt.init) {
      const run = parseRun(text);
      if (!run.valid) { console.error(`cannot --init from invalid run: ${run.invalidReasons.join('; ')}`); process.exit(2); }
      const also = opt.also ? parseRun(fs.readFileSync(opt.also, 'utf8')) : null;
      if (also && !also.valid) { console.error(`cannot --init with invalid --also run: ${also.invalidReasons.join('; ')}`); process.exit(2); }
      const b = firstBaseline(run, { at: today(), build: buildOf(), on: opt.on || 'headless Chrome', also });
      fs.writeFileSync(BASELINE, baselineText(b));
      console.log(`${path.relative(repo, BASELINE)}: ${b.failing.length} failing checks named (${b.failing.filter((e) => e.flaky).length} of them flaky), of ${run.total} in ${run.sections.length} sections`);
      process.exit(0);
    }
    if (!fs.existsSync(BASELINE)) { console.error(`no ${path.relative(repo, BASELINE)}: make one from a whole run with --init`); process.exit(2); }
    let baseline = JSON.parse(fs.readFileSync(BASELINE, 'utf8'));
    const hasRerunOrReport = /\nratchet: |\n\d+ new failures? in \d+ sections?: run once more, alone/.test(`\n${text}`);
    let run;
    let verdict;
    if (hasRerunOrReport) {
      const ev = evaluateRatchetTranscript(text, baseline, {
        whole: listed.length > 0 && listed.every((name) => parseRun(text).sections.includes(name)),
        sectionsListed: listed.length || null,
      });
      run = ev.parsedPass1;
      verdict = ev;
    } else {
      run = parseRun(text);
      const whole = listed.length > 0 && listed.every((name) => run.sections.includes(name));
      verdict = reconcileRuns({ pass1: run, baseline, whole, sectionsListed: listed.length || null });
    }
    if (opt.accept) {
      if (!run.valid) { console.error(`cannot --accept from an invalid run: ${run.invalidReasons.join('; ')}`); process.exit(2); }
      if (!opt.why.trim()) { console.error('--accept needs --why "<the reason this failure is let onto main>"'); process.exit(2); }
      let entry = null;
      if (opt.accept.what === 'no error was logged') {
        const cands = (run.errors || []).filter((ef) => !ef.unfingerprinted && (opt.accept.section === WHOLE || ef.section === opt.accept.section));
        const picked = opt.fingerprint ? cands.filter((ef) => ef.fingerprint === opt.fingerprint) : cands;
        if (picked.length === 0) { console.error('no matching fingerprinted error found in the run'); process.exit(2); }
        if (picked.length > 1) {
          console.error(`multiple distinct errors in run; specify --fingerprint <fp>:\n${picked.map((e) => `  ${e.fingerprint}  [${e.section}] ${e.kind}: ${e.message}`).join('\n')}`);
          process.exit(2);
        }
        entry = entryOf(errorCheckItem(picked[0]), today(), { why: opt.why.trim() });
      } else {
        const c = run.checks.find((x) => x.section === opt.accept.section && x.what === opt.accept.what && x.status === 'FAIL');
        if (!c) { console.error('no failing check with that section and those words in the run'); process.exit(2); }
        entry = entryOf(c, today(), { why: opt.why.trim() });
      }
      if (!baselineKeys(baseline).has(baselineKeys({ failing: [entry] }).keys().next().value)) baseline.failing.push(entry);
      fs.writeFileSync(BASELINE, baselineText(baseline));
      console.log(`named in the baseline: [${entry.section.slice(0, 60)}] ${entry.what.slice(0, 120)}${entry.fingerprint ? ` (${entry.fingerprint})` : ''}`);
      // Re-evaluate after accepting
      const whole = listed.length > 0 && listed.every((name) => run.sections.includes(name));
      verdict = hasRerunOrReport
        ? evaluateRatchetTranscript(text, baseline, { whole, sectionsListed: listed.length || null })
        : reconcileRuns({ pass1: run, baseline, whole, sectionsListed: listed.length || null });
    }
    console.log('');
    for (const l of report(run, verdict, { baselinePath: path.relative(repo, BASELINE) })) console.log(l);
    if (verdict.valid && !verdict.whole) console.log(`(${run.sections.length} of ${listed.length || '?'} sections ran: the others are not judged)`);
    emitVerdict({ ...verdict, parts: undefined, parsedPass1: undefined, parsedPass2: undefined });
    if (opt.tighten) {
      if (!verdict.tightenAllowed) {
        console.error(`--tighten disabled: requires a valid, complete, whole run with zero new failures (valid=${verdict.valid}, whole=${verdict.whole}, fresh=${verdict.fresh.length})`);
        await leave(verdict.exitCode || 2);
      }
      if (verdict.mended.length) {
        baseline = tighten(baseline, verdict);
        fs.writeFileSync(BASELINE, baselineText(baseline));
        console.log(`${path.relative(repo, BASELINE)}: ${verdict.mended.length} mended taken out, ${baseline.failing.length} left${verdict.gone.length ? ` (${verdict.gone.length} gone left in for review)` : ''}`);
      }
    }
    await leave(verdict.exitCode);
  }

  // ------------------------------------------------------------------ live mode: G2 prepare build once
  if (!opt.init && !fs.existsSync(BASELINE)) {
    console.error(`no ${path.relative(repo, BASELINE)}: make one from a whole run with --init`);
    process.exit(2);
  }

  let serveDir = opt.serveDir || opt.prebuilt || '';
  let manifestPath = opt.manifest || '';
  let expectedManifest = null;
  const preflightErrors = [];

  if (!opt.url && checkSupportsServeDir) {
    if (serveDir) {
      const cand = manifestPath || (fs.existsSync(path.join(serveDir, 'manifest.json')) ? path.join(serveDir, 'manifest.json') : '');
      if (cand) {
        manifestPath = cand;
        try { expectedManifest = JSON.parse(fs.readFileSync(cand, 'utf8')); }
        catch (err) { preflightErrors.push(`failed to parse manifest ${cand}: ${err.message}`); }
        if (expectedManifest) {
          const checkDisk = verifyManifestFiles(serveDir, expectedManifest);
          if (!checkDisk.ok) preflightErrors.push(...checkDisk.reasons);
        }
      } else {
        try {
          expectedManifest = manifestFromDir(serveDir);
          tempManifestPath = path.join(os.tmpdir(), `orbiflow-ratchet-manifest-${crypto.randomUUID()}.json`);
          fs.writeFileSync(tempManifestPath, JSON.stringify(expectedManifest));
          manifestPath = tempManifestPath;
        } catch (err) {
          preflightErrors.push(`cannot serve ${serveDir}: ${err.message}`);
        }
      }
    } else if (buildSupportsOutDir) {
      const made = await pageBuilt({ noMinify: opt.noMinify, skipGen: opt.skipGen, fresh: opt.fresh });
      if (made.error) preflightErrors.push(made.error);
      else {
        serveDir = made.dir;
        manifestPath = path.join(made.dir, 'manifest.json');
        expectedManifest = made.manifest;
        const checkDisk = verifyManifestFiles(serveDir, expectedManifest);
        if (!checkDisk.ok) preflightErrors.push(...checkDisk.reasons);
        console.log(made.words);
        if (made.kept) holdWhileServing(made.dir);
      }
    }
  } else if (opt.url && manifestPath) {
    try { expectedManifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8')); }
    catch (err) { preflightErrors.push(`failed to parse manifest ${manifestPath}: ${err.message}`); }
  }

  if (preflightErrors.length > 0) {
    const invalidVerdict = {
      schema: 'orbiflow-verdict/v1',
      status: 'invalid',
      exitCode: 2,
      valid: false,
      invalidReasons: preflightErrors,
      whole: false,
      sectionsListed: listed.length || null,
      sectionsRan: 0,
      runId: null,
      retryRunId: null,
      build: expectedManifest ? {
        sourceRev: expectedManifest.sourceRev ?? null,
        sourceShortRev: expectedManifest.sourceShortRev ?? null,
        sourceDirty: expectedManifest.sourceDirty ?? null,
        sourceDigest: expectedManifest.sourceDigest ?? null,
        bundleStamp: expectedManifest.bundleStamp ?? null,
        servedSha256: null,
        servedMode: serveDir ? 'serve-dir' : 'temp-build',
      } : null,
      pass1: null,
      pass2: null,
      counts: { total: 0, failed: 0, known: 0, fresh: 0, flaky: 0, mended: 0, gone: 0, quiet: 0, unjudged: 0, baseline: 0 },
      fresh: [], known: [], flaky: [], mended: [], gone: [], quiet: [], unresolved: [], skips: [],
      errors: { pass1: [], pass2: [], globalPass1: [], globalPass2: [] },
      partialFresh: null,
      tightenAllowed: false,
    };
    console.log('');
    for (const l of report({ total: 0, sections: [], failed: 0, build: invalidVerdict.build }, invalidVerdict, { baselinePath: path.relative(repo, BASELINE) })) console.log(l);
    emitVerdict(invalidVerdict);
    cleanup();
    await leave(2);
  }

  if (opt.buildOnly) {
    console.log(`build: ${serveDir || opt.url}${expectedManifest ? `, index.html sha256 ${expectedManifest.indexSha256}, build ${expectedManifest.bundleStamp?.build || '?'}` : ''}${tempBuildDir ? ' (made for this run alone: gone now)' : ''}`);
    cleanup();
    process.exit(0);
  }

  const sharedBuildArgs = [];
  if (checkSupportsServeDir && serveDir && !opt.url) sharedBuildArgs.push('--serve-dir', serveDir);
  if (checkSupportsServeDir && manifestPath) sharedBuildArgs.push('--manifest', manifestPath);

  const pass1RunId = crypto.randomUUID();
  const pass1Args = [...opt.pass, ...sharedBuildArgs];
  if (checkSupportsServeDir) pass1Args.push('--run-id', pass1RunId, '--pass', '1');

  const r1 = await runChecks(pass1Args);
  const pass1 = parseRun(r1.out);
  const whole = listed.length > 0 && listed.every((name) => pass1.sections.includes(name));
  const requireManifest = Boolean(checkSupportsServeDir && expectedManifest);

  if (opt.init) {
    const v1Check = validatePass(pass1, { exitCode: r1.code, signal: r1.signal, expectedManifest, requireManifest });
    if (!v1Check.valid) { console.error(`cannot --init from invalid run: ${v1Check.invalidReasons.join('; ')}`); cleanup(); await leave(2); }
    const also = opt.also ? parseRun(fs.readFileSync(opt.also, 'utf8')) : null;
    if (also && !also.valid) { console.error(`cannot --init with invalid --also run: ${also.invalidReasons.join('; ')}`); cleanup(); await leave(2); }
    const b = firstBaseline(pass1, { at: today(), build: buildOf(), on: opt.on || 'headless Chrome', also });
    fs.writeFileSync(BASELINE, baselineText(b));
    console.log(`${path.relative(repo, BASELINE)}: ${b.failing.length} failing checks named (${b.failing.filter((e) => e.flaky).length} of them flaky), of ${pass1.total} in ${pass1.sections.length} sections`);
    cleanup();
    await leave(0);
  }

  let baseline = JSON.parse(fs.readFileSync(BASELINE, 'utf8'));
  const v1Check = validatePass(pass1, { exitCode: r1.code, signal: r1.signal, expectedManifest, requireManifest });

  let pass2 = null;
  let r2 = null;
  let retrySections = [];

  if (v1Check.valid) {
    const cmp1 = compare(pass1, baseline, { whole });
    retrySections = [...new Set(cmp1.fresh.map((c) => c.section))].filter((name) => name !== WHOLE);
    if (retrySections.length > 0) {
      console.log(`\n${cmp1.fresh.length} new failure${cmp1.fresh.length === 1 ? '' : 's'} in ${retrySections.length} section${retrySections.length === 1 ? '' : 's'}: run once more, alone`);
      // Strip previous filter & jobs args so retry runs the EXACT failed sections in isolation on the EXACT same built bytes
      const pass2Base = [];
      for (let i = 0; i < opt.pass.length; i += 2) {
        const k = opt.pass[i], v = opt.pass[i + 1];
        if (k === '--filter' || k === '--filter-exact' || k === '--section-id' || k === '--jobs' || k === '-j') continue;
        pass2Base.push(k, v);
      }
      const filterFlag = checkSupportsExact ? '--filter-exact' : '--filter';
      const pass2RunId = crypto.randomUUID();
      const pass2Args = [...pass2Base, ...sharedBuildArgs, '--jobs', '1', ...retrySections.flatMap((s) => [filterFlag, s])];
      if (checkSupportsServeDir) pass2Args.push('--run-id', pass2RunId, '--pass', '2');
      r2 = await runChecks(pass2Args);
      pass2 = parseRun(r2.out);
    }
  }

  const verdict = reconcileRuns({
    pass1,
    pass2,
    baseline,
    whole,
    sectionsListed: listed.length || null,
    pass1Exit: r1.code,
    pass2Exit: r2 ? r2.code : null,
    retrySections,
    expectedManifest,
    requireManifest,
    requireCompleteRetry: retrySections.length > 0,
  });

  if (verdict.valid && verdict.flaky.length) {
    console.log(`failed once and passed alone (${verdict.flaky.length}): not counted; a check that fails by turns is a fault of the check`);
    for (const c of verdict.flaky) console.log(`  - [${c.section.slice(0, 70)}] ${c.what.slice(0, 200)}`);
  }

  console.log('');
  for (const l of report(pass1, verdict, { baselinePath: path.relative(repo, BASELINE) })) console.log(l);
  if (verdict.valid && !verdict.whole) console.log(`(${pass1.sections.length} of ${listed.length || '?'} sections ran: the others are not judged)`);
  emitVerdict(verdict);

  if (opt.tighten) {
    if (!verdict.tightenAllowed) {
      console.error(`--tighten disabled: requires a valid, complete, whole run with zero new failures (valid=${verdict.valid}, whole=${verdict.whole}, fresh=${verdict.fresh.length})`);
      cleanup();
      await leave(verdict.exitCode || 2);
    }
    if (verdict.mended.length) {
      baseline = tighten(baseline, verdict);
      fs.writeFileSync(BASELINE, baselineText(baseline));
      console.log(`${path.relative(repo, BASELINE)}: ${verdict.mended.length} mended taken out, ${baseline.failing.length} left${verdict.gone.length ? ` (${verdict.gone.length} gone left in for review)` : ''}`);
    }
  }

  cleanup();
  await leave(verdict.exitCode);
} finally {
  cleanup();
}

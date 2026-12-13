#!/usr/bin/env node
// ratchet.mjs — the browser checks, held: a change may not add a failing check or a new error.
//
// It builds once into a unique temporary directory (leaving docs/ and the checkout untouched), runs tools/check.mjs
// with digest + stamp verification on every worker, and evaluates the run against test/check-baseline.json through
// the unified verdict engine (tools/lib/ratchet.mjs). A new failure is run once more in isolation on the EXACT same
// built bytes; pass 2 is validated independently and compared against the SAME baseline.
//
//   node tools/ratchet.mjs                          every section (builds once to temp dir)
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
import { fileURLToPath } from 'node:url';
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
  noMinify: false, skipGen: false, pass: [], list: false,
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
  else if (a === '--url') { opt.url = argv[++i] || ''; opt.pass.push('--url', opt.url); }
  else if (a === '--filter' || a === '--filter-exact' || a === '--section-id' || a === '--jobs' || a === '-j') opt.pass.push(a, argv[++i] || '');
  else if (a === '-h' || a === '--help') {
    console.log(fs.readFileSync(fileURLToPath(import.meta.url), 'utf8').split('\n').slice(1, 25).map((l) => l.replace(/^\/\/ ?/, '')).join('\n'));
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
        process.exit(verdict.exitCode || 2);
      }
      if (verdict.mended.length) {
        baseline = tighten(baseline, verdict);
        fs.writeFileSync(BASELINE, baselineText(baseline));
        console.log(`${path.relative(repo, BASELINE)}: ${verdict.mended.length} mended taken out, ${baseline.failing.length} left${verdict.gone.length ? ` (${verdict.gone.length} gone left in for review)` : ''}`);
      }
    }
    process.exit(verdict.exitCode);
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
      tempBuildDir = fs.mkdtempSync(path.join(os.tmpdir(), 'orbiflow-ratchet-'));
      serveDir = tempBuildDir;
      manifestPath = path.join(tempBuildDir, 'manifest.json');
      const buildArgs = [buildScript, '--out-dir', tempBuildDir, '--manifest', manifestPath, '--quiet'];
      if (opt.noMinify) buildArgs.push('--no-minify');
      if (opt.skipGen) buildArgs.push('--skip-gen');
      try {
        execFileSync(process.execPath, buildArgs, { cwd: repo, stdio: ['ignore', 'pipe', 'pipe'], encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
        expectedManifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
        const checkDisk = verifyManifestFiles(tempBuildDir, expectedManifest);
        if (!checkDisk.ok) preflightErrors.push(...checkDisk.reasons);
      } catch (err) {
        const detail = (err?.stderr || err?.message || String(err)).trim().split('\n').slice(-4).join(' | ');
        preflightErrors.push(`isolated temp build failed: ${detail}`);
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
    process.exit(2);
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
    if (!v1Check.valid) { console.error(`cannot --init from invalid run: ${v1Check.invalidReasons.join('; ')}`); cleanup(); process.exit(2); }
    const also = opt.also ? parseRun(fs.readFileSync(opt.also, 'utf8')) : null;
    if (also && !also.valid) { console.error(`cannot --init with invalid --also run: ${also.invalidReasons.join('; ')}`); cleanup(); process.exit(2); }
    const b = firstBaseline(pass1, { at: today(), build: buildOf(), on: opt.on || 'headless Chrome', also });
    fs.writeFileSync(BASELINE, baselineText(b));
    console.log(`${path.relative(repo, BASELINE)}: ${b.failing.length} failing checks named (${b.failing.filter((e) => e.flaky).length} of them flaky), of ${pass1.total} in ${pass1.sections.length} sections`);
    cleanup();
    process.exit(0);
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
      process.exit(verdict.exitCode || 2);
    }
    if (verdict.mended.length) {
      baseline = tighten(baseline, verdict);
      fs.writeFileSync(BASELINE, baselineText(baseline));
      console.log(`${path.relative(repo, BASELINE)}: ${verdict.mended.length} mended taken out, ${baseline.failing.length} left${verdict.gone.length ? ` (${verdict.gone.length} gone left in for review)` : ''}`);
    }
  }

  cleanup();
  process.exit(verdict.exitCode);
} finally {
  cleanup();
}

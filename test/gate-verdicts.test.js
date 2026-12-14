// G1 acceptance tests: unified verdict engine, full error collection & fingerprinting, independent pass validation,
// retry reconciliation across all keys, tighten guards, and cross-consumer parity (ratchet, main-check, mini-result).
// Before them, the ratchet's reading of a run and its verdict against the baseline (test/ratchet.test.js until Sun 13
// Dec 2026: the tests' spec, lane ids).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import * as LIB from '../tools/lib/ratchet.mjs';
import { parseRun, compare, tighten, firstBaseline, baselineText, baselineKeys, report, keyOf, fingerprintError, WHOLE } from '../tools/lib/ratchet.mjs';
import { judgeRun } from '../tools/lib/main-check.mjs';
import { ratchetOf } from '../tools/jerk-daily/lab/mini-result.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const REPO = path.join(HERE, '..');
const REAL_BASELINE = JSON.parse(fs.readFileSync(path.join(HERE, 'check-baseline.json'), 'utf8'));

function runRatchetCli(args) {
  const env = { ...process.env };
  delete env.NODE_TEST_CONTEXT;
  return spawnSync(process.execPath, [path.join(REPO, 'tools', 'ratchet.mjs'), ...args], { encoding: 'utf8', env });
}

/** Build a valid structured single-pass transcript matching tools/check.mjs's JSONL protocol. */
function makeStructuredPass({
  runId = 'run-1',
  pass = 1,
  sections = [],
  globalErrors = [],
  servedSha256 = 'a'.repeat(64),
  loadedBuild = 'da31302',
  loadedBuildTs = '2026-12-13T00:00:00.000Z',
  workerDigests = null,
  workersCrashed = 0,
  workersSpawned = 1,
  workersCompleted = 1,
  dropRunRecord = false,
  footerOverride = null,
  corruptSectionJson = false,
  extraDeclaredSection = null,
} = {}) {
  const lines = [];
  const expectedManifest = {
    schema: LIB.MANIFEST_SCHEMA,
    sourceRev: 'da3130278b697f36299bf17a9ccd83876644a8dc',
    sourceShortRev: loadedBuild,
    sourceDirty: false,
    sourceDigest: 'b'.repeat(64),
    bundleStamp: { build: loadedBuild, buildTs: loadedBuildTs },
    entry: 'index.html',
    indexSha256: servedSha256,
    files: { 'index.html': { bytes: 100, sha256: servedSha256 } },
  };
  const selectedSections = sections.map((s) => ({ id: LIB.sectionIdOf(s.name), name: s.name, weight: 10, solo: false }));
  if (extraDeclaredSection) selectedSections.push({ id: LIB.sectionIdOf(extraDeclaredSection), name: extraDeclaredSection, weight: 10, solo: false });

  lines.push(`${LIB.PLAN_MARKER}${JSON.stringify({
    schema: LIB.PLAN_SCHEMA,
    runId,
    pass,
    startedAt: loadedBuildTs,
    sourceRev: expectedManifest.sourceRev,
    sourceShortRev: loadedBuild,
    sourceDirty: false,
    sourceDigest: expectedManifest.sourceDigest,
    servedMode: 'temp-build',
    servedUrl: 'http://127.0.0.1:45678/index.html',
    expectedManifest,
    deviceProfile: 'mixed',
    workers: workersSpawned,
    filters: [],
    totalListedSections: selectedSections.length,
    selectedSections,
    skippedSections: [],
  })}`);

  let totalCount = 0;
  let totalFailed = 0;
  let totalUnjudged = 0;
  const allSecErrs = [];

  for (const s of sections) {
    lines.push(`# ${s.name}`);
    const seen = new Map();
    const checkRecs = [];
    let sCount = 0;
    let sFail = 0;
    let sUnjudged = 0;
    for (const c of s.checks || []) {
      const status = c.status || 'ok';
      const extra = c.id ? { id: c.id, params: c.params } : (c.params !== undefined ? { params: c.params } : null);
      const baseKey = LIB.keyOf(s.name, c.what, 0, extra);
      const nth = seen.get(baseKey) || 0;
      seen.set(baseKey, nth + 1);
      const key = extra ? LIB.keyOf(s.name, c.what, 0, extra) : LIB.keyOf(s.name, c.what, nth);
      if (status === 'n/a') {
        sUnjudged++;
        lines.push(`n/a  ${c.what}  (not judged: ${c.reason || 'late clock'})`);
      } else {
        sCount++;
        if (status === 'FAIL') sFail++;
        lines.push(`${status === 'ok' ? 'ok  ' : 'FAIL'} ${c.what}${c.more ? `  ${c.more}` : ''}`);
      }
      checkRecs.push({
        section: s.name,
        sectionId: LIB.sectionIdOf(s.name),
        what: c.what,
        more: c.more || '',
        status,
        nth: nth + 1,
        key,
        ...(c.id ? { id: c.id } : {}),
        ...(c.params !== undefined ? { params: c.params } : {}),
        ...(c.reason ? { reason: c.reason } : {}),
        ...(c.fingerprint ? { fingerprint: c.fingerprint } : {}),
        ...(c.errorFingerprint ? { errorFingerprint: c.errorFingerprint } : {}),
      });
    }
    const secErrs = LIB.aggregateErrors((s.errors || []).map((e) => ({ section: s.name, phase: 'run', ...e })));
    for (const e of secErrs) allSecErrs.push(e);
    totalCount += sCount;
    totalFailed += sFail;
    totalUnjudged += sUnjudged;
    const secRecord = {
      schema: LIB.SECTION_SCHEMA,
      runId: s.runIdOverride || runId,
      sectionId: LIB.sectionIdOf(s.name),
      section: s.name,
      workerId: s.workerId || 'worker-1',
      servedSha256: s.servedSha256 || servedSha256,
      loadedBuild,
      loadedBuildTs,
      status: s.status || (sFail > 0 ? 'fail' : 'ok'),
      ms: 50,
      count: sCount,
      passed: sCount - sFail,
      failed: sFail,
      unjudged: sUnjudged,
      checks: checkRecs,
      errors: secErrs,
    };
    if (corruptSectionJson) lines.push(`${LIB.SECTION_MARKER}{broken json`);
    else lines.push(`${LIB.SECTION_MARKER}${JSON.stringify(secRecord)}`);
  }

  const globalAgg = LIB.aggregateErrors(globalErrors.map((e) => ({ section: LIB.WHOLE, phase: 'global', ...e })));
  const allAgg = LIB.aggregateErrors([...allSecErrs, ...globalAgg]);
  totalCount++;
  if (allAgg.length > 0) totalFailed++;
  const errShown = allAgg.slice(0, 3).map((e) => e.sample || e.message).join(' | ');
  const errMore = allAgg.length > 3 ? ` (+${allAgg.length - 3} more)` : '';
  lines.push(`${allAgg.length === 0 ? 'ok  ' : 'FAIL'} no error was logged${allAgg.length ? `  ${errShown}${errMore}` : ''}`);
  const footer = footerOverride ?? `${totalCount - totalFailed} of ${totalCount} checks passed${totalUnjudged ? `; ${totalUnjudged} not judged on this machine` : ''} (0.5s, ${workersSpawned} workers)`;
  if (footer) lines.push(footer);

  if (!dropRunRecord) {
    const digests = workerDigests || [{ workerId: 'worker-1', ok: true, servedSha256, loadedBuild, loadedBuildTs, swControlled: false }];
    lines.push(`${LIB.RUN_MARKER}${JSON.stringify({
      schema: LIB.RUN_SCHEMA,
      runId,
      pass,
      endedAt: loadedBuildTs,
      ms: 500,
      exitKind: workersCrashed > 0 ? 'invalid' : totalFailed > 0 ? 'check_fail' : 'ok',
      invalidReasons: [],
      sourceRev: expectedManifest.sourceRev,
      sourceShortRev: loadedBuild,
      sourceDirty: false,
      sourceDigest: expectedManifest.sourceDigest,
      bundleStamp: expectedManifest.bundleStamp,
      servedSha256,
      workers: { requested: workersSpawned, spawned: workersSpawned, completed: workersCompleted, crashed: workersCrashed, digests },
      sections: { selected: selectedSections.length, completed: sections.length, missing: extraDeclaredSection ? [extraDeclaredSection] : [], skipped: [] },
      totals: { total: totalCount, passed: totalCount - totalFailed, failed: totalFailed, unjudged: totalUnjudged },
      footer,
      globalErrors: globalAgg,
      allErrorFingerprints: allAgg,
    })}`);
  }
  return lines.join('\n');
}

// ------------------------------------------------------------------------------------------------ The ratchet's reading of a run
// (test/ratchet.test.js until Sun 13 Dec 2026) The ratchet's reading of a run of the browser checks and its verdict against
// the checks known to fail on main (tools/lib/ratchet.mjs), without a browser. The rule it holds: a change may not add a
// failing check.
const RUN = [
  '# tree d44c781 0 changed, 2026-12-11 18:02',
  '# the title\'s row',
  'ok   the title is on one line',
  'FAIL a phone 390 px wide: one line still  (the title at 10 px, the row 32 px tall)',
  'ok   every key is 44 px to hit  (44, 44, 46)',
  'ok   every key is 44 px to hit  (44, 44, 44)',
  '# his note of Sat 5 Dec 2026: the Jets',
  'FAIL the Jets flow at once   k=3333&print=jets: 0 px moved',
  'n/a  the frame clock is on time  (12 ms)  (not judged: the browser\'s frame clock is late)',
  'FAIL section "his note of Sun 6 Dec 2026, 22:54: the views" threw  page.evaluate: TypeError: x is null',
  '    at somewhere (a line of a stack that is no check)',
  'FAIL no error was logged  page.evaluate: TypeError: x is null',
  '3 of 7 checks passed; 1 not judged on this machine (the lines that begin n/a) (12.0s, 4 workers)',
  '',
  'Top 15 slowest sections:',
  '   98.59s  (w=16)  the title\'s row',
  '# check exit 1',
].join('\n');

test('a run is read: sections, each check\'s words apart from what it measured, the same words twice, a section that threw', () => {
  const run = parseRun(RUN);
  assert.deepEqual(run.sections, ['the title\'s row', 'his note of Sat 5 Dec 2026: the Jets']);
  assert.equal(run.total, 7);
  assert.equal(run.failed, 4);
  assert.match(run.said, /^3 of 7 checks passed/);
  const f = run.checks.filter((c) => c.status === 'FAIL');
  assert.deepEqual(f.map((c) => [c.section, c.what]), [
    ['the title\'s row', 'a phone 390 px wide: one line still'],
    ['his note of Sat 5 Dec 2026: the Jets', 'the Jets flow at once'],
    ['his note of Sun 6 Dec 2026, 22:54: the views', 'the section threw'],
    [WHOLE, 'no error was logged'],
  ]);
  assert.equal(f[0].more, '(the title at 10 px, the row 32 px tall)');
  assert.equal(f[1].more, 'k=3333&print=jets: 0 px moved');
  // the same words twice in a section are two checks
  const twice = run.checks.filter((c) => c.what === 'every key is 44 px to hit');
  assert.equal(twice.length, 2);
  assert.notEqual(twice[0].key, twice[1].key);
  assert.equal(twice[0].key, keyOf('the title\'s row', 'every key is 44 px to hit'));
  assert.equal(run.checks.filter((c) => c.status === 'n/a').length, 1);
  // a section may say of itself that no error was logged: only the line before the count is the run's own
  const inner = parseRun('# a\nok   one\nok   no error was logged\n# b\nok   two\nFAIL no error was logged  x\n    at a line of its stack\n3 of 4 checks passed\n');
  assert.deepEqual(inner.checks.map((c) => c.section), ['a', 'a', 'b', WHOLE]);
  // a run that did not finish says nothing of its count
  assert.equal(parseRun(RUN.split('\n').slice(0, 5).join('\n')).said, '');
});

const at = '2026-12-11';
const named = (section, what, extra = {}) => ({ section, what, since: at, ...extra });

test('a failure the baseline does not name is new; a named one is known; a named one that passes is mended', () => {
  const run = parseRun(RUN);
  const baseline = { failing: [
    named('the title\'s row', 'a phone 390 px wide: one line still'),
    named('the title\'s row', 'the title is on one line'),                       // passes now: mended
    named('the title\'s row', 'a check that was renamed'),                       // no such words any more: gone
    named('the title\'s row', 'every key is 44 px to hit', { nth: 2, flaky: true }), // flaky and passing: stays
    named('a section that did not run', 'something'),                           // not judged
  ] };
  const v = compare(run, baseline);
  assert.deepEqual(v.fresh.map((c) => c.what), ['the Jets flow at once', 'the section threw', 'no error was logged']);
  assert.deepEqual(v.known.map((c) => c.what), ['a phone 390 px wide: one line still']);
  assert.deepEqual(v.mended.map((e) => e.what), ['the title is on one line']);
  assert.deepEqual(v.gone.map((e) => e.what), ['a check that was renamed']);
  assert.deepEqual(v.quiet.map((e) => e.what), ['every key is 44 px to hit']);
  const lines = report(run, v).join('\n');
  assert.match(lines, /ratchet: 7 checks in 2 sections; 4 fail, 3 of them NEW/);
  assert.match(lines, /NEW failures \(3\)/);
  assert.match(lines, /\[his note of Sat 5 Dec 2026: the Jets\] the Jets flow at once {2}\(k=3333&print=jets: 0 px moved\)/);
  // (what was measured is shown once in brackets, whether the check wrote it in brackets or not)
  assert.ok(!lines.includes('(('), lines);
  assert.match(lines, /mended \(1\)/);
  assert.match(lines, /gone \(1\)/);
  assert.match(lines, /1 flaky check named in the baseline passed this time and stays in/);
});

test('a few sections that log no error do not mend the run\'s own last check: only a whole run does; blanket error entries never mask concrete errors', () => {
  const part = parseRun('# a\nok   one\nok   no error was logged\n2 of 2 checks passed (1.0s, 1 workers)\n');
  const fpX = fingerprintError({ kind: 'logged', message: 'x', section: WHOLE, phase: 'global' });
  const blanket = { failing: [named(WHOLE, 'no error was logged'), named('a', 'one')] };
  const narrow = { failing: [named(WHOLE, 'no error was logged', { fingerprint: fpX.fingerprint, errorFingerprint: { kind: fpX.kind, message: fpX.message, frame: fpX.frame } }), named('a', 'one')] };
  assert.deepEqual(compare(part, blanket, { whole: false }).mended.map((e) => e.what), ['one']);
  assert.deepEqual(compare(part, blanket, { whole: true }).mended.map((e) => e.what), ['no error was logged', 'one']);
  assert.deepEqual(compare(part, narrow, { whole: false }).mended.map((e) => e.what), ['one']);
  assert.deepEqual(compare(part, narrow, { whole: true }).mended.map((e) => e.what), ['no error was logged', 'one']);
  // blanket entry MUST NOT exempt any concrete error; narrow fingerprint matches only that error
  const bad = parseRun('# a\nok   one\nFAIL no error was logged  x\n1 of 2 checks passed\n');
  assert.equal(compare(bad, blanket, { whole: false }).known.length, 0);
  assert.equal(compare(bad, blanket, { whole: false }).fresh.length, 1);
  assert.equal(compare(bad, narrow, { whole: false }).known.length, 1);
  assert.equal(compare(bad, narrow, { whole: false }).fresh.length, 0);
  const different = parseRun('# a\nok   one\nFAIL no error was logged  TypeError: New\n1 of 2 checks passed\n');
  assert.equal(compare(different, narrow, { whole: false }).known.length, 0);
  assert.equal(compare(different, narrow, { whole: false }).fresh.length, 1);
  assert.equal(compare(bad, { failing: [] }, { whole: false }).fresh.length, 1);
});

test('tightening takes out explicitly mended checks, keeps gone checks for review, and refuses partial or invalid verdicts', () => {
  const run = parseRun(RUN);
  const baseline = { about: 'x', recorded: {}, failing: [
    named('the title\'s row', 'a phone 390 px wide: one line still'),
    named('the title\'s row', 'the title is on one line'),
    named('the title\'s row', 'a check that was renamed'),
    named('a section that did not run', 'something'),
  ] };
  const cmp = compare(run, baseline);
  // Default tighten removes ONLY mended; disappeared/renamed (`gone`) stays in baseline
  const t = tighten(baseline, cmp);
  assert.deepEqual(t.failing.map((e) => e.what), ['a phone 390 px wide: one line still', 'a check that was renamed', 'something']);
  assert.equal(t.about, 'x');
  // Partial or invalid verdicts are refused by tighten
  assert.deepEqual(tighten(baseline, { ...cmp, whole: false }).failing.map((e) => e.what), baseline.failing.map((e) => e.what));
  assert.deepEqual(tighten(baseline, { ...cmp, valid: false }).failing.map((e) => e.what), baseline.failing.map((e) => e.what));
  // with everything named (narrow error fingerprints recorded by firstBaseline), nothing is new
  const all = firstBaseline(run, { at, build: 'd44c781', on: 'a test' });
  const v = compare(run, all);
  assert.equal(v.fresh.length, 0);
  assert.equal(v.known.length, 4);
  assert.match(report(run, v)[0], /4 fail, each named in test\/check-baseline\.json/);
  // mutating the logged error to a new one fails fresh even against firstBaseline
  const mutated = parseRun(RUN.replace('FAIL no error was logged  page.evaluate: TypeError: x is null', 'FAIL no error was logged  TypeError: BrandNew'));
  const vm = compare(mutated, all);
  assert.equal(vm.fresh.length, 1);
  assert.equal(vm.known.length, 3);
});

test('a first baseline from two runs of one tree marks the checks that failed in one of them', () => {
  const first = parseRun(RUN);
  const second = parseRun(RUN.replace('FAIL the Jets flow at once   k=3333&print=jets: 0 px moved', 'ok   the Jets flow at once').replace('ok   the title is on one line', 'FAIL the title is on one line  (two lines)'));
  const b = firstBaseline(first, { at, build: 'd44c781', on: 'a test', also: second });
  const by = baselineKeys(b);
  assert.equal(b.failing.length, 5);
  assert.equal(by.get(keyOf('his note of Sat 5 Dec 2026: the Jets', 'the Jets flow at once')).flaky, true);
  assert.equal(by.get(keyOf('the title\'s row', 'the title is on one line')).flaky, true);
  assert.equal(by.get(keyOf('the title\'s row', 'a phone 390 px wide: one line still')).flaky, undefined);
  assert.deepEqual(b.recorded, { at, build: 'd44c781', on: 'a test' });
  // the file is one entry to a line, and reads back as it was written
  const text = baselineText(b);
  assert.deepEqual(JSON.parse(text), b);
  assert.equal(text.split('\n').filter((l) => l.startsWith('  {')).length, 5);
  assert.deepEqual(JSON.parse(baselineText({ about: 'x', recorded: {}, failing: [] })), { about: 'x', recorded: {}, failing: [] });
});

test('a run with no failure and an empty baseline: nothing to say but the count', () => {
  const run = parseRun('# a\nok   one\nok   two\n2 of 2 checks passed (1.0s, 1 workers)\n');
  const v = compare(run, { failing: [] });
  assert.deepEqual(report(run, v), ['ratchet: 2 checks in 1 section; 0 fail']);
});

test('the baseline in the repository reads, names each check once, and names only sections the checks have', () => {
  const file = fileURLToPath(new URL('./check-baseline.json', import.meta.url));
  const b = JSON.parse(fs.readFileSync(file, 'utf8'));
  assert.ok(Array.isArray(b.failing) && b.about && b.recorded, 'about, recorded, failing');
  assert.equal(baselineKeys(b).size, b.failing.length, 'no check is named twice');
  for (const e of b.failing) assert.ok(e.section && e.what && /^\d{4}-\d\d-\d\d$/.test(e.since), JSON.stringify(e).slice(0, 120));
  // it is written one entry to a line, as the tool writes it (a hand edit that breaks this is rewritten by --tighten)
  assert.equal(baselineText(b), fs.readFileSync(file, 'utf8'));
  // the sections of tools/check.mjs, as it lists them (the list needs no browser)
  const env = { ...process.env };
  delete env.NODE_TEST_CONTEXT;                       // (under `node --test` the check would leave at once)
  const r = spawnSync(process.execPath, [fileURLToPath(new URL('../tools/check.mjs', import.meta.url)), '--list'], { encoding: 'utf8', env });
  assert.equal(r.status, 0, r.stderr.slice(0, 300));
  const sections = new Set(r.stdout.split('\n').map((l) => l.trim()).filter(Boolean));
  assert.ok(sections.size > 100, `${sections.size} sections listed`);
  const lost = [...new Set(b.failing.map((e) => e.section))].filter((name) => name !== WHOLE && !sections.has(name));
  assert.deepEqual(lost, [], 'a section the baseline names is no longer in tools/check.mjs: if it was renamed, run the ratchet on it with --tighten and look at what it says is gone');
});

// ------------------------------------------------------------------------------------------------ G1 Probe regressions
test('G1 probe 1: blanket "(the whole run) no error was logged" in test/check-baseline.json never masks TypeError: New', () => {
  const run = LIB.parseRun('# S\nok   A\nFAIL no error was logged  TypeError: New\n1 of 2 checks passed\n');
  assert.equal(run.valid, true);
  const cmp = LIB.compare(run, REAL_BASELINE, { whole: false });
  assert.equal(cmp.known.length, 0, 'blanket entry must NOT classify TypeError: New as known');
  assert.equal(cmp.fresh.length, 1, 'TypeError: New must be fresh');
  assert.match(cmp.fresh[0].fingerprint, /^fp:[0-9a-f]{16}$/);
  assert.equal(cmp.fresh[0].errorFingerprint.message, 'TypeError: New');
});

test('G1 probe 2: footer total/passed mismatch is flagged invalid (exit 2) across all consumers', () => {
  const raw = '# S\nok   A\nok   no error was logged\n2 of 3 checks passed\n';
  const parsed = LIB.parseRun(raw);
  assert.equal(parsed.total, 2);
  assert.equal(parsed.failed, 0);
  assert.equal(parsed.valid, false);
  assert.ok(parsed.invalidReasons.some((r) => /footer total mismatch/.test(r)), parsed.invalidReasons.join('; '));

  const transcript = `${raw}ratchet: 2 checks in 1 section; 0 fail\n`;
  const j = judgeRun(transcript, { failing: [] }, { whole: false });
  assert.equal(j.finished, false);
  assert.equal(j.valid, false);
  assert.equal(j.exitCode, 2);

  const m = ratchetOf({ text: transcript, code: 0, lib: LIB, baseline: { failing: [] } });
  assert.equal(m.ratchet.complete, false);
  assert.equal(m.ratchet.valid, false);
  assert.equal(m.checks.complete, false);
});

test('G1 probe 3a & 3b: truncated retry -> Invalid (exit 2); retry with new failure B -> Fresh (exit 1) across all consumers', () => {
  const base = '# S\nFAIL A\nok   B\nok   no error was logged\n2 of 3 checks passed\n1 new failure in 1 section: run once more, alone\n# S\nok   A\n';
  const fakeHead = 'ratchet: 3 checks in 1 section; 1 fail, each named in test/check-baseline.json\n';

  // 3a: truncated retry (no footer in pass 2)
  const cutTranscript = base + fakeHead;
  const evCut = LIB.evaluateRatchetTranscript(cutTranscript, { failing: [] }, { whole: false });
  const jCut = judgeRun(cutTranscript, { failing: [] }, { whole: false });
  const mCut = ratchetOf({ text: cutTranscript, code: 0, lib: LIB, baseline: { failing: [] } });
  assert.equal(evCut.status, 'invalid');
  assert.equal(evCut.exitCode, 2);
  assert.equal(jCut.finished, false);
  assert.equal(jCut.exitCode, 2);
  assert.equal(mCut.ratchet.complete, false);
  assert.equal(mCut.ratchet.freshCount, null);

  // 3b: retry where A passes and B fails for the first time
  const newFailTranscript = `${base}FAIL B\nok   no error was logged\n2 of 3 checks passed\n${fakeHead}`;
  const evNew = LIB.evaluateRatchetTranscript(newFailTranscript, { failing: [] }, { whole: false });
  const jNew = judgeRun(newFailTranscript, { failing: [] }, { whole: false });
  const mNew = ratchetOf({ text: newFailTranscript, code: 1, lib: LIB, baseline: { failing: [] } });
  assert.equal(evNew.status, 'fresh');
  assert.equal(evNew.exitCode, 1);
  assert.deepEqual(evNew.fresh.map((c) => [c.what, c.attempt]), [['B', 'retry-only']]);
  assert.deepEqual(evNew.flaky.map((c) => c.what), ['A']);
  assert.equal(jNew.finished, true);
  assert.equal(jNew.exitCode, 1);
  assert.deepEqual(jNew.fresh.map((c) => c.what), ['B']);
  assert.deepEqual(jNew.byTurns.map((c) => c.what), ['A']);
  assert.equal(mNew.ratchet.complete, true);
  assert.equal(mNew.ratchet.freshCount, 1);
  assert.deepEqual(mNew.ratchet.fresh.map((c) => c.what), ['B']);
  assert.deepEqual(mNew.ratchet.flakyOnce.map((c) => c.what), ['A']);
});

// ------------------------------------------------------------------------------------------------ Error collection & fingerprinting
test('full error set compared even when display truncates at 3: 3 known errors + 4th new error -> Fresh (exit 1)', () => {
  const e1 = { kind: 'pageerror', message: 'TypeError: Known One', stack: 'TypeError: Known One\n    at drawA (http://127.0.0.1:41001/index.html:1:100)' };
  const e2 = { kind: 'pageerror', message: 'TypeError: Known Two', stack: 'TypeError: Known Two\n    at drawB (http://127.0.0.1:41001/index.html:1:200)' };
  const e3 = { kind: 'console.error', message: 'WebGL warning: Known Three', location: { url: 'http://127.0.0.1:41001/index.html' } };
  const e4 = { kind: 'pageerror', message: 'RangeError: Fourth Brand New', stack: 'RangeError: Fourth Brand New\n    at stepX (http://127.0.0.1:41001/index.html:1:999)' };

  const baseline = {
    failing: [e1, e2, e3].map((e) => {
      const fp = LIB.fingerprintError({ ...e, section: 'SecA', phase: 'run' });
      return { section: 'SecA', what: 'no error was logged', fingerprint: fp.fingerprint, errorFingerprint: { kind: fp.kind, message: fp.message, frame: fp.frame, section: 'SecA' }, since: '2026-12-12' };
    }),
  };

  // Run has all 4 errors (on a different loopback port to verify port volatility stripping!)
  const e4AltPort = { ...e4, stack: e4.stack.replace('41001', '59999') };
  const text = makeStructuredPass({
    sections: [{
      name: 'SecA',
      checks: [{ what: 'renders', status: 'ok' }],
      errors: [
        { ...e1, stack: e1.stack.replace('41001', '59999') },
        { ...e2, stack: e2.stack.replace('41001', '59999') },
        { ...e3, location: { url: 'http://127.0.0.1:59999/index.html' } },
        e4AltPort,
      ],
    }],
  });
  // Verify human summary displayed only 3 examples (+1 more), while structured run kept ALL 4
  assert.match(text, /FAIL no error was logged {2}.*\(\+1 more\)/);
  const run = LIB.parseRun(text);
  assert.equal(run.valid, true);
  assert.equal(run.errors.length, 4);

  const verdict = LIB.reconcileRuns({ pass1: run, baseline, whole: true, pass1Exit: 1 });
  assert.equal(verdict.valid, true);
  assert.equal(verdict.status, 'fresh');
  assert.equal(verdict.exitCode, 1);
  assert.equal(verdict.known.length, 3);
  assert.equal(verdict.fresh.length, 1);
  assert.equal(verdict.fresh[0].errorFingerprint.message, 'RangeError: Fourth Brand New');
  assert.equal(verdict.fresh[0].errorFingerprint.frame, 'stepX@index.html');
  assert.equal(verdict.fresh[0].section, 'SecA');
});

test('error normalization strips volatile local roots/ports/uuids without collapsing distinct errors, and retains multiplicity', () => {
  const a = LIB.fingerprintError({
    kind: 'pageerror',
    message: 'TypeError: null in /Users/alice/work/orbiflow/src/clocks.js:88:12 at http://127.0.0.1:51234/index.html:1:400',
    stack: 'TypeError: x\n    at tick (/Users/alice/work/orbiflow/src/clocks.js:88:12)',
    section: 'Clocks',
  });
  const b = LIB.fingerprintError({
    kind: 'pageerror',
    message: 'TypeError: null in /home/ci/repo/src/clocks.js:99:4 at http://127.0.0.1:62000/index.html:1:912',
    stack: 'TypeError: x\n    at tick (/home/ci/repo/src/clocks.js:99:4)',
    section: 'Clocks',
  });
  const diffMsg = LIB.fingerprintError({
    kind: 'pageerror',
    message: 'ReferenceError: foo is not defined at http://127.0.0.1:62000/index.html:1:912',
    stack: 'ReferenceError: foo\n    at tick (/home/ci/repo/src/clocks.js:99:4)',
    section: 'Clocks',
  });
  const diffFrame = LIB.fingerprintError({
    kind: 'pageerror',
    message: 'TypeError: null in /home/ci/repo/src/clocks.js:99:4 at http://127.0.0.1:62000/index.html:1:912',
    stack: 'TypeError: x\n    at otherFn (/home/ci/repo/src/fluid.js:10:2)',
    section: 'Clocks',
  });
  assert.equal(a.fingerprint, b.fingerprint, 'same error across different roots/ports/lines gets same fingerprint');
  assert.equal(a.frame, 'tick@src/clocks.js');
  assert.notEqual(a.fingerprint, diffMsg.fingerprint, 'different error message gets distinct fingerprint');
  assert.notEqual(a.fingerprint, diffFrame.fingerprint, 'different owned frame gets distinct fingerprint');

  // Multiplicity retained & maxCount enforced
  const agg = LIB.aggregateErrors([a, b, a]);
  assert.equal(agg.length, 1);
  assert.equal(agg[0].count, 3);
  const tightBaseline = {
    failing: [{ section: 'Clocks', what: 'no error was logged', fingerprint: a.fingerprint, errorFingerprint: { kind: a.kind, message: a.message, frame: a.frame, section: 'Clocks' }, maxCount: 2, since: '2026-12-12' }],
  };
  const run3 = LIB.parseRun(makeStructuredPass({
    sections: [{ name: 'Clocks', checks: [{ what: 'runs', status: 'ok' }], errors: [a, b, a] }],
  }));
  const cmp = LIB.compare(run3, tightBaseline, { whole: true });
  assert.equal(cmp.fresh.length, 1, 'count 3 exceeding maxCount 2 must fail fresh');
  assert.equal(cmp.fresh[0].errorFingerprint.count, 3);
});

test('same test with a different thrown error fails fresh with distinct fingerprint', () => {
  const oldFp = LIB.fingerprintError({ kind: 'section.throw', message: 'TypeError: Old', section: 'SecT', phase: 'run' });
  const baseline = {
    failing: [
      { section: 'SecT', what: 'the section threw', fingerprint: oldFp.fingerprint, errorFingerprint: { kind: oldFp.kind, message: oldFp.message, frame: '' }, since: '2026-12-12' },
      { section: 'SecT', what: 'no error was logged', fingerprint: oldFp.fingerprint, errorFingerprint: { kind: oldFp.kind, message: oldFp.message, frame: '', section: 'SecT' }, since: '2026-12-12' },
    ],
  };
  const runSame = LIB.parseRun('# SecT\nFAIL section "SecT" threw  TypeError: Old\nFAIL no error was logged  TypeError: Old\n0 of 2 checks passed\n');
  assert.equal(LIB.compare(runSame, baseline, { whole: true }).fresh.length, 1, 'legacy logged kind vs section.throw kind does not accidentally cross-match');

  const structuredSame = LIB.parseRun(makeStructuredPass({
    sections: [{
      name: 'SecT',
      status: 'threw',
      checks: [{ what: 'the section threw', more: 'TypeError: Old', status: 'FAIL', fingerprint: oldFp.fingerprint, errorFingerprint: oldFp }],
      errors: [{ kind: 'section.throw', message: 'TypeError: Old' }],
    }],
  }));
  assert.equal(LIB.compare(structuredSame, baseline, { whole: true }).fresh.length, 0);
  assert.equal(LIB.compare(structuredSame, baseline, { whole: true }).known.length, 2);

  const newFp = LIB.fingerprintError({ kind: 'section.throw', message: 'ReferenceError: New', section: 'SecT', phase: 'run' });
  const structuredDiff = LIB.parseRun(makeStructuredPass({
    sections: [{
      name: 'SecT',
      status: 'threw',
      checks: [{ what: 'the section threw', more: 'ReferenceError: New', status: 'FAIL', fingerprint: newFp.fingerprint, errorFingerprint: newFp }],
      errors: [{ kind: 'section.throw', message: 'ReferenceError: New' }],
    }],
  }));
  const vDiff = LIB.compare(structuredDiff, baseline, { whole: true });
  assert.equal(vDiff.known.length, 0);
  assert.equal(vDiff.fresh.length, 2);
  assert.equal(vDiff.fresh[0].fingerprint, newFp.fingerprint);
});

// ------------------------------------------------------------------------------------------------ Retry reconciliation matrix
test('reconciliation matrix: A fails twice (Fresh 1), A passes cleanly (Flaky 0 w/ both records), known-only (Pass 0), unattributed global error stays unresolved', () => {
  const baseline = { failing: [{ section: 'Sec1', what: 'known fail', since: '2026-12-12' }] };

  // 1. A fails twice -> Fresh (exit 1) with both attempts
  const p1Fail = LIB.parseRun(makeStructuredPass({
    runId: 'r1',
    sections: [{ name: 'Sec1', checks: [{ what: 'known fail', status: 'FAIL' }, { what: 'A', status: 'FAIL', more: '(p1)' }] }],
  }));
  const p2Fail = LIB.parseRun(makeStructuredPass({
    runId: 'r2', pass: 2,
    sections: [{ name: 'Sec1', checks: [{ what: 'known fail', status: 'FAIL' }, { what: 'A', status: 'FAIL', more: '(p2)' }] }],
  }));
  const vTwice = LIB.reconcileRuns({ pass1: p1Fail, pass2: p2Fail, baseline, whole: true, pass1Exit: 1, pass2Exit: 1, retrySections: ['Sec1'] });
  assert.equal(vTwice.status, 'fresh');
  assert.equal(vTwice.exitCode, 1);
  assert.equal(vTwice.fresh.length, 1);
  assert.equal(vTwice.fresh[0].attempt, 'both');
  assert.equal(vTwice.fresh[0].pass1.more, '(p1)');
  assert.equal(vTwice.fresh[0].pass2.more, '(p2)');

  // 2. A passes on a complete clean retry -> Flaky (exit 0 per project flake policy) with both records
  const p2Clean = LIB.parseRun(makeStructuredPass({
    runId: 'r3', pass: 2,
    sections: [{ name: 'Sec1', checks: [{ what: 'known fail', status: 'FAIL' }, { what: 'A', status: 'ok', more: '(clean)' }] }],
  }));
  const vFlaky = LIB.reconcileRuns({ pass1: p1Fail, pass2: p2Clean, baseline, whole: true, pass1Exit: 1, pass2Exit: 1, retrySections: ['Sec1'] });
  assert.equal(vFlaky.status, 'flaky');
  assert.equal(vFlaky.exitCode, 0);
  assert.equal(vFlaky.fresh.length, 0);
  assert.equal(vFlaky.flaky.length, 1);
  assert.equal(vFlaky.flaky[0].pass1.status, 'FAIL');
  assert.equal(vFlaky.flaky[0].pass2.status, 'ok');

  // 3. Expected known failures only, complete coverage -> Pass (exit 0), shows known count
  const p1KnownOnly = LIB.parseRun(makeStructuredPass({
    runId: 'r4',
    sections: [{ name: 'Sec1', checks: [{ what: 'known fail', status: 'FAIL' }, { what: 'A', status: 'ok' }] }],
  }));
  const vPass = LIB.reconcileRuns({ pass1: p1KnownOnly, baseline, whole: true, pass1Exit: 1 });
  assert.equal(vPass.status, 'pass');
  assert.equal(vPass.exitCode, 0);
  assert.equal(vPass.counts.known, 1);
  assert.equal(vPass.counts.fresh, 0);

  // 4. Global unattributed error never retried stays unresolved & fresh (exit 1)
  const p1Global = LIB.parseRun(makeStructuredPass({
    runId: 'r5',
    sections: [{ name: 'Sec1', checks: [{ what: 'A', status: 'FAIL' }] }],
    globalErrors: [{ kind: 'unhandled', message: 'Error: Stranded global failure' }],
  }));
  const vUnres = LIB.reconcileRuns({ pass1: p1Global, pass2: p2Clean, baseline: { failing: [] }, whole: true, pass1Exit: 1, pass2Exit: 1, retrySections: ['Sec1'] });
  assert.equal(vUnres.status, 'fresh');
  assert.equal(vUnres.exitCode, 1);
  assert.equal(vUnres.unresolved.length, 1);
  assert.equal(vUnres.unresolved[0].section, LIB.WHOLE);
});

test('invalid verdicts (exit 2): worker crash, missing declared section, malformed JSON, mismatched runId, mismatched digest, disappearing retry check', () => {
  const baseline = { failing: [] };

  // Worker death
  const pCrash = LIB.parseRun(makeStructuredPass({
    sections: [{ name: 'S', checks: [{ what: 'A', status: 'ok' }] }],
    workersSpawned: 2, workersCompleted: 1, workersCrashed: 1,
  }));
  assert.equal(LIB.reconcileRuns({ pass1: pCrash, baseline }).exitCode, 2);

  // Missing declared section
  const pMissing = LIB.parseRun(makeStructuredPass({
    sections: [{ name: 'S1', checks: [{ what: 'A', status: 'ok' }] }],
    extraDeclaredSection: 'S2',
  }));
  assert.equal(LIB.reconcileRuns({ pass1: pMissing, baseline }).exitCode, 2);

  // Malformed structured JSON record
  const pMalformed = LIB.parseRun(makeStructuredPass({
    sections: [{ name: 'S1', checks: [{ what: 'A', status: 'ok' }] }],
    corruptSectionJson: true,
  }));
  assert.equal(LIB.reconcileRuns({ pass1: pMalformed, baseline }).exitCode, 2);

  // Mismatched runId in section record
  const pBadRunId = LIB.parseRun(makeStructuredPass({
    runId: 'run-A',
    sections: [{ name: 'S1', runIdOverride: 'run-B', checks: [{ what: 'A', status: 'ok' }] }],
  }));
  assert.equal(LIB.reconcileRuns({ pass1: pBadRunId, baseline }).exitCode, 2);

  // Worker digest mismatch against expected manifest
  const pDigest = LIB.parseRun(makeStructuredPass({
    servedSha256: 'a'.repeat(64),
    sections: [{ name: 'S1', checks: [{ what: 'A', status: 'ok' }] }],
    workerDigests: [{ workerId: 'worker-1', ok: true, servedSha256: 'f'.repeat(64), loadedBuild: 'da31302', loadedBuildTs: '2026-12-13T00:00:00.000Z', swControlled: false }],
  }));
  assert.equal(LIB.reconcileRuns({ pass1: pDigest, baseline }).exitCode, 2);

  // Pass 2 digest differs from pass 1 digest -> Invalid (exit 2)
  const p1 = LIB.parseRun(makeStructuredPass({
    runId: 'p1', servedSha256: 'a'.repeat(64),
    sections: [{ name: 'S1', checks: [{ what: 'A', status: 'FAIL' }] }],
  }));
  const p2DiffDigest = LIB.parseRun(makeStructuredPass({
    runId: 'p2', pass: 2, servedSha256: 'c'.repeat(64),
    sections: [{ name: 'S1', checks: [{ what: 'A', status: 'ok' }] }],
  }));
  const vDiffDigest = LIB.reconcileRuns({ pass1: p1, pass2: p2DiffDigest, baseline, pass1Exit: 1, pass2Exit: 0, retrySections: ['S1'] });
  assert.equal(vDiffDigest.status, 'invalid');
  assert.equal(vDiffDigest.exitCode, 2);

  // Failing check disappears in retry (never emitted) -> NOT cleared as pass, stays unresolved & fresh (exit 1)
  const p2Disappeared = LIB.parseRun(makeStructuredPass({
    runId: 'p2', pass: 2, servedSha256: 'a'.repeat(64),
    sections: [{ name: 'S1', checks: [{ what: 'unrelated check', status: 'ok' }] }],
  }));
  const vVanished = LIB.reconcileRuns({ pass1: p1, pass2: p2Disappeared, baseline, pass1Exit: 1, pass2Exit: 0, retrySections: ['S1'] });
  assert.equal(vVanished.exitCode, 1);
  assert.equal(vVanished.unresolved.length, 1);
  assert.equal(vVanished.unresolved[0].what, 'A');
});

// ------------------------------------------------------------------------------------------------ Stable ID + case params
test('stable test ID + case parameters prevent shuffling duplicate display names from moving exemptions', () => {
  const baseline = {
    failing: [{
      section: 'Layout',
      what: 'bar fits viewport',
      id: 'bar-fits',
      params: { device: 'phone', theme: 'dark' },
      since: '2026-12-12',
    }],
  };
  // Order 1: phone first (FAIL - known), ipad second (ok)
  const run1 = LIB.parseRun(makeStructuredPass({
    sections: [{
      name: 'Layout',
      checks: [
        { what: 'bar fits viewport', id: 'bar-fits', params: { theme: 'dark', device: 'phone' }, status: 'FAIL' },
        { what: 'bar fits viewport', id: 'bar-fits', params: { device: 'ipad', theme: 'light' }, status: 'ok' },
      ],
    }],
  }));
  const c1 = LIB.compare(run1, baseline, { whole: true });
  assert.equal(c1.known.length, 1);
  assert.equal(c1.fresh.length, 0);

  // Order 2 (SHUFFLED!): ipad first (FAIL - NEW!), phone second (FAIL - known)
  const run2 = LIB.parseRun(makeStructuredPass({
    sections: [{
      name: 'Layout',
      checks: [
        { what: 'bar fits viewport', id: 'bar-fits', params: { device: 'ipad', theme: 'light' }, status: 'FAIL' },
        { what: 'bar fits viewport', id: 'bar-fits', params: { device: 'phone', theme: 'dark' }, status: 'FAIL' },
      ],
    }],
  }));
  const c2 = LIB.compare(run2, baseline, { whole: true });
  assert.equal(c2.known.length, 1);
  assert.equal(c2.known[0].params.device, 'phone');
  assert.equal(c2.fresh.length, 1);
  assert.equal(c2.fresh[0].params.device, 'ipad');
});

// ------------------------------------------------------------------------------------------------ Tighten CLI & migration parity
test('ratchet CLI --tighten is disabled on partial and invalid runs, and never deletes gone checks', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gate-tighten-'));
  try {
    const baseFile = path.join(dir, 'baseline.json');
    const initBaseline = {
      about: 'test',
      recorded: { at: '2026-12-12', build: 'da31302', on: 'test' },
      failing: [
        { section: 'a phone', what: 'mended check', since: '2026-12-12' },
        { section: 'a phone', what: 'renamed check', since: '2026-12-12' },
      ],
    };
    fs.writeFileSync(baseFile, LIB.baselineText(initBaseline));

    // Partial log (only 1 of 163 sections) -> --tighten MUST refuse and leave baseline untouched!
    const partialLog = path.join(dir, 'partial.log');
    fs.writeFileSync(partialLog, '# a phone\nok   mended check\nok   no error was logged\n2 of 2 checks passed\n');
    const rPartial = runRatchetCli(['--log', partialLog, '--baseline', baseFile, '--tighten']);
    assert.equal(rPartial.status, 2, rPartial.stdout + rPartial.stderr);
    assert.match(rPartial.stderr, /--tighten disabled/);
    assert.equal(JSON.parse(fs.readFileSync(baseFile, 'utf8')).failing.length, 2, 'baseline unchanged on partial run');

    // Invalid log (bad footer) -> --tighten MUST refuse and exit 2!
    const badLog = path.join(dir, 'bad.log');
    fs.writeFileSync(badLog, '# a phone\nok   mended check\nok   no error was logged\n2 of 3 checks passed\n');
    const rBad = runRatchetCli(['--log', badLog, '--baseline', baseFile, '--tighten']);
    assert.equal(rBad.status, 2);
    assert.equal(JSON.parse(fs.readFileSync(baseFile, 'utf8')).failing.length, 2, 'baseline unchanged on invalid run');
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('migration parity: saved legacy & unrecognized transcripts classify identically across ratchet CLI, main-check, and mini-result', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gate-parity-'));
  try {
    const baseline = {
      about: 'parity',
      recorded: { at: '2026-12-12', build: 'da31302', on: 'test' },
      failing: [{ section: 'S', what: 'known one', since: '2026-12-12' }],
    };
    const baseFile = path.join(dir, 'baseline.json');
    fs.writeFileSync(baseFile, LIB.baselineText(baseline));

    const fixtures = [
      {
        name: 'clean known-only legacy transcript',
        text: '# S\nFAIL known one  (old)\nok   other\nok   no error was logged\n2 of 3 checks passed (0.4s, 1 workers)\nratchet: 3 checks in 1 section; 1 fail, each named in test/check-baseline.json\n',
        code: 0,
        wantValid: true,
        wantExit: 0,
        wantFresh: 0,
      },
      {
        name: 'legacy truncated error summary (+2 more) without structured record is invalid',
        text: '# S\nok   other\nFAIL no error was logged  Err1 | Err2 | Err3 (+2 more)\n1 of 2 checks passed\nratchet: 2 checks in 1 section; 1 fail, 1 of them NEW\n',
        code: 1,
        wantValid: false,
        wantExit: 2,
        wantFresh: null,
      },
      {
        name: 'unrecognized / garbage old transcript is inconclusive (invalid, exit 2)',
        text: 'some unrecognized legacy output\nwith no sections and no footer\n',
        code: 0,
        wantValid: false,
        wantExit: 2,
        wantFresh: null,
      },
    ];

    for (const fx of fixtures) {
      const logFile = path.join(dir, `${fx.name.replace(/\W+/g, '_')}.log`);
      fs.writeFileSync(logFile, fx.text);
      const cli = runRatchetCli(['--log', logFile, '--baseline', baseFile]);
      const mc = judgeRun(fx.text, baseline, { whole: false, exitCode: fx.code });
      const mr = ratchetOf({ text: fx.text, code: fx.code, lib: LIB, baseline });

      assert.equal(cli.status, fx.wantExit, `${fx.name}: cli exit (${cli.stdout}${cli.stderr})`);
      assert.equal(mc.valid, fx.wantValid, `${fx.name}: main-check valid`);
      assert.equal(mc.exitCode, fx.wantExit, `${fx.name}: main-check exitCode`);
      assert.equal(mr.ratchet.complete, fx.wantValid, `${fx.name}: mini-result complete`);
      assert.equal(mr.ratchet.freshCount, fx.wantFresh, `${fx.name}: mini-result freshCount`);
    }
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

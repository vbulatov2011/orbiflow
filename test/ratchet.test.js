// The ratchet's reading of a run of the browser checks and its verdict against the checks known to fail on main
// (tools/lib/ratchet.mjs), without a browser. The rule it holds: a change may not add a failing check.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { parseRun, compare, tighten, firstBaseline, baselineText, baselineKeys, report, keyOf, fingerprintError, WHOLE } from '../tools/lib/ratchet.mjs';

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

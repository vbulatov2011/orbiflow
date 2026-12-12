// The ratchet's reading of a run of the browser checks and its verdict against the checks known to fail on main
// (tools/lib/ratchet.mjs), without a browser. The rule it holds: a change may not add a failing check.
import test from 'node:test';
import assert from 'node:assert/strict';
import { parseRun, compare, tighten, firstBaseline, baselineText, baselineKeys, report, keyOf, WHOLE } from '../tools/lib/ratchet.mjs';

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
  assert.match(lines, /mended \(1\)/);
  assert.match(lines, /gone \(1\)/);
  assert.match(lines, /1 flaky check named in the baseline passed this time and stays in/);
});

test('tightening takes out what is mended or gone and puts nothing in', () => {
  const run = parseRun(RUN);
  const baseline = { about: 'x', recorded: {}, failing: [
    named('the title\'s row', 'a phone 390 px wide: one line still'),
    named('the title\'s row', 'the title is on one line'),
    named('the title\'s row', 'a check that was renamed'),
    named('a section that did not run', 'something'),
  ] };
  const t = tighten(baseline, compare(run, baseline));
  assert.deepEqual(t.failing.map((e) => e.what), ['a phone 390 px wide: one line still', 'something']);
  assert.equal(t.about, 'x');
  // with everything named, nothing is new, and the report says so
  const all = firstBaseline(run, { at, build: 'd44c781', on: 'a test' });
  const v = compare(run, all);
  assert.equal(v.fresh.length, 0);
  assert.equal(v.known.length, 4);
  assert.match(report(run, v)[0], /4 fail, each named in test\/check-baseline\.json/);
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

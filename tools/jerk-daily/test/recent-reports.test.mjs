// Interim reports, rechecking from the credited change, midnight and
// 03:00 Pacific, invalid or absent readings, and immutable scored data.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { loadConfig } from '../lib/day.mjs';
import { reportsAfterCutoff } from '../lib/recent-reports.mjs';
import { linkFixes, primaryChange } from '../lib/recheck.mjs';
import { renderPage, recentSection } from '../lib/page.mjs';

const config = loadConfig(undefined, null);
const date = '2026-12-14';
const id = 'n-1215-174420-1', ts = Date.parse('2026-12-15T17:44:20-08:00');
const now = ts + 900000;
const quote = '[23×](https://yaroslavvb.github.io/orbiflow/#k=23x&print=jets) has a blurry center.';
const mark = (n, stamp, pin = '') => '## Observed · ' + n +
  '\n\n<!-- orbiflow-report visual ' + stamp + '-08:00' + pin + ' -->\n> ' + quote;
const markdown = mark(id, '2026-12-15T17:44:20');
const probe = { sha: 'a'.repeat(40), ts: ts + 30000, subject: 'Measure', body: 'Answers: ' + id };
const fix = { sha: 'b'.repeat(40), ts: ts + 65000, subject: 'Draw the detail', body: 'Answers: ' + id };
const credit = { sha: 'c'.repeat(40), ts: ts + 80000, body: 'Answers: ' + id + ' fixed in ' + fix.sha };
const history = async () => [probe, fix, credit];

test('a validated display credit selects the later fix while citations stay chronological', async () => {
  const notes = [{ source: 'typed', id, ts }];
  const list = commits => linkFixes({ commits, notes, config }).get(id);
  const all = list(await history());
  assert.deepEqual(all.map(x => x.sha), [probe.sha, fix.sha]);
  assert.equal(primaryChange(all).sha, fix.sha);
  assert.equal(primaryChange(list([probe, fix])).sha, probe.sha);
  assert.equal(primaryChange(list([probe, { ...credit, ts: ts - 1 }, fix])).sha, probe.sha);
  assert.equal(primaryChange(list([probe, credit])).sha, probe.sha);
});

test('show an unpinned report with a code link without changing yesterday or borrowing a visit', async () => {
  const input = { date, markdown, config, history, now };
  let queried = false;
  const { rows, warnings } = await reportsAfterCutoff({ ...input, loadEpisodes() { queried = true; } });
  assert.equal(queried, false);
  assert.deepEqual(warnings, []);
  assert.equal(rows.length, 1);
  assert.equal(rows[0].recheck.fixSha, fix.sha);
  const summary = JSON.parse(readFileSync(new URL('../fixtures/summary-sample.json', import.meta.url)));
  summary.date = date;
  const html = recentReports => renderPage({ config, summary, recentReports });
  const result = html(rows);
  const embedded = page => page.match(/id="jerk-data">([\s\S]*?)<\/script>/)[1];
  assert.equal(embedded(result), embedded(html([])));
  const block = result.split('id="report-' + id + '"')[1].split('</li>')[0];
  assert.match(block, /No verified episode yet/);
  assert.match(block, /Linked change.*commit\/b{40}.*Draw the detail/);
  assert.match(block, /<a href="https:\/\/yaroslavvb.github.io\/orbiflow\/#k=23x&amp;print=jets".*>23×<\/a>/);
  assert.doesNotMatch(block, /episode=|\[23×\]/);
  assert.equal((await reportsAfterCutoff({ ...input, date: '2026-12-15' })).rows.length, 0);
});

test('only a verified pin shows its own readings and CPU pressure before scoring', async () => {
  const e = { id: 7, ts, dur: 3000, build: 'abcdef1', app: 'orbiflow', devKey: 'pixel10', host: 'github-pages',
    browser: 'Chrome', sig: '23×', print: 'jets', chart: 'disc', url: 'k=23x&print=jets', zoom: 1,
    act: 'drag', hand: true, frames: 100, skips: 0, pops: 0, focused: true, attended: true, sleep: false, hidden: false,
    barGrade: 'blurry', dyeFootprintCssPx: 3.5, sess: 'private-token',
    loadContext: { v: 1, cpuStatus: 'observed', cpuPeak: 'serious' } };
  const input = { date, config, markdown: mark(id, '2026-12-15T17:44:20', ' 7 abcdef1'), now, history };
  const read = async (...eps) => (await reportsAfterCutoff({ ...input, loadEpisodes: () => eps })).rows[0];
  const html = row => recentSection([row], { date }, config);
  const row = await read(e, { ...e, id: 8, barGrade: 'sharp', dyeFootprintCssPx: 100 });
  assert.equal(row.reading.episodeId, e.id);
  assert.equal(row.pendingChecks, undefined);
  assert.match(html(row), /Missing dye spacing at center/);
  const full = await read({ ...e, regionPpt: { center: 2.375 } });
  assert.match(html(full), /center 2.38 backing px\/texel/);
  assert.doesNotMatch(html(full), /Missing dye spacing/);
  assert.match(html(row), /CPU pressure serious.*Awaiting the daily check.*blur detector.*blurry.*3\.5 CSS px/);
  assert.doesNotMatch(JSON.stringify(row), /private-token|bar read sharp|100 CSS px/);
  const empty = await read({ ...e, barGrade: undefined, dyeFootprintCssPx: undefined });
  assert.match(html(empty), /Missing blur detector/);
  for (const rows of [[e, e], [], [{ ...e, focused: false, attended: false }], [{ ...e, build: '1111111' }],
    [{ ...e, hidden: true }], [{ ...e, ts: ts - 60000 }], [{ ...e, sig: '642' }]]) {
    const other = await read(...rows);
    assert.equal(other.reading, undefined);
    assert.doesNotMatch(html({ ...other, reading: row.reading }), /CPU pressure|3\.5 CSS px/);
  }
  for (const patch of [{ episodeId: 8 }, { episodeTs: ts + 1000 }, { build: 'badbeef' }])
    assert.doesNotMatch(html({ ...row, reading: { ...row.reading, ...patch } }), /CPU pressure|3\.5 CSS px/);
});

test('only elapsed observations since the day boundary appear and failed sources remain unknown', async () => {
  const md = [mark('n-1215-025959-1', '2026-12-15T02:59:59'), mark('n-1215-030000-1', '2026-12-15T03:00:00', ' 2 abcdabc'),
    markdown, mark('n-1216-005959-1', '2026-12-16T00:59:59')].join('\n\n');
  const unavailable = () => { throw Error('private data'); };
  const { rows, warnings } = await reportsAfterCutoff({ date, markdown: md, now, config, loadEpisodes: unavailable, history: unavailable });
  assert.deepEqual(rows.map(n => n.id), ['n-1215-030000-1', id]);
  assert.ok(rows.every(n => !n.episodeId && !n.inspection && !n.recheck));
  assert.equal(warnings.length, 2);
  assert.doesNotMatch(JSON.stringify(warnings), /private data/);
});

test('pending reports list their own checks without assigning a reading, load or alert', async () => {
  const words = ['The top half is sharper than the bottom half.', 'Sharp at the bottom and fuzzy at the top.',
    'The center is blurry.', 'The blur reaches the left and right sides.', 'It no longer repeats.'];
  const md = words.map((w, i) => mark('n-1215-17442' + i + '-1', '2026-12-15T17:44:2' + i)
    .replace('has a blurry center.', w)).join('\n\n');
  const { rows } = await reportsAfterCutoff({ date, config, markdown: md, now, history });
  assert.equal(rows.length, words.length);
  for (const [i, region] of ['top and bottom', 'bottom and top', 'center', 'left and right'].entries()) {
    assert.deepEqual(rows[i].pendingChecks, ['blur detector', 'dye spacing at ' + region]);
    assert.equal(rows[i].reading, undefined);
  }
  const html = recentSection(rows, { date }, config);
  assert.match(html, /Still needed · blur detector and dye spacing at center/);
  assert.match(html, /No telemetry check for this report/);
  assert.doesNotMatch(html, /CPU pressure|backing px|episode=/);
});

test('a typed report links only test sources changed in its credited commit, without changing evidence', async () => {
  const body = 'Check the view\nAnswers: ' + id + '\nM\ttest/from-message.test.js';
  const log = (sha, time, msg, files) =>
    '\x1e' + sha + '\t' + Math.floor(time / 1000) + '\t' + msg + '\0\n' + files.join('\n') + '\n';
  const stdout = log(fix.sha, fix.ts, body, [
    'A\ttest/fluid-uhp-period.test.js', 'M\ttest/fluid-uhp-period.test.js',
    'M\ttest/sub/probe.test.mjs', 'M\tcollector/test/stats.test.js', 'M\ttools/jerk-daily/test/report.test.mjs',
    'D\ttest/removed.test.js', 'A\ttest/../escape.test.js', 'M\tsrc/misc.test.js', 'M\ttest/other.js',
    'A\ttest/oops"><b>.test.js',
  ]) + log(probe.sha, probe.ts, 'Instrumentation', ['M\ttest/n-1215-174420-1.test.js']);
  const seen = [];
  const { rows, warnings } = await reportsAfterCutoff({ date, config, now, markdown,
    spawnImpl(cmd, args) { seen.push([cmd, ...args]); return { status: 0, stdout }; } });
  assert.deepEqual(warnings, []);
  assert.equal(seen.length, 1);
  assert.ok(seen[0].includes('--name-status'));
  assert.equal(rows[0].recheck.fixSha, fix.sha);
  assert.equal(rows[0].recheck.tests.length, 4);
  const html = recentSection(rows, { date }, config);
  assert.match(html, /Tests changed in this commit \(4\)/);
  assert.ok(html.includes('/blob/' + fix.sha + '/test/fluid-uhp-period.test.js'));
  assert.doesNotMatch(html, /from-message|removed|escape|misc|oops|CPU pressure|episode=|passed/i);
  rows[0].recheck.tests = ['test/single.test.js', '../outside.test.js', null];
  const single = recentSection(rows, { date }, config);
  assert.match(single, /Test changed in this commit · .*single\.test\.js/);
  assert.doesNotMatch(single, /outside/);
  rows[0].recheck.noteId = 'n-1215-174422-1';
  assert.doesNotMatch(recentSection(rows, { date }, config), /single\.test\.js/);
});

// Interim reports, rechecking from the credited change, midnight and
// 03:00 Pacific, invalid or absent readings, and immutable scored data.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { loadConfig } from '../lib/day.mjs';
import { reportsAfterCutoff } from '../lib/recent-reports.mjs';
import { linkFixes, primaryChange } from '../lib/recheck.mjs';
import { renderPage } from '../lib/page.mjs';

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

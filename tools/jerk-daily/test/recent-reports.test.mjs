// Interim reports, rechecking from the credited change, midnight and
// 03:00 Pacific, invalid or absent readings, and immutable scored data.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { loadConfig } from '../lib/day.mjs';
import { reportsAfterCutoff } from '../lib/recent-reports.mjs';
import { joinNotes, readNotes, spawnFromFixture } from '../lib/notes.mjs';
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

test('an immediately following report can name a surface instead of repeating the feedback cue', async () => {
  const opener = { id: 'n-1215-132756', ts: ts - 6 * 60000, text: 'Feedback for Orbiflow. Please add a button.' };
  const follow = { id: 'n-1215-133107', ts: opener.ts + 191000, text: 'I see skips in Star 642 on Safari. They are properly detected.' };
  const read = clips => reportsAfterCutoff({ date, now, config, loadVoice: () => clips });
  for (const words of [follow.text, 'And two to X is quite blurry right now.', 'The infinity infinity picture is jerky.',
    'On the 442 orbifold the Jets are blurry.', 'Four star two looks jerky.']) {
    const pair = [{ ...follow, text: words }, opener];
    const { rows } = await read(pair);
    assert.deepEqual(rows.map(n => n.id), [follow.id], words);
    assert.equal(rows[0].source, 'voice');
    assert.equal(rows[0].episodeId, undefined);
    assert.ok(joinNotes(pair, [], config, { block: false }).some(n => n.id === follow.id));
  }
  const middle = { id: 'n-1215-133000', ts: opener.ts + 120000, text: 'Private call.' };
  for (const clips of [
    [follow], [opener, middle, follow], [opener, { ...follow, ts: opener.ts + 300001 }],
    [opener, { ...follow, text: 'Question for gyroscope. Star 642 is jerky.' }],
    [opener, { ...follow, text: 'My iPad video is jerky.' }],
    [opener, { ...follow, text: 'My five star photo is blurry.' }],
    [opener, { ...follow, text: 'My movie looks jerky at 24X.' }],
    [opener, { ...follow, text: 'The 642 is blurry.' }],
    [opener, { ...follow, text: 'Star 642 is blurry. Never mind.' }],
  ]) assert.deepEqual((await read(clips)).rows, [], JSON.stringify(clips));
  const last = { ...follow, id: 'n-1215-133108', ts: follow.ts + 1000 };
  assert.deepEqual((await read([opener, follow, last])).rows.map(n => n.id), [follow.id]);
});

test('the next explicit clip can correct a chart or confirm a named surface, without reaching across a gap', async () => {
  const read = async (text, cue, dt = 16000, between = []) => {
    const clips = [{ id: 'n-1215-171000', ts, text }, ...between,
      { id: 'n-1215-171016', ts: ts + dt, text: cue }];
    const { rows } = await reportsAfterCutoff({ date, now, config, loadVoice: () => clips });
    return rows;
  };
  const sphere = 'The Riemann sphere visualization is quite slow.';
  const fix = 'Oh, scratch that. That was projective disk. This is feedback for Orbi Flow.';
  const handles = 'I am looking at the OF, scrolling in Chrome. It is laggy.';
  const same = 'Feedback to Orbiflow. Please add unfolding for the OF shape.';
  for (const [text, cue] of [[sphere, fix], [handles, same]]) {
    const rows = await read(text, cue);
    assert.deepEqual(rows.map(r => r.text), [text]);
    assert.equal(rows[0].ts, ts);
    assert.deepEqual(await read(text, cue, 180001), []);
    assert.deepEqual(await read(text, cue, 30000, [{ id: 'n-1215-171001', ts: ts + 1000, text: 'Private.' }]), []);
    assert.deepEqual(await read('Question for gyroscope. ' + text, cue), []);
  }
  assert.deepEqual(await read(handles, same.replace('OF shape', 'OO shape')), []);
  assert.deepEqual(await read('The family video is slow.', fix), []);
  assert.deepEqual(await read(sphere, 'Feedback for Orbiflow. Please add a menu.'), []);
  assert.deepEqual(await read(sphere, 'Scratch that. That was the projective disk.'), []);
});

test('the interim voice list uses the daily reader and leaves unrelated speech, requests and raw fields behind', async () => {
  const seen = [];
  const read = spawnFromFixture({ '2026-12-15': [
    { ts: '2026-12-15T02:59:59', text: 'Feedback for Orbiflow. Earlier blur.' },
    { ts: '2026-12-15T03:00:00', text: 'Feedback for Orbiflow. The jets are blurry in the center.' },
    { ts: '2026-12-15T04:00:00', text: 'Feedback for gyroscope. Private chart is blurry.' },
    { ts: '2026-12-15T04:01:00', text: 'Question for gyroscope. Private tablet jerks.' },
    { ts: '2026-12-15T04:01:30', text: 'Scratch that, feedback for Orbi Flow. The projective disk.' },
    { ts: '2026-12-15T04:02:00', text: 'Feedback for Orbi Flow. Please add a new button.' },
    { ts: '2026-12-15T04:03:00', text: 'Feedback for Orbi Flow. The rim is blurry. Never mind.' },
    { ts: '2026-12-15T04:04:00', text: 'Private family video is jerky.' },
    { ts: '2026-12-15T17:44:20', text: '[Okay|Feedback for Orbiflow] The picture is jerky.', stem: 'private-stem' },
    { ts: '2026-12-15T17:44:20', text: 'Orbiflow. White flashes and blurry Jets.', stem: 'private-second' },
    { ts: '2026-12-15T18:59:59', text: 'Feedback for Orbiflow. Future blur.' },
  ], '2026-12-16': [
    { ts: '2026-12-16T00:00:05', text: 'Feedback for Orbiflow. After midnight, the scrolls are jerky.' },
  ] });
  const loadVoice = (date, throughMs) => readNotes({ date, throughMs, config,
    spawnImpl(cmd, args) { seen.push(args[1]); return read(cmd, args); } });
  let extra = false;
  const absent = () => { extra = true; return []; };
  const input = { date, config, now, loadVoice, loadEpisodes: absent, history: absent };
  const { rows, warnings } = await reportsAfterCutoff(input);
  assert.deepEqual(warnings, []);
  assert.deepEqual(seen, ['2026-12-15']);
  assert.equal(extra, false);
  assert.deepEqual(rows.map(r => r.id), ['n-1215-030000', 'n-1215-174420', 'n-1215-174420b']);
  assert.ok(rows.every(r => r.source === 'voice' && Object.keys(r).sort().join() === 'id,pendingChecks,source,text,ts'));
  assert.ok(rows[0].pendingChecks.includes('dye spacing at center'));
  assert.doesNotMatch(JSON.stringify(rows), /private|earlier|future|never mind|second|\|Feedback/i);
  const later = await reportsAfterCutoff({ ...input, markdown, now: Date.parse('2026-12-16T00:10:00-08:00'), history });
  assert.deepEqual(seen.slice(1), ['2026-12-15', '2026-12-16']);
  assert.deepEqual(later.rows.map(r => r.id), ['n-1215-030000', id, 'n-1215-174420', 'n-1215-174420b',
    'n-1215-185959', 'n-1216-000005']);
  assert.equal(later.rows[1].recheck.fixSha, fix.sha);
});

test('only typed pins can attach evidence, even to a report in the same second as speech', async () => {
  const voice = { id: 'n-1215-174420', ts, text: 'Feedback for Orbiflow. The picture is jerky. <em>redactme</em> recording /home/alice/view' };
  let ids;
  const { rows } = await reportsAfterCutoff({ date, config, now, history, loadVoice: () => [voice],
    markdown: mark(id, '2026-12-15T17:44:20', ' 7 abcdef1'), loadEpisodes: batch => {
      ids = batch.map(r => r.id);
      return [];
    } });
  assert.deepEqual(ids, [id]);
  const row = rows[1];
  const injected = { ...row, pin: { id: 7, build: 'abcdef1' }, episodeId: 7, episodeTs: ts, build: 'abcdef1',
    reading: { episodeId: 7, episodeTs: ts, build: 'abcdef1', checks: [{ label: 'hidden', detail: 'private-evidence' }] } };
  const html = recentSection([injected, row, { ...row, id }, { ...row, source: 'typed' }], { date },
    { ...config, private: { refuse: ['redactme'] } });
  assert.match(html, /Spoken report.*&lt;em&gt;.*Awaiting daily episode matching.*paired browser timestamps/s);
  assert.equal(html.match(/id="report-/g).length, 1);
  assert.doesNotMatch(html, /recording|alice|redactme|<em>|private-evidence|episode=|CPU pressure|Typed report/i);
  assert.equal(recentSection(rows.slice(1), { date, notes: { items: [voice] } }, config), '');
});

test('failure in one recent source does not hide the other or expose reader diagnostics', async () => {
  const input = { date, config, now, history, markdown, loadVoice: () => { throw Error('privileged path'); } };
  const { rows, warnings } = await reportsAfterCutoff(input);
  assert.deepEqual(rows.map(r => r.id), [id]);
  assert.deepEqual(warnings, ['Some recent spoken reports could not be read']);
  const html = recentSection([], { date }, config, true);
  assert.match(html, /reports or their supporting evidence could not be read/);
  assert.doesNotMatch(html, /privileged/);
});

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

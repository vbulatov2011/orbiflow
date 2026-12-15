// Intake is explicit. Check time zones, voice isolation, report identity,
// original and repeat joins, and positive, absent and replay-only evidence.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadConfig } from '../lib/day.mjs';
import { typedReports } from '../lib/typed-reports.mjs';
import { joinNotes, fringeScale } from '../lib/notes.mjs';
import { observations } from '../lib/verdicts.mjs';
import { reportCoverage } from '../lib/report-coverage.mjs';
import { requestFor, requestsIndex } from '../lib/score.mjs';
import { linkFixes } from '../lib/recheck.mjs';
import { readFileSync } from 'node:fs';
import { renderPage } from '../lib/page.mjs';
import { returnMeasurement } from '../lib/return-reading.mjs';

const config = loadConfig(undefined, null), date = '2026-12-15';
const when = '2026-12-15T11:39:58-08:00', ts = Date.parse(when);
const id = 'n-1215-113958-1';
const url = 'k=*632&print=jets&tc=t1&z=3.706';
const words = 'When I zoomed into #' + url + ', I saw fringing.';
const entry = '## Tue 15 Dec 2026 · ' + id + ' · zoom\n\n<!-- orbiflow-report visual ' + when + ' 3 abcdef1 -->\n> ' + words + '\n\nOther text';
const parse = (s, d = date) => typedReports(s, d, config);
const [note] = parse(entry).notes;
const e = { id: 3, ts: ts + 3900, dur: 4800, build: 'abcdef1', app: 'orbiflow', devKey: 'pixel10', host: 'github-pages',
  browser: 'Chrome', sig: '*632', print: 'jets', chart: 'plane', url, zoom: 3.71, act: 'zoom-pinch', frames: 100, skips: 3, pops: 0,
  hand: true, hidden: false, sleep: false, attended: true, focused: true, reason: 'idle', anom: ['sampled-scene-fringe'] };
const other = { ...e, id: 4, ts, build: 'bbbbbbb' };
const join = (rows, n = note) => joinNotes([n], rows, config)[0];

test('only a single marked quote in the reporting day is imported', () => {
  assert.deepEqual(note, { id, text: words, ts, pt: '2026-12-15 11:39', source: 'typed', reportKind: 'visual',
    pin: { id: 3, build: 'abcdef1' } });
  assert.equal(parse(entry + '\n' + entry).notes.length, 1);
  assert.equal(parse(entry + '\n' + entry).warnings.length, 1);
  assert.deepEqual(parse('## A heading\n> ' + words).notes, []);
  for (const bad of [entry.replace(id, 'n-1215-113958'), entry.replace('> ', ''), entry.replace('abcdef1', 'bad'),
    entry.replace('Other text', '> Second').replace('\n\n> Second', '\n> Second'), entry.replace('-08:00', '-07:00')]) {
    assert.equal(parse(bad).notes.length, 0);
    assert.equal(parse(bad).warnings.length, 1);
  }
  const early = entry.replace('11:39:58', '02:59:59').replace('113958', '025959');
  assert.equal(parse(early).notes.length, 0);
  assert.equal(parse(early, '2026-12-14').notes.length, 1);
  assert.equal(parse(entry.replace(' 3 abcdef1', '')).notes[0].pin, null);
});

test('exact owner episode survives saved verdict and report joins, without adjacent evidence', () => {
  const row = join([e, other]);
  assert.equal(row.episodeId, 3);
  assert.deepEqual(row.episodes, [3]);
  assert.deepEqual(row.evidenceEpisodes, [3]);
  assert.equal(row.caught, 'partly');
  assert.match(row.why, /3\.706/);
  assert.doesNotMatch(row.telemetry, /bbbbbbb/);
  const round = JSON.parse(JSON.stringify(row));
  assert.equal(join([other, e], round).episodeId, 3);
  assert.equal(join([other], round).episodeId, undefined);
  assert.equal(reportCoverage(date, [row], [e, other], { rows: [] }, config).total, 1);
  const skips = { ...note, text: 'I see skips.', reportKind: 'jerk' };
  const [verdict] = observations(date, [join([e, other], skips)], [e, other], config);
  assert.equal(verdict.episodeId, 3);
  assert.equal(observations(date, [join([e], skips)], [other], config)[0].episodeId, null);
});

test('missing and mismatched recordings never fall back to a different visit', () => {
  for (const patch of [{ devKey: 'other' }, { app: 'cut' }, { build: other.build }, { host: 'local' }, { hidden: true },
    { ts: ts - 30001 }, { act: 'play' }, { zoom: 3.707 }, { url: url.replace('706','707') }, { sig: '2222' },
    { pageKey: 'old' }]) {
    const row = join([other, { ...e, ...patch }]);
    assert.equal(row.episodeId, undefined, JSON.stringify(patch));
    assert.equal(row.inspection, undefined);
    assert.equal(row.telemetry, undefined);
    assert.equal(row.caught, 'no-telemetry');
  }
  assert.equal(join([e, e]).episodeId, undefined);
  const unlinked = join([e], { ...note, pin: null });
  assert.equal(join([e], unlinked).episodeId, undefined);
  assert.equal(unlinked.episodes.length, 0);
});

test('an unfocused visible gesture can be inspected but never contributes samples', () => {
  const unfocused = { ...e, attended: false, focused: false };
  const row = join([other, unfocused]);
  assert.deepEqual(row.inspection, { id: e.id, ts: e.ts, build: e.build });
  assert.equal(row.episodeId, undefined);
  assert.equal(row.loadContext, undefined);
  const r = reportCoverage(date, [row], [unfocused], { rows: [] }, config).rows[0];
  assert.ok(!r.episodeId && r.checks.length && r.checks.every(x => !x.detail));
  assert.match(r.reason, /Unfocused/);
  for (const patch of [{ hidden: true }, { reason: 'pagehide' }, { sleep: true }, { hand: false }, { ts: ts - 5001 }])
    assert.equal(join([{ ...unfocused, ...patch }]).inspection, undefined);
});

test('adding a typed quote cannot select a preceding personal clip or interrupt a spoken correction', () => {
  const raw = [{ id: 'n-1215-113955', text: 'An unrelated clip.', ts: ts - 3000 },
    { id: 'n-1215-113956', text: 'Feedback for Orbiflow. The disc looks blurry.', ts: ts - 2000 },
    { id: 'n-1215-113959', text: 'Feedback for Orbiflow. Correction, projective disc.', ts: ts + 1000 }];
  const withTyped = joinNotes([...raw, { ...note, text: 'Feedback for Orbiflow. Scratch that, I see skips.' }], [e], config);
  assert.deepEqual(withTyped.filter(n => n.source !== 'typed'), joinNotes(raw, [e], config));
  const privateClip = joinNotes([raw[0], { ...note, text: 'Feedback for Orbiflow. Scratch that, I see skips.' }], [], config);
  assert.deepEqual(privateClip.map(n => n.id), [id]);
});

test('typed and spoken reports that share a second retain separate links and fix credits', () => {
  const spoken = { id: id.slice(0, -2), ts, text: 'Feedback for Orbiflow. I see skips.' };
  assert.equal(joinNotes([spoken, note], [e], config).length, 2);
  assert.equal(requestFor(note, requestsIndex(entry), config).heading.includes(id), true);
  assert.equal(requestFor(spoken, requestsIndex(entry), config), null);
  const commits = [{ ts: ts + 2000, sha: 'aaaaaaa', body: 'Answers: ' + id }];
  assert.deepEqual([...linkFixes({ notes: [spoken, note], commits, config }).keys()], [id]);
  assert.equal(linkFixes({ notes: [spoken], commits, config }).size, 0);
  assert.equal(fringeScale(e), 3.706);
});

test('same rounded zoom does not conflate two exact scales on a later return', () => {
  const row = join([e]), next = { ...e, id: 7 };
  const read = x => returnMeasurement(row, e, [x], null);
  assert.equal(read(next).episodeId, 7);
  assert.equal(read({ ...next, url: url.replace('706', '707') }).episodeId, null);
  assert.equal(read({ ...next, url: url.replace('&z=3.706', '') }).episodeId, null);
});

test('a private preview leaves earlier totals untouched and disappears when the day rolls over', () => {
  const summary = JSON.parse(readFileSync(new URL('../fixtures/summary-sample.json', import.meta.url)));
  const row = join([{ ...e, attended: false, focused: false }]);
  const preview = reports => renderPage({ summary, config, recentReports: reports });
  const embedded = html => html.match(/id="jerk-data">([\s\S]*?)<\/script>/)[1];
  const prior = preview([]);
  const linked = text => preview([{ ...row, text: text + '#' + url }]);
  assert.match(linked('https://yaroslavvb.github.io/orbiflow/?debug=1'), /this view at ×3\.706<\/a>/);
  assert.match(linked('https://spacesheep.dev/@yaroslavvb/orbiflow'), /this view at ×3\.706<\/a>/);
  for (const address of ['https://example.org/', 'https://yaroslavvb.github.io/other/', 'https://name@yaroslavvb.github.io/orbiflow/'])
    assert.doesNotMatch(linked(address), /this view at ×3\.706<\/a>/);
  const html = preview([row, row, { ...row, id: 'n-1215-113958-2', text: '<script>bad</script>', pin: null }]);
  assert.equal(embedded(html), embedded(prior));
  assert.equal(html.match(/report-n-1215-113958-1/g).length, 1);
  assert.match(html, /Unfocused window · for inspection only/);
  assert.match(html, /&lt;script&gt;bad/);
  assert.doesNotMatch(html, /<script>bad/);
  summary.date = date;
  assert.doesNotMatch(preview([row]), /Reports since the daily cutoff/);
});

// Intake is explicit. Check time zones, voice isolation, report identity,
// original and repeat joins, and positive, absent and replay-only evidence.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadConfig } from '../lib/day.mjs';
import { typedReports, requestedView, replaceRequestedView } from '../lib/typed-reports.mjs';
import { joinNotes, fringeScale } from '../lib/notes.mjs';
import { observations } from '../lib/verdicts.mjs';
import { reportCoverage } from '../lib/report-coverage.mjs';
import { requestFor, requestsIndex } from '../lib/score.mjs';
import { linkFixes, recheckQueue } from '../lib/recheck.mjs';
import { spawnFromHistory } from '../lib/builds.mjs';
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

test('a public view remains a request when its screenshot has no verified episode', () => {
  const app = 'https://yaroslavvb.github.io/orbiflow/';
  const cases = [
    ['*22i&chart=ring&print=jets&tc=p3.021.102.012_t2.0.0.1&v=0.25_0_0&z=1.037', '*22∞', 'ring',
      'The top half is sharper than the bottom half.'],
    ['23x&p=01a&c=2.4_0_1_x0&print=jets&tc=c3.1.2_t4.0.3&v=0_1_0_1_f&dec=0', '23×', 'disc',
      'The center looks blurry.'],
    ['*iii&p=k0-k1-k2&c=&chart=uhp&print=jets&v=0_-1_3_0', '*∞∞∞', 'uhp',
      'It is sharp at the bottom and fuzzy at the top.'],
  ];
  for (const [params, sig, chart, symptom] of cases) {
    const hash = '#k=' + params;
    const text = symptom + ' [here](' + app + hash + ').';
    const [typed] = parse(entry.replace(words, text).replace(' 3 abcdef1', '')).notes;
    assert.deepEqual(typed.requestedView, { url: app + hash, hash, sig, print: 'jets', chart });
    const row = join([{ ...e, sig, chart, url: params }], typed);
    assert.deepEqual(row.requestedView, typed.requestedView);
    assert.deepEqual(row.viewParts, { sig, print: 'jets', chart });
    assert.ok(row.symptoms.includes('blurry'));
    assert.equal(row.caught, 'no-telemetry');
    assert.equal(row.url, null);
    assert.equal(row.episodeId, undefined);
    assert.equal(row.telemetry, undefined);
    assert.deepEqual(row.episodes, []);
  }
  const donut = join([e], { ...note, pin: null, text: 'Fluid flow on the donut looks blurry compared to the 2D view.' });
  assert.equal(donut.surfaceView, 'torus');
  assert.ok(donut.symptoms.includes('blurry'));
  assert.equal(donut.episodeId, undefined);
  assert.equal(donut.requestedView, undefined);
});

test('only one vetted link is substituted, with surrounding prose escaped by the caller', () => {
  const root = 'https://yaroslavvb.github.io/orbiflow/';
  const hash = '#k=**&e=2&print=jets&tc=p3.021.102.012_t6.0.0.1&v=-1.68_0.1_0&z=2.124';
  const app = root + '?debug=1&coi=1' + hash;
  const replace = (v, label) => (label ?? 'open') + ':' + v.url;
  const escape = s => s.replaceAll('<', '&lt;');
  assert.equal(replaceRequestedView('< [six-phase Jets](' + app + '), <', replace, escape),
    '&lt; six-phase Jets:' + root + hash + ', &lt;');
  assert.equal(replaceRequestedView(app + '.', replace), 'open:' + root + hash + '.');
  assert.equal(requestedView('https://spacesheep.dev/@yaroslavvb/orbiflow' + hash)?.sig, '**');
  assert.equal(requestedView(root + '#k=%2A632&print=jets')?.sig, '*632');
  for (const invalid of [app + ' ' + app, 'https://example.org/' + hash, app.replace('https://', 'https://user@'),
    app.replace('debug', 'device'), app + '&skiplog=off', app + '&device=foo', app + '&z=2', app + '&url=123',
    app + '%26device%3Dfoo', app + '&constructor=123', root + '#k=bogus', root + '#k=o&print=<bad>']) {
    assert.equal(requestedView(invalid), null);
    assert.equal(replaceRequestedView('< ' + invalid, replace, escape), escape('< ' + invalid));
  }
});

test('a public link rules out a conflicting camera, host, time assignment or exact scale on a pin', () => {
  const camera = url + '&v=1_0_0';
  const typed = { ...note, text: words.replace('#' + url, 'https://yaroslavvb.github.io/orbiflow/#' + camera) };
  const visit = { ...e, url: camera };
  assert.equal(join([visit], typed).episodeId, e.id);
  for (const patch of [{ host: 'spacesheep' }, { url: camera.replace('t1', 't2') },
    { url: camera.replace('1_0_0', '1_1_0') }, { url: camera.replace('706', '707') }]) {
    const row = join([{ ...visit, ...patch }], typed);
    assert.equal(row.caught, 'no-telemetry');
    assert.equal(row.episodeId, undefined);
    assert.equal(row.requestedView.hash, '#' + camera);
  }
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

test('a later attribution credits the unique earlier display change without borrowing a voice clip', () => {
  const spoken = { id: id.slice(0, -2), ts, text: 'Feedback for Orbiflow. I see skips.' };
  const fixed = { sha: 'a'.repeat(40), ts: ts + 10000, body: 'Display change' };
  const trailer = 'Answers: ' + id + ' fixed in ';
  const link = (credit, commits = [fixed]) => linkFixes({ notes: [spoken, note], config,
    commits: [...commits, { sha: 'b'.repeat(40), ts: ts + 20000, body: 'Link ' + id +
      '\n\nChecks: abcdef1\n\n' + trailer + credit }] });
  for (const sha of [fixed.sha, fixed.sha.slice(0, 7)]) {
    assert.deepEqual([...link(sha).keys()], [id]);
    assert.deepEqual(link(sha).get(id).map(c => c.sha), [fixed.sha]);
  }
  for (const bad of ['aaaaaa', 'ccccccc', 'bbbbbbb', 'aaaaaaa\n' + trailer + 'ccccccc'])
    assert.equal(link(bad).size, 0);
  assert.equal(link('aaaaaaa', [fixed, { ...fixed, sha: 'aaaaaaab'.padEnd(40, '0') }]).size, 0);
  for (const time of [ts - 1000, ts + 21000])
    assert.equal(link('aaaaaaa', [{ ...fixed, ts: time }]).size, 0);
});

test('an unfocused screenshot supplies only a recheck target, never measurements or pressure', async () => {
  const base = e.build.padEnd(40, '0'), fix = 'c'.repeat(40), later = 'd'.repeat(40);
  const commits = [
    { sha: base, ct: ts / 1000 - 30, subject: 'Initial' },
    { sha: fix, parents: [base], ct: ts / 1000 + 20, subject: 'Lighting change' },
    { sha: later, parents: [fix], ct: ts / 1000 + 60, subject: 'Report',
      body: 'Report\n\nAnswers: ' + id + ' fixed in ' + fix },
  ];
  const camera = url + '&v=-34_2_0';
  const initial = { ...e, url: camera, focused: false, attended: false, jetsLook: 'glow',
    loadContext: { cpuPeak: 'critical' } };
  const row = join([initial], { ...note, text: words.replace(url, camera) });
  const saved = JSON.stringify(row);
  const next = { ...e, url: camera, jetsLook: 'glow', build: fix.slice(0, 7), id: 11, ts: ts + 30000 };
  const run = (episodes, notes = [row]) => recheckQueue({ config, notes, episodes, now: ts + 70000, fetch: false,
    spawnImpl: spawnFromHistory({ commits, main: later }) });
  const misses = [{ focused: false }, { attended: false }, { act: 'play' }, { hidden: true }, { frames: 0 },
    { browser: 'Safari' }, { devKey: 'pixel9' }, { chart: 'disc' }, { jetsLook: 'fill' }, { build: e.build },
    ...['t1', '706', '-34'].map(s => ({ url: camera.replace(s, s === '706' ? '707' : '9') }))];
  const visits = [initial, ...misses.map((patch, i) => ({ ...next, id: 100 + i, ...patch }))];
  for (const original of [row, join([e]), join([]), join([other])]) {
    const queue = await run(visits, [original]);
    assert.deepEqual(queue.typedChanges.map(c => [c.noteId, c.fixSha]), [[id, fix]]);
    if (!original.episodeId && !original.inspection) assert.equal(queue.length, 0);
  }
  const [waiting] = await run(visits);
  assert.equal(waiting.fixSha, fix);
  assert.equal(waiting.status, 'waiting');
  assert.equal(waiting.source, 'typed');
  assert.match(waiting.why, /unfocused/);
  assert.equal(waiting.link.endsWith(camera), true);
  assert.ok(!waiting.measurement && !waiting.reSeenLoad && !waiting.returnLoads);
  const [seen] = await run([...visits, next]);
  assert.equal(seen.reSeenEpisodeId, 11);
  assert.equal(seen.followUp.episodeId, 11);
  assert.equal(seen.measurement.episodeId, 11);
  assert.doesNotMatch(JSON.stringify(seen), /critical/);
  const repeated = { ...row, id: id + '0', devKey: next.devKey, ts: next.ts + 500,
    episodeId: next.id, build: next.build, inspection: undefined };
  assert.equal((await run([initial, next], [row, repeated]))[0].status, 'reopened');
  const otherTopic = { ...repeated, text: 'Jets have a new blank spot on #' + camera, symptoms: ['blank'] };
  assert.equal((await run([initial, next], [row, otherTopic]))[0].status, 're-seen');
  assert.equal((await run([initial, { ...next, zoom: 4 }], [row, repeated]))[0].status, 'waiting');
  const [unmeasured] = await run([initial, { ...next, anom: [] }]);
  assert.equal(unmeasured.measurement.episodeId, null);
  for (const rows of [[next], [initial, initial, next], [{ ...initial, ts: ts + 3901 }, next],
    [{ ...initial, url: camera.replace('t1', 't2') }, next], [{ ...initial, focused: true }, next]]) {
    assert.equal((await run(rows)).length, 0);
  }
  assert.equal(JSON.stringify(row), saved);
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
  for (const [visit, status] of [[join([e]), 'Episode linked'], [join([]), 'No verified episode yet']]) {
    const draft = preview([visit]);
    assert.ok(draft.includes(status));
    assert.doesNotMatch(draft, /recording/i);
    assert.equal(embedded(draft), embedded(prior));
  }
  const linked = text => preview([{ ...row, text: text + '#' + url }]);
  assert.match(linked('https://yaroslavvb.github.io/orbiflow/?debug=1'), /this view at ×3\.706<\/a>/);
  assert.match(linked('https://spacesheep.dev/@yaroslavvb/orbiflow'), /this view at ×3\.706<\/a>/);
  for (const address of ['https://example.org/', 'https://yaroslavvb.github.io/other/', 'https://name@yaroslavvb.github.io/orbiflow/'])
    assert.doesNotMatch(linked(address), /this view at ×3\.706<\/a>/);
  const html = preview([row, row, { ...row, id: 'n-1215-113958-2', text: '<script>bad</script>', pin: null }]);
  assert.equal(embedded(html), embedded(prior));
  assert.equal(html.match(/report-n-1215-113958-1/g).length, 1);
  assert.match(html, /Unfocused window · for inspection only/);
  const fix = { source: 'typed', noteId: id, fixSha: 'a'.repeat(40), fixTs: ts + 100, fixSubject: 'Dye <lighting>' };
  const withFix = patch => preview([{ ...row, recheck: { ...fix, ...patch } }]);
  assert.match(withFix({}), /commit\/a{40}".*Dye &lt;lighting&gt;/);
  assert.equal(embedded(withFix({})), embedded(prior));
  for (const patch of [{ noteId: id + '0' }, { fixSha: 'not-a-hash' }, { fixTs: ts - 1 }])
    assert.doesNotMatch(withFix(patch), /Linked change/);
  assert.match(html, /&lt;script&gt;bad/);
  assert.doesNotMatch(html, /<script>bad/);
  summary.date = date;
  assert.doesNotMatch(preview([row]), /Reports since the daily cutoff/);
});

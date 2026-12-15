// All alert families, duplicate and overlapping records, quiet measurements,
// observer boundaries and the private inspector links. Synthetic data only.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dayBounds, loadConfig } from '../lib/day.mjs';
import { renderPage } from '../lib/page.mjs';
import { VISUAL_FAMILIES } from '../lib/notes.mjs';
import { visualAlerts } from '../lib/visual-alerts.mjs';

const config = loadConfig(undefined, null);
const date = '2026-12-14';
const { fromMs, toMs } = dayBounds(date, config);
const ep = { id: 1, ts: fromMs, build: 'abcdef1', app: 'orbiflow', host: 'github-pages', pageKey: 'orbiflow',
  sig: '442', print: 'jets', chart: 'klein', devKey: 'ipad', act: 'ambient', attended: true, focused: true,
  frames: 120, skips: 0, pops: 0, anom: ['sampled-scene-pulse'] };
const report = changes => visualAlerts(date, changes.map((c, i) => ({ ...ep, id: i + 1, ...c })), config);

test('a zero-skip ambient alert survives without a note, independent of view size, basis, ordering or duplicates', () => {
  const tally = report([{}, { id: 1 }, { frames: 1, by: 'shown', ts: toMs - 1, focused: false, framed: true,
    anom: ['severe-ghosting', 'sampled-scene-pulse', 'severe-ghosting'], anomaliesOmitted: 2 },
    { anom: ['draw-gap', 'cold-start-hitch', 'noop-click'] }]);
  assert.deepEqual([tally.checked, tally.flagged, tally.measuredOnly, tally.omitted], [3, 2, 0, 1]);
  assert.deepEqual(tally.groups.map(g => g.rows.map(r => r.id)), [[3], [3, 1]]);
  for (const kind of [...VISUAL_FAMILIES.any.anom, 'sampled-scene-repeat', 'sampled-scene-pulse',
    'visual-stall', 'pan-drift', 'comma-screen-fill', 'edge-color-band', 'play-dir-flip'])
    assert.equal(report([{ anom: [kind] }]).flagged, 1, kind);
});

test('only eligible recordings from this day with both raw counters at zero qualify', () => {
  const tally = report([{ producer: 'lab' }, { producer: 'agent' }, { host: 'local' }, { pageKey: 'cut' },
    { app: 'unknown' }, { ts: fromMs - 1 }, { ts: toMs }, { attended: false }, { focused: false }, { sleep: true },
    { hidden: true }, { reason: 'pagehide' }, { pops: 1 }, { skips: 1, counted: 0, tailSkips: 1 },
    { id: -1 }, { id: null }, { skips: null }, { pops: undefined }]);
  assert.equal(tally.checked, 0);
  assert.equal(tally.groups.length, 0);
});

test('measurements without matching alerts retain their own units, validated samples and settled zero-frame reads', () => {
  const cutBands = { checked: 3, jagged: 2, handleEnds: 1, jaggedEnds: 1, maxPx: 4 };
  const crops = { surfaceAliasQueued: 4, surfaceAliasChecks: 3, surfaceAliasRisks: 1 };
  const blank = { blankFramesMode: 'window-delta', blankFrames: 2, blankProbes: 21 };
  const none = { anom: [] };
  const t = report([{ ...none, ...blank }, { ...none, ...crops, frames: 0, cutBands },
    { ...none, fid: 'blurry', fidGrade: 'sharp' }, { ...none, ghost: 0.4 },
    { ...crops, anom: ['surface-alias-risk'] }, { ...blank, anom: ['severe-ghosting'] }]);
  assert.deepEqual([t.checked, t.measuredOnly, t.flagged], [6, 4, 2]);
  assert.equal(t.groups.find(g => !g.alert && g.label === 'Surface aliasing risk').rows.length, 1);
  assert.match(t.groups.find(g => g.alert && g.label === 'Surface aliasing risk').rows[0].detail, /1 with aliasing risk/);
  const text = JSON.stringify(t.groups);
  for (const v of ['2 of 21 probes', '2/3 checked', '3/4 crops read', 'worst grade blurry', 'peak score 0.4']) assert.ok(text.includes(v), v);
  const invalid = report([{ ...crops, surfaceAliasChecks: 0 }, { cutBands: { ...cutBands, checked: 0 } },
    { ...blank, blankProbes: 1 }, { ...blank, blankFramesMode: 'lifetime' }, { ghost: 0.399 }, { ghost: 8 },
    { frames: 0, fidGrade: 'blurry', ghost: 1 }].map(c => ({ ...c, ...none })));
  assert.equal(invalid.groups.length, 0);
});

test('the daily report lists ghost peaks up to 2 once, with or without a matching alert', () => {
  const tally = report([{ anom: [], ghost: 1.12 }, { anom: [], ghost: 2 },
    { anom: ['severe-ghosting'], ghost: 1.93 }, { anom: [], ghost: 2.001 }, { anom: [], ghost: '1.2' }]);
  assert.deepEqual([tally.measuredOnly, tally.flagged], [2, 1]);
  const rows = tally.groups.flatMap(g => g.rows).sort((a, b) => a.id - b.id);
  assert.deepEqual(rows.map(r => [r.id, r.detail]), [[1, 'peak score 1.12'], [2, 'peak score 2'], [3, 'peak score 1.93']]);
});

test('inspector links and pressure use only the selected recording, without copying raw metadata into the page', () => {
  const secret = 'private@example.invalid';
  const a = report([{ dev: secret, devId: secret, url: secret, sess: secret, view: secret, sig: secret,
    print: secret, chart: secret, devKey: secret, build: secret, anom: [secret, 'sampled-scene-pulse'],
    loadContext: { v: 1, cpuStatus: 'blocked', cpuPeak: 'critical' } }, { loadContext: { v: 1, cpuStatus: 'observed', cpuPeak: 'serious' } }]);
  assert.ok(!JSON.stringify(a).includes(secret));
  const s = JSON.parse(readFileSync(new URL('../fixtures/summary-sample.json', import.meta.url)));
  const page = () => renderPage({ summary: s, config });
  assert.ok(!page().includes('id="visual-alerts"'));
  s.visualAlerts = { ...a, date: s.date };
  const part = page().split(' id="visual-alerts"')[1].split('</section>')[0];
  assert.ok(!part.includes(secret));
  // Static copy is outside the publisher's masking of data from notes.
  assert.doesNotMatch(part, /recording|transcri|diariz|\.m4a|hi-q|screenpipe|\btapes?\b(?!-out)|-flush\b|speaker_gate|recorder/i);
  assert.ok(part.includes('episode=1') && part.includes('episode=2'));
  assert.match(part, /CPU pressure unknown/);
  assert.match(part, /CPU pressure serious/);
});

test('uneven motion stays visible with no whole skip and is distinct from a slow timer', () => {
  const kinds = ['drag-cadence-jerk', 'wheel-cadence-jerk', 'zoom-cadence-jerk', 'motion-cadence-jerk'];
  const tally = report([
    ...kinds.map(k => ({ anom: [k, k] })),
    { anom: ['drag-cadence-jerk', 'moderate-ghosting'] },
    { anom: ['motion-cadence-jerk'], motionModes: { 'motion-cadence-jerk': ['coast', 'play', 'coast', 'private'] } },
    { anom: ['freeze-stall', 'cold-start-hitch', 'shown-gap', 'noop-click'] },
    { anom: [], loadContext: { v: 1, cpuStatus: 'observed', cpuPeak: 'critical' } },
  ]);
  assert.equal(tally.flagged, 6);
  assert.equal(tally.measuredOnly, 0);
  assert.equal(tally.groups.length, 5);
  assert.equal(tally.groups.flatMap(g => g.rows).length, 7);
  assert.equal(tally.groups.flatMap(g => g.rows).find(r => r.id === 6).detail, 'coast, play');
  assert.ok(!JSON.stringify(tally).includes('private'));
});

test('separate presentation evidence counts each episode once without promoting a timing gap to a picture fault', () => {
  const timed = { pairs: 60, held: 2, lost: 0, spacing: { intervals: 1, within1s: 1, maxMs: 800 } };
  const old = { by: 'shown', drawHz: 60, presentation: { bins: [0, 5, 77, 1, 0] } };
  const tally = report([
    { anom: [], presentation: timed }, { anom: [], ...old },
    { anom: ['shown-freeze', 'tab-return'] },
    { anom: ['drag-cadence-jerk'], presentation: timed },
    { anom: [], presentation: timed, ghost: 0.7 },
    { anom: ['shown-freeze'], presentation: { pairs: 3, held: 0, lost: 1 } },
  ]);
  assert.deepEqual([tally.checked, tally.flagged, tally.measuredOnly, tally.timingOnly], [6, 1, 1, 4]);
  const details = id => tally.groups.filter(g => g.timing).flatMap(g => g.rows.filter(r => r.id === id).map(r => r.detail));
  assert.match(details(1)[0], /2 held.*60 timed pairs.*800 ms/);
  assert.match(details(2)[0], /1 at 25 ms.*rounded.*spacing unknown/);
  assert.match(details(3)[0], /tab return/);
  assert.equal(details(6).length, 2);
  assert.ok(details(6).some(x => /1 lost/.test(x)));
  const summary = JSON.parse(readFileSync(new URL('../fixtures/summary-sample.json', import.meta.url)));
  summary.visualAlerts = { ...tally, date: summary.date };
  const html = renderPage({ summary, config }).split(' id="visual-alerts"')[1].split('</section>')[0];
  assert.match(html, /1 had a visual alert.*1 more had a warning.*4 additional episodes/);
  assert.match(html, /Browser timing to review/);
  assert.equal((html.match(/episode=6\b/g) ?? []).length, 2);
  const invalid = report([
    { ...old, by: 'clock' }, { ...old, drawHz: 120 }, { ...old, presentation: { bins: [0, 2, 12, 0, 0] } },
    { ...old, presentation: { bins: [0, -1, 12, 1, 0] } }, { presentation: { pairs: 2, held: 2, lost: 1 } },
    { presentation: { pairs: 0, held: 0, lost: 0, gaps: 1, pending: 1, missing: 3 } },
    { presentation: { pairs: 21, held: '1', lost: 0 } }, { presentation: timed, hidden: true },
  ].map(c => ({ ...c, anom: [] })));
  assert.deepEqual(invalid.groups, []);
});

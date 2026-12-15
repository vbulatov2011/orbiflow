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

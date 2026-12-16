// Across sheet, flat domain and tiling. The case named a completed
// Unfold, for which the preceding click shows the wrong moment.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadConfig } from '../lib/day.mjs';
import { slim } from '../lib/telemetry.mjs';
import { classify, joinNotes } from '../lib/notes.mjs';
import { reportCoverage } from '../lib/report-coverage.mjs';
import { returnMeasurement } from '../lib/return-reading.mjs';
import { visualAlerts } from '../lib/visual-alerts.mjs';
import { reportsAfterCutoff } from '../lib/recent-reports.mjs';
import { fixQueue } from '../lib/score.mjs';

const config = loadConfig(undefined, null), date = '2026-12-15';
const id = 'n-1215-095544', ts = Date.parse(date + 'T09:55:44-08:00');
const text = 'Feedback to OrbiFlow: I just unfolded Infinity, Infinity, Infinity, and some of the seams are not visible, ' +
  'so I think maybe I need to improve my rendering so that the seams are always visible when unfolding.';
const url = 'k=iii&p=012&c=&print=jets&eye=-0.234_0.127_1_0.014&tab=surface&unf=1';
const old = { id: 2, ts, build: 'abcdef1', app: 'orbiflow', pageKey: 'orbiflow', host: 'github-pages',
  devKey: 'm5', browser: 'Chrome', sig: '∞∞∞', print: 'jets', chart: 'disc', url, vp: '1200x860',
  mode: 'unfold', act: 'surface-turn', acts: ['surface-turn', 'wheel', 'unfold-scrub'],
  hand: true, focused: true, attended: true, frames: 150, skips: 0, pops: 0 };
const sample = { v: 1, phase: 3, at: 1000, checks: 7, expected: 25, missing: 1, faint: 2, sampled: 5, weak: 3 };
const quiet = { ...sample, missing: 0, faint: 0, weak: 0 };
const e = { ...old, unfoldSeams: sample };
const labels = ['Unfold seam coverage', 'line contrast'];
const empty = labels.map(label => ({ label, detail: null }));
const join = (row, words = text) => joinNotes([{ text: words, id, ts }], [row].flat(), config, { block: false })[0];
const checks = (row, n = join(row)) => reportCoverage(date, [n], [row], { rows: [] }, config).rows[0].checks;
const alerts = patch => visualAlerts(date, [{ ...e, ...patch }], config);

test('the pending report asks for Unfold edges and their contrast, never stray ink', async () => {
  const { rows } = await reportsAfterCutoff({ date: '2026-12-14', now: ts + 1000, config,
    loadVoice: () => [{ text, id, ts }], loadEpisodes: () => [e] });
  assert.deepEqual(rows[0].pendingChecks, labels);
  assert.equal(rows[0].reading, undefined);
  for (const words of [text, 'The seams disappear while unfolding.', 'In Unfold the seam is too faint.',
    "I can't see the seams in Unfold.", 'Missing seams on the unfolded torus.']) {
    const c = classify(words);
    assert.ok(c.symptoms.includes('unfold-seams') && !c.symptoms.includes('artifacts'), words);
  }
  for (const words of ['The cut has missing seams.', 'The seam is faint in Zip.', 'Add Unfold seams.',
    'The seams are visible in Unfold.', 'The unfolded surface has a stray seam.'])
    assert.ok(!classify(words).symptoms.includes('unfold-seams'), words);
});

test('a completed sheet beats the opening click, with no borrowed alert or inferred visibility', () => {
  const opening = { ...e, id: 1, ts: ts - 5000, act: 'unfold', frames: 71, url: url.replace('unf=1', 'unf=.003') };
  const ambient = { ...e, id: 3, ts: ts + 23000, act: 'ambient', frames: 22 };
  const other = { ...e, id: 4, ts: ts + 39000, act: 'unfold', print: 'pebbles', url: url.replace('jets', 'pebbles') };
  const n = join([opening, { ...old, anom: ['center-seam', 'border-stray-ink'] }, ambient, other]);
  assert.equal(n.episodeId, old.id);
  assert.deepEqual(n.evidenceEpisodes, [old.id]);
  assert.equal(n.caught, 'no');
  assert.match(n.why, /No matching Unfold seam measurement/);
  assert.deepEqual(checks(old, n), empty);
  assert.deepEqual(checks(old, { ...n, symptoms: ['artifacts'], hints: { act: 'unfold' } }), empty);
  for (const bad of [opening, other, { ...e, mode: 'surface', decomposing: true }, { ...e, mode: 'zip' },
    { ...e, focused: false }, { ...e, hidden: true }, { ...old, frames: 0 }, { ...e, surfaceMixed: true }])
    assert.equal(join(bad).episodeId, undefined, JSON.stringify(bad));
  assert.equal(join({ ...other, ts }, 'Feedback for Orbiflow. In Jets the seams disappear during Unfold.').episodeId, undefined);
});

test('sheet, domain and tile samples survive storage, including static frames with their own draw check', () => {
  for (const [phase, at] of [[1, 75], [2, 660], [3, 1000]]) {
    const m = { ...sample, phase, at };
    for (const frames of [0, 35]) {
      const row = { ...e, frames, unfoldSeams: m, url: url.replace('unf=1', 'unf=' + at / 1000) };
      const n = join(row, 'During Unfold the seams are missing.');
      assert.equal(n.caught, 'partly');
      const [submission, contrast] = checks(row, n);
      assert.match(submission.detail, /25 expected strokes, 1 missing and 2 faint/);
      assert.match(contrast.detail, /3 of 5/);
      for (const raw of [row, { ...old, frames, diagnostics: { unfoldSeams: { ...m, discard: 1 } } }])
        assert.deepEqual(slim(slim(raw, config), config).unfoldSeams, m);
      assert.equal(alerts({ frames, unfoldSeams: m, anom: ['unfold-seams'] }).flagged, 1);
    }
  }
  const unsampled = { ...e, unfoldSeams: { ...sample, sampled: 0, weak: 0 } };
  assert.equal(checks(unsampled)[1].detail, null);
  assert.doesNotMatch(checks(unsampled)[0].detail, /contrast/i);
  assert.match(join(unsampled).why, /Contrast unmeasured/);
  const wrongStage = { ...e, unfoldSeams: { ...sample, phase: 1, at: 10 } };
  assert.equal(join(wrongStage).caught, 'no');
  assert.deepEqual(checks(wrongStage), empty);
});

test('only structural gaps trigger an alert, weak sites alone stay available for review', () => {
  const weak = { ...quiet, weak: 1 };
  assert.deepEqual([alerts({ unfoldSeams: weak }).flagged, alerts({ unfoldSeams: weak }).measuredOnly], [0, 1]);
  for (const patch of [{ unfoldSeams: null }, { unfoldSeams: quiet }, { unfoldSeams: { ...sample, checks: 0 } },
    { mode: 'zip' }, { mode: 'pattern' }, { mode: 'surface' }, { frames: -1 }, { hidden: true }, { surfaceMixed: true }])
    assert.equal(alerts({ ...patch, anom: ['unfold-seams'] }).groups.length, 0);
  for (const unfoldSeams of [sample, weak, quiet, null]) {
    const [task] = fixQueue({ date, devices: {}, notes: { items: [join({ ...e, unfoldSeams })] } }, config);
    assert.equal(task.kind, !unfoldSeams || unfoldSeams === quiet ? 'missed-note' : 'visual-check');
    assert.match(task.title, /verify Unfold seams/);
    assert.match(task.prompt, /sampled contrast/);
    assert.doesNotMatch(task.prompt, /red above|skips and pops per 1000/);
  }
});

test('rechecks compare actual sample stages and preserve uncertainty on a changed camera, address or print', () => {
  const follow = (original, patch) => returnMeasurement(join(original), original, [{ ...e, id: 9, ...patch }], null);
  for (const patch of [{ url: url.replace('0.127', '0.129') }, { url: url.replace('012', '021') },
    { url: url.replace('unf=1', 'unf=.4') }, { url: '' }, { print: 'pebbles', url: url.replace('jets', 'pebbles') },
    { mode: 'zip' }, { vp: '860x1200' }, { visiblePanes: 'surface', mode: 'surface' },
    { unfoldSeams: { ...sample, phase: 1, at: 30 } }, { unfoldSeams: null }]) {
    const m = follow(old, patch);
    assert.deepEqual([m.episodeId, m.also[0].episodeId], [null, null], JSON.stringify(patch));
  }
  assert.equal(follow(e, { unfoldSeams: { ...sample, phase: 2 } }).episodeId, null);
  const match = follow(old, { frames: 0 });
  assert.deepEqual([match.episodeId, match.also[0].episodeId], [9, 9]);
});

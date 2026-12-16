// Compare the reported print with Clocks on the same sphere, and the
// reported pole with other chart, rotation, zoom and visibility states.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadConfig } from '../lib/day.mjs';
import { classify, joinNotes } from '../lib/notes.mjs';
import { slim } from '../lib/telemetry.mjs';
import { reportCoverage } from '../lib/report-coverage.mjs';
import { returnMeasurement } from '../lib/return-reading.mjs';
import { visualAlerts } from '../lib/visual-alerts.mjs';
import { fixQueue } from '../lib/score.mjs';
import { reportsAfterCutoff } from '../lib/recent-reports.mjs';

const config = loadConfig(undefined, null), date = '2026-12-15';
const id = 'n-1215-170621', ts = Date.parse(date + 'T17:06:21-08:00');
const text = "Feedback to OrbiFlow. I'm looking at Riemann sphere on Jetforce Star-Star. " +
  "I think it should follow the same logic as Clox where it renders all to infinity. " +
  "Currently the Riemann sphere is not rendered all the way in. There's like a black hole in the middle.";
const url = 'k=**&e=2&chart=riemann&print=jets&tc=p3.021.102.012_t6.0.0.1&ball=0.3017614_0.9530986_0.0045817_0.0228509&z=2.018';
const old = { id: 2, ts, dur: 3000, build: 'abcdef1', app: 'orbiflow', pageKey: 'orbiflow', host: 'github-pages',
  devKey: 'm5', browser: 'Chrome', sig: '**', print: 'jets', chart: 'riemann', zoom: 2.02, url,
  vp: '1200x860', visiblePanes: 'pattern', act: 'ambient', focused: true, attended: true,
  frames: 100, skips: 0, pops: 0 };
const sample = { v: 1, probes: 3, holes: 2, radius: 14, inner: 1, outer: 75 };
const e = { ...old, riemannPole: sample };
const label = 'Riemann pole coverage';
const join = (row, words = text) => joinNotes([{ text: words, id, ts }], [row].flat(), config, { block: false })[0];
const checks = (row, n = join(row)) => reportCoverage(date, [n], [row], { rows: [] }, config).rows[0].checks;
const alerts = patch => visualAlerts(date, [{ ...e, ...patch }], config);

test('all four pole reports name the print with the gap, independently of the working example', async () => {
  for (const [words, print, sig] of [
    ["The clocks. The Riemann sphere still has a black hole for Jets view. Under Clocks view, it's been fixed, but under, Jets, there's still this hole.", 'jets', null],
    ['In the jets view for the 3Star-3, the ribbon hole should not be black.', 'jets', '3∗3'],
    ["The clocks go real nice in the Riemann sphere, there's a nice infinite behavior, but the weave does not. I want to see this infinite, infinite weave when I zoom into the Riemann sphere.", 'weave', null],
    [text, 'jets', '∗∗'],
  ]) {
    const c = classify(words);
    assert.equal(c.category, 'visual', words);
    assert.deepEqual(c.viewParts, { print, sig, chart: 'riemann' }, words);
    assert.ok(c.symptoms.includes('riemann-pole') && !c.symptoms.includes('artifacts'), words);
  }
  for (const other of ['The torus has a black hole.', 'Riemann sphere has no black hole.',
    'Riemann sphere is not rendered in Safari.', 'Riemann sphere has a seam.',
    'On the half-plane it does not go to infinity.', 'The Riemann black hole is gone.'])
    assert.ok(!classify(other).symptoms.includes('riemann-pole'), other);
  const { rows } = await reportsAfterCutoff({ date: '2026-12-14', now: ts + 1000, config,
    loadVoice: () => [{ text, id, ts }], loadEpisodes: () => [e] });
  assert.deepEqual(rows[0].pendingChecks, [label]);
});

test('only the reported recording supplies evidence, including a still with a visible pole', () => {
  const clocks = { ...e, id: 1, print: 'clocks', url: url.replace('jets', 'clocks') };
  const n = join([clocks, { ...old, anom: ['center-seam', 'blank-screen'] }, { ...e, id: 3, ts: ts + 9000 }]);
  assert.equal(n.episodeId, old.id);
  assert.deepEqual(n.evidenceEpisodes, [old.id]);
  assert.equal(n.caught, 'no');
  assert.match(n.why, /No matching Riemann pole/);
  assert.deepEqual(checks(old, { ...n, symptoms: ['artifacts'] }), [{ label, detail: null }]);
  for (const mode of ['pan', 'draw']) {
    const legacy = { ...e, mode, visiblePanes: undefined };
    assert.equal(join(legacy).episodeId, e.id);
    assert.deepEqual(checks(legacy), [{ label, detail: null }]);
    assert.equal(join({ ...legacy, url: url + '&tab=surface' }).episodeId, undefined);
  }
  for (const bad of [clocks, { ...e, chart: 'plane' }, { ...e, visiblePanes: 'mixed' }, { ...e, focused: false },
    { ...e, hidden: true }, { ...old, frames: 0 }, { ...e, surfaceMixed: true }, { ...e, ts: ts + 60000 }])
    assert.equal(join(bad).episodeId, undefined, JSON.stringify(bad));
  for (const frames of [0, 100]) {
    const row = { ...e, frames };
    assert.equal(join(row).caught, 'partly');
    const seen = checks(row);
    assert.equal(seen.length, 1);
    assert.equal(seen[0].label, label);
    assert.match(seen[0].detail, /2 of 3/);
  }
});

test('pole readings survive storage across prints, one suspect sample only merits review', () => {
  for (const print of ['jets', 'fluid', 'weave', 'chain', 'clocks', 'waves', 'scrolls', 'draw']) {
    const row = { ...old, frames: 0, print, url: url.replace('jets', print) };
    for (const raw of [{ ...row, riemannPole: sample },
      { ...row, diagnostics: { visiblePanes: 'pattern', riemannPole: { ...sample, discard: 4 } } }])
      assert.deepEqual(slim(slim(raw, config), config).riemannPole, sample);
    assert.equal(alerts(row).flagged, 1);
  }
  const one = { ...sample, holes: 1 };
  assert.equal(alerts({ riemannPole: one }).measuredOnly, 1);
  for (const patch of [{ chart: 'plane' }, { visiblePanes: 'mixed' }, { visiblePanes: 'surface' }, { visiblePanes: undefined },
    { frames: -1 }, { riemannPole: { ...sample, holes: 4 } }, { riemannPole: null }, { url: url.replace('jets', 'fluid') }])
    assert.equal(alerts({ ...patch, anom: ['riemann-pole'] }).groups.length, 0);
  for (const riemannPole of [sample, one, null]) {
    const [task] = fixQueue({ date, devices: {}, notes: { items: [join({ ...e, riemannPole })] } }, config);
    assert.equal(task.kind, riemannPole ? 'visual-check' : 'missed-note');
    assert.match(task.title, /verify Riemann pole coverage/);
    assert.match(task.prompt, /surrounding annulus/);
    assert.doesNotMatch(task.prompt, /red above|skips and pops per 1000/);
  }
});

test('finite Weave lines are a separate warning even without a flat pixel sample', () => {
  const words = 'On the Riemann sphere the Clocks go to infinity but the Weave does not.';
  for (const holes of [0, 1]) {
    const riemannPole = { ...sample, holes, finite: 1 };
    const row = { ...e, print: 'weave', url: url.replace('jets', 'weave'), riemannPole };
    assert.equal(join(row, words).caught, 'partly');
    assert.deepEqual(slim(slim(row, config), config).riemannPole, riemannPole);
    const summary = alerts(row);
    assert.equal(summary.flagged, 1);
    assert.equal(summary.groups.length, 1);
    assert.match(summary.groups[0].label, /infinity/);
    assert.equal(alerts({ ...row, riemannPole: { ...riemannPole, finite: sample.probes + 1 } }).flagged, 0);
  }
});

test('one camera, address and scale identify valid pole returns on an older report', () => {
  const follow = patch => returnMeasurement(join(old), old, [{ ...e, id: 7, ...patch }], null);
  for (const patch of [{ chart: 'plane' }, { print: 'weave' }, { sig: '333' }, { vp: '860x1200' }, { url: '' },
    { jetsZoomChanged: true }, { url: url.replace('0.301', '0.303') }, { url: url.replace('t6', 't5') },
    { url: url.replace('2.018', '2.108') }, { visiblePanes: 'surface' }, { riemannPole: undefined }])
    assert.equal(follow(patch).episodeId, null);
  assert.equal(follow({ frames: 0 }).episodeId, 7);
  for (const original of [old, e]) {
    const zoom = { ...original, jetsZoomChanged: true };
    const r = returnMeasurement(join(zoom), zoom, [{ ...e, id: 7 }], null);
    assert.equal(r.episodeId, original === old ? 7 : null);
  }
});

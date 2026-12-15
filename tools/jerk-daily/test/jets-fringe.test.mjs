// Jets only. Cover image sampling with and without a warning, the zoom
// gesture, the exact linked scale, and a later independent comparison.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { sanitizeJetMotion } from '../../../collector/src/jet-motion.js';
import { loadConfig } from '../lib/day.mjs';
import { slim } from '../lib/telemetry.mjs';
import { classify, joinNotes } from '../lib/notes.mjs';
import { jetMotionEvidence } from '../lib/jet-motion.mjs';
import { reportCoverage } from '../lib/report-coverage.mjs';
import { gestureOf, returnMeasurement } from '../lib/return-reading.mjs';
import { visualAlerts } from '../lib/visual-alerts.mjs';
import { fixQueue } from '../lib/score.mjs';

const config = loadConfig(undefined, null);
const date = '2026-12-15', ts = Date.parse(date + 'T18:00:00Z');
const url = 'k=*632&print=jets&tc=g1_p6.103254.345012&v=-34.2981895_-31.8187734_0&z=3.706';
const text = 'Feedback for Orbiflow. When I zoomed into #' + url + ", I'm seeing fringing. Maybe the solver needs to be updated to avoid this kind of artifact.";
const motion = { ...JSON.parse(readFileSync(new URL('../fixtures/jet-motion.json', import.meta.url), 'utf8')), solver: 'flat' };
const fringe = { patches: 18, ridges: 2, peak: 14 };
const e = { id: 1, ts, dur: 1000, app: 'orbiflow', pageKey: 'orbiflow', host: 'github-pages', build: 'abcd123',
  devKey: 'pixel10', dev: 'Pixel 10 · Chrome', browser: 'Chrome', sig: '*632', print: 'jets', chart: 'plane',
  act: 'zoom-pinch', zoom: 3.706, jetsLook: 'glow', url, frames: 60, skips: 0, pops: 0, anom: [], focused: true,
  attended: true, jetMotion: { ...motion, fringe } };
const join = (rows, words = text) => joinNotes([{ id: 'n-1215-100000', ts, text: words }], rows, config)[0];
const report = (n, rows) => reportCoverage(date, [n], rows, { rows: [] }, config);

test('full, compact and saved readings agree with the collector, including a measured zero', () => {
  for (const probe of [fringe, { patches: 9, ridges: 0, peak: 0 }]) {
    const m = { ...motion, fringe: { ...probe, private: 'unused' } };
    for (const raw of [{ diagnostics: { jetMotion: m } }, { jetMotion: m }]) {
      const row = slim(raw, config);
      assert.deepEqual(row.jetMotion, sanitizeJetMotion(m));
      assert.deepEqual(row.jetMotion.fringe, probe);
      assert.deepEqual(slim(row, config).jetMotion, row.jetMotion);
      assert.match(jetMotionEvidence(row.jetMotion), /before bloom.*peak contrast/);
    }
  }
  for (const bad of [undefined, null, { ...fringe, patches: 1 }, { ...fringe, peak: 7 },
    { ...fringe, peak: 256 }, { ...fringe, ridges: 20 }, { ...fringe, ridges: 1.5 }]) {
    const m = { ...motion, fringe: bad };
    assert.deepEqual(slim({ jetMotion: m }, config).jetMotion, motion);
    assert.deepEqual(sanitizeJetMotion(m), motion);
  }
});

test('classify reported Jets fringing separately from seams and solver diagnoses', () => {
  assert.equal(classify(text).fringeZoom, 3.706);
  for (const words of [text, "I'm seeing fringing when I zoom into Jets.", 'Bright fringes in the Jets.']) {
    const c = classify(words);
    assert.equal(c.category, 'visual', words);
    assert.ok(c.symptoms.includes('jets-fringe'), words);
  }
  for (const words of ['The Jets have no fringing.', 'Please check for fringing on Jets.',
    'Fringing on the clocks, unlike Jets.', 'The solver has a bug.', 'I see artifacts on Jets.'])
    assert.ok(!classify(words).symptoms.includes('jets-fringe'), words);
});

test('zoomed evidence is a partial lead from the selected gesture, even if another artifact fired', () => {
  const wrong = { ...e, id: 2, zoom: 3.705, url: '', anom: ['center-seam', 'blank-screen'] };
  const primary = { ...e, ts: ts - 5000, act: 'drag', acts: ['zoom-pinch'], jetsZoomChanged: true };
  const rows = [wrong, primary];
  const n = join(rows);
  assert.deepEqual([n.episodeId, n.caught, n.evidenceEpisodes], [1, 'partly', [1]]);
  assert.match(n.why, /2\/18 patches.*14\/255.*3\.706.*scale varied/);
  const coverage = report(n, rows);
  assert.equal(coverage.rows[0].checks.length, 1);
  assert.match(coverage.rows[0].checks[0].detail, /2\/18 patches/);
  const [task] = fixQueue({ date, devices: {}, notes: { items: [n] }, reportCoverage: coverage }, config);
  assert.match(task.title, /verify Jets fringing/);
  assert.match(task.prompt, /before bloom and on screen/);
  for (const change of [{ zoom: 3.707 }, { print: 'clocks' }, { hidden: true }, { attended: false }, { frames: 0 }])
    assert.equal(join([{ ...e, ...change }]).episodeId, undefined, JSON.stringify(change));
  for (const change of [{ act: 'play' }, { ts: ts - 60000 }, { jetMotion: motion }]) {
    const row = { ...e, ...change, anom: ['center-seam', 'blank-screen'], skips: 33, pops: 9 };
    const missing = join([row]);
    assert.equal(missing.caught, 'no');
    assert.equal(report(missing, [row]).rows[0].checks[0].detail, null);
  }
});

test('diagnostic and alert channels deduplicate and never turn a missing or single ridge into a warning', () => {
  const warning = { ...e, anom: ['sampled-scene-fringe'] };
  for (const row of [e, warning, { ...warning, jetMotion: motion }]) {
    const tally = visualAlerts(date, [row], config);
    assert.deepEqual([tally.flagged, tally.groups.length, tally.groups[0].rows.length], [1, 1, 1]);
    assert.equal(join([row]).caught, 'partly');
  }
  for (const ridges of [0, 1]) {
    const row = { ...e, jetMotion: { ...motion, fringe: { ...fringe, ridges } } };
    assert.equal(visualAlerts(date, [row], config).flagged, 0);
    const n = join([row]);
    assert.equal(n.caught, 'no');
    assert.ok(report(n, [row]).rows[0].checks[0].detail.includes(ridges + '/18 patches'));
  }
  const exit = { ...warning, reason: 'pagehide', hidden: true, hand: true };
  const separate = visualAlerts(date, [exit], config);
  assert.equal(separate.flagged, 0);
  assert.equal(separate.atExit.flagged, 1);
  assert.equal(join([exit]).episodeId, undefined);
  for (const row of [{ ...warning, print: 'chain' }, { ...warning, frames: 0 }, { ...warning, hidden: true }])
    assert.equal(visualAlerts(date, [row], config).flagged, 0);
});

test('a later comparison needs the original zoom, look, color settings and gesture', () => {
  const original = { ...e, jetMotion: motion };
  const n = join([original]);
  const compare = patch => returnMeasurement(n, original, [{ ...e, id: 7, ...patch }], gestureOf(n, original));
  assert.equal(compare({}).episodeId, 7);
  assert.match(compare({ jetsZoomChanged: true }).detail, /scale varied/);
  for (const patch of [{ zoom: 1 }, { jetsLook: 'fill' }, { url: 'tc=other' }, { act: 'play' },
    { jetMotion: motion }, { hidden: true }, { frames: 0 }]) assert.equal(compare(patch).episodeId, null);
  assert.equal(n.caught, 'no');
});

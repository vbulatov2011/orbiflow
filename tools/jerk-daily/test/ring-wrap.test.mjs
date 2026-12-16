// Both dye prints across the seven friezes, with and without usable
// pre-bloom samples. A cover mismatch is distinct from a visible step.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FRIEZES } from '../../../src/signature.js';
import { loadConfig } from '../lib/day.mjs';
import { slim } from '../lib/telemetry.mjs';
import { classify, joinNotes } from '../lib/notes.mjs';
import { reportCoverage } from '../lib/report-coverage.mjs';
import { returnMeasurement } from '../lib/return-reading.mjs';
import { visualAlerts } from '../lib/visual-alerts.mjs';
import { reportsAfterCutoff } from '../lib/recent-reports.mjs';
import { fixQueue } from '../lib/score.mjs';

const config = loadConfig(undefined, null), date = '2026-12-15';
const id = 'n-1215-171013', ts = Date.parse(date + 'T17:10:13-08:00');
const text = 'Feedback to, feedback to OrbiFlow. I just looked, I just took one of the freezes, and I opened the ' +
  "conformal ring and it doesn't match up, so I think the conformal ring visualization is broken for this kind of, " +
  'uh, this kind of visualization, so maybe look at my history to fix it.';
const url = 'k=i*&chart=ring&print=jets&tc=c3.0.1_t5.0.1&v=1.6264367_0_0&z=1.077';
const sample = { v: 1, copies: 8, period: 15, colors: 3, moved: 3, steps: 5, shift: 3, probes: 2, rows: 64, jumps: 16, hits: 2 };
const dark = { ...sample, rows: 0, jumps: 0, hits: 0 };
const quiet = { ...sample, period: 1, colors: 1, moved: 0, steps: 1, shift: 0, jumps: 0, hits: 0 };
const e = { id: 3, ts, dur: 3000, build: 'abcdef1', app: 'orbiflow', pageKey: 'orbiflow', host: 'github-pages',
  devKey: 'm5', browser: 'Chrome', sig: '∞*', print: 'jets', chart: 'ring', zoom: 1.08, url,
  vp: '1200x860', visiblePanes: 'pattern', act: 'drag', hand: true, focused: true, attended: true,
  frames: 100, skips: 0, pops: 0, ringWrap: sample };
const labels = ['ring wrap compatibility', 'color across the ring join'];
const join = (row, words = text) => joinNotes([{ text: words, id, ts }], [row], config, { block: false })[0];
const checks = (row, n = join(row)) => reportCoverage(date, [n], [row], { rows: [] }, config).rows[0].checks;

test('the spoken ring mismatch retains two pending measurements without borrowing a nearby visit', async () => {
  const { rows } = await reportsAfterCutoff({ date: '2026-12-14', now: ts + 1000, config,
    loadVoice: () => [{ text, id, ts }], loadEpisodes: () => [e] });
  assert.deepEqual(rows[0].pendingChecks, labels);
  assert.equal(rows[0].reading, undefined);
  for (const words of [text, 'The Jets ring view does not close.', 'The Fluid print has a seam at the bottom of the conformal ring.',
    'The conformal ring edges are misaligned.']) assert.ok(classify(words).symptoms.includes('ring-wrap'), words);
  for (const words of ['The Rings print does not match up.', 'The disc does not close.',
    'The counter does not match in the conformal ring.', 'Clocks in the ring view do not line up.',
    'No visible seam at the bottom of the conformal ring.', 'The conformal ring is blurry.'])
    assert.ok(!classify(words).symptoms.includes('ring-wrap'), words);
});

test('structural conflicts and measured color steps each leave the visual report open', () => {
  assert.equal(join(e).caught, 'partly');
  const [geometry, ink] = checks(e);
  assert.match(geometry.detail, /8 base copies.*15 copies.*does not close.*3 of 3.*3\/5/);
  assert.match(ink.detail, /16 of 64.*2 of 2/);
  for (const ringWrap of [dark, { ...dark, probes: 0 }]) {
    const row = { ...e, ringWrap };
    assert.equal(join(row).caught, 'partly');
    assert.deepEqual(checks(row), [geometry, { label: labels[1], detail: null }]);
  }
  const old = { ...e, ringWrap: null, anom: ['center-seam', 'blank-screen'] };
  assert.equal(join(old).caught, 'no');
  assert.deepEqual(checks(old, { ...join(old), symptoms: ['broken'] }), labels.map(label => ({ label, detail: null })));
  const clear = { ...old, ringWrap: quiet };
  assert.equal(join(clear).caught, 'no');
  assert.match(checks(clear)[1].detail, /0 of 64/);
  const extra = checks(e, join(e, text + ' It is also blurry.'));
  assert.ok(extra.some(m => /blur/i.test(m.label)));
});

test('both dye prints retain validated samples, with picture alerts only for repeated steps', () => {
  const alerts = patch => visualAlerts(date, [{ ...e, ...patch }], config);
  for (const print of ['jets', 'fluid']) for (const [k, sig] of Object.entries(FRIEZES)) {
    const view = { chart: 'ring', sig, print, url: url.replace('i*', k).replace('jets', print) };
    for (const raw of [{ ringWrap: sample }, { diagnostics: { ringWrap: { ...sample, extra: 'discard' } } }])
      assert.deepEqual(slim(slim({ ...raw, ...view }, config), config).ringWrap, sample);
    const summary = alerts({ ...view, anom: ['ring-wrap'] });
    assert.deepEqual([summary.flagged, summary.measuredOnly], [1, 0]);
    assert.match(summary.groups[0].label, /Repeated color step/);
  }
  for (const ringWrap of [dark, { ...sample, hits: 1 }, { ...quiet, probes: 0, rows: 0 }]) {
    const summary = alerts({ ringWrap });
    assert.deepEqual([summary.flagged, summary.measuredOnly], [0, 1]);
  }
  for (const patch of [{ chart: 'plane' }, { print: 'clocks' }, { visiblePanes: 'surface' }, { visiblePanes: 'mixed' },
    { surfaceMixed: true }, { frames: 0 }, { ringWrap: quiet }, { ringWrap: null }, { ringWrap: { ...sample, hits: 9 } }])
    assert.equal(alerts({ ...patch, anom: ['ring-wrap'] }).groups.length, 0);
});

test('one device and camera supply the original, with matching settings and independent coverage on returns', () => {
  for (const patch of [{ chart: 'plane' }, { print: 'clocks' }, { visiblePanes: 'surface' }, { devKey: 'ipad' },
    { url: url.replace('ring', 'plane') }, { hidden: true }])
    assert.notEqual(join({ ...e, ...patch }, 'Feedback for Orbiflow. On my laptop the conformal ring does not match up.').caught, 'partly');
  const old = { ...e, ringWrap: null };
  const n = join(old);
  const follow = (...patches) => returnMeasurement(n, old, patches.map((patch, i) => ({ ...e, id: 7 + i, ...patch })), null);
  const mixed = follow({ ringWrap: dark }, {});
  assert.equal(mixed.episodeId, 7);
  assert.equal(mixed.also[0].episodeId, 8);
  for (const patch of [{ url: url.replace('1.626', '1.625') }, { url: url.replace('t5', 't4') },
    { url: url.replace('1.077', '1.078') }, { url: url.replace('ring', 'plane') }, { url: '' },
    { chart: 'plane' }, { print: 'fluid' }, { sig: '*22∞' }, { vp: '860x430' }, { jetsZoomChanged: true },
    { jetsLook: 'fill' }, { visiblePanes: 'unknown' }, { frames: 0 }, { act: 'tc' }, { ringWrap: null }]) {
    const result = follow(patch);
    assert.deepEqual([result.episodeId, result.also[0].episodeId], [null, null], JSON.stringify(patch));
  }
});

test('the queue calls for checking the join independently of timing and unrelated alerts', () => {
  for (const ringWrap of [sample, dark, null]) {
    const [task] = fixQueue({ date, devices: {}, notes: { items: [join({ ...e, ringWrap })] } }, config);
    assert.equal(task.kind, ringWrap ? 'visual-check' : 'missed-note');
    assert.match(task.title, /verify the conformal ring join/);
    assert.match(task.prompt, /both sides of the join/);
    assert.doesNotMatch(task.prompt, /red above|skips and pops per 1000/);
  }
});

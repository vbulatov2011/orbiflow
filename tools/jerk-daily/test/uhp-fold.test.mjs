// Sweep both dye prints and both edges, including incomplete coverage,
// a quiet frame and incompatible replays of the same half-plane surface.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadConfig } from '../lib/day.mjs';
import { slim } from '../lib/telemetry.mjs';
import { classify, joinNotes } from '../lib/notes.mjs';
import { reportCoverage } from '../lib/report-coverage.mjs';
import { gestureOf, returnMeasurement } from '../lib/return-reading.mjs';
import { visualAlerts } from '../lib/visual-alerts.mjs';
import { reportsAfterCutoff } from '../lib/recent-reports.mjs';

const config = loadConfig(undefined, null), date = '2026-12-15';
const id = 'n-1215-172220-1', when = date + 'T17:22:20-08:00', ts = Date.parse(when);
const url = 'k=*iii&p=k0-k1-k2&c=&chart=uhp&print=jets&tc=p3.012.021.102_t2.0.0.1&v=0_-1.6072524974_3.2640773756_0.0013939535';
const text = 'why can I zoom out in [this view](https://yaroslavvb.github.io/orbiflow/#' + url +
  "), And it doesn't repeat infinitely. Is that a problem with rendering?";
const direct = { n: 12, left: 3, right: 0, unknown: 1, limit: 28, periodPx: 0, views: 3 };
const reduced = { ...direct, left: 0, unknown: 0, periodPx: 30.81 };
const e = { id: 3, ts, dur: 2000, build: 'abcdef1', app: 'orbiflow', pageKey: 'orbiflow', host: 'github-pages',
  devKey: 'pixel10', browser: 'Chrome', sig: '*∞∞∞', print: 'jets', chart: 'uhp', zoom: 1, url,
  vp: '430x860', visiblePanes: 'pattern', act: 'zoom-pinch', hand: true, focused: true, attended: true,
  frames: 100, skips: 0, pops: 0, uhpFold: direct };
const typed = { id, ts, source: 'typed', reportKind: 'visual', text, pin: { id: e.id, build: e.build } };
const join = row => joinNotes([typed], [row], config)[0];
const check = row => reportCoverage(date, [join(row)], [row], { rows: [] }, config).rows[0].checks[0];

test('an unpinned half-plane report retains a pending measurement without adopting a nearby recording', async () => {
  const markdown = '## Observed · ' + id + '\n\n<!-- orbiflow-report visual ' + when + ' -->\n> ' + text;
  const { rows } = await reportsAfterCutoff({ date: '2026-12-14', config, markdown, now: ts + 1000,
    history: async () => [], loadEpisodes: () => [e] });
  assert.deepEqual(rows[0].pendingChecks, ['half-plane edge fold measurement']);
  assert.equal(rows[0].reading, undefined);
  for (const words of ['Jets in the upper half-plane stop repeating.', 'The half plane tiles disappear on the left.',
    'The UHP Fluid print does not tile.']) assert.ok(classify(words).symptoms.includes('uhp-repeat'), words);
  for (const words of ['The pattern stops repeating in the disc.', 'The half-plane Clocks stop repeating.',
    "The half-plane animation doesn't repeat.", 'The half-plane tiles are fine.'])
    assert.ok(!classify(words).symptoms.includes('uhp-repeat'), words);
});

test('one report uses only its selected measurement, with no verdict from unrelated picture alerts', () => {
  assert.equal(join(e).caught, 'partly');
  assert.match(check(e).detail, /left 3\/12, right 0\/12.*unknown 1.*direct fold.*Geometry estimate/);
  const ok = { ...e, uhpFold: reduced, anom: ['blank-screen', 'center-seam'] };
  assert.equal(join(ok).caught, 'no');
  assert.match(check(ok).detail, /period 30\.81 CSS px/);
  for (const uhpFold of [null, { ...direct, n: 0 }, { ...direct, unknown: 22 }, { ...direct, left: 13 }]) {
    assert.equal(join({ ...ok, uhpFold }).caught, 'no');
    assert.equal(check({ ...ok, uhpFold }).detail, null);
  }
});

test('geometry alone surfaces as a measurement to inspect on both prints, including with zero skips and pops', () => {
  const alerts = patch => visualAlerts(date, [{ ...e, ...patch }], config);
  for (const print of ['jets', 'fluid']) {
    for (const uhpFold of [direct, { ...direct, left: 0, right: 2 }]) {
      for (const raw of [{ uhpFold }, { fidelity: { uhpFold: { ...uhpFold, extra: 'discard' } } }]) {
        const view = { chart: 'uhp', print, ...raw };
        assert.deepEqual(slim(slim(view, config), config).uhpFold, uhpFold);
      }
      const summary = alerts({ print, uhpFold });
      assert.deepEqual([summary.flagged, summary.measuredOnly], [0, 1]);
      assert.match(summary.groups[0].label, /Half-plane edge/);
      assert.equal(alerts({ print, uhpFold, skips: 1 }).withCounters.measuredOnly, 1);
    }
    assert.match(alerts({ print, uhpFold: { ...reduced, unknown: 1 } }).groups[0].label, /Unresolved/);
    assert.equal(alerts({ print, uhpFold: reduced }).groups.length, 0);
  }
  for (const patch of [{ print: 'clocks' }, { chart: 'disc' }, { visiblePanes: 'mixed' }, { visiblePanes: 'surface' },
    { surfaceMixed: true }, { frames: 0 }, { uhpFold: { ...direct, right: -1 } }]) assert.equal(alerts(patch).groups.length, 0);
});

test('a comparable return must reach the same camera, cover, scale, pane and viewport', () => {
  const n = join(e);
  const read = patch => returnMeasurement(n, e, [{ ...e, id: 9, ...patch }], gestureOf(n, e));
  assert.equal(read({ uhpFold: reduced }).episodeId, 9);
  for (const patch of [{ url: url.replace('v=0', 'v=1') }, { url: url.replace('0.0.1&', '0.1.1&') },
    { chart: 'ring' }, { print: 'fluid' }, { vp: '' }, { vp: '860x430' }, { jetsZoomChanged: true },
    { zoom: 2 }, { hidden: true }, { surfaceMixed: true }, { visiblePanes: 'unknown' }, { act: 'drag' },
    { frames: 0 }, { uhpFold: null }]) assert.equal(read(patch).episodeId, null, JSON.stringify(patch));
});

// Sweep all six spatial detectors through the two collector projections,
// saved days and every visual warning population. Fixtures never leave memory.
import assert from 'node:assert/strict';
import test from 'node:test';
import { throughCollector } from '../../../test/support/visual-report.js';
import { loadConfig } from '../lib/day.mjs';
import { slim } from '../lib/telemetry.mjs';
import { visualAlerts } from '../lib/visual-alerts.mjs';

const config = loadConfig(undefined, null), date = '2026-12-14';
const base = { id: 1, ts: Date.parse(date + 'T20:30:00Z'), durationMs: 2000, frames: 120,
  app: 'orbiflow', host: 'github-pages', sig: '*632', chart: 'uhp', print: 'jets',
  primaryAction: 'drag', focused: true, skips: 0, pops: 0, fidGrade: 'sharp' };
const cases = [
  ['center-pixelated', { centerSharpness: 0.04, edgeSharpness: 0.02, centerBlurRatio: 2, imgSharpness: 0.15 },
    /sharpness 0.04 at centre, 0.02 at edge · ratio 2 · overall sharpness 0.15/],
  ['uhp-top-blur', { topSharpness: 0.0419, botSharpness: 0.1, topBlurRatio: 0.42 },
    /sharpness 0.0419 at top, 0.1 at bottom · ratio 0.42/],
  ['blank-screen', { blackFrac: 0, flatFrac: 0.981, lumaStd: 0.004 }, /0% black, 98.1% flat · luma SD 0.004/],
  ['content-vanished', { prevLumaStd: 0.073, lumaStd: 0, blackFrac: 1 }, /0.073 → 0 · 100% black/],
  ['partial-blank', { topBlackFrac: 0, botBlackFrac: 0.987 }, /0% black at top, 98.7% at bottom/],
  ['white-swath', { whiteFrac: 0.355, flatFrac: 0.72 }, /35.5% white, 72% flat/],
];
const secret = 'private@example.invalid';
const anomalies = cases.map(([kind, fields]) => ({ kind, ...fields, source: secret }));
const report = (...episodes) => visualAlerts(date, episodes, config);
const row = r => r.groups[0].rows[0];
const episode = raw => ({ ...slim({ ...base, ...raw }, config), attended: true });

test('full and compact exports keep the triggering measurements after two saves', () => {
  for (const compact of [false, true]) {
    const a = episode(throughCollector({ ...base, anomalies }, compact));
    const b = episode(JSON.parse(JSON.stringify(a)));
    const c = episode(JSON.parse(JSON.stringify(b)));
    assert.deepEqual(a.imageAlertSamples, Object.fromEntries(cases));
    assert.deepEqual(c.imageAlertSamples, a.imageAlertSamples);
    const result = report(c);
    assert.equal(result.flagged, 1);
    const details = result.groups.map(g => g.rows[0].detail).join('\n');
    for (const [, , pattern] of cases) assert.match(details, pattern);
    assert.ok(!JSON.stringify(result).includes(secret));
  }
});

test('a partial sample never borrows adjacent, stale or final measurements', () => {
  for (const [kind, fields, pattern] of cases) {
    const [key] = Object.keys(fields);
    for (const invalid of [null, undefined, NaN, Infinity, -1, 1.1, '0', true]) {
      const incomplete = { kind, ...fields, [key]: invalid };
      const e = episode({ ...fields, anomalies: [incomplete, { kind, [key]: fields[key] }],
        imageAlertSamples: { [kind]: fields } });
      assert.equal(e.imageAlertSamples, undefined);
      assert.equal(report(e).flagged, 1);
      assert.equal(row(report(e)).detail, 'Alert sample unavailable');
    }
    const e = episode({ anomalies: [{ kind }, { kind, ...fields }, { kind, ...fields, [key]: 0.75 }] });
    assert.match(row(report(e)).detail, pattern);
    assert.equal(report({ ...e, anom: [] }).flagged, 0);
    assert.equal(episode({ anom: [], imageAlertSamples: e.imageAlertSamples }).imageAlertSamples, undefined);
    assert.equal(row(report({ ...e, imageAlertSamples: { [kind]: { ...fields, [key]: secret } } })).detail, 'Alert sample unavailable');
  }
});

test('image samples annotate existing groups without merging a pop or a final grade into the reading', () => {
  const e = episode({ anomalies, fidGrade: 'soft' });
  const visits = [e, { ...e, id: 2, pops: 1, popKinds: { 'blank-pop': 1 } },
    { ...e, id: 3, reason: 'hidden', hidden: true, hand: true },
    { ...e, id: 4, attended: false, framed: false, focused: false, hand: true, hidden: false }];
  const pop = report({ ...visits[1], anom: [] }).withCounters;
  assert.equal(row(pop).detail, 'blank-pop ×1');
  const a = report(...visits);
  const b = report(...visits.map(({ imageAlertSamples, ...rest }) => rest));
  const withoutDetails = x => JSON.parse(JSON.stringify(x, (k, v) => k === 'detail' ? undefined : v));
  assert.deepEqual(withoutDetails(a), withoutDetails(b));
  for (const group of [a, a.withCounters, a.atExit, a.inspection]) {
    const text = group.groups.flatMap(g => g.rows.map(r => r.detail)).join('\n');
    for (const [, , pattern] of cases) assert.match(text, pattern);
    assert.match(text, /final grade soft/);
  }
  assert.match(a.withCounters.groups.find(g => g.label === 'Blank picture').rows[0].detail, /blank-pop ×1 · Alert sample/);
});

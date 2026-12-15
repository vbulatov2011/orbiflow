// Cross the wire versions, tab endings, device and view histories, and both
// timing bases. All records are synthetic. No collector or browser is needed.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { aggregate, slim } from '../lib/telemetry.mjs';
import { score, rollHistory } from '../lib/score.mjs';
import { renderPage } from '../lib/page.mjs';

const config = JSON.parse(readFileSync(new URL('../config.json', import.meta.url)));
const ep = (extra = {}) => ({
  ...slim({ ts: Date.parse('2026-12-16T16:01Z'), app: 'orbiflow', host: 'github-pages',
    frames: 5000, durationMs: 80000, skips: 8, sig: '332', print: 'jets', chart: 'stereo',
    primaryAction: 'drag', ...extra }, config),
  devKey: 'm5', attended: true,
});
const day = (eps, history = null, date = '2026-12-16') =>
  score({ agg: aggregate(eps, config, { date }), config, history });

test('only the last visible second of a closing tab subtracts event weights', () => {
  const events = [{ tRelMs: 78999, n: 11 }, { tRelMs: 79000, n: 4, lost: 4.4, refreshes: 9 },
    { tRelMs: 79200, n: 0 }, { tRelMs: 80000 }, { tRelMs: 80001, n: 3 }, { n: 2 }];
  for (const ending of [{ reason: 'pagehide' }, { reason: 'hidden' }, { ui: { hidden: true } }]) {
    const raw = { ...ending, skipEvents: events, tailSkips: null, skipRuns: 3 };
    const a = ep(raw);
    assert.equal(a.tailSkips, 5);
    assert.equal(a.counted, 3);
    assert.equal(slim(a, config).counted, 3);
    assert.equal(ep({ ...raw, skips: 3 }).counted, 0);
    assert.equal(ep({ ...raw, tailSkips: 0 }).counted, 8);
    assert.equal(ep({ ...raw, durationMs: 400, skipEvents: [{ tRelMs: null }, { tRelMs: -1 }] }).tailSkips, 0);
  }
  assert.equal(ep({ reason: 'burst', skipEvents: events }).counted, 8);
});

test('legacy, compact and full records keep zero and unavailable runs distinct', () => {
  assert.equal(ep().skipRule, 1);
  assert.equal(ep({ skipRuns: 0 }).skipRule, 2);
  const compact = ep({ skipRuns: 0, lostPictures: 8 });
  assert.equal(slim(compact, config).skipRuns, 0);
  const unknown = ep({ diagnostics: { skipRule: 2 } });
  assert.equal(unknown.skipRuns, null);
  assert.equal(ep({ lostPics: 0, skipRuns: 0 }).skipRule, 0);
  const full = ep({ diagnostics: { skipRule: 2, skipRuns: 2 } });
  const tail = ep({ reason: 'hidden', skipEvents: [{ tRelMs: 79990, n: 4 }], skipRuns: 1 });
  const s = day([full, compact, tail, unknown, { ...full, attended: false }, { ...full, by: 'shown' }]);
  const d = s.devices.m5;
  assert.equal(d.skips, 28);
  assert.deepEqual(d.runSeries, { runs: 2, frames: 10000, omitted: 10000, per1k: 0.2 });
  assert.deepEqual(s.views[0].perDevice.m5.runSeries, d.runSeries);
  const html = renderPage({ summary: s, config });
  assert.match(html, /8d8a255/);
  assert.match(html, /0\.2\d* runs per 1000 frames over 10,000 comparable frames/);
});

test('a change in units cannot alone cause a device or view regression', () => {
  const today = ep({ skips: 280, skipRuns: 8 });
  for (const [prior, matching] of [[[ep()], false], [[ep(), ep({ skipRuns: 1 })], false],
    [[ep({ skipRuns: 3 })], true]]) {
    const history = ['12', '13', '14', '15'].reduce((h, date) =>
      rollHistory(h, day(prior, h, '2026-12-' + date)), null);
    const s = day([today], history);
    assert.equal(s.devices.m5.trend.days, matching ? 4 : 0);
    assert.equal(s.regressions.some(x => x.view), matching);
    assert.equal(s.regressions.some(x => !x.view), matching);
    assert.equal(day([ep(), today], history).devices.m5.trend.days, 0);
    const saved = rollHistory(history, s).days.at(-1);
    assert.equal(saved.devices.m5.skipRule, 2);
    assert.equal(saved.views[today.view].m5.runSeries.runs, 8);
  }
});

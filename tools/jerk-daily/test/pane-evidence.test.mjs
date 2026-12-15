// Sweep the moving disc probe's prints, non-disc charts, both collector
// projections, tab boundaries, mixed actions, competing sessions and devices.
import assert from 'node:assert/strict';
import test from 'node:test';
import { throughCollector } from '../../../test/support/visual-report.js';
import { loadConfig } from '../lib/day.mjs';
import { classify, joinNotes } from '../lib/notes.mjs';
import { reportCoverage } from '../lib/report-coverage.mjs';
import { gestureOf, returnMeasurement } from '../lib/return-reading.mjs';
import { slim } from '../lib/telemetry.mjs';
import { visualAlerts } from '../lib/visual-alerts.mjs';

const cfg = loadConfig(undefined, null), date = '2026-12-14';
const ts = Date.parse(date + 'T23:03:26Z');
const event = { kind: 'disc-rim-gap', source: 'scrolls', gapPx: 4.25, restGapPx: 0.5,
  arcFraction: 0.75, samples: 32, drsScale: 0.625 };
const base = { ts, durationMs: 2400, frames: 140, skips: 0, pops: 0, sig: '*642', chart: 'disc', print: 'scrolls',
  mode: 'pattern', primaryAction: 'turn', urlHash: 'k=*642&print=scrolls', anomalies: [event],
  sessionId: 'disc-visit', app: 'orbiflow', host: 'github-pages', buildId: 'abcdef1',
  deviceLabel: 'macOS 26 · Chrome 158 · M5 Max', vp: '1841x1474', dpr: 2, focused: true };
const ep = (id, extra) => ({ ...slim({ id, ...base, ...extra }, cfg), attended: true });
const full = { mode: 'full', ui: { mainTab: 'pattern' } };
const words = 'On Scrolls a strip opens around the edge of the Poincaré disc while rotating.';
const join = (rows, phrase = words) => joinNotes([{ id: 'n-1214-150326', ts, text: 'Feedback for Orbiflow. ' + phrase }], rows, cfg)[0];
const alert = e => visualAlerts(date, [e], cfg);
const read = (n, orig, ...rows) => returnMeasurement(n, orig, rows, gestureOf(n, orig));

test('the largest gap keeps the matching reference, affected fraction and scale together', () => {
  for (const print of ['clocks', 'draw', 'scrolls']) for (const compact of [false, true]) {
    const { kind, ...detail } = { ...event, source: print };
    const wire = { ...base, print, mode: 'full', diagnostics: { ui: full.ui }, urlHash: 'k=*642&print=' + print, anomalies: [
      { ...event, source: 'other', gapPx: 12 },
      { ...event, source: print, gapPx: 3, restGapPx: 1, drsScale: 0.775 },
      { kind, ...detail, extra: 'discard' }] };
    const e = slim(throughCollector(wire, compact), cfg);
    assert.equal(e.fullPattern, true, print + (compact ? ' compact' : ' full'));
    assert.deepEqual(e.rimGap, detail);
    assert.deepEqual(slim(e, cfg).rimGap, detail);
    const wrong = slim({ ...wire, anomalies: wire.anomalies.slice(0, 1) }, cfg);
    assert.deepEqual(slim(wrong, cfg).rimGap, { mismatch: true });
  }
  const e = ep(9, { anomalies: [{ ...event, gapPx: '4', restGapPx: -1, samples: 2.1, arcFraction: 2, drsScale: 0 }] });
  assert.deepEqual(e.rimGap, { source: 'scrolls' });
  assert.equal(alert(e).flagged, 1);
  assert.doesNotMatch(alert(e).groups[0].rows[0].detail || '', /CSS px/);
});

test('a confirmed Pattern survives fullscreen, while a hidden or ambiguous one cannot answer', () => {
  const seen = ep(1, full);
  const n = join([seen]);
  assert.equal(n.hints.act, 'rotate');
  assert.equal(n.viewParts.print, 'scrolls');
  assert.equal(n.episodeId, 1);
  const detail = /moving gap 4\.25 CSS px.*0\.5 CSS px at rest.*75%.*32 samples.*×0\.625/;
  assert.match(n.why, detail);
  assert.match(alert(seen).groups[0].rows[0].detail, detail);
  assert.match(read(n, seen, ep(2)).detail, detail);
  assert.equal(slim(seen, cfg).fullPattern, true);
  for (const patch of [{ mode: 'surface' }, { mode: 'full', ui: null }, { ui: { mainTab: 'surface' } },
    { reason: 'tab' }, { decomposing: true }, { chart: 'klein' }, { surfaceMixed: true },
    { urlHash: base.urlHash + '&tab=surface' }, { anomalies: [{ ...event, source: 'clocks' }] }]) {
    const e = ep(3, { ...full, ...patch });
    assert.equal(alert(e).flagged, 0, JSON.stringify(patch));
    assert.doesNotMatch(join([e]).why, /moving gap 4\.25/);
    assert.equal(read(n, seen, e)?.episodeId ?? null, null);
  }
  const stable = classify('In the Scrolls print a strip opens around the edge of the Poincaré disc.');
  assert.ok(stable.symptoms.includes('still-rim-gap'));
  assert.equal(stable.actHint, null);
  assert.equal(classify(words.replace('On Scrolls', 'On star 642 Scrolls')).viewParts.print, 'scrolls');
  assert.equal(classify(words.replace('rotating', 'scrolling')).actHint, 'scroll');
});

test('a mixed gesture shares the correct warning with the replay, report and return', () => {
  for (const [action, phrase] of [['turn', 'rotating'], ['wheel', 'using the wheel'], ['drag', 'dragging'], ['play', 'playing']]) {
    const text = words.replace('rotating', phrase);
    const quiet = ep(10, { primaryAction: action, anomalies: [] });
    const menu = { ...full, primaryAction: 'print-menu', actions: [action, 'print-menu'], ts: ts - 3000 };
    const hit = ep(11, menu), other = { ...hit, id: 12, acts: ['play-gen', 'play-rate'], playing: true };
    const n = join([quiet, hit], text);
    assert.equal(n.episodeId, 11, phrase);
    const [coverage] = reportCoverage(date, [n], [quiet, hit, other], { rows: [] }, cfg).rows;
    assert.equal(coverage.episodeId, 11, coverage.reason);
    assert.match(coverage.checks[0].detail, /moving gap 4\.25 CSS px/);
    assert.equal(read(n, hit, quiet, other, { ...hit, id: 13 }).episodeId, 13);
    assert.equal(read(n, quiet, other, hit).episodeId, 11);
    assert.equal(join([other], text).episodeId, undefined);
    for (const extra of [{ sessionId: 'other' }, { sessionId: null }, { ts: ts - 31000 },
      { buildId: '3333333' }, { ts: ts + 34000 }]) {
      const result = join([quiet, ep(14, { ...menu, ...extra })], text);
      assert.equal(result.episodeId, 10);
      assert.equal(result.caught, 'no');
    }
  }
  const unrelated = ep(21, { mode: 'full', deviceLabel: 'iPad · Chrome 159 · GPU', vp: '1376x894' });
  const match = ep(22, { ts: ts - 9000 });
  assert.equal(join([unrelated, match]).episodeId, 22);
  assert.equal(join([unrelated, match], 'On my iPad ' + words).episodeId, undefined);
});

test('a hidden figure alert cannot answer a complaint on another pane', () => {
  for (const print of ['scrolls', 'clocks']) {
    const text = 'The ' + print + ' keep appearing and disappearing.';
    const pop = { print, urlHash: 'k=*642&print=' + print, anomalies: [], pops: 1, popEvents: [{ kind: print + '-copies' }] };
    const hidden = ep(30, { ...pop, mode: 'full' });
    const seen = ep(31, { ...pop, ...full, ts: ts - 5000 });
    assert.equal(join([hidden, seen], text).episodeId, 31);
    assert.equal(join([hidden, seen], 'On my laptop ' + text).episodeId, 31);
    assert.equal(join([hidden], text).caught, 'no');
    assert.equal(join([seen], text).caught, 'partly');
  }
});

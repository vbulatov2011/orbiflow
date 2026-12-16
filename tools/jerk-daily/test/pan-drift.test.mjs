// Any view, with wheel, drag, or a mixed recording. Separate projected
// pan errors from timing and other forms of drift. Offline fixtures only.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { aggregate, slim } from '../lib/telemetry.mjs';
import { joinNotes } from '../lib/notes.mjs';
import { score } from '../lib/score.mjs';
import { renderPage } from '../lib/page.mjs';
import { visualAlerts } from '../lib/visual-alerts.mjs';
import { gestureOf, returnMeasurement } from '../lib/return-reading.mjs';

const config = JSON.parse(readFileSync(new URL('../config.json', import.meta.url)));
const ts = Date.parse('2026-12-14T22:13:12Z');
const ep = (id, opts = {}) => ({
  ...slim({
    id, ts, durationMs: 5000, frames: 301, primaryAction: 'wheel', focused: true,
    app: 'orbiflow', host: 'github-pages', sig: '*732', print: 'jets', chart: 'disc',
    deviceLabel: 'macOS 26 · Chrome 158 · M5 Max', dpr: 2, vp: '1841x1474',
    buildId: 'abcdef1', urlHash: 'k=*732&print=jets', ...opts,
  }, config),
  attended: true,
});
const join = (text, list) => joinNotes([{ id: 'n-synthetic', ts,
  text: text.startsWith('Feedback') ? text : 'Feedback for Orbiflow. ' + text }], list, config)[0];
const wheel = { kind: 'pan-drift', source: 'wheel', driftPx: 5, dxPx: -3, dyPx: 4, samples: 4 };
const drag = { ...wheel, source: 'drag', driftPx: 17, dxPx: 8, dyPx: -15 };
const pan = { v: 1, samples: 12, wheelSamples: 12, skipped: 3, flagged: 1, maxErrorPx: 5, maxDxPx: -3, maxDyPx: 4 };
const text = 'Scrolling quickly on Star 732 I can see obvious drift.';

test('daily pan warnings survive a shortened event list without assigning a mixed peak to a gesture', () => {
  const samples = [
    { diagnostics: { panDrift: pan }, anomaliesOmitted: 2 },
    { panDrift: { ...pan, wheelSamples: 4, maxErrorPx: 37 }, anomalies: [wheel] },
    { panDrift: { ...pan, wheelSamples: 0 }, anomalies: [drag, drag] },
    { panDrift: { v: 1, samples: 3, flagged: 1 } },
    { panDriftEvents: [wheel] },
    { panDrift: { ...pan, flagged: 0 } }, { panDrift: { ...pan, flagged: null } },
    { panDrift: { ...pan, samples: 0 } }, { panDrift: { ...pan, v: 2 } },
    { panDrift: { ...pan, flagged: '1' } }, { panDriftEvents: [{ ...wheel, source: 'private' }] },
  ].map((row, i) => ep(i + 1, { skips: 0, pops: 0, ...row }));
  samples[0].loadContext = { v: 1, cpuStatus: 'observed', cpuPeak: 'serious' };
  samples[1].loadContext = { v: 1, cpuStatus: 'blocked', cpuPeak: 'critical' };
  const tally = visualAlerts('2026-12-14', samples, config);
  assert.equal(tally.flagged, 5);
  const group = tally.groups.find(g => g.label === 'Drift during a pan');
  assert.equal(group.alert, true);
  const rows = group.rows.toSorted((a, b) => a.id - b.id);
  assert.deepEqual(rows.map(r => r.id), [1, 2, 3, 4, 5]);
  assert.deepEqual(rows.slice(0, 2).map(r => r.pressure), ['serious', null]);
  assert.match(rows[0].detail, /wheel anchor error 5 CSS px .*dx -3, dy 4/);
  assert.match(rows[1].detail, /^pan anchor error 37 CSS px/);
  assert.match(rows[2].detail, /^drag anchor error 17 CSS px/);
  assert.equal(rows[3].detail, 'pan anchor error alert');
  assert.match(rows[4].detail, /^wheel anchor error 5 CSS px/);
});

test('an unseen Pattern cannot confirm pan drift or supply a quiet return', () => {
  const original = ep(1, { panDrift: pan });
  const note = { category: 'visual', text, symptoms: ['drift'], hints: { act: 'scroll' } };
  const gesture = gestureOf(note, original);
  const read = row => returnMeasurement(note, original, [row], gesture);
  for (const visiblePanes of [undefined, 'pattern', 'both', 'surface', 'covered', 'mixed', 'unknown']) {
    const eligible = visiblePanes === undefined || visiblePanes === 'pattern' || visiblePanes === 'both';
    const hit = ep(2, { skips: 1, pops: 0, visiblePanes, panDrift: pan });
    assert.equal(join(text, [hit]).caught === 'yes', eligible, String(visiblePanes));
    for (const flagged of [0, 1]) {
      const visit = { ...hit, panDrift: { ...pan, flagged } };
      assert.equal(read(visit).episodeId, eligible ? 2 : null, String(visiblePanes));
    }
    const list = visualAlerts('2026-12-14', [hit], config).withCounters;
    assert.equal(list.flagged, Number(eligible));
    assert.equal(list.groups.some(g => g.label === 'Pane visibility unconfirmed'), ['mixed', 'unknown'].includes(visiblePanes));
  }
});

test('slim keeps both source peaks, signed errors and valid diagnostics without extra fields', () => {
  const e = ep(1, { diagnostics: { panDrift: { ...pan, extra: 'discard' } },
    anomalies: [{ ...wheel, extra: 'discard' }, { ...wheel, driftPx: 3 }, drag, { ...drag, driftPx: Infinity },
      { ...wheel, kind: 'wheel-cadence-jerk', driftPx: 100 }, { ...wheel, source: 'turn' }] });
  assert.deepEqual(e.panDrift, pan);
  assert.deepEqual(e.panDriftEvents, [wheel, drag]);
  assert.deepEqual(slim(e, config).panDriftEvents, [wheel, drag]);
  assert.deepEqual(slim(e, config).panDrift, pan);
  assert.deepEqual(ep(2, { panDrift: pan }).panDrift, pan);
  for (const raw of [undefined, {}, { ...pan, v: 2 }, { ...pan, samples: -1 }]) {
    assert.equal(ep(3, { panDrift: raw }).panDrift, undefined);
  }
  assert.equal(ep(4, { anomalies: [{ ...wheel, source: 'spin' }, { ...wheel, driftPx: '5' }] }).panDriftEvents, undefined);
});

test('the named gesture and same view choose the largest matching alert, even in a mixed recording', () => {
  const mixed = ep(2, { sess: 'wheel-visit', ts: ts - 4000, primaryAction: 'turn', actions: ['turn', 'wheel', 'drag'], anomalies: [wheel, drag] });
  const large = { ...wheel, driftPx: 50 };
  const episodes = [
    ep(1, { sess: 'wheel-visit', anomalies: [{ ...wheel, driftPx: 2 }] }), mixed,
    ep(3, { sig: '*238', anomalies: [large] }), ep(4, { print: 'clocks', anomalies: [large] }),
    ep(5, { chart: 'uhp', anomalies: [large] }), ep(6, { buildId: '111aaaa', ts: ts - 10000, anomalies: [large] }),
    { ...ep(7, { anomalies: [large] }), attended: false },
  ];
  const n = join('Scrolling on Star 732 Jets in the disc I see drift.', episodes);
  assert.equal(n.caught, 'yes');
  assert.equal(n.episodeId, 2);
  assert.match(n.why, /wheel anchor error 5 CSS px .*dx -3, dy 4/);
  for (const sess of ['other', '']) {
    const current = ep(10, { sess: 'wheel-visit' });
    const elsewhere = join(text, [{ ...mixed, sess }, current]);
    assert.equal(elsewhere.episodeId, current.id);
    assert.deepEqual(elsewhere.evidenceEpisodes, [current.id]);
    assert.equal(elsewhere.caught, 'no');
  }
  assert.equal(join('The picture drifts when dragging.', [mixed]).caught, 'yes');
  assert.match(join('The picture drifts when dragging.', [mixed]).why, /drag anchor error 17 CSS px/);
  assert.equal(join('The image drifts when panning.', [mixed]).caught, 'yes');
  assert.equal(join(text, [ep(8, { primaryAction: 'turn', anomalies: [wheel] })]).caught, 'yes');
});

test('wrong gesture, generic events and other kinds of drift do not confirm a pan complaint', () => {
  for (const anomalies of [[drag], [{ kind: 'pan-drift' }], [{ ...wheel, kind: 'wheel-cadence-jerk' }],
    [{ ...wheel, source: 'turn' }], [{ ...wheel, kind: 'rim-intensity-pop' }]]) {
    assert.equal(join(text, [ep(8, { anomalies, skips: 20, pops: 3 })]).caught, 'no');
  }
  const e = ep(9, { actions: ['drag', 'wheel', 'turn'], anomalies: [wheel] });
  for (const words of ['When I drag the image drifts.', 'I see drift when rotating.', 'The colour drifts as I scroll.',
    'Scrolling makes the spin drift.', 'The Scrolls pattern drifts during motion.', 'I scroll smoothly. The clock drifts during Play.', 'Zooming with the wheel shows drift.']) {
    assert.notEqual(join(words, [e]).caught, 'yes', words);
  }
});

test('only source-resolved flags recover a truncated alert, with absence distinct from measured steps', () => {
  assert.match(join(text, [ep(1)]).why, /not measured/);
  assert.match(join(text, [ep(2, { panDrift: { ...pan, flagged: 0 } })]).why, /no matching alert in 12 measured steps/);
  assert.equal(join(text, [ep(3, { panDrift: pan })]).caught, 'yes');
  const d = ep(4, { primaryAction: 'drag', panDrift: { ...pan, wheelSamples: 0 } });
  assert.equal(join('The pattern drifts while dragging.', [d]).caught, 'yes');
  for (const wheelSamples of [0, 2, 13, undefined]) {
    const e = ep(5, { actions: ['drag', 'wheel'], panDrift: { ...pan, wheelSamples } });
    assert.equal(join(text, [e]).caught, 'no');
  }
  const mixed = ep(6, { panDrift: { ...pan, wheelSamples: 4, maxErrorPx: 37 }, anomalies: [wheel] });
  assert.match(join(text, [mixed]).why, /wheel anchor error 5 CSS px/);
});

test('n-1214-141312, visible unfocused Safari input stays tentative and cannot borrow a nearby result', () => {
  const safari = (id, opts) => ep(id, { deviceLabel: 'macOS 10.15 · Safari 26.6 · GPU', vp: '800x600',
    sess: 's-test', buildId: '06002d6', ...opts });
  const note = 'Feedback to OrbiFlow: scrolling quickly on Safari, on the Star 732 I can see [obvious drift.|all] [∅|these] [∅|drives.]';
  const other = safari(10, { ts: ts - 40_000, primaryAction: 'turn', actions: ['turn', 'wheel'], anomalies: [wheel] });
  const nearby = [other, ep(11, { anomalies: [wheel] })];
  const exact = { ...safari(16281, { ts: ts - 1000, skips: 20, pops: 3, anomalies:
    ['zoom-cadence-jerk', 'moderate-ghosting', 'wheel-cadence-jerk'].map(kind => ({ kind })) }),
    focused: false, hidden: false, sleep: false, hand: true, attended: false };
  const original = join(note, [...nearby, exact]);
  assert.equal(original.episodeId, 16281);
  assert.deepEqual(original.evidenceEpisodes, [16281]);
  assert.equal(original.caught, 'no');
  assert.match(original.why, /without focus.*not measured/);
  const measured = { ...exact, panDriftEvents: [wheel] };
  const future = join(note, [...nearby, measured]);
  assert.equal(future.caught, 'partly');
  assert.match(future.why, /wheel anchor error 5 CSS px/);
  for (const change of [{ hidden: true }, { hand: false }, { ts: ts - 6000 }, { act: 'turn' }]) {
    assert.notEqual(join(note, [...nearby, { ...measured, ...change }]).episodeId, 16281);
  }
});

test('the daily page keeps attended zero-skip peaks even below the view floor, without counting excluded steps as skips', () => {
  const quiet = ep(1, { frames: 4800, panDrift: pan });
  const rare = ep(2, { print: 'clocks', primaryAction: 'drag', frames: 30, anomalies: [drag] });
  const ignored = { ...ep(3, { anomalies: [{ ...wheel, driftPx: 60 }] }), attended: false };
  const agg = aggregate([quiet, rare, ignored, ep(4)], config, { date: '2026-12-14' });
  const summary = score({ agg, config });
  const d = summary.devices.m5;
  assert.equal(d.skips, 0);
  assert.equal(d.live.panDrift.alertedEpisodes, 2);
  assert.equal(d.live.panDrift.peak.episodeId, 2);
  assert.equal(d.live.panDrift.samples, 12);
  assert.equal(summary.views.find(v => v.view === quiet.view).perDevice.m5.panDrift.peak.episodeId, 1);
  const html = renderPage({ summary, config });
  assert.match(html, /drag anchor error 17 CSS px .*in episode 2/);
  assert.match(html, /3 excluded steps/);
  assert.match(html, /wheel anchor error 5 CSS px/);
  assert.ok(!html.includes('60 CSS px'));
});

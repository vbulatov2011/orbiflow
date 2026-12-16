// Sweep the moving disc probe's prints, non-disc charts, both collector
// projections, tab boundaries, mixed actions, competing sessions and devices.
import assert from 'node:assert/strict';
import test from 'node:test';
import { throughCollector } from '../../../test/support/visual-report.js';
import { loadConfig } from '../lib/day.mjs';
import { classify, figureSample, firedText, joinNotes, matchingClips, VISUAL_FAMILIES } from '../lib/notes.mjs';
import { reportCoverage } from '../lib/report-coverage.mjs';
import { gestureOf, returnMeasurement } from '../lib/return-reading.mjs';
import { slim } from '../lib/telemetry.mjs';
import { patternPane, sameMeasuredPane, sameSurface, surfaceGroup, surfaceLabel, surfaceOf } from '../lib/surface-view.mjs';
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

// Sweep both projections and saved days, independent of viewport size,
// selected tool and last tab. A missing field alone means legacy.
const panes = ['pattern', 'surface', 'both', 'mixed', 'covered', 'unknown'];
test('an outgoing snapshot survives archive reads and outranks the tab at flush', () => {
  for (const visiblePanes of [...panes, undefined, null, 'private value']) {
    for (const compact of [true, false]) {
      const wire = { ...base, mode: 'pan', print: 'jets', reason: 'tab', startUrlHash: 'k=*642&print=jets',
        urlHash: 'k=*642&print=jets&tab=surface', diagnostics: { visiblePanes, ui: { mainTab: 'pattern' } } };
      const e = slim(throughCollector(wire, compact), cfg);
      assert.equal(e.visiblePanes, visiblePanes === undefined || panes.includes(visiblePanes) ? visiblePanes : 'unknown');
      assert.equal(e.mode, 'pan');
      if (visiblePanes === 'pattern') assert.equal(e.url, wire.startUrlHash);
      if (visiblePanes === 'surface') assert.equal(e.url, wire.urlHash);
      const saved = slim(e, cfg);
      assert.equal(saved.visiblePanes, e.visiblePanes);
      assert.equal(saved.surfaceView, e.surfaceView);
    }
  }
  for (const visiblePanes of [null, {}, 3, 'private value']) {
    const e = ep(32, { ...full, visiblePanes: 'pattern', diagnostics: { visiblePanes } });
    assert.equal(e.visiblePanes, 'unknown');
    assert.equal(patternPane(e), false);
    assert.equal(e.fullPattern, undefined);
  }
});

test('scene repeat and pulse follow the Pattern pane on Jets and Fluid', () => {
  for (const print of ['jets', 'fluid']) for (const visiblePanes of [undefined, ...panes]) {
    const sample = ep(34, { print, visiblePanes,
      anomalies: [{ kind: 'sampled-scene-repeat' }, { kind: 'sampled-scene-pulse' }] });
    const seen = visiblePanes === undefined || ['pattern', 'both'].includes(visiblePanes);
    const uncertain = ['mixed', 'unknown'].includes(visiblePanes);
    const summary = alert(sample);
    assert.equal(summary.flagged, Number(seen));
    assert.equal(summary.measuredOnly, Number(uncertain));
    assert.deepEqual(summary.groups.filter(g => g.alert).map(g => g.label),
      seen ? ['Brightness pulse in sampled images', 'Repeated image samples'] : []);
    if (uncertain) assert.match(summary.groups[0].rows[0].detail, /Repeated image samples.*Brightness pulse|Brightness pulse.*Repeated image samples/);
  }
});

test('only a visible Pattern can report Scrolls and Clocks changes or a moving rim gap', () => {
  for (const print of ['scrolls', 'clocks']) for (const visiblePanes of panes) {
    const shown = ['pattern', 'both'].includes(visiblePanes);
    const sample = ep(33, { print, mode: 'surface', decomposing: true, vp: '915x412', sig: 'oooo',
      urlHash: 'k=oooo&print=' + print + '&tab=surface&dec=1', pops: 1, popEvents: [{ kind: print + '-copies' }],
      diagnostics: { visiblePanes, surfaceView: 'figure', copyChecks: 3, unalignedChecks: 1, visibleCopyChecks: 2 },
      anomalies: [{ ...event, source: print }, { kind: 'local-figure-pop' }] });
    const n = join([sample], 'The ' + print + ' keep appearing and disappearing.');
    assert.equal(n.episodeId, shown ? sample.id : undefined, n.why);
    assert.equal(!!figureSample(sample)?.compared, shown);
    assert.equal(!!firedText([sample], VISUAL_FAMILIES.figure), shown);
    assert.equal(sameMeasuredPane(sample, { ...sample, visiblePanes: 'pattern', mode: 'full' }, ['figure-loss']), shown);
    const summary = alert(sample).withCounters;
    assert.equal(summary.flagged, Number(shown));
    assert.equal(summary.groups.some(g => g.label === 'Gap at the rim'), shown);
    assert.equal(summary.groups.some(g => g.label === 'Figure appeared or disappeared'), shown);
    assert.equal(summary.groups.some(g => g.label === 'Pane visibility unconfirmed'), ['mixed', 'unknown'].includes(visiblePanes));
    if (visiblePanes === 'mixed' || visiblePanes === 'unknown') {
      assert.match(summary.groups[0].rows[0].detail, /For inspection only .*Figure appeared or disappeared/);
      assert.match(n.why, /Visible panes changed|could not identify the visible panes/);
    }
    if (shown) {
      assert.equal(n.visiblePanes, visiblePanes);
      const [row] = reportCoverage(date, [n], [sample], { rows: [] }, cfg).rows;
      assert.ok(row.checks.some(c => c.detail?.includes('2/3 copy comparisons aligned')), row.reason);
    }
  }
});

test('Unfold distinguishes the torus from the figure and the live tiled Pattern', () => {
  const sample = (mode, surfaceView, visiblePanes) => ep(36, {
    mode, sig: 'o', chart: 'plane', print: 'jets', primaryAction: 'unfold', anomalies: [],
    urlHash: 'k=o&print=jets&tab=surface&sv=torus&unf=0.5', diagnostics: { surfaceView, visiblePanes },
  });
  const donut = sample('unfold', 'torus', 'surface');
  const figure = sample('unfold', 'figure', 'surface');
  const tiled = sample('unfold', 'torus', 'pattern');
  for (const e of [donut, slim(donut, cfg), sample('unfold', 'torus', 'both')]) {
    assert.equal(e.surfaceView, 'torus');
    assert.equal(surfaceLabel(e), 'Unfold torus');
    assert.equal(sameSurface(donut, e), true);
    assert.equal(sameMeasuredPane(e, figure), false);
    assert.equal(sameSurface(e, sample('surface', 'torus', 'surface')), false);
  }
  for (const [id, sig, name] of [['double','oo','double torus'], ['cylinder','**','cylinder']]) {
    const active = slim({ ...sample('unfold', id, 'surface'), sig }, cfg);
    assert.equal(surfaceOf(active), id);
    assert.equal(surfaceLabel(active), 'Unfold ' + name);
    assert.equal(sameSurface(active, donut), false);
    assert.equal(surfaceOf(sample('unfold', id, 'pattern')), '');
  }
  // A saved choice behind another guest is not proof of an unrolling torus.
  for (const e of [figure, sample('unfold'), sample('zip', 'torus', 'surface')]) {
    assert.equal(surfaceOf(e), 'figure');
    assert.equal(sameSurface(e, donut), false);
  }
  assert.equal(patternPane(tiled), true);
  assert.equal(surfaceOf(tiled), '');
  assert.equal(sameMeasuredPane(tiled, donut), false);
});

test('Cut checks need visible Surface even after motion stops and the last mesh survives', () => {
  const text = 'When I highlight the handle, the yellow band marking the cut is jagged on the inside edge.';
  const cutBands = { checked: 2, jagged: 1, handleEnds: 2, jaggedEnds: 1, maxPx: 0.37, selection: 'aA' };
  for (const visiblePanes of panes) for (const frames of [0, 60]) {
    const shown = ['surface', 'both'].includes(visiblePanes);
    const e = ep(34, { mode: frames ? 'pattern' : 'full', frames, decomposing: true, primaryAction: 'cut',
      sig: 'o**', print: 'chain', urlHash: 'k=o**&print=chain&s=aA&tab=surface',
      diagnostics: { visiblePanes, surfaceView: 'figure', cutBands,
        surfaceAliasQueued: 2, surfaceAliasChecks: 2, surfaceAliasRisks: 1 },
      anomalies: frames ? [{ kind: 'cut-band-jagged' }, { kind: 'surface-faceting' }] : [] });
    assert.equal(surfaceGroup(e) === 'cut', shown);
    const n = join([e], text);
    assert.equal(n.episodeId, shown ? e.id : undefined, n.why);
    const m = returnMeasurement({ category: 'visual', text, symptoms: ['cut-band'] }, e, [e], null);
    assert.equal(m.episodeId, shown ? e.id : null);
    const tally = alert(e);
    assert.equal(tally.groups.some(g => g.label === 'Jagged cut'), shown);
    assert.equal(tally.groups.some(g => g.label === 'Surface aliasing risk'), shown);
    assert.equal(tally.groups.some(g => g.label === 'Faceted handle'), shown && frames > 0);
    if (shown) assert.match(m.detail, /handle ends 1\/2.*sampled s=aA/);
  }
});

test('Jets samples survive a missing anomaly list and cannot clear or accuse a hidden pane', () => {
  const jetMotion = {
    fringe: { patches: 18, ridges: 2, peak: 14 },
    ground: { bursts: 4, raised: 3, moving: 2, raisedMoving: 2, peak: 27 },
  };
  for (const visiblePanes of panes) {
    const row = { ...ep(37, { print: 'jets', mode: 'pan', jetsLook: 'glow', anomalies: [] }), visiblePanes, jetMotion };
    const { groups, flagged } = alert(row);
    const shown = ['pattern', 'both'].includes(visiblePanes);
    assert.equal(flagged, Number(shown));
    if (shown) assert.equal(groups.filter(g => g.alert).length, 2);
    else if (['mixed', 'unknown'].includes(visiblePanes)) {
      assert.equal(groups.length, 1);
      assert.match(groups[0].rows[0].detail, /For inspection only.*bright detail.*Brighter ground/);
    } else assert.equal(groups.length, 0);
  }
});

test('viewport fits and faults respect the named pane while tab timing stays independent', () => {
  for (const visiblePanes of panes) for (const pane of ['pattern', 'surface']) {
    const shown = visiblePanes === 'both' || visiblePanes === pane;
    const event = { kind: 'viewport-clip', pane, edge: 'bottom', bottomPx: 8 };
    const e = ep(35, { anomalies: [event, { kind: 'tc-tab-jump' }],
      diagnostics: { visiblePanes, patternViewportFits: 3, surfaceViewportFits: 2 } });
    assert.equal(matchingClips(e, { pane, edges: ['bottom'] }), Number(shown));
    const text = 'On the ' + pane + ' view the bottom part is cut off.';
    const n = { category: 'visual', text, symptoms: ['clipped'] };
    const fit = returnMeasurement(n, e, [{ ...e, viewportClips: [], anom: [] }], null);
    assert.equal(fit.episodeId, shown ? e.id : null);
    assert.equal(alert(e).groups.some(g => g.label === 'Clipped view'), shown);
    assert.ok(alert(e).groups.some(g => g.label === 'Time + Color tab shift'));
  }
});

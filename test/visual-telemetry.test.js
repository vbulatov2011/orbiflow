// Verify the entire wire format with the real meter, logger and collector.
// None of these entries leaves this process.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createFidelityTracker } from '../src/fidelity.js';
import { createSkipLogger } from '../src/skip-log.js';
import { createSyncMonitor } from '../src/vsync.js';
import { normalizeIngestPayload } from '../collector/src/stats-ingest.js';
import { rowToEpisode } from '../collector/src/stats-episodes.js';

function visit() {
  let now = 1000, chart = 'disc';
  const sent = [], sync = createSyncMonitor({ targetHz: 60 });
  const tracker = createFidelityTracker({ nowFn: () => now,
    onPop: () => logger.onPopsChanged(), onAnomaly: () => logger.onAnomalyChanged() });
  const logger = createSkipLogger({
    now: () => 1797272834000 + now, perfNow: () => now,
    search: '?skiplog=https://collector.test/ingest', attachLifecycle: false,
    batchDelayMs: 0, idleFlushDelayMs: 0, flushDelayMs: 1000,
    getFidelity: () => tracker.get({ episode: true }), getSync: () => sync.stats(),
    resetFidelityWindow: () => tracker.resetReportWindow(),
    getView: () => ({ sig: '2*32', kind: 'H', print: 'jets', chart, zoom: 1, tier: 0, url: '#k=2*32' }),
    send: (_endpoint, body) => sent.push(JSON.parse(body)),
  });
  logger.onViewChange('init');
  return { tracker, logger, sent, sync, tick: (ms = 1000 / 60) => now += ms,
    change: () => { chart = 'uhp'; logger.onViewChange('chart'); } };
}

function throughCollector(episode, compact = false) {
  const result = normalizeIngestPayload(JSON.stringify(episode));
  assert.ok(result.ok, result.error);
  return rowToEpisode(result.items[0].episode, null, { compact });
}

test('the first fault survives more than one ring of a different kind, even across multiple seals', () => {
  const { tracker, logger, tick } = visit();
  for (const reset of [false, false, true]) {
    if (reset) tracker.reset();
    const edge = reset ? 'left' : 'right';
    tracker.noteViewportFault({ t: tick(2000), pane: 'surface', edge, offsetPx: 35 });
    for (let i = 0; i < 45; ++i) {
      tracker.recordAnomaly('moderate-ghosting', { t: tick(40), cooldownMs: 0 });
      tracker.noteTransition('scrolls-copies', { t: tick(1), abrupt: true, copies: 3 });
    }
    const report = logger.flush('burst');
    assert.equal(report.anomalyCount, 46);
    assert.equal(report.fidelity.anomalyCount, 46);
    assert.equal(report.pops, 46);
    const ep = throughCollector(report);
    assert.equal(ep.anomalyCount, 46);
    for (const list of [ep.anomalies, ep.popEvents]) {
      assert.equal(list.length, 16);
      assert.equal(list[0].kind, 'viewport-clip');
      assert.equal(list[0].edge, edge);
      assert.equal(list.filter(a => a.kind === 'viewport-clip').length, 1);
    }
    assert.equal(logger.flush('burst'), null);
    tracker.recordAnomaly('shown-freeze', { t: tick(2000) });
    const clean = logger.flush('burst');
    assert.equal(clean.anomalyCount, 1);
    assert.equal(clean.pops, 0);
    assert.deepEqual(clean.anomalies.map(e => e.kind), ['shown-freeze']);
  }
  logger.close();
});

test('rare panes, edges and motion sources survive both sampling limits independently', () => {
  const { tracker, logger, tick } = visit();
  const rare = [{kind: 'pan-drift', source: 'wheel'}, {kind: 'pan-drift', source: 'drag'},
    {kind: 'viewport-clip', pane: 'pattern', edge: 'right'}, {kind: 'viewport-clip', pane: 'pattern', edge: 'top'},
    {kind: 'viewport-clip', pane: 'surface', edge: 'top'}, {kind: 'motion-cadence-jerk', mode: 'coast'},
    {kind: 'motion-cadence-jerk', mode: 'slide'}];
  const record = ({kind, ...fields}) => tracker.recordAnomaly(kind, { t: tick(15), cooldownMs: 0, ...fields });
  for (let i = 0; i < 40; i++) record({kind:'moderate-ghosting'});
  rare.forEach(record);
  for (let i = 0; i < 40; i++) record({kind:'moderate-ghosting'});
  const ep = throughCollector(logger.flush('burst'), true);
  assert.equal(ep.anomalyCount, 87);
  for (const expected of rare) assert.ok(ep.anomalies.some(a => Object.keys(expected).every(k => a[k] === expected[k])));
  logger.close();
});

test('cooldowns and bounded samples distinguish successive motion modes and input devices', () => {
  const { tracker, logger, tick } = visit();
  try {
    const cases = [['visual-stall', 'mode', 'play', 'coast'], ['pan-drift', 'source', 'wheel', 'drag'],
      ['motion-cadence-jerk', 'mode', 'slide', 'turn']];
    for (const [kind, field, a, b] of cases) {
      for (const value of [a, b, a]) tracker.recordAnomaly(kind, { t: tick(10), [field]: value });
    }
    for (let i = 0; i < 50; i++) tracker.recordAnomaly('moderate-ghosting', { t: tick(10), cooldownMs: 0 });
    const ep = throughCollector(logger.flush('burst'), true);
    assert.equal(ep.anomalyCount, 56);
    for (const [kind, field, a, b] of cases) {
      assert.deepEqual(ep.anomalies.filter(e => e.kind === kind).map(e => e[field]), [a, b]);
    }
  } finally { logger.close(); }
});

test('a settled alert on a previous view cannot suppress the next view or repeat within the same view', () => {
  const { tracker, logger, tick, change } = visit();
  try {
    const kinds = ['cut-band-jagged', 'surface-faceting', 'disc-rim-gap', 'viewport-clip', 'surface-alias-risk'];
    const measure = () => kinds.forEach(kind => tracker.recordAnomaly(kind, { t: tick(5), cooldownMs: 2000 }));
    measure();
    change();
    tracker.resetMetrics();
    measure();
    measure();
    const ep = throughCollector(logger.flush('burst'));
    assert.equal(ep.chart, 'uhp');
    assert.deepEqual(ep.anomalies.map(e => e.kind), kinds);
  } finally { logger.close(); }
});

test('a single blank sample survives a zero-frame switch or hide without confirming a blank screen', () => {
  for (const reason of ['hidden', 'pagehide', 'chart']) {
    const { tracker, logger, tick, change, sent } = visit();
    tracker.sampleCanvasPixels(new Uint8Array(64 * 64 * 4), 64, 64, { t: tick() });
    assert.equal(tracker.get().blankFrames, 1);
    if (reason === 'chart') change();
    else logger.flush(reason);
    const record = sent.at(-1)?.episodes?.at(-1) ?? sent.at(-1);
    assert.equal(record?.chart, 'disc');
    const ep = throughCollector(record);
    assert.equal(ep.blankFrames, 1);
    assert.equal(ep.fidelity.blankProbes, 1);
    assert.equal(ep.anomalyCount, 0);
    assert.equal(logger.flush('burst'), null);
    logger.close();
  }
});

test('an earlier low resolution peak cannot leak into a later sharp window', () => {
  const { tracker, logger, tick } = visit();
  for (const peak of [4, 1, 2.5, 1]) {
    tracker.sampleMetrics({ ppt: 1, worstPpt: peak, t: tick() });
    tracker.sampleMetrics({ ppt: 1, worstPpt: 1, t: tick() });
    const ep = logger.flush('marker');
    assert.equal(ep.fidWorstPpt, peak);
    assert.equal(ep.fidelity.worstPpt, peak);
    assert.equal(tracker.get().worstPpt, 4, 'top bar keeps its original reset lifetime');
  }
  logger.close();
});

test('concurrent clips on different edges have independent cooldowns', () => {
  const { tracker, logger } = visit();
  for (const [pane, edge] of [['pattern','top'], ['surface','top'], ['surface','left'], ['surface','top']]) {
    tracker.noteViewportFault({ pane, edge, offsetPx: 8 });
  }
  const ep = throughCollector(logger.flush('burst'));
  assert.deepEqual(ep.anomalies.map(e => e.pane + '/' + e.edge), ['pattern/top', 'surface/top', 'surface/left']);
  assert.equal(ep.pops, 3);
  logger.close();
});

test('a resting viewport and an interior figure change reach full and compact collector reads', () => {
  const { tracker, logger, tick } = visit();
  tick(500);
  tracker.noteViewportFault({ pane: 'surface', source: 'canvas', edge: 'bottom', offsetPx: 52, viewportH: 894, score: 52, thresh: 3, ignored: 'discard' });
  const clip = logger.flush('burst');
  assert.equal(clip.frames, 0);
  tick(600);
  tracker.noteLocalFigurePop({ source: 'scrolls', channel: 'layout', lost: 10, gained: 21, px: 41.6, score: 41.6, thresh: 12 });
  const pop = logger.flush('burst');
  for (const [entry, fields] of [[clip, { kind: 'viewport-clip', pane: 'surface', edge: 'bottom', offsetPx: 52, viewportH: 894 }],
    [pop, { kind: 'local-figure-pop', source: 'scrolls', channel: 'layout', lost: 10, gained: 21, px: 41.6 }]]) {
    assert.equal(entry.pops, 1);
    const full = throughCollector(entry), compact = throughCollector(entry, true);
    for (const sample of [full.popEvents[0], full.anomalies[0], compact.anomalies[0]]) {
      for (const [key, value] of Object.entries(fields)) assert.equal(sample[key], value, key);
      assert.equal(sample.ignored, undefined);
    }
  }
  logger.close();
});

test('new anomaly survives a full ring, a burst of another kind and an immediate chart switch', () => {
  const { tracker, logger, tick, change, sent } = visit();
  for (let i = 0; i < 24; i++) tracker.recordAnomaly('moderate-ghosting', { t: tick(50), cooldownMs: 0 });
  const prior = logger.flush('burst');
  assert.equal(prior.anomalies.length, 16);
  tracker.recordAnomaly('shown-freeze', { t: tick(), dtMs: 700 });
  const next = logger.flush('burst');
  assert.equal(throughCollector(next, true).anomalies[0].dtMs, 700);
  assert.equal(logger.flush('burst'), null);
  for (let i = 0; i < 18; i++) tracker.recordAnomaly('moderate-ghosting', { t: tick(50), cooldownMs: 0 });
  tracker.recordAnomaly('visual-stall', { t: tick(), mode: 'play', durationMs: 67 });
  change();
  const last = sent.at(-1)?.episodes?.at(-1) || sent.at(-1);
  assert.equal(last.chart, 'disc');
  assert.equal(last.anomalies.at(-1).kind, 'visual-stall');
  assert.equal(logger.flush('burst'), null);
  logger.close();
});

function play(steps, {hz = 60, div = 1, ...opts} = {}) {
  const v = visit();
  const dtMs = 1000 * div / hz;
  for (const stepPx of steps) {
    const t = v.tick(dtMs), moving = stepPx > 0;
    v.sync.frame('pattern', t, hz, div);
    const { jerk, stall } = v.tracker.sampleDragCadence({ playing: true, moving, stepPx, dtMs, t, ...opts });
    v.sync.noteDragFrame(t, { moving, drew: true, jerk, stall, stepPx });
  }
  const entry = v.logger.flush('burst');
  v.logger.close();
  return throughCollector(entry);
}

test('steady Play at small steps counts recovered steps on 60 Hz and divided 120 Hz, even while Jets draws', () => {
  for (const [hz, div] of [[60,1], [120,2]]) for (const step of [1.35, 2, 3, 6]) for (const held of [1,2,3]) {
    const result = play([...Array(14).fill(step), ...Array(held).fill(0), step * (held + 1)], {hz, div});
    assert.equal(result.skips, held, [hz, div, step, held].join('/'));
    assert.equal(result.pops, 1);
  }
});

test('one sustained Play hold is visible even with no catch-up, without inventing screen skips', () => {
  const steady = Array(14).fill(1.35), freeze = Array(42).fill(0);
  const result = play([...steady, ...freeze]);
  assert.equal(result.skips, 0);
  assert.equal(result.anomalies.length, 1);
  const [event] = result.anomalies;
  assert.equal(event.kind, 'visual-stall');
  assert.equal(event.mode, 'play');
  assert.equal(event.heldFrames, 4);
  assert.equal(event.durationMs, 67);
  for (const opts of [{drew:false}, {sliding:true}, {holding:true}, {coasting:true}, {playing:false}]) {
    assert.ok(!play([...steady, ...freeze], opts).anomalies.some(a => a.kind === 'visual-stall'));
  }
  for (const steps of [steady, freeze, [...Array(14).fill(0.4), ...freeze], [...steady, 0, 0, 0]]) {
    assert.ok(!play(steps).anomalies.some(a => a.kind === 'visual-stall'));
  }
});

test('a visibility return is counted once when a frame has no writable session storage', () => {
  const doc = globalThis.document;
  const page = new EventTarget();
  const blocked = () => { throw Error('no storage'); };
  let clock = 2000;
  const events = [];
  globalThis.document = page;
  let logger;
  try {
    logger = createSkipLogger({
      storage: null, sessionStorage: { getItem: blocked, setItem: blocked, removeItem: blocked },
      getSync: () => ({ frames: 0, skips: 0 }), getView: () => ({ sig: '332', print: 'jets', chart: 'stereo' }),
      now: () => clock, perfNow: () => clock, send: () => {}, onTabReturn: event => events.push(event),
    });
    logger.onViewChange('init');
    function change(state) {
      page.visibilityState = state;
      page.hidden = state === 'hidden';
      page.dispatchEvent(new Event('visibilitychange'));
    }
    change('visible');
    change('hidden');
    clock += 6714;
    change('visible');
    change('visible');
    change('hidden');
    clock += 31_000;
    change('visible');
    assert.deepEqual(events.map(e => [e.kind, e.hiddenMs, e.prevSig]), [['tab-return',6714,'332']]);
  } finally {
    logger?.close();
    if (doc === undefined) delete globalThis.document;
    else globalThis.document = doc;
  }
});

test('a sharp Surface retains its independent geometry measurement in the collector', () => {
  const v = visit();
  v.tracker.recordAnomaly('surface-faceting', { source: 'surface', handleErrorPx: 3.31, handleSegments: 44, t: v.tick() });
  const entry = v.logger.flush('burst');
  const full = throughCollector(entry), compact = throughCollector(entry, true);
  for (const episode of [full, compact]) {
    assert.equal(episode.anomalies[0].kind, 'surface-faceting');
    assert.equal(episode.anomalies[0].handleErrorPx, 3.31);
    assert.equal(episode.anomalies[0].handleSegments, 44);
    assert.equal(episode.skips, 0);
    assert.equal(episode.pops, 0);
  }
  v.logger.close();
});

test('motion, cut and label evidence survive both forms of collector read in one visit', () => {
  const v = visit();
  v.tick(2200);
  v.tracker.noteLabelJump({ t: v.tick(), px: 212, copies: 2, meanStepPx: 3.5, channel: 'label', score: 212, thresh: 40 });
  v.tracker.recordAnomaly('cut-band-jagged', { t: v.tick(), bandsChecked: 4, bandsJagged: 2, bandErrorPx: 2.73 });
  v.tracker.recordAnomaly('surface-alias-risk', { t: v.tick(), aliasTeeth: 6, aliasPeriodPx: 23.97, aliasContrast: 13 });
  const entry = v.logger.flush('burst');
  for (const compact of [false, true]) {
    const episode = throughCollector(entry, compact);
    assert.equal(episode.pops, 1);
    assert.equal(episode.skips, 0);
    const [label, band, spin] = episode.anomalies;
    assert.deepEqual([label.kind, label.px, label.copies, label.meanStepPx], ['feature-label-jump', 212, 2, 3.5]);
    assert.deepEqual([band.kind, band.bandsChecked, band.bandsJagged, band.bandErrorPx], ['cut-band-jagged', 4, 2, 2.73]);
    assert.deepEqual([spin.kind, spin.aliasTeeth, spin.aliasPeriodPx, spin.aliasContrast], ['surface-alias-risk', 6, 23.97, 13]);
  }
  v.logger.close();
});

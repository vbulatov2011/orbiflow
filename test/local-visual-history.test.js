import test from 'node:test';
import assert from 'node:assert/strict';
import { createFidelityTracker } from '../src/fidelity.js';
import { createTelemetryTransport } from '../src/skip-log-capture.js';
import { compactReportForStorage, formatAnomaliesBatch, summarizeSkipReports } from '../src/skip-log-format.js';

const kind = 'edge-color-band';
const edges = ['top', 'bottom', 'left', 'right'];
const hit = { flipCssPx: 18.5, excessCssPx: 14.5, flipShare: 0.317, travelCssPx: 7.3 };
const zero = { flipCssPx: 0, excessCssPx: 0, flipShare: 0, travelCssPx: 0 };
const persist = entry => JSON.parse(JSON.stringify(compactReportForStorage(entry)));

test('the two-second cooldown applies separately to each leading edge', () => {
  const tracker = createFidelityTracker();
  for (const [i, edge] of edges.entries()) {
    const detail = { edge, ...hit, t: 1000 + i * 450, cooldownMs: 2000 };
    assert.ok(tracker.recordAnomaly(kind, detail), edge);
  }
  assert.equal(tracker.recordAnomaly(kind, { edge: 'top', ...hit, t: 2800, cooldownMs: 2000 }), null);
  assert.ok(tracker.recordAnomaly(kind, { edge: 'top', ...hit, t: 3250, cooldownMs: 2000 }));
  assert.deepEqual(tracker.get().anomalies.map(a => a.edge), [...edges, 'top']);
});

test('a burst of another kind cannot crowd late edge readings out of the ring, report or local history', () => {
  const tracker = createFidelityTracker();
  const repeat = t => tracker.recordAnomaly('moderate-ghosting', { t, cooldownMs: 0 });
  for (let i = 0; i < 20; i++) repeat(1000 + i * 20);
  for (const [i, edge] of edges.entries()) tracker.recordAnomaly(kind, { edge, ...hit, t: 1500 + i * 450, cooldownMs: 2000 });
  for (let i = 0; i < 4; i++) repeat(3000 + i * 20);
  const ring = tracker.get().anomalies;
  const report = formatAnomaliesBatch(ring, 1700000000000, 1000);
  const stored = persist({ anomalies: report }).anomalies;
  for (const list of [ring, report, stored]) assert.deepEqual(list.filter(a => a.kind === kind).map(a => a.edge), edges);
  assert.equal(stored.length, 8);
  assert.deepEqual(stored.map(a => a.tRelMs), stored.map(a => a.tRelMs).sort((a, b) => a - b));
});

test('local history keeps every leading edge and measured zeros across a reload', () => {
  const expected = edges.flatMap(edge => [hit, zero].map(fields => ({ kind, edge, ...fields })))
    .map((a, i) => ({ ...a, tRelMs: i * 2100, severity: 'medium' }));
  const events = expected.map(({ tRelMs, ...a }) => ({ ...a, t: 1000 + tRelMs }));
  const anomalies = formatAnomaliesBatch(events, 1700000000000, 1000);
  const stored = persist({ skips: 0, anomalies });
  assert.deepEqual(stored.anomalies, expected);
  assert.deepEqual(persist(stored).anomalies, expected);
});

test('local edge measurements reject malformed values without losing the alert', () => {
  const base = { kind, severity: 'medium', tRelMs: 9 };
  const { anomalies } = persist({ anomalies: [
    base,
    { ...base, edge: 'inside', flipCssPx: '12', excessCssPx: -1, flipShare: 1.01, travelCssPx: [5] },
    { ...base, edge: 'left', flipCssPx: 12, excessCssPx: 13, flipShare: false, travelCssPx: 1e9 },
    { ...base, edge: 'top', flipCssPx: NaN, excessCssPx: Infinity, flipShare: 1, travelCssPx: null },
    { ...base, kind: 'moderate-ghosting', stepPx: 3, blurSteps: 0, ...hit },
  ] });
  assert.deepEqual(anomalies, [base, base, { ...base, edge: 'left', flipCssPx: 12 },
    { ...base, edge: 'top', flipShare: 1 }, { ...base, kind: 'moderate-ghosting', stepPx: 3, blurSteps: 0 }]);
});

test('the eight local samples stay under 2 KiB even with large unneeded fields', () => {
  const large = 'x'.repeat(8192);
  const events = Array.from({ length: 16 }, (_, i) => ({
    kind, severity: 'medium', tRelMs: i * 2100, edge: edges[i % edges.length],
    flipCssPx: 999999.9, excessCssPx: 999999.8, travelCssPx: 999999.7, flipShare: 0.999,
    bytes: large, extra: { detail: large },
  }));
  const { anomalies } = persist({ anomalies: events });
  assert.equal(anomalies.length, 8);
  assert.ok(Buffer.byteLength(JSON.stringify(anomalies)) < 2048);
});

const loadContext = { v: 1, cpuStatus: 'observed', cpuPeak: 'serious', cpuLast: 'nominal', logicalCores: 8, lagSamples: 6, lagLate: 0 };
const diagnostics = {
  loadContext, topbarGrade: 'soft', skipBreakdown: { unknown: 1 }, visiblePanes: 'both', surfaceView: 'figure',
  skipMeter: { mode: 'on', account: 1, writes: 0, canvas: 0, pendingMs: 38 },
  playBoundary: { atMs: 18, before: null, total: 1 },
  zoomRange: { start: 1, min: 1, max: 16, end: 16 },
  cutBands: { checked: 3, handleEnds: 2, jagged: 1, jaggedEnds: 1, maxPx: 3.1 },
  tcTabs: { checked: 2, jumps: 1, maxPx: 15.5 },
  surfaceAliasQueued: 2, surfaceAliasChecks: 1, surfaceAliasRisks: 1,
  copyChecks: 4, unalignedChecks: 2, visibleCopyChecks: 1, layoutChecks: 2, figureChecks: 3,
  patternViewportFits: 0, surfaceViewportFits: 1, longTasks: 2, maxLongTaskMs: 189,
  panDrift: { v: 1, samples: 1, wheelSamples: 1, flagged: 1, maxDxPx: -7, maxDyPx: 2, maxErrorPx: 7.28 },
  jetMotion: { v: 1, solver: 'flat', frames: 1, clockFrames: 1, steps: 2, childFrames: 0, childSteps: 0,
    fixedFrames: 0, pairs: 0, unmatchedPairs: 0, patches: 0, wallMs: 20, clockMs: 20, simMs: 8,
    childClockMs: 0, childSimMs: 0, observedMs: 0, travelPx: 0 },
};
const marks = { samples: 3, empty: 1, drawn: 2, sharp: 1, exposed: 1, ghostFrames: 0 };
const visual = {
  durationMs: 242, frames: 10, skips: 1, intervalWorstMs: 189, maxShownLateMs: 31,
  ghostMax: 0.45, ghostGrade: 'moderate', ghostLostDetail: true, ghostFrames: 1, ghostSamples: 3,
  generatorMarks: marks, blankFramesMode: 'window-delta', blankFrames: 1, blankProbes: 3,
  anomalies: [
    { kind: 'viewport-clip', pane: 'pattern', source: 'viewport', direction: 'overflow', edge: 'left', offsetPx: 6, leftPx: -6 },
    { kind: 'visual-stall', mode: 'play', heldFrames: 2, durationMs: 40 },
    { kind: 'surface-faceting', handleErrorPx: 2.5 },
    { kind: 'local-figure-pop', direction: 'drop', channel: 'layout', lost: 2, gained: 0, x: -12, y: 110 },
    { kind: 'pan-drift', source: 'wheel', px: 7.28 },
  ],
  popEvents: [{ kind: 'scrolls-copies', copies: 3, lost: 2, score: 0.41, tRelMs: 17 }],
};

test('two saves retain view, load, timing and detector measurements without a raw diagnostics copy', () => {
  const extra = { secret: 'not-for-local-history' };
  for (const load of [loadContext, { v: 1, cpuStatus: 'unsupported' }]) {
    const entry = { ...visual, diagnostics: { ...diagnostics, loadContext: { ...load, ...extra }, ...extra },
      anomalies: visual.anomalies.map(a => ({ ...a, ...extra })), popEvents: [{ ...visual.popEvents[0], ...extra }] };
    const stored = persist(entry);
    assert.deepEqual(persist(stored), stored);
    for (const [key, value] of Object.entries({ ...visual, ...diagnostics, loadContext: load })) {
      assert.deepEqual(stored[key], value, key);
    }
    assert.ok(!JSON.stringify(stored).includes(extra.secret));
  }
});

test('visual-only views appear before and after storage without adding a skip or cadence warning', () => {
  const cases = [
    { pops: 1 }, ...visual.anomalies.map(a => ({ anomalies: [a] })),
    { diagnostics: { cutBands: diagnostics.cutBands } },
    { diagnostics: { tcTabs: diagnostics.tcTabs } },
    { anomalies: [{ kind: 'tc-tab-jump', source: 'tc-tabs', offsetPx: -15.5 }] },
    { diagnostics: { surfaceAliasQueued: 2, surfaceAliasChecks: 1, surfaceAliasRisks: 1 } },
    { blankFramesMode: 'window-delta', blankFrames: 1, blankProbes: 1 },
    { frames: 1, ghostMax: 0.4 }, { frames: 1, fidWorstGrade: 'soft' }, { frames: 1, fidGrade: 'blurry' },
    { frames: 3, ghostSamples: 3, ghostFrames: 0, generatorMarks: marks },
  ].map((e, i) => ({ ...e, sig: 'case' + i, skips: 0 }));
  const clean = [{}, { frames: 1, ghostMax: 0.39 }, { frames: 0, ghostMax: 1, fidGrade: 'soft' },
    { diagnostics: { tcTabs: { checked: 1, jumps: 0, maxPx: 1 } } },
    { diagnostics: { tcTabs: { checked: 1, jumps: 1, maxPx: 0 } } },
    { anomalyCount: 3, anomalies: [{ kind: 'cold-start-hitch' }, { kind: 'noop-click' }, { kind: 'shown-gap' }] },
    { blankFrames: 1, blankProbes: 2 }, { diagnostics: { loadContext } }, { intervalWorstMs: 600 },
    { diagnostics: { cutBands: { jagged: 1 }, surfaceAliasRisks: 1 } }];
  const reports = [...cases, ...clean];
  for (const list of [reports, reports.map(persist).map(persist)]) {
    const s = summarizeSkipReports(list);
    assert.equal(s.totalSkips, 0);
    assert.equal(s.totalDragCadenceJerks, 0);
    assert.deepEqual(s.byView.map(g => g.sig).sort(), cases.map(e => e.sig).sort());
  }
});

test('high-contrast ghost peaks survive two history writes without an accompanying alert', () => {
  for (const [drawHz, expected] of [[60, 1.2], [20, 2]]) {
    const tracker = createFidelityTracker();
    tracker.sampleGhosting({ t: 1000, stepPx: 20, drawHz, edgeContrast: 1 });
    const ghostMax = tracker.get().ghost.maxScore;
    assert.equal(ghostMax, expected);
    const report = { frames: 1, skips: 0, pops: 0, ghostMax };
    for (const row of [report, persist(persist(report))]) {
      assert.equal(row.ghostMax, ghostMax);
      assert.equal(summarizeSkipReports([row]).byView.length, 1);
    }
  }
  assert.equal(summarizeSkipReports([{ frames: 1, ghostMax: 2.001 }]).byView.length, 0);
});

test('a view keeps its only picture alert when later timing warnings fill the sample', () => {
  const later = ['shown-gap', 'shown-freeze', 'cold-start-hitch', 'tab-return', 'tab-return-reload',
    'freeze-stall', 'work-freeze', 'gl-error', 'noop-click'].map(kind => ({ kind }));
  for (const kind of ['blank-screen', 'drag-cadence-jerk', 'wheel-cadence-jerk', 'zoom-cadence-jerk', 'motion-cadence-jerk']) {
    const saved = persist(persist({ anomalies: [{ kind }, ...later], skips: 0, pops: 0 }));
    assert.equal(saved.anomalies.length, 8);
    const summary = summarizeSkipReports([saved]);
    assert.equal(summary.byView[0]?.anomalyKinds[kind], 1, kind);
    assert.equal(summary.totalDragCadenceJerks, kind === 'blank-screen' ? 0 : 1);
  }
});

test('history rejects invalid measurements, preserves unknown grades and caps distinct detail', () => {
  const stored = persist({ diagnostics: { loadContext: { v: 1, cpuStatus: 'observed', cpuPeak: 'no' },
    cutBands: { ...diagnostics.cutBands, jagged: 10 }, skipMeter: { mode: 'on' }, surfaceAliasRisks: 2,
    zoomRange: { start: 1, end: 2, min: 2, max: 0 }, patternViewportFits: -1 },
    blankFramesMode: 'window-delta', blankFrames: 4, blankProbes: 1, ghostMax: 2.001,
    anomalies: [null, { kind: 'viewport-clip', pane: 'private', offsetPx: 1e10, edge: ['right'] }],
    popEvents: Array.from({ length: 32 }, (_, i) => ({ kind: 'pop-' + i, score: 1 })) });
  for (const key of ['loadContext', 'cutBands', 'surfaceAliasRisks', 'skipMeter', 'zoomRange', 'patternViewportFits',
    'blankFrames', 'ghostMax', 'fidGrade', 'fidWorstGrade']) assert.ok(!(key in stored), key);
  assert.deepEqual(stored.anomalies, [{ kind: 'viewport-clip' }]);
  assert.equal(stored.popEvents.length, 4);
});

test('failed writes remain pending and two new transports restore only the bounded human history', () => {
  const cache = new Map();
  let writes = 0;
  const storage = { getItem: key => cache.get(key), setItem(key, value) {
    if (++writes === 1) throw new Error('storage unavailable');
    cache.set(key, value);
  } };
  const open = () => createTelemetryTransport({ storage, maxEntries: 2, persistIdleMs: 0 });
  const reports = [{ sig: 'old' }, { sig: 'cut', diagnostics: { cutBands: diagnostics.cutBands } },
    { sig: 'jets', ...visual, diagnostics }, { sig: 'lab', producer: 'lab' }];
  const first = open();
  first.schedulePersist(() => reports);
  assert.equal(first.isPersistDirty(), true);
  assert.equal(writes, 1);
  first.persistNow(reports);
  assert.equal(first.isPersistDirty(), false);
  first.close();
  for (let reload = 0; reload < 2; reload++) {
    const next = open();
    const history = next.loadStoredReports();
    assert.deepEqual(history.map(r => r.sig), ['cut', 'jets']);
    assert.deepEqual(history[1].loadContext, loadContext);
    assert.deepEqual(summarizeSkipReports(history).byView.map(g => g.sig), ['jets', 'cut']);
    next.persistNow(history);
    next.close();
  }
});

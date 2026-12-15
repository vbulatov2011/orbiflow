import test from 'node:test';
import assert from 'node:assert/strict';
import { createFidelityTracker } from '../src/fidelity.js';
import { compactReportForStorage, formatAnomaliesBatch } from '../src/skip-log-format.js';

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

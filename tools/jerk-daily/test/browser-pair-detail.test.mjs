// The Play and Scrolls reports can have complete, interrupted, pending
// or legacy browser timing. Exercise full SQL, compact SQL, saved rows
// and matching returns, including the cases without a counted skip.
import test from 'node:test';
import assert from 'node:assert/strict';
import { throughCollector } from '../../../test/support/visual-report.js';
import { loadConfig } from '../lib/day.mjs';
import { slimPresentation, timingEvidence } from '../lib/presentation.mjs';
import { returnMeasurement } from '../lib/return-reading.mjs';
import { slim } from '../lib/telemetry.mjs';

const config = loadConfig(undefined, null);
const timed = {
  pairs: 60, held: 2, lost: 1, ms: 1000, maxHeldMs: 43.75,
  gaps: 1, missing: 3, pending: 2,
  spacing: { intervals: 1, within1s: 1, maxMs: 800 },
  samples: [{ kind: 'held', dtMs: 25, dueMs: 16.67, tRelMs: 115, extra: 'omit' }],
};
const note = { category: 'visual', symptoms: ['jitter'] };
const read = (...visits) => {
  const rows = visits.map((patch, i) => ({ id: i + 1, build: 'abcdef1', frames: 62, attended: true, ...patch }));
  const first = returnMeasurement(note, {}, rows);
  return [first, ...(first.also ?? [])];
};

test('both collector projections preserve the measured longest hold independently of draw samples', () => {
  const wire = { skips: 0, frames: 62, by: 'shown', drawHz: 60,
    stood: { hz: 120, by: [1, 0, 57, 1, 1], ms: 1000, presentation: timed } };
  for (const compact of [false, true]) {
    const ep = slim(throughCollector(wire, compact), config);
    assert.equal(ep.skips, 0);
    const p = ep.presentation;
    assert.equal(p.maxHeldMs, 43.75);
    assert.deepEqual(p.times, [115]);
    assert.deepEqual(slim(ep, config).presentation, p);
    assert.doesNotMatch(JSON.stringify(p), /omit/);
    assert.match(timingEvidence(p), /longest hold 43\.75 ms.*\+115 ms.*800 ms.*3 missing.*2 pending/);
    const [pairs] = read({ presentation: p });
    assert.match(pairs.detail, /2 held, 1 co-presented.*longest hold 43\.75 ms.*3 missing.*2 pending/);
  }
});

test('missing, impossible and legacy durations never supply a hold maximum', () => {
  for (const patch of [{ held: 0 }, { held: 61 }, { lost: 59 },
    ...[null, undefined, NaN, -1, 0, 1, '32', Infinity, 1001].map(maxHeldMs => ({ maxHeldMs }))]) {
    const p = slimPresentation({ presentation: { ...timed, ...patch } });
    assert.equal(p.maxHeldMs, undefined);
    assert.doesNotMatch(timingEvidence(p), /longest hold/);
  }
  const [pairs, grid] = read({ by: 'shown', drawHz: 60, stood: { hz: 120, ms: 3800, by: [0, 0, 212, 11, 1] } });
  assert.equal(pairs.episodeId, null);
  assert.match(grid.detail, /11 at 25 ms.*spacing unknown/);
  assert.doesNotMatch(grid.detail, /longest hold/);
});

test('a gap or pending tail without paired timestamps is context only', () => {
  for (const incomplete of [{ gaps: 2, missing: 4 }, { pending: 3 }, { gaps: 2, missing: 4, pending: 3 }]) {
    const visit = { presentation: { pairs: 0, ...incomplete } };
    const [pairs, coverage] = read(visit);
    assert.equal(pairs.episodeId, null);
    assert.equal(coverage.label, 'browser timestamp coverage');
    assert.equal(coverage.episodeId, 1);
    assert.match(coverage.detail, /No timed pairs.*display timing unknown/);
    if (incomplete.gaps) assert.match(coverage.detail, /4 missing reports in 2 gaps/);
    if (incomplete.pending) assert.match(coverage.detail, /3 pending at flush/);
    for (const patch of [{ hidden: true }, { attended: false }, { frames: 0 }, { focused: false }])
      assert.equal(read({ ...visit, ...patch }).length, 1);
    const [measured] = read(visit, { presentation: timed });
    assert.equal(measured.episodeId, 2);
    assert.equal(measured.comparison, undefined);
  }
});

test('a longer measured hold stays with its own visit and CPU reading', () => {
  const row = (maxHeldMs, cpuPeak) => ({ presentation: { ...timed, maxHeldMs },
    loadContext: { v: 1, cpuStatus: 'observed', cpuPeak } });
  const [pairs] = read(row(25, 'nominal'), row(59, 'critical'));
  assert.equal(pairs.episodeId, 1);
  assert.match(pairs.detail, /longest hold 25 ms/);
  assert.equal(pairs.longestWait.episodeId, 2);
  assert.equal(pairs.longestWait.load, 'pressure');
  assert.match(pairs.longestWait.detail, /longest hold 59 ms/);
});

test('reported probe settings explain missing pairs without supplying a pair, a verdict or a pressure comparison', () => {
  for (const compact of [false, true]) {
    for (const [probe, message] of [['off', /switched off/], ['unavailable', /unavailable/],
      ['diagnostic', /diagnostics only/], ['counted', /pairing enabled/]]) {
      const wire = { skips: 0, frames: 62, by: 'handover', drawHz: 60,
        stood: { hz: 120, by: [0, 0, 62, 0, 0], ms: 1033, probe } };
      const e = slim(throughCollector(wire, compact), config);
      assert.equal(slim(e, config).presentationProbe, probe);
      const [pairs, coverage] = read({ presentationProbe: e.presentationProbe });
      assert.equal(pairs.episodeId, null);
      assert.equal(coverage.label, 'browser timestamp coverage');
      assert.match(coverage.detail, message);
      assert.match(coverage.detail, /display timing unknown/);
      assert.equal(read({ presentationProbe: probe, presentation: timed }).length, 1);
      const bad = throughCollector({ ...wire, stood: { ...wire.stood, probe: 'secret@example.invalid' } }, compact);
      assert.equal(bad.stood.probe, undefined);
    }
  }
});

test('matched samples keep the observed and expected interval with their own draw across both projections', () => {
  const samples = [...timed.samples, { tRelMs: 343, kind: 'lost', dtMs: 0, dueMs: 16.67 },
    { tRelMs: 400, kind: 'held', dtMs: 0, dueMs: 16.67 },
    { tRelMs: 410, kind: 'lost', dtMs: 0, dueMs: 16.67 }];
  for (const compact of [false, true]) {
    const wire = { skips: 0, frames: 62, by: 'shown', drawHz: 60,
      stood: { hz: 120, by: [1, 0, 57, 1, 1], ms: 1000, probe: 'counted', presentation: { ...timed, samples } } };
    const e = slim(throughCollector(wire, compact), config);
    const p = slim(e, config).presentation;
    assert.deepEqual(p, e.presentation);
    assert.deepEqual(p.examples, [{ tRelMs: 115, kind: 'held', dtMs: 25, dueMs: 16.67 }, samples[1]]);
    assert.equal(p.ms, 1000);
    const [pairs] = read({ presentation: p });
    assert.match(pairs.detail, /1000 ms of paired timing.*longest hold 43.75 ms.*draw \+115 ms · held · 25 ms observed, 16.67 ms expected/);
    assert.match(pairs.detail, /draw \+343 ms · co-presented · 0 ms observed/);
    assert.doesNotMatch(pairs.detail, /omit|410 ms/);
  }
});

test('out-of-range durations cannot become valid by rounding or clipping', () => {
  const presentation = { ...timed, maxHeldMs: 1001, ms: 60001,
    samples: [{ kind: 'lost', dtMs: -0.001, dueMs: 16, tRelMs: 17 },
      { kind: 'held', dtMs: 1000.001, dueMs: 16, tRelMs: 37 }] };
  const stood = { hz: 120, by: [0, 0, 62, 0, 0], ms: 1000, presentation };
  for (const row of [{ stood }, ...[false, true].map(compact => throughCollector({ frames: 62, skips: 0, stood }, compact))]) {
    const p = slimPresentation(row);
    assert.equal(p.held, 2);
    assert.equal(p.ms, undefined);
    assert.equal(p.examples, undefined);
    assert.equal(p.maxHeldMs, undefined);
  }
});

test('contradictory pair counts cannot become valid holds at ingestion or on reread', () => {
  for (const bad of [{ pairs: 2, held: 2, lost: 1 }, { pairs: 1, held: -1 }, { pairs: 1, lost: 0.5 }]) {
    const stood = { hz: 120, by: [0, 0, 0, 0, 0], ms: 0, presentation: bad };
    assert.equal(slimPresentation({ stood }), null);
    for (const compact of [false, true]) {
      const row = throughCollector({ frames: 8, skips: 0, stood }, compact);
      assert.equal(row.stood.presentation, undefined);
    }
    const p = slimPresentation({ presentation: { ...timed, ...bad } });
    assert.equal(p.pairs, 0);
    assert.equal(p.maxHeldMs, undefined);
    assert.equal(p.examples, undefined);
    assert.match(timingEvidence(p), /No timed pairs.*pending/);
  }
});

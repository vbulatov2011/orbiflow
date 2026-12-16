import test from 'node:test';
import assert from 'node:assert/strict';
import { createUnfoldSeamMeter } from '../src/unfold-seam-meter.js';
import { seamContrast, readSeamSites } from '../src/unfold-probe.js';
import { describeUnfoldSeams, readUnfoldSeams, recordedUnfoldSeams, unfoldSeamGap } from '../src/unfold-seams.js';
import { createSkipLogger, summarizeSkipReports } from '../src/skip-log.js';
import { compactReportForStorage } from '../src/skip-log-format.js';
import { recordingResult, formatReproReport } from '../tools/repro-episode.mjs';

const gap = { v: 1, phase: 3, at: 1000, checks: 2, expected: 12, missing: 1, faint: 2, sampled: 6, weak: 1 };
const measured = { ...gap, missing: 0, faint: 0 };
const view = { sig: '∞∞∞', kind: 'H', print: 'jets', chart: 'disc', mode: 'unfold' };

test('accept only consistent Unfold counts and do not promote low contrast to a missing stroke', () => {
  for (const patch of [{ v: 2 }, { phase: 0 }, { at: 1001 }, { expected: 0 }, { checks: 0 },
    { expected: 1 }, { missing: 13 }, { sampled: 17 }, { weak: 7 }, { weak: -1 }, { faint: 1.5 }]) {
    assert.equal(readUnfoldSeams({ ...gap, ...patch }), null);
  }
  assert.equal(unfoldSeamGap(measured), false);
  assert.ok(unfoldSeamGap(gap));
  assert.equal(recordedUnfoldSeams({ ...view, unfoldSeams: gap }), null);
  assert.match(describeUnfoldSeams({ ...gap, sampled: 0, weak: 0 }), /Contrast unmeasured/);
  assert.deepEqual(readUnfoldSeams({ ...gap, rgba: [11, 32] }), gap);
});

test('a ridge or trough distinct from both flanks is ink, an ordinary two-tone edge is not', () => {
  const patches = [10, 245, 119, 90, 80, null].map(() => ({ x: 0, y: 0, dx: 1, dy: 0 }));
  const bytes = new Uint8Array(4 * 9 * 9 * patches.length);
  for (const [i, c] of [10, 245, 119, 90, 80, null].entries()) {
    for (let x = 0; x < 9; x++) {
      const gray = i === 4 ? (x < 4 ? 80 : 220) : x === 4 ? c : 110;
      bytes.set([gray, gray, gray, c == null ? 0 : 255], ((i * 9 + 4) * 9 + x) * 4);
    }
  }
  assert.deepEqual(seamContrast(bytes, 9, patches), { sampled: 5, weak: 2 });
  assert.equal(readSeamSites(null, 256, 256, [], () => assert.fail()), null);
});

test('at a free edge, distinguish ink from the silhouette of unmarked paper in either direction', () => {
  const bytes = new Uint8Array(4 * 9 * 9 * 4);
  const patches = [0, 1, 2, 3].map(i => {
    const row = (i * 9 + 4) * 9;
    bytes.set([110, 110, 110, 255], (row + (i % 2 ? 7 : 1)) * 4);
    const ink = i < 2 ? 20 : 110;
    bytes.set([ink, ink, ink, 255], (row + 4) * 4);
    bytes.set([55, 55, 55, 128], (row + 5) * 4);
    return { x: 0, y: 0, dx: 1, dy: 0 };
  });
  assert.deepEqual(seamContrast(bytes, 9, patches), { sampled: 4, weak: 2 });
});

test('sample the sharp redraw, preserve the worst frame and reject late reads after reset', () => {
  const callbacks = [];
  const meter = createUnfoldSeamMeter({
    inspect: f => ({ expected: 12, missing: f.missing ?? 0, faint: 0, sites: [{}] }),
    probe: (gl, w, h, sites, cb) => { callbacks.push(cb); return () => {}; },
  });
  const draw = { phase: 3, at: 1000, now: 10, still: true };
  meter.frame({ ...draw, still: false });
  meter.frame({ ...draw, now: 20, missing: 2 });
  meter.frame({ ...draw, now: 30 });
  assert.equal(callbacks.length, 1);
  callbacks[0]({ sampled: 3, weak: 1 });
  meter.frame({ ...draw, now: 501 });
  assert.deepEqual(meter.snapshot(), { ...gap, missing: 2, faint: 0, checks: 3, sampled: 3, weak: 1 });
  meter.reset();
  meter.frame({ ...draw, phase: 2, at: 500 });
  callbacks[0]({ sampled: 6, weak: 4 });
  assert.equal(meter.snapshot().sampled, 0);
  assert.equal(meter.snapshot().phase, 2);
});

test('a still can show missing seams before any animation beat, then close into the correct visit', () => {
  for (const sample of [measured, gap]) {
    let reading, mode = 'unfold';
    const logger = createSkipLogger({
      storage: null, search: '?skiplog=off', attachLifecycle: false,
      getView: () => ({ ...view, mode }), getSync: () => ({ frames: 0, skips: 0 }),
      unfoldSeams: { snapshot: () => reading, reset: () => { reading = null; } },
    });
    try {
      logger.onViewChange('init');
      reading = sample;
      mode = 'surface';
      logger.onViewChange('tab');
      const ep = logger.list().at(-1);
      assert.equal(ep.frames, 0);
      assert.deepEqual(ep.diagnostics.unfoldSeams, sample);
      const saved = compactReportForStorage(compactReportForStorage(ep));
      assert.deepEqual(saved.unfoldSeams, sample);
      for (const r of [ep, saved]) assert.equal(summarizeSkipReports([r]).byView.length, sample === gap ? 1 : 0);
      assert.equal(reading, null);
      for (mode of ['zip', 'pattern', 'surface']) {
        reading = gap;
        assert.equal(logger.flush('marker').diagnostics.unfoldSeams, undefined);
      }
    } finally { logger.close(); }
  }
});

test('a modern replay of an older Unfold visit never backfills the original evidence', () => {
  const replay = { frames: 0, unfoldSeams: gap };
  const result = { original: replay, replay };
  const report = recordingResult(view, result);
  assert.equal(report.original.unfoldSeams, undefined);
  assert.deepEqual(report.replay.unfoldSeams, gap);
  assert.match(formatReproReport(1, 1, view, result), /Seams · recorded unmeasured\nSeams · replay Unfold · tiling/);
  const original = { ...view, frames: 0, diagnostics: { unfoldSeams: measured } };
  assert.deepEqual(recordingResult(original, {}).original.unfoldSeams, measured);
  assert.equal(recordingResult({ ...original, mode: 'zip' }, result).replay.unfoldSeams, undefined);
});

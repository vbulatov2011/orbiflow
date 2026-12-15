// n-1214-131537. Sweep the inner edge of every highlighted ball/neck
// join, including ports, over view angle, size, clipping and occlusion.
// The inked waist and unselected cuffs are not ball/neck overlaps.
import test from 'node:test';
import assert from 'node:assert/strict';
import { pick } from '../tools/lib/devices.mjs';
import { icosphere } from '../src/gl3-mesh.js';
import { cutBandStats } from '../src/cut-band-jagged.js';
import { returnMeasurement } from '../tools/jerk-daily/lib/return-reading.mjs';
import { reportDetector } from './support/visual-report.js';

const ico = icosphere(4);
const laptop = pick('laptop')[0];
const angle = 0.72479;
function sample({ over = 0.006, depth = 1, az = 0, bands = 1, ...options } = {}) {
  return sampleJoins(Array.from({ length: bands }, (_, i) => ({ over, depth, az, port: i < 2 })), options);
}

function sampleJoins(joins, { sectors = 48, device = laptop, scale = 1, origin = 0.5, blocked = false, mesh = ico } = {}) {
  const { width, height } = device.viewport;
  const eye = [0, 0, 8], c = [0, 0, 0];
  const project = ([x, y, z]) => ({
    x: width * origin + scale * 1.3 * height * x / (8 - z),
    y: height / 2 + scale * 1.3 * height * y / (8 - z),
  });
  const v = new Float32Array(joins.length * 2 * sectors * 12);
  const bands = joins.map(({ over, depth, az, port }, i) => {
    const dir = [Math.sin(az), 0, Math.cos(az)], base = i * 2 * sectors;
    for (let k = 0; k < 2; k++) for (let j = 0; j < sectors; j++) {
      const u = 2 * Math.PI * j / sectors, a = angle + (1 - k) * over;
      const x = Math.cos(u) * Math.sin(a), y = Math.sin(u) * Math.sin(a), z = Math.cos(a);
      v.set([depth * (x * dir[2] + z * dir[0]), depth * y, depth * (z * dir[2] - x * dir[0])], 12 * (base + k * sectors + j));
    }
    return { base, sectors, dir, cos: Math.cos(angle), c, R: 1, port };
  });
  return cutBandStats(bands, v, mesh, eye, project, width, height, device.dpr, () => blocked);
}

test('the overlaid neck crosses the ball repeatedly at two visible joins of the split handle', () => {
  const stats = sample({ bands: 2 });
  assert.equal(stats.checked, 2);
  assert.equal(stats.jagged, 2);
  assert.equal(stats.jaggedEnds, 2);
  assert.ok(stats.maxPx > 0.25 && stats.maxPx < 2);
  // Opposite facing joins as on o**. In this centered synthetic camera
  // the more oblique edge falls under half a device pixel until zoomed.
  assert.equal(sample({ az: 1.23 }).jagged, 1);
  assert.equal(sample({ az: 1.91 }).jagged, 0);
  assert.equal(sample({ az: 1.91, scale: 1.8 }).jagged, 1);
  for (const device of pick('laptop,ipad-chrome,pixel-10')) {
    const tilted = sample({ device, az: 1.1 });
    assert.equal(tilted.jagged, 1, device.id);
    assert.ok(tilted.maxPx > 0);
  }
});

test('a constant depth order, fine subdivision, no overlap and subpixel joins are quiet', () => {
  for (const opts of [{ depth: 0.995 }, { depth: 1.005 }, { sectors: 192 }, { over: 0 }, { scale: 0.05 }]) {
    assert.equal(sample(opts)?.jagged ?? 0, 0, JSON.stringify(opts));
  }
});

test('visible seated handle ends and other highlighted joins have separate counts', () => {
  for (const device of pick('laptop,ipad-chrome,pixel-10')) {
    const stats = sample({ device, bands: 3, depth: 0.9982, over: 0.008, az: 1.1 });
    assert.deepEqual(stats, { checked: 3, jagged: 0, handleEnds: 2, jaggedEnds: 0, maxPx: 0 });
  }
});

test('unselected, clipped, back-facing, unresolved and covered joins are absent', () => {
  for (const depth of [1, 0.9982]) for (const opts of [{ bands: 0 }, { origin: 2 }, { az: Math.PI },
    { blocked: true }, { scale: 0.05 }]) assert.equal(sample({ ...opts, depth }), null);
});

test('o** Cut reports the jagged handle ends both with and without an unrelated pop', () => {
  const view = { sig: 'o**', print: 'chain', chart: 'disc', mode: 'surface', decomposing: true,
    url: '#k=o**&print=chain&s=aA&tab=surface' };
  const note = { category: 'visual', symptoms: ['cut-band'], text: 'The highlighted handle has a jagged inner edge.' };
  const crossing = { depth: 1, over: 0.006, az: 0 }, seated = { depth: 0.9982, over: 0.008, az: 1.1 };
  const pair = (shape, port) => [{ ...shape, port }, { ...shape, port }];
  // The same two bad joins produce different evidence for a handle complaint.
  // A hidden mesh supplies no measurement, even if its geometry would trip the detector.
  const cases = [
    { ends: crossing, others: seated, jagged: 2, jaggedEnds: 2 },
    { ends: seated, others: crossing, jagged: 2, jaggedEnds: 0 },
    { ends: seated, others: seated, jagged: 0, jaggedEnds: 0 },
    { ends: crossing, others: seated, blocked: true },
  ];
  for (const { ends, others, blocked, jagged, jaggedEnds } of cases) {
    const stats = sampleJoins([...pair(ends, true), ...pair(others, false)], { blocked });
    if (blocked) assert.equal(stats, null);
    else assert.deepEqual([stats.checked, stats.jagged, stats.handleEnds, stats.jaggedEnds], [4, jagged, 2, jaggedEnds]);
    const report = withPop => reportDetector(view, ({ tracker, tick }) => {
      tick(250);
      tracker.observeCutBands(stats);
      if (withPop) tracker.noteTransition('render-res', { t: tick(1), abrupt: true });
    }, { frames: 15, action: 'cut' });
    const { entry, full, compact, alerts } = report(false);
    assert.deepEqual([entry.skips, entry.pops, alerts.checked], [0, 0, 1]);
    const cuts = alerts.groups.filter(g => g.label === 'Jagged cut');
    assert.equal(cuts.length, jagged ? 1 : 0);
    const mixed = report(true);
    assert.deepEqual([mixed.entry.skips, mixed.entry.pops, mixed.alerts.checked], [0, 1, 0]);
    assert.equal(mixed.alerts.groups.length, 0);
    const flagged = (mixed.alerts.withCounters?.groups ?? []).filter(g => g.label === 'Jagged cut').flatMap(g => g.rows);
    assert.deepEqual(flagged.map(r => [r.id, r.skips, r.pops]), jagged ? [[mixed.full.id, 0, 1]] : []);
    if (jagged) {
      assert.equal(cuts[0].alert, true);
      assert.match(cuts[0].rows[0].detail, new RegExp(`2/4 checked .*handle ends ${jaggedEnds}/2`));
      assert.equal(flagged[0].detail, cuts[0].rows[0].detail);
    }
    for (const row of [full, compact]) {
      assert.deepEqual(row.cutBands ?? null, stats);
      assert.equal(row.anom.includes('cut-band-jagged'), jagged > 0);
      const reading = returnMeasurement(note, view, [row]);
      assert.equal(reading.episodeId, blocked ? null : row.id);
      if (!blocked) assert.match(reading.detail, new RegExp(`handle ends ${jaggedEnds}/2`));
      assert.equal(returnMeasurement(note, { url: '#k=o**&s=bB' }, [row]).episodeId, null);
    }
  }
});

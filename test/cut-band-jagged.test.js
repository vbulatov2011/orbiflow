// n-1214-131537. Sweep the inner edge of every highlighted ball/neck
// join, including ports, over view angle, size, clipping and occlusion.
// The inked waist and unselected cuffs are not ball/neck overlaps.
import test from 'node:test';
import assert from 'node:assert/strict';
import { pick } from '../tools/lib/devices.mjs';
import { icosphere } from '../src/gl3-mesh.js';
import { cutBandStats } from '../src/cut-band-jagged.js';

const ico = icosphere(4);
const laptop = pick('laptop')[0];
const angle = 0.72479;
function sample({ sectors = 48, over = 0.006, depth = 1, az = 0, device = laptop, scale = 1,
  origin = 0.5, blocked = false, bands = 1, mesh = ico } = {}) {
  const { width, height } = device.viewport;
  const eye = [0, 0, 8], c = [0, 0, 0], dir = [Math.sin(az), 0, Math.cos(az)];
  const project = ([x, y, z]) => ({
    x: width * origin + scale * 1.3 * height * x / (8 - z),
    y: height / 2 + scale * 1.3 * height * y / (8 - z),
  });
  const v = new Float32Array(2 * sectors * 12);
  for (let k = 0; k < 2; k++) for (let j = 0; j < sectors; j++) {
    const u = 2 * Math.PI * j / sectors, a = angle + (1 - k) * over;
    const x = Math.cos(u) * Math.sin(a), y = Math.sin(u) * Math.sin(a), z = Math.cos(a);
    v.set([depth * (x * dir[2] + z * dir[0]), depth * y, depth * (z * dir[2] - x * dir[0])], 12 * (k * sectors + j));
  }
  return cutBandStats(Array.from({ length: bands }, (_, i) => ({ base: 0, sectors, dir, cos: Math.cos(angle), c, R: 1, port: i < 2 })),
    v, mesh, eye, project, width, height, device.dpr, () => blocked);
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

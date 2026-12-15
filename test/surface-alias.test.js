// n-1214-131207. A row of visible gaps synchronized to the shutter's
// projected upper edge. Include the same motion with a continuous sweep.
import test from 'node:test';
import assert from 'node:assert/strict';
import { pick } from '../tools/lib/devices.mjs';
import { createSurfaceAliasProbe, upperTrack, surfaceAliasRisk } from '../src/surface-alias.js';

function fixture({ device = 'laptop', scale = 2, angle = 0, pitch = 14, moments = 6, depth = 0, lift = 0 } = {}) {
  const { viewport } = pick(device)[0], W = viewport.width * scale, H = viewport.height * scale;
  const vertices = new Float32Array(24);
  vertices.set([0, 0.3, 0, 1, 0, 0], 12);
  const matrix = t => {
    const d = (t - 0.5) * moments * scale * pitch;
    return [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0,
      2 * d * Math.cos(angle) / W, 2 * d * Math.sin(angle) / H + lift, depth, 1];
  };
  return upperTrack(vertices, 2, Array.from({ length: moments }, (_, i) => matrix((i + 0.5) / moments)), moments, W, H, scale);
}

// Each tooth covers 30/255 of a contrasting colour. The gaps are sky.
function picture(track, { peaks = 6, fill = 0, alpha = 30, gap = false, invisible = false } = {}) {
  const { w, h, path, left, low } = track;
  const bytes = new Uint8Array(w * h * 4).fill(fill);
  for (let j = gap ? 1 : 0; j < 2 * peaks && j < path.length; j += 2) {
    const x = Math.floor(path[j].x) - left, y = Math.floor(path[j].y) - low;
    for (let u = x - 1; u <= x + 1; u++) for (let v = y - 1; v <= y + 1; v++) {
      bytes.set(invisible ? [alpha, alpha, alpha, alpha] : [alpha, alpha / 2, 0, alpha], (v * w + u) * 4);
    }
  }
  return bytes;
}

test('only gaps in phase with the actual shutter give a Surface alias risk', () => {
  for (const device of ['laptop', 'ipad-chrome', 'pixel-10']) for (const scale of [1, 2]) {
    for (const angle of [0, 0.8, Math.PI / 2, Math.PI]) for (const moments of [4, 5, 6]) {
      const track = fixture({ device, scale, angle, moments });
      for (const dark of [false, true]) {
        const r = surfaceAliasRisk(picture(track), track, dark);
        assert.equal(r.aliasTeeth, moments);
        assert.equal(r.aliasPeriodPx, 14);
        assert.ok(r.aliasContrast >= 25);
      }
    }
  }
});

test('sky, few teeth, continuous edges, opaque patterns, faint and out-of-phase copies are quiet', () => {
  const track = fixture();
  for (const options of [{ peaks: 0 }, { peaks: 3 }, { gap: true }, { fill: 255 }, { fill: 30 }, { alpha: 3 }, { invisible: true }]) {
    assert.equal(surfaceAliasRisk(picture(track, options), track, false), null);
  }
  for (const options of [{ moments: 1 }, { moments: 3 }, { pitch: 0 }, { pitch: 3 }, { depth: 2 }, { lift: 2 }]) {
    assert.equal(fixture(options), null);
  }
  const fast = fixture({ pitch: 45, angle: Math.PI / 4 });
  assert.ok(fast.path.length >= 7 && fast.path.length < 11);
  assert.ok(fast.w * fast.h <= 256 * 192);
});

test('one fenced crop at a time, no synchronous fallback, stale and unavailable readings discarded', t => {
  const pending = [], previous = globalThis.requestAnimationFrame;
  globalThis.requestAnimationFrame = f => pending.push(f);
  t.after(() => { if (previous) globalThis.requestAnimationFrame = previous; else delete globalThis.requestAnimationFrame; });
  let bound = 'prior', status = 1, reads = 0, crops = 0, live = true, reports = 0;
  const track = fixture(), pixels = picture(track);
  const gl = {
    TIMEOUT_EXPIRED: 1, CONDITION_SATISFIED: 2, ALREADY_SIGNALED: 3,
    isContextLost: () => false, createBuffer: () => 'crop', fenceSync: () => true,
    getParameter: () => bound, bindBuffer: (_, b) => { bound = b; }, bufferData() {},
    readPixels(...args) { assert.equal(bound, 'crop'); assert.equal(args[6], 0); crops++; },
    getBufferSubData(_, offset, bytes) { assert.equal(bound, 'crop'); reads++; bytes.set(pixels); },
    clientWaitSync(_, flags, timeout) { assert.equal(timeout, 0); return status; },
    deleteSync() {}, deleteBuffer() {},
  };
  const probe = createSurfaceAliasProbe(gl);
  const ask = time => probe.sample(time, track, false, () => live, () => reports++);
  assert.ok(ask(0));
  assert.equal(bound, 'prior');
  pending.shift()();
  assert.equal(reads, 0);
  assert.equal(ask(400), false);
  status = 2;
  pending.shift()();
  assert.equal(reports, 1);
  assert.equal(reads, 1);
  assert.equal(bound, 'prior');
  assert.equal(ask(300), false);
  assert.ok(ask(500));
  live = false;
  pending.shift()();
  live = true;
  // A signalled crop with no teeth is still a completed measurement.
  pixels.fill(0);
  let result;
  assert.ok(probe.sample(1000, track, false, () => live, risk => { result = risk; }));
  assert.equal(result, undefined);
  pending.shift()();
  assert.equal(result, null);
  status = -1; // WAIT_FAILED
  assert.ok(ask(1500));
  pending.shift()();
  gl.fenceSync = null;
  assert.equal(ask(2000), false);
  assert.equal(reports, 1);
  assert.equal(crops, 4);
  assert.equal(reads, 2);
});

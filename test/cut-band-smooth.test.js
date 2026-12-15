// n-1214-131537. Every ball/end join (necks, ports, mirrors, crowns, spikes,
// cusp horns, crosscaps) seats its overlap skirt strictly behind the convex
// icosphere faces so polygonal sector chords never alternate in front of and
// behind the ball mesh along a highlighted yellow band.
import test from 'node:test';
import assert from 'node:assert/strict';
import { pick } from '../tools/lib/devices.mjs';
import { icosphere, ballFootScale, BALL_FOOT_OVER, crosscapPoint, buildExtendedMesh } from '../src/gl3-mesh.js';
import { cutBandStats } from '../src/cut-band-jagged.js';

function icosphereFaceRadiusBounds(mesh) {
  const { pos: p, idx } = mesh;
  let minR = Infinity, maxR = 0;
  for (let i = 0; i < idx.length; i += 3) {
    const a = idx[i] * 3, b = idx[i + 1] * 3, c = idx[i + 2] * 3;
    const ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2];
    const vx = p[c] - p[a], vy = p[c + 1] - p[a + 1], vz = p[c + 2] - p[a + 2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const len = Math.hypot(nx, ny, nz);
    const d = Math.abs(nx * p[a] + ny * p[a + 1] + nz * p[a + 2]) / len;
    if (d < minR) minR = d;
    if (d > maxR) maxR = d;
  }
  return { minR, maxR };
}

function syntheticBand({ depth, sectors = 48, over = BALL_FOOT_OVER, az = 0, device = pick('laptop')[0], scale = 1, mesh }) {
  const { width, height } = device.viewport;
  const eye = [0, 0, 8], c = [0, 0, 0], dir = [Math.sin(az), 0, Math.cos(az)], angle = 0.72479;
  const project = ([x, y, z]) => ({
    x: width * 0.5 + scale * 1.3 * height * x / (8 - z),
    y: height / 2 + scale * 1.3 * height * y / (8 - z),
  });
  const v = new Float32Array(2 * sectors * 12);
  for (let k = 0; k < 2; k++) for (let j = 0; j < sectors; j++) {
    const u = 2 * Math.PI * j / sectors, a = angle + (1 - k) * over;
    const x = Math.cos(u) * Math.sin(a), y = Math.sin(u) * Math.sin(a), z = Math.cos(a);
    v.set([depth * (x * dir[2] + z * dir[0]), depth * y, depth * (z * dir[2] - x * dir[0])], 12 * (k * sectors + j));
  }
  return cutBandStats(
    [{ base: 0, sectors, dir, cos: Math.cos(angle), c, R: 1 }],
    v, mesh, eye, project, width, height, device.dpr, () => false,
  );
}

test('ballFootScale sits strictly inside icosphere(4) and icosphere(3) minimum face radii with depth margin', () => {
  const fine = icosphereFaceRadiusBounds(icosphere(4));
  const coarse = icosphereFaceRadiusBounds(icosphere(3));
  const sFine = ballFootScale(false);
  const sCoarse = ballFootScale(true);

  assert.ok(sFine < fine.minR - 0.0005, `settled foot ${sFine} must sit >5e-4 behind icosphere(4) min face ${fine.minR}`);
  assert.ok(sFine > 0.997, `settled foot ${sFine} must stay close enough to R to avoid a visible step`);
  assert.ok(sCoarse < coarse.minR - 0.0005, `coarse foot ${sCoarse} must sit >5e-4 behind icosphere(3) min face ${coarse.minR}`);
  assert.ok(sCoarse > 0.993, `coarse foot ${sCoarse} must stay close enough to R to avoid a visible step`);

  // Overlap skirt must span past sector chord sagitta and cover grazing angles (>75 deg) without cracking.
  for (const thB of [0.18, 0.4, 0.72, 1.05, 1.25]) {
    const chordMidAngle = Math.atan(Math.tan(thB + BALL_FOOT_OVER) * Math.cos(Math.PI / 48));
    assert.ok(chordMidAngle > thB + 0.004, `overlap chord midpoint at thB=${thB} stays well past hole rim`);
  }
  const grazingDeg = Math.atan2(BALL_FOOT_OVER, 1 - sFine) * 180 / Math.PI;
  assert.ok(grazingDeg > 75, `settled overlap grazing coverage ${grazingDeg.toFixed(1)} deg must exceed 75 deg`);
});

test('ballFootScale silences cutBandStats across devices, angles, zooms, and mesh LODs', () => {
  const ico4 = icosphere(4), ico3 = icosphere(3);
  // Sanity: unseated depth=1 reproduces the sawtooth teeth on all three devices.
  for (const device of pick('laptop,ipad-chrome,pixel-10')) {
    assert.equal(syntheticBand({ depth: 1, az: 1.1, device, mesh: ico4 })?.jagged, 1, `unseated ${device.id}`);
  }
  // Seated at ballFootScale: zero jagged bands across all devices, angles, zooms, and both LODs.
  for (const [coarse, mesh, sectors] of [[false, ico4, 48], [true, ico3, 32]]) {
    const depth = ballFootScale(coarse);
    const over = coarse ? BALL_FOOT_OVER * 1.75 : BALL_FOOT_OVER;
    for (const device of pick('laptop,ipad-chrome,pixel-10')) {
      for (const az of [0, 0.5, 1.1, 1.23, 1.91]) {
        for (const scale of [1, 1.8, 2.5, 4]) {
          const stats = syntheticBand({ depth, sectors, over, az, device, scale, mesh });
          assert.equal(stats?.jagged ?? 0, 0, `${coarse ? 'coarse' : 'fine'} ${device.id} az=${az} scale=${scale}`);
        }
      }
    }
  }
});

test('emitCrosscap seats its foot and overlap skirt inside icosphere(4) while leaving crosscapPoint untouched for Unfold', () => {
  const ico4Min = icosphereFaceRadiusBounds(icosphere(4)).minR;
  const piece = {
    id: 'p0',
    shape: 'ball',
    c: [0.3, -0.2, 0.1],
    R: 1.15,
    ends: [{
      kind: 'cross',
      key: 'x0',
      dir: [0, 1, 0],
      front: [0, 0, 1],
      thB: 0.62,
      H: 0.65,
      k: 0.22,
      rc: 1.15 * Math.sin(0.62),
    }],
  };
  // crosscapPoint itself stays on the exact sphere R at t = 1 (Unfold contract).
  const posAt = crosscapPoint(piece, piece.ends[0]);
  for (let j = 0; j < 12; j++) {
    const pt = posAt(1, (2 * Math.PI * j) / 12);
    const r = Math.hypot(pt[0] - piece.c[0], pt[1] - piece.c[1], pt[2] - piece.c[2]);
    assert.ok(Math.abs(r - piece.R) < 1e-9, `crosscapPoint(1) radius ${r} must equal exact R=${piece.R}`);
  }
  // Emitted Surface mesh seats the foot (row M) and overlap skirt (row M+1) strictly inside icosphere(4).
  const built = buildExtendedMesh({ pieces: [piece] }, { selected: new Set(['x0']) });
  const M = 18, N = 48;
  const targetR = piece.R * ballFootScale(false);
  for (const row of [M, M + 1]) {
    for (let j = 0; j < N; j++) {
      const o = 12 * (row * N + j);
      const r = Math.hypot(built.verts[o] - piece.c[0], built.verts[o + 1] - piece.c[1], built.verts[o + 2] - piece.c[2]);
      assert.ok(Math.abs(r - targetR) < 1e-4, `crosscap row ${row} col ${j} radius ${r} should match ${targetR}`);
      assert.ok(r < piece.R * ico4Min - 0.0005, `crosscap row ${row} col ${j} radius ${r} must sit inside icosphere(4)`);
    }
  }
});

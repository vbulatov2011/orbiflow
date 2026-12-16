import test from 'node:test';
import assert from 'node:assert/strict';

import { isOpenCenteredView, openCanvasBounds } from '../src/open-space.js';
import { chartGeom, chartGeomAt } from '../src/chart.js';
import { sphereChartGeom } from '../src/sphere-chart.js';
import { euclidChartGeom } from '../src/euclid-chart.js';

test('isOpenCenteredView keeps unbounded infinite-plane views full-window and centers round/bounded views', () => {
  // Hyperbolic
  assert.equal(isOpenCenteredView({ kind: 'H', chart: 'disc' }), true);
  assert.equal(isOpenCenteredView({ kind: 'H', chart: 'klein' }), true);
  assert.equal(isOpenCenteredView({ kind: 'H', chart: 'uhp' }), false);

  // Spherical
  assert.equal(isOpenCenteredView({ kind: 'S', sphereChart: 'globe' }), true);
  assert.equal(isOpenCenteredView({ kind: 'S', sphereChart: 'projdisc' }), true);
  assert.equal(isOpenCenteredView({ kind: 'S', sphereChart: 'lambert' }), true);
  assert.equal(isOpenCenteredView({ kind: 'S', sphereChart: 'stereo' }), false);
  assert.equal(isOpenCenteredView({ kind: 'S', sphereChart: 'peirce' }), false);

  // Euclidean & rosettes
  assert.equal(isOpenCenteredView({ kind: 'E', euclidChart: 'plane', euclidSubtype: 'wallpaper', whole: 0 }), false);
  assert.equal(isOpenCenteredView({ kind: 'E', euclidChart: 'plane', euclidSubtype: 'frieze', whole: 0 }), false);
  assert.equal(isOpenCenteredView({ kind: 'E', euclidChart: 'plane', euclidSubtype: 'rosette', cover: 2.88 }), true);
  assert.equal(isOpenCenteredView({ kind: 'E', euclidChart: 'plane', whole: 5 }), true);
  assert.equal(isOpenCenteredView({ kind: 'E', euclidChart: 'proj', whole: 0 }), true);
  assert.equal(isOpenCenteredView({ kind: 'E', euclidChart: 'riemann', whole: 0 }), true);
  assert.equal(isOpenCenteredView({ kind: 'E', euclidChart: 'ring', whole: 0 }), true);

  // Bad orbifolds
  assert.equal(isOpenCenteredView({ kind: 'B', chart: 'disc' }), true);
});

test('chartGeom, sphereChartGeom, euclidChartGeom, and chartGeomAt respect fitW on bounded charts only', () => {
  const W = 1114, H = 883, fitW = 814;

  // Hyperbolic disc/klein center at fitW/2 with Rpx from min(fitW, H); UHP ignores fitW
  const gDisc = chartGeom('disc', W, H, 0, 1, fitW);
  assert.equal(gDisc.cx, fitW / 2);
  assert.equal(gDisc.cy, H / 2);
  assert.ok(Math.abs(gDisc.Rpx - 0.47 * Math.min(fitW, H)) < 1e-6);

  const gKlein = chartGeom('klein', W, H, 0, 1, fitW);
  assert.equal(gKlein.cx, fitW / 2);
  assert.ok(Math.abs(gKlein.Rpx - 0.47 * Math.min(fitW, H)) < 1e-6);

  const gUhp = chartGeom('uhp', W, H, 0, 1, fitW);
  assert.equal(gUhp.cx, W / 2);

  // Spherical globe/projdisc/lambert center at fitW/2; stereo/peirce stay at W/2
  for (const c of ['globe', 'projdisc', 'lambert']) {
    const sg = sphereChartGeom(c, W, H, null, 1, fitW);
    assert.equal(sg.cx, fitW / 2, c);
    assert.ok(Math.abs(sg.Rpx - 0.47 * Math.min(fitW, H)) < 1e-6, c);
  }
  for (const c of ['stereo', 'peirce']) {
    const sg = sphereChartGeom(c, W, H, null, 1, fitW);
    assert.equal(sg.cx, W / 2, c);
  }

  // Euclidean proj/riemann/ring and bounded rosettes center at fitW/2; infinite wallpaper/frieze plane stays at W/2
  for (const [c, subtype] of [['proj', 'wallpaper'], ['riemann', 'wallpaper'], ['ring', 'frieze']]) {
    const eg = euclidChartGeom(c, W, H, { subtype, fitW });
    assert.equal(eg.cx, fitW / 2, c);
    assert.ok(Math.abs(eg.Rpx - 0.47 * Math.min(fitW, H)) < 1e-6, c);
  }
  const egWall = euclidChartGeom('plane', W, H, { subtype: 'wallpaper', fitW });
  assert.equal(egWall.cx, W / 2);
  const egFrieze = euclidChartGeom('plane', W, H, { subtype: 'frieze', fitW });
  assert.equal(egFrieze.cx, W / 2);
  const egRosette = euclidChartGeom('plane', W, H, { subtype: 'rosette', fitW });
  assert.equal(egRosette.cx, fitW / 2);

  // chartGeomAt preserves explicit cx/Rpx overrides without mutating RpxBase
  const ga = chartGeomAt('disc', W, H, 0, 407, 441.5, 382, 2);
  assert.equal(ga.cx, 407);
  assert.equal(ga.cy, 441.5);
  assert.equal(ga.Rpx, 382);
  assert.equal(ga.zoom, 2);
});

test('openCanvasBounds falls back to full width outside a DOM bleed layout', () => {
  assert.deepEqual(openCanvasBounds(null, 1376, 894), { openW: 1376, cx: 688, shiftX: 0 });
});

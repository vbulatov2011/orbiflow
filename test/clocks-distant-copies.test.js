// n-1214-091733 and n-1214-091808. Repeatedly cross the walls of a
// large tile, both at the recorded oooo views and on neighbouring surfaces.
import test from 'node:test';
import assert from 'node:assert/strict';
import { pick } from '../tools/lib/devices.mjs';
import { decode, shift, settle } from '../src/model.js';
import { baseFluidDomain } from '../src/fluid-domain.js';
import { scrollToPiece } from '../src/scroll-frame.js';
import { rot, tx, mul } from '../src/hyp.js';
import { chartGeom, project, unproject } from '../src/chart.js';
import { createClocksView } from '../src/clocks-view.js';

const poses = ['3_-0.8243916748_0.7416255448_-2.9318342775', '3_-1.3047539181_0.5898369554_-2.5424026897',
  '3_-0.6418010973_0.4873947547_-3.0970483717'].map(v =>
  'k=oooo&p=aAe.bBf.cCg.dDh.efi.igh&c=2_0_1_o0/2_0_2_o1/2_0_3_o2/2_0_4_o3/3.6_0_0/3.6_0_0/3.6_0_0/3.6_0_0/3.6_0_0&v=' + v);

function checkWalk(hash, { chart = 'disc', zoom = 1, device = 'ipad-chrome', angle = 0, steps = 120, distance = 0.012 } = {}) {
  const m = decode(hash), base = baseFluidDomain(m), { viewport } = pick(device)[0];
  const { width, height } = viewport, G = chartGeom(chart, width, height, 0, zoom);
  const disc = {
    chart, zoom, rect: () => viewport, hypGeom: () => G, toScreen: p => project(G, p),
    toPoint: (x, y) => unproject(G, x, y), unitAt: p => 1 / project(G, p)[2],
  };
  const ctx = { setTransform() {}, clearRect() {}, beginPath() {}, fill() {}, moveTo() {}, lineTo() {}, bezierCurveTo() {} };
  let travel = rot(0), walks = 0, checked = 0;
  const events = [];
  let comparisons = 0;
  const view = createClocksView({
    canvas: { getContext: () => ctx }, getModel: () => m, getBase: () => base, getPlan: () => null,
    getDisc: () => disc, foldedToPiece: scrollToPiece, cameraTravel: () => travel,
    cameraMark: () => { walks++; const M = travel; travel = rot(0); return { M, serial: 1 }; },
    pop: event => events.push(event),
    copyCheck: aligned => { assert.ok(aligned, hash); comparisons++; },
  });
  const step = mul(mul(rot(angle), tx(distance / zoom)), rot(-angle));
  view.setOn(true, true);
  for (let i = 0; i <= steps; i++) {
    if (i) { shift(m, step); settle(m); travel = mul(step, travel); }
    view.sync();
    if (walks === checked) continue;
    checked = walks;
    const label = [hash, chart, zoom, i].join(' ');
    assert.equal(events.length, 0, label);
    assert.equal(view.state(0).lost, 0, label);
    if (chart === 'klein') continue;
    // Independent of the pop meter: two distinct centres have at least
    // twice their room between them, and a scroll reaches at most three
    // times its room. In the conformal charts the screen gap at distance
    // d is 2 sqrt(scaleA scaleB) sinh(d/2). Even 0.6 leaves rounding room.
    const at = view.state(2400).at.filter(v => v.px >= 12 && v.x > 0 && v.x < width && v.y > 0 && v.y < height);
    for (let a = 0; a < at.length; a++) for (let b = 0; b < a; b++) {
      const p = at[a], q = at[b];
      assert.ok(Math.hypot(p.x - q.x, p.y - q.y) > 0.6 * Math.sqrt(p.px * q.px), label + ' overlapping copies');
    }
  }
  assert.ok(walks > 1, hash + ' did not cross a walk boundary');
  // At 32× a valid view between two scrolls may show only the ground.
  if (walks > 1) assert.ok(comparisons > 0, hash);
  if (zoom === 1) assert.ok(view.state(0).copies > 0, hash);
}

test('a small movement at each reported four-handle pose keeps just one copy of every visible Scroll', () => {
  for (const hash of poses) {
    checkWalk(hash);
    checkWalk(hash, { chart: 'uhp', angle: 0.35, steps: 90, distance: 0.015 });
    checkWalk(hash, { chart: 'klein', angle: 0.35, steps: 90, distance: 0.015 });
  }
});

test('long walks and high zoom preserve the copies on large and small tiles', () => {
  for (const hash of poses) checkWalk(hash, { angle: 0.35, steps: 480, distance: 0.04 });
  for (const hash of ['k=oooo', 'k=ooo', 'k=oo', 'k=xxx', 'k=3333']) {
    checkWalk(hash, { angle: 0.219, steps: 240, distance: 0.038 });
    checkWalk(hash, { zoom: 32, angle: 0.77, steps: 60, distance: 0.045 });
  }
  checkWalk(poses[0], { angle: 2, device: 'pixel-10', distance: 0.024 });
});

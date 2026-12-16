import test from 'node:test';
import assert from 'node:assert/strict';
import { decode } from '../src/model.js';
import { chartGeom, defaultUhpAngle, unproject } from '../src/chart.js';
import { apply, toDisc } from '../src/hyp.js';
import { buildFluidDomain, foldPoint, picToDomMatrix, tcSigOf } from '../src/fluid-domain.js';
import { tcClear, tcParse, tcSet } from '../src/tc-store.js';
import { base } from '../src/plan-fluid.js';
import { pick } from '../tools/lib/devices.mjs';

const view = 'k=*iii&p=k0-k1-k2&c=&chart=uhp&print=jets&tc=p3.012.021.102_t2.0.0.1&v=0_-1.6072524974_3.2640773756_0.0013939535';
function scene(hash) {
  const model = decode(hash);
  const tc = new URLSearchParams(hash).get('tc');
  tcClear();
  if (tc) tcSet({ ...tcParse(tc), sig: tcSigOf(model) });
  try {
    const domain = buildFluidDomain(model);
    return { domain, M: picToDomMatrix(model, domain).M, angle: defaultUhpAngle(model) };
  } finally { tcClear(); }
}

// Compare a display fold with an unconstrained walk, including where the
// horizon and both sides meet. Stopping at the budget is only a miss if
// the point really samples different ink.
function coverage({ domain, M, angle }, device, periodOf = () => 0) {
  const { width, height } = device.viewport;
  const G = chartGeom('uhp', width, height, angle);
  const period = periodOf(domain, M, G);
  const limit = base({ isPhone: width < 600 }, {}, {}).MAX_FOLD_STEPS;
  let left = 0, right = 0, worst = 0, samples = 0;
  for (const fy of [0.05, 0.5, 0.85, 0.95, 0.99]) {
    const point = x => apply(M, unproject(G, x, fy * height).p);
    for (let i = -16; i <= 16; i++) {
      const x = G.cx + i * (width - 1) / 32;
      const ref = foldPoint(domain, point(x), 512);
      assert.ok(ref.steps < 512);
      const tx = period ? x - period * Math.round((x - G.cx) / period) : x;
      const actual = foldPoint(domain, point(tx), limit);
      const [a,b] = toDisc(ref.q), [c,d] = toDisc(actual.q);
      worst = Math.max(worst, actual.steps);
      samples++;
      if (Math.hypot(a - c, b - d) > 1e-5) {
        if (i < 0) left++; else right++;
      }
    }
  }
  return { left, right, samples, worst };
}

test('A deep UHP cusp exceeds the direct Jets wall budget at both edges', t => {
  const s = scene(view);
  for (const device of pick('laptop,laptop-frame,ipad-chrome,pixel-10')) {
    const { left, right, samples } = coverage(s, device);
    t.diagnostic(`${device.id} direct fold missed ${left} left and ${right} right of ${samples} probes`);
    assert.ok(left && right, device.id);
  }
});

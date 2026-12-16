import test from 'node:test';
import assert from 'node:assert/strict';
import { makeModel } from '../src/model.js';
import { lookOf } from '../src/page-address.js';
import { apply, inv, matDiff, mul, rot, tx, I3 } from '../src/hyp.js';
import { discView, printFrame, printedUnfold } from '../src/printed-unfold.js';
import { printedShape } from '../src/printed-shapes.js';
import { flatFit } from '../src/euclidean.js';
import { pick } from '../tools/lib/devices.mjs';

test('plain surfaces survive a saved link without changing the selected print or other figures', () => {
  for (const sig of ['o','oo','**','o2','oo2','ooo','*642','*x','o**','3333']) {
    const m = makeModel(sig), id = printedShape(m);
    const look = lookOf('tab=surface&print=jets&coat=plane&unf=0.5&sv='+id, m, {
      prints: ['jets'], flatChartOf: () => 'plane', eye0: {}, defaultTabOf: () => 'pattern',
    });
    assert.equal(look.unpainted, ['o','oo','**'].includes(sig), sig);
    assert.equal(look.sv, id);
    assert.equal(look.print, 'jets');
    assert.equal(look.unf, 0.5);
  }
});

test('the path back to the saved disc stays an isometry, including a pure rotation', () => {
  for (const V of [rot(2.7), mul(rot(-0.7), tx(3.2)), mul(tx(1.8), rot(1.2))]) {
    assert.ok(matDiff(discView(V, 0), I3) < 1e-10);
    for (const s of [0.01, 0.45, 0.99, 0.9999999999]) {
      const M = discView(V, s);
      assert.ok(matDiff(mul(inv(M), M), I3) < 1e-8);
      if (s > 0.999) assert.ok(matDiff(M,V) < 1e-6);
    }
  }
});

test('the final sheet keeps its scale and orientation on each screen, and returns to the saved camera', () => {
  const h = makeModel('oo'), e = makeModel('**');
  h.st.view = mul(rot(0.75), tx(1.3));
  const cell = { inverse: [0.5,0,0,-0.5] };
  const shapes = [printedUnfold(h), printedUnfold(e, cell)];
  for (const shape of shapes) for (const device of pick('pages')) {
    const { width, height } = device.viewport;
    const zoom = 1.25, cellScale = 0.8;
    const f = printFrame({ shape, t: 0, tile: 1, zoom, cellScale }, width, height);
    const px = shape.id === 'double' ? Math.min(width,height)*0.47 : flatFit(width,height,{cellScale});
    assert.ok(Math.abs(f.x*width - 2*zoom*px) < 1e-6);
    assert.ok(Math.abs(f.y*height - 2*zoom*px) < 1e-6);
    if (f.disc) assert.ok(matDiff(f.read,I3) < 1e-8);
    // CSS y points down. The inverse basis also reverses y, so both axes grow here.
    else assert.deepEqual(apply(f.read,[0.5,0.25,1]),[0.75,0.625,1]);
  }
});

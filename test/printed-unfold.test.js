import test from 'node:test';
import assert from 'node:assert/strict';
import { makeModel } from '../src/model.js';
import { lookOf } from '../src/page-address.js';
import { apply, inv, matDiff, mul, rot, tx, I3 } from '../src/hyp.js';
import { discView, printFrame, printedUnfold } from '../src/printed-unfold.js';
import { printedShape } from '../src/printed-shapes.js';
import { createPrintPass, emitPrintedHull, printedHullCamera } from '../src/gl3-printed.js';
import { axesOf, viewOf } from '../src/turn.js';
import { flatFit } from '../src/euclidean.js';
import { pick } from '../tools/lib/devices.mjs';

function colourAxes(frame, camera, width, height, openW = width) {
  let axes;
  const gl = new Proxy({
    uniformMatrix3fv(key, _, value) { if (key === 'axes') axes = value; },
  }, { get: (obj, key) => obj[key] ?? (() => {}) });
  createPrintPass(gl, { u: { uAxes: 'axes' } }, 0)(frame, camera, width, height, () => {}, openW);
  return axes;
}

test('folded motion triangles use the colour pass orientation, normals and index order', () => {
  for (const shape of [printedUnfold(makeModel('oo')), printedUnfold(makeModel('**'), { inverse: [0.5,0,0,-0.5] })]) {
    const mesh = shape.mesh.at(1);
    const { width, height } = pick('laptop')[0].viewport;
    const axes = colourAxes({ shape, t: 1, tile: 0, zoom: 1, cellScale: 1 }, { q: [0, 0, 0, 1] }, width, height);
    const base = 11;
    let vertex = 0, index = 0, worst = 0;
    function compare(v, src) {
      for (let k = 0; k < 3; ++k) {
        const expected = axes[k]*src[vertex] + axes[3+k]*src[vertex+1] + axes[6+k]*src[vertex+2];
        worst = Math.max(worst, Math.abs(v[k] - expected));
      }
    }
    emitPrintedHull({
      pn: () => base,
      room: (n, i) => { assert.equal(n*3, mesh.pos.length); assert.equal(i, mesh.tri.length); },
      put(p, n) { compare(p, mesh.pos); compare(n, mesh.norm); vertex += 3; },
      tri(a, b, c) { for (const i of [a,b,c]) assert.equal(i, base + mesh.tri[index++]); },
    }, shape);
    assert.equal(vertex, mesh.pos.length);
    assert.equal(index, mesh.tri.length);
    assert.ok(worst < 1e-6, shape.id + ' max transform error ' + worst);
  }
});

test('partly unfolded motion follows the printed vertices through alignment and flattening', () => {
  const { width, height } = pick('pixel-10')[0].viewport, openW = width * 0.8;
  const shapes = [printedUnfold(makeModel('oo')), printedUnfold(makeModel('**'), { inverse: [0.5,0,0,-0.5] })];
  const out = { VP: new Float32Array(16), r: new Float32Array(3), u: new Float32Array(3) };
  const clip = (m, p) => [0,1,2,3].map(i => m[i]*p[0] + m[i+4]*p[1] + m[i+8]*p[2] + m[i+12]);
  const dot = (a, b) => a[0]*b[0] + a[1]*b[1] + a[2]*b[2];
  for (const q of [viewOf(-0.404, 0.585, -0.029), viewOf(2.592, -0.557, 2.757)]) {
    const { r, u, e } = axesOf(q);
    const VP = [...[0,1,2].flatMap(i => [1.4*r[i], 0.9*u[i], -1.1*e[i], -e[i]]), 0.1, -0.2, 2.7, 3.2];
    const camera = { q, VP, r, u };
    for (const shape of shapes) for (const t of [0.9, 0.5, 0.2, 0.126]) {
      const frame = { shape, t, tile: 0, zoom: 1, cellScale: 1 };
      const f = printFrame(frame, width, height, openW);
      const axes = colourAxes(frame, camera, width, height, openW);
      const world = p => [0,1,2].map(i => axes[i]*p[0] + axes[i+3]*p[1] + axes[i+6]*p[2]);
      const { pos, norm } = shape.mesh.at(t);
      assert.equal(printedHullCamera(f, camera, out), out);
      for (const fraction of [0, 0.23, 0.51, 0.87]) {
        const i = 3 * Math.floor(fraction * pos.length / 3);
        const p = pos.subarray(i, i+3), n = norm.subarray(i, i+3);
        // PRINTED_VERTEX mixes in homogeneous clip space, before perspective division.
        const flat = [p[0]*f.x + f.shiftX, p[1]*f.y, 0, 1];
        const actual = clip(out.VP, p);
        clip(VP, world(p)).forEach((v, k) => {
          assert.ok(Math.abs(actual[k] - (v*(1-f.face) + flat[k]*f.face)) < 1e-6, shape.id + ' t=' + t + ' component ' + k);
        });
        for (const axis of ['r', 'u']) assert.ok(Math.abs(dot(out[axis], n) - dot(camera[axis], world(n))) < 1e-6);
      }
    }
  }
});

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

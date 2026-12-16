import test from 'node:test';
import assert from 'node:assert/strict';
import { rollFrame } from '../src/torus-unfold.js';
import { torusCell } from '../src/torus-print.js';
import { meshOf } from '../src/surface-mesh.js';
import { SHAPES, TORUS_R, TORUS_r } from '../src/surface-shapes.js';
import { makeModel } from '../src/model.js';
import { flatFit } from '../src/euclidean.js';
import { qrot, viewOf } from '../src/turn.js';
import { tcClear, tcParse, tcSet } from '../src/tc-store.js';
import { tcSigOf } from '../src/fluid-domain.js';
import { pick } from '../tools/lib/devices.mjs';

const close = (a,b) => assert.ok(Math.abs(a-b) < 1e-8, a+' != '+b);
const transform = (axes,p) => [0,1,2].map(i => p[0]*axes[i] + p[1]*axes[i+3] + p[2]*axes[i+6]);
const cam = { q: viewOf(-1.6, 0.6, 0.4), dist: 5, P: {5: 2.5} };

test('the first frame is the selected donut in the stage, with a straight cylinder between the two cuts', () => {
  const cell = torusCell(makeModel('o'), 'jets');
  const {width,height} = pick('pixel-10')[0].viewport;
  const at = (t) => rollFrame({ t, tile: 0, zoom: 1, cellScale: 1, cell }, cam, width, height);
  const start = at(1), mesh = meshOf(SHAPES.torus);
  close(start.bend, 1); close(start.curl, 1); close(start.shear, 0);
  close(start.major/start.minor, TORUS_R/TORUS_r);
  const scale = start.major/TORUS_R;
  for (const p of [[1,0,0],[0,1,0],[0,0,1]]) {
    const actual = transform(start.axes, p.map(x => x*scale));
    mesh.place(p).forEach((c,i) => close(c,actual[i]));
  }
  for (let k=0; k<=100; k++) {
    const f = at(k/100);
    assert.ok(f.major > 0 && f.minor > 0);
    assert.ok(f.bend === 0 || f.curl === 1);
    close(f.across,1); close(f.along,1);
  }
  close(at(0.5).bend,0); close(at(0.5).curl,1);
});

test('a full tiling projects the actual colour period at Pattern scale in either orientation and covers all four corners', () => {
  const model = makeModel('o');
  model.st.tw = 0.37;
  try {
    for (const assignment of [null,'c2.1.0','c2.0.1']) {
      if (assignment) tcSet({ ...tcParse(assignment), sig: tcSigOf(model) });
      for (const phi of [0,0.72,-2.2]) {
        const s = Math.sin(phi), c = Math.cos(phi);
        model.st.view = [c,-s,45,s,c,-10,0,0,1];
        const cell = torusCell(model,'jets');
        for (const {viewport: {width,height}} of pick('pages')) for (const zoom of [0.4,1,3]) {
          const f = rollFrame({ t:0, tile:1, cell, zoom, cellScale:1 },cam,width,height);
          const [ax,ay,bx,by] = cell.basis, [a,b,d,e] = cell.inverse;
          const px = flatFit(width,height)*zoom;
          for (const [u,v,x,y] of [[1,0,ax,ay],[0,1,bx,by]]) {
            const point = [0,-2*Math.PI*f.major*v,-2*Math.PI*f.minor*u-f.shear*v];
            const [X,Y,Z] = qrot(cam.q,transform(f.axes,point));
            close(Z,0);
            close(X*height*cam.P[5]/(2*cam.dist), x*px);
            close(-Y*height*cam.P[5]/(2*cam.dist), y*px);
          }
          for (const x of [-width,width]) for (const y of [-height,height]) {
            assert.ok(Math.abs(a*x+d*y) <= f.across*px + 1e-6);
            assert.ok(Math.abs(b*x+e*y) <= f.along*px + 1e-6);
          }
        }
      }
    }
  } finally { tcClear(); }
});

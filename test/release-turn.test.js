import test from 'node:test';
import assert from 'node:assert/strict';
import { createReleaseTurnMeter } from '../src/release-turn-meter.js';
import { readReleaseTurn } from '../src/release-turn.js';
import { genExp } from '../src/vendor/motion/motion-60hz.js';
import { chartGeom, unproject, project } from '../src/chart.js';
import { rodrigues } from '../src/gl-math.js';
import { pick } from '../tools/lib/devices.mjs';

const box = pick('laptop')[0].viewport;
const m = {kind: 'H', geo: {}, st: {}};
const G = chartGeom('disc', box.width, box.height);
const disc = {Rpx: () => G.Rpx, toPoint: (x,y) => unproject(G,x,y), toScreen: p => project(G,p)};
const pan = (br, k = 0) => ({H: genExp({br, bi: 0, k}, 1)});
const hand = (source = 'touch', seq = 1) => ({source, held:true, seq});
const coast = source => ({...hand(source), held:false});

test('a *642 disc pan can keep its direction at the center and turn sharply at the rim', () => {
  const meter = createReleaseTurnMeter();
  for (const source of ['touch','pen','mouse','pair']) {
    const frame = (t, phase, step) => meter.frame(t,phase,m,disc,'disc',box,step);
    frame(10, hand(source), pan(.02,.016));
    frame(20, coast(source), pan(.02));
    frame(30, coast(source), pan(-.02));
    const reading = readReleaseTurn(meter.snapshot());
    assert.equal(reading.source, source);
    assert.equal(reading.at, 'rim');
    assert.ok(reading.angleDeg > 100 && reading.angleDeg < 106);
    assert.equal(reading.flagged, 1);
    assert.equal(reading.samples, 1);
    meter.reset();
    assert.equal(meter.snapshot(), null);
  }
});

test('equal tangents on a curved track stay clear, and the worst complete transition wins', () => {
  const meter = createReleaseTurnMeter();
  for (const [a,b] of [[pan(.09,.07), pan(.04,.07*.04/.09)], [pan(.03),pan(-.04)]]) {
    meter.frame(10,hand(),m,disc,'disc',box,a);
    meter.frame(20,coast(),m,disc,'disc',box,b);
  }
  const r = readReleaseTurn(meter.snapshot());
  assert.equal(r.angleDeg, 180);
  assert.equal(r.samples, 2);
  assert.equal(r.flagged, 1);
});

test('wheel gaps within a stream are discarded, only the sustained filter tail is measured', () => {
  const meter = createReleaseTurnMeter(() => 180);
  const frame = (t,seq,x) => meter.frame(t,{...hand('wheel',seq),stream:1,until:t+250},m,disc,'disc',box,pan(x));
  frame(0,1,.02);
  frame(10,1,-.02);
  meter.idle(85);
  frame(120,2,.02);
  frame(130,2,.01);
  assert.equal(meter.snapshot(), null);
  meter.idle(390);
  const r = readReleaseTurn(meter.snapshot());
  assert.equal(r.source,'wheel');
  assert.equal(r.samples,1);
  assert.equal(r.flagged,0);
});

test('drop tiny steps, stale or changed cameras, unrelated inputs and interrupted episodes', () => {
  const meter = createReleaseTurnMeter();
  const start = () => meter.frame(0,hand(),m,disc,'disc',box,pan(.02));
  for (const args of [[110,coast(),m,disc,'disc',box,pan(.01)], [10,coast('pen'),m,disc,'disc',box,pan(.01)],
    [10,coast(),m,disc,'disc',box,pan(.000001)], [10,coast(),m,disc,'klein',box,pan(.01)],
    [10,coast(),{...m},disc,'disc',box,pan(.01)], [10,coast(),m,disc,'disc',{...box,width:1},pan(.01)]]) {
    start();
    meter.frame(...args);
    assert.equal(meter.snapshot(), null);
  }
  start();
  meter.reset();
  meter.frame(10,coast(),m,disc,'disc',box,pan(-.03));
  assert.equal(meter.snapshot(), null);
});

test('an unrestricted flat displacement and a globe rotation both register a reversal', () => {
  const flat = {euclidChart:'plane', toPoint:(x,y)=>({p:[x,y,1]}), toScreen:p=>p};
  const R = G.Rpx, x = box.width/2, y = box.height/2;
  const globe = {sphereChart:'globe', Rpx:()=>R, toPoint:(u,v)=>{
    const a=(u-x)/R, b=(y-v)/R;
    return {p:[a,b,Math.sqrt(1-a*a-b*b)]};
  },toScreen: p => [x+R*p[0], y-R*p[1]]};
  for (const [kind,d] of [['E',flat], ['S',globe]]) {
    const meter = createReleaseTurnMeter(), model = {kind,st:{}};
    for (const dir of [1,-1]) {
      model.st.view = rodrigues(0,dir > 0 ? .04 : 0,0);
      const fid = {E:[1,0,dir*8,0], prevSphereView:rodrigues(0,dir > 0 ? 0 : .04,0)};
      meter.frame(dir===1?0:10,dir===1?hand():coast(),model,d,kind,box,fid);
    }
    assert.equal(meter.snapshot().angleDeg,180);
  }
});

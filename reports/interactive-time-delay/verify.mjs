// Run from the repository root. Independent Coxeter constraints for *236.
// Report counterexamples separately so later versions can improve on these observations.
import assert from 'node:assert/strict';
import { makeModel } from '../../src/model.js';
import { baseFluidDomain, buildFluidDomain, tcSigOf } from '../../src/fluid-domain.js';
import { tcChecker, tcRows, tcGens } from '../../src/tc-kernel.js';
import { countOpen, offsetsFit, offsetsWith, mul3 } from '../../src/tc-group.js';
import { tcClear, tcSet, tcParse } from '../../src/tc-store.js';
import { createHoldGL } from '../../src/fluid-hold-gl.js';
import { createStrokeRound } from '../../src/stroke-round.js';
import { strokeEchoes } from '../../src/fluid-domain-splats.js';
import { buildJets, setJetLook, easeJets, jetPackets } from '../../src/jets.js';

const model = makeModel('*236'), base = baseFluidDomain(model);
const sig = tcSigOf(model), mirrors = tcGens(base).map(g => g.M);
const images = d => d.map(t => ({ p: [0], t }));
function order(M) {
  let P = [1,0,0,0,1,0,0,0,1];
  for (let n = 1; n <= 12; n++) {
    P = mul3(P, M);
    if (P.every((x,i) => Math.abs(x - +(i % 4 === 0)) < 1e-10)) return n;
  }
  return Infinity;
}
const orders = [[0,1],[0,2],[1,2]].map(([i,j]) => order(mul3(mirrors[i], mirrors[j])));
assert.deepEqual(orders, [6,3,2]);
assert.ok(mirrors.every(M => order(M) === 2));
console.log({sig, orders});
for (const set of [0,1]) {
  const rows = tcRows(base,set), check = tcChecker(base,set), k = 3 - set;
  let candidates = 0, accepted = 0, edits = 0;
  for (let m = 2; m <= 12; m++) {
    const valid = [];
    for (let j = 0; j < m**k; j++) {
      const d = Array.from({length:k}, (_,i) => Math.floor(j / m**i) % m);
      // Standard a,b,c or compact c,ab. The latter gives b = ab - a in additive notation.
      const [a,b,c] = set ? [d[0], (d[1] - d[0] + m) % m, d[0]] : d;
      const ok = [2*a, 2*b, 2*c, 6*(a+b), 3*(a+c), 2*(b+c)].every(x => x % m === 0);
      candidates++;
      assert.equal(offsetsFit(rows,d,m),ok);
      const got = check(images(d),m);
      assert.equal(got.ok,ok);
      if (ok) {
        assert.deepEqual(got.std.map(x => x.t),[a,b,c]);
        accepted++;
        valid.push(d);
      }
    }
    for (const d of valid) for (let i=0; i<k; i++) for (let t=0; t<m; t++) {
      const answer = offsetsWith(rows,d,m,i,t);
      const changes = v => v.reduce((n,x,j)=>n + +(x !== d[j]),0);
      const choices = valid.filter(v=>v[i]===t);
      if (!choices.length) assert.equal(answer,null);
      else {
        assert.ok(choices.some(v=>v.every((x,j)=>x===answer[j])));
        assert.equal(changes(answer),Math.min(...choices.map(changes)));
      }
      edits++;
    }
  }
  console.log({set, rows, candidates, accepted, edits});
}

// Compare actual jet packets at 60 phases, modulo translations and the zero-delay subgroup.
// Include direction, colour, radius and dye radius. Include emitted wells, exclude particle emission.
setJetLook('glow');
for (const bits of ['0.1.0','1.0.1','1.1.1']) {
  tcClear();
  tcSet({...tcParse('t2.' + bits), sig});
  const domain = buildFluidDomain(model), set = buildJets(model,domain);
  const {tc, syms} = domain, h = tc.hold;
  assert.equal(tc.N,2);
  assert.equal(h.part,3);
  easeJets(set,2);
  const near = x => Math.abs(x - Math.round(x)) < 1e-7;
  const mv = (A,[x,y]) => [A[0]*x+A[1]*y,A[2]*x+A[3]*y];
  const point = (g,u) => mv(g.M,u).map((x,i)=>x+g.t[i]);
  const dist = (a,b) => Math.max(...a.map((x,i)=>Math.abs(x-b[i])));
  const attrs = x => [...x.color,x.radius,x.dyeRadius];
  let worst = 0, comparisons = 0, wells = 0;
  const packets = t => jetPackets(set,t,1/60);
  for (let j=0;j<60;j++) {
    const t = 12 + j/10 + 0.003, now = packets(t), past = packets(t-3);
    assert.equal(now.length,past.length);
    for (const g of h.list) for (const pkt of now) {
      const target = point(g,pkt.uv), v = mv(g.A,pkt.v);
      let err = Infinity;
      for (const p of past) for (const s of syms) {
        if (!!pkt.inkOnly === !!p.inkOnly && point(s,p.uv).every((x,i)=>near(x-target[i]))) {
          err = Math.min(err,Math.max(dist(mv(s.A,p.v),v),dist(attrs(p),attrs(pkt))));
        }
      }
      worst = Math.max(worst,err);
      if (pkt.inkOnly) wells++; else comparisons++;
    }
  }
  const plan = strokeEchoes(domain,[{kind:'E',src:{p:[0.13,0.09],v:[0.32,-0.4]}}]);
  assert.deepEqual(plan.map(p=>p.wait),[3]);
  console.log({bits, jets:set.jets.length, wellChecks:wells, comparisons, worst, matrices:h.list.map(g=>g.M), shifts:h.list.map(g=>g.t)});
  assert.ok(comparisons && worst < 1e-8);
}
tcClear();

for (const n of [25,3001]) {
  const q = createStrokeRound();
  const hand = Array.from({length:n}, (_,i)=>({i}));
  q.add(hand,hand.map(s=>({wait:3,s})),0,6,1);
  const delivered = [0,1,2].map(i=>q.feed(3+i/60,()=>{},1/60));
  console.log({n, delivered, lost:q.stats().lost, going:q.stats().going});
}

// Exercise the real history code with a GL stub that records uniform values, not pixels.
const noop = () => {}, u = new Proxy({}, {get:(_,k)=>k});
let mix;
const gl = new Proxy({ uniform2f(key,a,b) { if(key==='uMixW0') mix = [a,b]; } },
  {get:(obj,k)=>obj[k] ?? noop});
const fbo = () => ({fbo:{},tex:{},attach:i=>i});
const ctl = createHoldGL({gl, program:()=>({prog:{},u}), createFbo:fbo});
const ctx = {SIM_RES:224, velFmt:{internal:1,format:2,type:3}, velFbo:{read:fbo(),write:fbo(),swap:noop},blit:noop};
const I = [1,0,0,1], plan = {part:3, key:'fixed',list:[{M:I,A:I,t:[0,0],parts:1}]};
const step = i => { ctl.setClock(i/60); return ctl.step(ctx,1/60,plan); };
let first;
for (let i=0;i<=300;i++) if(step(i)) first ??= i;
const before = ctl.stats();
ctl.setRate(0);
for (let i=301;i<900;i++) step(i);
const disabled = ctl.stats();
ctl.setRate(null);
const resumed = step(900);
console.log({first,slots:before.slots,shots:[before.shots,disabled.shots],resumed,mix});

// Separate generality limit. This checks algebraic availability, not renderability.
const oct = baseFluidDomain(makeModel('*33333333'));
const rows = tcRows(oct), d = Array(8).fill(1);
console.log({octagonFit:offsetsFit(rows,d,2), checked:tcChecker(oct,0)(images(d),2).ok,
  countOpen:countOpen(rows,8,2), firstEdit:offsetsWith(rows,Array(8).fill(0),2,0,1)});

import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import {
  isIdealPt, toDiscAny, pointTowardIdeal, footOnAny, domainAreaH, parabolicJumpDisc, maxCuspDepthDisc, psuFrameAny,
} from '../src/vendor/motion/ideal.js';

// What the Pattern pane (src/vendor/motion/pattern-ext.js, pattern-gl.js) asks of src/vendor/motion/ideal.js, held to
// the numbers it gave before the module lost what nothing reached (Sun 13 Dec 2026, the refactor's take-out lm-02).
// Nothing else imports the module, and no other test reaches it.
//
// The tiles of *2ii and 23i (each with corners at infinity) and their cusps, as ideal.js's own domainOfIdeal and
// analyseIdeal made them at commit 85bd60c, before those went. Orbiflow never hands the pane a cusp (pane.js refuses
// one), but these are the inputs the pane's ideal branches are written for.
const TILES = {
  '*2ii': {
    verts: [[-0.35355339059327334,-0.40089186286863626,1.1338934190276815],[0.9354143466934853,-0.35355339059327373,1],[-0.46770717334674244,0.8838834764831845,1]],
    at: [0.00009553364907178335,0.000029552020715387323,1.000000005],
    ideal: [false,true,true],
    angles: [1.5707963267948972,0,0],
    ideals: [{"cos":0.9354143466934853,"sin":-0.35355339059327373,"s":-1.5118578920369086,"absS":1.5118578920369086,"refX":-0.00006142447672168849},{"cos":-0.46770717334674244,"sin":0.8838834764831845,"s":-1.5118578920369086,"absS":1.5118578920369086,"refX":0.0000982604816114534}],
  },
  '23i': {
    verts: [[0.3535533905932737,-0.22116293423234562,1.0834726777719228],[-0.24473625259313972,0.9695896898516748,1],[-0.20412414523193134,-0.21281413268968702,1.0425720702853738],[-0.16315750172875995,-0.986600035287669,1]],
    at: [0.00009553364907178335,0.000029552020715387323,1.000000005],
    ideal: [false,true,false,true],
    angles: [2.0943951023931966,0,3.141592653589793,0],
    ideals: [{"cos":-0.24473625259313972,"sin":0.9695896898516748,"s":-0.8340576562282985,"absS":0.8340576562282985,"refX":0.00009986141802906049},{"cos":-0.16315750172876,"sin":-0.9866000352876689,"s":-1.2510864843424472,"absS":1.2510864843424472,"refX":-0.00008942786595125116}],
  },
};

/** Every number the live functions give over these inputs, as the bytes of its float64 (null, true, false marked). */
function outputs() {
  const h = crypto.createHash('sha256'), f = new Float64Array(1), b = new Uint8Array(f.buffer);
  const put = (x) => {
    if (x === null || x === undefined) { h.update('n'); return; }
    if (typeof x === 'boolean') { h.update(x ? 't' : 'f'); return; }
    if (typeof x === 'number') { f[0] = x; h.update(b); return; }
    if (Array.isArray(x)) { h.update('['); for (const y of x) put(y); h.update(']'); return; }
    h.update('{'); for (const k of Object.keys(x).sort()) { h.update(k); put(x[k]); } h.update('}');
  };
  let n = 0;
  const out = (x) => { n++; put(x); };
  for (const name of Object.keys(TILES)) {
    const T = TILES[name], D = { n: T.verts.length, verts: T.verts, at: T.at, ideal: T.ideal };
    // the area the pane's scale is set by: from the corners' angles, and from the corners themselves
    out(domainAreaH(D, { angles: T.angles }));
    out(domainAreaH(D));
    out(domainAreaH({ n: D.n, verts: D.verts, at: D.at }));
    // finite and ideal points: the corners, the middle, and points along the rays to the ideal corners
    const pts = [...T.verts, T.at, [0, 0, 1]];
    for (const v of T.verts) if (isIdealPt(v)) for (const d of [0, 0.5, 1.5, 3, 4.5, 10]) pts.push(pointTowardIdeal(T.at, v, d));
    for (const p of pts) { out(isIdealPt(p)); out(toDiscAny(p)); }
    for (const p of [T.at, [0, 0, 1], ...T.verts.filter((v) => !isIdealPt(v))]) {
      for (const a of T.verts) for (const c of T.verts) {
        if (a === c) continue;
        out(footOnAny(p, a, c));
        if (isIdealPt(c)) for (const d of [0.25, 2, 7]) out(pointTowardIdeal(p, c, d));
      }
    }
    for (const a of pts) for (const c of pts) if (a !== c && !(isIdealPt(a) && isIdealPt(c) && Math.abs(a[0] * c[1] - a[1] * c[0]) < 1e-9)) out(psuFrameAny(a, c));
    // the cusps: the depth and the jump at points of the disc, from the middle out to the rim and deep in each cusp
    const qs = [];
    for (let i = 0; i <= 40; i++) for (let k = 0; k < 48; k++) { const r = i === 40 ? 0.99999 : (i / 40) * 0.998, t = (k / 48) * 2 * Math.PI + 0.01 * i; qs.push([r * Math.cos(t), r * Math.sin(t)]); }
    for (const d of T.ideals) for (const e of [1e-1, 1e-2, 1e-3, 1e-4, 1e-6]) for (const off of [-0.3, -0.05, 0, 0.02, 0.4]) {
      const t = Math.atan2(d.sin, d.cos) + off * e * 10, r = 1 - e;
      qs.push([r * Math.cos(t), r * Math.sin(t)]);
    }
    qs.push([0, 0], [-0, 0]);
    // on the rim itself, away from the cusps and at them
    for (let k = 0; k < 16; k++) { const t = (k / 16) * 2 * Math.PI + 0.123; qs.push([Math.cos(t), Math.sin(t)]); }
    for (const d of T.ideals) qs.push([d.cos, d.sin], [d.cos * (1 - 1e-17), d.sin]);
    for (const q of qs) { out(maxCuspDepthDisc(T.ideals, q)); out(parabolicJumpDisc(T.ideals, q)); }
    out(maxCuspDepthDisc([], [0.1, 0.2])); out(parabolicJumpDisc([], [0.1, 0.2])); out(parabolicJumpDisc(null, [0.1, 0.2]));
  }
  for (const p of [null, [1, 2], [0.6, 0.8, 1], [0.6, 0.8, 0], [0.6, 0.8, -1], [2e6, 0, 2e6], [3, 4, 5.0000001], [0.3, 0.4, Math.sqrt(1.25)]]) out(isIdealPt(p));
  // nearly on the light cone: which of them count as at infinity
  for (let k = 0; k <= 40; k++) for (const z of [1, 7.5, 900]) { const e = k * 2.5e-7; out(isIdealPt([0.6 * z, 0.8 * z, z * (1 + e)])); out(isIdealPt([0.6 * z, 0.8 * z, z * (1 - e)])); }
  return { n, digest: h.digest('hex') };
}

test('ideal.js: what the pane asks of it gives the numbers it gave at 85bd60c, bit for bit', () => {
  const { n, digest } = outputs();
  assert.equal(n, 9248, 'as many answers as then');
  assert.equal(digest, '3abc9d1e8adbf6ccfd779ad2e92f3b8802218da50f16d803efdc23f03a9f563a');
});

test('ideal.js: the areas and the cusps, read off', () => {
  // (Gauss-Bonnet: *2ii has an area of pi / 2, 23i of pi / 3)
  for (const [name, area] of [['*2ii', Math.PI / 2], ['23i', Math.PI / 3]]) {
    const T = TILES[name], D = { n: T.verts.length, verts: T.verts, at: T.at, ideal: T.ideal };
    assert.ok(Math.abs(domainAreaH(D, { angles: T.angles }) - area) < 1e-12, name);
    assert.ok(Math.abs(domainAreaH(D) - area) < 1e-9, name);
    assert.deepEqual(T.verts.map(isIdealPt), T.ideal, name);
    // the middle of the tile needs no jump, and is shallower than the pane lets a view go (CUSP_DEPTH_MAX, 2.6); far
    // down a cusp the depth grows
    assert.ok(maxCuspDepthDisc(T.ideals, toDiscAny(T.at)) < 2.6 && parabolicJumpDisc(T.ideals, toDiscAny(T.at)) === null, name);
    const d = T.ideals[0], deep = [0.9999 * d.cos, 0.9999 * d.sin];
    assert.ok(maxCuspDepthDisc(T.ideals, deep) > 5, name);
  }
});

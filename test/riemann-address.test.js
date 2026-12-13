// riemann-address.test.js — what Riemann's sphere and the log-polar chart have besides the surface's view, in the address
// (src/page-address.js: `ball`, the sphere's turn; `lp`, the log-polar chart's slide along its radii).
//
// His notes of Sat 12 Dec 2026, 21:57 and 21:59, were of the part round the plane's infinity. The address in the episode
// of the telemetry opened the sphere as it stands at first, with infinity behind it: no address had that turn.
import test from 'node:test';
import assert from 'node:assert/strict';

import { makeModel, piecesOf, cutsOf } from '../src/model.js';
import { build } from '../src/figure.js';
import { euclidSubtype, defaultRiemannView, stepRiemannView, LP_PAN_Y_MAX } from '../src/euclid-chart.js';
import { quatToMat3 } from '../src/sphere.js';
import { ballToken, ballOf, fullAddress, lookOf } from '../src/page-address.js';

// (a spread of numbers that is the same at every run)
const spread = (seed) => { let s = seed >>> 0; return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; }; };

test('the address holds the ball\'s turn and the log-polar chart\'s slide, and opens them again; as the sphere opens it says nothing', () => {
  const eye = { az: 0, el: 0, zoom: 1, roll: 0 };
  for (const [sig, chart] of [['*2222', 'riemann'], ['442', 'riemann'], ['5.', 'riemann'], ['*3.', 'logpolar']]) {
    const m = makeModel(sig), sub = euclidSubtype(m) || 'wallpaper', open = defaultRiemannView(sub), viewOf = () => ({ orders: m.st.orders, pieces: piecesOf(m), cuts: cutsOf(m) });
    const opts = { prints: ['jets', 'chain', 'clocks'], eye0: eye, flatChartOf: () => chart, clampPatZoom: (z) => z, defaultTabOf: () => 'pattern' };
    const state = {
      m, viewOf, fresh: { key: '', v: '', g: '' }, L: build(viewOf()), chartKind: 'disc', sphereChart: 'globe', activeEuclidChart: chart, opensIn: () => 'plane', print: { kind: 'clocks', theta: [0, 0, 0, 0] }, marksOn: true, marksDefault: true,
      jetsLook: 'glow', jetsViscosity: 0.25, waveInks: 'kind', patZoom: 2, riemannView: open, lpPanY: 0, stageView: eye, eye0: eye, sel: [], mainTab: 'pattern', defaultTabOf: () => 'pattern',
      decomposing: false, aboutToken: '', toyAsked: false, toy: false, zipPos: null, unfPos: null, playPath: null, isPlayingGo: false,
    };
    assert.doesNotMatch(fullAddress(state), /ball=|lp=/, `${sig}: as it opens`);
    // (turned by the hand, as a drag turns it)
    const turned = stepRiemannView(stepRiemannView(open, [0.1, -0.5, 0.86], [0.3, 0.6, 0.74]), [0, -0.5, 0.86], [-0.2, 0.7, 0.68]);
    const a = fullAddress({ ...state, riemannView: turned, lpPanY: -0.75 }), look = lookOf('#' + a, m, opts);
    if (chart === 'riemann') {
      assert.match(a, /(^|&)ball=/, a); assert.doesNotMatch(a, /lp=/);
      assert.ok(look.ball && look.ball.every((x, i) => Math.abs(x - turned[i]) < 1e-5), `${sig}: the same turn, to a hundredth of a pixel`);
      assert.equal(look.euclidChart, 'riemann');
      assert.equal(fullAddress({ ...state, riemannView: look.ball }).match(/ball=([^&]*)/)[1], a.match(/ball=([^&]*)/)[1], 'and the same address again');
    } else { assert.match(a, /(^|&)lp=-0.75(&|$)/); assert.doesNotMatch(a, /ball=/); assert.equal(look.lp, -0.75); }
    // (an address of the days before has neither, and opens as it did)
    const old = lookOf('#' + fullAddress(state), m, opts);
    assert.equal(old.ball, null); assert.equal(old.lp, 0);
  }
  // (whatever way the ball stands, what is written comes back as it is, and is the turn to a hundredth of a pixel at any zoom)
  const go = spread(5);
  for (let k = 0; k < 3000; k++) {
    const q = [go() - 0.5, go() - 0.5, go() - 0.5, k % 3 ? go() - 0.5 : 1e-4 * (go() - 0.5)], R = quatToMat3(q), text = ballToken(R), back = ballOf(text);
    assert.equal(ballToken(back), text, `${q}`);
    assert.ok(back.every((x, i) => Math.abs(x - R[i]) < 1e-6), text);
  }
  for (const bad of ['', '1_2_3', '1_2_3_x', '0_0_0_0', 'NaN_0_0_1', '1_2_3_4_5']) assert.equal(ballOf(bad), null, `"${bad}" is no turn`);
  assert.ok(ballOf('2_0_0_0').every((x, i) => x === [1, 0, 0, 0, -1, 0, 0, 0, -1][i]), 'four numbers of any length are a turn');
  assert.equal(ballToken(null), ''); assert.equal(ballToken([1, 0, 0]), '');
  // (a slide beyond what the chart allows stops at its end; a surface that is not flat reads neither)
  const m = makeModel('*3.'), opts = { prints: ['clocks'], eye0: eye, flatChartOf: () => 'logpolar', clampPatZoom: (z) => z, defaultTabOf: () => 'pattern' };
  assert.equal(lookOf('#k=*3.&chart=logpolar&lp=99', m, opts).lp, LP_PAN_Y_MAX);
  assert.equal(lookOf('#k=*3.&chart=logpolar&lp=abc', m, opts).lp, 0);
  const h = lookOf('#k=3333&ball=1_0_0_0&lp=1', makeModel('3333'), opts);
  assert.equal(h.ball, null); assert.equal(h.lp, 0);
});

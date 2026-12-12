import test from 'node:test';
import assert from 'node:assert/strict';
import { createClocksView } from '../src/clocks-view.js';
import { warmClockMesh } from '../src/clocks-mesh-gl.js';
import { makeModel } from '../src/model.js';
import { baseFluidDomain, picToDomMatrix } from '../src/fluid-domain.js';
import { chartGeom, project, unproject } from '../src/chart.js';
import { sphereChartGeom } from '../src/sphere-chart.js';
import { pick } from '../tools/lib/devices.mjs';

function graphics() {
  const canvas = Object.assign(new EventTarget(), { setAttribute() {}, remove() {}, getContext: () => gl });
  const calls = { links: 0, sizes: [], draws: 0, uploads: 0 };
  let dst;
  const gl = {
    canvas, calls, FRAMEBUFFER_COMPLETE: 1, FRAMEBUFFER: 2, DRAW_FRAMEBUFFER: 3,
    createProgram: () => ({}), createShader: () => ({}), createBuffer: () => ({}),
    createTexture: () => ({}), createVertexArray: () => ({}), createRenderbuffer: () => ({}), createFramebuffer: () => ({}),
    shaderSource() {}, compileShader() {}, attachShader() {}, bindAttribLocation() {}, deleteShader() {}, deleteProgram() {},
    linkProgram() { calls.links++; }, getProgramParameter: () => true, getUniformLocation: () => ({}),
    bindBuffer() {}, bufferData() {}, bindVertexArray() {}, enableVertexAttribArray() {}, vertexAttribPointer() {},
    vertexAttribDivisor() {}, bindRenderbuffer() {}, bindFramebuffer(_, target) { dst = target; }, framebufferRenderbuffer() {},
    checkFramebufferStatus: () => 1, framebufferTexture2D() {}, bindTexture() {}, texParameteri() {},
    texImage2D() { calls.uploads++; }, renderbufferStorageMultisample(_, samples, format, w, h) { calls.sizes.push([samples, w, h]); },
    useProgram() {}, uniform1i() {}, uniform1f() {}, uniform2f() {}, uniform3f() {}, viewport() {}, activeTexture() {},
    pixelStorei() {}, enable() {}, disable() {}, clearColor() {}, clear() {}, blendFuncSeparate() {}, invalidateFramebuffer() {},
    blitFramebuffer() { assert.ok(dst); }, drawArraysInstanced() { assert.ok(dst); calls.draws++; }, drawArrays() { calls.draws++; },
  };
  return gl;
}

function setup(t, sig, chart, profile = 'ipad-safari') {
  const { viewport, dpr } = pick(profile)[0];
  // The phone's pattern pane is square. Even its full available width is under 1 MP.
  const W = viewport.width, H = profile === 'pixel-9' ? W : viewport.height;
  const width = W * Math.min(dpr, 2), height = H * Math.min(dpr, 2);
  const m = makeModel(sig), base = baseFluidDomain(m), gl = graphics(), sphere = graphics();
  const lenses = [], pending = new Set(), ready = t.mock.fn(() => true);
  const prepareMeshTarget = t.mock.fn((w, h, warm) => warm?.(gl, {}, w, h));
  const ctx = { setTransform() {}, clearRect() {}, beginPath() {}, fill() {}, moveTo() {}, lineTo() {}, bezierCurveTo() {}, arc() {} };
  const canvas = { getContext: () => ctx, parentElement: { insertBefore: c => lenses.push(c) } };
  const globals = {
    requestAnimationFrame: () => 1, cancelAnimationFrame() {}, getComputedStyle: () => ({ backgroundColor: 'rgb(23, 34, 32)' }),
    window: { devicePixelRatio: dpr },
    document: { createElement: () => sphere.canvas },
  };
  for (const [key, value] of Object.entries(globals)) {
    const before = globalThis[key];
    t.after(() => { if (before === undefined) delete globalThis[key]; else globalThis[key] = before; });
    globalThis[key] = value;
  }
  t.mock.method(globalThis, 'setTimeout', fn => { pending.add(fn); return fn; });
  t.mock.method(globalThis, 'clearTimeout', fn => pending.delete(fn));
  const run = () => { for (const cb of [...pending]) { pending.delete(cb); cb(); } };
  const chain = { getGL: () => gl, isReady: ready, prepareMeshTarget };
  const G = chartGeom(chart, W, H);
  const disc = {
    canvas: { width, height }, chart, euclidChart: chart, sphereChart: chart, getChainGL: () => chain,
    rect: () => ({ width: W, height: H }), moving: () => false, holding: () => false,
    hypGeom: () => G, sphereGeom: () => sphereChartGeom(chart, W, H),
    toScreen: p => m.kind === 'H' ? project(G, p) : [W/2 + 100*p[0], H/2 - 100*p[1]],
    toPoint: (x, y) => m.kind === 'H' ? unproject(G, x, y) : null,
  };
  const view = createClocksView({
    canvas, getModel: () => m, getBase: () => base, getPlan: () => null, getDisc: () => disc,
    foldedToPiece: () => picToDomMatrix(m, base).M,
  });
  view.setOn(true);
  const sync = opts => view.sync({ kind: m.kind, chart, sphereChart: chart, marks: false, rest: true, ...opts });
  return { gl, sphere, lenses, disc, ready, prepareMeshTarget, view, sync, run, width, height };
}

for (const chart of ['disc', 'klein', 'uhp', 'plane']) {
  test(`Clocks ${chart} prepares the first drag offscreen without changing the sharp frame`, t => {
    const { gl, lenses, prepareMeshTarget, view, sync, run, width, height } = setup(t, chart === 'plane' ? '*442' : '222x', chart);
    sync();
    const sharp = view.state();
    assert.equal(prepareMeshTarget.mock.callCount(), 0);
    run();
    assert.deepEqual(prepareMeshTarget.mock.calls[0].arguments, [width, height, null]);
    assert.equal(gl.calls.links, 0);
    run();
    assert.deepEqual(gl.calls, { links: 1, sizes: [[4, width, height]], draws: 1, uploads: 0 });
    assert.deepEqual(view.state(), sharp);
    assert.ok(view.paintMesh(gl, {}, width, height));
    assert.deepEqual(gl.calls, { links: 1, sizes: [[4, width, height]], draws: 2, uploads: 0 });
    assert.equal(lenses.length, 0, 'the plane and disc share the pane context');
  });
}

for (const chart of ['disc', 'klein', 'uhp']) {
  test(`Clocks ${chart} also prepares the shutter beneath labels`, t => {
    const { gl, sync, run } = setup(t, '222x', chart);
    sync({ names: ['A'], marks: true }); run(); run();
    assert.equal(gl.calls.draws, 0);
    sync({ names: ['A'] }); run(); run();
    assert.equal(gl.calls.draws, 1);
  });
}

test('Clocks cancels idle work for an overlay, new gesture, resize or print change', t => {
  const { gl, disc, prepareMeshTarget, sync, view, run } = setup(t, '*442', 'plane');
  for (const opts of [{ marks: true }, { preview: {} }, { names: ['x'] }, { over: true }, { rest: false },
    { sel: { cuts: new Set([1]) } }, { scene: { funnels: [{}] } }, { motion: {} }, { chart: 'ring' }]) {
    sync(opts); run();
  }
  sync(); disc.canvas.width++; run();
  sync(); disc.holding = () => true; run(); disc.holding = () => false;
  assert.equal(prepareMeshTarget.mock.callCount(), 0);
  sync(); run(); sync({ rest: false }); run();
  sync(); run(); view.setOn(false); run();
  assert.equal(prepareMeshTarget.mock.callCount(), 2);
  assert.equal(gl.calls.links, 0);
});

test('the sphere shutter stays hidden while warming and reuses its context and targets at the first turn', t => {
  const { gl, sphere, lenses, view, sync, run, width, height } = setup(t, '532', 'globe');
  sync(); run(); run();
  assert.equal(gl.calls.links, 0);
  assert.deepEqual(lenses, [sphere.canvas]);
  assert.equal(sphere.canvas.hidden, true);
  assert.equal(view.state().baked, false);
  assert.deepEqual(sphere.calls, { links: 2, sizes: [[4, width, height]], draws: 1, uploads: 1 });
  sync({ rest: false, motion: { kind: 'S', open: 1/60, omega: { wx: 1, wy: 0, wz: 0, radPerSec: 1 } } });
  assert.equal(view.state().shutter, 'own');
  assert.equal(sphere.canvas.hidden, false);
  assert.deepEqual(sphere.calls, { links: 2, sizes: [[4, width, height]], draws: 3, uploads: 1 });
  assert.equal(lenses.length, 1);
});

for (const [sig, chart, size] of [['532', 'globe', 'pixel-9'], ['2*', 'globe', 'pixel-9'], ['532', 'stereo', 'pixel-9'], ['332', 'peirce', 'pixel-9']]) {
  test(`${sig} ${chart} on ${size} uses no extra canvas without GL and skips the mesh on the fallback path`, t => {
    const { sphere, lenses, ready, sync, run } = setup(t, sig, chart, size);
    ready.mock.mockImplementation(() => false);
    sync(); run(); run();
    assert.equal(lenses.length, 0);
    ready.mock.mockImplementation(() => true);
    sync(); run(); run();
    assert.deepEqual(sphere.calls, { links: 1, sizes: [], draws: 0, uploads: 0 });
  });
}

for (const [sig, chart, motion] of [
  ['2*', 'globe', { kind: 'S', open: 1/60, omega: { wx: 1, wy: 0, wz: 0, radPerSec: 1 } }],
  ['532', 'stereo', { kind: 'S', open: 1/60, omega: { wx: 1, wy: 0, wz: 0, radPerSec: 1 } }],
  ['332', 'peirce', { kind: 'S', open: 1/60, peirceVel: [1, 0] }],
]) {
  test(`${sig} ${chart} at >= 1 MP warms and uses the sphere mesh`, t => {
    const { gl, sphere, lenses, view, sync, run, width, height } = setup(t, sig, chart);
    sync(); run(); run();
    assert.equal(gl.calls.links, 0);
    assert.deepEqual(lenses, [sphere.canvas]);
    assert.equal(sphere.canvas.hidden, true);
    assert.deepEqual(sphere.calls, { links: 2, sizes: [[4, width, height]], draws: 1, uploads: 1 });
    sync({ rest: false, motion });
    assert.equal(view.state().shutter, 'own');
    assert.equal(sphere.canvas.hidden, false);
    assert.deepEqual(sphere.calls, { links: 2, sizes: [[4, width, height]], draws: 3, uploads: 1 });
  });
}

test('mesh preparation resizes once and forgets stale resources after context loss', () => {
  const gl = graphics(), [a, b] = pick('ipad-safari,ipad-frame').map(d => d.viewport);
  assert.equal(warmClockMesh(gl, null, a.width, a.height), false, 'never warm into the default framebuffer');
  for (const size of [a, b]) {
    assert.equal(warmClockMesh(gl, {}, size.width, size.height), true);
    assert.equal(warmClockMesh(gl, {}, size.width, size.height), false, 'one draw per size');
  }
  assert.equal(gl.calls.links, 1);
  assert.equal(gl.calls.sizes.length, 2);
  gl.canvas.dispatchEvent(new Event('webglcontextlost'));
  gl.isContextLost = () => true;
  assert.equal(warmClockMesh(gl, {}, b.width, b.height), false);
  gl.isContextLost = () => false;
  assert.ok(warmClockMesh(gl, {}, b.width, b.height));
  assert.equal(gl.calls.links, 2);
  assert.equal(gl.calls.sizes.length, 3);
});

// Principle 10 (n-1214-155443): meter for post-hand Play heading jumps and post-swipe contradictions.
import test from 'node:test';
import assert from 'node:assert/strict';
import { attachPatternGestures } from '../src/pattern-gestures.js';
import { createPlayController, computePlayDirDeg } from '../src/play-controller.js';
import { makeModel, parseSignature, applyView, pan, shift, settle, placed, cuspDepth, CUSP_DEPTH_MAX } from '../src/model.js';
import { WEAVE, looseWeave } from '../src/page-scene.js';
import { ORIGIN, apply, mul, tidy, fromDisc, straightStep, turnAbout } from '../src/hyp.js';
import { stepSphere, panPeirce } from '../src/sphere.js';

function makeMockCanvas() {
  const listeners = new Map();
  return {
    addEventListener(type, fn) {
      if (!listeners.has(type)) listeners.set(type, []);
      listeners.get(type).push(fn);
    },
    setPointerCapture() {},
    emit(type, ev) {
      for (const fn of listeners.get(type) || []) fn(ev);
    },
  };
}

/**
 * Integrated Play + pattern-gestures rig across H (disc/klein/uhp), S (globe/stereo/peirce), and E (plane/frieze).
 * Mirrors page.js wiring without DOM or WebGL.
 */
function makeIntegratedRig(sig, { view = null, chartKind = 'disc', sphereChart = 'globe', euclidChart = 'plane', rate = 1 } = {}) {
  const m = makeModel(parseSignature(sig));
  if (view) applyView(m, view);
  let gone = [1, 0, 0, 0, 1, 0, 0, 0, 1];
  let home = ORIGIN.slice();
  const flips = [];
  const events = [];
  const canvas = makeMockCanvas();
  const rect = { left: 0, top: 0, width: 600, height: 600 };
  const D = {
    kind: m.kind,
    chart: chartKind,
    sphereChart,
    euclidChart,
    scaleE: 100,
    lockY: !!(m.st && m.st.frieze),
    toPoint: (x, y) => {
      const u = (x - 300) / 250, v = -(y - 300) / 250;
      if (m.kind === 'H') {
        if (chartKind === 'uhp') return { z: [u, Math.max(0.05, v + 1)], p: ORIGIN.slice() };
        const r2 = u * u + v * v;
        if (r2 >= 0.99) return null;
        return { z: [u, v], p: fromDisc(u, v) };
      }
      if (m.kind === 'S') {
        const r2 = u * u + v * v;
        return { z: [u, v], p: r2 < 1 ? [u, v, Math.sqrt(1 - r2)] : [u / Math.sqrt(r2), v / Math.sqrt(r2), 0] };
      }
      return { z: [(x - 300) / 100, -(y - 300) / 100], p: [(x - 300) / 100, -(y - 300) / 100, 1] };
    },
  };
  let ctrl = null;

  const moveStep = (step) => {
    const S = step && step.S;
    if (!S || !S.every(Number.isFinite)) return false;
    const was = { view: m.st.view.slice(), root: m.st.root, gone, home };
    shift(m, S);
    if (step.mid) home = step.mid;
    gone = tidy(mul(S, gone));
    if (!m.st.elementary) {
      const c = apply(m.geo.M[m.st.root], m.geo.hex[m.st.root].centre);
      if (!(c[2] < Math.cosh(2.2))) settle(m);
    }
    if (!placed(m) || cuspDepth(m) > CUSP_DEPTH_MAX + 1e-6) {
      m.st.view = was.view; m.st.root = was.root; gone = was.gone; home = was.home;
      return false;
    }
    ctrl.ride(S);
    return true;
  };

  const movePattern = (from, to, batch = false, anew = false) => {
    if (m.kind === 'S') {
      if (sphereChart === 'peirce') panPeirce(m.st, to[0] - from[0], to[1] - from[1]);
      else pan(m, from, to);
      return true;
    }
    if (m.kind === 'E') {
      const frieze = !!(m.st && m.st.frieze);
      pan(m, from, frieze ? [to[0], from[1]] : to);
      if (frieze) m.st.view[5] = 0;
      return true;
    }
    const a = fromDisc(from[0], from[1]), b = fromDisc(to[0], to[1]);
    if (anew) home = a.slice();
    const step = straightStep(home, a, b);
    const ok = moveStep(step);
    if (anew) home = ORIGIN.slice();
    return ok;
  };

  const turnPattern = (p, a, _free = false, _own = false, rotation = null) => {
    if (m.kind === 'S') { stepSphere(m.st, p[0] * a, p[1] * a, p[2] * a, rotation); return; }
    if (m.kind === 'E') {
      const c = Math.cos(a), s = Math.sin(a), V = m.st.view;
      m.st.view = [c * V[0] - s * V[3], c * V[1] - s * V[4], c * V[2] - s * V[5], s * V[0] + c * V[3], s * V[1] + c * V[4], s * V[2] + c * V[5], 0, 0, 1];
      return;
    }
    if (p && p[2] >= 1) { moveStep({ S: turnAbout(p, a) }); home = ORIGIN.slice(); }
  };

  attachPatternGestures(
    canvas,
    D,
    {
      getRect: () => rect,
      getWheelRect: () => rect,
      invalidateRect: () => {},
      getRpx: () => 250,
      getCx: () => 300,
      getCy: () => 300,
      geom: () => ({ S: 250, Rpx: 250, cx: 300, y0: 300, originScale: 250 }),
      scaleAt: () => 250,
    },
    {
      onPan: (from, to, batch = false, anew = false) => { ctrl.handOnPlay(); movePattern(from, to, batch, anew); },
      onTurn: (p, a) => { ctrl.handOnPlay(); turnPattern(p, a); },
      onPanEnd: () => { if (m.kind === 'H') settle(m); },
      onMotion: () => {},
      onZoom: () => {},
    },
  );

  ctrl = createPlayController({
    getModel: () => m,
    getChartKind: () => chartKind,
    getSphereChart: () => sphereChart,
    activeEuclidChart: () => euclidChart,
    getUhpAngle: () => 0,
    getWeave: () => null,
    getWeaveOpts: () => WEAVE,
    isFluidy: () => false,
    isRosette: (mod) => !!(mod && mod.st && mod.st.rosette),
    isFrieze: (mod) => !!(mod && mod.st && mod.st.frieze),
    isShown2: () => true,
    isDecomposing: () => false,
    isStill: () => false,
    isInTick: () => false,
    getDisc: () => D,
    getPaneState: () => ({ paneOn: false, paneB: null, setPaneB() {} }),
    getSlideUntil: () => 0,
    getGone: () => gone,
    resetGone: () => { gone = [1, 0, 0, 0, 1, 0, 0, 0, 1]; },
    resetHome: () => { home = ORIGIN.slice(); },
    getSkipLog: () => ({ recordEvent: (op, detail) => events.push({ op, detail }), recordAction() {} }),
    getGoBtn: () => null,
    orderAt: (f) => (m.st && m.st.orders && m.st.orders[f]) || 0,
    playable: () => null,
    moveStep,
    movePattern,
    turnPattern,
    fenceFlat: () => false,
    settleAll: () => { if (m.kind === 'H') settle(m); },
    panePush: () => {},
    refreshPreview: () => {},
    fluidMarkDirty: () => {},
    markDirty2: () => {},
    request: () => {},
    address: () => {},
    clearGlide: () => {},
    unslide: () => {},
    finishMoves: () => {},
    looseWeave: () => looseWeave(m),
    onPlayDirFlip: (d) => flips.push(d),
  });

  if (rate !== 1) ctrl.setPath({ rate, dir: null }, true);
  return { m, D, canvas, ctrl, flips, events, moveStep };
}

test('D.swipeInfo distinguishes steering trackpad swipes and flings from tiny pre-pinch slides, held drags, and turns', (t) => {
  let now = 1000;
  t.mock.method(globalThis.performance, 'now', () => now);
  const { D, canvas } = makeIntegratedRig('*237');

  // 1. Tiny 17 px pre-pinch slide (Mon 7 Dec 19:46): NOT a steering swipe
  D.wheel({ clientX: 300, clientY: 300, deltaMode: 0, deltaX: -4, deltaY: 8, wheelDeltaX: 12, wheelDeltaY: -24, timeStamp: now, preventDefault() {} });
  now += 16;
  D.wheel({ clientX: 300, clientY: 300, deltaMode: 0, deltaX: -4, deltaY: 9, wheelDeltaX: 12, wheelDeltaY: -27, timeStamp: now, preventDefault() {} });
  assert.equal(D.swipeInfo().steering, false, '17 px pre-pinch slide must not mark steering');

  // 2. Deliberate trackpad swipe (10 wheel events of 20 px right -> deltaX = -20 -> math +x): IS steering
  now += 400;
  for (let i = 0; i < 10; i++) {
    D.wheel({ clientX: 300, clientY: 300, deltaMode: 0, deltaX: -20, deltaY: 0, wheelDeltaX: 60, wheelDeltaY: 0, timeStamp: now, preventDefault() {} });
    D.step(now, 16);
    now += 16;
  }
  const sw = D.swipeInfo();
  assert.equal(sw.steering, true, '200 px trackpad wheel swipe marks steering');
  assert.equal(sw.kind, 'wheel');
  assert.ok(sw.dir[0] > 0.99 && Math.abs(sw.dir[1]) < 1e-6, `rightward swipe dir=${sw.dir}`);

  // 3. Held drag (53 px, paused 150 ms before release): clears previous swipe and is NOT steering
  now += 400;
  canvas.emit('pointerdown', { type: 'pointerdown', pointerId: 1, pointerType: 'mouse', button: 0, clientX: 300, clientY: 300, timeStamp: now, target: canvas });
  for (let i = 1; i <= 8; i++) {
    now += 16;
    canvas.emit('pointermove', { type: 'pointermove', pointerId: 1, pointerType: 'mouse', button: 0, clientX: 300 + i * 6, clientY: 300 - i * 3, timeStamp: now, target: canvas });
    D.step(now, 16);
  }
  now += 150; // held still before lifting
  canvas.emit('pointerup', { type: 'pointerup', pointerId: 1, pointerType: 'mouse', button: 0, clientX: 348, clientY: 276, timeStamp: now, target: canvas });
  assert.equal(D.swipeInfo().steering, false, 'held drag released at rest must not mark steering');

  // 4. Touch/pen flick released in motion: IS steering with math (+right, +up) direction
  for (const pointerType of ['touch', 'pen']) {
    now += 400;
    canvas.emit('pointerdown', { type: 'pointerdown', pointerId: 2, pointerType, button: 0, clientX: 300, clientY: 300, timeStamp: now, target: canvas });
    for (let i = 1; i <= 8; i++) {
      now += 16;
      canvas.emit('pointermove', { type: 'pointermove', pointerId: 2, pointerType, button: 0, clientX: 300, clientY: 300 - i * 16, timeStamp: now, target: canvas });
      D.step(now, 16);
    }
    now += 8;
    canvas.emit('pointerup', { type: 'pointerup', pointerId: 2, pointerType, button: 0, clientX: 300, clientY: 300 - 128, timeStamp: now, target: canvas });
    const fl = D.swipeInfo();
    assert.equal(fl.steering, true, `${pointerType} flick marks steering`);
    assert.equal(fl.kind, 'fling');
    assert.ok(fl.dir[1] > 0.99 && Math.abs(fl.dir[0]) < 1e-6, `${pointerType} upward flick dir=${fl.dir}`);
    D.stop();
  }
});

test('Play meter has zero false play-dir-flip alarms on Mon 7 Dec gestures (17 px pre-pinch slide, held drag, pure turn)', (t) => {
  let now = 1000;
  t.mock.method(globalThis.performance, 'now', () => now);
  const { D, canvas, ctrl, flips } = makeIntegratedRig('*237');
  assert.equal(ctrl.goOn(true), true);
  for (let i = 0; i < 20; i++) { now += 16.67; ctrl.stepPlay(now, 16.67); }

  // 17 px accidental slide + pinch zoom
  D.wheel({ clientX: 300, clientY: 300, deltaMode: 0, deltaX: -4, deltaY: 8, wheelDeltaX: 12, wheelDeltaY: -24, timeStamp: now, preventDefault() {} });
  now += 16.67; D.step(now, 16.67); ctrl.stepPlay(now, 16.67);
  D.wheel({ clientX: 300, clientY: 300, deltaMode: 0, deltaX: -4, deltaY: 9, wheelDeltaX: 12, wheelDeltaY: -27, timeStamp: now, preventDefault() {} });
  for (let i = 0; i < 40; i++) { now += 16.67; D.step(now, 16.67); ctrl.stepPlay(now, 16.67); }
  assert.equal(flips.length, 0, `17 px pre-pinch slide caused false flips: ${JSON.stringify(flips)}`);

  // Short held drag (53 px, held 150 ms)
  canvas.emit('pointerdown', { type: 'pointerdown', pointerId: 1, pointerType: 'mouse', button: 0, clientX: 280, clientY: 315, timeStamp: now, target: canvas });
  for (let i = 1; i <= 9; i++) {
    now += 16.67;
    canvas.emit('pointermove', { type: 'pointermove', pointerId: 1, pointerType: 'mouse', button: 0, clientX: 280 + 5 * i, clientY: 315 - 3 * i, timeStamp: now, target: canvas });
    D.step(now, 16.67); ctrl.stepPlay(now, 16.67);
  }
  for (let i = 0; i < 10; i++) { now += 16.67; D.step(now, 16.67); ctrl.stepPlay(now, 16.67); }
  canvas.emit('pointerup', { type: 'pointerup', pointerId: 1, pointerType: 'mouse', button: 0, clientX: 325, clientY: 288, timeStamp: now, target: canvas });
  for (let i = 0; i < 20; i++) { now += 16.67; D.step(now, 16.67); ctrl.stepPlay(now, 16.67); }
  assert.equal(flips.length, 0, `held 53 px drag caused false flips: ${JSON.stringify(flips)}`);
  assert.equal(ctrl.playSummary().dirFlips, 0);

  // Pure rotation via Safari gesturechange
  D.gesture({ type: 'gesturestart', clientX: 300, clientY: 300, timeStamp: now, preventDefault() {} });
  for (let i = 1; i <= 6; i++) {
    now += 16.67;
    D.gesture({ type: 'gesturechange', clientX: 300, clientY: 300, scale: 1, rotation: i * 15, timeStamp: now, preventDefault() {} });
    D.step(now, 16.67); ctrl.stepPlay(now, 16.67);
  }
  now += 120;
  D.gesture({ type: 'gestureend', clientX: 300, clientY: 300, scale: 1, rotation: 90, timeStamp: now, preventDefault() {} });
  for (let i = 0; i < 20; i++) { now += 16.67; D.step(now, 16.67); ctrl.stepPlay(now, 16.67); }
  assert.equal(flips.length, 0, `pure 90 deg rotation caused false flips: ${JSON.stringify(flips)}`);
});

test('Play meter catches an abrupt unblended heading jump on hand resync and a post-swipe heading contradiction', () => {
  // Directly verify the meter on a mock disc whose swipeInfo reports a rightward swipe while Play stays going upward/leftward
  const flips = [];
  const recorded = [];
  let moving = true;
  let sw = { seq: 1, kind: 'wheel', dir: [1, 0], px: 200, netPx: 200, steering: true };
  const m = makeModel(parseSignature('532'));
  const ctrl = createPlayController({
    getModel: () => m, getChartKind: () => 'disc', getSphereChart: () => 'globe', activeEuclidChart: () => 'plane',
    getUhpAngle: () => 0, getWeave: () => null, getWeaveOpts: () => WEAVE, isFluidy: () => false,
    isRosette: () => false, isFrieze: () => false, isShown2: () => true, isDecomposing: () => false,
    isStill: () => false, isInTick: () => false,
    getDisc: () => ({ stop() {}, hasHand: () => false, moving: () => moving, swipeInfo: () => sw }),
    getPaneState: () => ({ paneOn: false }), getSlideUntil: () => 0,
    getGone: () => [1, 0, 0, 0, 1, 0, 0, 0, 1], resetGone: () => {}, resetHome: () => {},
    getSkipLog: () => ({ recordEvent: (op, detail) => recorded.push({ op, detail }), recordAction() {} }),
    getGoBtn: () => null, orderAt: () => 0, playable: () => null,
    moveStep: () => {}, movePattern: () => {}, turnPattern: () => {}, fenceFlat: () => false, settleAll: () => {},
    panePush: () => {}, refreshPreview: () => {}, fluidMarkDirty: () => {}, markDirty2: () => {},
    request: () => {}, address: () => {}, clearGlide: () => {}, unslide: () => {}, finishMoves: () => {},
    looseWeave: () => ({ classes: [], lmin: 0 }),
    onPlayDirFlip: (d) => flips.push(d),
  });
  assert.equal(ctrl.goOn(true), true);
  // Set axis so Play moves straight UP (dirDeg = 90) while swipe was RIGHT (dirDeg = 0), and prevent steering in this mock
  const q = ctrl.getPlay();
  q.axis = [-1, 0, 0];
  assert.equal(computePlayDirDeg(q, 'S'), 90);
  // Step once while moving so activeSwipe is observed, then stop moving while forcing axis back to 90 (simulating unfixed contradiction)
  ctrl.stepPlay(16, 16);
  moving = false;
  q.axis = [-1, 0, 0];
  q.handledSwipeSeq = 1; // pretend steering did not happen so meter sees the contradiction
  ctrl.stepPlay(32, 16);
  assert.equal(flips.length, 1, 'meter must emit play-dir-flip when Play contradicts a steering swipe by 90 deg');
  assert.equal(flips[0].reason, 'hand-swipe');
  assert.ok(flips[0].deltaDeg >= 85 && flips[0].deltaDeg <= 95, `deltaDeg=${flips[0].deltaDeg}`);
  assert.ok(recorded.some((e) => e.op === 'play-dir-flip' && e.detail.reason === 'hand-swipe'));
  assert.equal(ctrl.playSummary().dirFlips, 1);
});

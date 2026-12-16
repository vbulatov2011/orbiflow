import test from 'node:test';
import assert from 'node:assert/strict';
import { createSkipLogger } from '../src/skip-log.js';
import { throughCollector } from './support/visual-report.js';
import { slim } from '../tools/jerk-daily/lib/telemetry.mjs';
import { loadConfig } from '../tools/jerk-daily/lib/day.mjs';

// Sat 12 Dec 18:08, 13504. A redraw of the Jets after contact does not mean the picture moved.
function cameraRig(t, chart = 'riemann', kind = 'E', sig = '3•', surface = false) {
  let time = 2200, frames = 0, painting = false;
  const target = new EventTarget();
  const log = createSkipLogger({
    now: () => 10_000 + time, perfNow: () => time,
    getSync: () => ({ frames, skips: 0 }), getFidelity: () => ({ pops: 0 }),
    getView: () => ({ sig, chart, kind, print: 'jets', mode: 'pattern' }),
    storage: null, sessionStorage: null, attachLifecycle: false, visitDwellMs: 0, batchDelayMs: 0, idleFlushDelayMs: 0,
  });
  const rect = () => ({ left: 0, top: 0, width: 936, height: 864 });
  log.attachGestureCapture(surface ? { surfaceEl: target, getSurfaceRect: rect }
    : { patternEl: target, getPatternRect: rect, isPainting: () => painting });
  log.onViewChange('init');
  t.after(() => log.close());
  return {
    log,
    paint: () => { painting = true; },
    switchView: next => { sig = next; log.onViewChange('view'); },
    event(type, at, x = 300, ptr = 'touch', late = 0, options = {}) {
      time = at + late;
      const ev = Object.assign(new Event(type), { pointerId: 1, pointerType: ptr, clientX: x, clientY: 280, deltaX: 12, deltaY: 0, ...options });
      Object.defineProperty(ev, 'timeStamp', { value: at });
      target.dispatchEvent(ev);
    },
    draw(at, px, turn) { time = at; frames++; log.noteFrameRendered(); log.noteCameraFrame(px, turn); },
    trace: () => log.flush('manual').trace,
  };
}

test('642 Jets: a drag is not moved wholesale into the report where the hand lifted', t => {
  for (const ptr of ['touch', 'pen', 'mouse', '']) {
    const { event, draw, log } = cameraRig(t, 'disc', 'H', '642');
    event('pointerdown', 2310, 300, ptr);
    event('pointermove', 2350, 316, ptr, 3); draw(2380, 14);
    event('pointermove', 7390, 250, ptr); draw(7400, 25);
    const first = log.flush('burst');
    assert.equal(first.durationMs, 5200);
    assert.deepEqual(first.trace, [{ op: 'pointer-motion', kind: 'drag', target: 'pattern',
      ...(ptr ? { ptr } : {}), t: 153, dt: 5037, events: 2, ms: 3, actualMs: 30 }]);
    event('pointermove', 7500, 230, ptr);
    draw(7510, 11); event('pointerup', 7560, 230, ptr); draw(7570, 2);
    const last = log.flush('manual');
    assert.equal(last.durationMs, 170);
    assert.deepEqual(last.trace, [{ op: 'pointer-motion', kind: 'drag', target: 'pattern',
      ...(ptr ? { ptr } : {}), t: 100, dt: 0, events: 1 }]);
    for (const e of [first, last]) {
      assert.equal(e.primaryAction, 'drag');
      assert.ok(!e.actions.includes('pointer-motion'));
      assert.equal(e.swipes.length, 0);
    }
  }
});

test('a stationary hold, repeated flush or cancelled tap cannot invent a new movement', t => {
  for (const surface of [true, false]) {
    const { event, draw, log, paint } = cameraRig(t, 'disc', 'H', '642', surface);
    if (!surface) paint();
    event('pointerdown', 2300); draw(2310, 0);
    assert.deepEqual(log.flush('marker').trace, []);
    event('pointermove', 2320, 340); draw(2330, 0);
    const first = log.flush('marker').trace;
    assert.equal(first[0].kind, surface ? 'surface-drag' : 'paint');
    assert.equal(first[0].events, 1);
    assert.equal(first[0].actualMs, undefined);
    event('pointermove', 2340, 340); draw(2350, 0);
    assert.deepEqual(log.flush('marker').trace, []);
    event('pointercancel', 2360, 340);
    assert.deepEqual(log.flush('marker').trace, []);
  }
});

test('late delivery is timed once across a boundary even when the hand has lifted', t => {
  for (const lifted of [true, false]) {
    const { event, draw, log } = cameraRig(t);
    event('pointerdown', 2300); event('pointermove', 2330, 240, 'touch', 10);
    draw(2350, 0);
    assert.equal(log.flush('marker').trace[0].actualMs, undefined);
    if (lifted) event('pointerup', 2360, 240);
    draw(2420, 10);
    const [observation] = log.flush('marker').trace;
    assert.equal(observation.events, 0);
    assert.equal(observation.actualMs, 90);
    assert.equal(observation.ms, 10);
    if (!lifted) event('pointerup', 2430, 240);
    assert.deepEqual(log.flush('marker').trace, []);
  }
});

test('a declined flush preserves a real gesture, and a view change does not move its start to the new view', t => {
  const { event, draw, log, switchView } = cameraRig(t);
  event('pointerdown', 2300); event('pointermove', 2330, 240);
  assert.equal(log.flush('burst'), null);
  draw(2350, 12); event('pointerup', 2360, 240);
  assert.equal(log.flush('manual').trace[0].op, 'drag');
  event('pointerdown', 2420); event('pointermove', 2440, 280); draw(2450, 12);
  switchView('642');
  assert.ok(log.list().some(e => e.sig === '3•' && e.trace.some(s => s.op === 'pointer-motion')));
  event('pointerup', 2500, 280); draw(2510, 0);
  assert.ok(!log.flush('marker').trace.some(s => s.op === 'drag' || s.op === 'pointer-motion'));
});

test('3• Riemann Jets waits for the first changed camera frame and includes time spent before dispatch', t => {
  const { log, event, draw, trace } = cameraRig(t);
  event('pointerdown', 2278);
  draw(2290, 0);
  event('pointermove', 2300, 295, 'touch', 100);
  draw(2410, 0);
  assert.equal(log.api().cameraStart(), null);
  event('pointermove', 2425, 260);
  draw(2615.4, 12);
  draw(2620, 18);
  event('pointerup', 2621, 260);
  const first = log.api().cameraStart();
  assert.equal(first.op, 'drag');
  assert.equal(first.firstFrameMs, 315.4);
  assert.equal(first.dispatchMs, 100);
  const step = trace().find(s => s.op === 'drag');
  assert.equal(step.actualMs, 315.4);
  assert.equal(step.ms, 100);
});

test('tap, paint, cancelled gesture and a changed view cannot leave a stale start', t => {
  const { log, event, draw, paint } = cameraRig(t);
  event('pointerdown', 2210); event('pointermove', 2220, 299); event('pointerup', 2230, 299);
  draw(2250, 20);
  event('pointerdown', 2260); event('pointermove', 2270, 250); event('pointercancel', 2275, 250);
  draw(2280, 10);
  event('pointerdown', 2290); event('pointermove', 2300, 250); log.onViewChange('tab'); draw(2310, 10);
  event('pointerup', 2320, 250);
  paint();
  event('pointerdown', 2400); event('pointermove', 2450, 260); draw(2470, 40); event('pointerup', 2490, 260);
  assert.equal(log.api().cameraStart(), null);
});

test('first change survives an early lift and measures wheel and Play independently on all three geometries', t => {
  for (const [kind, chart, sig] of [['E', 'riemann', '3•'], ['H', 'disc', '433'], ['S', 'globe', '532']]) {
    const { log, event, draw, trace } = cameraRig(t, chart, kind, sig);
    for (const [i, ptr] of ['touch', 'pen', 'mouse'].entries()) {
      const at = 2250 + i * 100;
      event('pointerdown', at, 300, ptr);
      event('pointermove', at + 10, 280, ptr);
      event('pointerup', at + 15, 280, ptr);
      draw(at + 25, 5);
      assert.equal(log.api().cameraStart().firstFrameMs, 15);
    }
    event('wheel', 2600); draw(2605, 0); draw(2612, 5);
    assert.equal(log.api().cameraStart().firstFrameMs, 12);
    log.recordEvent('play', { to: 'on', startedAt: 2610 });
    if (chart === 'riemann') draw(2630, 0, 0.019);
    else draw(2630, 2);
    assert.equal(log.api().cameraStart().firstFrameMs, 20);
    const steps = trace();
    assert.deepEqual(steps.filter(s => s.op === 'drag').map(s => s.actualMs), [15, 15, 15]);
    assert.equal(steps.find(s => s.op === 'wheel').actualMs, 12);
    assert.equal(steps.find(s => s.op === 'play').actualMs, 20);
  }
});

test('a first camera response after lift and seal belongs only to the receiving report', t => {
  for (const ptr of ['mouse', 'touch', 'pen', '']) {
    const { event, draw, log } = cameraRig(t, 'disc', 'H', '642');
    event('pointerdown', 2300, 300, ptr);
    event('pointermove', 2330, 240, ptr, 10);
    draw(2350, 0);
    event('pointerup', 2360, 240, ptr);
    const before = log.flush('marker');
    assert.deepEqual(before.trace.map(s => s.op), ['drag']);
    assert.equal(before.trace[0].actualMs, undefined);
    const sealed = JSON.stringify(before);
    draw(2420, 10);
    draw(2430, 10);
    const after = log.flush('marker');
    assert.equal(JSON.stringify(before), sealed, 'the completed drag stays sealed');
    assert.deepEqual(after.trace, [{ op: 'pointer-motion', kind: 'drag', target: 'pattern',
      ...(ptr ? { ptr } : {}), t: 60, dt: 0, events: 0, ms: 10, actualMs: 90 }]);
    assert.equal(after.swipes.length, 0);
    assert.deepEqual(log.flush('marker').trace, []);
  }
});

test('a short wheel batch stays on its original view across a tab or view change', t => {
  for (const surface of [false, true]) for (const zoom of [false, true]) {
    for (const boundary of ['tab', 'view']) for (const frame of [true, false]) {
      const { event, draw, log, switchView } = cameraRig(t, 'disc', 'H', '642', surface);
      event('wheel', 2300, 300, 'mouse', 3, { ctrlKey: zoom });
      if (frame) draw(2320, surface ? 0 : 10);
      if (boundary === 'tab') log.onViewChange('tab');
      else switchView('433');
      draw(2480, 4);
      const next = log.flush('marker');
      assert.ok(!next.trace.some(s => ['wheel', 'zoom'].includes(s.op)));
      assert.equal(next.diagnostics.cameraResponse, undefined);
      const old = log.list().filter(e => e.reason === boundary);
      assert.equal(old.length, 1);
      assert.equal(old[0].sig, '642');
      const [step] = old[0].trace;
      assert.equal(step.op, zoom ? 'zoom' : 'wheel');
      assert.equal(step.routed, zoom ? 'zoom' : 'pan');
      assert.equal(step.target ?? 'pattern', surface ? 'surface' : 'pattern');
      assert.equal(step.actualMs, !surface && frame ? 20 : undefined);
      if (!frame) assert.equal(step.firstDrawMissingReason, 'no-draw-before-flush');
    }
  }
});

test('late wheel and Play responses keep the sealed action separate from the measurement', t => {
  for (const op of ['wheel', 'zoom', 'play']) {
    const { event, draw, log } = cameraRig(t);
    if (op !== 'play') event('wheel', 2300, 300, 'mouse', 8, { ctrlKey: op === 'zoom' });
    else log.recordEvent('play', { to: 'on', startedAt: 2200 });
    const before = log.flush('marker');
    assert.equal(before.trace[0].op, op);
    const sealed = JSON.stringify(before);
    assert.equal(log.flush('marker').diagnostics.cameraResponse, undefined);
    draw(2400, 10);
    draw(2430, 11);
    assert.equal(JSON.stringify(before), sealed);
    assert.equal(log.api().cameraStart().op, op);
    const after = log.flush('marker');
    assert.deepEqual(after.trace, []);
    assert.deepEqual(after.swipes, []);
    const response = op === 'play' ? { kind: 'play', actualMs: 200 }
      : { kind: op === 'zoom' ? 'wheel-zoom' : 'wheel-pan', actualMs: 100, ms: 8 };
    assert.deepEqual(after.diagnostics.cameraResponse, response);
    for (const compact of [true, false]) {
      const ep = throughCollector(after, compact);
      assert.deepEqual(ep.cameraResponse, response);
      const saved = slim(ep, loadConfig(undefined, null));
      assert.deepEqual(saved.cameraResponse, response);
      assert.equal(saved.wheelTiming, undefined);
      assert.equal(saved.playSubmitMs, undefined);
    }
    assert.equal(log.flush('marker').diagnostics.cameraResponse, undefined);
  }
});

test('a Play within a single report retains a measured start, including slow starts, without coercing invalid data', t => {
  const { log, draw } = cameraRig(t);
  log.recordEvent('play', { to: 'on', startedAt: 2200 });
  draw(2270, 10);
  const sealed = log.flush('marker');
  for (const compact of [true, false]) {
    assert.equal(throughCollector(sealed, compact).playSubmitMs, 70);
    for (const value of ['60', false, -1, 600001, 100001, 0]) {
      const ep = throughCollector({ ...sealed, trace: [{ ...sealed.trace[0], actualMs: value }] }, compact);
      assert.equal(ep.playSubmitMs, [0, 100001].includes(value) ? value : undefined);
    }
  }
});

test('reversed presentation times keep the first eligible response to a pending drag or wheel', t => {
  for (const wheel of [true, false]) for (const surface of [true, false]) {
    const { log, event } = cameraRig(t, 'disc', 'H', '642', surface);
    event(wheel ? 'wheel' : 'pointerdown', 2300, 300, 'mouse');
    if (!wheel) event('pointermove', 2302, 260, 'mouse');
    const pane = surface ? 'surface' : 'pattern';
    log.noteFrameRendered({ pane, drawPerfT: 2308 });
    for (const [frameDrawnPerfT, at] of [[2324, 2375], [2308, 2323], [2299, 2317]]) {
      log.noteFrameShown({ pane, frameDrawnPerfT, shownPerfT: at });
      log.noteFrameHanded({ pane, frameDrawnPerfT, handoffPerfT: at - 2 });
    }
    if (!wheel) event('pointerup', 2380, 240, 'mouse');
    const ep = log.flush('marker');
    for (const item of [ep.diagnostics.firstDraw, wheel ? ep.trace[0] : ep.swipes[0]]) {
      assert.equal(item.inputToHandoffMs, 21);
      assert.equal(item.inputToShownMs, 23);
    }
  }
});

test('a later view, background pause or stopped Play cannot supply a camera response', t => {
  for (const boundary of ['view', 'pagehide', 'hidden', 'stop']) {
    const { draw, log, switchView } = cameraRig(t);
    log.recordEvent('play', { to: 'on', startedAt: 2200 });
    log.flush('marker');
    if (boundary === 'view') switchView('433');
    else if (boundary === 'stop') log.recordEvent('play', { to: 'off' });
    else log.flush(boundary);
    draw(2500, 15);
    assert.equal(log.api().cameraStart(), null);
    assert.equal(log.flush('marker').diagnostics.cameraResponse, undefined);
  }
});

test('a full 48-step trace retains the open and released portions of the same contact', t => {
  const { event, draw, log } = cameraRig(t, 'disc', 'H', '642');
  for (let part = 0; part < 2; part++) {
    for (let i = 0; i < 48; i++) log.recordEvent('mark', { note: String(i) });
    if (!part) event('pointerdown', 2300, 300, 'mouse');
    event('pointermove', 2330 + 100 * part, 240 - 10 * part, 'mouse');
    draw(2350 + 100 * part, 10);
    if (part) event('pointerup', 2460, 230, 'mouse');
    const { trace, swipes } = log.flush('marker');
    assert.equal(trace.filter(s => s.op === 'mark').length, 48);
    const motions = trace.filter(s => s.op === 'pointer-motion');
    assert.equal(motions.length, 1);
    assert.equal(motions[0].events, 1);
    assert.equal(motions[0].actualMs, part ? undefined : 20);
    assert.equal(swipes.length, 0);
  }
  assert.deepEqual(log.flush('marker').trace, []);
});

test('a quick completed drag is recorded on its original view before switching', t => {
  const { event, draw, log, switchView } = cameraRig(t, 'disc', 'H', '642');
  event('pointerdown', 2250, 300, 'mouse');
  event('pointermove', 2260, 240, 'mouse');
  draw(2275, 10);
  event('pointerup', 2280, 240, 'mouse');
  switchView('433');
  const original = log.list().find(e => e.sig === '642');
  assert.ok(original);
  assert.equal(original.trace.find(s => s.op === 'drag')?.actualMs, 15);
  draw(2290, 12);
  assert.ok(!log.flush('marker').trace.some(s => s.op === 'drag' || s.op === 'pointer-motion'));
});

test('a response to an earlier drag can be sealed before a frame is counted in the new window', t => {
  const config = loadConfig(undefined, null);
  for (const input of ['mouse', 'touch', 'pen']) {
    const { event, draw, log } = cameraRig(t);
    event('pointerdown', 2300, 300, input);
    event('pointermove', 2330, 240, input, 10);
    draw(2350, 0);
    log.flush('marker');
    event('pointerup', 2420, 240, input);
    log.noteCameraFrame(10, 0);
    const ep = log.flush('marker');
    assert.equal(ep.frames, 0);
    for (const compact of [true, false]) {
      const stored = slim(throughCollector(ep, compact), config);
      assert.equal(stored.frames, 0);
      assert.deepEqual(stored.dragResponseOnlyMs, { [input]: 90 });
      assert.equal(stored.dragInputs, undefined);
    }
  }
});

test('a measured camera submission survives a switch before the first counted frame', t => {
  const { event, log, switchView } = cameraRig(t, 'disc', 'H', '642');
  event('pointerdown', 2250, 300, 'touch');
  event('pointermove', 2260, 220, 'touch');
  log.noteCameraFrame(8, 0);
  switchView('433');
  const ep = log.list().find(e => e.sig === '642');
  assert.equal(ep?.frames, 0);
  assert.equal(ep.trace.find(step => step.op === 'pointer-motion')?.actualMs, 0);
  assert.equal(ep.swipes.length, 0);
});

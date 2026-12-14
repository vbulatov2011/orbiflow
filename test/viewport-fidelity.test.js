// n-1214-100751. Class before checks: the main picture on wide fixed and fullscreen layouts,
// both movable stages, guest and renderer canvases, each edge, both hosts and all screen profiles.
// A normal page scroll, the scissors' side column, viewer footer, hidden stages, transient offsets,
// keyboard and pinch zoom, and the in-progress horizontal slide are negative controls.
import test from 'node:test';
import assert from 'node:assert/strict';
import { DEVICES } from '../tools/lib/devices.mjs';
import { viewportFault, watchViewportFidelity } from '../src/viewport-fidelity.js';

const rect = (left, top, width, height) => ({ left, top, width, height, right: left + width, bottom: top + height });

test('a fixed picture fits the window above the footer, and each visible stage and canvas fits its slot', () => {
  for (const { id, host, viewport: { width, height } } of DEVICES) {
    for (const pane of ['pattern', 'surface']) for (const rightInset of [0, Math.round(width / 4)]) {
      const hostFoot = host === 'frame' ? 42 : 0;
      const w = width - rightInset, h = height - hostFoot;
      const slot = rect(0, 0, w, h);
      const base = { viewportW: width, viewportH: height, fixed: true, hostFoot, rightInset, pane, slot, stage: slot, canvases: [slot] };
      assert.equal(viewportFault(base), null, id);
      for (const [dx, dy, edge] of [[0, 57, 'bottom'], [0, -57, 'top'], [-57, 0, 'left'], [57, 0, 'right']]) {
        const offset = rect(dx, dy, w, h);
        for (const [source, change] of [
          ['viewport', { slot: offset, stage: offset, canvases: [offset] }],
          ['stage', { stage: offset, canvases: [offset] }],
          ['canvas', { canvases: [slot, offset] }],
        ]) {
          const fault = viewportFault({ ...base, ...change });
          assert.equal(fault.source, source, id);
          assert.equal(fault.edge, edge, id);
          assert.equal(fault.offsetPx, 57);
          assert.equal(fault.pane, pane);
          assert.ok(fault.score > fault.thresh);
        }
      }
      for (const diff of [-29, 29]) {
        const resized = rect(0, 0, w, h + diff);
        assert.equal(viewportFault({ ...base, canvases: [resized] }).edge, 'bottom');
      }
      const scrolled = rect(0, -57, w, h);
      const small = rect(1, -56, w - 2, h - 2);
      assert.equal(viewportFault({ ...base, fixed: false, slot: scrolled, stage: small, canvases: [small] }), null);
    }
  }
});

function fixture() {
  const { width, height } = DEVICES.find(d => d.id === 'laptop').viewport;
  const timers = new Map(), listeners = new Set();
  let id = 0, sliding = false, reads = 0;
  const listen = { addEventListener: (_, cb) => listeners.add(cb), removeEventListener: (_, cb) => listeners.delete(cb) };
  const win = {
    ...listen, visualViewport: { ...listen, scale: 1, height },
    getComputedStyle: el => ({ visibility: 'visible', display: 'block', position: 'fixed', getPropertyValue: () => '', ...el.css }),
    setTimeout: fn => { timers.set(++id, fn); return id; },
    clearTimeout: n => timers.delete(n),
  };
  function box(id) {
    return { id, y: 0, getBoundingClientRect() { reads++; return rect(0, this.y, width, height); } };
  }
  const ink = box('c2'), stage = box('stage2'), slot = box('slot-main');
  stage.querySelectorAll = () => [ink]; slot.querySelectorAll = () => [stage, ink];
  slot.querySelector = () => stage;
  const doc = { ...listen, defaultView: win,
    getElementById: key => ({ 'slot-main': slot, win: { hasAttribute: () => sliding } })[key] };
  const rootEl = { ownerDocument: doc, clientWidth: width, clientHeight: height, classList: { contains: () => false } };
  const events = [], watcher = watchViewportFidelity({ rootEl, report: e => events.push(e) });
  const tick = () => { const due = [...timers.values()]; timers.clear(); for (const fn of due) fn(); };
  return { tick, timers, events, watcher, ink, stage, doc, win, listeners, slide: yes => { sliding = yes; }, reads: () => reads };
}

test('a burst of hints makes no synchronous layout reads. A shift must persist and clears before it can recur', () => {
  const { tick, timers, events, watcher, ink, listeners, reads } = fixture();
  for (let i = 0; i < 60; i++) watcher.check();
  assert.equal(reads(), 0);
  assert.equal(timers.size, 1);
  ink.y = 68; tick(); ink.y = 0; tick();
  assert.deepEqual(events, []);
  assert.equal(timers.size, 0);
  ink.y = 68; watcher.check(); tick();
  assert.equal(events.length, 0);
  tick(); watcher.check(); tick();
  assert.equal(events.length, 1);
  assert.equal(events[0].edge, 'bottom');
  ink.y = 0; watcher.check(); tick();
  ink.y = 68; watcher.check(); tick(); tick();
  assert.equal(events.length, 2);
  watcher.check(); watcher.destroy(); watcher.check();
  assert.equal(timers.size, 0); assert.equal(listeners.size, 0);
});

test('a hidden or sliding pane, browser pinch, and onscreen keyboard do not create a clipping event', () => {
  const { tick, events, ink, watcher, doc, win, slide } = fixture();
  ink.y = 50;
  const quiet = () => { watcher.check(); tick(); tick(); assert.deepEqual(events, []); };
  ink.hidden = true; quiet(); ink.hidden = false;
  ink.css = { visibility: 'hidden' }; quiet(); ink.css = {};
  doc.hidden = true; quiet(); doc.hidden = false;
  slide(true); quiet(); slide(false);
  win.visualViewport.scale = 2; quiet(); win.visualViewport.scale = 1;
  win.visualViewport.height /= 2; doc.activeElement = { matches: () => true }; quiet();
  doc.activeElement = null; win.visualViewport.height *= 2;
  watcher.check(); tick(); tick(); assert.equal(events.length, 1);
});

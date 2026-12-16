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
          assert.equal(fault.direction, 'overflow');
          assert.equal(fault[edge + 'Px'], 57);
          assert.equal(fault[({ top: 'bottom', bottom: 'top', left: 'right', right: 'left' })[edge] + 'Px'], -57);
          assert.equal(fault.pane, pane);
          assert.ok(fault.score > fault.thresh);
        }
      }
      for (const diff of [-29, 29]) {
        const resized = rect(0, 0, w, h + diff);
        const fault = viewportFault({ ...base, canvases: [resized] });
        assert.equal(fault.edge, 'bottom');
        assert.equal(fault.direction, diff > 0 ? 'overflow' : 'gap');
        assert.equal(fault.bottomPx, diff);
      }
      const scrolled = rect(0, -57, w, h);
      const small = rect(1, -56, w - 2, h - 2);
      assert.equal(viewportFault({ ...base, fixed: false, slot: scrolled, stage: small, canvases: [small] }), null);
    }
  }
});

function fixture(split = false) {
  const { width, height } = DEVICES.find(d => d.id === 'laptop').viewport;
  const timers = new Map(), listeners = new Set();
  let id = 0, sliding = false, reads = 0, intersect;
  const listen = { addEventListener: (_, cb) => listeners.add(cb), removeEventListener: (_, cb) => listeners.delete(cb) };
  const win = {
    IntersectionObserver: class {
      constructor(cb) { intersect = cb; }
      observe() {}
      disconnect() {}
    },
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
  const surface = box('c3'), stage3 = box('stage3'), small = box('slot-small');
  stage3.querySelectorAll = () => [surface]; small.querySelectorAll = () => [stage3, surface];
  small.querySelector = () => stage3;
  const work = { dataset: { main: 'pattern' } }, famous = { open: false };
  const doc = { ...listen, defaultView: win,
    getElementById: key => ({ work, famous, 'slot-main': slot, 'slot-small': split && small, win: { hasAttribute: () => sliding } })[key] };
  const rootEl = { ownerDocument: doc, clientWidth: width, clientHeight: height, classList: { contains: () => false } };
  const events = [], fits = [], watcher = watchViewportFidelity({ rootEl, report: e => events.push(e), onFit: pane => fits.push(pane) });
  const tick = () => { const due = [...timers.values()]; timers.clear(); for (const fn of due) fn(); };
  return { tick, timers, events, fits, watcher, ink, surface, stage, stage3, small, doc, win, listeners, slide: yes => { sliding = yes; }, reads: () => reads,
    rootEl, intersect, slot, work, famous };
}

test('draws read logical panes and cached intersections without forcing layout', () => {
  const { watcher, rootEl, intersect, slot, small, work, famous, reads, tick, fits } = fixture(true);
  const both = () => watcher.visiblePanes(true, true);
  assert.equal(both(), 'both');
  intersect([{ target: small, isIntersecting: false }]);
  assert.equal(both(), 'pattern');
  work.dataset.main = 'surface';
  assert.equal(both(), 'surface');
  intersect([{ target: small, isIntersecting: true }, { target: slot, isIntersecting: false }]);
  assert.equal(both(), 'pattern');
  assert.equal(watcher.visiblePanes(false, true), 'covered');
  intersect([{ target: slot, isIntersecting: true }]);
  famous.open = true;
  assert.equal(both(), 'covered');
  famous.open = false;
  work.dataset.main = 'pattern';
  rootEl.classList.contains = name => name === 'full';
  assert.equal(both(), 'pattern');
  assert.equal(reads(), 0);
  tick();
  assert.deepEqual(fits, ['pattern']);
  watcher.destroy();
});

test('the tiled Unfold endpoint follows the main slot through scrolling, fullscreen and refolding', () => {
  const { watcher, rootEl, intersect, slot, small, work, famous, reads } = fixture(true);
  work.dataset.main = 'surface';
  for (const full of [false, true]) for (const big of [false, true]) for (const side of [false, true]) {
    rootEl.classList.contains = name => full && name === 'full';
    intersect([{ target: slot, isIntersecting: big }, { target: small, isIntersecting: side }]);
    work.dataset.torus = 'tiled';
    assert.equal(watcher.visiblePanes(true, false), big ? 'pattern' : 'covered');
    famous.open = true;
    assert.equal(watcher.visiblePanes(true, false), 'covered');
    famous.open = false;
    work.dataset.torus = 'paint';
    assert.equal(watcher.visiblePanes(false, true), big ? 'surface' : 'covered');
    delete work.dataset.torus;
    assert.equal(watcher.visiblePanes(true, false), !full && side ? 'pattern' : 'covered');
  }
  assert.equal(reads(), 0);
  watcher.destroy();
});

test('a partly scrolled slot is neither a fit nor a fault until it is fully in view', () => {
  const { tick, events, fits, watcher, surface, stage3, small } = fixture(true);
  surface.y = stage3.y = small.y = -44;
  tick(); assert.deepEqual(fits, ['pattern']); assert.deepEqual(events, []);
  surface.y = stage3.y = small.y = 0;
  watcher.check(); tick();
  assert.deepEqual(fits, ['pattern', 'pattern', 'surface']);
  assert.deepEqual(events, []);
  watcher.destroy();
});

test('simultaneous shifts get one alert per pane and rearm independently, even when one stays broken', () => {
  const { tick, events, fits, watcher, ink, surface, timers } = fixture(true);
  ink.y = 24; surface.y = -46;
  tick(); assert.deepEqual(events, []); tick();
  assert.deepEqual(events.map(e => [e.pane, e.edge]), [['pattern', 'bottom'], ['surface', 'top']]);
  assert.deepEqual(fits, []);
  ink.y = 0; watcher.check(); tick();
  assert.deepEqual(fits, ['pattern']);
  ink.y = 24; watcher.check(); tick(); tick();
  surface.y = 0; watcher.check(); tick();
  assert.deepEqual(events.map(e => e.pane), ['pattern', 'surface', 'pattern']);
  assert.deepEqual(fits, ['pattern', 'surface']);
  assert.equal(timers.size, 0);
  watcher.destroy();
});

test('an edge reversing from overflow to a gap does not confirm the earlier reading', () => {
  const { tick, events, fits, watcher, ink, doc } = fixture();
  const { width: w, height: h } = DEVICES.find(d => d.id === 'laptop').viewport;
  ink.getBoundingClientRect = () => rect(0, 0, w, h + 14);
  tick();
  ink.getBoundingClientRect = () => rect(0, 0, w, h - 14);
  tick(); assert.equal(events.length, 0); tick();
  assert.deepEqual(events.map(e => [e.edge, e.direction]), [['bottom', 'gap']]);
  ink.getBoundingClientRect = () => rect(0, 48, w, h - 40);
  watcher.check(); tick(); tick();
  assert.deepEqual([events[1].edge, events[1].bottomPx, events[1].topPx], ['bottom', 8, -48]);
  ink.hidden = true; watcher.check(); tick();
  ink.hidden = false; doc.hidden = true; watcher.check(); tick();
  assert.deepEqual(fits, []);
  watcher.destroy();
});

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

test('a settled layout can be measured again after replay reset without a second pop in a live window', () => {
  const { tick, events, fits, watcher, ink, timers } = fixture();
  tick(); assert.deepEqual(fits, ['pattern']);
  watcher.beginReplay(); tick(); assert.deepEqual(fits, ['pattern', 'pattern']);
  ink.y = 20; watcher.check(); tick(); tick();
  watcher.check(); tick(); assert.equal(events.length, 1);
  watcher.beginReplay(); tick(); assert.equal(events.length, 1);
  tick(); assert.equal(events.length, 2);
  assert.equal(timers.size, 0);
  watcher.destroy();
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

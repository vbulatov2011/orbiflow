// draw-ui.js — the Draw print's bar and its hand (draw-view.js draws; draw.js has what a drawing is).
//
// The bar stands along the foot of the pattern's stage while Draw is the print: three tools, the inks, Undo, Redo and
// Clear, and at its right end the pencil, where the fluid prints have theirs. The pencil pressed: a drag draws. Not
// pressed: a drag slides the picture, as under every other print, and the tools are put away, since none applies
// (DESIGN_PRINCIPLES.md, 6).
//
// Which pointer draws is the page's rule for its painting hand (pattern-gestures.js; his note of Thu 3 Dec 2026,
// 23:38: "I'm drawing with one finger. I can use two fingers to pan"): one finger draws and two hold the picture; a
// pencil and a mouse draw; two fingers on a trackpad slide the picture and a pinch sizes it. What Draw adds, so that
// moving the picture leaves no mark (the brief of his note of Sat 12 Dec 2026, 19:51):
//   - the first of two fingers has hardly drawn when the second lands: its mark is taken back (draw-view.js, end);
//   - a pencil comes down while a finger is drawing: the finger was the hand resting, and its mark is taken back;
//   - while a pencil draws, and for a moment after it lifts, a finger draws nothing.

import { DRAW_INKS, isDrawTool, isDrawInk } from './draw.js';

const PALM_MS = 350;          // a finger that lands this soon after a pencil lifted is the hand that held it
const now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());

/**
 * deps: { bar (the bar's element), stage2, view (createDrawView), isOn() (Draw is the print, on a surface it draws
 * on), getDisc(), isDecomposing(), hitAt(p, unit), choose(item), promote(item), record(action) (the telemetry's
 * account of what the hand did), onChange(what) (a choice that the address keeps has changed), isTyping() }.
 */
export function createDrawUI(deps) {
  const bar = deps.bar, stage2 = deps.stage2, view = deps.view;
  let mode = 'draw';                                       // 'draw': a drag draws; 'pan': a drag slides the picture
  let penId = null, penUpAt = -Infinity, inksOpen = false;
  const hands = new Map();                                 // pointer id → 'pen' | 'touch' | 'mouse', while it draws
  const $ = (sel) => (bar ? bar.querySelector(sel) : null);
  const modeBtn = $('#draw-mode'), well = $('#draw-ink'), inksEl = $('#draw-inks');
  const undoBtn = $('#draw-undo'), redoBtn = $('#draw-redo'), clearBtn = $('#draw-clear');
  const toolBtns = bar ? [...bar.querySelectorAll('[data-draw-tool]')] : [];
  const inkBtns = [];
  const on = () => !!deps.isOn();
  const record = (what) => { if (deps.record) deps.record(what); };

  if (inksEl && typeof document !== 'undefined') {
    for (const k of DRAW_INKS) {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'dink'; b.dataset.drawInk = k.id;
      b.setAttribute('role', 'radio'); b.setAttribute('aria-checked', 'false');
      b.style.setProperty('--cd', k.dark); b.style.setProperty('--cl', k.light);
      inksEl.appendChild(b); inkBtns.push(b);
    }
  }

  function sync() {
    const live = on();
    if (stage2) { if (live) stage2.dataset.drawMode = mode; else delete stage2.dataset.drawMode; }
    if (!bar) return;
    bar.hidden = !live;
    if (!live) { if (inksOpen) { inksOpen = false; delete bar.dataset.inks; } return; }
    bar.dataset.mode = mode;
    const tool = view.tool(), ink = view.ink(), dark = deps.dark ? !!deps.dark() : true;
    for (const b of toolBtns) b.setAttribute('aria-checked', String(b.dataset.drawTool === tool));
    for (const b of inkBtns) {
      const k = DRAW_INKS.find((x) => x.id === b.dataset.drawInk), name = !dark && k.nameLight ? k.nameLight : k.name;
      b.setAttribute('aria-checked', String(k.id === ink));
      b.setAttribute('aria-label', name); b.title = name;
    }
    if (well) {
      const k = DRAW_INKS.find((x) => x.id === ink) || DRAW_INKS[0];
      well.style.setProperty('--cd', k.dark); well.style.setProperty('--cl', k.light);
      well.setAttribute('aria-expanded', String(inksOpen));
      // (the eraser lays no ink: the well says so, and is not asked for one)
      well.disabled = tool === 'eraser';
    }
    if (inksEl) inksEl.dataset.off = tool === 'eraser' ? '1' : '0';
    for (const b of inkBtns) b.disabled = tool === 'eraser';
    if (inksOpen && tool === 'eraser') { inksOpen = false; }
    if (inksOpen) bar.dataset.inks = '1'; else delete bar.dataset.inks;
    if (undoBtn) undoBtn.disabled = !view.canUndo();
    if (redoBtn) redoBtn.disabled = !view.canRedo();
    if (clearBtn) clearBtn.disabled = view.isEmpty();
    if (modeBtn) {
      const drawing = mode === 'draw';
      modeBtn.setAttribute('aria-pressed', String(drawing));
      const says = drawing ? 'Drawing: a drag draws.' : 'Draw: a drag slides the picture now.';
      modeBtn.title = `${says} Tap to ${drawing ? 'slide the picture instead' : 'draw with it instead'}.`;
      modeBtn.setAttribute('aria-label', `${says} Press to ${drawing ? 'slide the picture instead' : 'draw with it instead'}.`);
    }
  }

  function setMode(next, quiet = false) {
    if (next !== 'draw' && next !== 'pan') return mode;
    if (next === mode) { sync(); return mode; }
    mode = next;
    if (mode === 'pan') { for (const id of hands.keys()) view.cancel(id); hands.clear(); inksOpen = false; }
    else { const disc = deps.getDisc ? deps.getDisc() : null; if (disc && disc.stop) disc.stop(); }
    sync();
    if (!quiet) { record('draw-mode'); if (deps.onChange) deps.onChange('mode'); }
    return mode;
  }
  function setTool(t, quiet = false) {
    if (!isDrawTool(t)) return view.tool();
    const was = view.tool();
    view.setTool(t);
    sync();
    if (!quiet && was !== t) { record('draw-tool'); if (deps.onChange) deps.onChange('tool'); }
    return t;
  }
  function setInk(k, quiet = false) {
    if (!isDrawInk(k)) return view.ink();
    const was = view.ink();
    view.setInk(k);
    sync();
    if (!quiet && was !== k) { record('draw-ink'); if (deps.onChange) deps.onChange('ink'); }
    return k;
  }
  const undo = () => { const ok = view.undo(); if (ok) record('draw-undo'); sync(); return ok; };
  const redo = () => { const ok = view.redo(); if (ok) record('draw-redo'); sync(); return ok; };
  const clear = () => { const ok = view.clear(); if (ok) record('draw-clear'); sync(); return ok; };

  if (modeBtn) modeBtn.addEventListener('click', () => setMode(mode === 'draw' ? 'pan' : 'draw'));
  for (const b of toolBtns) b.addEventListener('click', () => setTool(b.dataset.drawTool));
  for (const b of inkBtns) b.addEventListener('click', () => { inksOpen = false; setInk(b.dataset.drawInk); if (well && well.offsetParent) well.focus({ preventScroll: true }); });
  if (well) well.addEventListener('click', () => { inksOpen = !inksOpen; sync(); });
  if (undoBtn) undoBtn.addEventListener('click', undo);
  if (redoBtn) redoBtn.addEventListener('click', redo);
  if (clearBtn) clearBtn.addEventListener('click', clear);
  // (the inks' row, where it is a sheet over the bar: a press anywhere else puts it away, and so does Escape)
  if (typeof document !== 'undefined') {
    document.addEventListener('pointerdown', (ev) => {
      if (!inksOpen || !bar) return;
      const t = ev.target;
      if (t && t.closest && (t.closest('#draw-inks') || t.closest('#draw-ink'))) return;
      inksOpen = false; sync();
    }, true);
    document.addEventListener('keydown', (ev) => {
      if (!on()) return;
      if (ev.key === 'Escape' && inksOpen) { inksOpen = false; sync(); if (well) well.focus({ preventScroll: true }); ev.stopPropagation(); return; }
      // (Undo and Redo, as everywhere: ⌘Z and ⇧⌘Z, Ctrl+Z and Ctrl+Y)
      if (!(ev.metaKey || ev.ctrlKey) || ev.altKey || (deps.isTyping && deps.isTyping())) return;
      const k = ev.key.toLowerCase();
      if (k === 'z') { ev.preventDefault(); if (ev.shiftKey) redo(); else undo(); }
      else if (k === 'y' && !ev.shiftKey) { ev.preventDefault(); redo(); }
    });
    // (the row of inks is a group of radio keys: the arrows go along it)
    if (inksEl) inksEl.addEventListener('keydown', (ev) => {
      const i = inkBtns.indexOf(document.activeElement);
      if (i < 0) return;
      const d = ev.key === 'ArrowRight' || ev.key === 'ArrowDown' ? 1 : ev.key === 'ArrowLeft' || ev.key === 'ArrowUp' ? -1 : 0;
      if (!d) return;
      ev.preventDefault();
      const b = inkBtns[(i + d + inkBtns.length) % inkBtns.length];
      b.focus({ preventScroll: true }); setInk(b.dataset.drawInk);
    });
  }

  // -- the hand
  const pressOf = (ev) => (ev && ev.pointerType === 'pen' && ev.pressure > 0 && ev.pressure < 1 ? ev.pressure : 0);
  const kindOf = (ev) => (ev && ev.pointerType === 'pen' ? 'pen' : ev && ev.pointerType === 'touch' ? 'touch' : 'mouse');

  /** Whether a drag draws now (the pane's painting hand asks before every pointer that comes down). */
  const isPainting = () => on() && mode === 'draw';

  function onPaintStart(at, pointerId, xy, t, ev) {
    if (!isPainting()) return;
    const kind = kindOf(ev);
    if (kind === 'pen') {
      // (a finger that was drawing when the pencil came down is the hand that holds the pencil)
      for (const [id, k] of hands) if (k === 'touch') { view.cancel(id); hands.delete(id); }
      penId = pointerId;
    } else if (kind === 'touch' && (penId !== null || now() - penUpAt < PALM_MS)) return;
    if (view.isStroking()) return;                         // (one stroke at a time: the pointer that began draws)
    if (inksOpen) { inksOpen = false; sync(); }
    if (!view.begin(pointerId, at, xy, pressOf(ev))) return;
    hands.set(pointerId, kind);
    record('paint');
  }

  function onPaintMove(fromPt, toPt, pointerId, xy, t, ev) {
    if (!hands.has(pointerId)) return;
    // (a pencil and a fast mouse report several places between two frames: every one of them is a place of the stroke)
    const more = ev && typeof ev.getCoalescedEvents === 'function' ? ev.getCoalescedEvents() : null;
    const disc = deps.getDisc ? deps.getDisc() : null, rect = more && more.length > 1 && disc && disc.rect ? disc.rect() : null;
    if (rect) {
      for (const e of more) {
        const x = e.clientX - rect.left, y = e.clientY - rect.top, at = disc.toPoint(x, y);
        if (at) view.extend(pointerId, at, [x, y], pressOf(e));
      }
    } else if (toPt) view.extend(pointerId, toPt, xy, pressOf(ev));
    view.refresh();
  }

  function onPaintEnd(pointerId, wasTap, pt, unit, screenXY, ev) {
    if (pointerId === penId) { penId = null; penUpAt = now(); }
    if (!hands.has(pointerId)) return;
    hands.delete(pointerId);
    // (with the scissors on, a tap on a feature chooses it, as under every print)
    if (wasTap && pt && deps.isDecomposing && deps.isDecomposing()) {
      const hit = deps.hitAt(pt.p, unit);
      if (hit) { view.cancel(pointerId); deps.choose(deps.promote(hit)); sync(); return; }
    }
    // (pt null: a second finger landed and the two hold the picture now)
    const kept = view.end(pointerId, pt === null);
    if (kept && deps.onStroke) deps.onStroke();
    sync();
  }

  return {
    sync, isPainting, onPaintStart, onPaintMove, onPaintEnd,
    mode: () => mode, setMode, tool: () => view.tool(), setTool, ink: () => view.ink(), setInk,
    undo, redo, clear,
    /** For the checks: what the bar says. */
    state: () => ({ on: on(), mode, tool: view.tool(), ink: view.ink(), inksOpen, barShown: !!bar && !bar.hidden, hands: hands.size }),
  };
}

// draw-ui.js — the Draw print's hand and its bar: what a finger, a pencil or a mouse does on the picture while Draw
// is the print, and the tools he chooses among (draw-model.js has what a drawing is, draw-view.js how it is shown).
//
// His words (Sat 12 Dec 2026, 19:51): "It should be like a drawing app. I should be able to select a color and a
// couple of drawing tools, and just draw on the [Orbiflow] directly. It should support both, iPad, the, phone, and
// the MacBook." And typed at 21:20: "I'm kind of inspired by the design of the IOrnament app … so reuse those
// controls if possible. On the draw app, in addition to drawing, implement an animation functionality. For
// instance, I should be able to deploy some common animating elements, like spinning wheels, or also maybe cannons
// which shoot balls in some directions … once I start adding constraints, looping kicks in, and I may need an
// interface for solving. Maybe it animates approximately, but there is an extra button called "Solve," which does
// the Newton steps and solves for the orbit. Until then, it just shows something approximate."
//
// The bar, as a drawing app has it: the tools (the hand that moves the picture, the pen, the eraser, and the three
// things that move by themselves: a wheel, a cannon, a pulse), the inks, how wide and how opaque, undo, redo and
// clear. An ink of the first row is one of the colours of "Time + Color": a copy of another kind shows it as the
// colour the assignment carries it to. An ink of the second row is the same in every copy.
//
// The hand: one finger draws and two move the picture, as where the Fluid is painted (pattern-gestures.js); a
// pencil and a mouse draw. A wheel is stood by a press at its middle and a drag to its rim; a cannon by a press
// where it stands and a drag along its aim, as far as a ball is to fly; a pulse by a press and a drag to where its
// ring ends. A press on a thing with its own tool chooses it, and the counts in the bar are then that thing's.
//
// Solve: nothing is solved until he asks. A wheel in a loop gets the nearest speed that brings every spoke onto a
// spoke when the period comes round; a cannon is moved, by damped Newton steps that are shown one after another,
// until its ball comes in at a copy of the cannon, along that copy's aim, as that copy fires (draw-motion.js).

import { I3 } from './tc-group.js';
import { fixPoint, dist, toward, beginLine, extendLine } from './draw-geom.js';
import {
  createDrawing, undo, redo, canUndo, canRedo, clearDrawing, thinLine, makeElement, addItem, replaceItem, replaceItems,
  removeItems, hitItems, revalue, refold, packDrawing, unpackDrawing, starterDrawing, homeOf,
} from './draw-model.js';
import { DRAW_PERIOD, solveCannon, closeWheel, gapsOf, restand } from './draw-motion.js';
import { inkCss } from './draw-view.js';

export const DRAW_STORE = 'orbiflow.draw.1.';
export const DRAW_TOOLS = Object.freeze(['hand', 'pen', 'eraser', 'wheel', 'cannon', 'pulse']);
/** The inks every copy shows alike. */
export const DRAW_FIXED_INKS = Object.freeze(['#ffffff', '#f2b134', '#e5484d', '#3fb950', '#111318']);
const SOLVE_STEP_MS = 110;          // how long each Newton step is shown
const HIT_PX = 18;                  // how near a press must be to a thing to mean that thing
const LEAST_MOVE_PX = 0.75;         // a pen's point nearer than this to the last one is not kept
const THIN_PX = 0.35;               // a finished stroke keeps the points that stand farther than this from its line

const ICONS = {
  hand: '<path d="M6.2 9.3V4.4a1.1 1.1 0 0 1 2.2 0v4M8.4 8.2V3.3a1.1 1.1 0 0 1 2.2 0v4.9M10.6 8.4V4.2a1.1 1.1 0 0 1 2.2 0v5M12.8 9.4V6.3a1.1 1.1 0 0 1 2.2 0v5.2c0 3.2-1.9 5.2-4.9 5.2-2.3 0-3.4-.9-4.6-2.7L3.3 10.7a1.1 1.1 0 0 1 1.8-1.3l1.1 1.5"/>',
  pen: '<path d="M14.4 3.1a1.9 1.9 0 0 1 2.7 2.7L7.6 15.3 3.4 16.6l1.3-4.2z"/><path d="M12.8 4.7l2.5 2.5"/>',
  eraser: '<path d="M8.7 16.4H5.9l-2.6-2.6a1.5 1.5 0 0 1 0-2.1l7.4-7.4a1.5 1.5 0 0 1 2.1 0l3.9 3.9a1.5 1.5 0 0 1 0 2.1l-6.1 6.1h6.2"/><path d="M7.2 8.2l4.9 4.9"/>',
  wheel: '<circle cx="10" cy="10" r="6.6"/><path d="M10 10V3.4M10 10l5.7 3.3M10 10l-5.7 3.3"/><circle cx="10" cy="10" r="1" fill="currentColor" stroke="none"/>',
  cannon: '<circle cx="5.6" cy="14.4" r="2.6"/><path d="M7.4 12.6l5-5"/><circle cx="14.2" cy="5.8" r="1.1" fill="currentColor" stroke="none"/><circle cx="17" cy="3" r=".8" fill="currentColor" stroke="none"/>',
  pulse: '<circle cx="10" cy="10" r="1.2" fill="currentColor" stroke="none"/><circle cx="10" cy="10" r="3.9"/><circle cx="10" cy="10" r="7" stroke-dasharray="2.2 2.6"/>',
  undo: '<path d="M7 5.2L3.6 8.6 7 12"/><path d="M3.8 8.6h7.6a4.3 4.3 0 0 1 0 8.6H8.6"/>',
  redo: '<path d="M13 5.2l3.4 3.4L13 12"/><path d="M16.2 8.6H8.6a4.3 4.3 0 0 0 0 8.6h2.8"/>',
  clear: '<path d="M4.4 6h11.2M8 6V4.2h4V6M6 6l.7 10h6.6L14 6M8.6 8.6v5M11.4 8.6v5"/>',
};
const TOOL_SAYS = {
  hand: ['Move', 'Move the picture: a drag slides it, and nothing is drawn'],
  pen: ['Pen', 'Pen: a drag draws a line, in every copy of the surface'],
  eraser: ['Eraser', 'Eraser: a drag takes away what it touches'],
  wheel: ['Wheel', 'Wheel: press at its middle and drag to its rim. It turns'],
  cannon: ['Cannon', 'Cannon: press where it stands and drag along its aim, as far as a ball is to fly'],
  pulse: ['Pulse', 'Pulse: press where it beats and drag to where its ring ends'],
};
const svg = (d, size = 20) => `<svg viewBox="0 0 20 20" width="${size}" height="${size}" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;

function el(doc, tag, attrs = {}, html = '') {
  const e = doc.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) { if (v === false || v == null) continue; if (k === 'class') e.className = v; else e.setAttribute(k, v === true ? '' : String(v)); }
  if (html) e.innerHTML = html;
  return e;
}
const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));
const fmtGap = (g) => (!(g > 0) ? '0' : g >= 0.095 ? g.toFixed(2) : g >= 0.00095 ? g.toFixed(3) : g.toExponential(0).replace('e-', 'e−'));

/**
 * deps: { bar (the element the bar is built in), view (draw-view.js), isOn () (Draw is the print), doc, store (the
 * browser's own, or none), redraw () (the page draws the pattern's pane again), onAct (what) (for the telemetry),
 * dark () }.
 */
export function createDrawUi(deps) {
  const doc = deps.doc || (typeof document !== 'undefined' ? document : null), bar = deps.bar, view = deps.view;
  const none = {
    isPainting: () => false, onPaintStart() {}, onPaintMove() {}, onPaintEnd() {}, sync() {}, getDrawing: () => null, onSet() {}, state: () => ({ on: false }),
    setTool() {}, setInk() {}, solve: () => Promise.resolve(null), undo() {}, redo() {}, clear() {}, drawingOf: () => null,
  };
  if (!doc || !bar || !view) return none;
  const store = deps.store || null;

  // ---- what is chosen ---------------------------------------------------------------------------------------
  const chosen = { tool: 'pen', ink: 'c0', sizePx: 6, alpha: 1, beads: 0, spokes: 5, turns: 1, balls: 2, rings: 1 };
  let picked = null;                    // the id of the thing the counts in the bar belong to
  const drawings = new Map();           // the surface's sign → its drawing
  let cur = null, curSig = '', curSet = null, curLocate = null, curKind = '';
  let stroke = null;                    // the line under the pen: { id (the pointer's), line, px: [x, y], style, moved }
  let stand = null;                     // the thing being stood: { id, type, P, at: [x, y], item }
  let solving = null;                   // a Solve that is being shown
  let saveTimer = 0, liveRev = 0;

  // ---- the store --------------------------------------------------------------------------------------------
  function load(sig, kind) {
    if (!store || !sig) return null;
    try { const text = store.getItem(DRAW_STORE + sig); return text ? unpackDrawing(JSON.parse(text), kind) : null; } catch { return null; }
  }
  function saveNow() {
    saveTimer = 0;
    if (!store || !cur || !curSig || cur.starter) return;
    try {
      if (!cur.items.length) store.removeItem(DRAW_STORE + curSig);
      else store.setItem(DRAW_STORE + curSig, JSON.stringify(packDrawing(cur, curKind)));
    } catch { /* a full store, or none: the drawing lives as long as the page does */ }
  }
  const save = () => { if (!saveTimer) saveTimer = setTimeout(saveNow, 400); };
  /** His own from here on: the first drawing the print came with is his once he has changed it. */
  const mine = () => { if (cur && cur.starter) cur.starter = false; };

  /** The drawing of the surface that is up, made or read where there is none yet. */
  function ensure() {
    const fr = view.frame();
    if (!fr) { cur = null; curSet = null; return null; }
    if (fr.set === curSet && cur && fr.sig === curSig) return fr;
    const sameSurface = fr.sig === curSig && cur && fr.kind === curKind, baseNew = !curSet || fr.base !== curBase;
    curSet = fr.set; curLocate = fr.locate; curBase = fr.base;
    if (!sameSurface) {
      if (saveTimer) { clearTimeout(saveTimer); saveNow(); }
      curSig = fr.sig; curKind = fr.kind;
      let dr = drawings.get(curSig) || null;
      if (dr && dr.kind !== curKind) dr = null;
      if (!dr) dr = load(curSig, curKind);
      if (!dr) dr = starterDrawing(fr.set, fr.locate, fr.set.room || 1);
      dr.kind = curKind;
      drawings.set(curSig, dr);
      cur = dr; picked = null; stroke = null; stand = null;
      refold(cur, fr.set, fr.locate, true);
      revalue(cur, fr.set, fr.locate);
    } else {
      // (the same surface with another shape, or under another assignment: the drawing is kept in the piece, its
      // values are worked out anew, and an orbit that was closed is no longer known to be)
      refold(cur, fr.set, fr.locate, baseNew);
      revalue(cur, fr.set, fr.locate);
      openOrbits();
    }
    syncBar();
    return fr;
  }
  let curBase = null;
  function openOrbits() {
    if (!cur) return;
    let any = false;
    const items = cur.items.map((it) => { if (it.type === 'cannon' && it.closed) { any = true; return { ...it, closed: null }; } return it; });
    if (any) { cur.items = items; cur.rev++; }
  }

  // ---- the bar ----------------------------------------------------------------------------------------------
  bar.textContent = '';
  bar.classList.add('draw-bar');
  bar.setAttribute('role', 'toolbar');
  bar.setAttribute('aria-label', 'Draw');
  const rowTools = el(doc, 'div', { class: 'draw-row draw-tools', role: 'radiogroup', 'aria-label': 'Tool' });
  const toolKeys = {};
  for (const t of DRAW_TOOLS) {
    const b = el(doc, 'button', { class: 'draw-key', type: 'button', role: 'radio', 'data-tool': t, 'aria-checked': 'false', 'aria-label': TOOL_SAYS[t][0], title: TOOL_SAYS[t][1] }, svg(ICONS[t]));
    b.addEventListener('click', () => setTool(t));
    toolKeys[t] = b; rowTools.appendChild(b);
  }
  const rowInks = el(doc, 'div', { class: 'draw-row draw-inks', role: 'radiogroup', 'aria-label': 'Color' });
  const rowSize = el(doc, 'div', { class: 'draw-row draw-sizes' });
  const sizeIn = el(doc, 'input', { type: 'range', min: 1, max: 40, step: 0.5, value: chosen.sizePx, class: 'draw-range', 'aria-label': 'Width', title: 'How wide the line is' });
  const alphaIn = el(doc, 'input', { type: 'range', min: 0.1, max: 1, step: 0.05, value: chosen.alpha, class: 'draw-range', 'aria-label': 'Opacity', title: 'How opaque the ink is' });
  const sizeDot = el(doc, 'span', { class: 'draw-dot', 'aria-hidden': 'true' });
  rowSize.append(sizeDot, sizeIn, el(doc, 'span', { class: 'draw-fade', 'aria-hidden': 'true' }), alphaIn);
  const rowOpts = el(doc, 'div', { class: 'draw-row draw-opts' });
  const rowActs = el(doc, 'div', { class: 'draw-row draw-acts' });
  const undoKey = el(doc, 'button', { class: 'draw-key', type: 'button', 'aria-label': 'Undo', title: 'Undo (Ctrl or ⌘ Z)' }, svg(ICONS.undo));
  const redoKey = el(doc, 'button', { class: 'draw-key', type: 'button', 'aria-label': 'Redo', title: 'Redo (Shift with Ctrl or ⌘ Z)' }, svg(ICONS.redo));
  const clearKey = el(doc, 'button', { class: 'draw-key', type: 'button', 'aria-label': 'Clear the drawing', title: 'Clear the drawing (Undo brings it back)' }, svg(ICONS.clear));
  const chip = el(doc, 'span', { class: 'draw-chip', role: 'status', 'aria-live': 'polite' });
  const solveKey = el(doc, 'button', { class: 'draw-solve', type: 'button', title: 'Solve: move each cannon, by Newton steps, until its ball comes in at a copy of the cannon as that copy fires; and give each wheel the nearest speed that closes' }, 'Solve');
  rowActs.append(undoKey, redoKey, clearKey, chip, solveKey);
  bar.append(rowTools, rowInks, rowSize, rowOpts, rowActs);

  /** A count with a key either side: { root, set(value) }. */
  function stepper(label, title, lo, hi, step, get, put, show = (v) => String(v)) {
    const root = el(doc, 'span', { class: 'draw-step', role: 'group', 'aria-label': label, title });
    const less = el(doc, 'button', { class: 'draw-step-key', type: 'button', 'aria-label': `${label}: fewer` }, '−');
    const more = el(doc, 'button', { class: 'draw-step-key', type: 'button', 'aria-label': `${label}: more` }, '+');
    const val = el(doc, 'span', { class: 'draw-step-val' });
    const say = () => { const v = get(); val.textContent = `${label} ${show(v)}`; less.disabled = v <= lo + 1e-9; more.disabled = v >= hi - 1e-9; };
    less.addEventListener('click', () => { put(clamp(Math.round((get() - step) / step) * step, lo, hi)); say(); });
    more.addEventListener('click', () => { put(clamp(Math.round((get() + step) / step) * step, lo, hi)); say(); });
    root.append(less, val, more);
    say();
    return { root, say };
  }
  const pickedItem = () => (cur && picked ? cur.items.find((x) => x.id === picked) || null : null);
  /** A count of the thing that is chosen, or of the next one made: read, and changed (one step of undo). */
  const optOf = (type, key, own) => {
    const it = pickedItem();
    return it && it.type === type ? it[own] : chosen[key];
  };
  const setOpt = (type, key, own, v) => {
    chosen[key] = v;
    const it = pickedItem();
    if (it && it.type === type && cur) {
      const next = { ...it, [own]: v };
      if (type === 'cannon') next.closed = null;
      mine(); replaceItem(cur, it.id, next); changed('option');
    }
  };
  const steppers = {
    beads: stepper('Beads', 'Beads that run along the line: none, or so many', 0, 8, 1, () => { const it = pickedItem(); return it && it.type === 'stroke' ? it.beads : chosen.beads; }, (v) => { chosen.beads = v; const it = pickedItem(); if (it && it.type === 'stroke' && cur) { mine(); replaceItem(cur, it.id, { ...it, beads: v }); changed('option'); } }),
    spokes: stepper('Spokes', 'How many spokes the wheel has', 1, 12, 1, () => optOf('wheel', 'spokes', 'n'), (v) => setOpt('wheel', 'spokes', 'n', v)),
    turns: stepper('Turns', 'How many turns the wheel makes in a period of six seconds; under zero it turns the other way', -4, 4, 0.25, () => optOf('wheel', 'turns', 'speed'), (v) => setOpt('wheel', 'turns', 'speed', v), (v) => (Math.abs(v - Math.round(v)) < 1e-9 ? String(Math.round(v)) : v.toFixed(2))),
    balls: stepper('Balls', 'How many balls the cannon fires in a period of six seconds', 1, 8, 1, () => optOf('cannon', 'balls', 'n'), (v) => setOpt('cannon', 'balls', 'n', v)),
    rings: stepper('Rings', 'How many rings the pulse sends out in a period of six seconds', 1, 6, 1, () => optOf('pulse', 'rings', 'n'), (v) => setOpt('pulse', 'rings', 'n', v)),
  };
  const OPTS = { pen: ['beads'], wheel: ['spokes', 'turns'], cannon: ['balls'], pulse: ['rings'], hand: [], eraser: [] };

  function inkRow() {
    rowInks.textContent = '';
    const fr = view.frame(), tc = fr ? fr.tc : null, n = tc && tc.n > 1 ? tc.n : 0, dark = deps.dark ? !!deps.dark() : true;
    const add = (ink, label) => {
      const b = el(doc, 'button', { class: 'draw-ink', type: 'button', role: 'radio', 'data-ink': ink, 'aria-checked': String(chosen.ink === ink), 'aria-label': label, title: label });
      b.style.setProperty('--ink', inkCss(ink, tc, 0, dark));
      b.addEventListener('click', () => setInk(ink));
      rowInks.appendChild(b);
    };
    // (with colours in "Time + Color", as many inks as it has; else the eight of the page's palette)
    const count = n || 8;
    if (chosen.ink[0] === 'c' && Number(chosen.ink[1]) >= count) chosen.ink = 'c0';
    for (let c = 0; c < count; c++) add('c' + c, n ? `Color ${c + 1} of ${n}: every copy shows it as its own color of Time + Color` : `Color ${c + 1}`);
    rowInks.appendChild(el(doc, 'span', { class: 'draw-gap', 'aria-hidden': 'true' }));
    for (const ink of DRAW_FIXED_INKS) add(ink, `${ink === '#ffffff' ? 'White' : ink === '#111318' ? 'Black' : ink === '#f2b134' ? 'Gold' : ink === '#e5484d' ? 'Red' : 'Green'}: the same in every copy`);
    const own = el(doc, 'input', { type: 'color', class: 'draw-own', 'aria-label': 'Another color, the same in every copy', title: 'Another color, the same in every copy', value: chosen.ink[0] === '#' ? chosen.ink : '#7aa2ff' });
    own.addEventListener('input', () => setInk(own.value.toLowerCase()));
    rowInks.appendChild(own);
  }

  function syncBar() {
    for (const t of DRAW_TOOLS) { toolKeys[t].setAttribute('aria-checked', String(chosen.tool === t)); toolKeys[t].tabIndex = chosen.tool === t ? 0 : -1; }
    rowOpts.textContent = '';
    for (const k of OPTS[chosen.tool] || []) { steppers[k].say(); rowOpts.appendChild(steppers[k].root); }
    rowOpts.hidden = !rowOpts.childElementCount;
    rowSize.hidden = chosen.tool === 'hand' || chosen.tool === 'eraser';
    for (const b of rowInks.querySelectorAll('.draw-ink')) b.setAttribute('aria-checked', String(b.dataset.ink === chosen.ink));
    const fr = view.frame(), dark = deps.dark ? !!deps.dark() : true;
    sizeDot.style.setProperty('--ink', fr ? inkCss(chosen.ink, fr.tc, 0, dark) : '#888');
    sizeDot.style.setProperty('--d', `${clamp(chosen.sizePx, 2, 22)}px`);
    sizeDot.style.opacity = String(chosen.alpha);
    undoKey.disabled = !cur || !canUndo(cur) || !!solving;
    redoKey.disabled = !cur || !canRedo(cur) || !!solving;
    clearKey.disabled = !cur || !cur.items.length || !!solving;
    bar.dataset.tool = chosen.tool;
    sayState();
  }

  /** What stands in the way of a closed picture, said in the bar; and whether Solve has anything to do. */
  function sayState() {
    if (solving) return;
    const fr = cur ? view.frame() : null;
    if (!fr || !cur) { chip.textContent = ''; solveKey.hidden = true; return; }
    const g = gapsOf(cur.items, fr.set, fr.locate, fr.loop);
    const open = g.cannons.filter((c) => !c.closed).length, seams = g.wheels.filter((w) => w.seam > 1e-9).length + g.beads.filter((b) => b.seam > 1e-9).length;
    const moving = g.cannons.length + g.wheels.length + g.beads.length + cur.items.filter((x) => x.type === 'pulse').length;
    const todo = open + seams;
    solveKey.hidden = !todo;
    solveKey.disabled = !todo;
    solveKey.classList.toggle('draw-solve-due', !!(todo && fr.loop));
    bar.dataset.loop = fr.loop ? '1' : '0';
    if (!moving) { chip.textContent = ''; chip.title = ''; return; }
    const head = fr.loop ? `loop ${DRAW_PERIOD} s` : 'free';
    chip.title = fr.loop
      ? 'Time + Color has an offset in time: the picture is the same every six seconds. A wheel must then bring a spoke onto a spoke when the period comes round, and a ball may come in at a copy of its cannon as that copy fires: Solve does both.'
      : 'No offset in time: the picture runs on and need not come round. Solve closes a cannon\'s way, so that its ball comes in at a copy of the cannon as it fires.';
    chip.textContent = todo ? `${head} · gap ${fmtGap(g.worst)}` : g.cannons.length ? `${head} · closed` : head;
  }

  function setTool(t) {
    if (!DRAW_TOOLS.includes(t)) return;
    endStroke(false); stand = null; view.setLive(null);
    chosen.tool = t;
    if (pickedItem() && pickedItem().type !== (t === 'pen' ? 'stroke' : t)) picked = null;
    syncBar();
    if (deps.onTool) deps.onTool(t);
  }
  function setInk(ink) {
    chosen.ink = ink;
    const it = pickedItem();
    if (it && cur && chosen.tool !== 'eraser' && chosen.tool !== 'hand') { mine(); replaceItem(cur, it.id, { ...it, ink }); changed('ink'); }
    syncBar();
  }
  sizeIn.addEventListener('input', () => { chosen.sizePx = Number(sizeIn.value) || 6; syncBar(); });
  alphaIn.addEventListener('input', () => { chosen.alpha = clamp(Number(alphaIn.value) || 1, 0.05, 1); syncBar(); });

  /** The drawing has changed: the picture, the store, the bar. */
  function changed(what) {
    view.touch();
    if (deps.redraw) deps.redraw();
    save();
    syncBar();
    if (deps.onAct) deps.onAct(what);
  }
  const doUndo = () => { if (cur && !solving && undo(cur)) { mine(); afterHistory(); changed('undo'); } };
  const doRedo = () => { if (cur && !solving && redo(cur)) { mine(); afterHistory(); changed('redo'); } };
  const doClear = () => { if (cur && !solving && clearDrawing(cur)) { mine(); picked = null; changed('clear'); } };
  /** What undo brought back was folded for the piece as it was then: for the piece as it is. */
  function afterHistory() {
    if (!cur || !curSet) return;
    refold(cur, curSet, curLocate, false); revalue(cur, curSet, curLocate);
    if (picked && !cur.items.some((x) => x.id === picked)) picked = null;
  }
  undoKey.addEventListener('click', doUndo);
  redoKey.addEventListener('click', doRedo);
  clearKey.addEventListener('click', doClear);
  solveKey.addEventListener('click', () => { solve(); });

  // ---- the hand ---------------------------------------------------------------------------------------------
  /** The picture's point under the hand as a point of the piece's frame, and how many pixels a length is there. */
  function under(fr, at) {
    if (!at || !at.p) return null;
    const P = fr.toPiece(at.p), scale = fr.scaleAt(at.p);
    return scale > 0 && P.every(Number.isFinite) ? { P, scale } : null;
  }
  const styleNow = (scale) => ({ ink: chosen.ink, w: chosen.sizePx / scale, a: chosen.alpha, beads: chosen.beads, speed: 1, r: 0 });

  function endStroke(keep) {
    const s = stroke;
    stroke = null;
    if (!s) return;
    view.setLive(null);
    if (!keep || !cur) return;
    const kind = s.line.set.kind, tol = THIN_PX / s.scale;
    const parts = s.line.parts.map((p) => ({ h: p.h, hv: p.hv, pts: thinLine(kind, p.pts, tol) })).filter((p) => p.pts.length >= 3);
    if (!parts.length) return;
    // (a press that did not move is a dot: a stroke of one point)
    for (const p of parts) if (p.pts.length === 3) p.pts.push(p.pts[0], p.pts[1], p.pts[2]);
    mine();
    const item = addItem(cur, { id: 'd' + Date.now().toString(36) + Math.floor(Math.random() * 1296).toString(36), type: 'stroke', ...s.style, parts });
    picked = item ? item.id : null;
    changed('stroke');
  }

  function erase(fr, u) {
    if (!cur) return;
    const ids = hitItems(cur, fr.set, fr.locate, u.P, Math.max(6, 0.5 * chosen.sizePx + 5) / u.scale);
    if (ids.length) { mine(); removeItems(cur, ids); if (ids.includes(picked)) picked = null; changed('erase'); }
  }

  /** The thing that is being stood, as the hand has it now. */
  function standing(fr, s, P1, scale1) {
    const kind = fr.set.kind, way = toward(kind, s.P, P1), far = way.d ? way.s : 0, tap = !(far * s.scale > 4);
    const w = chosen.sizePx / s.scale, base = { ink: chosen.ink, w: Math.min(w, 0.6 * (tap ? 60 / s.scale : far) + 1e-9) || w, a: chosen.alpha };
    const D = way.d || null;
    if (s.type === 'wheel') return makeElement(fr.set, fr.locate, 'wheel', s.P, D, { ...base, r: tap ? 56 / s.scale : far, n: chosen.spokes, speed: chosen.turns });
    if (s.type === 'cannon') {
      // (a ball flies four times as far as the drag is long, in one period; a ball is a little wider than the line)
      const reach = tap ? 260 / s.scale : 4 * far;
      return makeElement(fr.set, fr.locate, 'cannon', s.P, D, { ...base, r: Math.max(1.4 * w, 5 / s.scale), n: chosen.balls, speed: reach, life: 1 });
    }
    const reach = tap ? 90 / s.scale : far;
    void scale1;
    return makeElement(fr.set, fr.locate, 'pulse', s.P, D, { ...base, n: chosen.rings, speed: reach, life: 1 });
  }

  function onPaintStart(at, pointerId, xy) {
    if (solving) return;
    const fr = ensure(), u = fr && under(fr, at);
    if (!u) return;
    const tool = chosen.tool;
    if (tool === 'eraser') { stroke = null; stand = { id: pointerId, type: 'eraser' }; erase(fr, u); return; }
    if (tool === 'pen') {
      const loc = fr.locate(u.P), home = homeOf(fr.set, loc.vi);
      stroke = { id: pointerId, line: beginLine(fr.set, fr.locate, u.P, home.h, home.hv), px: xy.slice(), style: styleNow(u.scale), scale: u.scale, moved: 0 };
      picked = null;
      view.setLive({ parts: stroke.line.parts, style: stroke.style, rev: ++liveRev });
      return;
    }
    if (tool === 'wheel' || tool === 'cannon' || tool === 'pulse') {
      // (a press on a thing of this kind chooses it; anywhere else it stands a new one)
      const ids = cur ? hitItems(cur, fr.set, fr.locate, u.P, HIT_PX / u.scale) : [];
      const hit = ids.map((id) => cur.items.find((x) => x.id === id)).find((x) => x && x.type === tool);
      stand = { id: pointerId, type: tool, P: u.P, scale: u.scale, at: xy.slice(), hit: hit ? hit.id : null, item: null, moved: 0 };
    }
  }
  function onPaintMove(from, to, pointerId, xy) {
    if (solving) return;
    const fr = ensure(), u = fr && under(fr, to);
    if (!u) return;
    if (stroke && stroke.id === pointerId) {
      const d = Math.hypot(xy[0] - stroke.px[0], xy[1] - stroke.px[1]);
      if (d < LEAST_MOVE_PX) return;
      // (how far the hand went, as a length of the surface: the nearer of the chart's sizes at the two ends)
      if (extendLine(stroke.line, u.P, d / Math.min(u.scale, stroke.lastScale || u.scale))) { stroke.moved += d; view.setLive({ parts: stroke.line.parts, style: stroke.style, rev: ++liveRev }); }
      stroke.px = xy.slice(); stroke.lastScale = u.scale;
      return;
    }
    if (!stand || stand.id !== pointerId) return;
    if (stand.type === 'eraser') { erase(fr, u); return; }
    stand.moved = Math.max(stand.moved, Math.hypot(xy[0] - stand.at[0], xy[1] - stand.at[1]));
    if (stand.moved <= 4 && stand.hit) return;
    stand.hit = null;
    stand.item = standing(fr, stand, u.P, u.scale);
    if (stand.item) view.setLive({ items: [stand.item], ways: stand.type === 'cannon' ? [stand.item] : [], rev: ++liveRev });
  }
  function onPaintEnd(pointerId, wasTap, at) {
    if (stroke && stroke.id === pointerId) { endStroke(true); return; }
    if (!stand || stand.id !== pointerId) return;
    const s = stand;
    stand = null;
    view.setLive(null);
    if (s.type === 'eraser' || !cur) return;
    if (s.hit) { picked = s.hit; syncBar(); return; }
    const fr = ensure();
    if (!fr) return;
    const u = at ? under(fr, at) : null;
    const item = s.item || standing(fr, s, u ? u.P : s.P, u ? u.scale : s.scale);
    if (!item) return;
    mine();
    addItem(cur, item);
    picked = item.id;
    changed(s.type);
    void wasTap;
  }

  // ---- Solve ------------------------------------------------------------------------------------------------
  /**
   * Every wheel that leaves a seam gets the nearest speed that closes; every cannon whose way is open is moved until
   * it closes. The cannons' Newton steps are shown one after another. Resolves to { closed, failed, steps, gap }.
   */
  function solve({ show = true } = {}) {
    const fr = ensure();
    if (!fr || !cur || solving) return Promise.resolve(null);
    const tc = fr.tc, tauOf = (hv) => (tc && tc.m > 1 ? tc.vals[hv].t / tc.m : 0);
    const plans = [], changes = [];
    for (const it of cur.items) {
      if (it.type === 'wheel' && fr.loop) { const next = closeWheel(it); if (next.speed !== it.speed) changes.push([it.id, next]); }
      if (it.type === 'stroke' && it.beads > 0 && fr.loop && Math.abs(it.speed - Math.round(it.speed)) > 1e-9) changes.push([it.id, { ...it, speed: Math.round(it.speed) || (it.speed < 0 ? -1 : 1) }]);
      if (it.type === 'cannon' && !it.closed) plans.push({ it, res: solveCannon(fr.set, fr.locate, it, DRAW_PERIOD, { tauOf }) });
    }
    const finish = () => {
      let closed = 0, failed = 0, steps = 0, gap = 0;
      for (const p of plans) { if (p.res.ok) { closed++; changes.push([p.it.id, p.res.el]); steps = Math.max(steps, p.res.steps.length - 1); gap = Math.max(gap, p.res.gap); } else failed++; }
      solving = null;
      view.setLive(null);
      if (changes.length) { mine(); replaceItems(cur, changes); }
      changed('solve');
      if (plans.length) {
        chip.textContent = failed
          ? `${closed ? `${closed} closed, ` : ''}${failed} found no closed way near ${failed === 1 ? 'its' : 'their'} aim`
          : `${fr.loop ? `loop ${DRAW_PERIOD} s` : 'free'} · closed in ${steps} step${steps === 1 ? '' : 's'}`;
      }
      return { closed, failed, steps, gap, wheels: changes.length - closed };
    };
    const most = plans.reduce((n, p) => Math.max(n, p.res.ok ? p.res.steps.length : 0), 0);
    if (!show || !most || typeof setTimeout !== 'function') return Promise.resolve(finish());
    // (the steps, shown: each cannon where the step has it, its way dashed, and how far it still is from closing)
    solving = { k: 0 };
    syncBar();
    solveKey.disabled = true;
    const hide = new Set(plans.filter((p) => p.res.ok).map((p) => p.it.id));
    return new Promise((done) => {
      const tick = () => {
        const k = solving.k, items = [];
        let gap = 0;
        for (const p of plans) {
          if (!p.res.ok) continue;
          const st = p.res.steps[Math.min(k, p.res.steps.length - 1)];
          gap = Math.max(gap, st.gap);
          items.push(restand(fr.set, fr.locate, { ...p.it, speed: st.len / p.it.life, closed: null }, st.q, st.dir));
        }
        view.setLive({ items, ways: items, hide, rev: ++liveRev });
        if (deps.redraw) deps.redraw();
        chip.textContent = `Newton step ${Math.min(k, most - 1)} · gap ${fmtGap(gap)}`;
        if (k >= most - 1) { setTimeout(() => done(finish()), 2 * SOLVE_STEP_MS); return; }
        solving.k++;
        setTimeout(tick, SOLVE_STEP_MS);
      };
      tick();
    });
  }

  // ---- keys -------------------------------------------------------------------------------------------------
  function onKey(ev) {
    if (!deps.isOn || !deps.isOn()) return;
    const t = ev.target;
    if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable)) return;
    if ((ev.metaKey || ev.ctrlKey) && !ev.altKey && (ev.key === 'z' || ev.key === 'Z')) { ev.preventDefault(); if (ev.shiftKey) doRedo(); else doUndo(); }
  }
  if (doc.addEventListener) doc.addEventListener('keydown', onKey);

  inkRow();
  syncBar();

  return {
    /** A drag on the picture draws (or stands a thing, or erases): every tool but the hand. */
    isPainting: () => !!(deps.isOn && deps.isOn()) && chosen.tool !== 'hand' && !solving,
    onPaintStart, onPaintMove, onPaintEnd,
    /** The print, the surface, the assignment or the theme has changed. */
    sync: () => {
      const on = !!(deps.isOn && deps.isOn());
      bar.hidden = !on;
      if (!on) { endStroke(false); stand = null; view.setLive(null); if (saveTimer) { clearTimeout(saveTimer); saveNow(); } return; }
      ensure(); inkRow(); syncBar();
    },
    /** The view has a new piece (another surface, another shape, another assignment). */
    onSet: () => { if (deps.isOn && deps.isOn()) { ensure(); inkRow(); syncBar(); } },
    getDrawing: () => { if (!cur || view.frame()?.set !== curSet) ensure(); return cur; },
    setTool, setInk, solve, undo: doUndo, redo: doRedo, clear: doClear,
    set: (o) => { for (const k of Object.keys(o || {})) if (k in chosen && k !== 'tool' && k !== 'ink') chosen[k] = o[k]; sizeIn.value = String(chosen.sizePx); alphaIn.value = String(chosen.alpha); syncBar(); },
    state: () => {
      const fr = cur ? view.frame() : null, g = fr ? gapsOf(cur.items, fr.set, fr.locate, fr.loop) : null;
      return {
        on: !!(deps.isOn && deps.isOn()), tool: chosen.tool, ink: chosen.ink, sizePx: chosen.sizePx, alpha: chosen.alpha, picked, sig: curSig,
        items: cur ? cur.items.length : 0, strokes: cur ? cur.items.filter((x) => x.type === 'stroke').length : 0,
        wheels: cur ? cur.items.filter((x) => x.type === 'wheel').length : 0, cannons: cur ? cur.items.filter((x) => x.type === 'cannon').length : 0,
        pulses: cur ? cur.items.filter((x) => x.type === 'pulse').length : 0, starter: !!(cur && cur.starter),
        canUndo: !!(cur && canUndo(cur)), canRedo: !!(cur && canRedo(cur)), loop: !!(fr && fr.loop), solving: !!solving,
        gap: g ? g.worst : 0, open: g ? g.cannons.filter((c) => !c.closed).length : 0, closed: g ? g.cannons.filter((c) => c.closed).length : 0,
        chip: chip.textContent, solveShown: !solveKey.hidden,
      };
    },
    /** For a check: the drawing's things as they are kept. */
    items: () => (cur ? cur.items : []),
    saveNow,
  };
}
export { I3 as _I3, fixPoint as _fixPoint, dist as _dist };

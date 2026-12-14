// n-1214-100751. The pixels read back from a canvas can all be right while the canvas itself
// stands outside the window. Compare CSS boxes, independent of backing resolution, the print,
// and how far the user has zoomed the artwork. A chart may legitimately fill its whole canvas.
const TOLERANCE = 4; // CSS px. Allow fractional layout and the small slot's one-pixel border.
const EDGES = ['top', 'bottom', 'left', 'right'];

/** The edges of a fixed main picture fit its window. In a scrolling layout only compare
 * layers within the slot. Prefer a clipped edge to a gap of the same size on the opposite edge. */
export function viewportFault({ pane, viewportW, viewportH, slot, stage, canvases,
  fixed = false, rightInset = 0, hostFoot = 0 }) {
  if (!(viewportW > 0 && viewportH > 0 && slot?.width > 0 && slot.height > 0)) return null;
  let best = null;
  function compare(box, expected, source) {
    for (const edge of EDGES) {
      const delta = (box[edge] - expected[edge]) * (edge === 'left' || edge === 'top' ? -1 : 1);
      const amount = Math.round(Math.abs(delta) * 10) / 10;
      if (!(amount > TOLERANCE) || (best && (amount < best.amount || (amount === best.amount && delta <= 0)))) continue;
      best = { edge, amount, source };
    }
  }
  if (fixed) compare(slot, { left: 0, top: 0, right: viewportW - rightInset, bottom: viewportH - hostFoot }, 'viewport');
  compare(stage, slot, 'stage');
  for (const canvas of canvases) compare(canvas, stage, 'canvas');
  if (!best) return null;
  const offsetPx = best.amount;
  return { pane, severity: 'high', source: best.source, edge: best.edge, offsetPx, score: offsetPx, thresh: TOLERANCE,
    viewportW, viewportH, paneW: Math.round(slot.width), paneH: Math.round(slot.height) };
}

function readLayout(root, doc, win, slots) {
  const vv = win.visualViewport;
  if (doc.hidden || (vv && Math.abs(vv.scale - 1) > 0.01) || doc.getElementById('win')?.hasAttribute('data-sliding')) return null;
  const viewportW = root.clientWidth, viewportH = root.clientHeight;
  if (vv && vv.height < viewportH - 16 && doc.activeElement?.matches('input, textarea, [contenteditable]')) return null;
  const visible = el => {
    if (!el || el.hidden) return false;
    if (typeof el.checkVisibility === 'function') return el.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true });
    const css = win.getComputedStyle(el);
    return css.visibility === 'visible' && css.display !== 'none' && css.opacity !== '0';
  };
  for (const slot of slots) {
    const stage = slot.querySelector(':scope > .stage');
    if (!visible(slot) || !visible(stage)) continue;
    const box = slot.getBoundingClientRect();
    const fixed = slot.id === 'slot-main' && win.getComputedStyle(slot).position === 'fixed';
    if (!fixed && (box.top >= viewportH || box.bottom <= 0 || box.left >= viewportW || box.right <= 0)) continue;
    const split = fixed && !root.classList.contains('full') && doc.getElementById('work')?.dataset.dec === '1';
    const canvases = [];
    for (const c of stage.querySelectorAll('canvas')) {
      if (!visible(c)) continue;
      const rect = c.getBoundingClientRect();
      // A hidden guest can have display:block on its descendants but no layout boxes.
      if (rect.width > 0 && rect.height > 0) canvases.push(rect);
    }
    const fault = viewportFault({ pane: stage.id === 'stage2' ? 'pattern' : 'surface',
      viewportW, viewportH, slot: box, stage: stage.getBoundingClientRect(), canvases, fixed,
      rightInset: split ? parseFloat(win.getComputedStyle(slot).right) || 0 : 0,
      hostFoot: fixed ? parseFloat(win.getComputedStyle(root).getPropertyValue('--host-foot')) || 0 : 0 });
    if (fault) return fault;
  }
  return null;
}

/** Event-driven. No layout read from the animation loop. Require the same fault in two
 * settled observations and report just once until it clears. No timers when settled. */
export function watchViewportFidelity({ rootEl, report }) {
  const doc = rootEl?.ownerDocument, win = doc?.defaultView;
  const slots = win ? ['slot-main', 'slot-small'].map(id => doc.getElementById(id)).filter(Boolean) : [];
  if (!slots.length) return { check() {}, destroy() {} };
  let timer = null, pending = '', reported = '', stopped = false;
  function sample() {
    timer = null;
    const fault = readLayout(rootEl, doc, win, slots);
    if (!fault) { pending = reported = ''; return; }
    const key = [fault.pane, fault.source, fault.edge].join('/');
    if (reported === key) return;
    if (key !== pending) { pending = key; check(); return; }
    reported = key;
    report(fault);
  }
  function check() {
    if (!stopped && timer === null) timer = win.setTimeout(sample, 220);
  }

  const sizes = win.ResizeObserver && new win.ResizeObserver(check);
  const edges = win.IntersectionObserver && new win.IntersectionObserver(check, { threshold: [0, 0.99, 1] });
  const changes = win.MutationObserver && new win.MutationObserver(records => {
    let changed = false;
    for (const r of records) {
      if (r.type === 'childList') {
        for (const node of r.addedNodes) if (node.tagName === 'CANVAS') watch(node);
        changed = true;
      } else if (r.target.getAttribute(r.attributeName) !== r.oldValue) changed = true;
    }
    if (changed) check();
  });
  function watch(el) {
    sizes?.observe(el);
    edges?.observe(el);
    changes?.observe(el, { attributes: true, attributeOldValue: true, attributeFilter: ['style', 'class', 'hidden', 'data-guest'], childList: el.tagName !== 'CANVAS' });
  }
  for (const slot of slots) {
    watch(slot);
    for (const el of slot.querySelectorAll('.stage, canvas')) watch(el);
  }
  const frame = doc.getElementById('win');
  if (frame) changes?.observe(frame, { attributes: true, attributeOldValue: true, attributeFilter: ['data-sliding'] });
  win.addEventListener('resize', check);
  win.visualViewport?.addEventListener('resize', check);
  doc.addEventListener('visibilitychange', check);
  check();
  return { check, destroy() {
    stopped = true;
    if (timer !== null) win.clearTimeout(timer);
    sizes?.disconnect(); edges?.disconnect(); changes?.disconnect();
    win.removeEventListener('resize', check);
    win.visualViewport?.removeEventListener('resize', check);
    doc.removeEventListener('visibilitychange', check);
  } };
}

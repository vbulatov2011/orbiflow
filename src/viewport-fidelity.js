// n-1214-100751. The pixels read back from a canvas can all be right while the canvas itself
// stands outside the window. Compare CSS boxes, independent of backing resolution, the print,
// and how far the user has zoomed the artwork. A chart may legitimately fill its whole canvas.
const TOLERANCE = 4; // CSS px. Allow fractional layout and the small slot's one-pixel border.
const EDGES = ['top', 'bottom', 'left', 'right'];

/** The edges of a fixed main picture fit its window. In a scrolling layout only compare
 * layers within the slot. Prefer clipping to empty space. A translation is one
 * fault with two displaced edges, even when the larger displacement is a gap. */
export function viewportFault({ pane, viewportW, viewportH, slot, inside = slot, stage, canvases,
  fixed = false, rightInset = 0, hostFoot = 0 }) {
  if (!(viewportW > 0 && viewportH > 0 && slot?.width > 0 && slot.height > 0)) return null;
  let best = null;
  function compare(box, expected, source) {
    const sides = {};
    for (const edge of EDGES) {
      const delta = (box[edge] - expected[edge]) * (edge === 'left' || edge === 'top' ? -1 : 1);
      const amount = Math.round(Math.abs(delta) * 10) / 10;
      if (!(amount > TOLERANCE)) continue;
      sides[edge + 'Px'] = delta > 0 ? amount : -amount;
      const direction = delta > 0 ? 'overflow' : 'gap';
      if (!best || (best.direction === direction ? amount > best.amount : direction === 'overflow')) {
        best = { edge, amount, source, direction, sides };
      }
    }
  }
  if (fixed) compare(slot, { left: 0, top: 0, right: viewportW - rightInset, bottom: viewportH - hostFoot }, 'viewport');
  compare(stage, inside, 'stage');
  for (const canvas of canvases) compare(canvas, stage, 'canvas');
  if (!best) return null;
  const offsetPx = best.amount;
  return { pane, severity: 'high', source: best.source, edge: best.edge, direction: best.direction, ...best.sides,
    offsetPx, score: offsetPx, thresh: TOLERANCE,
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
  const observations = [];
  for (const slot of slots) {
    if (slot.id === 'slot-small' && root.classList.contains('full')) continue;
    const stage = slot.querySelector(':scope > .stage');
    if (!visible(slot) || !visible(stage)) continue;
    const box = slot.getBoundingClientRect();
    const style = win.getComputedStyle(slot);
    const fixed = slot.id === 'slot-main' && style.position === 'fixed';
    if (!fixed && (box.top >= viewportH || box.bottom <= 0 || box.left >= viewportW || box.right <= 0)) continue;
    const split = fixed && !root.classList.contains('full') && doc.getElementById('work')?.dataset.dec === '1';
    const canvases = [];
    for (const c of stage.querySelectorAll('canvas')) {
      if (!visible(c)) continue;
      const rect = c.getBoundingClientRect();
      // A hidden guest can have display:block on its descendants but no layout boxes.
      if (rect.width > 0 && rect.height > 0) canvases.push(rect);
    }
    const pane = stage.id === 'stage2' ? 'pattern' : 'surface';
    // The absolutely positioned stage fills the padding box. The small
    // slot's border lies outside it, even at fractional device scales.
    const inside = {
      left: box.left + (parseFloat(style.borderLeftWidth) || 0),
      right: box.right - (parseFloat(style.borderRightWidth) || 0),
      top: box.top + (parseFloat(style.borderTopWidth) || 0),
      bottom: box.bottom - (parseFloat(style.borderBottomWidth) || 0),
    };
    const fault = viewportFault({ pane, inside,
      viewportW, viewportH, slot: box, stage: stage.getBoundingClientRect(), canvases, fixed,
      rightInset: split ? parseFloat(style.right) || 0 : 0,
      hostFoot: fixed ? parseFloat(win.getComputedStyle(root).getPropertyValue('--host-foot')) || 0 : 0 });
    const inView = box.left >= -TOLERANCE && box.top >= -TOLERANCE &&
      box.right <= viewportW + TOLERANCE && box.bottom <= viewportH + TOLERANCE;
    if (fault || (inView && canvases.length && box.width > 0 && box.height > 0 && viewportW > 0 && viewportH > 0)) {
      observations.push({ pane, fault });
    }
  }
  return observations;
}

/** Event-driven. No layout read from the animation loop. Require the same fault in two
 * settled observations and report just once until it clears. No timers when settled. */
export function watchViewportFidelity({ rootEl, report, onFit }) {
  const doc = rootEl?.ownerDocument, win = doc?.defaultView;
  const slots = win ? ['slot-main', 'slot-small'].map(id => doc.getElementById(id)).filter(Boolean) : [];
  if (!slots.length) return { check() {}, beginReplay() {}, destroy() {} };
  let timer = null, stopped = false;
  let pending = new Set(), reported = new Set();
  function sample() {
    timer = null;
    const nextPending = new Set(), nextReported = new Set();
    for (const { pane, fault } of readLayout(rootEl, doc, win, slots) || []) {
      if (!fault) { onFit?.(pane); continue; }
      const key = [pane, fault.source, fault.edge, fault.direction].join('/');
      if (reported.has(key)) { nextReported.add(key); continue; }
      if (!pending.has(key)) { nextPending.add(key); continue; }
      nextReported.add(key);
      report(fault);
    }
    pending = nextPending;
    reported = nextReported;
    if (pending.size) check();
  }
  function check() {
    if (!stopped && timer === null) timer = win.setTimeout(sample, 220);
  }

  const sizes = win.ResizeObserver && new win.ResizeObserver(check);
  // Track scrolling without reading a rectangle on every frame. The small
  // slot can scroll away independently of the sticky main picture.
  const outside = new Set();
  const edges = win.IntersectionObserver && new win.IntersectionObserver(entries => {
    for (const entry of entries) {
      if (!slots.includes(entry.target)) continue;
      if (entry.isIntersecting) outside.delete(entry.target.id);
      else outside.add(entry.target.id);
    }
    check();
  }, { threshold: [0, 0.99, 1] });
  const work = doc.getElementById('work'), catalog = doc.getElementById('famous');
  function visiblePanes(shown2, shown3) {
    // A modal sheet covers or dims the pictures. Its pixels are missing
    // from canvas readbacks even on a screen wide enough to see past it.
    if (doc.hidden || catalog?.open) return 'covered';
    const main = work?.dataset.main;
    if (main !== 'pattern' && main !== 'surface') return 'unknown';
    const big = !outside.has('slot-main');
    const small = !rootEl.classList.contains('full') && !outside.has('slot-small');
    // syncTorus moves the live Pattern under the Unfold controls in
    // slot-main at the tiled endpoint, without changing the selected tab.
    const pattern = shown2 && (main === 'pattern' || work.dataset.torus === 'tiled' ? big : small);
    const surface = shown3 && (main === 'surface' ? big : small);
    return pattern && surface ? 'both' : pattern ? 'pattern' : surface ? 'surface' : 'covered';
  }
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
  return { check, visiblePanes, beginReplay() {
    pending.clear(); reported.clear(); check();
  }, destroy() {
    stopped = true;
    if (timer !== null) win.clearTimeout(timer);
    sizes?.disconnect(); edges?.disconnect(); changes?.disconnect();
    win.removeEventListener('resize', check);
    win.visualViewport?.removeEventListener('resize', check);
    doc.removeEventListener('visibilitychange', check);
  } };
}

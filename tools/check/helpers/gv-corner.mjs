

/** The keys on the Surface's corners: where they stand in the box, and whether a press reaches them. */
export const gvCorner = (pg) => pg.evaluate(() => {
  const g = document.getElementById('stage3').getBoundingClientRect();
  const box = (id) => { const e = document.getElementById(id); if (!e || e.hidden || getComputedStyle(e).display === 'none') return null; const r = e.getBoundingClientRect(); if (!(r.width > 0)) return null; const h = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return { left: r.left - g.left, top: r.top - g.top, right: g.right - r.right, bottom: g.bottom - r.bottom, w: r.width, h: r.height, hit: !!h && (h === e || e.contains(h)) }; };
  const b = document.getElementById('unf-open');
  // (none, why, off: a surface with no unfolding has the key all the same, gray, and it says why: principle 6)
  return { unf: box('unf-open'), zip: box('zip-open'), reset: box('reset3'), text: b.textContent.trim(), name: b.getAttribute('aria-label') || '', icon: !!b.querySelector('svg'), shut: document.getElementById('unfview').hidden, key: window.orbiflow.state().unfold, pressed: b.getAttribute('aria-pressed'), controls: b.getAttribute('aria-controls'), none: b.dataset.none || '', why: b.dataset.why || '', off: b.getAttribute('aria-disabled') || '' };
});

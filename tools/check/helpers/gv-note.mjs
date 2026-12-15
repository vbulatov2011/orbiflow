

/** A question mark's note, as it stands. (Unfold's alone has one since his note of Mon 14 Dec 2026, 15:12: "the
 *  question mark in the zip surface can be removed".) */
export const gvNote = (pg, v) => pg.evaluate((v) => {
  const el = (id) => document.getElementById(id), key = el(v + '-help'), p = el(v + '-pop'), b = p.getBoundingClientRect(), s = el('stage3').getBoundingClientRect(), n = el(v + '-nav').getBoundingClientRect();
  const shown = [...p.querySelectorAll('p')].filter((x) => !x.hidden && getComputedStyle(x).display !== 'none');
  const view = (v === 'unf' ? window.orbiflow.unfold : window.orbiflow.zip).state();
  return { exp: key.getAttribute('aria-expanded'), ctl: key.getAttribute('aria-controls'), hidden: p.hidden, role: p.getAttribute('role'), name: p.getAttribute('aria-label') || '',
    inBox: !p.hidden && b.left >= s.left - 0.5 && b.right <= s.right + 0.5 && b.top >= s.top - 0.5 && b.bottom <= s.bottom + 0.5, above: b.bottom <= n.top + 1, scrolls: p.scrollHeight > p.clientHeight + 1,
    focus: document.activeElement ? document.activeElement.id : '', text: shown.map((x) => x.innerText.replace(/\s+/g, ' ').trim()).join(' '), paras: shown.length, w: Math.round(b.width), h: Math.round(b.height), open: view.open, help: view.help };
}, v);

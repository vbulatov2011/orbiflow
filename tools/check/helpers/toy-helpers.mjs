import { rest } from '../harness.mjs';

// ---- the toy
export function toyHelpers() {
  const lie = (pg) => pg.evaluate(() => {
    const st = window.orbiflow.state(), H = window.innerHeight, W = window.innerWidth, de = document.documentElement;
    const bandEl = document.querySelector('body > [data-ss-colophon]'), band = bandEl ? bandEl.getBoundingClientRect() : null, foot = band ? band.top : H;
    const shown = (el) => { if (!el) return false; const cs = getComputedStyle(el); if (cs.display === 'none' || cs.visibility === 'hidden') return false; const b = el.getBoundingClientRect(); return b.width > 0 && b.height > 0; };
    const r = (el) => { const b = el.getBoundingClientRect(); return { x: b.left, y: b.top, w: b.width, h: b.height, r: b.right, b: b.bottom }; };
    const seen = [], out = [];
    for (const id of ['dec', 'chart-btn', 'tab-pattern', 'tab-surface', 'info-btn', 'print-pick', 'slot-main', 'feats', 'sub3', 'status', 'startover', 'cards', 'cut', 'reset2', 'reset3', 'zip-open']) {
      const el = document.getElementById(id);
      if (!shown(el)) continue;
      seen.push(id);
      const b = el.getBoundingClientRect();
      if (b.top < -0.5 || b.left < -0.5 || b.right > W + 0.5 || b.bottom > foot + 0.5) out.push(id);
    }
    for (const el of document.querySelectorAll('#cards .card[data-open="1"] input, #cards .card-head, #cards .card-pick, #cards .card-tools')) { if (!shown(el)) continue; const b = el.getBoundingClientRect(); if (b.left < -0.5 || b.right > W + 0.5 || b.bottom > foot + 0.5) out.push(el.id || 'a card\'s head'); }
    const app = document.querySelector('.app'), box = (id) => (shown(document.getElementById(id)) ? r(document.getElementById(id)) : null);
    return { toy: st.toy, cls: de.classList.contains('toy'), docScrolls: de.scrollHeight > H + 0.5 || de.scrollWidth > W + 0.5, appScrolls: app.scrollHeight > app.clientHeight + 0.5, slot: box('slot-main'), win: box('win'), bench: box('bench'), cards: box('cards'), status: box('status'), seen, out, foot, band: band ? { y: band.top, h: band.height, b: band.bottom } : null, H, W };
  });
  const still = (g) => !g.docScrolls && !g.appScrolls;
  const sameBox = (a, b) => !!a && !!b && Math.abs(a.x - b.x) < 0.6 && Math.abs(a.y - b.y) < 0.6 && Math.abs(a.w - b.w) < 0.6 && Math.abs(a.h - b.h) < 0.6;
  const px = (b) => (b ? `${Math.round(b.w)} by ${Math.round(b.h)} px at ${Math.round(b.x)}, ${Math.round(b.y)}` : 'not shown');
  // (the row under the title: since Fri 4 Dec 2026 it holds the field alone, with the book at its end)
  const rowOf = (pg) => pg.evaluate(() => {
    const seg = document.querySelector('.ctrl-bar .seg'), a = seg.getBoundingClientRect(), f = document.getElementById('custom-in'), b = f.getBoundingClientRect(), k = document.getElementById('famous-key').getBoundingClientRect();
    return { chips: seg.querySelectorAll('.chip').length, says: f.value, lit: f.dataset.on === '1', slides: seg.scrollWidth > seg.clientWidth + 1, at: seg.scrollLeft, inSight: b.width > 80 && b.left >= -0.5 && b.right <= window.innerWidth + 0.5 && k.left > b.left && k.right <= b.right + 1, h: a.height, w: b.width };
  });
  // (a cut's head is its number and its dots, the tab of the toy: his note of Sun 6 Dec 2026, 15:40. `names`: a name
  // or a kind standing on it in letters; `called`: what a screen reader is told, which has the names)
  const cardsOf = (pg) => pg.evaluate(() => [...document.querySelectorAll('#cards .card')].map((c) => {
    const vis = (el) => !!el && el.getClientRects().length > 0, pick = c.querySelector('.card-pick'), tab = pick.getBoundingClientRect();
    return { id: Number(c.dataset.cut), open: c.dataset.open === '1', names: vis(c.querySelector('.parts')) || vis(c.querySelector('.kind')), dots: pick.querySelectorAll('.dots > i').length, called: pick.getAttribute('aria-label') || '', says: pick.textContent.replace(/\s+/g, ' ').trim(),
      rows: [...c.querySelectorAll('.row')].filter(vis).length, join: vis(c.querySelector('.join')), no: c.querySelector('.no').textContent, tabW: tab.width, tabH: tab.height, top: tab.top, expanded: pick.getAttribute('aria-expanded') };
  }));
  const addBand = (pg) => pg.evaluate(() => { const d = document.createElement('div'); d.setAttribute('data-ss-chrome', '1'); d.setAttribute('data-ss-colophon', ''); d.style.cssText = 'position:sticky;bottom:0;z-index:2147483000;pointer-events:none;height:50px;line-height:50px;text-align:center;font-size:13px'; d.textContent = 'Made by asking an agent'; document.body.appendChild(d); });
  const kept = (pg) => pg.evaluate(() => { try { return localStorage.getItem('orbiflow_toy_v1'); } catch { return 'no storage'; } });
  const cutPair = async (pg, a, b) => { await pg.tap(`.feat[data-key="${a}"]`); await pg.tap(`.feat[data-key="${b}"]`); await pg.waitForFunction(() => window.orbiflow.state().canCut); await pg.tap('#cut'); await rest(pg); };
  return { lie, still, sameBox, px, rowOf, cardsOf, addBand, kept, cutPair };
}

// The card of Play's path (play-path.js): a pace and, on a wallpaper, a dial of its closed lines, each to be taken
// both ways. His note of Sun 6 Dec 2026, 18:41: "maybe like double click on the play button or long hold or
// something that's not obvious, which allows me to specify the play trajectory ... share it with people."
// It opens under the Play key when the key is held (or pressed with the right button, or the menu key).
// Until Fri 11 Dec 2026 it also had a head, a key "The other way", a link to copy and a key "The page's own". His
// notes of that day: 20:22, "simplify the menu I get when doing long hold on play. I, think I just need the speed.
// ... the other parts can be removed, like the play path"; 20:42, "I just saw the mark which lets me select the
// direction, so keep that selector. maybe get rid of the other way ... but can select the pace and direction ...
// it's too wordy." The address still carries the path (rate=, dir=), and a pace below nought there is the other
// way, as before: a link is the address itself.
import { PATH, RATE_SLIDER, RATE_DETENTS, rateOfSlider, sliderOfRate } from './play-path.js';
import { outsideOf, placeUnderBar, watchBar } from './float-place.js';
import { wheelSlide } from './wheel-slide.js';

const NS = 'http://www.w3.org/2000/svg';
const rad = (d) => (d * Math.PI) / 180;
const CARDINALS = Object.freeze([[0, '→'], [90, '↑'], [180, '←'], [270, '↓']]);

/**
 * deps: { pop, key, getPath, setPath, can() → { rate, reverse, dir }, ticks() → degrees,
 *         lineTicks?() → degrees, ways?() → [{ id, label, title, kind }],
 *         ownDir() → degrees | null, activeDir?() → degrees | null, onOpen(), onClose() }
 */
export function createPathPop(deps) {
  const pop = deps.pop;
  if (!pop) return { open() {}, close() {}, isOpen: () => false, sync() {}, state: () => ({ open: false }) };
  const q = (id) => pop.querySelector('#' + id);
  const rate = q('path-rate'), rateOut = q('path-rate-out'), tickRow = q('path-ticks');
  const detentBtns = tickRow ? [...tickRow.querySelectorAll('.path-detent')] : [];
  const dirRow = q('path-dir-row'), dial = q('path-dial');
  const waysBox = (() => {
    let el = q('path-ways');
    if (!el && dirRow) {
      el = pop.ownerDocument.createElement('div');
      el.className = 'path-ways';
      el.id = 'path-ways';
      el.setAttribute('role', 'group');
      el.setAttribute('aria-label', 'Play paths');
      dirRow.appendChild(el);
    }
    return el;
  })();
  if (dial) dial.setAttribute('viewBox', '-56 -56 112 112');
  let open = false, ticks = [], lineTicks = [], ways = [], waySig = '', watch = 0, stopBar = null;
  // (the slider's ends are the pace's: a quarter of the page's own, to sixteen times it)
  rate.min = String(RATE_SLIDER.min); rate.max = String(RATE_SLIDER.max);

  const nearest = (deg) => {
    let best = null;
    for (const t of ticks) { const d = Math.abs(((t - deg + 540) % 360) - 180); if (best === null || d < best.d) best = { d, t }; }
    return best ? best.t : null;
  };

  const activeWayOf = (p) => {
    if (!ways.length) return null;
    if (p.dir === null) return ways.find((w) => w.id === null) || null;
    const match = ways.find((w) => w.id === p.dir);
    if (match) return match;
    if (typeof p.dir === 'string' && p.dir.startsWith('orbit.')) return ways.find((w) => w.id === 'orbit') || null;
    return null;
  };

  function drawDial() {
    const p = deps.getPath();
    const isDeg = typeof p.dir === 'number';
    const activeWay = activeWayOf(p);
    const lineSet = new Set(lineTicks);
    const liveDir = !isDeg && p.dir !== null && typeof deps.activeDir === 'function' ? deps.activeDir() : null;
    const at = isDeg ? nearest(p.dir) : (liveDir !== null ? nearest(liveDir) : deps.ownDir());
    const shown = isDeg
      ? (at === null || at === undefined ? null : p.rate < 0 ? (at + 180) % 360 : at)
      : liveDir !== null
        ? liveDir
        : (at === null || at === undefined ? null : p.rate < 0 ? (at + 180) % 360 : at);
    while (dial.firstChild) dial.removeChild(dial.firstChild);
    const add = (name, attrs) => { const e = document.createElementNS(NS, name); for (const k in attrs) e.setAttribute(k, attrs[k]); dial.appendChild(e); return e; };
    add('circle', { cx: 0, cy: 0, r: 40, class: 'path-ring' });
    for (const [deg, sym] of CARDINALS) {
      if (!ticks.includes(deg)) continue;
      const c = Math.cos(rad(deg)), s = -Math.sin(rad(deg));
      const isActive = isDeg && at === deg;
      const txt = add('text', { x: (49.5 * c).toFixed(2), y: (49.5 * s + 3.2).toFixed(2), class: 'path-cardinal' + (isActive ? ' on' : ''), 'text-anchor': 'middle' });
      txt.textContent = sym;
    }
    for (const t of ticks) {
      const isOn = isDeg && t === at;
      const isLine = lineSet.has(t);
      add('circle', {
        cx: (40 * Math.cos(rad(t))).toFixed(2),
        cy: (-40 * Math.sin(rad(t))).toFixed(2),
        r: isOn ? 4.6 : isLine ? 2.8 : 2.0,
        class: 'path-tick' + (isLine ? ' line' : ' can') + (isOn ? ' on' : ''),
        'data-deg': t,
      });
    }
    if (p.dir !== null && activeWay?.kind === 'orbit') {
      const cw = p.dir === 'cw' ? p.rate > 0 : p.rate < 0;
      const dPath = cw
        ? 'M 0 -22 A 22 22 0 1 1 -19.05 11 M -23.5 3.5 L -19.05 11 L -12 8'
        : 'M 0 -22 A 22 22 0 1 0 19.05 11 M 23.5 3.5 L 19.05 11 L 12 8';
      add('path', { d: dPath, class: 'path-arrow path-orbit' });
    } else if (shown !== null) {
      const c = Math.cos(rad(shown)), s = -Math.sin(rad(shown));
      add('path', { d: `M ${(-22 * c).toFixed(2)} ${(-22 * s).toFixed(2)} L ${(26 * c).toFixed(2)} ${(26 * s).toFixed(2)} M ${(26 * c - 9 * c + 6 * s).toFixed(2)} ${(26 * s - 9 * s - 6 * c).toFixed(2)} L ${(26 * c).toFixed(2)} ${(26 * s).toFixed(2)} L ${(26 * c - 9 * c - 6 * s).toFixed(2)} ${(26 * s - 9 * s + 6 * c).toFixed(2)}`, class: 'path-arrow' + (p.dir === null ? ' own' : '') });
    }
    dial.setAttribute('aria-valuenow', String(at === null || at === undefined ? 0 : at));
    dial.setAttribute('aria-valuetext', p.dir === null ? 'the page\'s own line, the shortest' : isDeg ? `${at} degrees` : (activeWay?.label || String(p.dir)));
  }

  function renderWays(p) {
    if (!waysBox) return;
    waysBox.hidden = ways.length === 0;
    const sig = ways.map((w) => `${w.id === null ? '' : w.id}:${w.label}`).join('|');
    if (sig !== waySig) {
      waySig = sig;
      while (waysBox.firstChild) waysBox.removeChild(waysBox.firstChild);
      for (const w of ways) {
        const b = pop.ownerDocument.createElement('button');
        b.type = 'button';
        b.className = 'path-way';
        b.dataset.way = w.id === null ? '' : String(w.id);
        b.title = w.title || w.label;
        b.textContent = w.label;
        waysBox.appendChild(b);
      }
    }
    const active = p.dir === null ? '' : String(p.dir);
    for (const b of waysBox.children) {
      b.setAttribute('aria-pressed', String(b.dataset.way === active));
    }
  }

  function sync() {
    if (!open) return;
    const p = deps.getPath(), can = deps.can();
    // (the slider is left where the hand put it while that still means the path's pace: in the middle it holds the
    //  page's own over a stretch, and a step of the keyboard must be able to leave it)
    if (rateOfSlider(rate.value) !== Math.abs(p.rate)) rate.value = String(sliderOfRate(p.rate));
    rate.disabled = !can.rate;
    const absRate = Math.abs(p.rate);
    rateOut.textContent = '×' + absRate;
    for (const b of detentBtns) {
      b.disabled = !can.rate;
      b.setAttribute('aria-pressed', String(absRate === Number(b.dataset.rate)));
    }
    ways = can.dir && typeof deps.ways === 'function' ? deps.ways() : [];
    ticks = can.dir ? deps.ticks() : [];
    lineTicks = can.dir && typeof deps.lineTicks === 'function' ? deps.lineTicks() : [];
    const showDir = can.dir && (ticks.length > 0 || ways.length > 0);
    const wasHidden = dirRow.hidden;
    const wasDialHidden = dial.hidden;
    dirRow.hidden = !showDir;
    dial.hidden = !showDir || ticks.length === 0;
    if (showDir) {
      if (!dial.hidden) drawDial();
      renderWays(p);
      dirRow.classList.toggle('no-dial', dial.hidden);
    }
    if (wasHidden !== dirRow.hidden || wasDialHidden !== dial.hidden) place();
  }

  const set = (next) => { deps.setPath({ ...deps.getPath(), ...next }); sync(); };
  rate.addEventListener('input', () => { const p = deps.getPath(); set({ rate: Math.sign(p.rate) * rateOfSlider(rate.value) }); });
  // (after a pointer drag ends inside a detent's band, settle the thumb squarely on the tick; keyboard steps are left free)
  const snapThumb = () => {
    const absRate = Math.abs(deps.getPath().rate);
    if (RATE_DETENTS.includes(absRate)) rate.value = String(sliderOfRate(absRate));
  };
  rate.addEventListener('pointerup', snapThumb);
  rate.addEventListener('pointercancel', snapThumb);
  if (tickRow) tickRow.addEventListener('click', (ev) => {
    const b = ev.target instanceof Element ? ev.target.closest('.path-detent') : null;
    if (!b || b.disabled) return;
    const r = Number(b.dataset.rate);
    if (!Number.isFinite(r) || r <= 0) return;
    const p = deps.getPath();
    rate.value = String(sliderOfRate(r));
    set({ rate: (p.rate < 0 ? -1 : 1) * r });
  });
  if (waysBox) waysBox.addEventListener('click', (ev) => {
    const b = ev.target instanceof Element ? ev.target.closest('.path-way') : null;
    if (!b || b.disabled) return;
    const raw = b.dataset.way;
    set({ dir: raw === '' ? null : (/^\d+$/.test(raw) ? Number(raw) : raw) });
  });
  wheelSlide(rate, { over: rate.parentElement || rate });
  const dialTo = (ev) => {
    const b = dial.getBoundingClientRect(), x = ev.clientX - (b.left + b.width / 2), y = ev.clientY - (b.top + b.height / 2);
    if (Math.hypot(x, y) < 6 || !ticks.length) return;
    const t = nearest(((Math.atan2(-y, x) * 180) / Math.PI + 360) % 360);
    const p = deps.getPath();
    if (t !== null) set({ dir: p.rate < 0 ? (t + 180) % 360 : t });
  };
  let dialHeld = false;
  dial.addEventListener('pointerdown', (ev) => { dialHeld = true; try { dial.setPointerCapture(ev.pointerId); } catch { /* (no capture: the move is read while over the dial) */ } dialTo(ev); ev.preventDefault(); });
  dial.addEventListener('pointermove', (ev) => { if (dialHeld) dialTo(ev); });
  const dialUp = () => { dialHeld = false; };
  dial.addEventListener('pointerup', dialUp); dial.addEventListener('pointercancel', dialUp);
  dial.addEventListener('keydown', (ev) => {
    const d = ev.key === 'ArrowRight' || ev.key === 'ArrowUp' ? 1 : ev.key === 'ArrowLeft' || ev.key === 'ArrowDown' ? -1 : 0;
    if (!d || !ticks.length) return;
    const p = deps.getPath(), at = typeof p.dir === 'number' ? nearest(p.dir) : nearest(deps.ownDir() ?? 0), i = ticks.indexOf(at);
    set({ dir: ticks[(i + d + ticks.length) % ticks.length] });
    ev.preventDefault(); ev.stopPropagation();
  });
  // (Escape shuts it wherever the keyboard is: a key of the card that went gray leaves it on the page)
  const esc = (ev) => { if (open && ev.key === 'Escape') { close(true); ev.preventDefault(); ev.stopPropagation(); } };
  const outside = (ev) => { if (open && outsideOf(ev.target, pop, deps.key)) close(false); };

  // (under the key, or where the bar of keys is right under it, under that: it lay over the two tabs, the prints, the
  //  views and the (i) wherever the row and the bar stand one over the other)
  function place() {
    if (!open) return;
    const p = placeUnderBar(pop, { key: deps.key });
    pop.style.left = Math.round(p.left) + 'px';
    pop.style.top = Math.round(p.top) + 'px';
  }
  function openPop() {
    if (open) return;
    open = true; pop.hidden = false;
    if (deps.key) deps.key.setAttribute('aria-expanded', 'true');
    sync(); place();
    document.addEventListener('pointerdown', outside, true);
    document.addEventListener('keydown', esc, true);
    stopBar = watchBar(pop.ownerDocument, place);
    watch = setInterval(sync, 400);   // (the dial follows the surface as it is reshaped, and the page's own line as the picture is moved)
    if (deps.onOpen) deps.onOpen();
    rate.focus({ preventScroll: true });
  }
  function close(back = false) {
    if (!open) return;
    open = false; pop.hidden = true;
    if (deps.key) deps.key.setAttribute('aria-expanded', 'false');
    document.removeEventListener('pointerdown', outside, true);
    document.removeEventListener('keydown', esc, true);
    if (stopBar) { stopBar(); stopBar = null; }
    clearInterval(watch);
    if (back && deps.key) deps.key.focus({ preventScroll: true });
    if (deps.onClose) deps.onClose();
  }
  return {
    open: openPop, close, sync, isOpen: () => open,
    state: () => ({
      open,
      hold: PATH.hold,
      ticks: ticks.slice(),
      lineTicks: lineTicks.slice(),
      ways: ways.map((w) => ({ id: w.id, label: w.label })),
      dirShown: !dirRow.hidden,
      dialShown: !dial.hidden,
      words: (pop.textContent || '').replace(/\s+/g, ' ').trim(),
    }),
  };
}

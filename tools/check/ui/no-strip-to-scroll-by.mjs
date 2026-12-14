import { section, ok, waitFrames, open, mainTab, rest } from '../harness.mjs';

// ---- no strip to scroll by on this page
section('no strip to scroll by', async () => {
  const phone = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true };
  const lane = (P, picId) => P.evaluate((picId) => {
    const lum = (s) => { const v = s.match(/[\d.]+/g).slice(0, 3).map((x) => { x /= 255; return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; }); return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2]; };
    const contrast = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
    const ground = getComputedStyle(document.body).backgroundColor;
    const pic = document.getElementById(picId).getBoundingClientRect();
    const all = [...document.querySelectorAll('.lane-hint')].map((h) => {
      const cs = getComputedStyle(h), w = h.firstElementChild.getBoundingClientRect(), b = h.getBoundingClientRect();
      const shown = cs.display !== 'none' && cs.visibility !== 'hidden' && w.width > 0;
      const el = shown ? document.elementFromPoint(Math.min(window.innerWidth - 1, w.left + w.width / 2), Math.max(1, Math.min(window.innerHeight - 1, w.top + w.height / 2))) : null;
      return { shown, text: h.textContent.trim(), hidden: h.getAttribute('aria-hidden'), w: [w.left, w.right, w.top, w.bottom], mid: (b.top + b.bottom) / 2, takes: !!(el && (h.contains(el) || el.tagName === 'CANVAS' || el.closest('.stage'))), faint: contrast(cs.color, ground) };
    });
    const st = document.getElementById('status');
    return { n: all.length, shown: all.filter((h) => h.shown).length, mine: all.filter((h) => h.shown && h.mid > pic.top && h.mid < pic.bottom), pic: [pic.left, pic.right, pic.top, pic.bottom], vw: window.innerWidth, wide: document.documentElement.scrollWidth - window.innerWidth, muted: st ? contrast(getComputedStyle(st).color, ground) : 0, words: /(^|\n)\s*scroll\s*(\n|$)/i.test((document.querySelector('main') || document.body).innerText) };
  }, picId);
  const stands = (q) => {
    if (q.mine.length !== 1) return false;
    const h = q.mine[0], cx = (h.w[0] + h.w[1]) / 2, cy = (h.w[2] + h.w[3]) / 2;
    return h.text === 'scroll' && h.hidden === 'true' && h.w[0] >= q.pic[1] + 8 && h.w[1] <= q.vw - 8 && Math.abs(cx - (q.pic[1] + q.vw) / 2) <= 3 && Math.abs(cy - (q.pic[2] + q.pic[3]) / 2) <= 6
      && h.w[3] - h.w[2] > 2.5 * (h.w[1] - h.w[0]) && !h.takes && q.wide <= 0;
  };
  const where = (q) => (q.mine[0] ? `(the word x ${q.mine[0].w[0].toFixed(0)} to ${q.mine[0].w[1].toFixed(0)}, y ${q.mine[0].w[2].toFixed(0)} to ${q.mine[0].w[3].toFixed(0)}; the picture ends at x ${q.pic[1].toFixed(0)} of ${q.vw}, y ${q.pic[2].toFixed(0)} to ${q.pic[3].toFixed(0)})` : `(${q.shown} of ${q.n} words shown, none beside the picture)`);
  const none = (q) => q.n === 0 && !q.words && q.wide <= 0 && q.vw - q.pic[1] >= 8 && q.vw - q.pic[1] <= 14 && Math.abs((q.vw - q.pic[1]) - q.pic[0]) <= 2;
  const edges = (q) => `(the picture x ${q.pic[0].toFixed(0)} to ${q.pic[1].toFixed(0)} of ${q.vw}; ${q.n} words)`;

  const { ctx: lc, page: L } = await open(phone, '', true, true);
  await L.locator('#c2').scrollIntoViewIfNeeded(); await waitFrames(L, 2);
  const qp = await lane(L, 'c2');
  const sq = await L.evaluate(() => { const b = document.getElementById('slot-main').getBoundingClientRect(); return [b.width, b.height]; });
  ok(none(qp) && Math.abs(sq[0] - sq[1]) < 1 && sq[0] >= qp.vw - 24, 'a phone: this page has no strip to scroll by and no word "scroll": the pattern is square and has the page\'s whole width, as far from the screen\'s right edge as from its left', `${edges(qp)} (${sq[0].toFixed(0)} by ${sq[1].toFixed(0)} px)`);
  {
    // (a page of its own, in a touch window wider than a phone. Since his note of Sun 6 Dec 2026, 16:58, a phone
    // that cuts has its page on one screen, with nothing to scroll; a window 620 px wide, a small tablet's or a
    // phone's folded out, has the full page, and with three cuts' cards it is longer than the screen. The window is
    // 900 px tall from the start, so that the picture and the line under it are both in sight, and it is not made
    // taller later: the gesture the browser makes for the check must begin inside its real window, and a window
    // taller than the machine's screen is cut to the screen while the page in it is laid out for the height asked.)
    const { ctx: tc, page: T } = await open({ ...phone, viewport: { width: 620, height: 900 } }, 'k=234567&p=01a.b45.23c.cba&c=3.53323_0_1/4.29601_0_3/4.18903_0_2', true, true);
    await rest(T);
    const cdp = await tc.newCDPSession(T);
    const swipe = async (x, y, d) => {
      const [s0, max] = await T.evaluate(() => [window.scrollY, document.documentElement.scrollHeight - window.innerHeight]);
      await cdp.send('Input.synthesizeScrollGesture', { x, y, yDistance: max - s0 >= d + 10 ? -d : d, gestureSourceType: 'touch', speed: 700 });
      await T.waitForTimeout(350);
      const s1 = await T.evaluate(() => window.scrollY);
      await T.evaluate((y) => window.scrollTo(0, y), s0); await waitFrames(T, 2);
      return Math.abs(s1 - s0);
    };
    await T.evaluate(() => window.orbiflow.setDecompose(true)); await waitFrames(T, 2);
    await rest(T); await waitFrames(T, 3);
    const q = await lane(T, 'c2');
    // (how much of the page is below the screen, from where the page stands: turning the scissors on brought what it
    // put up into sight, which moved the page up a little; page.js, reveal)
    const [room, stood] = await T.evaluate(() => [document.documentElement.scrollHeight - window.innerHeight, window.scrollY]);
    // (a place under the picture: the row where the line of what the page says stands, which keeps its room when the
    // page has nothing to say)
    const at = await T.evaluate(() => { const b = document.getElementById('status').parentElement.getBoundingClientRect(); return [b.left + Math.min(80, b.width / 2), (b.top + b.bottom) / 2, window.innerHeight]; });
    const d = Math.min(150, room - stood - 12);
    if (d >= 60 && q.pic[2] > 0 && at[1] > q.pic[3] + 20 && at[1] < at[2] - 10) {
      const under = await swipe(at[0], at[1], d);
      const onPicture = await swipe((q.pic[0] + q.pic[1]) / 2, (q.pic[2] + q.pic[3]) / 2, d);
      const atEdge = await swipe(q.pic[1] - 14, (q.pic[2] + q.pic[3]) / 2, d);
      ok(under >= 0.6 * d && onPicture <= 2 && atEdge <= 2, 'a touch window 620 px wide with the scissors on, where the page is longer than the screen (a phone that cuts has one screen and nothing to scroll): a finger drawn along the page under the picture scrolls it; drawn along the picture, at its middle or at its right edge where the strip was, it does not', `(${under.toFixed(0)} px; ${onPicture.toFixed(0)} and ${atEdge.toFixed(0)} px; of ${d}; the page is ${room} px longer than the screen and stood ${stood} px down it)`);
    } else ok(false, 'a touch window with the scissors on: a page long enough to scroll, and its line under the picture on the screen, to try a finger on', `(room ${room} px, the page ${stood} px down it; the line at y ${at[1].toFixed(0)}; the picture from y ${q.pic[2].toFixed(0)})`);
    await cdp.detach();
    await tc.close();
  }
  await mainTab(L, 'surface');
  await L.locator('#c3').scrollIntoViewIfNeeded(); await waitFrames(L, 2);
  const qs = await lane(L, 'c3');
  ok(none(qs), 'a phone: under the tab Surface the figure has the page\'s whole width too, and no word beside it', edges(qs));
  await lc.close();

  {
    const { ctx: hc, page: H } = await open({ viewport: { width: 448, height: 880 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }, 'k=234567', true, true);
    await H.evaluate(() => { const d = document.createElement('div'); d.setAttribute('data-ss-chrome', '1'); d.setAttribute('data-ss-colophon', ''); d.style.cssText = 'position:sticky;bottom:0;z-index:2147483000;pointer-events:none;height:50px;line-height:50px;text-align:center;font-size:13px'; d.textContent = 'Made by asking an agent'; document.body.appendChild(d); });
    await rest(H);
    const f = await H.evaluate(() => { const r = (q) => document.querySelector(q).getBoundingClientRect(); return { doc: document.documentElement.scrollHeight, end: r('[data-ss-colophon]').bottom + window.scrollY, H: window.innerHeight, pic: r('#slot-main').width, bar: r('.win-bar').bottom, band: r('[data-ss-colophon]').top, lines: new Set([...document.querySelectorAll('.seg .chip')].map((c) => Math.round(c.getBoundingClientRect().top))).size }; });
    ok(f.doc <= f.H && f.end <= f.H - 16 && f.bar <= f.band + 0.5 && f.pic >= 420, 'his phone (448 by 880 px) inside the viewer: the page as it opens fits the one window, the viewer\'s band and all, with the picture 50 px wider than it was', `(the page ends at ${Math.round(f.end)} px of ${f.H}; the picture ${f.pic.toFixed(0)} px wide; the surfaces on ${f.lines} lines; the bar under the picture ends at ${Math.round(f.bar)}, the band begins at ${Math.round(f.band)})`);
    await hc.close();
  }
  const { ctx: tc, page: T } = await open({ viewport: { width: 834, height: 1194 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true }, '', true, true);
  const qt = await lane(T, 'c2');
  ok(none(qt), 'a tablet held upright (834 px, a finger): no strip and no word either', edges(qt));
  await tc.close();
  const { ctx: wc2, page: W } = await open({ viewport: { width: 1280, height: 800 } }, '', true, true);
  const qw = await lane(W, 'c2');
  await wc2.close();
  const { ctx: nc, page: N } = await open({ viewport: { width: 500, height: 800 } }, '', true, true);
  const qn = await lane(N, 'c2');
  await nc.close();
  ok(qw.n === 0 && !qw.words && qn.n === 0 && !qn.words && qn.vw - qn.pic[1] <= 30, 'a wide screen and a narrow window under a mouse have no strip and no word', `(the narrow window's picture ends ${Math.round(qn.vw - qn.pic[1])} px from its edge)`);
}, 14);

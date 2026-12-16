import { base, section, browser, errors, ok, waitFrames, aboutRest, open, state, rest } from '../harness.mjs';
import { toyHelpers } from '../helpers/toy-helpers.mjs';

section('the toy: links, viewer band, wide screen', async () => {
  const phone = { viewport: { width: 448, height: 880 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true };
  const { lie, still, px, rowOf, addBand, kept } = toyHelpers();
  let g;
  {
    const { ctx: lc, page: L } = await open(phone, 'k=o33&toy=1', true, true);
    await rest(L);
    const s = await state(L), l = await lie(L);
    ok(s.toy && s.sig === 'o33' && still(l) && l.out.length === 0 && (await kept(L)) === null, 'a link that ends in toy=1 opens the page as a toy on any device, and the device keeps nothing for it', `(${s.address})`);
    await lc.close();
    const { ctx: bc, page: B } = await open(phone, 'toy', true, true);
    const b = await state(B);
    ok(b.toy && b.sig === '*642' && b.address === 'k=*642&p=k0-k1-k2&c=&print=jets&tc=c2.0.0.1_t2.0.0.1&toy=1', '#toy alone asks for it too, on the surface the page opens with', `(${b.address})`);
    await bc.close();
    const qc = await browser.newContext(phone), Q = await qc.newPage();
    Q.on('pageerror', (e) => errors.push('toy: ' + e.message));
    await Q.goto(base + (base.includes('?') ? '&' : '?') + 'toy', { waitUntil: 'load' });
    await Q.waitForFunction(() => window.orbiflow && window.orbiflow.state); await waitFrames(Q, 2);
    const q0 = await state(Q), had = await Q.evaluate(() => /(^|[?&])toy($|[&=])/.test(location.search));
    await Q.evaluate(() => window.orbiflow.setToy(false)); await rest(Q);
    const q1 = await state(Q), has = await Q.evaluate(() => /(^|[?&])toy($|[&=])/.test(location.search));
    ok(q0.toy && had && !q1.toy && !has, '?toy asks for it as well; and when the toy is then let go, the ?toy leaves the address, so that the page does not open as a toy again');
    await qc.close();
  }
  {
    const cut3 = 'k=234567&p=01a.b45.23c.cba&c=3.53323_0_1/4.29601_0_3/4.18903_0_2&toy=1';
    const { ctx: vc, page: V } = await open({ viewport: { width: 448, height: 800 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }, cut3, true, true);
    await addBand(V); await rest(V);
    let v = await lie(V);
    ok(v.toy && (await state(V)).cuts.length === 3 && still(v) && v.out.length === 0 && v.band.h >= 49.5 && Math.abs(v.band.b - v.H) < 1 && v.cards.b <= v.band.y + 0.5, 'with the band Spacesheep\'s viewer adds at the foot of a framed page: the band keeps its room, and the whole toy, with three cuts, ends above it', `(the band from ${Math.round(v.band.y)} px of ${v.H}; the cuts' box ends at ${Math.round(v.cards.b)})`);
    ok(v.slot.h < v.slot.w - 20 && v.slot.h >= 140 && v.slot.w >= 448 - 24, 'on a screen this short the picture gives way, and nothing else does', `(${px(v.slot)})`);
    await V.evaluate(() => window.orbiflow.about.open()); await V.waitForFunction(() => window.orbiflow.state().info === true); await waitFrames(V, 2); await aboutRest(V);
    g = await V.evaluate(() => { const s = document.querySelector('#about .about-sheet').getBoundingClientRect(), b = document.querySelector('[data-ss-colophon]').getBoundingClientRect(); return { sheet: s.bottom, top: s.top, band: b.top }; });
    ok(g.sheet <= g.band + 0.5 && g.sheet > g.band - 2 && g.top >= 0, 'and so does the ⓘ\'s card: it comes up from the band\'s head, not from under it', `(the card ends at ${Math.round(g.sheet)}, the band begins at ${Math.round(g.band)})`);
    await vc.close();
    const { ctx: mc, page: M } = await open({ viewport: { width: 360, height: 640 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }, cut3, true, true);
    await addBand(M); await rest(M);
    v = await lie(M);
    ok(still(v) && v.out.length === 0 && v.slot.h >= 140, 'a small phone, 360 by 640 px, with the band: still one screen, the picture smaller', `(${px(v.slot)})`);
    await mc.close();
    const { ctx: tc, page: T } = await open({ viewport: { width: 360, height: 470 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }, cut3, true, true);
    await rest(T);
    v = await lie(T);
    g = await T.evaluate(() => { const app = document.querySelector('.app'); app.scrollTop = 1e5; const c = document.getElementById('cards').getBoundingClientRect(); return { at: app.scrollTop, cards: c.bottom, H: window.innerHeight }; });
    ok(!v.docScrolls && v.appScrolls && g.at > 0 && g.cards <= g.H + 0.5 && Math.abs(v.slot.h - 140) < 1, 'a screen too small for the least of everything (360 by 470 px): the picture keeps its least height and the page scrolls in itself, so the cuts can still be reached', `(scrolled ${Math.round(g.at)} px; the picture ${px(v.slot)})`);
    await tc.close();
  }
  {
    const cut3 = 'k=234567&p=01a.b45.23c.cba&c=3.53323_0_1/4.29601_0_3/4.18903_0_2&toy=1';
    const { ctx: wc, page: W } = await open({ viewport: { width: 1280, height: 800 } }, cut3, true, true);
    await rest(W);
    let w = await lie(W);
    const wr = await rowOf(W);
    g = await W.evaluate(() => { const s = document.getElementById('slot-small').getBoundingClientRect(), c = document.getElementById('cards').getBoundingClientRect(), win = document.getElementById('win').getBoundingClientRect(); return { small: s.width > 200 && s.height > 150 && s.left >= win.right, under: c.top >= s.bottom - 1, beside: c.left >= win.right }; });
    ok(w.toy && still(w) && w.out.length === 0 && wr.chips === 0 && wr.inSight && !wr.slides && g.small && g.under && g.beside, 'a wide screen: the toy is one screen there too; the field stands alone under the title, the other picture stands beside the main one and the cuts under it', `(the picture ${px(w.slot)})`);
    await W.setViewportSize({ width: 800, height: 700 }); await waitFrames(W, 4);
    const r0 = await rowOf(W);
    await W.mouse.move(400, 70); await W.mouse.wheel(0, 240); await W.waitForTimeout(250);
    const r1 = await rowOf(W);
    w = await lie(W);
    ok(r0.chips === 0 && r0.inSight && !r0.slides && r1.at === r0.at && still(w) && (await W.evaluate(() => window.scrollY)) === 0, 'a narrower window with a mouse: the toy is one screen there too, the field and its book in sight, and a wheel turned over that row moves nothing', `(the field ${Math.round(r0.w)} px wide)`);
    await wc.close();
    const { ctx: sc2, page: S2 } = await open({ viewport: { width: 880, height: 448 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }, cut3, true, true);
    await rest(S2);
    const s = await lie(S2);
    ok(still(s) && s.out.length === 0 && s.cards.x >= s.win.r - 1 && s.slot.h >= 110, 'a phone held sideways: the cuts stand beside the picture, and it is still one screen', `(the picture ${px(s.slot)}; the cuts' box ${px(s.cards)})`);
    await sc2.close();
  }
}, 16);

import { section, ok, waitFrames, open, rest } from '../harness.mjs';

// ---- a pencil that hovers (his note of Sat 5 Dec 2026, 09:05, of the iPad: the page should show something where
// the Apple Pencil hovers, before it touches). An iPad says it cannot hover, so none of the page's hover styles
// applies there (they stand under "@media (hover: hover)"); once a pen is seen above the glass the page gives them to
// <html class="pen-hover">, and over the pictures a small ring stands under the tip: larger where a tap would do
// something, a dot where a stroke would paint.
section('a pencil that hovers', async () => {
  const { ctx: hc, page: H } = await open({ viewport: { width: 1180, height: 820 }, deviceScaleFactor: 2, hasTouch: true }, 'k=3333', true, true);
  await rest(H);
  const cdp = await hc.newCDPSession(H);
  const mid = (sel) => H.evaluate((q) => { const r = document.querySelector(q).getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }, sel);
  const pen = async (x, y) => { await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y, pointerType: 'pen', button: 'none', buttons: 0 }); await waitFrames(H, 2); };
  const ringOf = () => H.evaluate(() => { const r = document.querySelector('.pen-ring'); if (!r) return null; const q = r.getBoundingClientRect(); return { hidden: r.hidden || getComputedStyle(r).display === 'none', x: q.left + q.width / 2, y: q.top + q.height / 2, w: q.width, act: r.dataset.act || '', takes: getComputedStyle(r).pointerEvents }; });
  const h0 = await H.evaluate(() => ({ ...window.orbiflow.penHover(), cls: document.documentElement.classList.contains('pen-hover') }));
  let [x, y] = await mid('#tab-surface');
  await pen(x - 4, y); await pen(x, y);
  const h1 = await H.evaluate(() => ({ ...window.orbiflow.penHover(), cls: document.documentElement.classList.contains('pen-hover') }));
  ok(!h0.on && !h0.cls && h1.on && h1.cls && h1.widened > 0, 'until a pen is seen nothing is changed; a pencil that hovers over the page is seen, and the page\'s hover styles are given to it', `(${h1.widened} rules that were for a mouse alone)`);
  [x, y] = await mid('#c2');
  await pen(x + 40, y + 30); await pen(x + 46, y + 32);
  const r1 = await ringOf();
  ok(r1 && !r1.hidden && Math.abs(r1.x - (x + 46)) < 2 && Math.abs(r1.y - (y + 32)) < 2 && r1.takes === 'none', 'over the picture a ring stands under its tip, and takes no tap for itself', r1 ? `(${Math.round(r1.w)} px across, ${Math.abs(r1.x - (x + 46)).toFixed(1)} px from the tip)` : '(no ring)');
  await pen(x + 90, y - 60);
  const r2 = await ringOf();
  ok(r2 && !r2.hidden && Math.abs(r2.x - (x + 90)) < 2 && Math.abs(r2.y - (y - 60)) < 2, 'and follows it');
  // (Fluid: a stroke would paint there, and the ring is a dot)
  await H.evaluate(() => window.orbiflow.setPrint('fluid'));
  await H.waitForFunction(() => window.orbiflow.state().print === 'fluid' && window.orbiflow.fluid().ready && window.orbiflow.fluid().active);
  await waitFrames(H, 2);
  await pen(x + 60, y + 10); await pen(x + 64, y + 12);
  const r3 = await ringOf();
  ok(r3 && !r3.hidden && r3.act === 'draw' && r3.w < r1.w, 'in Fluid, with the pencil\'s key lit, the ring is a dot: a stroke would paint there', r3 ? `(${Math.round(r3.w)} px, "${r3.act}")` : '(no ring)');
  // (off the pictures there is no ring; and a finger ends it)
  [x, y] = await mid('#custom-in');
  await pen(x, y); await pen(x + 2, y);
  const r4 = await ringOf();
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 300, y: 300, id: 1 }] });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await waitFrames(H, 2);
  const h5 = await H.evaluate(() => ({ ...window.orbiflow.penHover(), cls: document.documentElement.classList.contains('pen-hover') }));
  ok(r4 && r4.hidden && !h5.on && !h5.cls, 'off the pictures the ring is gone, and a finger on the glass puts the hover styles away again (a finger leaves no hover behind)');
  await hc.close();
}, 8);

import { section, ok, openBare, rest } from '../harness.mjs';

section('his note of Mon 7 Dec 2026, 21:28: a mouse\'s wheel spun fast zooms all the way ("sometimes zooming in out, and other times ... rotating"): a notch the system speeds up is no trackpad', async () => {
  // (wheel events as Chrome on a Mac tells of a mouse's: a slow notch is 4 px, one sped up tenfold 40 px, and the
  // old count is 120 for a notch either way. The page takes them as they come. What each event was taken for is
  // read as it is handed over: a zoom moves the view's own numbers too, so those say nothing of a slide.)
  const told = (v) => (typeof v === 'number' && Number.isFinite(v) ? v.toFixed(3) : String(v));
  const fresh = async (hash) => { const r = await openBare({ viewport: { width: 1280, height: 860 } }, hash); await r.page.evaluate(() => { window.__fnWheelAsIs = true; }); await rest(r.page); return r; };
  const spin = (P, x, y, events, gapMs = 16) => P.evaluate(async ({ x, y, events, gapMs }) => {
    const el = document.elementFromPoint(x, y), kinds = [];
    for (const [dy, w, dx = 0] of events) {
      const e = new WheelEvent('wheel', { bubbles: true, cancelable: true, clientX: x, clientY: y, deltaX: dx, deltaY: dy, deltaMode: 0 });
      Object.defineProperty(e, 'wheelDeltaY', { value: w }); Object.defineProperty(e, 'wheelDeltaX', { value: -3 * dx });
      el.dispatchEvent(e);
      kinds.push(window.orbiflow.disc.wheelKind());
      await new Promise((r) => setTimeout(r, gapMs));
    }
    return kinds.join(' ');
  }, { x, y, events, gapMs });
  const all = (kinds, k) => kinds.length > 0 && kinds.split(' ').every((x) => x === k);
  const HIS = [[-4.000244140625, 120], [-40, 120], [-40, 120], [-80, 240]];          // (five notches away from the hand)
  const BACK = HIS.map(([dy, w]) => [-dy, -w]);
  const grown = Math.exp(5 * 0.14);
  const viewOf = (P) => P.evaluate(() => Array.from(window.orbiflow.model().st.view).map((v) => +v));
  const apart = (a, b) => Math.max(...a.map((v, i) => Math.abs(v - b[i])));
  const zoomOf = (P) => P.evaluate(() => window.orbiflow.state().zoom);
  for (const [what, hash] of [['2∗2 on the globe, the Jets, as he had it', 'k=2*2&print=jets'], ['∗237 in the disc', 'k=*237&print=chain']]) {
    const { ctx, page: P } = await fresh(hash);
    const b = await P.locator('.stage-disc').boundingBox(), cx = b.x + b.width / 2, cy = b.y + b.height / 2;
    const z0 = await zoomOf(P);
    const k1 = await spin(P, cx, cy, HIS); await rest(P);
    const z1 = await zoomOf(P);
    ok(all(k1, 'mouse') && Math.abs(z1 / z0 - grown) < 0.02 * grown, `${what}: a spin of five notches, the second already sped up tenfold (40 px), is the wheel all through, and zooms in by all five (the notch of 40 px was taken for two fingers, and the rest of the spin with it: the picture slid or turned)`, `(zoom ${told(z0)} to ${told(z1)}, ${told(grown)} times asked; taken for: ${k1})`);
    await P.waitForTimeout(300);
    const k2 = await spin(P, cx, cy, BACK); await rest(P);
    const z2 = await zoomOf(P);
    ok(all(k2, 'mouse') && Math.abs(z2 - z0) < 0.02 * z0, `${what}: the same spin toward the hand zooms out to where it was`, `(zoom ${told(z2)}; taken for: ${k2})`);
    // a spin that goes on after a rest, fast from its first notch
    await P.waitForTimeout(300);
    const k3 = await spin(P, cx, cy, [[-40, 120], [-40, 120]]); await rest(P);
    const z3 = await zoomOf(P);
    ok(all(k3, 'mouse') && Math.abs(z3 / z2 - Math.exp(0.28)) < 0.02, `${what}: a spin that goes on after a rest, fast from its first notch, zooms too: the wheel is what told last`, `(zoom ${told(z2)} to ${told(z3)}; taken for: ${k3})`);
    // two fingers still slide, also where their numbers fall on a notch
    await P.waitForTimeout(300);
    const v3 = await viewOf(P);
    const k4 = await spin(P, cx, cy, [[6, -18], [14, -42], [40, -120], [40, -120], [22, -66], [8, -24]]); await rest(P);
    const z4 = await zoomOf(P), v4 = await viewOf(P);
    ok(all(k4, 'pad') && Math.abs(z4 - z3) < 1e-9 && apart(v4, v3) > 1e-3, `${what}: two fingers on a trackpad still slide the picture and zoom nothing, through the 40 px of a fast swipe`, `(zoom ${told(z4)}; the view ${apart(v4, v3).toExponential(1)} off; taken for: ${k4})`);
    // and after two fingers, 40 px after a rest are two fingers; a slow notch is the wheel again
    await P.waitForTimeout(300);
    const k5 = await spin(P, cx, cy, [[40, -120], [40, -120]]); await rest(P);
    const z5 = await zoomOf(P);
    await P.waitForTimeout(300);
    const k6 = await spin(P, cx, cy, [[4.000244140625, -120], [40, -120]]); await rest(P);
    const z6 = await zoomOf(P);
    ok(all(k5, 'pad') && Math.abs(z5 - z4) < 1e-9 && all(k6, 'mouse') && Math.abs(z6 / z5 - Math.exp(-0.28)) < 0.02, `${what}: after two fingers, 40 px after a rest are two fingers still; a slow notch says it is the wheel again, and the fast notch after it zooms`, `(taken for: ${k5}, zoom ${told(z5)}; then for: ${k6}, zoom ${told(z6)})`);
    await ctx.close();
  }
  { // (a page on which nothing has told yet: what could be either is the wheel)
    const { ctx, page: P } = await fresh('k=*237&print=chain');
    const b = await P.locator('.stage-disc').boundingBox(), cx = b.x + b.width / 2, cy = b.y + b.height / 2;
    const z0 = await zoomOf(P);
    const k = await spin(P, cx, cy, [[-40, 120], [-40, 120], [-40, 120]]); await rest(P);
    const z1 = await zoomOf(P);
    ok(all(k, 'mouse') && Math.abs(z1 / z0 - Math.exp(0.42)) < 0.03, 'a page just opened, and the wheel spun fast at once: nothing has told yet, and 40 px with nothing sideways are the wheel', `(zoom ${told(z0)} to ${told(z1)}; taken for: ${k})`);
    await ctx.close();
  }
  { // (the Surface's figure reads the wheel with the same reader)
    const { ctx, page: P } = await fresh('k=333&tab=surface');
    const b = await P.locator('#c3').boundingBox();
    const cam = () => P.evaluate(() => { const v = window.orbiflow.stage.view; return { zoom: v.zoom, turn: [v.az, v.el, v.roll].map((t) => (+t || 0).toFixed(5)).join() }; });
    const c0 = await cam();
    await spin(P, b.x + b.width / 2, b.y + b.height / 2, HIS.slice(0, 3)); await rest(P);
    const c1 = await cam();
    ok(c1.zoom > c0.zoom * 1.45 && c1.turn === c0.turn, 'on the Surface the same spin zooms the figure in by its three notches and turns nothing (the notches of 40 px turned it)', `(zoom ${told(c0.zoom)} to ${told(c1.zoom)}; turned: ${c1.turn === c0.turn ? 'no' : 'YES'})`);
    await ctx.close();
  }
});

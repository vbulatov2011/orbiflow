import { section, ok, waitFrames, open, state, rest } from '../harness.mjs';
import { middleOf } from '../helpers/middle-of.mjs';
import { secondNoteHelpers } from '../helpers/second-note-helpers.mjs';

// ---- two fingers turn the pattern (his note, Thu 3 Dec 2026: "I just tried using two fingers to rotate on my iPad
// and it didn't work. So I kind of want the rotation to work on the pattern. Actually, rotation should work in all,
// in all of them"). The disc is tried with his second note's state, above; here the other two charts, a surface with
// cusps, the flat one, and real touches (through the browser's own pipeline, on a screen the size of an iPad's).
section('two fingers turn the pattern', async () => {
  const { conesOf } = secondNoteHelpers();
  const A = Math.PI / 6, D_PX = 90;
  const midOf = middleOf;
  /** Two fingers, D_PX either side of `mid`, turn about it by the angle a (counter-clockwise), in ten steps, rest and lift (let go while they turn, they leave the picture turning on: his note of Sat 5 Dec 2026, 22:46). */
  const twist = (pg, mid, a) => pg.evaluate(async ([mx, my, d, a]) => {
    const el = document.elementFromPoint(mx, my), fr = () => new Promise((res) => requestAnimationFrame(() => requestAnimationFrame(() => res())));
    const ev = (type, id, t) => el.dispatchEvent(new PointerEvent(type, { pointerId: id, pointerType: 'touch', isPrimary: id === 41, clientX: mx + d * Math.cos(t), clientY: my - d * Math.sin(t), bubbles: true, cancelable: true, button: 0, buttons: type === 'pointerup' ? 0 : 1 }));
    ev('pointerdown', 41, 0); ev('pointerdown', 42, Math.PI); await fr();
    for (let i = 1; i <= 10; i++) { const t = (a * i) / 10; ev('pointermove', 41, t); ev('pointermove', 42, t + Math.PI); await fr(); }
    for (let i = 0; i < 120 && window.orbiflow.state().moving; i++) await fr();
    await new Promise((res) => setTimeout(res, 140));
    ev('pointerup', 42, a + Math.PI); await fr(); ev('pointerup', 41, a); await fr();
  }, [mid[0], mid[1], D_PX, a]);
  /** The same with real touches: the browser makes the pointers itself, and may take the gesture for its own (a zoom of the page). */
  const twistReal = async (pg, mid, a) => {
    const cdp = await pg.context().newCDPSession(pg);
    const at = (t) => ({ x: mid[0] + D_PX * Math.cos(t), y: mid[1] - D_PX * Math.sin(t) });
    const both = (t) => [{ ...at(t), id: 1 }, { ...at(t + Math.PI), id: 2 }];
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [both(0)[0]] });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: both(0) }); await waitFrames(pg, 2);
    for (let i = 1; i <= 10; i++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: both((a * i) / 10) }); await waitFrames(pg, 2); }
    await pg.waitForFunction(() => !window.orbiflow.state().moving, null, { timeout: 8000 });
    await pg.waitForTimeout(140);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [both(a)[0]] }); await waitFrames(pg, 2);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await waitFrames(pg, 2);
    await cdp.detach();
  };
  const turnedBy = (cones, a) => cones.map((c) => [c[0], c[1] * Math.cos(a) - c[2] * Math.sin(a), c[1] * Math.sin(a) + c[2] * Math.cos(a), c[3]]);
  const pad = { viewport: { width: 834, height: 1194 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }, desk = { viewport: { width: 1440, height: 900 } };
  for (const [what, hash, real, least] of [
    ['the half-plane', 'k=3333&print=chain&chart=uhp', false, 1e-5],
    ['the Klein disc', 'k=3333&print=chain&chart=klein', false, 1e-5],
    ['23∞ in the half-plane, its cusp upright', 'k=23i&print=chain&chart=uhp', false, 1e-5],
    ['2222, the flat one', 'k=2222&print=chain', false, 1e-9],
    ['an iPad, real touches, the chainmail in the disc', 'k=3333&print=chain', true, 1e-4],
    ['an iPad, real touches, the commas in the disc (the pane draws them)', 'k=3333&print=commas', true, 1e-4],
    ['an iPad, real touches, the half-plane', 'k=3333&print=chain&chart=uhp', true, 1e-4],
  ]) {
    const { ctx: tc, page: T } = await open(real ? pad : desk, hash, true, true);
    await rest(T);
    const flat = (await state(T)).kind === 'E';
    const dist = flat ? (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]) : (p, q) => Math.acosh(Math.max(1, p[2] * q[2] - p[0] * q[0] - p[1] * q[1]));
    const near = (c) => (flat ? Math.hypot(c[1], c[2]) < 3 : c[3] < Math.cosh(2.4));
    const off = (now, want) => Math.max(...want.filter(near).map((c) => Math.min(9, ...now.filter((q) => q[0] === c[0]).map((q) => dist(q.slice(1), c.slice(1))))));
    const begin = await conesOf(T, 9), mid = await midOf(T);
    if (real) await twistReal(T, mid, A); else await twist(T, mid, A);
    await rest(T);
    const now = await conesOf(T, 9), st = await state(T);
    const page = await T.evaluate(() => ({ scale: window.visualViewport ? window.visualViewport.scale : 1, y: window.scrollY }));
    const o = off(now, turnedBy(begin, A)), stay = off(now, begin);
    ok(begin.filter(near).length >= 4 && o < least && stay > 0.3 && st.sel.length === 0 && page.scale === 1 && page.y === 0, `${what}: two fingers either side of the middle of the picture turn about each other by 30°, and the pattern turns with them, 30° about that point${real ? '; the browser has not taken the gesture for a zoom or a scroll of the page' : ''}`, `(${begin.filter(near).length} cone points within ${o.toExponential(1)} of the opening picture turned by 30°; ${stay.toFixed(2)} from it as it was)`);
    if (/print=commas/.test(hash) && !flat) { const gp = await T.evaluate(() => window.orbiflow.paneGap()); ok(gp && gp.gap < 1e-6, `${what}: the pane's print has turned with this page's names`, gp ? `(${gp.gap.toExponential(1)} apart)` : ''); }
    if (/2222|iPad, real touches, the chainmail/.test(what)) {
      // (the address keeps the turn: opened from it, the picture is the turned one)
      const { ctx: ac, page: G } = await open(real ? pad : desk, st.address, true, true);
      await rest(G);
      const again = off(await conesOf(G, 9), now);
      ok(again < 1e-4, `${what}: the address keeps the turn: opened from it, the picture stands as the fingers left it`, `(${again.toExponential(1)} off; ${st.address.replace(/^.*?[&]v=/, 'v=').replace(/[&].*$/, '')})`);
      await ac.close();
    }
    await tc.close();
  }
}, 12);

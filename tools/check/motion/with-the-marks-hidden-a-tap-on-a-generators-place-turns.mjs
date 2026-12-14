import { section, ok, waitFrames, openBare, rest } from '../harness.mjs';

// -- his notes of Mon 7 Dec 2026, 16:59: "When the generators are not showing, maybe I shouldn't have this
// rotational, uh, part", and 17:00: "When the generators are off the overlay, uh, I don't need to have the image
// rotate when I click on the generators". A tap on a point's mark plays its turn (and a tap by a cusp the slide
// round it). With the marks hidden, as the Jets open, the points cannot be seen, and a tap that happened to land
// on one turned the picture. Now nothing is played while the marks are hidden.
section('his notes of Mon 7 Dec 2026, 16:59 and 17:00: with the marks hidden a tap on a generator\'s place turns nothing; with them shown it plays the turn as before', async () => {
  const scan = (pg) => pg.evaluate(() => {
    const r = document.getElementById('c2').getBoundingClientRect();
    let turn = null, round = null, n = 0;
    for (let y = 24; y < r.height - 24; y += 4) for (let x = 24; x < r.width - 24; x += 4) {
      const h = window.orbiflow.playable(x, y);
      if (!h) continue;
      n++;
      const far = Math.hypot(x - r.width / 2, y - r.height / 2);
      if (h.kind === 'turn' && h.d < 0.03 && far > 30 && (!turn || far < turn.far)) turn = { x: r.left + x, y: r.top + y, lx: x, ly: y, far, total: h.total };
      if (h.kind === 'round' && (!round || far < round.far)) round = { x: r.left + x, y: r.top + y, lx: x, ly: y, far };
    }
    return { turn, round, n };
  });
  const NOWHERE = { x: 40, y: 40, lx: 40, ly: 40, far: 0, total: 0 };       // (a wrong version that finds no mark still fails in words)
  const at = (pg, p) => pg.evaluate(([x, y]) => window.orbiflow.playable(x, y), [p.lx, p.ly]);
  const view = (pg) => pg.evaluate(() => { const s = window.orbiflow.state(); return { marks: !!s.marksOn, play: window.orbiflow.play(), gone: window.orbiflow.gone() }; });
  const moved = (a, b) => (Array.isArray(a) && Array.isArray(b) && a.length === b.length ? Math.max(...a.map((x, i) => Math.abs(x - b[i]))) : NaN);
  const ex = (v) => (Number.isFinite(v) ? v.toExponential(1) : String(v));
  const began = (pg, kind) => pg.waitForFunction((k) => { const p = window.orbiflow.play(); return p && p.kind === k; }, kind, { timeout: 1500 }).then(() => true, () => false);
  const marks = async (pg, on) => { await pg.evaluate((on) => window.orbiflow.setMarks(on), on); await rest(pg); };
  // his screen: 24∞ in the Klein disc, in the Jets, on a phone
  {
    const phone = { viewport: { width: 448, height: 880 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true };
    const { ctx, page: P } = await openBare(phone, 'k=24i&chart=klein&print=jets');
    await rest(P);
    const v0 = await view(P), s0 = await scan(P);
    ok(!v0.marks && s0.n === 0, '24∞ in the Klein disc, in the Jets, on a phone: the marks are hidden as the Jets open, and no place of the picture would play anything', `(${s0.n} places that would)`);
    await marks(P, true);
    const s1 = await scan(P), T = s1.turn || NOWHERE;
    ok(!!s1.turn && s1.n > 20, 'with the marks shown the points\' marks are there to be tapped: a tap on one would play its turn', `(${s1.n} places; the nearest mark ${s1.turn ? Math.round(T.far) + ' px from the middle, a turn of ' + ((360 * T.total) / (2 * Math.PI)).toFixed(0) + '°' : 'none'})`);
    await marks(P, false);
    const g0 = (await view(P)).gone, can0 = await at(P, T);
    await P.touchscreen.tap(T.x, T.y);
    const went0 = await began(P, 'turn');
    await rest(P);
    const v2 = await view(P);
    ok(!can0 && !went0 && !v2.play && moved(v2.gone, g0) < 1e-12 && !v2.marks, '... hidden again: a finger\'s tap on the very place of that point plays nothing, and the picture stands as it stood ("I don\'t need to have the image rotate")', `(${went0 ? 'a turn began' : 'no turn'}; the picture moved by ${ex(moved(v2.gone, g0))})`);
    await marks(P, true);
    const can1 = await at(P, T);
    await P.touchscreen.tap(T.x, T.y);
    const went1 = await began(P, 'turn');
    await rest(P);
    const v3 = await view(P);
    ok(!!can1 && can1.kind === 'turn' && went1 && !v3.play && moved(v3.gone, g0) > 1e-6, '... shown again: the same tap plays the turn about that point, as it did', `(${went1 ? 'the turn played' : 'no turn'}; the picture moved by ${ex(moved(v3.gone, g0))})`);
    // (a tap by a cusp plays the slide round it: that is a generator's motion too)
    await P.click('#reset2').catch(() => null); await rest(P);
    const s2 = await scan(P), R = s2.round || NOWHERE;
    await marks(P, false);
    const g1 = (await view(P)).gone;
    await P.touchscreen.tap(R.x, R.y);
    const wentR = await began(P, 'round');
    await rest(P);
    const v4 = await view(P);
    ok(!wentR && !v4.play && moved(v4.gone, g1) < 1e-12, '... nor does a tap by a cusp slide the picture round it while the marks are hidden', `(${s2.round ? 'a place by a cusp ' + Math.round(R.far) + ' px from the middle' : 'no cusp within reach: a plain place tapped'}; ${wentR ? 'the slide began' : 'nothing played'})`);
    await ctx.close();
  }
  // a desk, with a mouse: the hand over a mark is a pointing one only while the marks show; a sphere and a wallpaper
  for (const [sig, kind] of [['532', 'a sphere'], ['632', 'a wallpaper']]) {
    const { ctx, page: D } = await openBare({ viewport: { width: 1280, height: 860 } }, 'k=' + sig + '&print=chain');
    await rest(D);
    const v0 = await view(D), s1 = await scan(D), T = s1.turn || NOWHERE;
    const cursor = () => D.evaluate(() => getComputedStyle(document.getElementById('c2')).cursor);
    await D.mouse.move(T.x - 3, T.y); await D.mouse.move(T.x, T.y); await waitFrames(D, 3);
    const c1 = await cursor();
    await marks(D, false);
    await D.mouse.move(T.x + 1, T.y); await D.mouse.move(T.x, T.y); await waitFrames(D, 3);
    const c0 = await cursor(), can0 = await at(D, T);
    await D.mouse.click(T.x, T.y);
    const went = await began(D, 'turn');
    await rest(D);
    const v1 = await view(D);
    ok(v0.marks && !!s1.turn && c1 === 'pointer' && c0 !== 'pointer' && !can0 && !went && !v1.play,
      `${sig}, ${kind}, at a desk in the chainmail: the marks show as it opens and the mouse points at a mark; with the marks hidden it points at nothing there, and a click plays nothing`,
      `(the hand: ${c1}, then ${c0 || 'the plain one'}; ${went ? 'a turn began' : 'no turn'})`);
    await marks(D, true);
    await D.mouse.click(T.x, T.y);
    const again = await began(D, 'turn'), part = again ? await D.evaluate(() => new Promise((res) => { const t0 = performance.now(); const look = () => { const q = window.orbiflow.play(); if (!q || performance.now() - t0 > 3000) { res(q ? Math.abs(q.done) : -1); return; } if (Math.abs(q.done) > 0.2 * Math.abs(q.total)) { res(Math.abs(q.done)); return; } requestAnimationFrame(look); }; look(); })) : 0;
    await rest(D);
    ok(again && part > 0 && !(await view(D)).play, '... and shown again, the click plays the turn, to its end', `(${again ? 'the turn played' : 'no turn'}; seen ${Number.isFinite(part) ? part.toFixed(2) : part} of a turn of ${((T.total || 0)).toFixed(2)} on the way)`);
    await ctx.close();
  }
  // Play is not the marks' business
  {
    const { ctx, page: D } = await openBare({ viewport: { width: 1280, height: 860 } }, 'k=3333&print=jets');
    await rest(D);
    const v0 = await view(D);
    await D.click('#go2');
    const going = await D.waitForFunction(() => { const p = window.orbiflow.play(); return !!p && p.kind === 'go' && p.done > 0.02; }, null, { timeout: 6000 }).then(() => true, () => false);
    await D.evaluate(() => window.orbiflow.goOn(false)); await rest(D);
    ok(!v0.marks && going, 'the marks hidden: Play still slides the picture (it is the generators\' own motions that the marks rule)', `(${going ? 'the slide went' : 'no slide'})`);
    await ctx.close();
  }
}, 8);

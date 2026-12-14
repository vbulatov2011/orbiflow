import { section, ok, waitFrames, openBare, rest } from '../harness.mjs';

// -- his note of Mon 7 Dec 2026, 16:04: "I am ... modifying 632 by painting with a finger, and it's, it's way too
// thick. Something happened. Yeah, something changed ... where on my pixel it's now painting too thickly". Since
// 4 Dec the brush has been a fixed size on the screen (some 12 px of radius on a phone, 0.7 of it in the Jets). A
// wallpaper opens with tiles 50 to 120 px across, every one with a copy of the stroke, so one stroke flooded the
// pattern. Two bounds came that evening (fluid-domain-splats.js, viewSplatRadius): the wallpapers of high order
// (632, 3∗3, ∗333, 4∗2, ∗442, ∗632) had the other session's (main, 9fc55716), and every flat pattern an eighth of
// the tile's inradius at most (FLAT_PEN); zoomed in, the screen's measure rules again.
// Since Wed 9 Dec there is one bound, 0.24 of the inradius, for every flat pattern (the other session's change,
// main ace76304, for his note of Tue 8 Dec, 15:53: the section after this one): on 632 on a phone the pencil is
// 4.7 px, where 8.3 px was "way too thick" and the two bounds had made it 1.5 px.
section('his note of Mon 7 Dec 2026, 16:04: on a wallpaper the pencil draws a ribbon inside each tile, where one stroke flooded the pattern', async () => {
  const phone = { viewport: { width: 448, height: 880 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true };
  const BOUND = 0.24 * 0.4 * Math.SQRT2, JETS = 0.7;      // (a tile of area 2: 0.24 of its inradius; the pencil of the Jets)
  /** Open `hash` with the pencil on, draw one stroke across the middle, and say how wide the pencil was: in the surface's units, and in px. */
  const drawn = async (hash, zoom) => {
    const { ctx, page } = await openBare(phone, hash);
    await page.waitForFunction(() => window.orbiflow.fluid().ready && window.orbiflow.fluid().active, null, { timeout: 20000 });
    await page.evaluate(() => window.orbiflow.setFluidMode('draw'));
    if (zoom) await page.evaluate((z) => window.orbiflow.setZoom(z), zoom);
    await rest(page);
    const b = await page.locator('#c2').boundingBox(), mid = [b.x + b.width / 2, b.y + b.height / 2];
    const cdp = await ctx.newCDPSession(page);
    let clock = Date.now() / 1000 + 1;
    const touch = (type, touchPoints, dt) => { clock += dt / 1000; return cdp.send('Input.dispatchTouchEvent', { type, touchPoints, timestamp: clock }); };
    const at = (i) => [{ x: mid[0] - 100 + 10 * i, y: mid[1] + 31, id: 1 }];
    await touch('touchStart', at(0), 400); await waitFrames(page, 2);
    for (let i = 1; i <= 20; i++) { await touch('touchMove', at(i), 24); if (i % 4 === 0) await waitFrames(page, 1); }
    await waitFrames(page, 3);
    await touch('touchEnd', [], 8); await waitFrames(page, 3);
    const out = await page.evaluate(() => { const p = window.orbiflow.painted(), v = window.orbiflow.disc.paintView(), s = window.orbiflow.state(); return { radius: p.radius, splats: p.splats, scale: v.scaleE, target: v.targetPx, zoom: s.zoom, print: s.print, kind: v.kind, w: Math.min(v.W, v.H) }; });
    await ctx.close();
    return { ...out, px: out.radius * out.scale, tile: Math.SQRT2 * out.scale };
  };
  const said = (o) => `${o.sig}: ${o.px.toFixed(2)} px on tiles of ${o.tile.toFixed(0)}`;
  const a = await drawn('k=632&print=jets');
  ok(a.kind === 'E' && a.splats > 4 && Math.abs(a.radius - JETS * BOUND) < 1e-9 && a.px > 4 && a.px < 6 && JETS * a.target > 1.5 * a.px,
    '632 in the Jets as it opens on a phone, the pencil on: a finger\'s stroke is laid with a brush of 4 to 6 px of radius, 0.7 of 0.24 of the tile\'s inradius; the screen\'s own measure would be over half as wide again',
    `(a radius of ${a.radius.toFixed(4)}, ${a.px.toFixed(2)} px, on tiles ${a.tile.toFixed(0)} px across; the screen asks for ${(JETS * a.target).toFixed(1)} px)`);
  ok((3.4 * a.px) / a.tile < 0.25 && (3.4 * JETS * a.target) / a.tile > 0.35,
    '... the ink of a stroke, some three and a half radii wide, is under a quarter of a tile\'s breadth (it was over a third of it, and every tile has its copy)',
    `(${(3.4 * a.px).toFixed(1)} px of ${a.tile.toFixed(0)}; it was ${(3.4 * JETS * a.target).toFixed(1)} px)`);
  const z = await drawn('k=632&print=jets', 6);
  ok(z.zoom > 5.9 && Math.abs(z.px - JETS * z.target) < 0.05,
    '... zoomed in six times the tiles are large on the screen, and the pencil is the screen\'s own again: 0.7 of the brush the screen asks for',
    `(${z.px.toFixed(2)} px on tiles ${z.tile.toFixed(0)} px across, at a zoom of ${z.zoom.toFixed(2)})`);
  const f = await drawn('k=632&print=fluid');
  ok(f.print === 'fluid' && Math.abs(f.radius * JETS - a.radius) < 1e-9, '... the Jets\' pencil is 0.7 of the Fluid print\'s brush there', `(the Fluid print: a radius of ${f.radius.toFixed(4)}, ${f.px.toFixed(2)} px)`);
  // 442 and 333 flooded as well (442: the ink 28 px on tiles of 85): theirs is the same 0.24 of the tile's
  // inradius, 0.7 of it for the Jets' pencil, and every wallpaper's tile has the one area
  const low = [];
  for (const sig of ['442', '333']) low.push({ sig, ...(await drawn(`k=${sig}&print=jets`)) });
  ok(low.every((o) => o.kind === 'E' && o.splats > 4 && Math.abs(o.radius - JETS * BOUND) < 1e-9 && (3.4 * o.px) / o.tile < 0.25 && (3.4 * JETS * o.target) / o.tile > 0.27),
    '... 442 and 333, which flooded as well: the pencil is 0.7 of 0.24 of the tile\'s inradius, its ink under a quarter of the tile\'s breadth (it was over a quarter to a third)',
    `(${low.map(said).join('; ')}; the screen asks for ${(JETS * low[0].target).toFixed(1)} px)`);
  // 2222 and ∗× open with tiles so large on a phone that the bound is all but the screen's own pencil: 8.1 px, where
  // he drew with 8.3 px on ∗× on Mon 7 Dec, 14:15, and did not call it thick (the eighth had made it 4.2 px)
  const wide = [];
  for (const sig of ['2222', '*x']) wide.push({ sig, ...(await drawn(`k=${sig}&print=jets`)) });
  ok(wide.every((o) => o.kind === 'E' && o.splats > 4 && Math.abs(o.radius - JETS * BOUND) < 1e-9 && o.px > 0.95 * JETS * o.target && o.px < JETS * o.target && (3.4 * o.px) / o.tile < 0.25),
    '... 2222 and ∗×, whose tiles are large on a phone: the pencil is within a twentieth of the screen\'s own, its ink under a quarter of the tile\'s breadth',
    `(${wide.map(said).join('; ')}; the screen asks for ${(JETS * wide[0].target).toFixed(1)} px)`);
  const fz = await drawn('k=442&print=fluid');
  ok(fz.print === 'fluid' && Math.abs(fz.radius - BOUND) < 1e-9, '... and the Fluid print\'s brush on 442 is the 0.24 of the inradius itself', `(a radius of ${fz.radius.toFixed(4)}, ${fz.px.toFixed(2)} px)`);
  const high = [];
  for (const sig of ['*632', '4*2']) high.push({ sig, ...(await drawn(`k=${sig}&print=jets`)) });
  ok(high.every((o) => o.kind === 'E' && o.splats > 4 && o.px > 3 && Math.abs(o.radius - JETS * BOUND) < 1e-9),
    '... ∗632 and 4∗2, of high order: the same bound, and no narrower one of their own (on ∗632 that was 0.7 px)', `(${high.map(said).join('; ')})`);
  const h = await drawn('k=3333&print=jets');
  ok(h.kind === 'H' && h.radius > 0.1, '... on 3333, whose tile fills the disc, the pencil is as wide as it was', `(a radius of ${h.radius.toFixed(4)})`);
}, 3);
